// Every save of your drafts, rankings and settings (improvements F59). A save that fails returns false and says so (js/shared/storage/notSaved.js).
// The change stays on screen for this visit, and the next save that fits writes it.
import { KEYS } from '../shared/storage/keys.js';
import { createNotSaved } from '../shared/storage/notSaved.js';
import { writeAll } from '../shared/storage/writeAll.js';

// The button on the message, or null while there's no draft of yours to delete. savedDrafts.js sets it: it imports the
// state, which imports this file.
let savedDraftsAction = () => null;
export const setSavedDraftsAction = (fn) => { savedDraftsAction = fn; };
const sayNotSaved = createNotSaved(() => {
    const action = savedDraftsAction();
    return action ? { text: 'Delete an old draft to make room, then try again.', action }
        : { text: 'Make room in Lineup Strategist: delete a ranking set or a league you no longer use.' };
});

// entries: [[key, string]], all saved or none. opts: see notSaved.js; silent: the caller deals with it.
export function saveEntries(entries, opts = {}) {
    const err = writeAll(entries);
    if (err && !opts.silent) sayNotSaved(err, opts);
    return !err;
}
export const saveDrafts = (drafts, activeDraftId, opts) =>
    saveEntries([[KEYS.mds.drafts, JSON.stringify(drafts)], [KEYS.mds.activeDraftId, activeDraftId || '']], opts);
// A setting you changed.
export const saveSetting = (key, value, opts) => saveEntries([[key, String(value)]], opts);

// Small things the app remembers for itself (the open draft): never worth a message, and never a reason to stop.
export const saveQuietly = (key, value) => !writeAll([[key, String(value)]]);
