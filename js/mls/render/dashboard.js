// Moved from js/mls/legacy.js in refactor chunk 3E: the Dashboard (Setup tab) part of RENDERERS. The
// sync-log accordion (renderSyncLogs) and the Optimize All / Sync All buttons.
// Improvements S11 added the "lineups need you" box under the buttons (renderLineupNeeds); since S12 its to-dos
// are in the league cards (render/leagueCards.js) and the box is a one-line strip.
import { linkPlayerNames } from '../../shared/ui/playerCard.js';
import { updateWaiverScanSetting } from '../scout/waiverShared.js';
import { endFetchAhead, fetchAhead, getSleeperPlayerMap, getSleeperUser, sleeperLeagueSyncUrls, sleeperUserUrl } from '../../shared/api/sleeper.js';
import { escapeHtml } from '../../shared/html.js';
import { refreshGameTimes, State } from '../state.js';
import { SYNC_LOST, saveLeagues, saveLineups, saveLineupsAnd, saveQuietly } from '../save.js';
import { isBestBallLeague } from '../helpers.js';
import { refreshLeaguePanel } from '../main.js';
import { restingIn } from '../week/playoffBrackets.js';
import { askAboutRenewals } from '../leagues/renewalPrompt.js';
import { forgetLatestFinishedWeek } from '../leagues/finishedWeeks.js';
import { formatNameList, hydrateRankingsForLeague, processSleeperData, refreshLeagueDropdown, renderLeagueManager, switchActiveLeague } from '../leagues/sync.js';
import { loadRosterTab } from './roster.js';
import { KEYS } from '../../shared/storage/keys.js';
import { setToastsSuppressed, showToast, toastsAreSuppressed } from '../../shared/ui/toast.js';
import { lineupFromAnotherWeek, optimizeLineup } from './lineup.js';
import { FOLD_CHEVRON, ensureLineupProjections, formatKickoffLabel, getLineupIssues, getSleeperLineupChanges, lineupBuiltBeforeKickoff, lineupProjectionsLoaded, projectionsMissing, sleeperChangesHTML } from '../lineup/gameInfo.js';
import { crunchDismissHTML, crunchFoldHTML } from '../lineup/byeCrunch.js';
import { findChips, leagueNeedKeys, leagueNeeds, lineupIssueItems, needKindsText, needsLineupButton, needsYou } from '../lineup/issues.js';
import { scout } from '../lazy.js';
import { setLineupWeek } from '../week/pastLineup.js';
import { isManualLeague, refreshManualInjuries } from '../leagues/manualInjuries.js';
import { hasManualPlayers, matchManualPlayers } from '../leagues/manualMatch.js';
import { INFO_ICON, WARNING_ICON } from '../badges.js';
import { showTab, updateDrawerActiveState } from '../nav.js';
import { lastSyncedSummary } from '../leagues/lastSynced.js';
import { endProgress, loadingShape, setProgress, showProgressUnder } from '../../shared/ui/statusFeedback.js';


    export const renderSyncLogs = function() {
        const accordion = document.getElementById('syncLogAccordion');
        const content = document.getElementById('syncLogContent');
        const summary = document.getElementById('syncLogSummary');
        
        if (!accordion || !content || !summary) return;

        if (!State.syncLogs || State.syncLogs.length === 0) {
            accordion.style.display = 'none';
            return;
        }

        accordion.style.display = 'block';
        let totalChanges = 0;
        let html = "";

        State.syncLogs.forEach(log => {
            let changes = [];
            if (log.added.length) changes.push(`<span style="color: rgb(var(--c-green-soft)); font-weight: 500;">+ ${log.added.map(escapeHtml).join(', ')}</span>`);
            if (log.dropped.length) changes.push(`<span style="color: rgb(var(--c-text-muted)); text-decoration: line-through;">- ${log.dropped.map(escapeHtml).join(', ')}</span>`);
            if (log.newlyOut.length) changes.push(`<span style="color: rgb(var(--c-red-soft));">Out: ${log.newlyOut.map(escapeHtml).join(', ')}</span>`);
            
            if (changes.length > 0) {
                totalChanges += (log.added.length + log.dropped.length + log.newlyOut.length);
                html += `
                <div style="background: var(--surface-raise); padding: 0.6rem 0.8rem; border-radius: var(--corner-s); border-left: 2px solid rgb(var(--c-blue-text));">
                    <div style="font-weight: 600; color: var(--text-main); font-size: var(--type-label-l); margin-bottom: 0.3rem;">${escapeHtml(log.leagueName)}</div>
                    <div style="font-size: var(--type-body-s); display: flex; flex-direction: column; gap: 0.2rem;">
                        ${changes.join('')}
                    </div>
                </div>`;
            }
        });

        if (totalChanges === 0) {
            html = `<div style="font-size: var(--type-body-m); color: var(--text-muted); font-style: italic;">No roster changes detected in the last sync.</div>`;
            summary.innerText = `Recent sync logs (no changes)`;
        } else {
            summary.innerText = `Recent sync logs (${totalChanges} Change${totalChanges === 1 ? '' : 's'})`;
        }

        content.innerHTML = html;
    };

    // The roster changes this visit's last Sync All found, by league id (S12 round 8). Each league's card shows its own
    // ("Synced: + Mike Washington · − Chris Godwin"), since the Sync Logs above sit under every card, thousands of
    // pixels down on a phone. In memory only: after a reload the cards are quiet again and the logs keep the history.
    let syncChangesThisVisit = null;
    export function syncChangesFor(leagueId) {
        return (syncChangesThisVisit && syncChangesThisVisit.get(leagueId)) || null;
    }

    // "+ Mike Washington · − Chris Godwin · Tony Pollard (Out)", names kept whole (newly out ones muted). The log
    // stores a newly out player as "Tony Pollard (OUT)" (or "(IR)"): the card says "(Out)" rather than "Out: … (OUT)".
    export function syncChangesHTML(log) {
        const nb = (names) => names.map(n => escapeHtml(n).replace(/ /g, '&nbsp;')).join(', ');
        const parts = [];
        if (log.added.length) parts.push(`<span class="mls-lc-synced-add">+&nbsp;${nb(log.added)}</span>`);
        if (log.dropped.length) parts.push(`<span class="mls-lc-synced-drop">&minus;&nbsp;${nb(log.dropped)}</span>`);
        if (log.newlyOut.length) parts.push(`<span class="mls-lc-synced-out">${nb(log.newlyOut.map(n => n.replace(/\(OUT\)$/, '(Out)')))}</span>`);
        return parts.join('<span class="mls-needs-sep"> · </span>');
    }

    // --- LINEUPS THAT NEED YOU (improvements S11; in the league cards since S12) ---
    // Every league whose lineup needs you before kickoff: a starter who's injured, in your Sleeper IR slot or on
    // bye, or an empty starting slot. Each says what to do ("Justin Jefferson is Doubtful: start CeeDee Lamb
    // instead?"), when the first of those games kicks off, and has the buttons that fix it: Open lineup (a swap or
    // an activation) and Find <pos> (a pickup, on Top Available). And the leagues whose lineup differs from the one
    // on Sleeper, with the changes.
    // The rule is getLineupIssues, the one the Lineup tab's box uses, read from each league's lineup in
    // State.manualStartersMap / manualBenchMap without switching leagues. Manual and hand-off leagues have
    // no IR slot (only a Sleeper sync sets isReserve) and no Sleeper lineup to compare.
    // Since S12 (owner's choice: one League Command Center) each league's to-dos and Sleeper changes sit in that
    // league's card (render/leagueCards.js), and the box under the buttons (#lineupNeedsBox) is a one-line strip:
    // the count, ✕ and "Sync All again". It's always on (owner's decision, S11 round 3): drawn from the lineups as
    // they are now on every Dashboard render, so a fixed league drops off. ✕ hides the strip and the cards' to-dos
    // for the session (State.lineupNeedsDismissed, in memory) until a league it didn't list needs you, or the next
    // Optimize All or Sync All.
    const DAY_MS = 24 * 60 * 60 * 1000;
    // Feather arrow-down, after the strip's "Show".
    const JUMP_ICON = `<svg aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><polyline points="19 12 12 19 5 12"></polyline></svg>`;

    // { lines, sleeper, needCount, fixLeagues, setLeagues, byLeague }: lines and sleeper in league order; byLeague maps
    // a league id to its { line, sleeper, need } (line and sleeper may be missing; need is leagueNeeds' answer,
    // lineup/issues.js). The league cards, the strip and the toasts all read this; nothing else works the to-dos out.
    export function collectLineupNeeds() {
        // A playoff bye, or a season that's over (improvements S62): that lineup doesn't count this week, so nothing to do.
        const leagues = (State.leagues || []).filter(l => !isBestBallLeague(l) && !restingIn(l, State.currentNflWeek));
        const byLeague = new Map();
        const lines = [], sleeper = [];
        leagues.forEach(l => {
            const starters = State.manualStartersMap[l.leagueId] || [];
            const issues = getLineupIssues(starters, l, State.manualBenchMap[l.leagueId] || []);
            const items = lineupIssueItems(issues);
            const entry = {};
            if (items.length > 0) {
                entry.line = { league: l, issues, items, needs: needsYou(items) };
                lines.push(entry.line);
            }
            const changes = getSleeperLineupChanges(l, starters);
            if (changes) {
                entry.sleeper = { league: l, changes };
                sleeper.push(entry.sleeper);
            }
            entry.need = leagueNeeds({ items, sleeper: changes });
            byLeague.set(l.leagueId, entry);
        });
        // Leagues that need you (improvements F12): something to fix, or a change to set on Sleeper. Each kind counted
        // apart for the words after the count; a league with both is in both.
        const needs = [...byLeague.values()].map(e => e.need);
        const needCount = needs.filter(n => n.needs).length;
        const fixLeagues = needs.filter(n => n.fix > 0).length;
        const setLeagues = needs.filter(n => n.set).length;
        return { lines, sleeper, needCount, fixLeagues, setLeagues, byLeague };
    }

    const needKeys = (needs) => [...needs.byLeague].flatMap(([id, e]) => leagueNeedKeys(id, e.need));

    // Whether ✕ has hidden the to-dos: every league that needs you now was already listed when it was pressed.
    export function lineupNeedsHidden(needs) {
        const dismissed = State.lineupNeedsDismissed;
        return !!dismissed && needKeys(needs).every(k => dismissed.has(k));
    }

    const nb = (text) => escapeHtml(text).replace(/ /g, '&nbsp;');

    // A league card's to-dos (S12; the box's line before): "Needs you · Sun 1:00 PM" (amber within a day), one item per
    // line, then its Sleeper changes as one more item ("On Sleeper: Start X · Bench Y"; owner's choice, S12 round 4:
    // inline, not folded, since setting Sleeper is often the whole job), and one row of buttons. "Set on Sleeper" when
    // the Sleeper changes are all there is; "Notes" when nothing counts (starters you kept, IR moves).
    // n: the league's collectLineupNeeds line, or null; sl: its Sleeper changes, or null.
    export function leagueTodoHTML(n, sl) {
        const league = (n || sl).league;
        const id = escapeHtml(league.leagueId);
        const name = escapeHtml(league.name || 'Unnamed league');
        const urgentSleeper = !!(sl && sl.changes.urgent);
        // Any change to set on Sleeper needs you too (improvements F12).
        const needs = !!(n && n.needs) || !!sl;
        const ms = n && n.needs ? n.issues.firstKickoffMs : NaN;
        const when = Number.isFinite(ms) ? formatKickoffLabel(new Date(ms).toISOString()) : '';
        const soon = Number.isFinite(ms) && ms - Date.now() < DAY_MS;
        const label = needs ? 'Needs you' : 'Notes';
        // One item per line, as on the Lineup tab: a league with several reads as a list, not a run-on sentence.
        // A Bye Crunch item is a fold (owner's choice C, S52 round 5): closed to its week's heading, then a row per slot
        // with its own Find button and a bullet per player. Kept open across the Dashboard's redraws.
        // Find carries the week (round 7): Top Available then leaves out players on bye that week.
        const findButton = (chip, week) => {
            const label = chip === 'ALL' ? 'Find players' : `Find ${chip}`;
            return ` <button type="button" class="btn btn-secondary mls-btn-sm mls-needs-find mls-crunch-find" data-action="findLeaguePlayers" data-league-id="${id}" data-pos="${escapeHtml(chip)}" data-week="${escapeHtml(String(week))}" aria-label="${label} in ${name}">${label}</button>`;
        };
        const openCrunch = new Set([...document.querySelectorAll('#leagueCards .mls-crunch-fold[open]')].map(d => d.dataset.crunchKey));
        const crunchKey = (i) => `${league.leagueId}:${i.week}`;
        const items = (n ? n.items : []).map(i => i.rows
            ? `<div class="mls-needs-item is-${i.kind}">${crunchFoldHTML(i, { key: crunchKey(i), open: openCrunch.has(crunchKey(i)), chevron: FOLD_CHEVRON, button: r => findButton(r.find, i.week),
                dismiss: crunchDismissHTML(league.leagueId, i.week, league.name || 'Unnamed league') })}</div>`
            : `<span class="mls-needs-item is-${i.kind}">${linkPlayerNames(escapeHtml(i.text), league.roster)}</span>`);
        // "Set on Sleeper:" says what kind of job it is, under the one "Needs you" label (improvements F12). An injured or
        // bye player starting there is urgent (S12 round 6): the item takes the injury color.
        if (sl) items.push(`<span class="mls-needs-item is-sleeper${urgentSleeper ? ' is-urgent' : ''}" title="As of your last sync: set it on Sleeper, then sync again to clear this.">Set on Sleeper: ${sleeperChangesHTML(sl.changes)}</span>`);
        const buttons = [];
        if ((n && needsLineupButton(n.issues)) || sl) buttons.push(`<button type="button" class="btn btn-secondary mls-btn-sm mls-needs-open" data-action="openLeagueLineup" data-league-id="${id}" aria-label="Open ${name}'s lineup">Open lineup</button>`);
        (n ? findChips(n.items) : []).forEach(chip => {
            const label = chip === 'ALL' ? 'Find players' : `Find ${chip}`;
            buttons.push(`<button type="button" class="btn btn-secondary mls-btn-sm mls-needs-find" data-action="findLeaguePlayers" data-league-id="${id}" data-pos="${escapeHtml(chip)}" aria-label="${label} in ${name}">${label}</button>`);
        });
        return `
            <div class="mls-needs-line${needs ? '' : ' is-kept-only'}">
                <div class="mls-needs-main">
                    <span class="mls-needs-head-line"><span class="mls-needs-label">${label}</span>${when ? ` <span class="mls-needs-when${soon ? ' is-soon' : ''}">${nb(when)}</span>` : ''}</span>
                    <span class="mls-needs-items is-stacked">${items.join('')}</span>
                </div>
                ${buttons.length ? `<div class="mls-needs-actions">${buttons.join('')}</div>` : ''}
            </div>`;
    }

    // Only what a league's "needs you" counts (leagueNeeds, lineup/issues.js), as plain lines, for the All leagues panel
    // (improvements M20): no notes, no buttons, and names aren't links, since a click there switches to the league.
    export function leagueFlagsHTML(n, sl) {
        const lines = (n ? n.items : []).filter(i => needsYou([i])).map(i => escapeHtml(i.text));
        if (sl) lines.push(`Set on Sleeper: ${sleeperChangesHTML(sl.changes, { links: false })}`);
        return lines.map(t => `<span class="mls-panel-flag">${t}</span>`).join('');
    }

    // The strip under the buttons: how many lineups need you, ✕, and "Sync All again". The to-dos themselves are
    // in the league cards. needs: collectLineupNeeds() when the caller has it.
    export function renderLineupNeeds(needs = collectLineupNeeds()) {
        const box = document.getElementById('lineupNeedsBox');
        if (!box) return;
        const shown = needs.lines.length > 0 || needs.sleeper.length > 0;
        if (!shown || lineupNeedsHidden(needs)) {
            box.hidden = true;
            box.innerHTML = '';
            return;
        }
        // One count, the kinds after it (owner's choice (a), improvements F12): "3 lineups need you · 1 to fix · 2 to set
        // on Sleeper". A change to set counts; before, it was a separate, quieter count, and a league with only notes
        // read "Nothing needs you before kickoff" above it.
        const p = needs.needCount, sl = needs.sleeper.length;
        const notesOnly = [...needs.byLeague.values()].filter(e => e.line && !e.need.needs).length;
        const title = p > 0 ? `${p} lineup${p === 1 ? ' needs' : 's need'} you`
            : `Nothing needs you before kickoff · ${notesOnly} league${notesOnly === 1 ? '' : 's'} with notes`;
        const kinds = p > 0 ? needKindsText(needs.fixLeagues, needs.setLeagues) : '';
        const sleeperPart = kinds ? `<span class="mls-needs-title-more"> · ${kinds}</span>` : '';
        // "Show" scrolls to the league's card (owner's request, S12); with several, "Show next" steps through them.
        const leagues = new Set([...needs.lines, ...needs.sleeper].map(n => n.league.leagueId)).size;
        const jump = `<button type="button" class="btn-bare mls-needs-jump" data-action="jumpToLeagueNeeds" aria-label="${leagues === 1 ? 'Show the league that needs you' : 'Show the next league that needs you'}">${leagues === 1 ? 'Show' : 'Show next'}${JUMP_ICON}</button>`;
        // The next step (owner's choice, round 5): with lineups to set, that's setting them on Sleeper, then syncing.
        const syncLink = `<button type="button" class="btn-bare mls-needs-check-link" data-action="checkSleeperNow">Sync again</button>`;
        const checkLine = `<p class="mls-needs-check">${sl > 0
            ? `Set ${sl === 1 ? 'the lineup' : 'the lineups'} on Sleeper, then ${syncLink} to clear ${sl === 1 ? 'it' : 'them'}.`
            : `${syncLink} to get the latest injury news and your current Sleeper lineups for every league.`}</p>`;
        box.innerHTML = `
            <div class="mls-needs-head">
                ${p > 0 ? WARNING_ICON : INFO_ICON}
                <span class="mls-needs-title">${title}${sleeperPart}</span>
                ${jump}
                <button type="button" class="close-banner-btn close-banner-btn-sm mls-needs-close" data-action="dismissLineupNeeds" aria-label="Hide the to-dos">✕</button>
            </div>
            ${checkLine}`;
        box.classList.toggle('has-problems', p > 0);
        box.hidden = false;
    }

    // "Last synced 9:42 AM" under Sync All / Optimize All (improvements S46; the rules are in leagues/lastSynced.js).
    // Drawn with the league cards (renderLeagueCards), so it follows Sync All, Import All, the Draft Strategist hand-off,
    // a single league's sync and the Dashboard being shown. No timer: the age is as of the last time the Dashboard drew.
    const CLOCK_ICON = '<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>';
    const FAILED_ICON = '<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>';
    export function renderLastSynced() {
        const line = document.getElementById('lastSyncedLine');
        if (!line) return;
        const sum = lastSyncedSummary(State.leagues, Date.now(), State.gameTimesByTeam);
        if (!sum) {
            line.hidden = true;
            line.innerHTML = '';
            return;
        }
        const parts = [];
        if (sum.text) parts.push(`<span class="mls-last-synced-time ${sum.stale ? 'freshness-stale' : 'freshness-ok'}" title="${escapeHtml(sum.title)}">${CLOCK_ICON}${escapeHtml(sum.text)}</span>`);
        if (sum.failed) parts.push(`<span class="mls-last-synced-failed sync-failed" title="${escapeHtml(sum.failed.title)}">${FAILED_ICON}${escapeHtml(sum.failed.text)}</span>`);
        line.innerHTML = parts.join('');
        line.hidden = false;
    }

    // ✕: hidden for the session, until a league it doesn't list now needs you (or the next run).
    export function dismissLineupNeeds() {
        State.lineupNeedsDismissed = new Set(needKeys(collectLineupNeeds()));
        renderLeagueManager();
    }

    // After Optimize All or Sync All: the box comes back even if it was closed, and the toast says how many
    // leagues need you.
    function showLineupNeedsAfterRun() {
        State.lineupNeedsDismissed = null;
        renderLeagueManager();
    }

    const needYouText = (n) => `${n} need${n === 1 ? 's' : ''} you`;

    // The Lineup tab's pointer where the Global Injury Auditor was: the Dashboard, at the Command Center (the box
    // sits under its buttons).
    export function goToLineupNeeds() {
        updateDrawerActiveState('setup');
        showTab('setup').then(() => {
            const card = document.getElementById('dashboardCommandCenter');
            if (card && card.scrollIntoView) card.scrollIntoView({ block: 'start' });
        });
    }

    // "Sync All again" (the box's footer link; named so it's clear it's the button above, owner's choice S11 round 6):
    // Sync All, which gets the latest injury news (a fresh player map), your Sleeper lineups and
    // rosters, and looks up your manual leagues' players by name (S11 round 4: it replaces the Global Injury Auditor).
    export function checkSleeperNow() {
        const btn = document.getElementById('syncAllBtn');
        if (btn && !btn.disabled) syncAllLeagues(btn);
    }

    // "Open lineup": that league, on its Lineup tab, where the matching warning sits above the lineup.
    // week (a past week's Scoreboard tile, improvements S41): that week's lineup, read-only; otherwise this week's.
    // season: an earlier season's week (S63).
    export function openLeagueLineup(leagueId, week = null, season = null) {
        const saved = (State.leagues || []).some(l => l.leagueId === leagueId);
        // A league you've left (S78) has only its past lineups: the header stays on the league you were on.
        if (!saved && !(season && (State.pastLeagues || []).some(l => l.leagueId === leagueId))) return;
        if (saved && leagueId !== State.activeLeagueId) switchActiveLeague(leagueId);
        setLineupWeek(week, season, saved ? null : leagueId);
        showTab('lineup');
        updateDrawerActiveState('lineup');
    }

    // "Find RB": nobody on that league's bench can fill the slot, so its Top Available on the Scout tab,
    // filtered to the position (as the Best Available card's View does).
    // week (Bye Crunch's Find, S52 round 7): Top Available leaves out players on bye that week, until Show all or the
    // next visit to the Scout tab some other way.
    export function findLeaguePlayers(leagueId, pos, week = null) {
        if (!(State.leagues || []).some(l => l.leagueId === leagueId)) return;
        if (leagueId !== State.activeLeagueId) switchActiveLeague(leagueId);
        scout.run((m) => m.setTopAvailableWeek(leagueId, week)); // before the tab shows, also on a first open (S20)
        updateWaiverScanSetting('mode', 'top');
        updateWaiverScanSetting('pos', pos || 'ALL');
        showTab('scout');
        updateDrawerActiveState('scout');
    }

    export const optimizeAllLineups = function(btn) {
        if (!State.leagues || State.leagues.length === 0) return;
        const origText = btn.innerHTML;
        btn.innerHTML = `${loadingShape(20)} Optimizing all…`;
        btn.disabled = true;
        btn.style.opacity = '0.8';

        // Brief timeout ensures the UI button state updates before locking the main thread
        setTimeout(async () => {
            // This week's projections first: they decide FLEX picks between positions (S12 round 5). And the kickoff
            // times (round 6): a starter whose game has started is auto-locked only once the app knows it has, so an
            // Optimize All before the scores feed answered benched Thursday's players your updated rankings no longer list.
            await Promise.all([ensureLineupProjections(), refreshGameTimes()]);
            const originalActiveId = State.activeLeagueId;
            let failed = false, saved = true;
            // The league the loop is working on. The loop stops at the first league that throws,
            // so if it's still set when the catch runs, the failure toast can name it -- every
            // league after it in the list was never reached. Cleared once the loop completes, so
            // a failure in the flush or the restore below isn't blamed on the last league.
            let workingOn = null;

            // Suppress the per-league toast optimizeLineup fires; one summary goes out below.
            setToastsSuppressed(true);

            try {
                State.leagues.forEach(l => {
                    let isBestBall = isBestBallLeague(l);
                    if (isBestBall) return; // Skip optimizing Best Ball leagues

                    workingOn = l;
                    State.activeLeagueId = l.leagueId;

                    // Hydrate this league's own rankings so the optimizer uses the correct set
                    hydrateRankingsForLeague(l);

                    optimizeLineup(true, false, { batch: true });
                });
                workingOn = null;

                // Single flush for the whole run. Each optimizeLineup call above deliberately
                // skipped this write (see its `batch` option): it serializes the entire
                // per-league map every time, so leaving them in the loop meant N leagues paid for
                // N serializations of all N leagues' lineups rather than one.
                saved = saveLineups({ lost: "your new lineups weren't saved and will be gone when you reload." });
            } catch (err) {
                // A bad ranking set used to throw
                // straight out of this timeout: toasts stayed stubbed for the rest of the session
                // and the button sat disabled reading "Optimizing All..." with no way back.
                console.error("Optimize all error:", err);
                failed = true;
            } finally {
                // However the run ended, the app has to come back usable: toasts on, the user's
                // real league re-selected, the button clickable.
                setToastsSuppressed(false);

                // switchActiveLeague re-hydrates the real active league's rankings (the loop
                // above left State.rosRankings/weeklyRankings pointing at whichever league it
                // stopped on) and calls optimizeLineup(false), which is the single render for
                // the entire batch. It must run even after a failure, or the app is left
                // displaying another league's data under the active league's header.
                try {
                    switchActiveLeague(originalActiveId);
                } catch (err) {
                    console.error("Optimize all: failed to restore the active league", err);
                    failed = true;
                }

                btn.innerHTML = origText;
                btn.disabled = false;
                btn.style.opacity = '1';
            }

            if (failed) {
                // showToast renders plain text, so the (Sleeper-set) league name needs no escaping.
                const msg = workingOn
                    ? `Stopped at "${workingOn.name || 'Unnamed league'}", so leagues after it weren't re-optimized. Try Optimize only again.`
                    : "Lineups were optimized, but saving them or restoring your league didn't finish. Try Optimize only again.";
                showToast(msg, { isError: true });
            } else if (!saved) {
                showLineupNeedsAfterRun(); // the save says why (improvements F40)
            } else {
                let managedLeaguesCount = State.leagues.filter(l => !isBestBallLeague(l)).length;
                showLineupNeedsAfterRun();
                // How many need you, and of what kind, as the strip says it (improvements F12; S12 round 6 added the
                // Sleeper count: "Successfully optimized 14 lineups!" read oddly over 14 lineups still to set there).
                const after = collectLineupNeeds();
                const extras = after.needCount > 0 ? [needYouText(after.needCount), needKindsText(after.fixLeagues, after.setLeagues)] : [];
                showToast(extras.length
                    ? `Optimized ${managedLeaguesCount} lineups · ${extras.join(' · ')}`
                    : `Successfully optimized ${managedLeaguesCount} lineups!`);
            }
        }, 50);
    };

