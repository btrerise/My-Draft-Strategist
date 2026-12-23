// Several localStorage writes that belong together (improvements F40): all of them, or none. A full browser refuses a
// write and keeps the key's old value, so a pair saved one by one could end up half new and half old.
// entries: [[key, string]]. Returns null when saved, else the error.
export function writeAll(entries, storage = localStorage) {
    const written = [];
    try {
        for (const [k, v] of entries) {
            const old = storage.getItem(k);
            storage.setItem(k, v);
            written.push([k, old]);
        }
        return null;
    } catch (err) {
        // Out first, then back in: the old values fit together before. The one that failed still has its own.
        written.forEach(([k]) => { try { storage.removeItem(k); } catch (e) { /* storage blocked */ } });
        written.forEach(([k, v]) => {
            if (v === null) return;
            try { storage.setItem(k, v); } catch (e) { console.error(`Could not put ${k} back:`, e); }
        });
        return err;
    }
}

export const isStorageFull = (err) => !!err && (err.name === 'QuotaExceededError' || err.name === 'NS_ERROR_DOM_QUOTA_REACHED');
