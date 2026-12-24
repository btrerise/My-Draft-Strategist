// The release in the version line at the foot of both apps' Setup tab (improvements F61): "My Draft Strategist v2.10.128".
//
// It's sw.js's CACHE_NAME, which every deploy raises, so nothing here is edited by hand. It names the release this page
// is RUNNING, not the newest one: the service worker answers scripts and styles from its cache first, so the first load
// after a deploy is still the old release, and says so.
//   - A page the service worker controls runs the files in its cache, and the cache's name is the release. While a new
//     release installs there are two; the service worker's caches.match() looks in the oldest first, and so does this
//     (caches.keys() is in the order they were made).
//   - Otherwise (a first visit, a hard refresh, a cleared cache) the files came from the site: the release is in its sw.js.
// If neither can be read, the line is just the app's name.

/** 'v2.10.128' from 'draft-strategist-v2.10.128', or null for any other cache's name. */
export const releaseOf = (cacheName) => cacheName?.match(/^draft-strategist-(v\d+\.\d+\.\d+)$/)?.[1] ?? null;

/** The release in sw.js's text, or null. */
export const releaseInSource = (source) => releaseOf(source.match(/^\s*const\s+CACHE_NAME\s*=\s*['"]([^'"]+)['"]/m)?.[1]);

async function runningRelease() {
    if (navigator.serviceWorker?.controller && window.caches) {
        const cached = (await caches.keys()).map(releaseOf).find(Boolean);
        if (cached) return cached;
    }
    const res = await fetch('/sw.js', { cache: 'no-cache' });
    return res.ok ? releaseInSource(await res.text()) : null;
}

// As the module loads: a release that installs later would replace the cache this page's files came from.
if (typeof document !== 'undefined') {
    const label = document.querySelector('[data-release]');
    if (label) {
        runningRelease()
            .then((release) => { if (release) label.textContent = ` ${release}`; })
            .catch(() => {}); // offline or storage blocked: the name alone
    }
}