// Lineups for another week, or optimized before this week's projections were in (improvements F50): rebuilt by the
// Dashboard once this week's kickoffs and projections are in (or, for the week, the projections known missing).
const weekReady = () => State.gameTimesFetchedForWeek === State.currentNflWeek && (lineupProjectionsLoaded() || projectionsMissing());
const lineupOutOfDate = (l) => !isBestBallLeague(l) && (lineupFromAnotherWeek(l)
    || (State.projectionlessLineups.has(l.leagueId) && !!State.manualStartersMap[l.leagueId]));
// Loads what they're waiting for, then draws the cards again, which rebuilds them (below).
let newWeekRedraw = null;
export function redrawForNewWeek() {
    if (newWeekRedraw || State.currentNflWeek == null || !(State.leagues || []).some(lineupOutOfDate)) return;
    newWeekRedraw = Promise.all([ensureLineupProjections(), refreshGameTimes()]).finally(() => { newWeekRedraw = null; }).then(() => {
        const dashboard = document.getElementById('setupTab');
        if (!weekReady()) return;
        if (dashboard && dashboard.classList.contains('active')) { if ((State.leagues || []).some(lineupReadyToRebuild)) renderLeagueManager(); }
        else if (rebuildable().some(lineupReadyToRebuild)) refreshLeaguePanel(); // All leagues, on the other tabs (improvements M20)
    });
}
const lineupReadyToRebuild = (l) => !isBestBallLeague(l) && weekReady() && (lineupFromAnotherWeek(l) || (lineupProjectionsLoaded() && lineupOutOfDate(l)));

