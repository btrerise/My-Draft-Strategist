// The row of links at the top of Lineup and Scout (improvements U6): each scrolls to a section of its tab, opening it if
// it's folded (U5). It stays under the header as you scroll and marks the section you're in. A scroll aid, not navigation:
// the tabs, swipes and Back don't change. CSS hides it where the tab has two columns (M12); its rows are in
// lineup/index.html, each link naming its card in data-jump.
import { openTool } from './toolFolds.js';
import { isShown } from '../shared/ui/hiddenTabs.js';

const rows = () => [...document.querySelectorAll('.jump-row')];
const shownRow = () => rows().find(isShown);
const targetOf = (link) => document.getElementById(link.dataset.jump);
const header = () => document.querySelector('.header');

// The link you tapped stays marked until you scroll by yourself: the last sections are too short to reach the top. Any scroll
// once its own has settled counts, as a tap at the top of an iPhone's screen scrolls the page with no touch on it.
let tapped = null;
let settling = 0;
const settle = () => {
    clearTimeout(settling);
    settling = setTimeout(() => { settling = 0; }, 400);
};

function mark(row, link) {
    if (link.hasAttribute('aria-current')) return;
    row.querySelectorAll('[aria-current]').forEach(a => a.removeAttribute('aria-current'));
    link.setAttribute('aria-current', 'location');
    // With larger text the row is wider than a phone: keep the marked link in it. Only sideways, so the page stays put.
    row.scrollLeft = link.offsetLeft - (row.clientWidth - link.offsetWidth) / 2;
}

export function markJumpRow() {
    const row = shownRow();
    if (!row) return;
    const box = row.getBoundingClientRect();
    row.classList.toggle('is-stuck', window.scrollY > 0 && box.top <= header().offsetHeight + 1);
    const links = [...row.querySelectorAll('a')];
    // The section that crosses a line a quarter of the way down what's left of the screen; at the foot of the page, the last.
    const line = box.bottom + (window.innerHeight - box.bottom) / 4;
    const atFoot = window.scrollY > 0 && window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
    const passed = links.filter(a => targetOf(a).getBoundingClientRect().top <= line);
    mark(row, links.includes(tapped) ? tapped : atFoot ? links.at(-1) : passed.at(-1) || links[0]);
}

// The room the row takes under the header, for everything that scrolls a part of these tabs into view (html's
// scroll-padding-top in css/base.css). Not as a custom property on <html>: every element inherits one, and Safari's engine
// restyled the whole page for each change of size. And in pixels: that engine keeps a rem on <html> at the old text size.
const set = (el, name, value) => { if (el.style.getPropertyValue(name) !== value) el.style.setProperty(name, value); };
function measure() {
    const row = shownRow();
    const headerHeight = `${header().offsetHeight}px`;
    const root = document.documentElement;
    set(root, 'scroll-padding-top', row ? `${Math.round(5 * parseFloat(getComputedStyle(root).fontSize)) + row.offsetHeight}px` : '');
    rows().forEach(r => set(r, '--app-header-h', headerHeight));
    markJumpRow();
}

// A tab was just shown (nav.js): the room is right before anything scrolls inside it. markJumpRow once it has scrolled.
export function jumpRowShown() {
    tapped = null;
    measure();
}

export function jumpTo(link, event) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return; // a new tab or window: what the address is for
    event.preventDefault();
    const card = targetOf(link);
    if (card.classList.contains('is-folded')) openTool(card);
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    card.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' });
    const heading = card.querySelector('.mls-tool-fold-toggle') || card.querySelector('h3');
    if (heading.tagName === 'H3') heading.tabIndex = -1;
    if (event.detail > 0) { // a tap: focus moves without its outline, as in the Guide's contents
        heading.classList.add('guide-quiet-focus');
        heading.addEventListener('blur', () => heading.classList.remove('guide-quiet-focus'), { once: true });
    }
    heading.focus({ preventScroll: true });
    tapped = link;
    settle();
    markJumpRow();
}

export function initJumpRows() {
    if (!rows().length || !header()) return;
    let queued = false;
    window.addEventListener('scroll', () => {
        if (tapped) { if (settling) settle(); else tapped = null; }
        if (queued) return;
        queued = true;
        requestAnimationFrame(() => { queued = false; markJumpRow(); });
    }, { passive: true });
    ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach(t => window.addEventListener(t, () => { tapped = null; }, { capture: true, passive: true }));
    if (typeof ResizeObserver === 'function') {
        // The header (larger text), the rows (a tab shown, two columns) and the tabs (a lineup drawn, a card opened). In the
        // next frame, as measuring here could change what's being watched.
        const observer = new ResizeObserver(() => requestAnimationFrame(measure));
        [header(), ...rows(), ...rows().map(r => r.parentElement)].forEach(el => observer.observe(el));
    }
    measure();
}
