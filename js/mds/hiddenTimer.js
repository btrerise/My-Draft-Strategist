// Keeps time while the page is hidden, for the on-the-clock alerts (improvements N4). After 5 minutes hidden, Chrome runs a
// page's own timers once a minute; a worker's kept to 3 seconds (tested in Chromium 153, a tab hidden for 8 minutes).
// Without workers, the page's timer still calls, only later.
let worker = null;

export function startHiddenTimer(onTick) {
    if (worker) return;
    try {
        worker = new Worker(new URL('./hiddenTimerWorker.js', import.meta.url));
        worker.onmessage = onTick;
    } catch (e) { worker = null; }
}

export function stopHiddenTimer() {
    worker?.terminate();
    worker = null;
}
