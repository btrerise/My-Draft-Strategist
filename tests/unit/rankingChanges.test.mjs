// "What changed" after replacing rankings in Draft Strategist (improvements S4).
import test from 'node:test';
import assert from 'node:assert/strict';
import { rankingChanges as compare, splitDrafted } from '../../js/mds/rankingChanges.js';
import { movePicks } from '../../js/mds/moveRankings.js';

const rankingChanges = (before, after) => compare(before, after).changes;
const list = (...rows) => rows.map(([name, posGroup, extra], i) => ({ id: i + 1, rank: i + 1, name, posGroup, sleeperId: `custom_${i}`, ...extra }));
const names = (changes) => changes.map(c => c.player.name);
const wrs = (order) => list(...[...order].map(l => [`Receiver ${l}`, 'WR']));

test('moves are counted by the order at the position, not by the rank text in the file', () => {
    const before = wrs('ABCDE').map((p, i) => ({ ...p, posDisplay: `WR${40 + i}` }));
    const same = rankingChanges(before, wrs('ABCDE'));
    assert.deepEqual(Object.values(same).flat(), []);
    const { rose, fell } = rankingChanges(before, wrs('EABCD'));
    assert.deepEqual(rose.map(c => [c.player.name, c.delta, c.old.posRank, c.new.posRank]), [['Receiver E', 4, 5, 1]]);
    assert.deepEqual(fell, []);
});

test('the same player under another spelling is matched, by Sleeper ID or a defense by its team', () => {
    const before = list(['Hollywood Brown', 'WR', { sleeperId: '5' }], ['Ravens', 'DEF', { team: 'BAL' }]);
    const after = list(['Marquise Brown', 'WR', { sleeperId: '5' }], ['Baltimore Ravens', 'DEF', { team: 'BAL' }]);
    assert.deepEqual(Object.values(rankingChanges(before, after)).flat(), []);
});

test('lists without positions compare overall ranks', () => {
    const flex = (order) => wrs(order).map(p => ({ ...p, posGroup: 'FLEX' }));
    const [move] = rankingChanges(flex('ABCDE'), flex('EABCD')).rose;
    assert.deepEqual([move.basis, move.old.rank, move.new.rank], ['overall', 5, 1]);
});

test('a player on the old list only because he was picked is new, not a move from 999', () => {
    const before = [...wrs('AB'), { id: 3, rank: 999, name: 'Receiver Z', posGroup: 'WR', sleeperId: 'custom_9' }];
    const { rose, added } = rankingChanges(before, wrs('ZAB'));
    assert.deepEqual([names(rose), names(added)], [[], ['Receiver Z']]);
});

test('drafted players are split off, one who left the list included', () => {
    const before = wrs('ABCDEF'), after = wrs('EFBCDGH');
    // A (left the list) and F are drafted.
    const { draft, players } = movePicks({ draftedPlayers: [1, 6], myTeam: [], queue: [] }, before, after);
    const { available, drafted } = splitDrafted(rankingChanges(before, after), draft.draftedPlayers, players);
    assert.deepEqual(names(drafted).sort(), ['Receiver A', 'Receiver F']);
    assert.deepEqual([names(available.rose), names(available.added), names(available.dropped)], [['Receiver E'], ['Receiver G', 'Receiver H'], []]);
});

test('two players with one name are two players, and one listed twice is one', () => {
    const mike = (sleeperId) => ['Mike Williams', 'WR', { sleeperId }];
    const rest = [...'ABCDEF'].map(l => [`Receiver ${l}`, 'WR']);
    const { fell, dropped } = rankingChanges(list(mike('1'), ...rest, mike('2')), list(...rest, mike('2')));
    assert.deepEqual([names(fell), dropped.map(c => c.player.sleeperId)], [[], ['1']]);
    assert.deepEqual(Object.values(rankingChanges(list(mike('1'), ...rest), list(mike('1'), ...rest, mike('1')))).flat(), []);
});

test('changes too far down to list are counted', () => {
    const many = (n) => list(...Array.from({ length: n }, (_, i) => [`Receiver ${'abcdefgh'[Math.floor(i / 10)]}${'qrstuvwxyz'[i % 10]}`, 'WR']));
    const { changes, ignored } = compare(many(60), many(80));
    assert.deepEqual([Object.values(changes).flat(), ignored], [[], 20]);
});