// The Lineup tab rebuilds the league it shows, and mustn't have its lineup replaced under it (improvements M20).
function rebuildable() {
    const onScreen = document.getElementById('lineupTab')?.classList.contains('active') ? shownLeagueId() : null;
    return (State.leagues || []).filter(l => l.leagueId !== onScreen);
}
// The league the header names: Sync All makes each league the active one in turn while it runs.
export const shownLeagueId = () => document.getElementById('headerLeagueSelect')?.value || String(State.activeLeagueId);

// Leagues whose saved lineup was built before a kickoff that now pins someone where it didn't put him
// (lineupBuiltBeforeKickoff, lineup/gameInfo.js; improvements F7), re-optimized so each card's Sleeper changes name the
// best change still allowed: the answer you'd get from the Lineup tab (owner's choice). Run on every Dashboard render
// (renderLeagueCards), and before All leagues reads the lineups on another tab (improvements M20); it costs a check per league, and a re-optimize only for a league a kickoff caught. Quiet (no
// toast), locks and auto-lock overrides kept, the active league included. The active league and its rankings are
// restored without switchActiveLeague, which would redraw the Dashboard from inside its own render.
export function reoptimizeKickedOffLeagues() {
    const leagues = rebuildable().filter(l => lineupBuiltBeforeKickoff(l) || lineupReadyToRebuild(l));
    if (leagues.length === 0) { redrawForNewWeek(); return; }
    const originalActiveId = State.activeLeagueId;
    const wereSuppressed = toastsAreSuppressed(); // Sync All or Optimize All may be running
    setToastsSuppressed(true);
    try {
        leagues.forEach(l => {
            State.activeLeagueId = l.leagueId;
            hydrateRankingsForLeague(l);
            optimizeLineup(true, false, { batch: true });
        });
        saveLineups({ auto: true });
    } catch (err) {
        console.warn('Re-optimizing after a kickoff did not finish; the cards still leave out locked players.', err);
    } finally {
        setToastsSuppressed(wereSuppressed);
        State.activeLeagueId = originalActiveId;
        hydrateRankingsForLeague((State.leagues || []).find(x => x.leagueId === originalActiveId));
    }
}

