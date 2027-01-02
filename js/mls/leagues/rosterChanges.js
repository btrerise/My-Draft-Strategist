// What your syncs changed in the last two weeks (improvements N9). Pure: no State, no DOM, no storage, so
// tests/unit/rosterChanges.test.mjs runs it in Node. js/mls/render/rosterChanges.js stores and draws it.
//
// The store (KEYS.mls.syncLogs), newest sync first: [{ at, leagues: [{ leagueId, leagueName, added, dropped, newlyOut }] }].
// Before N9 it held only the last Sync All's leagues, with no time; those entries are dropped.
import { syncTimeText } from './lastSynced.js';

export const KEEP_MS = 14 * 24 * 60 * 60 * 1000;
export const MAX_SYNCS = 30;

export const hasChanges = (c) => !!c && ['added', 'dropped', 'newlyOut'].some(k => Array.isArray(c[k]) && c[k].length > 0);

/** The syncs still worth showing: under two weeks old, 30 at most, each with something in it. */
export function recentSyncs(store, nowMs) {
    return (Array.isArray(store) ? store : [])
        .filter(s => s && nowMs - s.at < KEEP_MS && Array.isArray(s.leagues))
        .map(s => ({ at: s.at, leagues: s.leagues.filter(hasChanges) }))
        .filter(s => s.leagues.length > 0)
        .slice(0, MAX_SYNCS);
}

/** The store with a sync added. One that changed nothing adds nothing. */
export const addSync = (store, leagues, nowMs) => recentSyncs([{ at: nowMs, leagues }, ...(Array.isArray(store) ? store : [])], nowMs);

/** A sync's heading in the list: "Today, 9:42 AM", "Yesterday, 8:15 PM", "Nov 9". */
export function syncHeading(atMs, nowMs) {
    const text = syncTimeText(atMs, nowMs);
    const today = new Date(atMs).toDateString() === new Date(nowMs).toDateString();
    return today ? `Today, ${text}` : text.replace(/^yesterday /, 'Yesterday, ');
}

/** The same for the Dashboard's line, which has to fit a phone: "9:42 AM" today, else only the day ("yesterday", "Sun", "Nov 9"). */
export const lineWhen = (atMs, nowMs) => syncTimeText(atMs, nowMs).replace(/^(yesterday|\p{L}+\.?) \d{1,2}[:.].*$/u, '$1');

/**
 * A sync for the list (Benton's picks, N9): a player newly out once, with every league you have him in, then the leagues
 * with adds and drops. { out: [{ text: "Puka Nacua is out", leagues }], moves: [league] }
 */
export function groupSync(leagues) {
    const out = new Map();
    leagues.forEach(l => (l.newlyOut || []).forEach(n => {
        const [, name, status] = /^(.*?)(?: \((.*)\))?$/.exec(n);
        const text = `${name} is out${status && status.toUpperCase() !== 'OUT' ? ` (${status})` : ''}`;
        out.set(text, [...(out.get(text) || []), l]);
    }));
    return { out: [...out].map(([text, ls]) => ({ text, leagues: ls })), moves: leagues.filter(l => hasChanges({ ...l, newlyOut: [] })) };
}
