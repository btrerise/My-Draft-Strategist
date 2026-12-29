// --- ALL LEAGUES: EVERY LEAGUE'S STATUS BESIDE THE PAGE, FROM ANY TAB (improvements M20) ---
// Computers only (840px and up), with two leagues or more, on every tab but the Dashboard (it has the full cards).
// The header's "All leagues" button, with the number of leagues that need you, or the L key opens it. Each league is
// the Dashboard's card without its fold, to-do buttons and Best Available (compactCardHTML, leagueCards.js), and a pick
// switches the league on the tab you're on.
//
// Owner's choices, from mock-ups:
// - From 1200px it's Material 3's standard side sheet, detached (16px in from the edges, rounded): the page narrows
//   beside it, nothing is dimmed, and it stays open while you click through leagues and tabs. From 840 to 1199px there's
//   no room beside the page, so it's the shared modal side sheet (js/shared/ui/sheet.js), which closes on a pick.
// - A league that needs you says what for, only what the count counts (leagueFlagsHTML, dashboard.js).
// - Leagues that need you come first, the rest in the Dashboard's order. The order is set when the panel opens and on a
//   change of tab, not on every redraw: a league you've just dealt with mustn't jump away from under the pointer.
import { State } from '../state.js';
import { collectLineupNeeds, lineupNeedsHidden, reoptimizeKickedOffLeagues, shownLeagueId } from './dashboard.js';
import { cardOrder, compactCardHTML, isOffSleeper } from './leagueCards.js';
import { openCompetingSwitch, switchActiveLeague } from '../main.js';
import { PLAYOFF_EVENT, loadAllPlayoffBrackets } from '../week/playoffBrackets.js';
import { closeSheet, openSheet } from '../../shared/ui/sheet.js';
import { delegate } from '../../shared/ui/delegate.js';
import { yieldMenu } from '../../shared/ui/navMenu.js';

    const FROM = 840;    // the shared sheet is a side sheet from here (js/shared/ui/sheet.js)
    const BESIDE = 1200; // room for the page beside it: M12's two-pane width too (material3-review-3.md)

    const BESIDE_MENU = 1784; // and for the open menu too, with two columns between them; under it the menu gives way (owner, M15)

    const byId = (id) => document.getElementById(id);
    const tabNow = () => document.body.dataset.tab;
    const available = () => window.innerWidth >= FROM && (State.leagues || []).length > 1 && !!tabNow() && tabNow() !== 'setup';

    let beside = false;    // the panel beside the page is open (it hides on the Dashboard and comes back after it)
    let sheetBody = null;  // the modal sheet's body, while that's open
    let order = [];        // league ids, as listed
    let lastHTML = '';

    /** Is it open, either way? */
    export const isLeaguePanelOpen = () => !!sheetBody || (beside && available());

    // What it lists now, and how many leagues need you. The Dashboard's ✕ on the to-dos hides them here too.
    function read() {
        const needs = collectLineupNeeds();
        const hidden = lineupNeedsHidden(needs);
        const flagged = (id) => !hidden && !!needs.byLeague.get(id)?.need?.needs;
        return { needs, hidden, flagged, count: hidden ? 0 : needs.needCount };
    }

    function setOrder(flagged) {
        const ids = cardOrder().map(i => State.leagues[i].leagueId);
        order = [...ids.filter(flagged), ...ids.filter(id => !flagged(id))];
    }

    function listHTML({ needs, hidden, count }) {
        const leagues = new Map(State.leagues.map(l => [l.leagueId, l]));
        const cards = order.filter(id => leagues.has(id)).map(id => compactCardHTML(leagues.get(id), needs.byLeague.get(id) || {}, hidden));
        return `<p class="mls-panel-summary">${leagues.size} leagues${count ? ` · <strong>${count} need${count === 1 ? 's' : ''} you</strong>` : ''}</p>
            <ul class="mls-lc-list">${cards.join('')}</ul>`;
    }

    // Redrawn in place, only when something changed: the scroll position stays, and so does focus (on the same control
    // of the same league).
    function draw(root, now) {
        const html = listHTML(now);
        if (html !== lastHTML || !root.firstElementChild) {
            const key = root.contains(document.activeElement) ? document.activeElement.getAttribute('data-focus-key') : null;
            root.innerHTML = html;
            lastHTML = html;
            if (key) root.querySelector(`[data-focus-key="${CSS.escape(key)}"]`)?.focus({ preventScroll: true });
        }
        markActive(root);
    }

    function markActive(root) {
        const shown = shownLeagueId();
        root.querySelectorAll('.mls-lc-card').forEach(card => {
            const active = card.dataset.leagueId === shown;
            card.classList.toggle('is-active', active);
            const btn = card.querySelector('.mls-lc-name-btn');
            if (active) btn.setAttribute('aria-current', 'true');
            else btn.removeAttribute('aria-current');
        });
    }

    const openRoot = () => sheetBody || (beside && available() ? byId('leaguePanelBody') : null);

    // Called after anything that can change a league's status: a lineup or Dashboard redraw, a league switch, a tab
    // change (`reorder`). Once per turn however often it's asked, after the work that asked; the active mark moves at once.
    let queued = false, reorderNext = false;
    export function refreshLeaguePanel({ reorder = false } = {}) {
        reorderNext ||= reorder;
        if (reorder) layout(); // a change of tab: at once, so its transition shows the page at its new width
        const root = openRoot();
        if (root) markActive(root);
        if (queued) return;
        queued = true;
        setTimeout(() => { queued = false; update(); }, 0);
    }

    // The button and the panel's place on the page. Returns whether there's anything to fill in.
    function layout() {
        const btn = byId('allLeaguesBtn');
        const panel = byId('leaguePanel');
        if (!btn || !panel) return false;
        const on = available();
        btn.hidden = !on;
        if (window.innerWidth < BESIDE) beside = false;
        const show = on && beside;
        panel.classList.toggle('is-open', show);
        panel.inert = !show;
        document.body.classList.toggle('has-league-panel', show);
        yieldMenu(show && window.innerWidth < BESIDE_MENU ? closeForMenu : null);
        btn.setAttribute('aria-expanded', String(show || !!sheetBody));
        if (show) panel.style.setProperty('--panel-top', `${document.querySelector('.header').offsetHeight}px`);
        return on;
    }

    // What the Dashboard sees to before its cards are drawn, for a visit that never shows it: lineups saved for another week
    // or before a kickoff are rebuilt, and in playoff weeks the brackets say where you have a bye or your season is over.
    // The brackets are asked for at most every 30 seconds (they're cached for longer); PLAYOFF_EVENT redraws.
    let bracketsAsked = { week: null, at: 0 };
    function catchUp() {
        reoptimizeKickedOffLeagues();
        const week = State.currentNflWeek;
        if (week == null || (bracketsAsked.week === week && Date.now() - bracketsAsked.at < 30000)) return;
        bracketsAsked = { week, at: Date.now() };
        loadAllPlayoffBrackets(State.leagues.filter(l => !isOffSleeper(l)), week);
    }

    function update() {
        if (!layout()) return;
        catchUp();
        const btn = byId('allLeaguesBtn');
        const now = read();
        const badge = btn.querySelector('.mls-all-leagues-count');
        badge.hidden = now.count === 0;
        badge.textContent = now.count;
        btn.setAttribute('aria-label', `All leagues${now.count ? `: ${now.count} need${now.count === 1 ? 's' : ''} you` : ''}`);

        const known = new Set(order);
        if (reorderNext || State.leagues.length !== known.size || State.leagues.some(l => !known.has(l.leagueId))) setOrder(now.flagged);
        reorderNext = false;
        const root = openRoot();
        if (root) draw(root, now);
    }

    // A dialog, another sheet or the menu is open: L and Escape are theirs. (Two dialogs wait hidden in the page.)
    const busy = () => !!document.querySelector('#drawer.open')
        || [...document.querySelectorAll('[aria-modal="true"]')].some(d => !d.matches('.mls-league-sheet') && d.getClientRects().length > 0);

    export function toggleLeaguePanel() {
        if (busy()) return;
        if (isLeaguePanelOpen()) return closeLeaguePanel();
        if (!available()) return;
        reorderNext = true;
        lastHTML = '';
        if (window.innerWidth >= BESIDE) {
            beside = true;
            byId('leaguePanelBody').scrollTop = 0;
            update();
            byId('leaguePanelTitle').focus({ preventScroll: true });
            return;
        }
        const btn = byId('allLeaguesBtn');
        const closed = openSheet({ title: 'All leagues', body: '', opener: btn, className: 'mls-league-sheet' });
        const body = document.querySelector('.mls-league-sheet .sheet-body');
        sheetBody = body;
        delegate(body, 'click', actions);
        update();
        closed.then(() => { if (sheetBody === body) sheetBody = null; update(); });
    }

    // Resolves once a modal sheet's history entry is off, so a tab opened from it adds its own after the page you were on.
    export function closeLeaguePanel({ restoreFocus = true } = {}) {
        if (sheetBody) return closeSheet({ restoreFocus });
        const hadFocus = byId('leaguePanel').contains(document.activeElement);
        beside = false;
        update();
        if (restoreFocus && hadFocus) byId('allLeaguesBtn').focus({ preventScroll: true });
        return Promise.resolve();
    }

    const closeForMenu = () => closeLeaguePanel({ restoreFocus: false });

    // Escape closes the panel beside the page while you're in it, on a tab's button (where a click on a tab leaves
    // you, in the rail or the open menu) or nowhere in particular: Escape in a field (the bug report's too), on an open tooltip or in a dialog keeps its own meaning.
    export function escapeLeaguePanel() {
        if (sheetBody || !isLeaguePanelOpen() || busy()) return false;
        const at = document.activeElement;
        if (at && at !== document.body && at !== byId('allLeaguesBtn') && !at.closest('#leaguePanel, .nav-bar') && !at.matches('.hamburger-menu :is(button, a)')) return false;
        closeLeaguePanel();
        return true;
    }

    // A tab opened from the modal sheet waits for it to close; the panel beside the page stays.
    const afterSheet = (then) => (sheetBody ? closeLeaguePanel({ restoreFocus: false }) : Promise.resolve()).then(then);
    const actions = {
        switchActiveLeague() { // the name button sits inside the card's own tap area: the second call finds it done
            const id = this.dataset.leagueId;
            if (sheetBody) closeLeaguePanel();
            if (id !== shownLeagueId()) switchActiveLeague(id, { animate: true });
        },
        openCompetingSwitch() { const id = this.dataset.leagueId; afterSheet(() => openCompetingSwitch(id)); },
    };

    /** Once, from main.js. manualResults(id): opens a manual league's Results grid. */
    export function initLeaguePanel({ manualResults }) {
        actions.goToManualResults = function () { const id = this.dataset.leagueId; afterSheet(() => manualResults(id)); };
        delegate(byId('leaguePanel'), 'click', { ...actions, closeLeaguePanel() { closeLeaguePanel(); } });
        document.addEventListener(PLAYOFF_EVENT, () => refreshLeaguePanel());
        window.addEventListener('resize', () => refreshLeaguePanel());
        refreshLeaguePanel();
    }
