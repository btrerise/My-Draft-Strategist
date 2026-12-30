// --- CODE THAT LOADS THE FIRST TIME IT'S NEEDED (improvements S20) ---
// The Scout tab's tools (scout/tab.js and what it imports) and the Matchup Simulator (sim/tab.js) aren't part of start-up.
// Each is a group here: one import() that everything needing it shares. `scout` and `simulator` are the only way in; a
// start-up module that imports one of their files directly puts it back in start-up (tests/mls-load-on-open.spec.mjs).
//
//   scout.run((m) => m.setWaiverMode('auto'))  what a tap does: at once when loaded, else in tap order once it is
//   scout.ifLoaded((m) => m.syncTradeIdeas())  redraws of something only a loaded tab can be showing
//   scout.prefetch()                           quietly, after start-up has painted (init.js)
//
// A failed download says so in a toast with Retry, which runs what was waiting. When Retry can't help (the files changed
// under an open page, or it failed twice), it offers Reload page. Safari and older Chrome (153 does, 159 not) remember that an address
// failed and never ask for it again until a reload, so each new try asks for the entry file at a new one (?retry=1). That
// covers being offline, where the entry file is what failed; a file deeper in the group needs the reload there.
import { showToast } from '../shared/ui/toast.js';
import { loadingShape } from '../shared/ui/statusFeedback.js';

// A wait shorter than this shows nothing.
const LOADING_AFTER_MS = 300;

// load(again): the import(); again is '' at first, then '?retry=1' and so on. what: as the toast names it. place: where "Loading…" goes. first(module): once, before anything waiting runs.
export function lazyGroup({ load: importIt, what, place, first = () => {} }) {
    let module = null;
    let loading = null;
    let waiting = [];   // [{ fn, key, league, resolve }], in tap order
    let unrun = [];     // what was waiting when the download last failed, for Retry
    let failures = 0;
    let tries = 0;
    let line = null;    // the "Loading…" on screen, or the timer that will show it

    function showLoading(at) {
        if (line) return;
        line = { timer: setTimeout(() => {
            const box = at();
            if (!box) return;
            line.box = box;
            line.wasHidden = box.style.display === 'none';
            if (line.wasHidden) box.style.display = 'block';
            line.el = document.createElement('p');
            line.el.className = 'text-helper mls-lazy-line';
            line.el.innerHTML = `${loadingShape(20)} Loading&hellip;`;
            box.prepend(line.el);
        }, LOADING_AFTER_MS) };
    }
    function hideLoading() {
        if (!line) return;
        clearTimeout(line.timer);
        line.el?.remove();
        if (line.wasHidden) line.box.style.display = 'none';
        line = null;
    }

    function load() {
        if (module) return Promise.resolve(module);
        if (loading) return loading;
        loading = importIt(tries ? `?retry=${tries}` : '').then((m) => {
            first(m);
            module = m;
            hideLoading();
            // In the same task as `module` is set, so a later tap can't get ahead of these.
            const list = waiting;
            waiting = [];
            unrun = [];
            list.forEach(({ fn, resolve }) => {
                try { resolve(fn(m)); } catch (e) { console.error(e); resolve(); }
            });
            return m;
        }).catch((e) => {
            loading = null;
            tries++;
            hideLoading();
            console.warn(`${what} could not be loaded.`, e);
            const list = waiting;
            waiting = [];
            if (list.length) failed(e, list); // a prefetch nobody was waiting for fails quietly
            throw e;
        });
        return loading;
    }

    function failed(e, list) {
        failures++;
        unrun = list;
        const reload = failures > 1 || e instanceof SyntaxError;
        const runs = failures;
        showToast(reload ? `${what} still didn't load. Reload the page to try again.` : `${what} didn't load. Check your connection, then try again.`, {
            isError: true,
            force: true,
            action: reload ? { label: 'Reload page', onClick: () => location.reload() } : {
                label: 'Retry',
                // Unless something tapped since has already tried again: then only that runs, not both.
                onClick: () => { if (runs === failures && !module && !loading) { waiting = unrun; unrun = []; start(); } },
            },
        });
        // Whoever is waiting for an answer carries on without one; Retry still runs the work itself.
        list.forEach((w) => { w.resolve(); });
    }

    function start(at = place) {
        showLoading(at);
        load().catch(() => {}); // told in failed()
    }

    return {
        load,
        prefetch() { load().catch(() => {}); },
        // Runs fn(module) and returns its answer: at once when loaded, else a promise of it (undefined when the download
        // failed). key: only the latest one waiting with that key runs, in its place in the order. at: where this one's
        // "Loading…" goes, if not the group's usual place. league: it's about the active league, so a switch drops it.
        run(fn, { key = null, league = false, at } = {}) {
            if (module) return fn(module);
            if (key) {
                waiting.filter((w) => w.key === key).forEach((w) => w.resolve());
                waiting = waiting.filter((w) => w.key !== key);
            }
            return new Promise((resolve) => {
                waiting.push({ fn, key, league, resolve });
                start(at);
            });
        },
        // A click or change handler: `this` is the element. A button the first of two quick taps turned off (a fetch, a
        // run) ignores the second, as it would have on screen.
        tap(fn, opts) {
            const group = this;
            return function () { return group.run((m) => (this.disabled ? undefined : fn.call(this, m)), opts); };
        },
        ifLoaded(fn) { return module ? fn(module) : undefined; },
        loaded: () => !!module,
        // The active league changed: drops what was tapped for the old one (run's `league: true`), also what a failed download's
        // Retry would run. The download itself goes on.
        forgetLeague() {
            waiting.filter((w) => w.league).forEach((w) => w.resolve());
            waiting = waiting.filter((w) => !w.league);
            unrun = unrun.filter((w) => !w.league);
            if (!waiting.length) hideLoading();
        },
    };
}

export const scout = lazyGroup({
    load: (again) => (again ? import(`./scout/tab.js${again}`) : import('./scout/tab.js')), // spelled out for check-precache
    what: 'The Scout tools',
    place: () => document.getElementById('waiverOutput'),
    first: (m) => m.initScout(),
});

export const simulator = lazyGroup({
    load: (again) => (again ? import(`./sim/tab.js${again}`) : import('./sim/tab.js')),
    what: 'The Matchup Simulator',
    place: () => document.getElementById('monte-carlo-results'),
});

// Both, in the background, once start-up has painted and the page has a quiet moment (init.js): the first open is then
// usually instant, and a page left open while the site is updated already has code that matches it. Not when the phone
// asks sites to save data.
export function prefetchLazyCode() {
    if (navigator.connection?.saveData) return;
    const go = () => { scout.prefetch(); simulator.prefetch(); };
    if (window.requestIdleCallback) requestIdleCallback(go, { timeout: 3000 });
    else setTimeout(go, 1000); // Safari
}
