// Saves of your drafts (improvements F59). A save that fails returns false and says so (js/shared/storage/notSaved.js).
// The change stays on screen for this visit, and the next save that fits writes it.
import { KEYS } from '../shared/storage/keys.js';
import { createNotSaved } from '../shared/storage/notSaved.js';
import { writeAll } from '../shared/storage/writeAll.js';

const sayNotSaved = createNotSaved("Make room in Lineup Strategist: delete a ranking set or a league you no longer use.");

// opts: see notSaved.js. auto: a pick Live Sync found.
export function saveDrafts(drafts, activeDraftId, opts) {
    const err = writeAll([[KEYS.mds.drafts, JSON.stringify(drafts)], [KEYS.mds.activeDraftId, activeDraftId || '']]);
    if (err) sayNotSaved(err, opts);
    return !err;
}

// Small things the app remembers for itself (the open draft): never worth a message, and never a reason to stop.
export const saveQuietly = (key, value) => !writeAll([[key, String(value)]]);
