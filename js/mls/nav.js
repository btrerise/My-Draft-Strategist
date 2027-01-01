// Moved from lineup/mls.js in refactor chunk 3A: DRAWER & SWIPE LOGIC and NAVIGATION LOGIC.
import { State } from './state.js';
import { updatePulsePrompts } from './init.js';
import { refreshLeagueDropdown } from './leagues/sync.js';
import { leaveLineupWeek, leaveScoreboardWeek, loadRosterTab, optimizeLineup, refreshLeaguePanel, refreshThisWeek, revealActiveLeagueCard } from './main.js';
import { createFocusTrap } from '../shared/ui/focusTrap.js';
import { getTabFromHash } from '../shared/ui/tabHash.js';
import { renderBadgeLegend } from './legend.js';
import { renderGuideToc, revealGuideHash } from '../shared/ui/guideToc.js';
import { canViewTransition, placeTabMarker, tabDirection, withViewTransition } from '../shared/ui/viewTransition.js';
import { scout } from './lazy.js';
import { syncTradePicker } from './trade/form.js';
import { applyWaiverScanSettingsToUI } from './scout/waiverShared.js';
import { placeTips, tips } from './tips.js';
import { renderCommishPage } from './commish/page.js';
import { jumpRowShown, markJumpRow } from './jumpRow.js';
import { KEYS } from '../shared/storage/keys.js';
import { settleTab } from '../shared/ui/hiddenTabs.js';
import { closeMenuOnBack, menuClosed, menuOpened, setBackdrop, toggleMenuBeside } from '../shared/ui/navMenu.js';

    // --- DRAWER & SWIPE LOGIC ---
    // Focus trap instance for the drawer -- created lazily on first open rather than at
    // load time (written when createFocusTrap was a window global that might not exist yet;
    // it's an import since refactor 5D, and creating it on first use is still fine).
    let drawerFocusTrap = null;

    // Opening adds a history entry so Back closes the drawer (js/shared/ui/navMenu.js, improvements S26). Closing
    // returns a promise that resolves once that entry is gone; `fromBack` is the close Back itself caused.
    export const toggleDrawer = function(fromBack = false) {
        if (fromBack !== true && toggleMenuBeside(KEYS.mls.menuCollapsed)) return Promise.resolve(); // very wide windows (M15)
        const drawer = document.getElementById('drawer');
        const overlay = document.getElementById('drawerOverlay');
        // The header's menu button, and the navigation rail's on computers (improvements S26).
        const hamburgerBtns = document.querySelectorAll('.hamburger-btn');

        if (!drawer || !overlay) return Promise.resolve();

        const isOpen = drawer.classList.toggle('open');
        setBackdrop(overlay, isOpen);

        // Announce the new state to screen readers
        hamburgerBtns.forEach(btn => btn.setAttribute('aria-expanded', isOpen));

        if (isOpen) {
            // No onEscape here: the existing document-level Escape handler below already
            // calls toggleDrawer() when the drawer is open, which (via the isOpen === false
            // branch) deactivates this trap on its way out. Wiring a second Escape handler
            // through the trap itself would just be two paths to the same toggle.
            drawerFocusTrap = createFocusTrap(drawer);
            drawerFocusTrap.activate();
            menuOpened();
            return Promise.resolve();
        }
        if (drawerFocusTrap) {
            drawerFocusTrap.deactivate();
            drawerFocusTrap = null;
        }
        return fromBack === true ? Promise.resolve() : menuClosed();
    };
    closeMenuOnBack(() => {
        const drawer = document.getElementById('drawer');
        if (drawer && drawer.classList.contains('open')) toggleDrawer(true);
    });

    // The tab switch waits for the drawer's history entry to come off, so its own entry follows the page you were on.
    export const navigateFromDrawer = function(tabId) {
        updateDrawerActiveState(tabId);
        if (!document.getElementById('drawer').classList.contains('open')) return showTab(tabId); // beside the page (M15)
        return toggleDrawer().then(() => showTab(tabId));
    };

    const mainAppEl = document.getElementById('mainApp');
    if (mainAppEl) {
        mainAppEl.addEventListener('touchstart', e => { State.touchStartX = e.changedTouches[0].screenX; }, {passive: true});
        // handleSwipe needs the event itself (not just the recorded X positions) so it can tell
        // whether the touch ended inside a scrollable/interactive element and skip the tab swipe.
        mainAppEl.addEventListener('touchend', e => { State.touchEndX = e.changedTouches[0].screenX; handleSwipe(e); }, {passive: true});
    }

    function handleSwipe(e) {
        // Skip the tab-swipe gesture entirely if the touch happened over a scrollable table,
        // grid, or form control -- otherwise a horizontal scroll/drag inside those elements
        // gets misread as a request to switch tabs.
        if (e && e.target && e.target.closest('.roster-container-wrapper, .lineup-container-wrapper, .sos-table-wrapper, select, input, textarea')) {
            return; 
        }

        // The jump row (improvements U6) scrolls sideways only when larger text makes it wider than the screen.
        const jumpRow = e?.target?.closest('.jump-row');
        if (jumpRow && jumpRow.scrollWidth > jumpRow.clientWidth) return;

        // 20% of viewport width, with a floor so this doesn't get too twitchy on narrow
        // phones (e.g. 20% of a 320px-wide screen would be 64px, which is on the edge of
        // triggering from an imprecise scroll/tap rather than a deliberate swipe).
        const swipeThreshold = Math.max(80, window.innerWidth * 0.2);
        const activeTabBtn = document.querySelector('.nav-bar .nav-btn.active');
        if (!activeTabBtn) return;
        
        // 'guide' is deliberately left out of the swipe order -- it's still reachable from
        // the drawer, but swiping from Scout into a wall of documentation reads as a
        // misfire rather than a tab change. Scout is the last swipeable tab.
        const tabs = ['setup', 'roster', 'lineup', 'scoreboard', 'scout'];
        const currentIdx = tabs.indexOf(activeTabBtn.getAttribute('data-target'));
        if (currentIdx === -1) return; // Settings has a button on the rail (computers only), but isn't a swipe stop
        
        if (State.touchEndX < State.touchStartX - swipeThreshold) {
            if (currentIdx < tabs.length - 1) {
                showTab(tabs[currentIdx + 1]);
            }
        }
        if (State.touchEndX > State.touchStartX + swipeThreshold) {
            if (currentIdx > 0) {
                showTab(tabs[currentIdx - 1]);
            }
        }
    }

    export function updateDrawerActiveState(tabId) {
        document.querySelectorAll('.hamburger-menu .nav-btn').forEach(l => { l.classList.remove('active-link'); l.removeAttribute('aria-current'); });
        const targetBtn = document.querySelector(`.hamburger-menu .nav-btn[data-drawer-target="${tabId}"]`);
        if (targetBtn) { targetBtn.classList.add('active-link'); targetBtn.setAttribute('aria-current', 'page'); }
    }

    // --- NAVIGATION LOGIC ---
    // The tab bar's order, Guide last: a transition slides forward or back by it (improvements S16).
    const TAB_ORDER = ['setup', 'roster', 'lineup', 'scoreboard', 'scout', 'commish', 'guide', 'settings'];

    // Every way of changing tab comes here (the tab bar, swipes, number keys, the drawer, Back and
    // Forward). The switch animates where the browser can (js/shared/ui/viewTransition.js), so the
    // DOM changes a frame later: the returned promise resolves once the new tab is showing and its
    // work below has run. Callers that scroll or focus inside the new tab wait for it.
    // `instant` (page load) switches without a transition.
    export const showTab = function(tabId, skipHistory = false, { instant = false } = {}) {
        const activeEl = document.querySelector('.tab-content.active');
        const fromId = activeEl ? activeEl.id.replace(/Tab$/, '') : '';
        return withViewTransition(() => applyTab(tabId, skipHistory), { kind: 'tab', direction: tabDirection(TAB_ORDER, fromId, tabId), instant });
    };

    // Where you left the Dashboard (owner, improvements F22): coming back to it from another tab returns there instead of
    // to the top, and if the active league changed meanwhile and its card is off screen, that card comes into view. The
    // first visit after loading the page starts at the top, as every other tab does. Kept as what was just under the
    // header (a league card, by its id, as the cards are redrawn; else one of the tab's sections) and how far down the
    // screen it was: parts of the Dashboard fill in a moment after it shows, so the same scroll offset alone landed
    // further down the page, by up to a card's Best Available section.
    let dashboardSpot = null;
    // Measured, not hit-tested: this runs inside the tab's view transition, where elementFromPoint finds only <html>. And
    // by layout offsets, not getBoundingClientRect: the tab's own fade-in starts 8px lower, which would be counted.
    const pageTop = (el) => { let y = 0; for (let e = el; e; e = e.offsetParent) y += e.offsetTop; return y; };
    function dashboardTopItem() {
        const tab = document.getElementById('setupTab');
        const line = window.scrollY + (document.querySelector('.header')?.getBoundingClientRect().bottom || 0) + 1;
        const bottom = window.scrollY + window.innerHeight;
        const spans = (el) => { const t = pageTop(el); return el.offsetHeight > 0 && t <= line && t + el.offsetHeight > line; };
        // The first card whose top is on screen (what you're reading), else the one under the header, else a section.
        const cards = [...document.querySelectorAll('#leagueCards > .mls-lc-card')];
        const card = cards.find(c => { const t = pageTop(c); return t >= line && t < bottom; }) || cards.find(spans);
        const at = (el) => pageTop(el) - window.scrollY;
        if (card) return { cardId: card.dataset.leagueId, top: at(card) };
        const el = [...tab.children].find(spans);
        return el ? { el, top: at(el) } : null;
    }
    function dashboardItemNow(item) {
        return item.cardId != null
            ? document.querySelector(`#leagueCards > .mls-lc-card[data-league-id="${CSS.escape(item.cardId)}"]`)
            : (item.el && item.el.isConnected ? item.el : null);
    }

    // The league you tapped on the Scoreboard to open its lineup (F36, the owner's choice): coming straight back from the
    // Lineup tab puts it where it was on screen, so going through several leagues doesn't start from the top each time.
    // Called before the lineup opens (main.js), as switching the league can redraw the card.
    let scoreboardSpot = null;
    export function rememberScoreboardSpot(btn) {
        const kind = [...btn.classList].find(c => c.startsWith('mls-')); // its tile, Biggest win, a Final Window card…
        scoreboardSpot = btn.closest('#thisWeekCard') && kind
            ? { kind, leagueId: btn.dataset.leagueId, week: btn.dataset.week, top: pageTop(btn) - window.scrollY } : null;
    }
    const scoreboardItemNow = ({ kind, leagueId, week }) =>
        [...document.querySelectorAll(`#thisWeekCard .${kind}[data-league-id="${CSS.escape(leagueId)}"]`)]
            .find(b => b.dataset.week === week && b.offsetHeight > 0);
    function returnToScoreboardSpot(tab) {
        const spot = scoreboardSpot;
        const el = spot && scoreboardItemNow(spot);
        window.scrollTo(0, el ? pageTop(el) - spot.top : 0);
        if (el) holdSpot(tab, () => offBy(scoreboardItemNow(spot), spot.top));
    }

    // Coming back to where you were, parts above it can still fill in and push it down the screen. Chrome holds it still
    // by itself (scroll anchoring), so this moves nothing there; Safari lost the place, though newer versions say they
    // support it. So it's put back whenever the tab changes height (improvements W7), until you touch the page, leave
    // the tab, or five seconds pass, or something else scrolls the page (a link to a part of the Dashboard, the top of an
    // iPhone's screen).
    let stopHolding = null;
    const offBy = (el, top) => (el && el.offsetHeight > 0 ? pageTop(el) - window.scrollY - top : 0);
    function holdSpot(tab, howFarOff) {
        if (typeof ResizeObserver !== 'function') return;
        let y = window.scrollY, height = tab.offsetHeight;
        const ro = new ResizeObserver(() => {
            const by = howFarOff();
            if (Math.abs(by) >= 1) {
                // Scrolled further than the height changed: by someone, not by the browser's own anchoring or a page that
                // got shorter. 1px off is that anchoring's rounding (parts of the page aren't whole pixels tall): put right.
                if (Math.abs(by) > 1 && Math.abs(window.scrollY - y) > Math.abs(tab.offsetHeight - height) + 1) return stop();
                window.scrollBy(0, by);
            }
            y = window.scrollY;
            height = tab.offsetHeight;
        });
        const ends = ['touchstart', 'pointerdown', 'wheel', 'keydown'];
        const stop = () => {
            ro.disconnect();
            clearTimeout(timer);
            ends.forEach(t => window.removeEventListener(t, stop, true));
            stopHolding = null;
        };
        const timer = setTimeout(stop, 5000);
        ends.forEach(t => window.addEventListener(t, stop, { capture: true, passive: true }));
        ro.observe(tab);
        stopHolding = stop;
    }

    // Reloading the page keeps your place in it. Chrome puts it back by itself once the page has loaded; Safari does so
    // before the app draws anything, and then lost it to the first tab's scroll to the top (improvements W7). So the app
    // keeps the place itself, in this browser tab's own storage, and uses it only when the page's history entry
    // is one it has shown before (history.state is empty on a fresh visit). Also saved when the page is hidden: a phone can
    // drop a page in the background without a pagehide, and load it again later (improvements F64). It names its tab, as
    // you may have changed tabs since then.
    // On the Dashboard it's kept as dashboardSpot is, by what was just under the header.
    let reloadedAt = null;
    try {
        if (history.state?.tab) reloadedAt = JSON.parse(sessionStorage.getItem(KEYS.mls.reloadSpot));
        sessionStorage.removeItem(KEYS.mls.reloadSpot);
    } catch { /* storage blocked: a reload starts at the top */ }
    const saveSpot = () => {
        const y = Math.round(window.scrollY);
        const tab = document.body.dataset.tab;
        const item = y > 0 && tab === 'setup' ? dashboardTopItem() : null;
        const spot = { tab, y, cardId: item?.cardId, id: item?.el?.id, top: item?.top };
        try { sessionStorage.setItem(KEYS.mls.reloadSpot, JSON.stringify(spot)); } catch { /* as above */ }
    };
    window.addEventListener('pagehide', saveSpot);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') saveSpot(); });
    function returnAfterReload(tab, tabId) {
        const spot = reloadedAt?.tab === tabId ? reloadedAt : null;
        reloadedAt = null;
        window.scrollTo(0, spot?.y || 0);
        if (!spot?.y) return;
        const item = tabId === 'setup' && (spot.cardId || spot.id) ? { ...spot, el: document.getElementById(spot.id) } : null;
        const barHeight = () => tab.querySelector('.mls-lineup-weekbar')?.offsetHeight || 0;
        let bar = barHeight();
        let reached = false; // a tab still filling in (the Scoreboard's games) can be too short at first: tried again as it grows
        holdSpot(tab, () => {
            if (item) return offBy(dashboardItemNow(item), spot.top);
            // The Lineup tab's week bar fills in a moment later, and Safari moves the page down by its height, though it was
            // there when the place was saved (F64). Only for that: whatever else is added above you leaves you where you are.
            const barFilledIn = barHeight() > bar;
            bar = barHeight();
            if (reached) return barFilledIn ? spot.y - window.scrollY : 0;
            window.scrollTo(0, spot.y);
            reached = Math.abs(window.scrollY - spot.y) <= 1;
            return 0;
        });
    }

    function applyTab(tabId, skipHistory) {
        if (stopHolding) stopHolding();
        const fromTab = document.querySelector('.tab-content.active')?.id;
        if (fromTab !== tabId + 'Tab') tips.newVisit(); // one tip a visit
        if (fromTab === 'setupTab' && tabId !== 'setup') dashboardSpot = { y: window.scrollY, item: window.scrollY > 0 ? dashboardTopItem() : null, leagueId: State.activeLeagueId };
        document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
        const targetTab = document.getElementById(tabId + 'Tab');
        if (targetTab) targetTab.classList.add('active');
        // The open tab, for CSS that depends on it (improvements F25): a `body:has(#lineupTab.active)` selector made
        // Chrome re-check the whole page after every change anywhere in it, which slowed Sync All on phones.
        document.body.dataset.tab = tabId;
        jumpRowShown(); // improvements U6: before anything below scrolls

        document.querySelectorAll('.nav-bar .nav-btn').forEach(b => { b.classList.remove('active'); b.removeAttribute('aria-current'); });
        const activeNavBtn = document.querySelector(`.nav-bar .nav-btn[data-target="${tabId}"]`);
        if (activeNavBtn) { activeNavBtn.classList.add('active'); activeNavBtn.setAttribute('aria-current', 'page'); }
        placeTabMarker();
        // The drawer marks the tab too, whichever way it was reached: on computers it's the expanded navigation rail
        // (improvements S26), which shows where you are.
        updateDrawerActiveState(tabId);
        refreshLeaguePanel({ reorder: true });

        // Announced to screen readers via the aria-live region in index.html -- covers every
        // way a tab can change (swipe, number-key shortcuts, hamburger menu, browser back/
        // forward), not just one of them, since they all funnel through this one function.
        // Reads the nav button's own visible label rather than a separate hardcoded name map,
        // so it can't drift out of sync if a tab's label is ever renamed.
        const announcer = document.getElementById('tabChangeAnnouncer');
        if (announcer && activeNavBtn) {
            const label = activeNavBtn.querySelector('span');
            if (label) announcer.textContent = `${label.textContent.replace(/\u00AD/g, '')} tab`; // without the label's soft hyphen (S26)
        }

        if (tabId === 'lineup') optimizeLineup(false);
        if (tabId === 'roster') loadRosterTab();
        if (tabId === 'setup') refreshLeagueDropdown();
        if (tabId === 'commish') renderCommishPage(); // improvements S71
        // Its code loads the first time (improvements S20, ./lazy.js); the tab shows meanwhile, with the choices as you left them.
        if (tabId === 'scout') {
            applyWaiverScanSettingsToUI();
            syncTradePicker();
            scout.run((m) => m.showScout(), { key: 'show' });
            placeTips();
        }
        // The Scoreboard (improvements S21) loads this week's matchups when shown (at most every 2 minutes).
        if (tabId === 'scoreboard') refreshThisWeek();
        // A week chosen with the Scoreboard's arrows (S28) lasts while you go to a lineup and back; any other tab ends it
        // (F36, the owner's choice).
        else leaveScoreboardWeek({ keepWeek: tabId === 'lineup' });
        // A past week on the Lineup tab (S41) lasts until you leave the tab, too.
        if (tabId !== 'lineup') leaveLineupWeek();
        // The Guide's badge legend is built the first time the Guide is shown (improvements S10).
        if (tabId === 'guide') { renderBadgeLegend(); renderGuideToc(); }
        if (tabId === 'setup' && fromTab !== 'setupTab' && dashboardSpot) {
            const item = dashboardSpot.item && dashboardItemNow(dashboardSpot.item);
            window.scrollTo(0, item ? pageTop(item) - dashboardSpot.item.top : dashboardSpot.y);
            if (dashboardSpot.leagueId !== State.activeLeagueId) revealActiveLeagueCard();
            else if (item) { const spot = dashboardSpot.item; holdSpot(targetTab, () => offBy(dashboardItemNow(spot), spot.top)); }
        } else if (tabId === 'scoreboard' && scoreboardSpot) returnToScoreboardSpot(targetTab);
        else returnAfterReload(targetTab, tabId);
        if (tabId !== 'lineup') scoreboardSpot = null; // used, or another tab was opened
        // An address that names a Guide section (#guide-trade-analyzer, improvements G1) lands on it.
        if (tabId === 'guide') revealGuideHash();

        markJumpRow(); // where it has scrolled to
        settleTab(targetTab);

        if (typeof updatePulsePrompts === 'function') updatePulsePrompts();

        // Push to browser history (unless explicitly skipped, e.g. when we're the ones
        // responding to a popstate event below) so the native back button works.
        if (!skipHistory) {
            history.pushState({ tab: tabId }, '', `#${tabId}`);
        }
    }

    // Catches the native back/forward button and replays it as a tab switch, passing
    // skipHistory=true so we don't push a duplicate entry back onto the history stack.
    // Without a view transition (Reduce Motion, older browsers) the switch waits for the next frame, as a transition's
    // does by itself: the browser puts back its own saved scroll right after this event, and that came last, so the
    // Scoreboard and the Dashboard opened at the top, not where you left them (improvements F72). A hidden page draws no
    // frames.
    window.addEventListener('popstate', (e) => {
        // No state = an entry we didn't push (a hand-edited hash), so honor its hash if
        // it names a real tab.
        const tabId = (e.state && e.state.tab) || getTabFromHash() || 'setup';
        if (!canViewTransition() && document.visibilityState === 'visible') requestAnimationFrame(() => showTab(tabId, true));
        else showTab(tabId, true);
    });
