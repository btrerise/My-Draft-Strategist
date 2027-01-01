// A tab you're not on keeps its styles and layout (`content-visibility: hidden`, css/base.css, improvements S43), so showing
// it again is quick. Two things differ from `display: none`, and both are handled here.

// 1. What's in it still has a size and an offsetParent, so neither says whether something is on the page to see or focus.
// Asking the tab first also saves laying a hidden tab out just to answer.
export const inHiddenTab = (el) => !!el.closest('.tab-content:not(.active)');
export const isShown = (el) => !!el && !inHiddenTab(el) && el.getClientRects().length > 0;

// 2. What changed while it was hidden (a switch, a fold) would play its transition when the tab opens. Called at the end of
// each app's applyTab, before the browser draws the tab, so everything is simply in its new place.
export function settleTab(tab) {
    if (!tab || typeof CSSTransition === 'undefined') return;
    for (const a of tab.getAnimations({ subtree: true })) if (a instanceof CSSTransition) a.finish();
}
