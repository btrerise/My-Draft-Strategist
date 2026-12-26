// Moved verbatim from js/utils.js in refactor chunk 1A. An ES module: the code that uses it imports it.

// --- ON-DEMAND SCRIPT LOADING ---
// Loads a library the first time something actually needs it, and returns the same
// promise on every later call so a second request never triggers a second download.
//
// Both apps previously loaded html2canvas (~200KB) from a <script defer> tag on every single
// page load, for a screenshot-export button most sessions never press. `defer` kept it off the
// critical rendering path, but it still cost the download, the parse and the memory on a phone
// every time either app opened. Lineup Strategist already had exactly this pattern for SheetJS
// (loadSheetJS, used only when someone uploads an .xlsx) -- this generalizes it so the same
// reasoning can apply to any heavy, rarely-used dependency, and so both apps share one copy.
//
// `globalName` is what the script defines on window; an already-present global short-circuits
// the whole thing, which also means this is safe if a <script> tag for the same library is
// ever added back.
const _loadedScriptPromises = new Map();
//
// `integrity` is for a script from another host (MathJax): the browser refuses the file if its hash differs.
export const loadScriptOnce = function(src, globalName, { integrity } = {}) {
    if (globalName && typeof window[globalName] !== 'undefined') return Promise.resolve();
    if (_loadedScriptPromises.has(src)) return _loadedScriptPromises.get(src);

    const promise = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = src;
        // Without it the app still works, so a failed load is the caller's toast, not boot.js's "didn't load" banner.
        script.dataset.optional = '';
        if (integrity) {
            script.integrity = integrity;
            script.crossOrigin = 'anonymous';
        }
        script.onload = () => resolve();
        // Clear the cached promise on failure so a later attempt (after reconnecting, or
        // after an ad-blocker is paused) genuinely retries instead of replaying this
        // rejection forever. Same reasoning as getPlayerSearchIndex's error path in js/mls/players.js.
        script.onerror = () => {
            script.remove();
            _loadedScriptPromises.delete(src);
            reject(new Error(`Failed to load ${src}`));
        };
        document.head.appendChild(script);
    });

    _loadedScriptPromises.set(src, promise);
    return promise;
};

// The site's own copies (js/vendor/README.md has their versions), precached by sw.js, so exports and Excel uploads
// also work offline (improvements Q2e). check-precache reads the paths from the loadScriptOnce calls below.

// Convenience wrapper for the one library both apps lazy-load. Resolves true when html2canvas
// is ready to call, false when it couldn't be fetched -- callers surface that as a toast
// rather than silently doing nothing.
export const ensureHtml2Canvas = async function() {
    try {
        await loadScriptOnce('/js/vendor/html2canvas.min.js', 'html2canvas');
        return typeof html2canvas !== 'undefined';
    } catch (err) {
        return false;
    }
};

// Lazy-loads SheetJS (XLSX) on first use, so the many sessions that never upload an .xlsx
// don't pay for it. Previously lived only inside lineup/mls.js; js/mds.js had its own inline copy with
// no failure path at all, so a blocked/offline library left an .xlsx upload dead-ended in total
// silence. Shared here so both apps get the same error handling.
//
// Keeps the (callback, onError) signature rather than returning the promise, because
// js/shared/rankings/parse.js takes this function as an injected parameter and documents that shape.
export const loadSheetJS = function(callback, onError) {
    loadScriptOnce('/js/vendor/xlsx.full.min.js', 'XLSX')
        .then(
            () => callback(),
            // Two arguments rather than .then().catch() on purpose: onError means "the library
            // didn't load", so it must not also fire when the library loaded fine and the
            // callback itself threw -- that would report a load failure for a parsing bug.
            () => { if (typeof onError === 'function') onError(); }
        );
};
