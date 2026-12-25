// The release in the version line at the foot of both apps' Setup tab (improvements F61): "My Draft Strategist v3.0.0".
//
// It's sw.js's CACHE_NAME, which every deploy raises, so nothing here is edited by hand. It names the release this page
// is RUNNING, not the newest one. sw.js is read as the page's scripts are: a plain request, which the service worker
// answers from its cache (sw.js is in PRECACHE_ASSETS for this) and checks once a day, as it does them. So it's as old or as new
// as they are: the first load after a deploy is still the old release, and says so. The cache's own name wouldn't do,
// since the old service worker can store newer files under it before the new one has installed.
// If it can't be read, the line is just the app's name.

/** 'v3.0.0' from 'draft-strategist-v3.0.0', or null for any other cache's name. */
export const releaseOf = (cacheName) => cacheName?.match(/^draft-strategist-(v\d+\.\d+\.\d+)$/)?.[1] ?? null;

/** The release in sw.js's text, or null. */
export const releaseInSource = (source) => releaseOf(source.match(/^\s*const\s+CACHE_NAME\s*=\s*['"]([^'"]+)['"]/m)?.[1]);

async function runningRelease() {
    const res = await fetch('/sw.js');
    return res.ok ? releaseInSource(await res.text()) : null;
}

// As the module loads, with the other scripts: a release that installs later would replace the cache they came from.
if (typeof document !== 'undefined') {
    const label = document.querySelector('[data-release]');
    if (label) {
        runningRelease()
            .then((release) => { if (release) label.textContent = ` ${release}`; })
            .catch(() => {}); // offline or storage blocked: the name alone
    }
}
