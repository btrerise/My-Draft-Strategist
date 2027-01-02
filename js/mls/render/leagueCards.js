// --- THE LEAGUE COMMAND CENTER: ONE CARD PER LEAGUE (improvements S12) ---
// Before S12 the Dashboard showed each league three times: a row in the Command Center's table (League, Rankings,
// Lineup, Settings), a line in the "lineups need you" box under Sync All / Optimize All (S11), and a line in the
// Best Available card (S5). On a phone the table wrapped league names and squeezed its icons, and folding the
// to-dos into it would have traded a vertical problem for a horizontal one (owner's point, S11 round 4).
//
// Owner's choices (S12): one League Command Center at every width, with one card per league, in your league
// order (▲▼); the separate box and the Best Available card go. Each card holds:
// - its header: a fold chevron, the name (a button that makes it the active league), the format and the last
//   sync, and ▲ ▼ ✕ (reorder, delete);
// - its status: a chip each for Weekly rankings (only when from an earlier week or missing, S80) and the lineup against Sleeper, with
//   the table's tooltips (they open on a tap, js/shared/ui/tooltips.js), EARLY or BB, and counts that stay
//   readable with the card folded ("2 to fix", "1 to set", "1 upgrade");
// - its to-dos and their buttons (render/dashboard.js, leagueTodoHTML: S11's items, and its Sleeper changes);
// - its Best Available line (scout/bestAvailable.js fills .mls-lc-ba after its async render).
// Every card folds to its header, even with to-dos (owner's choice, so you can move through many leagues
// quickly), and that's remembered per league (KEYS.mls.leagueCardsCollapsed). "Fold all" / "Unfold all" above
// the cards does every league at once.
//
// Round 4 (the owner's go-ahead after my review as a user, with 21 leagues the list ran about six phone screens):
// - A card with nothing to do (no to-dos, no Sleeper changes, no upgrade) starts folded; your own fold or unfold of
//   a card wins and is remembered (KEYS.mls.leagueCardsCollapsed now holds { folded: [ids], open: [ids] }; the
//   round-1 array is read as folded).
// - The Sleeper changes are an item of the to-dos, not a fold. They count as "1 to set", and since improvements F12
//   (owner's choice) they need you like a fix: amber, as the strip and the Lineup tab say (round 5 had made them neutral).
// - ▲ ▼ ✕ show only in Reorder mode (the toolbar's Reorder / Done, in memory), so names get the width and there's
//   no red ✕ on every card.
// - The sync age shows only when it's old or failed.
//
// One source for each fact: the to-dos and Sleeper changes come from collectLineupNeeds (dashboard.js), computed
// once per render for the strip and the cards; the status is leagueStatus below (what the table computed).
import { renderPaidSettings } from '../leagues/paidSettings.js';
import { hasCompetingSwitch, renderCompetingSettings } from '../power/competingSettings.js';
import { escapeHtml } from '../../shared/html.js';
import { isShown } from '../../shared/ui/hiddenTabs.js';
import { getFreshness } from '../../shared/freshness.js';
import { KEYS } from '../../shared/storage/keys.js';
import { State } from '../state.js';
import { saveLeagues } from '../save.js';
import { getLeagueRankings, refreshLeaguePanel } from '../main.js';
import { isThisWeeks } from '../rankings/weeklySets.js';
import { isBestBallLeague } from '../helpers.js';
import { earlySwapCardLine, isEarlyPlayer } from '../lineup/earlyGames.js';
import { getValidSleeperStarterIds, hasKickedOff } from '../lineup/gameInfo.js';
import { bestBallBadgeMarkup, directionBadgeMarkup, leagueStatusChipMarkup, paidBadgeMarkup, playoffChipMarkup } from '../badges.js';
import { collectLineupNeeds, leagueFlagsHTML, leagueTodoHTML, lineupNeedsHidden, reoptimizeKickedOffLeagues, renderLastSynced, renderLineupNeeds, syncChangesFor, syncChangesHTML } from './dashboard.js';
import { renderDashWeekly } from '../rankings/dashWeekly.js';
import { renderBestAvailable } from '../scout/bestAvailable.js';
import { renderCommishLinks } from '../commish/page.js';
import { renderRosterChanges } from './rosterChanges.js';
import { refreshThisWeek, renderThisWeek } from '../week/thisWeek.js';
import { ODDS_EVENT, cardOddsHTML, schedulePlayoffOdds } from '../sim/playoffOdds.js';
import { leagueDirection, recordLineText } from '../week/scoreboard.js';
import { PLAYOFF_EVENT, loadAllPlayoffBrackets, missedPlayoffs, playoffStatusFor } from '../week/playoffBrackets.js';
import { isConsolationGame, playoffLabel } from '../week/playoffStatus.js';
import { refreshRecord } from '../leagues/manualResults.js';
import { getPowerLeagueKind } from '../power/directionLabels.js';
import { canViewTransition, vtName, withViewTransition } from '../../shared/ui/viewTransition.js';

    const CHEVRON = `<svg class="chevron mls-lc-chevron" aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>`;
    export const isOffSleeper = (l) => /^(manual|handoff)_/.test(l.leagueId);

    // --- Folded cards: your own choices, remembered: { folded: [leagueId], open: [leagueId] } ---
    // A card you haven't folded or unfolded yourself follows the default: folded when it has nothing to do.
    function readFolds() {
        try {
            const v = JSON.parse(localStorage.getItem(KEYS.mls.leagueCardsCollapsed) || 'null');
            if (Array.isArray(v)) return { folded: new Set(v), open: new Set() }; // round 1's format
            return { folded: new Set((v && v.folded) || []), open: new Set((v && v.open) || []) };
        } catch (e) { return { folded: new Set(), open: new Set() }; }
    }
    function writeFolds(folds) {
        // Only leagues that still exist, so a deleted league's id doesn't linger.
        const keep = (set) => [...set].filter(id => (State.leagues || []).some(l => l.leagueId === id));
        const folded = keep(folds.folded), open = keep(folds.open);
        try {
            if (folded.length || open.length) localStorage.setItem(KEYS.mls.leagueCardsCollapsed, JSON.stringify({ folded, open }));
            else localStorage.removeItem(KEYS.mls.leagueCardsCollapsed);
        } catch (e) { /* storage blocked: it still folds for this visit */ }
    }

    // Edit mode (the toolbar's Edit / Done; Reorder until S21): ▲ ▼ ✕ and "$ Paid" on each card. In memory: it starts off on every visit.
    let reordering = false;

    // The format as the card spells it (improvements S51, owner's choice: the Dashboard is a hub for many leagues, so the
    // line stays short): no TEP number, "Dyn" / "BB" and "½ PPR". The Roster tab and the full text in the
    // tooltip keep the whole badge.
    export function shortFormat(f) {
        return f.replace(/(TEP)\s*\(\+[\d.]+\)/, '$1').replace(/^Dynasty\b/, 'Dyn')
            .replace(/^Best Ball\b/, 'BB').replace(/\bHalf-PPR\b/, '\u00bd PPR');
    }

    // A league's status, as the Command Center's table worked it out before S12 (its Rankings and Lineup columns,
    // the EARLY badge, the format and the sync age). sleeper: the league's Sleeper changes from
    // collectLineupNeeds, or null when it matches or there's nothing to compare.
    export function leagueStatus(l, sleeper) {
        // Weekly rankings: this week's or not (improvements S80; before, fresh within 6 days).
        const weekly = getLeagueRankings(l, 'weekly');
        const rankingsFresh = !!weekly && isThisWeeks({ name: weekly.setName, updatedAt: weekly.updatedAt }, State.currentNflWeek);

        // The lineup against your Sleeper lineup (the same comparison as the Sleeper changes).
        const starters = State.manualStartersMap[l.leagueId] || [];
        const isSetup = starters.some(s => s.player);
        let lineup;
        if (isBestBallLeague(l)) lineup = 'bestball';
        else if (!isSetup) lineup = 'pending';
        else if (sleeper) lineup = 'differs';
        else if (getValidSleeperStarterIds(l).length > 0 || isOffSleeper(l)) lineup = 'matches';
        else lineup = 'unknown';

        // Only while that game is still to come (improvements F7): after Thursday's game it no longer needs a look.
        const early = isSetup && starters.some(s => s.player && isEarlyPlayer(s.player.team) && !hasKickedOff(s.player));

        // Roster age. Manual and Draft Strategist hand-off leagues are never synced from Sleeper, so they get
        // no label. A Sleeper league with no lastSyncedAt was last synced before this was tracked: flagged
        // stale, since we can't vouch for it. Past 2 days a waiver run or trade has likely landed, so it goes
        // amber. A failed sync outranks the age label (set in processSleeperData's catch, cleared on the next
        // successful sync), with the age alongside, since how stale the data is decides whether you can trust
        // a lineup off it before retrying.
        let sync = null;
        if (!isOffSleeper(l)) {
            const syncFresh = getFreshness(l.lastSyncedAt, 2, 'Synced');
            if (l.lastSyncFailedAt) {
                const staleFor = syncFresh ? syncFresh.label.replace(/^Synced /, 'from ') : 'never synced';
                sync = { cls: 'sync-failed', text: `Last sync failed · roster ${staleFor}`, title: syncFresh ? syncFresh.title : '' };
            } else {
                sync = { cls: (!syncFresh || syncFresh.isStale) ? 'freshness-stale' : 'freshness-ok', text: syncFresh ? syncFresh.label : 'Last sync unknown', title: syncFresh ? syncFresh.title : '' };
            }
        }
        return { rankingsFresh, lineup, early, sync, format: shortFormat(l.formatBadge || ''), formatFull: l.formatBadge || '' };
    }

    function statusChipsHTML(st, po) {
        // A playoff week (improvements S62): the league's round, Consolation, Bye or Season over, first.
        const chips = po ? [playoffChipMarkup(po.kind, playoffLabel(po))] : [];
        // Season over (round 2, owner's pass): nothing to act on, so no Rankings or Lineup warnings.
        if (po && po.kind === 'out') return chips.join('');
        // Only when they need you (improvements S80, owner's choice): the row above the cards says how fresh they are.
        if (!st.rankingsFresh) chips.push(leagueStatusChipMarkup('warn', 'Rankings', 'Weekly rankings are from an earlier week, or missing: upload this week\'s at the top of the Dashboard'));
        if (st.lineup === 'bestball') chips.push(bestBallBadgeMarkup('<span class="tooltip-text">Best Ball (no lineup to set)</span>'));
        else if (st.lineup === 'pending') chips.push(leagueStatusChipMarkup('pending', 'Lineup', 'Not optimized yet'));
        else if (st.lineup === 'matches') chips.push(leagueStatusChipMarkup('good', 'Lineup', 'Matches your Sleeper lineup'));
        else if (st.lineup === 'differs') chips.push(leagueStatusChipMarkup('danger', 'Lineup', 'Differs from your Sleeper lineup: the changes are in this card'));
        else chips.push(leagueStatusChipMarkup('warn', 'Lineup', 'No Sleeper lineup to compare yet: Sync and optimize gets it'));
        if (st.early) chips.push(`<span class="badge early-badge tooltip-container">EARLY<span class="tooltip-text">A starter has an early game</span></span>`);
        return chips.join('');
    }

    // A card's second line, under its name: the record, format, sync note and direction. The compact card has it too (M20).
    function cardMetaHTML(l, st) {
        const id = escapeHtml(l.leagueId);
        const name = escapeHtml(l.name || 'Unnamed league');
        // The sync age only when it's worth a look (old, unknown or failed), not "Synced today" on every card.
        const syncNote = st.sync && st.sync.cls !== 'freshness-ok' ? `<span class="${st.sync.cls}"${st.sync.title ? ` title="${st.sync.title}"` : ''}>${st.sync.text}</span>` : '';
        // Your record and place as of the last sync (improvements S51; nothing for a manual league, one synced before S21
        // or before anyone has played), and a dynasty or keeper league's direction from your own switch.
        // A manual league's comes from the results you entered (S60), worked out again here so a stale one never shows.
        if (isOffSleeper(l)) refreshRecord(l);
        const recordText = recordLineText(l.record);
        const direction = leagueDirection(getPowerLeagueKind(l), !!l.powerCompeting);
        // The whole titles area switches the league on a click or tap (F34, pointer only: the name button is the one control
        // for keyboard and screen readers). The second line (S51): your record and place, the format, a sync note, and a dynasty or keeper league's plan.
        // The direction is its own item, not after a dot, so a line that wraps before it doesn't end on a dangling dot.
        // A manual league's record is a link to its Results (S60 round 2), and says "Enter results" before there are any.
        const manualRec = isOffSleeper(l)
            ? `<button type="button" class="btn-bare mls-lc-record mls-lc-record-link${recordText ? '' : ' is-empty'}" data-action="goToManualResults" data-league-id="${id}" data-focus-key="rec:${id}" title="Your record from the results you entered: tap to enter or fix a week" aria-label="${recordText ? `Record ${escapeHtml(recordText)}: enter or fix results` : 'Enter results'} for ${name}">${recordText ? escapeHtml(recordText) : 'Enter results'}<svg class="mls-direction-go" aria-hidden="true" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg></button>`
            : '';
        const facts = [manualRec || (recordText ? `<span class="mls-lc-record" title="Your record and place as of your last sync">${escapeHtml(recordText)}</span>` : ''),
            st.format ? `<span class="mls-lc-format" title="${escapeHtml(st.formatFull)}">${escapeHtml(st.format)}</span>` : '', syncNote]
            .filter(Boolean).join('<span class="mls-lc-sep" aria-hidden="true"> \u00b7 </span>');
        return (facts ? `<span class="mls-lc-facts">${facts}</span>` : '')
            + (direction ? directionBadgeMarkup(direction, { leagueId: l.leagueId, name: l.name || 'this league' }) : '');
    }

    // A card's name (the one control for keyboard and screen readers) over its second line; a click anywhere on them
    // switches the league (F34).
    const cardTitlesHTML = (l, meta) => {
        const id = escapeHtml(l.leagueId);
        return `<div class="mls-lc-titles" data-action="switchActiveLeague" data-league-id="${id}">
                    <button type="button" class="mls-lc-name-btn" data-focus-key="row:${id}" data-action="switchActiveLeague" data-league-id="${id}">
                        <strong class="mls-lc-name">${l.paid ? paidBadgeMarkup() + ' ' : ''}${escapeHtml(l.name || 'Unnamed league')}</strong>
                    </button>
                    ${meta ? `<div class="mls-lc-meta">${meta}</div>` : ''}
                    </div>`;
    };
    const needCountsHTML = (need) => (need.fix > 0 ? `<span class="mls-lc-count-todo">${need.fix} to fix</span>` : '')
        + (need.set ? '<span class="mls-lc-count-sleeper">1 to set</span>' : '');

    // The All leagues panel's card (improvements M20, render/leaguePanel.js): the name, second line and status, and what
    // needs you when something does. No fold, buttons, Best Available or playoff chances. entry: the league's
    // collectLineupNeeds entry; hidden: the Dashboard's ✕ has hidden the to-dos.
    export function compactCardHTML(l, entry, hidden) {
        const id = escapeHtml(l.leagueId);
        const st = leagueStatus(l, entry.sleeper ? entry.sleeper.changes : null);
        const po = playoffStatusFor(l, State.currentNflWeek);
        const need = !hidden && entry.need && entry.need.needs ? entry.need : null;
        return `<li class="mls-lc-card${need ? ' needs-you' : ''}" data-league-id="${id}">
                ${cardTitlesHTML(l, cardMetaHTML(l, st))}
                <div class="mls-lc-status">${statusChipsHTML(st, po)}${need ? `<span class="mls-lc-counts">${needCountsHTML(need)}</span>` : ''}</div>
                ${need ? `<div class="mls-panel-flags" data-action="switchActiveLeague" data-league-id="${id}">${leagueFlagsHTML(entry.line, entry.sleeper)}</div>` : ''}
            </li>`;
    }

    function cardHTML(l, index, entry, ctx) {
        const id = escapeHtml(l.leagueId);
        const name = escapeHtml(l.name || 'Unnamed league');
        const st = leagueStatus(l, entry.sleeper ? entry.sleeper.changes : null);
        // A playoff week's status (S62); a season that's over has no Best available either, so its card folds by default.
        const po = playoffStatusFor(l, State.currentNflWeek);
        const over = !!po && po.kind === 'out';
        // Your own choice; the default (folded when there's nothing to do) is applied by applyDefaultFolds.
        const collapsed = ctx.folds.folded.has(l.leagueId);
        const showNeeds = !ctx.hidden;
        const line = showNeeds ? entry.line || null : null;
        const sleeper = showNeeds ? entry.sleeper || null : null;
        // Amber (the border, the counts) when the lineup needs you: something to fix ("2 to fix": an injured or bye
        // starter, an empty slot, an injured player still starting on Sleeper...) or a change to set on Sleeper ("1 to
        // set"). leagueNeeds (lineup/issues.js) decides, as for the strip and the Lineup tab (improvements F12; S12
        // round 5 had made a change to set a quiet, neutral "1 to set").
        const need = showNeeds && entry.need ? entry.need : { needs: false, fix: 0, set: false };
        const needsYou = need.needs;
        const todo = line || sleeper ? leagueTodoHTML(line, sleeper) : '';
        // What this visit's Sync All changed on the roster, under the status row so a folded card shows it too.
        const synced = syncChangesFor(l.leagueId);
        // An early-game swap to make (improvements S50, round 5): under the status row, so a folded card shows it too.
        // A suggestion: it isn't counted, and doesn't make the card amber.
        const earlyLine = showNeeds && !isBestBallLeague(l) ? earlySwapCardLine(l) : '';
        // Playoff chances (improvements S55): under the status row, so a folded card shows them too.
        const odds = cardOddsHTML(l);
        const n = State.leagues.length;
        const meta = cardMetaHTML(l, st);
        return `
            <li class="mls-lc-card${needsYou ? ' needs-you' : ''}${collapsed ? ' is-collapsed' : ''}" data-league-id="${id}">
                <div class="mls-lc-head">
                    <button type="button" class="btn-bare mls-lc-fold" data-focus-key="fold:${id}" data-action="toggleLeagueCard" data-league-id="${id}" aria-expanded="${collapsed ? 'false' : 'true'}" aria-label="${collapsed ? 'Unfold' : 'Fold'} ${name}">${CHEVRON}</button>
                    ${cardTitlesHTML(l, meta)}
                    ${reordering ? `<div class="mls-lc-controls">
                        <button type="button" class="btn-sm btn-secondary mls-lc-paid${l.paid ? ' is-on' : ''}" data-focus-key="paid:${id}" data-action="toggleLeaguePaid" data-league-id="${id}" aria-pressed="${l.paid ? 'true' : 'false'}" aria-label="Paid league: ${name}" title="A league you pay for: This week splits your W-L paid and free">$ Paid</button>
                        ${hasCompetingSwitch(l) ? `<button type="button" class="btn-sm btn-secondary mls-lc-paid mls-lc-competing${l.powerCompeting ? ' is-on' : ''}" data-focus-key="comp:${id}" data-action="toggleLeagueCompeting" data-league-id="${id}" aria-pressed="${l.powerCompeting ? 'true' : 'false'}" aria-label="Competing this year: ${name}" title="I'm competing this year: on is Competing, off is Rebuilding (Power Rankings and the Scoreboard)">Competing</button>` : ''}
                        <button type="button" class="btn-sm btn-secondary mls-league-move-btn" data-focus-key="up:${id}" data-action="moveLeague" data-index="${index}" data-direction="-1" ${index === 0 ? 'disabled' : ''} aria-label="Move ${name} up">▲</button>
                        <button type="button" class="btn-sm btn-secondary mls-league-move-btn" data-focus-key="down:${id}" data-action="moveLeague" data-index="${index}" data-direction="1" ${index === n - 1 ? 'disabled' : ''} aria-label="Move ${name} down">▼</button>
                        <button type="button" class="btn-sm btn-danger mls-lc-delete" data-focus-key="del:${id}" data-action="deleteLeagueManager" data-league-id="${id}" aria-label="Remove ${name}">✕</button>
                    </div>` : ''}
                </div>
                <div class="mls-lc-status">
                    ${statusChipsHTML(st, po)}
                    <span class="mls-lc-counts">${needCountsHTML(need)}${over ? '' : `<span class="mls-lc-count-upgrades" data-league-id="${id}">${ctx.upgrades.get(l.leagueId) || ''}</span>`}</span>
                </div>
                ${odds}
                ${earlyLine ? `<p class="mls-lc-early">${earlyLine}</p>` : ''}
                ${synced ? `<p class="mls-lc-synced"><span class="mls-lc-synced-label">Synced:</span> ${syncChangesHTML(synced)}</p>` : ''}
                <div class="mls-lc-body"${collapsed ? ' hidden' : ''}>
                    ${todo ? `<div class="mls-lc-todo">${todo}</div>` : ''}
                    ${over ? '' : `<div class="mls-lc-ba" data-league-id="${id}">${ctx.ba.get(l.leagueId) || ''}</div>`}
                </div>
            </li>`;
    }

    // The cards' HTML as last written, and the list's first card and size just after: when a redraw comes out the
    // same and nothing else has replaced the cards since, the list is left as it is (improvements S17). Showing
    // the Dashboard redraws it, and with 21 leagues rebuilding identical cards was most of a switch's time on a slow
    // phone. Best Available's sections and the folds are filled in after each write, and the next draw carries both
    // (ctx below), so an unchanged draw matches what's on screen.
    let lastCards = null;

    // The active league's card: a green edge and aria-current on its name. Set here rather than in cardHTML, so a
    // league switch made on the Dashboard moves only this (improvements F22) and the cards' HTML doesn't depend on
    // which league is active (an unchanged list is kept, S17).
    export function markActiveLeagueCard() {
        const list = document.getElementById('leagueCards');
        if (!list) return;
        for (const card of list.children) {
            const active = card.dataset.leagueId === String(State.activeLeagueId);
            card.classList.toggle('is-active', active);
            const btn = card.querySelector('.mls-lc-name-btn');
            if (!btn) continue;
            if (active) btn.setAttribute('aria-current', 'true');
            else btn.removeAttribute('aria-current');
        }
    }

    // Scrolls just enough to show the active league's card (improvements F22, owner's choice): after a switch made on
    // the Dashboard (the header's arrows or drop-down; `smooth`), and on coming back to the Dashboard when the league
    // changed while it was hidden. Clear of the sticky header and of the bottom tab bar on phones and tablets. A card
    // above the screen comes to just under the header; one partly below it moves up only until its bottom shows, so a
    // card that's nearly in view barely moves and the rest of the page stays where it was. One taller than the screen
    // moves only when its top is in the lower half. One already in full view doesn't move. Reduce Motion: no smooth scroll.
    // `toTop`: always to just under the header, clear of the toast at the bottom that names the league (F21).
    export function revealActiveLeagueCard({ smooth = false, toTop = false } = {}) {
        const card = document.querySelector(`#leagueCards > .mls-lc-card[data-league-id="${CSS.escape(String(State.activeLeagueId))}"]`);
        if (!isShown(card)) return;
        const header = document.querySelector('.header');
        const bar = document.querySelector('.nav-bar');
        const top = (header ? header.getBoundingClientRect().bottom : 0) + 8;
        const barRect = bar ? bar.getBoundingClientRect() : null;
        const bottom = (barRect && barRect.top > window.innerHeight / 2 ? barRect.top : window.innerHeight) - 8;
        const r = card.getBoundingClientRect();
        let by = 0;
        if (toTop || r.top < top) by = r.top - top;
        else if (r.bottom > bottom) {
            // Taller than the screen: left alone while its top is in the upper half.
            if (r.height > bottom - top) by = r.top > top + (bottom - top) / 2 ? r.top - top : 0;
            else by = r.bottom - bottom;
        }
        if (Math.abs(by) < 1) return;
        const still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        window.scrollBy({ top: by, behavior: smooth && !still ? 'smooth' : 'auto' });
    }

    // The Command Center's league list, the strip above it, and the toolbar. Called by renderLeagueManager
    // (leagues/sync.js) on every Dashboard render, after a lineup render while the Dashboard shows, sync, switch,
    // reorder and delete.
    export function renderLeagueCards() {
        refreshLeaguePanel(); // the header's All leagues count, and the panel if it's open (improvements M20)
        renderCompetingSettings();
        renderPaidSettings();
        const cmdCenter = document.getElementById('dashboardCommandCenter');
        const list = document.getElementById('leagueCards');
        if (!cmdCenter || !list) return;

        // Lineups saved before a kickoff that caught them are redone first (improvements F7), while the Dashboard shows:
        // on another tab this runs after that tab's own lineup render, which mustn't have its lineup replaced under it.
        const dashboard = document.getElementById('setupTab');
        if (dashboard && dashboard.classList.contains('active')) reoptimizeKickedOffLeagues();
        const needs = collectLineupNeeds();
        renderLineupNeeds(needs);
        renderLastSynced();
        renderDashWeekly();
        renderCommishLinks();
        renderRosterChanges();

        if (State.leagues.length === 0) {
            cmdCenter.style.display = 'none';
            list.innerHTML = '';
            lastCards = null;
            return;
        }
        cmdCenter.style.display = 'block';

        // Kept from the cards being replaced: each Best Available section and its upgrade count (redrawn by
        // renderBestAvailable after its async part, which reads its fold's state from here), so a redraw doesn't
        // flash or fold them.
        const ctx = { folds: readFolds(), hidden: lineupNeedsHidden(needs), ba: new Map(), upgrades: new Map() };
        list.querySelectorAll('.mls-lc-ba').forEach(s => ctx.ba.set(s.dataset.leagueId, s.innerHTML));
        list.querySelectorAll('.mls-lc-count-upgrades').forEach(s => ctx.upgrades.set(s.dataset.leagueId, s.innerHTML));

        // Rebuilding the cards destroys whatever button had focus, which drops a keyboard user back at the top of
        // the page after every switch or reorder. Put focus back on the same control for the same league (or its
        // name, if that control is now disabled, e.g. ▲ on a league that just moved to the top).
        const focusKey = list.contains(document.activeElement) ? document.activeElement.getAttribute('data-focus-key') : null;
        const html = cardOrder().map(i => cardHTML(State.leagues[i], i, needs.byLeague.get(State.leagues[i].leagueId) || {}, ctx)).join('');
        const unchanged = lastCards && lastCards.html === html && lastCards.first === list.firstElementChild
            && lastCards.count === list.childElementCount;
        if (!unchanged) {
            list.innerHTML = html;
            lastCards = { html, first: list.firstElementChild, count: list.childElementCount };
        }
        markActiveLeagueCard();
        if (focusKey && !unchanged) {
            const leagueId = focusKey.slice(focusKey.indexOf(':') + 1);
            const same = list.querySelector(`[data-focus-key="${CSS.escape(focusKey)}"]`);
            const target = (same && !same.disabled) ? same : list.querySelector(`[data-focus-key="${CSS.escape('row:' + leagueId)}"]`);
            if (target) target.focus();
        }
        applyDefaultFolds();
        renderToolbarButtons();
        // Each card's Best Available section and the toolbar's switch and summary (only while the Dashboard is shown).
        renderBestAvailable();
        // The Dashboard's Week Recap line (improvements S21): loaded when the Dashboard shows (at most every 2 minutes),
        // otherwise just redrawn from what it has.
        if (dashboard && dashboard.classList.contains('active')) refreshThisWeek();
        else renderThisWeek();
        // Playoff chances (improvements S55): worked out after this paint, once per sync; the cards redraw when they arrive.
        schedulePlayoffOdds();
        // Playoff weeks (S62 part 2): the brackets for the lineup week; the cards redraw when any changed (PLAYOFF_EVENT).
        const week = State.currentNflWeek;
        if (week != null) loadAllPlayoffBrackets(State.leagues.filter(l => !isOffSleeper(l)), week);
    }

    // The cards' order: your league order, except in a playoff week (improvements S62 part 2), when leagues that can
    // still win the title (and any not in its playoffs yet) come first, then consolation games, byes, and seasons that
    // are over, each in your order. Reorder mode keeps your order, so ▲ ▼ move what you see.
    export function cardOrder() {
        const idx = State.leagues.map((_, i) => i);
        if (reordering) return idx;
        const rank = (l) => {
            const po = playoffStatusFor(l, State.currentNflWeek);
            // No status yet, but you missed the playoffs: with the consolation games it's about to join (F54).
            if (!po) return missedPlayoffs(l, State.currentNflWeek) ? 1 : 0;
            if (po.kind === 'title') return 0;
            if (isConsolationGame(po)) return 1;
            return po.kind === 'bye' ? 2 : 3;
        };
        const ranks = State.leagues.map(rank);
        return idx.sort((a, b) => ranks[a] - ranks[b] || a - b);
    }
    if (typeof document !== 'undefined') {
        document.addEventListener(PLAYOFF_EVENT, () => {
            const dashboard = document.getElementById('setupTab');
            if (dashboard && dashboard.classList.contains('active')) renderLeagueCards();
        });
    }
    if (typeof document !== 'undefined') {
        // Only each card's odds line is replaced (round 7): a whole Dashboard redraw (Best available, the Week Recap...)
        // just for these stalled a slow phone for about half a second as the numbers came in.
        document.addEventListener(ODDS_EVENT, patchOddsLines);
    }

    // The playoff chances' lines (improvements S55), put in place on each card without redrawing the cards. The cards'
    // HTML no longer matches lastCards, so the next full redraw writes them afresh.
    function patchOddsLines() {
        const list = document.getElementById('leagueCards');
        if (!list) return;
        const byId = new Map((State.leagues || []).map(l => [l.leagueId, l]));
        list.querySelectorAll(':scope > .mls-lc-card').forEach(card => {
            const l = byId.get(card.dataset.leagueId);
            const html = l ? cardOddsHTML(l) : '';
            const old = card.querySelector(':scope > .mls-lc-odds');
            if (old && old.outerHTML === html) return;
            if (old) old.remove();
            if (html) card.querySelector(':scope > .mls-lc-status')?.insertAdjacentHTML('afterend', html);
        });
        lastCards = null;
    }

    // Edit mode's "$ Paid" (improvements S21): marks a league you pay for, saved on the league (so Backup keeps it
    // and a sync carries it over), for the This week card's paid / free W-L and the "$" badge.
    export function toggleLeaguePaid(leagueId) {
        const l = (State.leagues || []).find(x => x.leagueId === leagueId);
        if (!l) return;
        l.paid = !l.paid;
        saveLeagues();
        renderLeagueCards();
    }

    // Cards you haven't folded or unfolded yourself: folded when there's nothing to do (no to-dos, no Sleeper changes,
    // no upgrade, no rankings to upload), open otherwise. Run after each draw, and by renderBestAvailable once it knows the upgrades.
    export function applyDefaultFolds() {
        const folds = readFolds();
        document.querySelectorAll('#leagueCards .mls-lc-card').forEach(card => {
            const id = card.dataset.leagueId;
            if (folds.folded.has(id) || folds.open.has(id)) return;
            // Best available counts when its section opens by default: an upgrade, or rankings still to upload
            // while no league has any.
            const quiet = !card.querySelector('.mls-lc-todo') && !card.querySelector('.mls-ba-fold[data-default="true"]');
            setCardCollapsed(card, quiet);
        });
        renderToolbarButtons();
    }

    function renderToolbarButtons() {
        const btn = document.getElementById('foldAllLeagueCards');
        if (btn) {
            const anyOpen = !!document.querySelector('#leagueCards .mls-lc-card:not(.is-collapsed)');
            btn.textContent = anyOpen ? 'Fold all' : 'Unfold all';
            btn.setAttribute('aria-label', anyOpen ? 'Fold every league card' : 'Unfold every league card');
        }
        const re = document.getElementById('reorderLeagueCards');
        if (re) {
            re.textContent = reordering ? 'Done' : 'Edit';
            re.setAttribute('aria-pressed', reordering ? 'true' : 'false');
            re.setAttribute('aria-label', reordering ? 'Done editing leagues' : 'Edit leagues: move, mark paid or remove');
        }
    }

    // The toolbar's Edit / Done ("Reorder" until improvements S21 added "$ Paid" to it): shows or hides ▲ ▼ ✕ and
    // "$ Paid" on every card.
    export function toggleLeagueReorder() {
        withCardsTransition(() => {
            reordering = !reordering;
            renderLeagueCards();
            const re = document.getElementById('reorderLeagueCards');
            if (re) re.focus();
        });
    }

    // Folding, Fold all, Reorder and ▲ ▼ move the cards in place (owner's choice, S16): each card gets a
    // view-transition-name from its league id while the transition runs, in the picture before and in the
    // redrawn list after, so the browser moves each one from its old box to its new one (css/base.css,
    // .vt-card). The names come off when the last such transition ends; until then a second fold or move
    // still needs them.
    // The Command Center's own box and everything after the list (the Dashboard's other cards) get
    // names too, so they grow, shrink and move with the cards instead of jumping to their new places at once.
    //
    // Only what's on or near the screen gets a name, before the change and after it, and the Command Center's box
    // only while it's under two screens tall. The browser takes a picture of every named element, and with 21
    // unfolded cards that was the whole Dashboard several times over: on a phone the pictures took long enough to
    // show a black frame first (owner, S16). Off-screen elements just take their new places, as before.
    let cardTransitions = 0;
    let namedCards = new Set();
    let namedAfter = new Set();
    let namedCenter = null; // decided once per run of transitions, from the box's height before the change
    function nameEl(el, name) {
        el.style.setProperty('view-transition-name', name || '');
        el.style.setProperty('view-transition-class', name ? 'vt-card' : '');
        if (!name && !el.getAttribute('style')) el.removeAttribute('style');
    }
    function nearScreen(el) {
        if (!isShown(el)) return false;
        const r = el.getBoundingClientRect();
        const h = window.innerHeight;
        return r.height > 0 && r.bottom > -h * 0.5 && r.top < h * 1.5;
    }
    function afterElements() {
        const list = document.getElementById('leagueCards');
        const center = document.getElementById('dashboardCommandCenter');
        const els = [];
        if (list) for (let el = list.nextElementSibling; el; el = el.nextElementSibling) els.push(el);
        if (center) for (let el = center.nextElementSibling; el; el = el.nextElementSibling) els.push(el);
        return els;
    }
    // on: name what's near the screen now, keeping the names given before the change (so each pairs up with its
    // new self). off: clear every name.
    function nameCards(on) {
        if (!on) { namedCards = new Set(); namedAfter = new Set(); }
        document.querySelectorAll('#leagueCards .mls-lc-card').forEach(card => {
            const id = card.dataset.leagueId;
            if (on && (namedCards.has(id) || nearScreen(card))) namedCards.add(id);
            nameEl(card, on && namedCards.has(id) && vtName('vt-lc-', id));
        });
        afterElements().forEach((el, i) => {
            if (on && (namedAfter.has(i) || nearScreen(el))) namedAfter.add(i);
            nameEl(el, on && namedAfter.has(i) && `vt-lc-after-${i}`);
        });
        const center = document.getElementById('dashboardCommandCenter');
        if (on && center && namedCenter === null) namedCenter = center.getBoundingClientRect().height < window.innerHeight * 2;
        if (!on) namedCenter = null;
        if (center) nameEl(center, on && namedCenter && 'vt-lc-center');
    }
    export function withCardsTransition(update) {
        if (!canViewTransition()) { update(); return Promise.resolve(); }
        cardTransitions++;
        nameCards(true);
        return withViewTransition(() => { update(); nameCards(true); }, {
            kind: 'cards',
            onEnd: () => { if (--cardTransitions === 0) nameCards(false); },
        });
    }
    function setCardCollapsed(card, collapsed) {
        const name = card.querySelector('.mls-lc-name');
        const fold = card.querySelector('.mls-lc-fold');
        card.classList.toggle('is-collapsed', collapsed);
        const body = card.querySelector('.mls-lc-body');
        if (body) body.hidden = collapsed;
        if (fold) {
            fold.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
            fold.setAttribute('aria-label', `${collapsed ? 'Unfold' : 'Fold'} ${name ? name.textContent : 'this league'}`);
        }
    }

    // A card's chevron: fold it to its header, or open it. Remembered per league.
    export function toggleLeagueCard(leagueId) {
        const find = () => document.querySelector(`#leagueCards .mls-lc-card[data-league-id="${CSS.escape(leagueId)}"]`);
        if (!find()) return Promise.resolve();
        return withCardsTransition(() => {
            const card = find();
            if (!card) return;
            const collapsed = !card.classList.contains('is-collapsed');
            setCardCollapsed(card, collapsed);
            const folds = readFolds();
            if (collapsed) { folds.folded.add(leagueId); folds.open.delete(leagueId); }
            else { folds.open.add(leagueId); folds.folded.delete(leagueId); }
            writeFolds(folds);
            renderToolbarButtons();
        });
    }

    // The strip's "Show" / "Show next" (owner's request, S12): scrolls to the next card with to-dos or Sleeper changes,
    // in league order, wrapping around. A folded card unfolds (remembered, as its chevron would). Focus moves to the
    // league's name, without a second scroll.
    let lastJumpId = null;
    export function jumpToLeagueNeeds() {
        const targets = [...document.querySelectorAll('#leagueCards .mls-lc-card')].filter(c => c.querySelector('.mls-lc-todo'));
        if (targets.length === 0) return;
        const prev = targets.findIndex(c => c.dataset.leagueId === lastJumpId);
        const card = targets[(prev + 1) % targets.length];
        lastJumpId = card.dataset.leagueId;
        const opened = card.classList.contains('is-collapsed') ? toggleLeagueCard(lastJumpId) : Promise.resolve();
        opened.then(() => {
            card.scrollIntoView({ block: 'start', behavior: 'smooth' });
            const name = card.querySelector('.mls-lc-name-btn');
            if (name) name.focus({ preventScroll: true });
        });
    }

    // "Fold all" while any card is open, "Unfold all" when none is.
    export function foldAllLeagueCards() {
        withCardsTransition(() => {
            const cards = [...document.querySelectorAll('#leagueCards .mls-lc-card')];
            const collapse = cards.some(c => !c.classList.contains('is-collapsed'));
            cards.forEach(c => setCardCollapsed(c, collapse));
            const ids = new Set(cards.map(c => c.dataset.leagueId));
            writeFolds(collapse ? { folded: ids, open: new Set() } : { folded: new Set(), open: ids });
            renderToolbarButtons();
        });
    }
