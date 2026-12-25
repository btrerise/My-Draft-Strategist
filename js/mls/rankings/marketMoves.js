// What the dynasty market did since your dynasty rankings (improvements S25). When a dynasty set is saved, the market's
// ranks of that day are kept beside it; a player whose market has moved far since gets a "Mkt" chip. It never changes
// your rankings.
//
// The store (KEYS.mls.marketSnapshots): { [setId]: { stamp, formats: { [market format]: { at, ranks: { cleanName: rank } } } } }.
// stamp is the set's updatedAt, so replacing a set makes its old snapshots stale by itself. One per format, since a set can
// serve leagues whose markets differ (PPR, TE premium, size), each with its own date: a format first seen later starts then.
// Pure: no DOM, no State (tests/unit/marketMoves.test.mjs). scout/marketSince.js does the fetching and storing.
import { pickKey } from '../../shared/pickKey.js';
import { rankToTradeValue } from '../trade/rankValue.js';

// How far counts (owner's choice): both, by the trade value the app shows, so cheap players don't flag on noise.
export const MOVE_MIN_SHARE = 0.25;
export const MOVE_MIN_POINTS = 500;

// Market rows as { cleanName: rank }. No picks: cleanName drops their digits, so every year's 1st would be one.
export function snapshotRanks(rows) {
    const ranks = {};
    (rows || []).forEach(r => {
        const rank = Number(r.marketVal);
        if (!r.cleanName || !(rank > 0) || pickKey(r.name)) return;
        if (!(ranks[r.cleanName] <= rank)) ranks[r.cleanName] = rank;
    });
    return ranks;
}

export function snapshotFor(store, set, formatKey) {
    const entry = set && store ? store[set.id] : null;
    return (entry && entry.stamp === set.updatedAt && entry.formats && entry.formats[formatKey]) || null;
}

// The store with a set's snapshot added, and those of deleted or replaced sets gone.
export function putSnapshot(store, sets, set, formatKey, ranks, at) {
    const next = {};
    sets.forEach(s => {
        const entry = store && store[s.id];
        if (entry && entry.stamp === s.updatedAt) next[s.id] = entry;
    });
    const mine = next[set.id];
    next[set.id] = { stamp: set.updatedAt, formats: { ...(mine ? mine.formats : {}), [formatKey]: { at, ranks } } };
    return next;
}

/**
 * One player's move: { up, from, to, spots } past the threshold, else null. from / to are null when the market didn't list him
 * at that time; he then counts as just below its last player, and spots is null.
 */
export function marketMove(then, now, cleanName) {
    const from = then[cleanName] || null, to = now[cleanName] || null;
    if (!from && !to) return null;
    const end = (ranks) => Math.max(0, ...Object.values(ranks)) + 1;
    const a = rankToTradeValue(from || end(then)), b = rankToTradeValue(to || end(now));
    // A list shorter than the other can put "just below the last" above where he was.
    if ((!from && b < a) || (!to && b > a)) return null;
    if (Math.abs(b - a) < MOVE_MIN_POINTS || Math.abs(b - a) < a * MOVE_MIN_SHARE) return null;
    return { up: b > a, from, to, spots: from && to ? Math.abs(from - to) : null };
}

const ordinal = (n) => {
    const tens = n % 100;
    return n + (tens >= 11 && tens <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
};
export const moveDay = (ms, now = Date.now()) => {
    const d = new Date(ms);
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', ...(d.getFullYear() === new Date(now).getFullYear() ? {} : { year: 'numeric' }) });
};

// The chip's explanation. at: the snapshot's time; rankedAt: the set's. A set saved before its market was (before this
// shipped, or offline) says which day it counts from.
export function moveText(move, at, rankedAt, now = Date.now()) {
    const rankedDay = moveDay(rankedAt, now), atDay = moveDay(at, now);
    const since = rankedDay === atDay ? `your dynasty rankings (${rankedDay})`
        : `${atDay}, the first market saved for your dynasty rankings (${rankedDay})`;
    const where = !move.from ? `not on its list then, ${ordinal(move.to)} overall now`
        : !move.to ? `${ordinal(move.from)} overall then, off its list now`
        : `${ordinal(move.from)} to ${ordinal(move.to)} overall`;
    return `Market ${move.up ? 'up' : 'down'}${move.spots ? ` ${move.spots} spots` : ''} since ${since}: ${where}, by FantasyCalc.`;
}
