// The tools you don't use every week fold to one line (improvements U5, from U1's option 1): the Matchup Simulator (Lineup),
// the Trade Finder (Scout) and the SoS card (Roster). Closed is the default; mls_tool_folds holds only the ones a person
// opened ({ sim?, finder?, sos?: true }). In the page each is a card with data-tool-fold, its toggle in the header and
// everything else in .mls-tool-fold-body.
import { KEYS } from '../shared/storage/keys.js';
import { foldWithMotion } from './foldMotion.js';
import { simulator } from './lazy.js';

// The Trade Finder's name in the Trade Analyzer's results, which send you there for market values: a tap opens it.
export const TRADE_FINDER_LINK = '<button type="button" class="btn-bare btn-link-inline mls-finder-link" data-action="openTradeFinder">Trade Finder</button>';

const cards = () => document.querySelectorAll('[data-tool-fold]');

function stored() {
    try {
        const o = JSON.parse(localStorage.getItem(KEYS.mls.toolFolds) || '{}');
        return o && typeof o === 'object' && !Array.isArray(o) ? o : {};
    } catch (e) { return {}; }
}

function setOpen(card, open) {
    card.classList.toggle('is-folded', !open);
    card.querySelector('.mls-tool-fold-toggle').setAttribute('aria-expanded', String(open));
    card.querySelector('.mls-tool-fold-body').hidden = !open;
}

// At start-up: the page has them closed, so only the ones you left open change.
export function renderToolFolds() {
    const o = stored();
    cards().forEach(card => setOpen(card, o[card.dataset.toolFold] === true));
}

function remember(which, open) {
    const o = stored();
    if (open) o[which] = true; else delete o[which];
    try {
        if (Object.keys(o).length) localStorage.setItem(KEYS.mls.toolFolds, JSON.stringify(o)); else localStorage.removeItem(KEYS.mls.toolFolds);
    } catch (e) { /* this visit only */ }
}

const glide = () => (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');

export function toggleToolFold(btn) {
    const card = btn.closest('[data-tool-fold]');
    const which = card.dataset.toolFold;
    return foldWithMotion(card, card.closest('.tab-content'), () => {
        const open = card.classList.contains('is-folded');
        remember(which, open);
        setOpen(card, open);
        // Its code (S20), if the quiet download after start-up hasn't brought it yet. The Trade Finder's came with the Scout tab.
        if (open && which === 'sim') simulator.prefetch();
    }, {
        frame: false,
        // These cards end their tabs, so on a phone one opens below the screen: slide up until it all shows, or as much as
        // fits under its title (owner's pick). Nothing moves when it's all in view.
        onEnd: () => { if (!card.classList.contains('is-folded')) card.scrollIntoView({ behavior: glide(), block: 'nearest' }); },
    });
}

// Opens one at once, for a link that then goes there.
export function openTool(card) {
    const which = card.dataset.toolFold;
    remember(which, true);
    setOpen(card, true);
    if (which === 'sim') simulator.prefetch();
}

// Opens the Trade Finder with its Market source, where Fetch market value and the file are, and goes there.
export function openTradeFinder() {
    const card = document.querySelector('[data-tool-fold="finder"]');
    openTool(card);
    document.getElementById('marketSourceSettings').open = true;
    card.scrollIntoView({ behavior: glide(), block: 'start' });
    card.querySelector('.mls-tool-fold-toggle').focus({ preventScroll: true });
}
