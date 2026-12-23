// Asks the browser to keep what this site saved (improvements F55). Without it Safari can delete a site's data after
// seven days of use with no tap on the site, and any browser may when the device runs low on space. The three pages
// share one storage, so either app's yes covers all of it.
// Quiet by design: the browser says yes or no by itself (it weighs how often you visit), so a no is asked again on the
// next visit. Firefox is left out: it puts up a permission window, and it has no seven-day rule.
let asked = false;

// Call it only once something of the user's is saved, never on an empty first visit.
export async function keepStorage(nav = globalThis.navigator) {
    if (asked || !nav?.storage?.persist || /Firefox\//.test(nav.userAgent)) return;
    asked = true;
    try {
        if (!await nav.storage.persisted()) await nav.storage.persist();
    } catch (e) { /* storage blocked: nothing to keep */ }
}
