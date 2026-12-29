// The theme, before the first paint (improvements M19). A plain script in every page's <head>, ahead of the stylesheets, so a
// light page never flashes dark. Dark is the default (owner's choice); light is a choice in either app's Settings
// (js/shared/ui/themeSetting.js), kept once for the whole site. <html data-theme="light"> turns on css/base.css's LIGHT THEME.
//
// It can't import, so it spells the storage key itself: KEYS.shared.theme (tests/unit/theme.test.mjs checks the two match).
(function () {
    const device = window.matchMedia('(prefers-color-scheme: light)');

    let unsaved = null; // a pick that couldn't be saved: it holds until this page is left, or another tab saves one

    // choice: 'light', 'system' or 'dark' (isSaved: whether storage took it). Left out, it's the one in use.
    window.applyTheme = function (choice, isSaved) {
        if (choice) unsaved = isSaved ? null : choice;
        else {
            choice = unsaved;
            try { choice = choice || localStorage.getItem('shared_theme'); } catch (e) { /* storage blocked: dark */ }
        }
        const light = choice === 'light' || (choice === 'system' && device.matches);
        if (light) document.documentElement.dataset.theme = 'light';
        else delete document.documentElement.dataset.theme;
        // The browser's own bar, the page's color (--c-page in css/base.css).
        document.querySelector('meta[name="theme-color"]')?.setAttribute('content', light ? '#e8edf5' : '#0a0e17');
    };

    window.applyTheme();
    device.onchange = function () { window.applyTheme(); };
    // Another tab changed it (no key: it cleared everything), or Back brought this page as it was before the change.
    window.addEventListener('storage', function (e) {
        if (e.key && e.key !== 'shared_theme') return;
        unsaved = null;
        window.applyTheme();
    });
    window.addEventListener('pageshow', function (e) { if (e.persisted) window.applyTheme(); });
})();
