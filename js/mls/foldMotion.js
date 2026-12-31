// A section folding in place (improvements S22; its own file since U5): the same elements stay, the chevron turns with CSS,
// and a "cards" view transition grows or shrinks the section and moves what follows it, near the screen only. Used by the
// Scoreboard's folds (week/thisWeek.js) and the occasional tools' (toolFolds.js).
import { canViewTransition, withViewTransition } from '../shared/ui/viewTransition.js';

function nearScreen(el) {
    const r = el.getBoundingClientRect();
    return r.height > 0 && r.bottom > -window.innerHeight * 0.5 && r.top < window.innerHeight * 1.5;
}
function nameForFold(els, on) {
    els.forEach((el, i) => {
        el.style.setProperty('view-transition-name', on ? `vt-week-fold-${i}` : '');
        el.style.setProperty('view-transition-class', on ? 'vt-card' : '');
        if (!on && !el.getAttribute('style')) el.removeAttribute('style');
    });
}

// Runs update() (which folds or opens `section`), animated. within: the element around it whose later content moves too.
// onEnd: once it has finished moving. frame: whether that element is itself a box that grows (the Scoreboard's card is; a tab isn't).
export function foldWithMotion(section, within, update, { frame = true, onEnd = () => {} } = {}) {
    if (!canViewTransition()) { update(); onEnd(); return Promise.resolve(); }
    const els = frame ? [within, section] : [section];
    // What follows it, in its own parent and in the ones around it (S27: folds inside folds).
    for (let node = section; node && node !== within; node = node.parentElement) {
        for (let el = node.nextElementSibling; el; el = el.nextElementSibling) els.push(el);
    }
    const named = els.filter(el => el && nearScreen(el));
    nameForFold(named, true);
    return withViewTransition(update, { kind: 'cards', onEnd: () => { nameForFold(named, false); onEnd(); } });
}
