// Whether the menu sits open beside the page on very wide windows, before the first paint (improvements M15), so a page
// whose menu you collapsed never shows it for a moment. A plain script in both apps' <head>, ahead of the stylesheets. Open is
// the default (owner's choice); <html class="menu-collapsed"> means you collapsed it (css/base.css, THE OPEN MENU BESIDE THE PAGE).
//
// It can't import, so each page names its own key on the tag (data-storage-key): KEYS.mds.menuCollapsed or
// KEYS.mls.menuCollapsed (tests/unit/menuState.test.mjs checks they match). js/shared/ui/navMenu.js changes it.
(function () {
    const key = document.currentScript.dataset.storageKey;
    let collapsed = false;
    try { collapsed = localStorage.getItem(key) === '1'; } catch (e) { /* storage blocked: open */ }
    document.documentElement.classList.toggle('menu-collapsed', collapsed);
})();
