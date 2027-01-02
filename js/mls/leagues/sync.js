// Moved from js/mls/legacy.js (lineup/mls.js before 3A) in refactor chunk 3B: LEAGUE & SYNC LOGIC
// (league dropdown, League Manager, switching the active league), the league functions that sat
// after LEAGUE-SCOPED SCOUT RESULTS (market defaults, loadActiveLeagueData, requirements, manual
// league), and the Sleeper sync (processSleeperData and its roster diff, addAndSyncLeague,
// syncActiveLeague), which sat under ADD PLAYER MANUALLY and IMPORT ALL LEAGUES.
import { findUserRoster, getSleeperLeague, getSleeperLeagueRosters, getSleeperLeagueUsers, getSleeperPlayerMap, getSleeperTradedPicks, getSleeperUser, getSleeperUserLeagues } from '../../shared/api/sleeper.js';
import { clearFieldError, showFieldError } from '../../shared/ui/fieldError.js';
import { mayBeRenewed, nextSeasonLeagues, noteNewSeasonAnswer, noteRenewal, renewalFrom, renewedLeagueId } from './renewal.js';
import { previousLeagueId } from './pastSeasons.js';
import { askAboutRenewals } from './renewalPrompt.js';
import { pickOwnership, sleeperDraftYears, nextDraftYears } from './picks.js';
import { playoffDataFrom } from './playoffData.js';
import { isGuillotine, playsMedian, seasonRecord, sleeperTeamName, teamNamesFrom } from '../week/scoreboard.js';
import { PASS_TD_CHOICES, REC_CHOICES, TEP_CHOICES, manualScoring, manualScoringFields } from '../scoring.js';
import { compactScoring } from '../week/optimalLines.js';
import { escapeHtml } from '../../shared/html.js';
import { RANKING_TYPE_CONFIG, fantasyPosition } from '../constants.js';
import { State } from '../state.js';
import { saveLeagues, saveQuietly } from '../save.js';
import { getActiveLeague, HARD_OUT_STATUSES, rosterPlayersFrom } from '../helpers.js';
import { updatePulsePrompts } from '../init.js';
import { renderSetupFolds } from './setupFolds.js';
import { clearLeagueScopedResults } from './scoutResults.js';
import { renderManualAddLog, setManualAddMsg } from './addPlayer.js';
import { isManualLeague } from './manualInjuries.js';
import { renderManualResults } from './manualResults.js';
import { scout, simulator } from '../lazy.js';
import { applyWaiverScanSettingsToUI, getPowerLeagueKind, loadRosterTab, optimizeLineup, markActiveLeagueCard, refreshLeaguePanel, revealActiveLeagueCard, renderLeagueCards, updateMarketMetaDisplay, leagueMarketFormat, useLeagueMarketSet } from '../main.js';
import { updateRankingsMetaDisplay } from '../rankings/engine.js';
import { applyMarketSettingsToUI } from '../settings.js';
import { waiverSettingsFrom } from '../scout/waiverStatus.js';
import { faabLeftFrom, seasonLastWeek } from '../scout/faab.js';
import { KEYS } from '../../shared/storage/keys.js';
import { flashButton } from '../../shared/ui/flashButton.js';
import { normalizeName } from '../../shared/names.js';
import { showConfirm } from '../../shared/ui/confirm.js';
import { showToast } from '../../shared/ui/toast.js';
import { rollText } from '../../shared/ui/viewTransition.js';
import { resolveSeasonRankings, roomsUseSeason, seasonSetFor, seasonStamp } from '../rankings/season.js';
import { marketAsRanked, oneQbLook, qbMarketPricing, superflexQbPrices } from '../rankings/nowAndLater.js';
import { loadingShape } from '../../shared/ui/statusFeedback.js';
import { renderCommishPage } from '../commish/page.js';
import { recordRosterChanges } from '../render/rosterChanges.js';

    // --- LEAGUE & SYNC LOGIC ---
    export function refreshLeagueDropdown() {
        renderLeagueManager();
        renderHeaderLeagueSelect();
    }

    // The header's league <select> and its prev/next buttons, without the Dashboard's league
    // table (addLeagueAndOpen's switchActiveLeague draws that).
    function renderHeaderLeagueSelect() {
        const select = document.getElementById('headerLeagueSelect');
        if (!select) return;
        if (State.leagues.length === 0) {
            select.innerHTML = `<option value="">No leagues</option>`;
            syncHeaderLeagueLabel();
            return;
        }
        let html = "";
        State.leagues.forEach(l => {
            let sel = l.leagueId === State.activeLeagueId ? "selected" : "";
            // League names are set by whoever runs the league on Sleeper, so they're escaped
            // like any other outside text. The id is escaped too; it's Sleeper's, not ours.
            html += `<option value="${escapeHtml(l.leagueId)}" ${sel}>${escapeHtml(l.name)}</option>`;
        });
        select.innerHTML = html;
        syncHeaderLeagueLabel();
        if (typeof updateLeagueNavUI === 'function') updateLeagueNavUI();
    }

    // The header shows the league's name in a label over the drop-down (improvements S16; css/mls.css,
    // .header-picker-label), so a long name ends in "…" (a <select> can't). Call it after anything sets the
    // drop-down's value. textContent, so an outside league name is never read as HTML.
    export function syncHeaderLeagueLabel() {
        const select = document.getElementById('headerLeagueSelect');
        const label = document.getElementById('headerLeagueLabel');
        if (!select || !label) return;
        const opt = select.options[select.selectedIndex];
        label.textContent = opt ? opt.textContent : '';
    }

    // The Dashboard's League Command Center: one card per league since improvements S12 (render/leagueCards.js),
    // with each league's status, to-dos, Sleeper changes and Best Available line, in place of the table, the
    // "lineups need you" box and the Best Available card.
    export function renderLeagueManager() {
        renderLeagueCards();
    }

    export const moveLeague = function(index, direction) {
        if (index + direction < 0 || index + direction >= State.leagues.length) return;
        let temp = State.leagues[index];
        State.leagues[index] = State.leagues[index + direction];
        State.leagues[index + direction] = temp;
        saveLeagues();
        refreshLeagueDropdown();
    };

    export const deleteLeagueManager = async function(leagueId) {
        // Name the league being removed, in the headline (improvements M5). The dashboard is a stack of
        // identical ✕ buttons, so "Remove this league?" asked you to trust you'd clicked the right row --
        // and getting it wrong costs that league's rankings assignment and sync history.
        const league = State.leagues.find(l => l.leagueId === leagueId);
        const leagueLabel = league && league.name ? league.name : 'this league';
        // Manual and Draft Strategist handoff leagues have no Sleeper league behind them, so
        // don't offer a re-sync that can't happen -- rebuilding one means entering it by hand.
        const recovery = /^(manual|handoff)_/.test(leagueId)
            ? "It wasn't synced from Sleeper, so you'd have to set it up again by hand."
            : 'You can sync it again from Sleeper later.';
        if (!await showConfirm(`Its saved settings go too. ${recovery}`, { title: `Remove ${leagueLabel}?`, confirmText: 'Remove league', danger: true })) return;
        State.leagues = State.leagues.filter(l => l.leagueId !== leagueId);
        if (State.activeLeagueId === leagueId) {
            State.activeLeagueId = State.leagues.length > 0 ? State.leagues[0].leagueId : null;
            saveQuietly(KEYS.mls.activeLeague, State.activeLeagueId || "");
        }
        saveLeagues();
        refreshLeagueDropdown();
        loadActiveLeagueData();
        updatePulsePrompts();
        if (typeof loadRosterTab === 'function') loadRosterTab();
        optimizeLineup(false);
    };

    // Loads a league's own ROS/Weekly rankings into State (its saved named set, else the
    // rankings stored on the league itself, else none). State.rosRankings/weeklyRankings are
    // what the optimizer and every card read, so anything that works league-by-league
    // (switchActiveLeague, Optimize All, Sync All) has to call this per league first, or
    // league B gets optimized with league A's rankings.
    export function hydrateRankingsForLeague(league) {
        if (!league) return;
        ['ros', 'weekly'].forEach(type => {
            const cfg = RANKING_TYPE_CONFIG[type];
            const found = getLeagueRankings(league, type);
            State[cfg.stateKey] = found ? [...found.data] : [];
            State[cfg.updatedAtKey] = found ? found.updatedAt : null;
        });
    }

    // One league's rankings of one type ('ros' | 'weekly'), read without making it the active league.
    // Priority: its named set, then its legacy per-league upload (from before named sets), then none
    // (null). hydrateRankingsForLeague loads these into State; the Dashboard's Best Available card
    // (scout/bestAvailable.js) reads every league's this way. `data` is the stored array: copy it
    // before changing it.
    export function getLeagueRankings(league, type) {
        const cfg = RANKING_TYPE_CONFIG[type];
        if (!league || !cfg) return null;
        const setId = league[cfg.leagueSetIdKey];
        const set = setId ? State.rankingSets[cfg.setsKey].find(s => s.id === setId) : null;
        if (set) return { data: set.data, updatedAt: set.updatedAt, setName: set.name || null };
        const legacy = league[cfg.leagueLegacyDataKey];
        if (Array.isArray(legacy) && legacy.length > 0) return { data: legacy, updatedAt: league[cfg.leagueLegacyUpdatedKey] || null, setName: null };
        return null;
    }

    // Identifies the rankings a league currently resolves to, in the same priority order
    // hydrateRankingsForLeague uses: its named set (id + last-updated time, so re-uploading into
    // a set counts as a change), else its legacy per-league upload, else none. Weekly and ROS
    // both, since the optimizer falls back to ROS when there's no Weekly.
    export function getLeagueRankingsStamp(league) {
        if (!league) return '';
        return ['weekly', 'ros'].map(type => {
            const cfg = RANKING_TYPE_CONFIG[type];
            const setId = league[cfg.leagueSetIdKey];
            const set = setId ? State.rankingSets[cfg.setsKey].find(s => s.id === setId) : null;
            if (set) return `${set.id}@${set.updatedAt || 0}`;
            const legacy = league[cfg.leagueLegacyDataKey];
            if (Array.isArray(legacy) && legacy.length > 0) return `legacy@${league[cfg.leagueLegacyUpdatedKey] || 0}:${legacy.length}`;
            return 'none';
        }).join('|') + seasonStamp(league, State.rankingSets.ros); // the lineup reads Season when there's no Weekly (S23)
    }

    // This season's rankings for one league (improvements S23): its In-Season set (dynasty and keeper
    // leagues), else its ROS rankings as getLeagueRankings gives them. See rankings/season.js.
    export function getLeagueSeasonRankings(league) {
        return resolveSeasonRankings(league, State.rankingSets.ros, getLeagueRankings(league, 'ros'));
    }

    // The same for the active league, as the arrays the app reads: the In-Season set's data, else
    // State.rosRankings (the active league's ROS rankings, which every ROS change keeps current). Looked
    // up on each call rather than kept in State, so no ROS change can leave it stale.
    export function activeSeasonRankings() {
        const league = getActiveLeague();
        const found = league ? resolveSeasonRankings(league, State.rankingSets.ros, null) : null;
        return found ? found.data : State.rosRankings;
    }

    // Power Rankings' sources for the active league, with your own rankings: Start from this season's
    // rankings, Ovr and the rooms from the dynasty (ROS) set unless "I'm competing" is on, and Future
    // from the dynasty set. Each is State.rosRankings when there's no In-Season set, so nothing changes then.
    // In a superflex league whose In-Season set looks 1QB (improvements S24, round 7), Start (and the rooms with "I'm
    // competing") read it with superflex QB prices, and sfQbPrices says so for the table's note.
    // Market QB prices (round 9): is Market Consensus loaded for superflex? The fetch says (State.marketFormat); a file
    // upload doesn't, so its list is judged as the rankings are.
    export function marketIsSuperflex() {
        if (State.marketRankings.length === 0) return false;
        if (State.marketFormat && State.marketFormat.qbs !== undefined) return String(State.marketFormat.qbs) === '2';
        const posOf = (c) => State.marketRankings.find(m => m.cleanName === c)?.pos?.replace(/[^A-Z]/g, '') || undefined;
        return !oneQbLook(marketAsRanked(State.marketRankings), posOf).oneQb;
    }

    // A league's own rankings (its ROS slot) with Market Consensus QB prices when its switch is on (round 9).
    // Ready when the market values are superflex and, when the fetch recorded it, for this league's type (redraft or dynasty):
    // a redraft league shouldn't borrow dynasty QB prices.
    export function leagueQbMarketPricing(league, data) {
        const posMap = (league && league.globalPosMap) || {};
        const want = league ? leagueMarketFormat(league) : {};
        const typeOk = !State.marketFormat || !State.marketFormat.type || !want.type || State.marketFormat.type === want.type;
        return qbMarketPricing(league, data, (c) => posMap[c], marketAsRanked(State.marketRankings), marketIsSuperflex() && typeOk);
    }

    // The active league's own rankings as Power Rankings and the Trade Analyzer value them: State.rosRankings, with market
    // QB prices when the league's switch is on and applies.
    export function activeOwnRankings() {
        if (State.rosRankings.length === 0) return State.rosRankings;
        return leagueQbMarketPricing(getActiveLeague(), State.rosRankings).data;
    }

    // The switch (round 9): saved on the league; Power Rankings redraw, and a trade on screen re-runs in place.
    export function setQbMarketPrices(checked) {
        const league = getActiveLeague();
        if (!league) return;
        league.qbMarketPrices = !!checked;
        saveLeagues();
        // Both places redraw, so the switch you used is replaced: focus goes to its new copy (round 10), as the Roster
        // tab's Sort and "To make it fair" do, rather than back to the top of the page.
        const from = document.activeElement && document.activeElement.closest && document.activeElement.closest('#tradeOutput, #powerRankingsOutput');
        const old = from ? from.querySelector('[data-action="setQbMarketPrices"]') : null;
        loadRosterTab();
        const rerun = document.getElementById('tradeOutput')?.innerHTML.trim() ? scout.ifLoaded((m) => m.runScout('trade')) : null;
        if (!from) return;
        Promise.resolve(rerun).then(() => {
            let tries = 0;
            const refocus = () => {
                const next = document.querySelector(`#${from.id} [data-action="setQbMarketPrices"]`);
                if (next && next !== old) next.focus({ preventScroll: true });
                else if (tries++ < 30) requestAnimationFrame(refocus);
            };
            refocus();
        });
    }

    export function activePowerRankings() {
        const league = getActiveLeague();
        let season = activeSeasonRankings();
        const own = activeOwnRankings();
        // No In-Season set: "this season's" list is the league's own, market QB prices and all (round 9).
        if (season === State.rosRankings) season = own;
        const dynasty = State.rosRankings.length > 0 ? own : season;
        let sfQbPrices = false;
        if (league && season !== dynasty && season !== own) {
            const posMap = league.globalPosMap || {};
            const priced = superflexQbPrices(league.reqs, season, dynasty, (c) => posMap[c]);
            if (priced) { season = priced; sfQbPrices = true; }
        }
        return { start: season, rooms: roomsUseSeason(league, State.rankingSets.ros) ? season : dynasty, future: dynasty, sfQbPrices };
    }

    // `animate`: a switch you make yourself (the header's drop-down and arrows, a card's name, Switch on a Scout
    // result). Its content changes at once and the header's name rolls up (owner's choice, improvements F22; S16 faded
    // the page through a view transition, which swallowed quick taps on the arrows). Every other caller (Sync All,
    // Optimize All, adding a league, the Dashboard's buttons that also change tab) switches without the roll. Returns a
    // promise (resolved: the switch has happened), as callers that scroll afterwards expect.
    export const switchActiveLeague = function(leagueId, { animate = false } = {}) {
        if (!leagueId) return Promise.resolve();
        const oldName = document.getElementById('headerLeagueLabel')?.textContent ?? '';
        applyActiveLeague(leagueId, { ownSwitch: animate });
        if (animate) rollText(document.getElementById('headerLeagueLabel'), oldName);
        return Promise.resolve();
    };

    function applyActiveLeague(leagueId, { ownSwitch = false } = {}) {
        State.activeLeagueId = leagueId;
        saveQuietly(KEYS.mls.activeLeague, State.activeLeagueId);
        
        // Keep UI elements in sync with the active state
        const headerSelect = document.getElementById('headerLeagueSelect');
        if (headerSelect && headerSelect.value !== leagueId) headerSelect.value = leagueId;
        syncHeaderLeagueLabel();
        // A switch you make yourself: the Dashboard shows which league is active (its card's green edge), and nothing
        // else on it, on the Scoreboard, in Settings or in the Guide depends on it. So that mark moves, and only while
        // the Dashboard shows: showing it redraws the cards anyway (showTab's refreshLeagueDropdown). Redrawing the whole
        // Dashboard here also redrew the hidden Scoreboard and Settings' league lists on every switch (improvements
        // F22). Sync All, Optimize All, adding a league and the rest change more than the active league: a full redraw.
        refreshLeaguePanel(); // its active mark (improvements M20)
        if (!ownSwitch) renderLeagueManager();
        else if (document.getElementById('setupTab')?.classList.contains('active')) {
            markActiveLeagueCard();
            revealActiveLeagueCard({ smooth: true }); // the new league's card, if it's off screen (F22)
        }

        // HYDRATION: Unpack rankings for this specific league. Priority: named set assignment,
        // then legacy per-league data (from before named ranking sets existed), then empty --
        // deliberately NOT falling back to the global flat key anymore. That fallback used to
        // be exactly why a league with nothing of its own could appear to "inherit" whatever
        // another league had most recently active, rather than genuinely remembering its own.
        let league = getActiveLeague();
        if (league) {
            hydrateRankingsForLeague(league);
            updateRankingsMetaDisplay();
        }

        loadActiveLeagueData();
        State.swapSourceId = null;

        if (typeof updateLeagueNavUI === 'function') updateLeagueNavUI();
        // No scroll-to-top here anymore: flipping through leagues to compare the same card
        // (e.g. each league's Positional Power Rankings) meant scrolling back down every time.
        // The header's league switcher is sticky, so it's always reachable from where you are.

        const activeTabEl = document.querySelector('.tab-content.active');
        const activeTab = activeTabEl ? activeTabEl.id : '';
        if (activeTab === 'lineupTab') optimizeLineup(false);
        if (activeTab === 'rosterTab') loadRosterTab();
        if (activeTab === 'commishTab') renderCommishPage(); // S71: it opens the league you switched to
        
        // Rank By's choices follow the league: Weekly / ROS in a redraft league, Weekly / Dynasty (and In-Season
        // with an In-Season set) in a dynasty or keeper one (S23). Only the Scout tab's own showing redrew them, so a
        // switch made on the Scout tab left the old league's choices up until you left the tab and came back.
        applyWaiverScanSettingsToUI();

        // The Waiver Wire Assistant's results area follows its mode (improvements S1): Top
        // Available redraws for the new league, Check a List re-runs a pasted list, and anything
        // else (Auto-Find, an empty list) is cleared.
        const waiverInput = document.getElementById('waiverInput');
        const waiverOutput = document.getElementById('waiverOutput');
        const waiverMode = State.waiverScanSettings.mode || 'top';
        if (waiverMode === 'top') scout.ifLoaded((m) => m.refreshTopAvailable());
        else if (waiverMode === 'list' && waiverInput && waiverInput.value.trim() !== '') scout.ifLoaded((m) => m.runScout('waiver'));
        else if (waiverOutput) waiverOutput.innerHTML = '';

        // Market Disconnect's targets name who rosters each player and read this league's ROS rankings, so a report
        // on screen is re-run for the new league (no fetch: the market values are the ones already loaded).
        updateMarketMetaDisplay(); // its warning when the loaded values were fetched for another format
        const disconnectOutput = document.getElementById('marketDisconnectOutput');
        if (disconnectOutput && disconnectOutput.innerHTML.trim() !== '') scout.ifLoaded((m) => m.runMarketDisconnectAnalysis());
        
        // Trade Analyzer and Positional Power Rankings were already cleared by
        // loadActiveLeagueData above (see clearLeagueScopedResults). The trade used to be
        // re-run here against the new league, but a trade is built from one league's rosters,
        // so carrying it over to another league didn't make sense.

        // Same reasoning as the two output panes above, and the sim card is the worst of the
        // three to leave behind: it's headed "Your Team 61.4%" with no league name on it, so
        // switching from League A to League B silently presents League A's win probability
        // under League B's header. There's no equivalent of the re-run branches above -- the
        // sim is an explicit, network-bound action the user has to press Run for.
        simulator.forgetLeague(); // a run still waiting for its code was for the old league (S20)
        simulator.ifLoaded((m) => m.clearSimResults());
    }

    // Adds a league the app builds itself (a manual league, a Draft Strategist hand-off) and
    // opens it the way switching to it would. switchActiveLeague is what loads the new league's
    // own rankings (none yet): without it State kept the previous league's, and the first
    // rankings save in the new league (saveActiveLeagueState) copied them into its legacy
    // per-league slots (improvements F4).
    export function addLeagueAndOpen(leagueObj) {
        State.leagues.push(leagueObj);
        saveLeagues();
        renderHeaderLeagueSelect();
        switchActiveLeague(leagueObj.leagueId);
    }

    export const cycleLeague = function(direction) {
        if (!State.leagues || State.leagues.length <= 1) return;
        
        const currentIndex = State.leagues.findIndex(l => l.leagueId === State.activeLeagueId);
        if (currentIndex === -1) return;
        
        let newIndex = currentIndex + direction;
        
        // Wrap around seamlessly
        if (newIndex < 0) newIndex = State.leagues.length - 1;
        if (newIndex >= State.leagues.length) newIndex = 0;
        
        const newLeagueId = State.leagues[newIndex].leagueId;

        // switchActiveLeague sets the header's drop-down too, and rolls its name.
        switchActiveLeague(newLeagueId, { animate: true });
    };

    function updateLeagueNavUI() {
        const prevBtn = document.getElementById('prevLeagueBtn');
        const nextBtn = document.getElementById('nextLeagueBtn');
        
        if (!State.leagues || State.leagues.length <= 1) {
            if (prevBtn) prevBtn.disabled = true;
            if (nextBtn) nextBtn.disabled = true;
            return;
        }
        
        if (prevBtn) prevBtn.disabled = false;
        if (nextBtn) nextBtn.disabled = false;
    }
    export function saveActiveLeagueState() {
        let league = getActiveLeague();
        if (league) {
            // Only sync the legacy per-league copy when this league ISN'T using a named ranking
            // set -- once a set is assigned, its data lives once in State.rankingSets (referenced
            // by id, not copied per league), so writing a full copy here on every save would
            // silently reintroduce the exact duplication named ranking sets exist to avoid.
            if (!league.rosRankingSetId) {
                league.rosRankings = [...State.rosRankings];
                league.rosRankingsUpdatedAt = State.rosRankingsUpdatedAt;
            }
            if (!league.weeklyRankingSetId) {
                league.weeklyRankings = [...State.weeklyRankings];
                league.weeklyRankingsUpdatedAt = State.weeklyRankingsUpdatedAt;
            }
        }
        saveLeagues();
    }

    // Points the Market Consensus controls (Scout tab, plus the Roster tab's copy -- they share
    // State.marketSettings) at the active league's own format, so a fetch is priced for the
    // league you're looking at without re-picking four dropdowns every time you switch. Runs on
    // every active-league change and after a sync (both go through loadActiveLeagueData), so
    // it's a default, not a lock: changing a dropdown still works and holds until the next
    // switch. Only what the league actually knows is set -- a manual league whose type was
    // never chosen keeps whatever type was last picked. Source is a
    // preference, not a league setting, and is left alone (only FantasyCalc since refactor 7A).
    function applyLeagueDefaultsToMarketSettings(league) {
        if (!league) return;
        Object.assign(State.marketSettings, leagueMarketFormat(league)); // scout/marketValues.js
        saveQuietly(KEYS.mls.marketSettings, JSON.stringify(State.marketSettings));
        applyMarketSettingsToUI();
        // This league's own market values, if they've been fetched before (improvements S38).
        useLeagueMarketSet();
    }

    export function loadActiveLeagueData() {
        clearLeagueScopedResults();
        let league = getActiveLeague();
        renderManualAddCard(league);
        if (!league) return;
        applyLeagueDefaultsToMarketSettings(league);
        
        let reqs = league.reqs || { QB: 1, RB: 2, WR: 2, TE: 1, FLEX: 2, SFLEX: 0, K: 1, DEF: 1 };
        const setVal = (id, val) => { const el = document.getElementById(id); if (el) el.value = val; };
        setVal('reqQB', reqs.QB);
        setVal('reqRB', reqs.RB);
        setVal('reqWR', reqs.WR);
        setVal('reqTE', reqs.TE);
        setVal('reqFLEX', reqs.FLEX);
        setVal('reqWRTE', reqs.WRTE || 0);
        setVal('reqWRRB', reqs.WRRB || 0);
        setVal('reqSFLEX', reqs.SFLEX);
        setVal('reqK', reqs.K !== undefined ? reqs.K : 1);
        setVal('reqDEF', reqs.DEF !== undefined ? reqs.DEF : 1);
        
        const titleEl = document.getElementById('activeLeagueReqTitle');
        if (titleEl) titleEl.innerText = `(${league.name})`;
        renderLeagueType(league);
        renderLeagueStyle(league);
        renderManualScoring(league);
        renderManualResults(league);
        setVal('sleeperUsername', league.username !== "Manual" ? league.username : "");
        clearFieldError(document.getElementById('sleeperUsername'));
        renderManualAddLog(); // show only this league's session adds
        renderSetupFolds(); // the Requirements line names these slots
    }

    // Add Player Manually (improvements S45): its Dashboard card shows only while the open league is a manual or
    // Draft Strategist hand-off one. A Sleeper league's roster comes from Sleeper and the next sync replaces it.
    function renderManualAddCard(league) {
        const card = document.getElementById('manualAddCard');
        if (card) card.hidden = !isManualLeague(league);
    }

    // League style, keeper leagues only (improvements S23, round 10): plays like dynasty (the default) or redraft.
    function renderLeagueStyle(league) {
        const wrap = document.getElementById('leagueStyleWrap');
        if (!wrap) return;
        const isKeeper = !!league && league.leagueType === 'keeper';
        wrap.hidden = !isKeeper;
        if (!isKeeper) return;
        const sel = document.getElementById('leagueStyleSelect');
        if (sel) sel.value = league.keeperStyle === 'redraft' ? 'redraft' : 'dynasty';
        const note = document.getElementById('leagueStyleKeepers');
        if (note) note.textContent = league.maxKeepers
            ? `Sleeper: each team keeps up to ${league.maxKeepers} player${league.maxKeepers === 1 ? '' : 's'}.${league.maxKeepers <= 3 ? ' Leagues that keep this few often play more like redraft.' : ''}`
            : '';
    }

    // League type (improvements S58): manual and hand-off leagues only. A Sleeper league's type comes from Sleeper at
    // sync, and sync never touches a manual league's.
    function renderLeagueType(league) {
        const wrap = document.getElementById('leagueTypeWrap');
        if (!wrap) return;
        wrap.hidden = !isManualLeague(league);
        const sel = document.getElementById('leagueTypeSelect');
        if (sel && !wrap.hidden) sel.value = league.leagueType || 'redraft';
        // Keeper shows League style right below, which says the same thing once.
        const help = document.getElementById('leagueTypeHelper');
        if (help) help.hidden = !wrap.hidden && league.leagueType === 'keeper';
    }

    // A league that stops playing like dynasty keeps its In-Season assignment (seasonSetFor hides it), unless that set is
    // its only rankings: then it moves into the ROS slot, marked so that coming back moves it back (S23, round 12).
    // Call it while the league still counts as dynasty.
    function leaveSeasonSlot(league) {
        const season = seasonSetFor(league, State.rankingSets.ros);
        const legacy = Array.isArray(league.rosRankings) && league.rosRankings.length > 0;
        if (!season || league.rosRankingSetId || legacy) return null;
        league.rosRankingSetId = season.id;
        league.seasonRankingSetId = null;
        league.seasonMovedToRos = true;
        return `Its In-Season set, "${season.name}", is now its ROS set.`;
    }
    function returnSeasonSlot(league) {
        let moved = null;
        if (league.seasonMovedToRos && league.rosRankingSetId) {
            const set = State.rankingSets.ros.find(s => s.id === league.rosRankingSetId);
            league.seasonRankingSetId = league.rosRankingSetId;
            league.rosRankingSetId = null;
            if (set) moved = `"${set.name}" is its In-Season set again.`;
        }
        delete league.seasonMovedToRos;
        return moved;
    }

    // Apply a change to leagueType / keeperStyle: save, then redo what reads the league's kind.
    function changeLeagueKind(league, change, message) {
        const before = getPowerLeagueKind(league);
        const after = getPowerLeagueKind({ ...league, ...change });
        const moved = before === after ? null : after === 'redraft' ? leaveSeasonSlot(league) : null;
        Object.entries(change).forEach(([k, v]) => { if (v === undefined) delete league[k]; else league[k] = v; });
        const back = before !== after && after === 'dynasty' ? returnSeasonSlot(league) : null;
        saveLeagues();
        hydrateRankingsForLeague(league);
        // The market type, the ROS card's two pickers and Power Rankings all read the league's kind.
        applyLeagueDefaultsToMarketSettings(league);
        renderLeagueType(league);
        renderLeagueStyle(league);
        updateRankingsMetaDisplay();
        if (typeof loadRosterTab === 'function') loadRosterTab();
        const note = moved || back;
        showToast(`${league.name || 'This league'} ${message}${note ? `\n\n${note}` : ''}`);
    }

    export const setLeagueType = function(value) {
        const league = getActiveLeague();
        if (!isManualLeague(league) || !['redraft', 'keeper', 'dynasty'].includes(value)) return;
        changeLeagueKind(league, { leagueType: value === 'redraft' ? undefined : value },
            `is now a ${value} league.`);
    };

    // Scoring (improvements S49): manual and hand-off leagues only, three drop-downs. A Sleeper league's comes at sync.
    function renderManualScoring(league) {
        const wrap = document.getElementById('manualScoringWrap');
        if (!wrap) return;
        wrap.hidden = !isManualLeague(league);
        if (wrap.hidden) return;
        const now = manualScoring(league);
        [['manualRec', now.rec], ['manualTep', now.tep], ['manualPassTd', now.passTd]].forEach(([id, v]) => {
            const sel = document.getElementById(id);
            if (sel) sel.value = String(v);
        });
    }

    // Applied on pick, like League type: every projection in the league is worked out again, so its lineup is too
    // (locks kept), and the market values follow the format.
    export const setManualScoring = function() {
        const league = getActiveLeague();
        if (!isManualLeague(league)) return;
        const read = (id, allowed, or) => { const v = Number(document.getElementById(id)?.value); return allowed.includes(v) ? v : or; };
        const now = manualScoring(league);
        const next = { rec: read('manualRec', REC_CHOICES, now.rec), tep: read('manualTep', TEP_CHOICES, now.tep), passTd: read('manualPassTd', PASS_TD_CHOICES, now.passTd) };
        Object.assign(league, manualScoringFields(next));
        saveLeagues();
        applyLeagueDefaultsToMarketSettings(league);
        optimizeLineup(true);
        const name = { 0: 'Standard', 0.5: 'Half PPR', 1: 'PPR' }[next.rec];
        showToast(`${league.name || 'This league'} now scores ${name}${next.tep ? `, +${next.tep} per TE catch` : ''}, ${next.passTd}-point passing TDs.`);
    };

    export const setLeagueStyle = function(value) {
        const league = getActiveLeague();
        if (!league || league.leagueType !== 'keeper') return;
        changeLeagueKind(league, { keeperStyle: value === 'redraft' ? 'redraft' : undefined },
            `now plays like ${value === 'redraft' ? 'redraft' : 'dynasty'} here.`);
    };

    export const saveRequirements = function(btn) {
        let league = getActiveLeague();
        if (!league) { showToast("Please select or add a league first.", { isError: true }); return; }
        const getInt = id => parseInt(document.getElementById(id)?.value) || 0;
        league.reqs = {
            QB: getInt('reqQB'), RB: getInt('reqRB'), WR: getInt('reqWR'),
            TE: getInt('reqTE'), FLEX: getInt('reqFLEX'), WRTE: getInt('reqWRTE'), WRRB: getInt('reqWRRB'), SFLEX: getInt('reqSFLEX'),
            K: getInt('reqK'), DEF: getInt('reqDEF')
        };
        saveLeagues();
        if (btn) flashButton(btn, "Requirements saved");
        optimizeLineup(true);
        // The Roster tab's position counts show a position you have none of only when a slot takes it
        // (improvements S9), so a new K or DEF count shows up, or goes, right away.
        loadRosterTab();
        renderSetupFolds();
    };

    export const createManualLeague = function() {
        const nameInput = document.getElementById('newLeagueName');
        const name = nameInput ? nameInput.value.trim() : "";
        if (!name) { showToast("Please enter a league name to create a manual league.", { isError: true }); return; }

        let newId = 'manual_' + Date.now();
        let leagueObj = {
            leagueId: newId, name: name, username: "Manual",
            reqs: { QB: 1, RB: 2, WR: 2, TE: 1, FLEX: 1, SFLEX: 0, K: 1, DEF: 1 }, roster: [], globalRosterMap: {},
            rosRankings: [], weeklyRankings: [], rosRankingsUpdatedAt: null, weeklyRankingsUpdatedAt: null,
            rosRankingSetId: null, weeklyRankingSetId: null
        };
        if (nameInput) nameInput.value = "";
        addLeagueAndOpen(leagueObj);

        setManualAddMsg(`Manual league '${name}' created`, { clearAfterMs: 3000 });
    };

    // Compares two roster arrays (same shape as rosterDetails: {cleanName, name, inj, ...}) by
    // cleanName and returns:
    //   - added/dropped: display names for players who entered/left the roster
    //   - newlyOut: display names for players who were still rostered but crossed into a
    //     HARD_OUT_STATUSES injury status they weren't in before (e.g. Q -> OUT, or nothing -> IR)
    // Deliberately does NOT surface Q/D fluctuations, recoveries, or team/bye changes -- those
    // are either too noisy (Q/D shift constantly) or effectively never happen mid-season (team,
    // bye), so they'd add clutter without adding much signal to a re-sync toast.
    function diffRosterChanges(prevRoster, newRoster) {
        const prevMap = new Map((prevRoster || []).map(p => [p.cleanName, p]));
        const newMap = new Map((newRoster || []).map(p => [p.cleanName, p]));
        const added = [];
        const dropped = [];
        const newlyOut = [];
        newMap.forEach((p, cleanName) => {
            const prevP = prevMap.get(cleanName);
            if (!prevP) {
                added.push(p.name);
            } else {
                const wasHardOut = prevP.inj && HARD_OUT_STATUSES.includes(prevP.inj);
                const isHardOut = p.inj && HARD_OUT_STATUSES.includes(p.inj);
                if (isHardOut && !wasHardOut) newlyOut.push(`${p.name} (${p.inj})`);
            }
        });
        prevMap.forEach((p, cleanName) => { if (!newMap.has(cleanName)) dropped.push(p.name); });
        return { added, dropped, newlyOut };
    }

    // Keeps the "Added: X, Y, Z" toast readable when a big roster shuffle (or a first-time
    // sync misclassified as a refresh) would otherwise dump a huge name list on the user.
    export function formatNameList(names) {
        if (names.length <= 4) return names.join(', ');
        return `${names.slice(0, 4).join(', ')} +${names.length - 4} more`;
    }

    export async function processSleeperData(username, leagueId, btn, isRefresh = false, preloaded = {}, suppressErrorToast = false, showChangeSummary = false, skipSave = false, { toastPrefix = '', onError = null } = {}) {
        // Flipped once the fresh leagueObj is in State.leagues. The catch below covers steps
        // that run after that (optimizeLineup, loadRosterTab...), and a throw there doesn't mean
        // the stored roster is behind -- so it mustn't earn the "Last sync failed" flag.
        let rosterSaved = false;
        try {
            // Your user, the league, its teams' names and its rosters don't need each other, so they're all asked for at
            // once and each is awaited where it's used (improvements F41; they went one after another). Traded picks too,
            // when the last sync says this league has them. started() keeps one that fails before its await from being
            // reported as unhandled: the await still throws it.
            const started = (promise) => { promise.catch(() => {}); return promise; };
            const userAsked = preloaded.userId ? null : started(getSleeperUser(username));
            const leagueAsked = started(getSleeperLeague(leagueId));
            const usersAsked = started(getSleeperLeagueUsers(leagueId));
            const rostersAsked = started(getSleeperLeagueRosters(leagueId).then(rosters => ({ rosters, startersAt: Date.now() })));
            const lastType = State.leagues.find(l => l.leagueId === leagueId)?.leagueType;
            const picksAsked = lastType && lastType !== 'redraft' ? started(getSleeperTradedPicks(leagueId)) : null;

            const userId = preloaded.userId || (await userAsked).user_id;
            let leagueData = await leagueAsked;
            // A renewed league (improvements F35, rounds 2-3, leagues/renewal.js): noted on the saved league, and moved
            // only once you say so (renewalPrompt.js asks after the sync). Synced by its new id (Import All, or added by
            // hand) while last season's is saved: noted there and not added, so it isn't saved twice. Synced by last
            // season's id once that season is complete: Sleeper's next-season leagues say whether it was renewed (one
            // request, shared by Sync All). Kept from the last sync when this one can't tell.
            const prevId = leagueData && leagueData.previous_league_id ? String(leagueData.previous_league_id) : '';
            const renewedFromSaved = prevId && prevId !== leagueId && !State.leagues.some(l => l.leagueId === leagueId)
                ? State.leagues.find(l => l.leagueId === prevId) : null;
            if (renewedFromSaved) {
                noteRenewal(renewedFromSaved, leagueId, leagueData);
                if (!skipSave) {
                    saveLeagues();
                    askAboutRenewals();
                }
                return true;
            }
            let renewal = null;
            if (mayBeRenewed(leagueData) && State.leagues.some(l => l.leagueId === leagueId)) {
                const next = await nextSeasonLeagues(userId, Number(leagueData.season) + 1, getSleeperUserLeagues);
                const renewedId = renewedLeagueId(leagueId, next);
                const hit = renewedId && !State.leagues.some(l => l.leagueId === renewedId) ? next.find(l => String(l.league_id) === renewedId) : null;
                if (hit) renewal = renewalFrom(renewedId, hit);
                noteNewSeasonAnswer(leagueId, !next ? 'unknown' : hit ? 'waiting' : renewedId ? 'saved' : 'none');
            } else noteNewSeasonAnswer(leagueId, 'none'); // not over yet, so it can't have been renewed
            let leagueName = leagueData.name || "My League";
            
            let formatBadge = "";
            if (leagueData.settings) {
                let typeStr = leagueData.settings.type === 2 ? "Dynasty" : (leagueData.settings.type === 1 ? "Keeper" : "Redraft");
                if (leagueData.settings.best_ball === 1) typeStr = "Best Ball";
                let pprVal = leagueData.scoring_settings?.rec || 0;
                let pprStr = pprVal === 1 ? "PPR" : (pprVal === 0.5 ? "Half-PPR" : "Std");
                // Two QB slots read "2QB" (S24, round 11: a two-QB keeper league was labelled "1QB"; the market and the
                // QB notes already count it as superflex).
                const qbSlots = (leagueData.roster_positions || []).filter(p => p === 'QB').length;
                let isSF = leagueData.roster_positions?.includes("SUPER_FLEX") ? "SF" : (qbSlots >= 2 ? "2QB" : "1QB");
                let tepVal = leagueData.scoring_settings?.bonus_rec_te || 0;
                let tepStr = tepVal > 0 ? `TEP (+${tepVal})` : "";
                formatBadge = `${typeStr} ${isSF} ${pprStr} ${tepStr}`.trim();
            }

            // REC_FLEX (WR/TE) and WRRB_FLEX (WR/RB) are their own slot types since improvements S1;
            // counting them as FLEX let the optimizer start an RB in a W/T slot.
            let autoReqs = { QB: 0, RB: 0, WR: 0, TE: 0, FLEX: 0, WRTE: 0, WRRB: 0, SFLEX: 0, K: 0, DEF: 0 };
            if (leagueData.roster_positions) {
                leagueData.roster_positions.forEach(pos => {
                    if (pos === 'QB') autoReqs.QB++;
                    else if (pos === 'RB') autoReqs.RB++;
                    else if (pos === 'WR') autoReqs.WR++;
                    else if (pos === 'TE') autoReqs.TE++;
                    else if (pos === 'FLEX') autoReqs.FLEX++;
                    else if (pos === 'REC_FLEX') autoReqs.WRTE++;
                    else if (pos === 'WRRB_FLEX') autoReqs.WRRB++;
                    else if (pos === 'SUPER_FLEX') autoReqs.SFLEX++;
                    else if (pos === 'K') autoReqs.K++;
                    else if (pos === 'DEF') autoReqs.DEF++;
                });
            } else {
                autoReqs = { QB: 1, RB: 2, WR: 2, TE: 1, FLEX: 2, SFLEX: 0, K: 1, DEF: 1 };
            }

            if (btn) btn.innerText = "Mapping league…";
            const usersData = await usersAsked;
            let userMap = {};
            // Each team by the name it goes by in Sleeper, else its manager's (owner's choice, S59: one name a team
            // across the app, as the Draft Strategist's draft slots already do).
            usersData.forEach(u => userMap[u.user_id] = sleeperTeamName(u));

            const { rosters, startersAt } = await rostersAsked;
            
            if (btn) btn.innerText = "Loading players…";
            const playerMap = preloaded.playerMap || await getSleeperPlayerMap();

            const myTeam = findUserRoster(rosters, userId);
            // The team's name in the app: "You" for yours, owned or co-managed.
            const ownerOf = (r) => (r === myTeam ? 'You' : (userMap[r.owner_id] || 'Unknown Team'));
            if (!myTeam && !isRefresh) throw new Error("Could not find your team in this league.");
            let sleeperStarters = myTeam && myTeam.starters ? myTeam.starters : [];
            
            let globalRosterMap = {};
            let globalPosMap = {}; 
            rosters.forEach(r => {
                const ownerName = ownerOf(r);
                if (r.players) {
                    r.players.forEach(pId => {
                        let p = playerMap[pId];
                        if (p) {
                            let clean = normalizeName(`${p.first_name} ${p.last_name}`);
                            globalRosterMap[clean] = ownerName;
                            // Fantasy position: a two-way player such as Travis Hunter (listed DB,
                            // scored at WR) is a WR here, so he can fill a WR/FLEX slot (9C).
                            globalPosMap[clean] = fantasyPosition(p) || "FLEX";
                        }
                    });
                }
            });

            // Taxi and IR-slot players are marked (rosterPlayersFrom), or they'd look like real bench depth: started by the
            // optimizer, counted as active bench by the "lineups need you" box, and not badged on the Roster tab (S9).
            const rosterDetails = rosterPlayersFrom(myTeam, playerMap);

            let existingIdx = State.leagues.findIndex(l => l.leagueId === leagueId);
            let existingLeague = existingIdx !== -1 ? State.leagues[existingIdx] : null;

            // Stored separately from formatBadge because the badge swaps its type word for
            // "Best Ball" -- a dynasty best-ball league would otherwise read as redraft to the
            // Power Rankings' Contender/Retool/Rebuild labels (see getPowerLeagueKind).
            const leagueType = leagueData.settings
                ? (leagueData.settings.type === 2 ? 'dynasty' : (leagueData.settings.type === 1 ? 'keeper' : 'redraft'))
                : 'redraft';

            // Your IR slot's rules and the active roster's size (improvements S11, round 4), for the "lineups
            // need you" box: whether an activation needs an open spot, and who can go to (or must leave) IR.
            // reserve_slots and the reserve_allow_* flags are in every Sleeper league's settings; null when a
            // response lacks them, and the box then says nothing about IR rules. NFL Injured Reserve is always
            // allowed. roster_positions lists every starting and bench spot (not IR or taxi).
            const ls = leagueData.settings || {};
            const irRules = typeof ls.reserve_slots === 'number' ? {
                slots: ls.reserve_slots,
                allow: { OUT: !!ls.reserve_allow_out, D: !!ls.reserve_allow_doubtful, SUS: !!ls.reserve_allow_sus,
                    DNR: !!ls.reserve_allow_dnr, COV: !!ls.reserve_allow_cov, NA: !!ls.reserve_allow_na },
            } : null;
            const rosterSize = Array.isArray(leagueData.roster_positions) ? leagueData.roster_positions.length : null;

            // Who holds which rookie-draft pick (improvements S19, round 2), in dynasty and keeper leagues, where picks
            // trade: each team's own picks for the next three drafts, moved by Sleeper's traded picks. The Trade
            // Analyzer suggests and checks picks with it. null in redraft leagues, or when the request fails (the
            // league still syncs, and the Trade Analyzer falls back to assuming every team has its own picks).
            // The next three drafts: Sleeper's league says whether this season's rookie draft is done yet (its status),
            // so a renewed league keeps its picks for this year's draft until the draft runs (picks.js). Kept on the
            // league as draftYears for the pick picker and the Future column.
            const draftYears = leagueType !== 'redraft' ? (sleeperDraftYears(leagueData) || nextDraftYears(new Date())) : null;
            let picks = null;
            if (leagueType !== 'redraft') {
                try {
                    const traded = await (picksAsked || getSleeperTradedPicks(leagueId));
                    if (Array.isArray(traded)) {
                        picks = pickOwnership({
                            rosters: rosters.map(r => ({ rosterId: r.roster_id, owner: ownerOf(r) })),
                            tradedPicks: traded, seasons: draftYears, rounds: ls.draft_rounds
                        });
                    }
                } catch (e) {
                    console.warn(`Couldn't read traded picks for ${leagueName}.`, e);
                }
            }

            // Playoff chances (improvements S55): standings, playoff settings and the weeks left (leagues/playoffData.js).
            let playoffs = null;
            try {
                playoffs = await playoffDataFrom(leagueId, leagueData, rosters, {
                    ownerOf,
                    existing: existingLeague ? existingLeague.playoffs : null,
                });
            } catch (e) {
                console.warn(`Couldn't read the playoff picture for ${leagueName}.`, e);
            }

            let leagueObj = {
                leagueId: leagueId, name: leagueName, username: username, formatBadge: formatBadge, leagueType: leagueType,
                irRules, rosterSize, picks, draftYears,
                // How many teams it has (improvements F71): market values are asked for a league this size. Missing on a manual
                // league and on one synced before this, which read as 12.
                teamCount: Number(leagueData.total_rosters) || rosters.length || null,
                // Sleeper's waiver settings (improvements S34): claim type, FAAB budget, clear days, the weekly run's day
                // and hour, daily waivers. They say whether an unrostered player is a free agent or on waivers
                // (scout/waiverStatus.js). Kept from the last sync if this response lacks them.
                waivers: waiverSettingsFrom(ls) || (existingLeague ? existingLeague.waivers || null : null),
                // A FAAB league's budget left per team, { rosterId: left }, from the rosters' waiver_budget_used, and the
                // season's last week (improvements S35, the suggested bid). null outside FAAB leagues.
                faabLeft: ls.waiver_type === 2 ? faabLeftFrom(rosters, ls.waiver_budget) : null,
                lastWeek: seasonLastWeek(ls),
                // Sleeper's starting slots in order ('QB', 'RB', 'FLEX', 'SUPER_FLEX', ...), bench left out
                // (improvements S22, round 2). A matchup's `starters` follow this order, so starters[i] fills
                // starterSlots[i]: the Scoreboard's worst benchings compare a benched player with the starter in a slot
                // he could have filled. null when Sleeper doesn't send them.
                starterSlots: Array.isArray(leagueData.roster_positions) ? leagueData.roster_positions.filter(p => p !== 'BN') : null,
                // For the Dashboard's This week card (improvements S21): each team's name by roster id, whether the
                // league also plays the median, and whether it's a guillotine league (Sleeper type 3, which the
                // format badge reads as Redraft: it is one, with no opponent). And for the Roster tab, your season
                // record, standing (and division place and playoff seed in a league with divisions) and where your points for
                // and against rank (null before anyone has played).
                teamNames: teamNamesFrom(usersData, rosters),
                medianMatch: playsMedian(ls),
                // Playoff weeks (improvements S62): where the playoffs start and how long a round is, so the Scoreboard
                // knows when to read the brackets (week/playoffBrackets.js). 0: no playoffs.
                playoffStart: Number(ls.playoff_week_start) || 0,
                playoffRoundType: Number(ls.playoff_round_type) || 0,
                season: Number(leagueData.season) || null, // the one its title belongs to (E1): it may not be this year's
                guillotine: isGuillotine(ls),
                // Auto-subs per team per week (improvements F32): 0 = off. The Lineup tab's player sheet lets you name yours.
                maxSubs: Number(ls.max_subs) || 0,
                record: myTeam ? seasonRecord(rosters, myTeam.roster_id, leagueData) : null,
                playoffs,
                reqs: autoReqs, roster: rosterDetails, globalRosterMap: globalRosterMap,
                globalPosMap: globalPosMap, sleeperStarters: sleeperStarters,
                startersAt, // when Sleeper sent that lineup: the auto-sub list takes it or a newer matchup's (F48)
                // Needed by the Matchup Simulator: rosterId identifies "us" within this
                // league's matchups endpoint response, and pprVal (already computed above for
                // the format badge) which of Sleeper's three totals its points start from (scoring.js).
                rosterId: myTeam ? myTeam.roster_id : null,
                pprVal: leagueData.scoring_settings?.rec || 0,
                // The league's own scoring (improvements S37): Sleeper's scoring_settings without its zeros. Every
                // projection and past score is worked out with it (scoring.js, S49). Missing on a league synced before.
                scoring: compactScoring(leagueData.scoring_settings),
                // Preserve this league's existing rankings assignment across a re-sync rather
                // than rebuilding it from whatever happens to be currently active in State --
                // a re-sync should only refresh roster/matchup data, not silently reassign
                // rankings. A genuinely new league starts with nothing assigned.
                rosRankings: existingLeague ? existingLeague.rosRankings : [],
                weeklyRankings: existingLeague ? existingLeague.weeklyRankings : [],
                rosRankingsUpdatedAt: existingLeague ? existingLeague.rosRankingsUpdatedAt : null,
                weeklyRankingsUpdatedAt: existingLeague ? existingLeague.weeklyRankingsUpdatedAt : null,
                rosRankingSetId: existingLeague ? existingLeague.rosRankingSetId : null,
                weeklyRankingSetId: existingLeague ? existingLeague.weeklyRankingSetId : null,
                // Dynasty and keeper leagues' In-Season set and "I'm competing" (improvements S23).
                seasonRankingSetId: existingLeague ? (existingLeague.seasonRankingSetId || null) : null,
                powerCompeting: existingLeague ? !!existingLeague.powerCompeting : false,
                // Market QB prices in a superflex league on a 1QB list (S24, round 9).
                qbMarketPrices: existingLeague && existingLeague.qbMarketPrices ? true : undefined,
                // The Roster tab's Sort by In-Season (improvements S24).
                rosterSortSeason: existingLeague && existingLeague.rosterSortSeason ? true : undefined,
                // Keeper leagues (S23, round 10): how many players Sleeper lets each team keep (its max_keepers is 1 in
                // every other league type, so only kept here), and your League style, carried over like the sets.
                maxKeepers: leagueType === 'keeper' ? (Number(leagueData.settings?.max_keepers) || null) : null,
                keeperStyle: existingLeague && existingLeague.keeperStyle === 'redraft' ? 'redraft' : undefined,
                seasonMovedToRos: existingLeague && existingLeague.seasonMovedToRos ? true : undefined,
                // Yours, like the rankings assignment: whether you pay for this league (Edit mode's "$ Paid", S21).
                paid: existingLeague ? !!existingLeague.paid : false,
                // Whether you run it on Sleeper, co-commissioners included: the Commissioner page (S71). Its draft order's rule
                // and your edits there are yours, and carried over.
                commish: usersData.some(u => u.user_id === userId && u.is_owner === true),
                draftOrder: existingLeague && existingLeague.draftOrder ? existingLeague.draftOrder : undefined,
                // What you dismissed, and the posts you copied, in the Commissioner page's lineup check (S70), carried over too.
                lineupCopied: existingLeague && existingLeague.lineupCopied ? existingLeague.lineupCopied : undefined,
                lineupDismissed: existingLeague && existingLeague.lineupDismissed ? existingLeague.lineupDismissed : undefined,
                // The league's id last season, once it has followed a renewal (leagues/renewal.js).
                renewedFrom: existingLeague && existingLeague.renewedFrom ? existingLeague.renewedFrom : undefined,
                // Its earlier seasons on Sleeper (leagues/pastSeasons.js): last season's id, and the list once looked up.
                previousId: previousLeagueId(leagueData),
                pastSeasons: existingLeague && existingLeague.pastSeasons ? existingLeague.pastSeasons : undefined,
                // "Not now" to keeping one of a league saved twice (leagues/renewalPrompt.js): not asked again.
                keptTwice: existingLeague && existingLeague.keptTwice ? true : undefined,
                // A renewal waiting for your answer (leagues/renewal.js): this sync's, else the last one's.
                renewal: renewal || (mayBeRenewed(leagueData) && existingLeague && existingLeague.renewal) || undefined,
                // Set only here, i.e. only once every Sleeper fetch above has succeeded. A league
                // that fails during Sync All keeps its previous object, and with it its previous
                // lastSyncedAt -- which is exactly what the dashboard row's age label surfaces.
                lastSyncedAt: Date.now()
                // lastSyncFailedAt is deliberately NOT carried over from existingLeague the way
                // the fields above are: rebuilding leagueObj without it is what clears the
                // dashboard's "Last sync failed" flag once a league syncs cleanly again. If this
                // object ever starts spreading existingLeague, clear the field explicitly.
            };

            // Capture the "what changed" diff before existingLeague's roster is overwritten below.
            // Only meaningful for a re-sync of a league we'd already stored a roster for --
            // a brand-new league (existingLeague null) has nothing to diff against, and every
            // player would show up as "Added", which isn't useful signal.
            // Nor is another team's roster: the same league synced under another username.
            const sameTeam = existingLeague && (existingLeague.rosterId == null || existingLeague.rosterId === leagueObj.rosterId);
            const changes = sameTeam ? diffRosterChanges(existingLeague.roster, rosterDetails) : null;
            const rosterDiff = isRefresh && showChangeSummary ? changes : null; // what its message names

            if (existingIdx !== -1) State.leagues[existingIdx] = leagueObj;
            else State.leagues.push(leagueObj);
            rosterSaved = true;
            // The changes are kept two weeks (improvements N9). Bulk syncs add all their leagues as one, from what this returns.
            const saveSynced = () => { if (saveLeagues() && changes) recordRosterChanges([{ leagueId, leagueName, ...changes }]); };
            // The header's and Dashboard's league lists name leagues by id: redraw them for a league that moved to its
            // renewed id (a bulk sync redraws once after its loop).

            // A single league's refresh that finishes after you've switched to another league (the Roster tab's Sync
            // button, or S29's automatic sync after a new trade; improvements S29, round 7): save it and leave you where
            // you are. Making it active again here put its data under the other league's name in the header, and its
            // rankings, lineup and redraw would land on the league you're looking at. Bulk syncs (skipSave) step
            // through the leagues on purpose and aren't affected.
            const background = isRefresh && !skipSave && !!existingLeague && !!State.activeLeagueId && State.activeLeagueId !== leagueId;
            if (background) {
                saveSynced();
                refreshLeaguePanel(); // its record, status and to-dos (improvements M20)
                if (btn) { btn.innerText = 'Sync Sleeper waivers & trades'; btn.disabled = false; }
                if (rosterDiff && (rosterDiff.added.length || rosterDiff.dropped.length || rosterDiff.newlyOut.length)) {
                    showToast(`${leagueName}: ${toastPrefix}${rosterChangeText(rosterDiff)}`);
                }
                askAboutRenewals();
                return changes || true;
            }

            State.activeLeagueId = leagueId;
            // Load this league's own rankings before optimizeLineup below reads State: a league
            // synced for the first time has none, and keeping the previous league's meant its
            // first lineup was built from them and its first rankings save copied them into its
            // legacy slots (improvements F4). A re-sync keeps its assignment (leagueObj above),
            // so this reloads the same rankings. The card display is refreshed here only for a
            // single-league sync: the bulk callers refresh it once after their loop.
            hydrateRankingsForLeague(leagueObj);
            if (!skipSave) updateRankingsMetaDisplay();
            // Bulk callers (importAllSleeperLeagues, syncAllLeagues) pass skipSave=true and
            // write to localStorage once after their loop finishes, instead of every iteration
            // serializing the entire State.leagues array to disk.
            if (!skipSave) {
                saveSynced();
                saveQuietly(KEYS.mls.activeLeague, State.activeLeagueId);
            }

            if (!isRefresh) {
                const nLeagueNameEl = document.getElementById('newLeagueName');
                const sLeagueIdEl = document.getElementById('sleeperLeagueId');
                if (nLeagueNameEl) nLeagueNameEl.value = "";
                if (sLeagueIdEl) sLeagueIdEl.value = "";
                refreshLeagueDropdown(); 
                loadActiveLeagueData();
            }
            
            // A bulk sync (skipSave: Sync All, Import All) computes each league's lineup without drawing it or saving the
            // lineup maps: the caller saves once and redraws the league you're on once after its loop (improvements F25).
            // Drawing here redrew the Lineup and Roster tabs, Power Rankings and the Scoreboard once per league, hidden
            // or not, and saved every league's lineups each time: most of Sync All's time on a phone.
            optimizeLineup(true, false, { batch: skipSave });
            if (!skipSave) { loadRosterTab(); scout.ifLoaded((m) => m.syncTradeIdeas()); } // Trade ideas on screen read the new rosters (S61)
            
            if (btn) flashButton(btn, isRefresh ? "Sync complete" : "Synced successfully", false, isRefresh ? 'Sync Sleeper waivers & trades' : "Sync Sleeper");

            if (rosterDiff && (rosterDiff.added.length || rosterDiff.dropped.length || rosterDiff.newlyOut.length)) {
                showToast(toastPrefix + rosterChangeText(rosterDiff));
            }

            if (typeof updatePulsePrompts === 'function') updatePulsePrompts();
            // A single sync asks about renewed leagues (improvements F35, round 3); bulk syncs ask once after their loop.
            if (!skipSave) askAboutRenewals();
            return changes || true;

        } catch(err) {
            console.error(err);
            // Stamp the failure on the stored league so the dashboard row can flag it. The only
            // trace of a failed sync used to be a toast -- Sync All's summary names the leagues
            // it couldn't reach, but that's gone in seconds, and the row's age label reads off
            // lastSyncedAt, so a league that synced fine yesterday and failed today still looked
            // healthy until the 2-day staleness threshold caught up. Cleared on the next
            // success, where leagueObj is rebuilt without this field.
            //
            // A brand-new league whose first sync failed was never stored, so there's nothing to
            // find here -- correct, since there's no stale roster to warn about. Likewise a sync
            // that throws after rosterSaved: the stored roster is the fresh one, so the flag
            // would be a false alarm.
            try {
                const failedLeague = rosterSaved ? null : State.leagues.find(x => x.leagueId === leagueId);
                if (failedLeague) {
                    failedLeague.lastSyncFailedAt = Date.now();
                    // Bulk callers (importAllSleeperLeagues, syncAllLeagues) pass skipSave=true
                    // and write State.leagues once after their loop, which picks this up along
                    // with that run's successes.
                    if (!skipSave) {
                        saveLeagues();
                        // Single-league syncs don't otherwise re-render the dashboard, so the row
                        // would keep showing the old age label until something else redrew it.
                        // Sync All does its own render in the finally, after the whole loop.
                        if (typeof renderLeagueManager === 'function') renderLeagueManager();
                    }
                }
            } catch (e) {
                // Never let flagging the failure swallow the failure itself -- the toast below
                // is the part the user actually needs.
                console.error(e);
            }
            if (btn) flashButton(btn, "Sync failed", true, isRefresh ? 'Sync Sleeper waivers & trades' : "Sync Sleeper");
            // onError (improvements M5): the form shows an error about one of its fields under it, and returns true.
            if (!suppressErrorToast && !(onError && onError(err))) showToast(`Sync error:\n${err.message}`, { isError: true });
            return false;
        }
    }

    export const addAndSyncLeague = function(btn) {
        const userField = document.getElementById('sleeperUsername');
        const idField = document.getElementById('sleeperLeagueId');
        const username = userField?.value.trim() || "";
        const leagueId = idField?.value.trim() || "";
        clearFieldError(userField);
        clearFieldError(idField);
        if (!leagueId) showFieldError(idField, 'Type the league ID, or use Import all my leagues below.', { focus: !!username });
        if (!username) showFieldError(userField, 'Type your Sleeper username first.');
        if (!username || !leagueId) return;
        // Just the label changes here -- flashButton (called inside processSleeperData once
        // the sync finishes) handles the actual color flash and restores the button to its
        // "Sync Sleeper" text afterward. Previously this line also force-set an inline
        // background color, which flashButton would then capture as the color to restore to
        // once its flash finished -- permanently overriding the button's real ".btn-blue" CSS
        // color with this purple for the rest of the session after the first sync.
        if (btn) { btn.innerText = "Syncing…"; }
        const onError = (err) => (err.noSuchUser && showFieldError(userField, err.message, { asked: username }))
            || (err.noSuchLeague && showFieldError(idField, 'Sleeper has no league with this ID.', { asked: leagueId }));
        processSleeperData(username, leagueId, btn, false, {}, false, false, false, { onError });
    };

    // "Added: A, B · Dropped: C · Now OUT: D", the single-league sync's summary.
    function rosterChangeText(diff) {
        const parts = [];
        if (diff.added.length) parts.push(`Added: ${formatNameList(diff.added)}`);
        if (diff.dropped.length) parts.push(`Dropped: ${formatNameList(diff.dropped)}`);
        if (diff.newlyOut.length) parts.push(`Now OUT: ${formatNameList(diff.newlyOut)}`);
        return parts.join(' \u00b7 ');
    }

    // The Roster tab's Sync button while a sync runs (its own, or S29's automatic one).
    const ROSTER_SYNC_BUSY_HTML = `<span style="display: flex; align-items: center; justify-content: center; gap: 6px;">${loadingShape(20)} Syncing\u2026</span>`;

    // S29's automatic sync after a trade made since the last sync (improvements S29, rounds 6 and 7): the Sync button's
    // own sync, with its spinner and summary, the summary saying why ("Synced for your trade on Sep 8: Added: …"), and
    // no error toast (the past-trade box falls back to what it showed). Resolves to processSleeperData's result.
    export function syncLeagueForTrade(league, reason) {
        const btn = document.getElementById('rosterSyncBtn');
        if (btn) btn.innerHTML = ROSTER_SYNC_BUSY_HTML;
        return processSleeperData(league.username, league.leagueId, btn, true, {}, true, true, false, { toastPrefix: reason ? `${reason}: ` : '' });
    }

    export const syncActiveLeague = function(league = getActiveLeague()) {
        if (!league || !league.leagueId || league.leagueId.startsWith('manual_') || !league.username) {
            showToast("Only Sleeper-synced leagues can be refreshed via this button.", { isError: true }); return;
        }
        const btn = document.getElementById('rosterSyncBtn');
        if (btn) btn.innerHTML = ROSTER_SYNC_BUSY_HTML;
        // showChangeSummary=true: this is a single, user-initiated re-sync, so a roster diff
        // toast is useful signal. The bulk "import all leagues" path deliberately leaves this
        // off (see importAllSleeperLeagues) since a diff per league would be noisy there.
        return processSleeperData(league.username, league.leagueId, btn, true, {}, false, true);
    };
