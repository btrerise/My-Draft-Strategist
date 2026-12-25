// The Board's pick order and who has each traded pick (improvements F65): js/shared/draftOrder.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isLinearDraft, pickNumberAt, tradedPickSlots } from '../../js/shared/draftOrder.js';

const round = (r, opts) => [1, 2, 3].map(slot => pickNumberAt(r, slot, { teams: 3, ...opts }));

test('pick numbers: linear, snake, and third-round reversal', () => {
    assert.deepEqual([1, 2, 3, 4].map(r => round(r, { linear: true, is3RR: true })), [[1, 2, 3], [4, 5, 6], [7, 8, 9], [10, 11, 12]]);
    assert.deepEqual([1, 2, 3, 4].map(r => round(r)), [[1, 2, 3], [6, 5, 4], [7, 8, 9], [12, 11, 10]]);
    assert.deepEqual([1, 2, 3, 4].map(r => round(r, { is3RR: true })), [[1, 2, 3], [6, 5, 4], [9, 8, 7], [10, 11, 12]]);
});

test('a draft saved without its type goes by its second round', () => {
    const saved = (...picks) => ({ settings: { teams: 3 }, rawDraftPicks: picks.map(([pick_no, draft_slot]) => ({ pick_no, draft_slot, round: Math.ceil(pick_no / 3) })) });
    assert.equal(isLinearDraft(saved([4, 1])), true);
    assert.equal(isLinearDraft(saved([4, 3])), false);
    assert.equal(isLinearDraft(saved([5, 2])), false, 'the middle team says nothing');
    assert.equal(isLinearDraft(saved([1, 1])), false);
    assert.equal(isLinearDraft({ settings: { teams: 3, type: 'snake' }, rawDraftPicks: saved([4, 1]).rawDraftPicks }), false);
    assert.equal(isLinearDraft({}), false);
});

test('traded picks: made ones by who made them, the rest by Sleeper\'s list', () => {
    const draft = { type: 'linear', season: '2027', settings: { teams: 3, rounds: 2 }, draft_order: { a: 1 }, slot_to_roster_id: { 1: 9, 2: 5, 3: 1 } };
    const trades = [
        { round: 1, roster_id: 9, owner_id: 5, season: '2027' },
        { round: 2, roster_id: 1, owner_id: 9, season: '2027' },
        { round: 2, roster_id: 5, owner_id: 9, season: '2028' }, // another year's
        { round: 2, roster_id: 9, owner_id: 9, season: '2027' }, // traded away and back
    ];
    assert.deepEqual(tradedPickSlots(draft, [], trades), { 1: 2, 6: 1 });
    assert.deepEqual(tradedPickSlots(draft, [{ pick_no: 1, roster_id: 1 }, { pick_no: 2, roster_id: null }], trades), { 1: 3, 6: 1 });
    assert.deepEqual(tradedPickSlots(draft, [{ pick_no: 6, roster_id: 1 }], null, { 1: 2, 6: 1 }), { 1: 2 }, 'no answer: as it was');
    assert.deepEqual(tradedPickSlots({ ...draft, type: 'snake' }, [], trades), { 1: 2, 4: 1 });
    assert.deepEqual(tradedPickSlots({ ...draft, type: 'auction' }, [], trades), {});
    assert.deepEqual(tradedPickSlots({ ...draft, draft_order: null }, [], trades), {}, 'no order yet');
    assert.deepEqual(tradedPickSlots({ settings: {} }, [], null), {}, 'a mock draft');
});
