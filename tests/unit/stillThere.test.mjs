// Who'll still be there at your next pick (improvements S75): js/mds/stillThere.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chancesByPlayer, chancesToLast, hasChances, likelyOrder, myNextPicks } from '../../js/mds/stillThere.js';

const percents = (picks, count) => chancesToLast(picks, count).map(c => Math.round(c * 100));

test('chances: everyone lasts no picks, and fewer last more of them', () => {
    assert.deepEqual(percents(0, 3), [100, 100, 100]);
    assert.deepEqual(percents(1, 3), [63, 85, 91]);
    const few = chancesToLast(4, 28), many = chancesToLast(12, 28);
    few.forEach((c, i) => assert.ok(c > many[i] && c <= 1 && many[i] > 0, `player ${i + 1}`));
    few.slice(1).forEach((c, i) => assert.ok(c >= few[i], `player ${i + 2} is likelier than the one above`));
});

test('chances: one player goes per pick', () => {
    const gone = chancesToLast(10, 200).reduce((n, c) => n + 1 - c, 0);
    assert.ok(Math.abs(gone - 10) < 1e-9, String(gone));
});

test("each player's chance goes by his place among those left", () => {
    const list = Array.from({ length: 40 }, (_, i) => ({ id: i + 1 }));
    const chances = chancesByPlayer(list, 4);
    assert.equal(chances.size, 40);
    assert.equal(chances.get(2), chancesToLast(4, 2)[1]);
    assert.equal(chances.get(40), 1, 'too far down to be taken');
    assert.equal(chancesByPlayer([], 4).size, 0);
});

test('a full dynasty list counts its rookies only, in a rookie draft', () => {
    const list = (rookie) => Array.from({ length: 40 }, (_, i) => ({ id: i + 1, isRookie: rookie(i) }));
    const quarter = list(i => i % 4 === 3);
    assert.deepEqual(likelyOrder(quarter, { rookie: true }).slice(0, 2).map(p => p.id), [4, 8]);
    assert.equal(likelyOrder(quarter, { rookie: false }).length, 40, 'a redraft drafts everyone');
    assert.equal(likelyOrder(list(i => i > 5), { rookie: true }).length, 40);
    assert.equal(likelyOrder(list(() => false), { rookie: true }).length, 40, 'no rookies known');
    const long = Array.from({ length: 200 }, (_, i) => ({ id: i + 1, isRookie: false }));
    assert.equal(likelyOrder(long, { rookie: true }).length, 0, 'a long list with none known says nothing');
});

test('later rounds spread wider: the top players last more often, and picks reach further down', () => {
    const early = chancesToLast(10, 60, 1), late = chancesToLast(10, 60, 10);
    assert.ok(late[0] > early[0]);
    assert.equal(early[40], 1);
    assert.ok(late[40] < 1);
});

test('a redraft averages your list with a fetched ADP; a rookie draft, your own values or a short list do not', () => {
    const list = Array.from({ length: 120 }, (_, i) => ({ id: i + 1, adp: String(i + 1), adpFrom: 'sleeper' }));
    list[0].adp = '40.5'; // your number 1, who goes 40th
    const place = (players, draft, id) => likelyOrder(players, draft).findIndex(p => p.id === id) + 1;
    assert.equal(place(list, {}, 1), 20);
    assert.equal(list[0].id, 1, "your own list isn't touched");
    assert.equal(place(list.map(p => ({ ...p, isRookie: true })), { rookie: true }, 1), 1);
    assert.equal(place(list.map(p => ({ ...p, adpFrom: undefined })), {}, 1), 1);
    assert.equal(place(list.slice(0, 50), {}, 1), 1);
    const noAdp = list.map(p => (p.id === 3 ? { ...p, adp: '-', adpFrom: undefined } : p));
    assert.equal(place(noAdp, {}, 3), 2, 'one with no fetched ADP goes by your list');
});

test('which drafts have chances', () => {
    assert.equal(hasChances({ settings: { type: 'snake' } }), true);
    assert.equal(hasChances({ settings: { type: 'auction' } }), false);
    assert.equal(hasChances({ settings: { type: 'snake' }, startup: true }), false);
    assert.equal(hasChances({ leagueId: '5', settings: {} }), false, 'kind not known yet');
    assert.equal(hasChances({ leagueId: '5', settings: {}, startup: false }), true);
    assert.equal(hasChances(null), false);
});

// Four teams, three rounds, linear; you're slot 2 and have slot 4's 2nd.
const draft = (made, over = {}) => ({
    settings: { teams: 4, rounds: 3, type: 'linear', is3RR: false }, mySlot: 2, tradedPicks: { 8: 2 },
    rawDraftPicks: Array.from({ length: made }, (_, i) => ({ pick_no: i + 1 })), ...over,
});

test('your picks to come, traded ones with where they came from', () => {
    const next = myNextPicks(draft(3));
    assert.equal(next.onClock, false);
    assert.equal(next.round, 1);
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

test("picks you mark yourself count until Sleeper's arrive, and the rounds are Sleeper's", () => {
    const marked = myNextPicks(draft(0, { draftedPlayers: [11, 12, 13] }));
    assert.equal(marked.target.pick, '2.02');
    assert.equal(marked.between, 2);
    const edited = draft(3, { settings: { teams: 4, rounds: 25, type: 'linear' }, draftRounds: 3 });
    assert.deepEqual(myNextPicks(edited).picks, myNextPicks(draft(3)).picks);
});

test('nothing without your place in the draft', () => {
    assert.equal(myNextPicks(null), null);
    assert.equal(myNextPicks(draft(0, { mySlot: null })), null);
    assert.equal(myNextPicks({ settings: {}, mySlot: 1 }), null);
    assert.equal(myNextPicks(draft(12)), null, 'the draft is over');
});
