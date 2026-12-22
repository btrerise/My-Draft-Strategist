// Stop asking for headshots after a block (improvements H1a; docs/improvements/headshots.md, section 4). Both apps
// link to Sleeper's thumbnails (js/mds/headshots.js, js/mls/lineup/headshots.js). If Sleeper blocks that, every photo
// fails, and every redraw used to ask for all of them again. Once BLOCK_AFTER different players' photos have failed
// and none has loaded, the apps leave the photos out and show initials until the next visit. In memory only, so a
// reload tries again.
const BLOCK_AFTER = 8;

export function createHeadshotGuard() {
    const failed = new Set(); // by URL, so one missing photo counts once however often it's redrawn
    let anyLoaded = false;
    return {
        loaded() { anyLoaded = true; },
        failed(src) { failed.add(src); },
        blocked() { return !anyLoaded && failed.size >= BLOCK_AFTER; },
    };
}

const guard = createHeadshotGuard();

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
        // Lazy photos already on the page would still be asked for as they scroll into view.
        if (guard.blocked()) document.querySelectorAll('img[data-action="headshot"]').forEach((img) => img.remove());
    },
};
