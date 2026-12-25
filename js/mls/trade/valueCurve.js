// Moved from js/mls/legacy.js (lineup/mls.js before 3A) in refactor chunk 3D: TRADE VALUE CURVE
// (rankToTradeValue, isDraftPickName, getMarketValue).
import { State } from '../state.js';
import { rankingIndex } from '../helpers.js';
import { pickKey } from '../leagues/picks.js';
import { rankToTradeValue } from './rankValue.js';

    export { rankToTradeValue };

    // Detects a rookie draft pick asset ("2027 1st (Early)", "2026 2nd", "2025 3rd Round",
    // etc.) by shape -- a draft year plus a round ordinal -- rather than by trusting any one
    // market source's internal "position" field, which isn't consistently documented across
    // market sources (FantasyCalc; LeagueLogs before refactor 7A) and isn't worth taking on faith. No real NFL player's name will
    // ever contain both a 4-digit year and a round ordinal, so this is a safe, source-agnostic
    // classifier. Used to keep picks out of contexts where they're not actually a fit: they're
    // never "rostered" in globalRosterMap (nobody's Sleeper roster contains a pick), so without
    // this they'd look identical to a genuinely available free-agent player -- and picks aren't
    // available via waivers at all, so that's a real mismatch, not just an edge case.
    export function isDraftPickName(name) {
        if (!name) return false;
        return /\b(19|20)\d{2}\b/.test(name) && /\b(1st|2nd|3rd|4th)\b/i.test(name);
    }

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
