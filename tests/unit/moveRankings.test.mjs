// Giving a draft another list and keeping its picks (improvements S69, S74, F69): which row in the new list is the same player.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isUnranked, movePicks, rankedOnly } from '../../js/mds/moveRankings.js';

const p = (id, name, posGroup, sleeperId, team = 'SF') => ({ id, rank: id, name, posGroup, sleeperId, team });
/** Where the one pick went, and the new list. */
function move(before, list) {
    const { draft, players } = movePicks({ draftedPlayers: [before.id], myTeam: [], queue: [] }, [before], list);
    return { to: draft.draftedPlayers[0], size: players.length, player: players.find(x => x.id === draft.draftedPlayers[0]) };
}

test('listed twice: the first row, as Live Sync takes', () => {
    const list = [p(1, 'Kenneth Walker III', 'RB', '8151'), p(2, 'Josh Allen', 'QB', '4984'), p(3, 'Ken Walker', 'RB', '8151')];
    assert.equal(move(p(9, 'Kenneth Walker', 'RB', '8151'), list).to, 1);
});

test('a defense goes by its team when the names differ', () => {
    const list = [p(1, '49ers D/ST', 'DEF', 'custom_0'), p(2, 'Jets', 'DEF', 'custom_1', 'NYJ')];
    assert.equal(move(p(9, 'San Francisco 49ers', 'DEF', 'SF'), list).to, 1);
    assert.equal(move(p(9, 'Bears', 'DEF', 'CHI', 'CHI'), list).size, 3, 'another team is added');
    assert.equal(move(p(9, 'Bears', 'DEF', 'custom_4', 'FA'), [p(1, 'Jets', 'DEF', 'custom_1', 'FA')]).size, 2, 'no team says nothing');
});

test('a list with no positions goes by the name, unless two share it', () => {
    const allen = p(9, 'Josh Allen', 'QB', '4984', 'BUF');
    assert.equal(move(allen, [p(1, 'Josh Allen', 'FLEX', 'custom_0')]).to, 1);
    assert.equal(move(allen, [p(1, 'Josh Allen', 'FLEX', 'custom_0'), p(2, 'Josh Allen', 'FLEX', 'custom_1')]).size, 3);
    assert.equal(move(allen, [p(1, 'Josh Allen', 'LB', 'custom_0')]).size, 2, 'another position is another player');
});

test('one the list lacks goes on the end, unranked', () => {
    const { to, player } = move(p(9, 'Puka Nacua', 'WR', '9493'), [p(1, 'Josh Allen', 'QB', '4984')]);
    assert.deepEqual([to, isUnranked(player)], [2, true]);
    assert.deepEqual(rankedOnly([player, p(999, 'Last', 'K', 'x')]).map(x => x.name), ['Last']);
});
