// Moved from js/mls/legacy.js (lineup/mls.js before 3A) in refactor chunk 3B: DRAFT STRATEGIST
// ROSTER HANDOFF.
import { addLeagueAndOpen, loadActiveLeagueData, processSleeperData, refreshLeagueDropdown, switchActiveLeague } from './sync.js';
import { State } from '../state.js';
import { leaguesAreStored } from '../save.js';
import { isStarting, matchNewManualPlayers, refreshThisWeek, revealActiveLeagueCard } from '../main.js';
import { escapeHtml } from '../../shared/html.js';
import { KEYS } from '../../shared/storage/keys.js';
import { normalizeName } from '../../shared/names.js';
import { showToast } from '../../shared/ui/toast.js';

    // --- DRAFT STRATEGIST ROSTER HANDOFF ---
    // Counterpart to sendRosterToLineupStrategist() in js/mds/handoff.js. Same-origin localStorage
    // is the transport -- see that function's comment for why no URL params/backend are needed.
    //
    // A draft from a Sleeper league comes with its leagueId (improvements F21): the banner then adds that league the way
    // Add League does, or opens and syncs it when it's already here. Mock and manual drafts have none and become a
    // manual league, as before.

    // The saved league a hand-off belongs to. One that moved to its renewed season (renewal.js) keeps the id it had.
    const savedLeagueFor = (payload) => State.leagues.find(l => l.leagueId === payload.leagueId)
        || State.leagues.find(l => l.renewedFrom && l.renewedFrom === payload.leagueId);

    // The banner's text and button. Names come from Sleeper or are typed, so they're escaped.
    function bannerContent(payload) {
        const name = `"${escapeHtml((payload.sourceLeagueName || '').trim() || 'Drafted Team')}"`;
        if (!payload.leagueId) {
            return { html: `<strong>Roster found from My Draft Strategist:</strong> ${name} (${payload.players.length} players). Import it as a new league here?`, button: 'Import as New League' };
        }
        const saved = savedLeagueFor(payload);
        const button = saved ? 'Open and Sync' : 'Add League';
        if (payload.stillDrafting) {
            return { html: `<strong>${name} is still drafting.</strong> ${saved ? 'Open it' : 'Add it'} now, and your picks show up when you sync after the draft.`, button };
        }
        if (saved) return { html: `<strong>${name} is already here.</strong> Open it and sync your new players from Sleeper?`, button };
        return { html: `<strong>${name} is drafted.</strong> Add it from Sleeper? Rosters, matchups and waivers come along.`, button };
    }

    export function checkForDraftStrategistHandoff() {
        const raw = localStorage.getItem(KEYS.shared.handoffRoster);
        if (!raw) return;

        let payload;
        try { payload = JSON.parse(raw); } catch (e) { localStorage.removeItem(KEYS.shared.handoffRoster); return; }
        if (!payload || !Array.isArray(payload.players) || (payload.players.length === 0 && !payload.leagueId)) {
            localStorage.removeItem(KEYS.shared.handoffRoster);
            return;
        }

        const banner = document.getElementById('handoffBanner');
        const textEl = document.getElementById('handoffBannerText');
        const content = bannerContent(payload);
        if (textEl) textEl.innerHTML = content.html;
        const btn = document.getElementById('handoffBannerBtn');
        if (btn) btn.textContent = content.button;
        if (banner) banner.style.display = 'flex';
    }

    // Scrolls to the new league's card once the week's line above the cards has loaded (it moves them), or after 1.5
    // seconds on a slow connection. Not if you've scrolled somewhere yourself by then.
    async function showLeagueCard() {
        const nextFrame = () => new Promise(requestAnimationFrame);
        await nextFrame();
        const from = window.scrollY;
        await Promise.race([refreshThisWeek(), new Promise(done => setTimeout(done, 1500))]);
        await nextFrame();
        await nextFrame();
        if (Math.abs(window.scrollY - from) < 100) revealActiveLeagueCard({ smooth: true, toTop: true });
    }

    // Adds the hand-off's Sleeper league, or opens the one already here, and syncs it. The hand-off stays until that
    // works, so a failed sync (which shows its own message) can be tried again from the banner.
    async function addHandoffFromSleeper(payload) {
        const username = payload.username || document.getElementById(isStarting() ? 'startUsername' : 'sleeperUsername')?.value.trim() || '';
        if (!username) { showToast(`Enter your Sleeper username ${isStarting() ? 'below' : 'under Add/Sync League'}, then try again.`, { isError: true }); return; }
        const fromStartCard = isStarting(); // it shows the next step (improvements U2a)
        const saved = savedLeagueFor(payload);
        const leagueId = saved ? saved.leagueId : payload.leagueId;
        const before = new Set(((saved && saved.roster) || []).map(p => p.id));
        if (saved) switchActiveLeague(leagueId);

        const btn = document.getElementById('handoffBannerBtn');
        if (btn) { btn.disabled = true; btn.textContent = 'Syncing…'; }
        const ok = await processSleeperData((saved && saved.username) || username, leagueId, null, !!saved); // a refresh leaves you on a league you switch to meanwhile
        if (btn) { btn.disabled = false; btn.textContent = bannerContent(payload).button; }
        if (!ok) return;

        const league = State.leagues.find(l => l.leagueId === leagueId);
        // Last season's league is here under its old id: the sync noted the renewal and is asking about it instead. The
        // banner stays for a "Not now", and offers Open and Sync once the league has moved (renewalPrompt.js).
        if (!league) return;
        finishHandoff();
        if (saved) {
            refreshLeagueDropdown();
            if (State.activeLeagueId !== leagueId) { showToast(`Synced "${league.name.trim()}" from Sleeper.`); return; }
            loadActiveLeagueData();
        }
        if (!fromStartCard) showLeagueCard();
        const added = league.roster.filter(p => !before.has(p.id)).length;
        const name = league.name.trim();
        if (!league.roster.length) {
            // Before the draft ends, or a guillotine league you've been chopped from.
            const why = payload.stillDrafting ? 'Your roster is empty on Sleeper until the draft is over: sync it then.' : 'Your roster there is empty right now.';
            showToast(`${saved ? 'Opened' : 'Added'} "${name}" from Sleeper. ${why}`, { duration: 9000 });
        } else if (!saved) showToast(`Added "${name}" from Sleeper with ${added} players.`);
        else showToast(`Opened "${name}". ${added ? `${added} new player${added === 1 ? '' : 's'} from Sleeper.` : 'No new players on Sleeper yet.'}`);
    }

    export const importDraftStrategistRoster = function() {
        const raw = localStorage.getItem(KEYS.shared.handoffRoster);
        if (!raw) return;
        let payload;
        try { payload = JSON.parse(raw); } catch (e) { return; }
        if (payload.leagueId) return addHandoffFromSleeper(payload);

        let newId = 'handoff_' + Date.now();
        let roster = [];
        let globalRosterMap = {};
        payload.players.forEach((p, i) => {
            let clean = normalizeName(p.name);
            let newP = { id: 'p_' + Date.now() + '_' + i, name: p.name, cleanName: clean, pos: p.pos || 'FLEX', team: p.team || 'FA' };
            roster.push(newP);
            globalRosterMap[clean] = "You";
        });

        let leagueObj = {
            leagueId: newId, name: payload.sourceLeagueName || "Drafted Team", username: "From Draft Strategist",
            reqs: payload.reqs || { QB: 1, RB: 2, WR: 2, TE: 1, FLEX: 1, SFLEX: 0, K: 1, DEF: 1 },
            roster: roster, globalRosterMap: globalRosterMap,
            rosRankings: [], weeklyRankings: [], rosRankingsUpdatedAt: null, weeklyRankingsUpdatedAt: null,
            rosRankingSetId: null, weeklyRankingSetId: null
        };
        // Opens it like a league switch, which loads its own rankings (none yet) instead of
        // leaving the previous league's in State (improvements F4).
        addLeagueAndOpen(leagueObj);
        finishHandoff();
        matchNewManualPlayers();

        showToast(`Imported "${leagueObj.name}" with ${roster.length} players.`);
    };

    // Its league is here. When there was no room to store it (improvements F40), the hand-off stays for the next visit.
    function finishHandoff() {
        if (leaguesAreStored()) dismissDraftStrategistHandoff(); else hideHandoffBanner();
    }

    export const dismissDraftStrategistHandoff = function() {
        localStorage.removeItem(KEYS.shared.handoffRoster);
        hideHandoffBanner();
    };

    function hideHandoffBanner() {
        const banner = document.getElementById('handoffBanner');
        if (banner) banner.style.display = 'none';
    }
