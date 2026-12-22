// Stop asking for headshots after a block (improvements H1a; docs/improvements/headshots.md, section 4). Both apps
// link to Sleeper's thumbnails (js/mds/headshots.js, js/mls/lineup/headshots.js). If Sleeper blocks that, every photo
// fails, and every redraw used to ask for all of them again. Once BLOCK_AFTER different players' photos have failed
// and none has loaded, the apps leave the photos out and show initials until the next visit: a reload, or coming back
// to the tab later (an installed app can stay open for days). In memory only.
const BLOCK_AFTER = 8;
const NEW_VISIT_MS = 10 * 60 * 1000;

export function createHeadshotGuard() {
    const failed = new Set(); // by URL, so one missing photo counts once however often it's redrawn
    let anyLoaded = false;
    return {
        loaded() { anyLoaded = true; },
        failed(src) { failed.add(src); },
        reset() { failed.clear(); anyLoaded = false; },
        blocked() { return !anyLoaded && failed.size >= BLOCK_AFTER; },
    };
}

const guard = createHeadshotGuard();
let blockedAt = 0;

/** False once photos look blocked: the render functions then leave the <img> out. */
export const headshotsAllowed = () => !guard.blocked();

// The two apps' delegated handlers for data-action="headshot" (js/mds/main.js, js/mls/main.js).
export const headshotLoadActions = {
    headshot() { guard.loaded(); },
};
export const headshotErrorActions = {
    // The photo removes itself, leaving the initials underneath.
    headshot() {
        this.remove();
        // Offline isn't a block: photos come back with the connection.
        if (navigator.onLine === false) return;
        guard.failed(this.src);
        if (!guard.blocked()) return;
        blockedAt = Date.now();
        document.querySelectorAll('img[data-action="headshot"]').forEach(takeOut);
    },
};

// Lazy photos already on the page would still be asked for as they scroll into view, so they come out. One that was
// already downloading still finishes: if it loads, this wasn't a block, and it goes back.
function takeOut(img) {
    const circle = img.parentNode;
    img.remove();
    img.addEventListener('load', () => {
        guard.loaded();
        circle.append(img);
    }, { once: true });
}

// A bad connection can look like a block, so photos get another try when the connection comes back, and when the
// user returns to the tab as a new visit.
function tryAgain() {
    if (guard.blocked()) guard.reset();
}
if (typeof window !== 'undefined') {
    window.addEventListener('online', tryAgain);
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && Date.now() - blockedAt >= NEW_VISIT_MS) tryAgain();
    });
}
