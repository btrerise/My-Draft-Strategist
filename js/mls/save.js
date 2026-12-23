// Every save of your leagues, lineups and rankings (improvements F40). A save that fails returns false and says so once
// the action is done, so its own "Saved" toast doesn't cover it. The change stays on screen for this visit, and the next
// save that fits writes it.
import { KEYS } from '../shared/storage/keys.js';
import { keepStorage } from '../shared/storage/keepStorage.js';
import { isStorageFull, writeAll } from '../shared/storage/writeAll.js';
import { showToast } from '../shared/ui/toast.js';
import { RANKING_TYPE_CONFIG } from './constants.js';
import { State } from './state.js';

const PARTS = {
    leagues: () => State.leagues,
    manualStarters: () => State.manualStartersMap,
    manualBench: () => State.manualBenchMap,
    lineupRankingsStamps: () => State.lineupRankingsStamps,
    locksMap: () => State.lockedPlayersMap,
    dontStartMap: () => State.dontStartMap,
    autolockOverridesMap: () => State.autoLockOverridesMap,
};
// With the stamps, so a lineup that wasn't saved isn't taken for one built from today's rankings after a reload.
const LINEUPS = ['manualStarters', 'manualBench', 'lineupRankingsStamps'];

const MAKE_ROOM = "Delete a ranking set or a league you no longer use, then try again.";
const FULL = "Your browser's storage is full, so ";
const LOST_ON_RELOAD = "that change wasn't saved and will be gone when you reload.";
export const SYNC_LOST = "the leagues you just synced weren't saved and will be back to the last sync when you reload.";

let waiting = null;
let toldAuto = false;
// lost: what the failure means, after "Your browser's storage is full, so ". auto: a save you didn't ask for (a lineup
// redone when a tab opens), said once a visit.
function sayNotSaved(err, { lost = LOST_ON_RELOAD, auto = false } = {}) {
    console.warn('Not saved:', err);
    if (auto && toldAuto) return;
    if (auto) toldAuto = true;
    const message = isStorageFull(err) ? `${FULL}${lost} ${MAKE_ROOM}`
        : `Your browser didn't allow saving, so ${lost} Check that it lets this site keep data.`;
    // One action can fail several saves: the first one is what you did.
    if (waiting) return;
    waiting = message;
    setTimeout(() => { const text = waiting; waiting = null; showToast(text, { isError: true, force: true }); }, 0);
}

// opts.silent: the caller deals with it.
function write(entries, opts = {}) {
    const err = writeAll(entries);
    if (err && !opts.silent) sayNotSaved(err, opts);
    return !err;
}

let leaguesStored = true;
// Whether the last save of the leagues fit: a hand-off is kept until its league is stored (leagues/handoff.js).
export const leaguesAreStored = () => leaguesStored;

const entry = (n) => [KEYS.mls[n], JSON.stringify(PARTS[n]())];
const note = (names, ok) => {
    if (names.includes('leagues')) leaguesStored = ok;
    if (ok && State.leagues.length) keepStorage();
    return ok;
};
export const saveParts = (names, opts) => note(names, write(names.map(entry), opts));
export const saveLeagues = (opts) => saveParts(['leagues'], opts);
export const saveLineups = (opts) => saveParts(LINEUPS, opts);
export const saveLineupsAnd = (names, opts) => saveParts([...names, ...LINEUPS], opts);
// names: parts that go with the sets, all or none (the leagues that point at them).
export function saveRankingSets(type, opts, names = []) {
    const cfg = RANKING_TYPE_CONFIG[type];
    return note(names, write([[cfg.localStorageSetsKey, JSON.stringify(State.rankingSets[cfg.setsKey])], ...names.map(entry)], opts));
}
export const saveEntries = write;

// Small things the app remembers for itself (the open league, a "seen" flag): never worth a message, and never a reason
// to stop what you were doing.
export const saveQuietly = (key, value) => !writeAll([[key, String(value)]]);