// Manual players looked up in Sleeper by name (improvements S49), so their projections show and their team and position
// are current; then the changed leagues' lineups are redone (locks kept). At start-up (init.js), after a player is added
// and after a Draft Strategist hand-off. Quiet if Sleeper's players don't load: the next visit or Sync All tries again.
export async function matchNewManualPlayers() {
    if (!State.leagues.some(hasManualPlayers)) return;
    let playerMap;
    try { playerMap = await getSleeperPlayerMap(); } catch (e) { console.warn("Manual players weren't matched to Sleeper.", e); return; }
    const changed = matchManualPlayers(State.leagues, playerMap);
    saveLeagues({ auto: true });
    if (!changed.length) return;
    changed.forEach(l => {
        if (!State.manualStartersMap[l.leagueId]) return;
        // The saved lineup keeps copies of its players, and a Best Ball one isn't redone below.
        const now = new Map(l.roster.map(p => [p.id, p]));
        [...State.manualStartersMap[l.leagueId].map(s => s.player), ...(State.manualBenchMap[l.leagueId] || [])].forEach(p => {
            const r = p && now.get(p.id);
            if (r) Object.assign(p, { team: r.team, pos: r.pos });
        });
        State.projectionlessLineups.add(l.leagueId);
    });
    saveLineups({ auto: true });
    // Redone even without projections: a corrected position can leave him in a slot he can't fill. The open league directly,
    // since refreshLineupStats skips its turn while another refresh runs.
    await ensureLineupProjections();
    reoptimizeProjectionlessLeagues();
    if (changed.some(l => l.leagueId === State.activeLeagueId) && State.manualStartersMap[State.activeLeagueId]) optimizeLineup(true, false, { background: true });
}

