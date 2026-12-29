// What changed between two of your rankings lists, for the Dashboard's "What changed" card (improvements S4). Pure, for
// tests/unit/rankingChanges.test.mjs; whatChanged.js draws it.
import { compareRankings, RELEVANT_RANKS } from '../shared/rankings/compare.js';
import { finder, rankedOnly } from './moveRankings.js';

// Position ranks are counted by the list's order. The ones the app shows ("WR12") can come from the file, or be left over
// from before a blend, and two lists counted differently would show moves nobody made. A row with no position is filed
// under FLEX: he has only his overall rank.
function withPosRanks(players) {
    const counts = {};
    return players.map(p => {
        const pos = p.posGroup === 'FLEX' ? null : p.posGroup;
        if (pos) counts[pos] = (counts[pos] || 0) + 1;
        return { pos, rank: p.rank, posRank: pos ? counts[pos] : null };
    });
}

// A key that's still itself after normalizeName, which drops digits.
const letters = (prefix, n) => prefix + String(n).replace(/\d/g, d => 'abcdefghij'[d]);

/**
 * before, after: the pool before and the uploaded list. Returns { changes, ignored }; changes is { rose, fell, added,
 * dropped, posChanged }, each a list of compareRankings' changes with `player`: his row in the new list, or the old one when he's dropped. (Their own `name` is a
 * key.) ignored: how many changes were too far down to list.
 */
export function rankingChanges(before, after) {
    const old = rankedOnly(before);
    // compareRankings pairs by name. Lists spell some names differently ("Ravens", "Baltimore Ravens") and two players can share
    // one, so each goes by a key of his own here: his (first) row in the new list, or his old row when he's not on it.
    const inNew = finder(after);
    const keyed = (list, other) => withPosRanks(list).map((row, i) => {
        const there = inNew.find(list[i]);
        return { ...row, name: there ? letters('new', there.id) : letters(other, i) };
    });
    const result = compareRankings(keyed(old, 'old'), keyed(after, 'row'), { limits: RELEVANT_RANKS });
    const withPlayer = (list, from) => list.map(c => ({ ...c, player: from[c.order] }));
    const changes = {
        rose: withPlayer(result.risers, after),
        fell: withPlayer(result.fallers, after),
        added: withPlayer(result.added, after),
        dropped: withPlayer(result.dropped, old),
        posChanged: withPlayer(result.posChanged, after),
    };
    return { changes, ignored: result.ignored };
}

/** The same groups, split into who's still available and who's drafted. draftedIds: the draft's picks; pool: its players now. */
export function splitDrafted(changes, draftedIds, pool) {
    const ids = new Set(draftedIds);
    // A dropped player's old place in the list is someone else's now, so he's looked up.
    const taken = finder(pool.filter(p => ids.has(p.id)));
    const isDrafted = (c) => (c.type === 'dropped' ? !!taken.find(c.player) : ids.has(c.player.id));
    const available = {}, drafted = [];
    for (const [group, list] of Object.entries(changes)) {
        available[group] = list.filter(c => !isDrafted(c));
        drafted.push(...list.filter(isDrafted));
    }
    return { available, drafted };
}
