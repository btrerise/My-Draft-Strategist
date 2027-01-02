// --- YOUR PLACE IN THE TRACKER ---
// Two things lose it. A reload does on iPhones (improvements F57, returnAfterReload in ui.js). And in Safari every redraw
// sent the page to the top (improvements F80): a pick from Live Sync, one you mark, market values or T-Scores arriving.
//
// The place is a player, not an offset: cards off screen take a stand-in height until they've been seen
// (content-visibility, css/mds.css), so deep in a long list the same offset is another player once it's redrawn.
import { inHiddenTab } from '../shared/ui/hiddenTabs.js';

// By layout offsets, not getBoundingClientRect: the tab's fade-in starts 8px lower.
const pageTop = (el) => { let y = 0; for (let e = el; e; e = e.offsetParent) y += e.offsetTop; return y; };
const poolCards = () => [...document.querySelectorAll('#playerPool .player-card')];

// The first card below the header and some after it. Empty above the list (the search, your queue): there the offset is enough.
function cardsFromTop() {
    const line = window.scrollY + (document.querySelector('.header')?.offsetHeight || 0);
    const cards = poolCards();
    const first = cards.findIndex(c => pageTop(c) >= line);
    if (first < 0 || !cards[first].previousElementSibling) return [];
    return cards.slice(first, first + 30).map((c, i) => ({ playerId: c.dataset.playerId, top: Math.round(pageTop(c) - window.scrollY), index: first + i }));
}

/** The player at the top of the screen: { playerId, top }, or null above the list. */
export function topPlayer() {
    const [card] = cardsFromTop();
    return card ? { playerId: card.playerId, top: card.top } : null;
}

// The hold that's running: put() moves him back now, stop() ends it.
let holding = null;

/** The cards around the player get their real heights over the next frames, and on a reload Chrome puts its own offset back
 * once the page has loaded. So he's put back until he stays (two seconds at most), or until you touch the page. */
export function holdPlayer({ playerId, top }) {
    holding?.stop();
    const ends = ['touchstart', 'touchmove', 'pointerdown', 'wheel', 'keydown'];
    const started = performance.now();
    let steady = 0, done = false;
    const stop = () => { done = true; holding = null; ends.forEach(t => window.removeEventListener(t, stop, true)); };
    ends.forEach(t => window.addEventListener(t, stop, { capture: true, passive: true }));
    /** How far off he was, or null when he's not there. */
    const put = () => {
        const card = document.querySelector(`#trackerTab.active #playerPool .player-card[data-player-id="${CSS.escape(playerId)}"]`);
        if (!card) return null;
        const by = pageTop(card) - window.scrollY - top;
        if (Math.abs(by) >= 1) window.scrollBy({ top: by, behavior: 'instant' });
        return by;
    };
    holding = { put, stop };
    const step = () => {
        if (done) return;
        const by = put();
        if (by === null || performance.now() - started > 2000) return stop();
        if (Math.abs(by) >= 1) steady = 0;
        else if (document.readyState === 'complete' && ++steady > 5) return stop();
        requestAnimationFrame(step);
    };
    step();
}

// Only Safari needs holding through a redraw, and only it has hanging-punctuation (css/mds.css asks the same way). Measuring
// costs a layout, so the others skip it.
const LOSES_PLACE = CSS.supports('hanging-punctuation', 'first');
let shownList = null; // the list last drawn: what was searched and filtered for

/** A tab is opening: it starts at its top, so the next redraw has no place to keep. */
export function forgetPlace() {
    holding?.stop();
    shownList = null;
}

/** renderBoard() calls this before it swaps the cards, and what it returns after. `list` names what's shown: another search
 * or filter isn't held. */
export function keepPlace(list) {
    const same = list === shownList;
    shownList = list;
    const pool = document.getElementById('playerPool');
    if (!LOSES_PLACE || !pool || inHiddenTab(pool)) return () => {};
    if (!same) { holding?.stop(); return () => {}; }
    holding?.put(); // two redraws in a row: from where he belongs, not from where the first one has got to
    const y = window.scrollY;
    if (!y) return () => {};
    const before = cardsFromTop();
    return () => {
        window.scrollTo({ top: y, behavior: 'instant' });
        // Whoever was at the top may have been drafted, or given another rank: of those still listed, the first that moved least
        // takes his place on the screen.
        const now = new Map(poolCards().map((c, i) => [c.dataset.playerId, i]));
        const moved = (c) => Math.abs(now.get(c.playerId) - c.index);
        const stays = before.filter(c => now.has(c.playerId)).reduce((best, c) => (best && moved(best) <= moved(c) ? best : c), null);
        if (stays) holdPlayer({ playerId: stays.playerId, top: before[0].top });
    };
}