// Leagues whose lineup was optimized before this week's projections loaded (State.projectionlessLineups), other than the
// active one, re-optimized once they're here (S12 round 5; refreshLineupStats calls this when it loads them). Before,
// only the active league was redone, so the Dashboard's to-dos and Sleeper changes for the rest stayed on position
// rank alone until each Lineup tab was opened. Quiet (no toast), locks kept, like Optimize All's loop.
export function reoptimizeProjectionlessLeagues() {
    const originalActiveId = State.activeLeagueId;
    const leagues = (State.leagues || []).filter(l => l.leagueId !== originalActiveId && State.projectionlessLineups.has(l.leagueId));
    if (leagues.length === 0) return;
    const wereSuppressed = toastsAreSuppressed();
    setToastsSuppressed(true);
    try {
        leagues.forEach(l => {
            State.projectionlessLineups.delete(l.leagueId);
            if (isBestBallLeague(l)) return;
            State.activeLeagueId = l.leagueId;
            hydrateRankingsForLeague(l);
            optimizeLineup(true, false, { batch: true });
        });
        saveLineups({ auto: true });
    } catch (err) {
        console.warn('Re-optimizing with projections did not finish; Optimize all redoes every league.', err);
    } finally {
        setToastsSuppressed(wereSuppressed);
        if (State.leagues.some(x => x.leagueId === originalActiveId)) switchActiveLeague(originalActiveId);
    }
}

