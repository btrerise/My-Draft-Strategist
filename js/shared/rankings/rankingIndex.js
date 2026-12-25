// Moved from js/mls/helpers.js in improvements S76, for js/shared/power.js.

// --- RANKINGS LOOKUP INDEX ---
// cleanName -> ranking row, for the three big rankings arrays (ROS, Weekly, Market). Nearly
// every consumer of these arrays looks players up by cleanName, and nearly all of them were
// doing it with `arr.find(r => r.cleanName === x)` from inside a loop -- O(n x m) work. The
// worst case was runMarketDisconnectAnalysis, which scanned all of rosRankings once per
// market entry: ~250,000 comparisons for two ~500-row lists.
//
// Cached in a WeakMap keyed on the ARRAY ITSELF rather than on a State field name, which is
// what makes this safe to hold onto: every assignment to State.rosRankings /
// weeklyRankings / marketRankings in this file creates a brand-new array (either a
// [...spread] or a []), and nothing anywhere mutates one of these arrays in place. So a
// rankings swap -- switching leagues, loading a named set, uploading a file -- produces a
// different array identity that simply misses the cache and rebuilds. There is no
// invalidation to remember to call, and no way for a stale index to be handed back.
//
// First entry wins, matching the .find() calls this replaces.
const _rankingIndexCache = new WeakMap();
const EMPTY_RANKING_INDEX = new Map(); // shared; callers only ever read from an index
export function rankingIndex(arr) {
    if (!Array.isArray(arr) || arr.length === 0) return EMPTY_RANKING_INDEX;
    let idx = _rankingIndexCache.get(arr);
    if (!idx) {
        idx = new Map();
        arr.forEach(r => {
            if (r && r.cleanName && !idx.has(r.cleanName)) idx.set(r.cleanName, r);
        });
        _rankingIndexCache.set(arr, idx);
    }
    return idx;
}
