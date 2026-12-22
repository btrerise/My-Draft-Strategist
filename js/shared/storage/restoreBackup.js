// What both apps' Restore share (improvements F39): which of a backup file's keys may be written, and a write that
// either finishes or leaves the browser as it was. The dialogs and messages stay in js/mds/backup.js and js/mls/backup.js.
import { renameLegacyKeys, keepKeyNamesMarker } from './keyMigration.js';

// The backup's values under today's key names, only the keys `isOwned` accepts (a mixed or hand-edited file must not
// reach the other app's data). null when there's nothing of this app's in it: restoring that would only delete.
export function ownBackupData(data, isOwned) {
    if (!data || typeof data !== 'object') return null;
    const own = Object.entries(renameLegacyKeys(data)).filter(([k]) => isOwned(k));
    return own.length > 0 ? Object.fromEntries(own) : null;
}

// Replaces every key `isOwnedOrLegacy` accepts with `data`. If a write fails (storage full), puts the old values back.
// Returns 'restored', 'kept' (failed, the old data is back) or 'lost' (failed, and some of it couldn't be put back).
// `page` ('mds' | 'mls') is whose storage-key rename marker stays as this browser has it (6C, keyMigration.js).
export function replaceOwnedKeys(page, data, isOwnedOrLegacy, storage = localStorage) {
    const ownedKeys = () => {
        const keys = [];
        for (let i = 0; i < storage.length; i++) keys.push(storage.key(i));
        return keys.filter(isOwnedOrLegacy);
    };
    const clear = () => ownedKeys().forEach(k => storage.removeItem(k));

    let before;
    try {
        before = ownedKeys().map(k => [k, storage.getItem(k)]);
    } catch (e) {
        console.error('Restore failed before changing anything:', e);
        return 'kept';
    }
    try {
        keepKeyNamesMarker(page, () => {
            clear();
            Object.keys(data).forEach(k => storage.setItem(k, data[k]));
        }, storage);
        return 'restored';
    } catch (e) {
        console.error('Restore failed, putting the old data back:', e);
    }
    // Everything new goes first, so the old values have the room they had. One that fails doesn't stop the rest.
    let outcome = 'kept';
    const attempt = (fn) => {
        try { fn(); } catch (e) { console.error('Could not put saved data back:', e); outcome = 'lost'; }
    };
    attempt(clear);
    before.forEach(([k, v]) => attempt(() => storage.setItem(k, v)));
    return outcome;
}