// Sync All. quiet (the starter alert's refresh before a kickoff window, improvements N2: js/mls/lineup/starterAlert.js):
// no button and no summary toast, the same sync otherwise. Resolves when it has finished; a Sync All already running is
// awaited rather than started again.
let syncAllRunning = null;
export const syncAllLeagues = function(btn, { quiet = false } = {}) {
        // One you tap also re-reads the latest finished week when it's next needed (Q2b), even if it joins a quiet one.
        const forgotten = quiet ? null : forgetLatestFinishedWeek();
        if (syncAllRunning) return syncAllRunning;
        if (!State.leagues || State.leagues.length === 0) return Promise.resolve();
        
        // Sleeper connections are re-synced. Manual and hand-off leagues have nothing to sync, but their
        // players' injury statuses are looked up by name and their lineups re-optimized (improvements S11,
        // round 4, in place of the Global Injury Auditor).
        const sleeperLeagues = State.leagues.filter(l => l.leagueId && !l.leagueId.startsWith('manual_') && l.username && l.username !== "Manual");
        const manualLeagues = State.leagues.filter(l => isManualLeague(l) && !isBestBallLeague(l) && (l.roster || []).length > 0);

        if (sleeperLeagues.length === 0 && manualLeagues.length === 0) {
            if (!quiet) showToast("No Sleeper-synced leagues to refresh.", { isError: true });
            return Promise.resolve();
        }

        btn = quiet ? null : btn;
        const origText = btn ? btn.innerHTML : '';
        // The label is built once; the loop below changes only the span's text for "Syncing 2/5…" (F2). The wait is
        // long and its progress known, so it's shown by Material's progress bar under the button (improvements M3),
        // not a spinner: one step per league synced.
        let progressBar = null;
        if (btn) {
            btn.innerHTML = `<span class="sync-progress-label">Syncing all…</span>`;
            btn.disabled = true;
            btn.style.opacity = '0.8';
            // Indeterminate until the first league starts (the player file comes first, seconds on a phone).
            if (sleeperLeagues.length > 0) progressBar = showProgressUnder(btn, 'Syncing your leagues', null, { unit: 'leagues' });
        }
        const progressLabel = btn ? btn.querySelector('.sync-progress-label') : null;

        let finished;
        syncAllRunning = new Promise(resolve => { finished = resolve; });
        // Brief timeout ensures UI button state updates before locking the main thread
        setTimeout(() => (async () => {
            // processSleeperData makes each league active in turn (it's shared with the
            // single-league sync, where that's the point), so without this the loop ended on
            // whichever league synced last: the header still named yours, but the Lineup and
            // Roster tabs showed the last league's roster scored with your league's rankings,
            // and the app reopened on that league next visit. Put back in the finally below,
            // the same way optimizeAllLineups restores it.
            const originalActiveId = State.activeLeagueId;
            const idsBefore = State.leagues.map(l => l.leagueId).join();
            try {
                // Every league's requests start now, in the background, 6 at a time, while the leagues are still
                // worked through one by one below (improvements F26: on a phone the waiting was most of a sync).
                const usernames = [...new Set(sleeperLeagues.map(l => l.username))];
                fetchAhead([...usernames.map(sleeperUserUrl), ...sleeperLeagues.flatMap(sleeperLeagueSyncUrls)]);
                // Preload the heavy player map ONCE to save massive API bandwidth
                // forceRefresh: Sync All is also the "check Sleeper now" for injuries (it replaced the
                // Global Injury Auditor, which did the same), so it wants today's statuses, not the cached map
                // (since F26: a Sync All you tap always asks, the quiet one keeps a copy under 10 minutes old, and an
                // unchanged file is neither downloaded nor unpacked again).
                // This week's projections too, so every league re-optimized below can use them (S12 round 5).
                // Each Sleeper user once, not once per league (F26); a failed lookup leaves it to that league's sync.
                const userIds = new Map();
                const [playerMap] = await Promise.all([getSleeperPlayerMap({ forceRefresh: true, keepFor: quiet ? undefined : 0 }), ensureLineupProjections(), refreshGameTimes(),
                    forgotten,
                    ...usernames.map(u => getSleeperUser(u).then(user => { if (user && user.user_id) userIds.set(u, user.user_id); }).catch(() => {}))]);
                const preloaded = { playerMap }; 

                let successCount = 0;
                // processSleeperData returns false when a league couldn't be reached, and the
                // suppressErrorToast=true we pass below means that failure makes no noise of
                // its own. Counting only the successes and reporting "Successfully synced 5
                // leagues!" said nothing about the three now sitting on stale rosters -- you'd
                // go set lineups off them. Track the misses and name them, the way
                // importAllSleeperLeagues already does.
                let failedLeagueNames = [];
                let newLogs = [];

                // Suppress the per-league toasts processSleeperData fires during the loop; one
                // summary goes out below. Turned back off in the finally, not here: the loop
                // can throw, and restoring only on the happy path used to mean the catch's
                // error toast went to a no-op stub and every toast in the app stayed
                // dead for the rest of the session.
                setToastsSuppressed(true);

                for (let i = 0; i < sleeperLeagues.length; i++) {
                    let l = sleeperLeagues[i];
                    // Mirrors importAllSleeperLeagues' per-league progress text below, instead
                    // of a static "Syncing All..." for the whole loop regardless of how many
                    // leagues or how long it takes. The bar shows the leagues already done.
                    if (progressLabel) progressLabel.textContent = `Syncing ${i + 1}/${sleeperLeagues.length}…`;
                    setProgress(progressBar, i, sleeperLeagues.length);
                    // processSleeperData re-optimizes the league it just synced, and the optimizer
                    // reads whatever rankings are in State -- so load THIS league's first, or every
                    // league gets a lineup built from the originally active league's rankings.
                    hydrateRankingsForLeague(l);
                    // isRefresh = true, suppressErrorToast = true, showChangeSummary = true, skipSave = true
                    let result = await processSleeperData(l.username, l.leagueId, null, true, { ...preloaded, userId: userIds.get(l.username) }, true, true, true);
                    
                    if (result) {
                        successCount++;
                        // If it returned our rosterDiff object with actual changes, log it
                        if (typeof result === 'object' && (result.added.length || result.dropped.length || result.newlyOut.length)) {
                            newLogs.push({
                                leagueId: l.leagueId,
                                leagueName: l.name,
                                added: result.added,
                                dropped: result.dropped,
                                newlyOut: result.newlyOut
                            });
                        }
                    } else {
                        failedLeagueNames.push(l.name || l.leagueId);
                    }
                }
                setProgress(progressBar, sleeperLeagues.length, sleeperLeagues.length);

                // Manual and hand-off leagues: today's injury statuses by name, then a fresh lineup (locks kept),
                // the way Optimize All builds one, so an Out player there is benched where someone can replace
                // him and the "lineups need you" boxes name the rest. Their lineups are written below.
                matchManualPlayers(State.leagues, playerMap); // a name Sleeper has learned since, or a new team (S49)
                const manualChecked = refreshManualInjuries(manualLeagues, playerMap);
                manualChecked.forEach(l => {
                    State.activeLeagueId = l.leagueId;
                    hydrateRankingsForLeague(l);
                    optimizeLineup(true, false, { batch: true });
                });
                // Every league and its new lineup, once (each league's sync computes it without saving: improvements F25),
                // and together, so a full browser can't keep the lineups without the rosters (F40). One write after the
                // loop instead of one per league. The active league is put back first so the one saved is yours, not the
                // last synced.
                if (originalActiveId && State.leagues.some(x => x.leagueId === originalActiveId)) State.activeLeagueId = originalActiveId;
                saveLineupsAnd(['leagues'], { lost: SYNC_LOST, auto: quiet });
                saveQuietly(KEYS.mls.activeLeague, State.activeLeagueId);

                // Save logs to state and local storage
                State.syncLogs = newLogs;
                // And on each league's card for the rest of the visit (S12 round 8): the logs sit under every card.
                syncChangesThisVisit = new Map(newLogs.map(log => [log.leagueId, log]));
                saveQuietly(KEYS.mls.syncLogs, JSON.stringify(State.syncLogs));
                
                // Toast a summary that accounts for every league we tried, not just the ones
                // that worked: a miss here is a roster you'd go on to set a lineup off, so it
                // gets named rather than quietly dropped from the count.
                const failedCount = failedLeagueNames.length;
                // One short line, since phones wrap a long toast onto many lines (owner's request, S11 round 7):
                // "Synced 2 leagues + 1 manual · 1 with roster changes · 2 lineups need you". The details are on
                // screen already: the Sync Logs open by themselves, and the box under the buttons lists the lineups.
                // A sync with nothing else to say keeps its old wording; a failed league keeps its own sentence.
                const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
                const after = collectLineupNeeds();
                const needYou = after.needCount;
                const extras = [];
                if (newLogs.length > 0) extras.push(`${newLogs.length} with roster changes`);
                if (needYou > 0) extras.push(`${plural(needYou, 'lineup')} need${needYou === 1 ? 's' : ''} you`, needKindsText(after.fixLeagues, after.setLeagues));
                const manualPart = manualChecked.length > 0 ? ` + ${manualChecked.length} manual` : '';
                let summaryMsg;
                if (sleeperLeagues.length === 0) {
                    summaryMsg = [`Checked injuries in ${plural(manualChecked.length, 'manual league')}`, ...extras].join(' · ');
                } else if (failedCount > 0) {
                    summaryMsg = `Synced ${successCount} of ${sleeperLeagues.length}. Couldn't reach: ${formatNameList(failedLeagueNames)} — try again.`;
                    if (extras.length) summaryMsg += `\n\n${extras.join(' · ')}`;
                } else if (extras.length === 0 && !manualPart) {
                    summaryMsg = `Successfully synced ${plural(successCount, 'league')}!`;
                } else {
                    summaryMsg = [`Synced ${plural(successCount, 'league')}${manualPart}`, ...extras].join(' · ');
                }
                // force: toasts are still suppressed here (the finally below is what clears the
                // flag) and this summary is the whole point of having suppressed them.
                // A partial sync is shown as an error so it doesn't read like an all-clear --
                // that also gets it the dismiss button and a longer window, which it needs:
                // there are league names in there the person has to read and act on.
                if (!quiet) showToast(summaryMsg, {
                    isError: failedCount > 0,
                    force: true,
                    duration: failedCount > 0 ? 9000 : undefined
                });

                // Re-render the logs accordion
                renderSyncLogs();
                
                // UX: Automatically open the accordion if there were changes so they don't have to hunt for them
                const accordion = document.getElementById('syncLogAccordion');
                if (accordion && !quiet) accordion.open = newLogs.length > 0;
            } catch (err) {
                console.error("Sync all error:", err);
                if (!quiet) showToast("An error occurred while syncing leagues.", { isError: true, force: true });
            } finally {
                endFetchAhead();
                setToastsSuppressed(false);

                endProgress(progressBar);
                if (btn) {
                    btn.innerHTML = origText;
                    btn.disabled = false;
                    btn.style.opacity = '1';
                }

                // Restore your league even if the loop threw partway: switchActiveLeague puts
                // back its id AND its rankings (the loop left State holding the last synced
                // league's), and re-renders the header, league manager and active tab.
                // A league that followed its renewal (improvements F35, round 2) is found by the id it came from.
                const restoreId = State.leagues.some(x => x.leagueId === originalActiveId) ? originalActiveId
                    : (State.leagues.find(x => x.renewedFrom && x.renewedFrom === originalActiveId) || {}).leagueId;
                // A league that moved to its renewed id: the header's list names it by its old one until redrawn.
                if (State.leagues.map(l => l.leagueId).join() !== idsBefore) refreshLeagueDropdown();
                if (originalActiveId && restoreId) {
                    try { switchActiveLeague(restoreId); } catch (e) { console.error('Sync all: could not restore the active league.', e); }
                }

                // Refresh data states natively
                if (typeof renderLeagueManager === 'function') renderLeagueManager();
                if (typeof loadRosterTab === 'function') loadRosterTab();
                optimizeLineup(false);

                // Every league's lineup is final now (each synced league was re-optimized, yours last):
                // the to-dos come back even if ✕ hid them.
                State.lineupNeedsDismissed = null;
                renderLeagueManager();
                // Renewed leagues waiting to move (improvements F35, round 3): one window for all of them. Not on the
                // starter alert's quiet refresh.
                if (!quiet) askAboutRenewals();
            }
        })().catch(err => console.error('Sync all: could not finish.', err)).finally(() => { syncAllRunning = null; finished(); }), 50);
        return syncAllRunning;
    };
