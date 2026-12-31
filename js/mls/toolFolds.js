// The tools you don't use every week fold to one line (improvements U5, from U1's option 1): the Matchup Simulator (Lineup),
// the Trade Finder (Scout) and the SoS card (Roster). Closed is the default; mls_tool_folds holds only the ones a person
// opened ({ sim?, finder?, sos?: true }). In the page each is a card with data-tool-fold, its toggle in the header and
// everything else in .mls-tool-fold-body.
import { KEYS } from '../shared/storage/keys.js';
import { foldWithMotion } from './foldMotion.js';
import { simulator } from './lazy.js';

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

export function toggleToolFold(btn) {
    const card = btn.closest('[data-tool-fold]');
    const which = card.dataset.toolFold;
    return foldWithMotion(card, card.closest('.tab-content'), () => {
        const open = card.classList.contains('is-folded');
        const o = stored();
        if (open) o[which] = true; else delete o[which];
        try {
            if (Object.keys(o).length) localStorage.setItem(KEYS.mls.toolFolds, JSON.stringify(o)); else localStorage.removeItem(KEYS.mls.toolFolds);
        } catch (e) { /* this visit only */ }
        setOpen(card, open);
        // Its code (S20), if the quiet download after start-up hasn't brought it yet. The Trade Finder's came with the Scout tab.
        if (open && which === 'sim') simulator.prefetch();
    }, { frame: false });
}
