// Moved from js/mds.js in refactor chunk 2A:
// UI HELPERS, plus the block that sat between BACKUP & RESTORE and
// the Sleeper section: showTab and the back-button handler, and the player-card handlers
// (setPosFilter, toggleEditBar, toggleCardDetails, saveInlineEdit).
import { savePlayerPool } from './storage.js';
import { State, refreshDraftDropdown } from './state.js';
import { KEYS } from '../shared/storage/keys.js';
import { settleTab } from '../shared/ui/hiddenTabs.js';
import { renderBoard } from './tracker.js';
import { showMyColumn } from './board.js';
import { updateSetupGuidance } from './setupGuide.js';
import { placeTips, tips } from './tips.js';
import { createFocusTrap } from '../shared/ui/focusTrap.js';
import { getTabFromHash } from '../shared/ui/tabHash.js';
import { renderBadgeLegend } from './legend.js';
import { renderGuideToc, revealGuideHash } from '../shared/ui/guideToc.js';
import { placeTabMarker, tabDirection, withViewTransition } from '../shared/ui/viewTransition.js';
import { closeMenuOnBack, menuClosed, menuOpened, setBackdrop, toggleMenuBeside } from '../shared/ui/navMenu.js';

    // --- UI HELPERS ---
    // Generic debounce: delays calling fn until `wait` ms have passed since the last call.
    // Used on the search input so renderBoard() (which rebuilds the whole player pool) doesn't
    // run on every single keystroke.
    export function debounce(fn, wait) {
        let timer = null;
        return function (...args) {
            clearTimeout(timer);
            timer = setTimeout(() => fn.apply(this, args), wait);
        };
    }

    // flashButton intentionally NOT declared here -- previously shadowed the shared version
    // now in js/shared/ui/flashButton.js (loaded before this file). Calls below resolve to that shared version.

    // Focus trap for the open drawer, mirroring MLS's toggleDrawer. No onEscape: the
    // document-level Escape handler in the keydown listener already calls toggleMenu()
    // when the menu is open, and the close branch below deactivates the trap, which
    // returns focus to the hamburger button.
    let menuFocusTrap = null;

    // Opening adds a history entry so Back closes the menu (js/shared/ui/navMenu.js, improvements S26). Closing
    // returns a promise that resolves once that entry is gone; `fromBack` is the close Back itself caused.
    export const toggleMenu = function(fromBack = false) {
    if (fromBack !== true && toggleMenuBeside(KEYS.mds.menuCollapsed)) return Promise.resolve(); // very wide windows (M15)
    const menu = document.getElementById('hamburgerMenu');
    const overlay = document.getElementById('menuOverlay');
    // The header's menu button, and the navigation rail's on computers (improvements S26).
    const hamburgerBtns = document.querySelectorAll('.hamburger-btn');
    
    if (!menu || !overlay) return Promise.resolve();
    
    const isOpen = menu.classList.toggle('open');
    setBackdrop(overlay, isOpen);
    
    // Announce the new state to screen readers
    hamburgerBtns.forEach(btn => btn.setAttribute('aria-expanded', isOpen));

    if (isOpen) {
        menuFocusTrap = createFocusTrap(menu);
        menuFocusTrap.activate();
        menuOpened();
        return Promise.resolve();
    }
    if (menuFocusTrap) {
        menuFocusTrap.deactivate();
        menuFocusTrap = null;
    }
    return fromBack === true ? Promise.resolve() : menuClosed();
};
closeMenuOnBack(() => {
    const menu = document.getElementById('hamburgerMenu');
    if (menu && menu.classList.contains('open')) toggleMenu(true);
});

    // The tab bar's order, Guide last: a transition slides forward or back by it (improvements S16).
    const TAB_ORDER = ['setup', 'tracker', 'team', 'board', 'guide', 'settings'];

    // Every way of changing tab comes here. The switch animates where the browser can
    // (js/shared/ui/viewTransition.js), so the DOM changes a frame later: the returned promise
    // resolves once the new tab is showing and its work below has run. `instant` (page load)
    // switches without a transition.
    export const showTab = function(tabId, skipHistory = false, { instant = false } = {}) {
        // From the menu: it closes first, and its history entry comes off before the tab's goes on (improvements S26).
        const menu = document.getElementById('hamburgerMenu');
        if (menu && menu.classList.contains('open')) return toggleMenu().then(() => showTab(tabId, skipHistory, { instant }));
        const activeEl = document.querySelector('.tab-content.active');
        const fromId = activeEl ? activeEl.id.replace(/Tab$/, '') : '';
        return withViewTransition(() => applyTab(tabId, skipHistory), { kind: 'tab', direction: tabDirection(TAB_ORDER, fromId, tabId), instant });
    };

    // Reloading the page keeps your place in it (improvements F57). Chrome puts it back by itself once the page has loaded;
    // Safari left every tab at the top. So the app keeps the place itself, as Lineup Strategist does (js/mls/nav.js): in
    // this browser tab's own storage, used only when the page's history entry is one it has shown before (history.state
    // is empty on a fresh visit). Also saved when the page is hidden: a phone can drop a page in the background without
    // a pagehide, and load it again later.
    let reloadedAt = null;
    try {
        if (history.state?.tab) reloadedAt = JSON.parse(sessionStorage.getItem(KEYS.mds.reloadSpot));
        sessionStorage.removeItem(KEYS.mds.reloadSpot);
    } catch { /* storage blocked: a reload starts at the top */ }
    // The Tracker's position filter comes back too (the owner's choice): the place is one in the list it was showing.
    if (Array.isArray(reloadedAt?.pos)) State.activePosFilter = reloadedAt.pos;
    // In the Tracker the place is a player: its cards off screen take a stand-in height until they've been seen
    // (content-visibility, css/mds.css), so deep in a long list the same offset is another player after a reload.
    // By layout offsets, not getBoundingClientRect: the tab's fade-in starts 8px lower.
    const pageTop = (el) => { let y = 0; for (let e = el; e; e = e.offsetParent) y += e.offsetTop; return y; };
    function topPlayer() {
        const line = window.scrollY + (document.querySelector('.header')?.offsetHeight || 0);
        const card = [...document.querySelectorAll('#playerPool .player-card')].find(c => pageTop(c) >= line);
        // Above the list (the search, your queue) the offset is enough.
        if (!card || !card.previousElementSibling) return null;
        return { playerId: card.dataset.playerId, top: Math.round(pageTop(card) - window.scrollY) };
    }
    // The cards around the player get their real heights over the next frames, and Chrome puts its own offset back once
    // the page has loaded. So he's put back until he stays (two seconds at most), or until you touch the page.
    function holdPlayer({ playerId, top }) {
        const ends = ['touchstart', 'pointerdown', 'wheel', 'keydown'];
        const started = performance.now();
        let steady = 0, done = false;
        const stop = () => { done = true; ends.forEach(t => window.removeEventListener(t, stop, true)); };
        ends.forEach(t => window.addEventListener(t, stop, { capture: true, passive: true }));
        const step = () => {
            if (done) return;
            const card = document.querySelector(`#trackerTab.active #playerPool .player-card[data-player-id="${CSS.escape(playerId)}"]`);
            if (!card || performance.now() - started > 2000) return stop();
            const by = pageTop(card) - window.scrollY - top;
            if (Math.abs(by) >= 1) { window.scrollBy(0, by); steady = 0; }
            else if (document.readyState === 'complete' && ++steady > 5) return stop();
            requestAnimationFrame(step);
        };
        step();
    }
    const saveSpot = () => {
        const tab = document.querySelector('.tab-content.active')?.id.replace(/Tab$/, '');
        const spot = { tab, y: Math.round(window.scrollY), pos: State.activePosFilter, ...(tab === 'tracker' && topPlayer()) };
        try { sessionStorage.setItem(KEYS.mds.reloadSpot, JSON.stringify(spot)); } catch { /* as above */ }
    };
    window.addEventListener('pagehide', saveSpot);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') saveSpot(); });
    // Called for the first tab shown, once its content is in (every later call finds nothing). False: not a reload.
    export function returnAfterReload(tabId) {
        const spot = reloadedAt;
        reloadedAt = null;
        if (spot?.tab !== tabId || !spot.y) return false;
        window.scrollTo(0, spot.y);
        if (spot.playerId) holdPlayer(spot);
        return true;
    }

    function applyTab(tabId, skipHistory) {
    if (document.querySelector('.tab-content.active')?.id !== tabId + 'Tab') tips.newVisit(); // one tip a visit
    document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
    const targetTab = document.getElementById(tabId + 'Tab');
    if (targetTab) targetTab.classList.add('active');

    document.querySelectorAll('.nav-btn').forEach(b => { b.classList.remove('active'); b.removeAttribute('aria-current'); });
    document.querySelectorAll(`.hamburger-menu .nav-btn[data-target="${tabId}"], .nav-bar .nav-btn[data-target="${tabId}"]`)
        .forEach(btn => { btn.classList.add('active'); btn.setAttribute('aria-current', 'page'); });
    placeTabMarker();


    if (['tracker', 'team', 'board'].includes(tabId)) renderBoard();
    else updateSetupGuidance(); // the logo pulse depends on the tab (8A); renderBoard runs it on the others
    if (tabId === 'setup') refreshDraftDropdown();
    // The Guide's badge legend is built the first time the Guide is shown (improvements S10).
    if (tabId === 'guide') { renderBadgeLegend(); renderGuideToc(); }
    if (tabId === 'board') showMyColumn();
    if (!returnAfterReload(tabId)) window.scrollTo(0, 0);
    // An address that names a Guide section (#guide-the-tracker, improvements G1) lands on it.
    if (tabId === 'guide') revealGuideHash();
    settleTab(targetTab);

    // --- NEW: Push to browser history so the back button works ---
    if (!skipHistory) {
        history.pushState({ tab: tabId }, '', `#${tabId}`);
    }
}
// --- NEW: Catch the native back button ---
window.addEventListener('popstate', (e) => {
    if (e.state && e.state.tab) {
        // Pass 'true' so we don't accidentally create an infinite history loop
        showTab(e.state.tab, true); 
    } else {
        // No state = an entry we didn't push (a hand-edited hash, or an in-page link), so
        // honor its hash if it names a real tab.
        showTab(getTabFromHash() || 'setup', true);
    }
});

    export const setPosFilter = function(pos) {
        // Ensure State.activePosFilter is an array (backwards compatibility)
        if (!Array.isArray(State.activePosFilter)) State.activePosFilter = [];

        if (pos === 'ALL') {
            State.activePosFilter = []; // Empty array means ALL
        } else {
            let idx = State.activePosFilter.indexOf(pos);
            if (idx !== -1) {
                State.activePosFilter.splice(idx, 1); // Toggle off
            } else {
                State.activePosFilter.push(pos); // Toggle on
            }
        }
        renderBoard();
    };

    export const toggleEditBar = function(id) {
        const bar = document.getElementById(`inline-edit-${id}`);
        if (bar) {
            const isFlex = bar.style.display === 'flex';
            bar.style.display = isFlex ? 'none' : 'flex';
            
            // Remember the edit state so it doesn't snap shut on auto-sync
            let p = State.players.find(x => x.id === id);
            if (p) p.isEditing = !isFlex;

            // Keep the pencil button's expanded state in sync, and move keyboard users into
            // the editor they just opened (its first field is Rank). Keyboard only (the button
            // shows :focus-visible): on a tap, focusing a number field would pop the phone's
            // keyboard over the card before anyone asked for it.
            const toggleBtn = document.querySelector(`[aria-controls="inline-edit-${id}"]`);
            if (toggleBtn) toggleBtn.setAttribute('aria-expanded', String(!isFlex));
            if (!isFlex && toggleBtn && toggleBtn.matches(':focus-visible')) bar.querySelector('input')?.focus();
        }
    };
    // expandBtn: the button that was clicked. The inline handler read it from e.currentTarget;
    // since refactor chunk 5A the delegated listener in main.js passes it.
    export const toggleCardDetails = function(e, id, expandBtn) {
    e.stopPropagation(); 
    const card = document.getElementById(`details-${id}`).closest('.player-card');
    
    if (card) {
        const isNowExpanded = card.classList.toggle('is-expanded');
        
        // Announce the new state to screen readers
        if (expandBtn) expandBtn.setAttribute('aria-expanded', isNowExpanded);
        
        let p = State.players.find(x => x.id === id);
        if (p) {
            p.isExpanded = isNowExpanded;
        }
    }
};

    export const saveInlineEdit = function(id) {
        let p = State.players.find(x => x.id === id);
        if (!p) return;

        const getVal = elId => document.getElementById(elId)?.value;
        let newRank = parseInt(getVal(`edit-rank-val-${id}`));
        let newTier = getVal(`edit-tier-val-${id}`)?.trim() || "-";
        let newTeam = getVal(`edit-team-val-${id}`)?.trim().toUpperCase();
        let newBye = getVal(`edit-bye-val-${id}`)?.trim();

        if (!isNaN(newRank) && newRank !== p.rank) {
            let oldRank = p.rank;
            State.players.forEach(other => {
                if (other.id !== id) {
                    if (newRank < oldRank && other.rank >= newRank && other.rank < oldRank) other.rank += 1;
                    else if (newRank > oldRank && other.rank > oldRank && other.rank <= newRank) other.rank -= 1;
                }
            });
            p.rank = newRank;
        }
        p.tier = newTier;
        if (newTeam) p.team = newTeam;
        if (newBye) p.bye = newBye;
        
        p.isEditing = false;

        State.players.sort((a, b) => a.rank - b.rank);
        savePlayerPool();
        renderBoard();
    };
