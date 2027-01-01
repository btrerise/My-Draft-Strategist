// Moved from js/mls/legacy.js (lineup/mls.js before 3A) in refactor chunk 3D: TRADE VALUE CURVE
// (rankToTradeValue, isDraftPickName, getMarketValue).
import { State } from '../state.js';
import { rankingIndex } from '../helpers.js';
import { pickKey } from '../leagues/picks.js';
import { rankToTradeValue } from './rankValue.js';
import { isDraftPickName } from '../../shared/names.js';

    export { rankToTradeValue, isDraftPickName };

    // Looks up a player's MARKET value by clean name (the optional/secondary lens -- see
    // rankToTradeValue above). Returns null if no Market Value data is loaded at all, or if this
    // specific player isn't in it (unranked/deep bench/rookie not yet valued).
    // name: the name as entered, for a draft pick (improvements S19, round 2): a pick is looked up by its year, round
    // and Early/Mid/Late if named (pickKey), since cleanName drops the digits and every "20xx 1st" would get the same
    // value. A plain "2027 1st" gets the market's plain 2027 1st, not its Early 1st (round 4).
    const _pickIndex = new WeakMap();
    function marketPickIndex(rankings) {
        let idx = _pickIndex.get(rankings);
        if (!idx) {
            idx = new Map();
            rankings.forEach(m => {
                const key = pickKey(m.name);
                if (key && !idx.has(key)) idx.set(key, m);
            });
            _pickIndex.set(rankings, idx);
        }
        return idx;
    }
    export function getMarketValue(cleanName, name = null) {
        const key = name ? pickKey(name) : null;
        if (key) {
            const m = marketPickIndex(State.marketRankings).get(key);
            return m ? { rank: m.marketVal, value: rankToTradeValue(m.marketVal) } : null;
        }
        if (!cleanName) return null;
        // Unlike the other converted sites, this one can't hoist its index to a caller -- it's
        // a single-player helper called from several different loops. rankingIndex's WeakMap
        // covers that case: the index is built on the first call for a given rankings array and
        // every later call reuses it, so a loop over N players costs one build instead of N
        // scans, without the callers needing to know this function has an index at all.
        let m = rankingIndex(State.marketRankings).get(cleanName);
        if (!m) return null;
        return { rank: m.marketVal, value: rankToTradeValue(m.marketVal) };
    }
