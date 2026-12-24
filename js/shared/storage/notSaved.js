// The message for a save that failed, in both apps (improvements F40, F59): what was lost, and how to make room.
import { showToast } from '../ui/toast.js';
import { isStorageFull } from './writeAll.js';

const FULL = "Your browser's storage is full, so ";
export const LOST_ON_RELOAD = "that change wasn't saved and will be gone when you reload.";

// makeRoom: the app's own way to free some space. Returns (err, opts) => void, with opts:
// lost: what the failure means, after "Your browser's storage is full, so ". auto: a save you didn't ask for (a lineup
// redone when a tab opens, a pick Live Sync found), said once a visit.
export function createNotSaved(makeRoom) {
    let waiting = null;
    let toldAuto = false;
    return function sayNotSaved(err, { lost = LOST_ON_RELOAD, auto = false } = {}) {
        console.warn('Not saved:', err);
        if (auto && toldAuto) return;
        if (auto) toldAuto = true;
        const message = isStorageFull(err) ? `${FULL}${lost} ${makeRoom}`
            : `Your browser didn't allow saving, so ${lost} Check that it lets this site keep data.`;
        // One action can fail several saves: the first one is what you did. It's shown once the action is done, so the
        // action's own toast doesn't cover it.
        if (waiting) return;
        waiting = message;
        setTimeout(() => { const text = waiting; waiting = null; showToast(text, { isError: true, force: true }); }, 0);
    };
}
