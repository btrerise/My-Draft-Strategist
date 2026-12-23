// Asks the browser to keep what this site saved (improvements F55). Without it Safari can delete a site's data after
// seven days of use with no tap on the site, and any browser may when the device runs low on space. The three pages
// share one storage, so either app's yes covers all of it.
// Quiet by design: the browser says yes or no by itself (it weighs how often you visit), so a no is asked again on the
// next visit. Firefox is left out: it puts up a permission window, and it has no seven-day rule.
let answer = null;

// Call it only once something of the user's is saved, never on an empty first visit. Resolves to whether the browser
// keeps the data.
export function keepStorage(nav = globalThis.navigator) {
    answer ??= ask(nav);
    return answer;
}

async function ask(nav) {
    try {
        if (!nav?.storage?.persist) return false;
        if (await nav.storage.persisted()) return true;
        return /Firefox\//.test(nav.userAgent) ? false : await nav.storage.persist();
    } catch (e) { return false; } // storage blocked
}
