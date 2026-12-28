// The theme, before the first paint (improvements M19). A plain script in every page's <head>, ahead of the stylesheets, so a
// light page never flashes dark. Dark is the default (owner's choice); light is a choice in either app's Settings
// (js/shared/ui/themeSetting.js), kept once for the whole site. <html data-theme="light"> turns on css/base.css's LIGHT THEME.
//
// It can't import, so it spells the storage key itself: KEYS.shared.theme (tests/unit/theme.test.mjs checks the two match).
(function () {
    const device = window.matchMedia('(prefers-color-scheme: light)');

    // choice: 'light', 'system' or 'dark'. Left out, it's the saved one.
    window.applyTheme = function (choice) {
        if (typeof choice !== 'string') {
            try { choice = localStorage.getItem('shared_theme'); } catch (e) { choice = null; }
        }
        const light = choice === 'light' || (choice === 'system' && device.matches);
        if (light) document.documentElement.dataset.theme = 'light';
        else delete document.documentElement.dataset.theme;
        // The browser's own bar, the page's color (--c-page in css/base.css).
        document.querySelector('meta[name="theme-color"]')?.setAttribute('content', light ? '#e8edf5' : '#0a0e17');
    };

    window.applyTheme();
    device.onchange = function () { window.applyTheme(); };
    // Another tab changed it, or Back brought this page as it was before the change.
    window.addEventListener('storage', function () { window.applyTheme(); });
    window.addEventListener('pageshow', function (e) { if (e.persisted) window.applyTheme(); });
})();
