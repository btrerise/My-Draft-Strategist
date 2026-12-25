// Who'll still be there at your next pick (improvements S75): js/mds/stillThere.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chancesByPlayer, chancesToLast, myNextPicks } from '../../js/mds/stillThere.js';

const percents = (picks, count) => chancesToLast(picks, count).map(c => Math.round(c * 100));

test('chances: everyone lasts no picks, and fewer last more of them', () => {
    assert.deepEqual(percents(0, 3), [100, 100, 100]);
    // The replay's own numbers (project research D1).
    assert.deepEqual(percents(4, 6), [25, 41, 56, 68, 76, 80]);
    const few = chancesToLast(4, 28), many = chancesToLast(12, 28);
    few.forEach((c, i) => assert.ok(c > many[i] && c <= 1 && many[i] > 0, `player ${i + 1}`));
    few.slice(1).forEach((c, i) => assert.ok(c >= few[i], `player ${i + 2} is likelier than the one above`));
});

test('chances: one player goes per pick', () => {
    const gone = chancesToLast(10, 200).reduce((n, c) => n + 1 - c, 0);
    assert.ok(Math.abs(gone - 10) < 1e-9, String(gone));
});

test("each player's chance goes by his place among those left; a full dynasty list counts its rookies only", () => {
    const list = (n, rookie) => Array.from({ length: n }, (_, i) => ({ id: i + 1, isRookie: rookie(i) }));
    const rookies = chancesByPlayer(list(40, () => true), 4);
    assert.equal(rookies.size, 40);
    assert.equal(rookies.get(2), chancesToLast(4, 2)[1]);
    assert.equal(rookies.get(40), 1, 'too far down to be taken');
    const mixed = chancesByPlayer(list(40, i => i % 4 === 3), 4);
    assert.deepEqual([...mixed.keys()].slice(0, 2), [4, 8]);
    assert.equal(mixed.get(4), chancesToLast(4, 1)[0]);
    assert.equal(chancesByPlayer(list(3, () => false), 1).size, 3, 'no rookies known');
    assert.equal(chancesByPlayer([], 4).size, 0);
});

// Four teams, three rounds, linear; you're slot 2 and have slot 4's 2nd.
const draft = (made, over = {}) => ({
    settings: { teams: 4, rounds: 3, type: 'linear', is3RR: false }, mySlot: 2, tradedPicks: { 8: 2 },
    rawDraftPicks: Array.from({ length: made }, (_, i) => ({ pick_no: i + 1 })), ...over,
});

test('your picks to come, traded ones with where they came from', () => {
    const next = myNextPicks(draft(3));
    assert.equal(next.onClock, false);
    assert.deepEqual(next.picks, [{ pick: '2.02', in: 2, from: null }, { pick: '2.04', in: 4, from: 4 }, { pick: '3.02', in: 6, from: null }]);
    assert.equal(next.target.pick, '2.02');
    assert.equal(next.between, 2);
});

test('on the clock, the chances are for the pick after this one', () => {
    const next = myNextPicks(draft(5));
    assert.equal(next.onClock, true);
    assert.equal(next.target.pick, '2.04');
    assert.equal(next.between, 1);
    const last = myNextPicks(draft(9));
    assert.equal(last.onClock, true);
    assert.equal(last.target, null, 'no pick after your last one');
});

test('snake order, and picks you traded away', () => {
    const snake = myNextPicks(draft(2, { settings: { teams: 4, rounds: 2, type: 'snake' }, tradedPicks: {} }));
    assert.deepEqual(snake.picks, [{ pick: '2.03', in: 4, from: null }]);
    assert.equal(myNextPicks(draft(6, { tradedPicks: { 10: 1 } })), null, 'none left');
});

test('nothing without your place in the draft', () => {
    assert.equal(myNextPicks(null), null);
    assert.equal(myNextPicks(draft(0, { mySlot: null })), null);
    assert.equal(myNextPicks({ settings: {}, mySlot: 1 }), null);
    assert.equal(myNextPicks(draft(12)), null, 'the draft is over');
});
