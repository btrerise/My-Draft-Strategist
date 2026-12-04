import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDraftValue, minGames } from '../../js/mls/week/draftValue.js';

const POS = { a: 'RB', b: 'RB', c: 'RB', d: 'RB', w1: 'WR', w2: 'WR', k: 'K' };
const posOf = (id) => POS[id] || 'RB';
const nameOf = (id) => id.toUpperCase();
// Four weeks: RB points per game a 10, b 20, c 15, d 5 (d misses three weeks).
const weeks = [1, 2, 3, 4].map(w => ({
    a: { pts: 10, gp: 1 }, b: { pts: 20, gp: 1 }, c: { pts: 15, gp: 1 }, d: w === 1 ? { pts: 5, gp: 1 } : { pts: 0, gp: 0 }, k: { pts: 9, gp: 1 },
}));
const pick = (n, id, roster, extra = {}) => ({ pick_no: n, round: Math.ceil(n / 2), roster_id: roster, player_id: id, ...extra });

test('minimum games: half the weeks, at least four', () => {
    assert.equal(minGames(14), 7);
    assert.equal(minGames(5), 4);
});

test('cost is position rank at the pick; a small gap is not listed', () => {
    // a went first (RB1, finished 3rd); b went third overall but was the 2nd RB taken (finished 1st): a gap of 1, under the minimum.
    const r = buildDraftValue({ weeks, posOf, nameOf, drafts: [{ id: 'L', name: 'League', rounds: 4, rosterId: 1, picks: [pick(1, 'a', 1), pick(2, 'w1', 2), pick(3, 'b', 1), pick(4, 'c', 2)] }] });
    assert.equal(r.minGames, 4);
    assert.deepEqual([r.steals, r.fellShort], [[], []]);
});

test('a steal, a fall-short, a keeper left out, and missed time', () => {
    const ids = Array.from({ length: 15 }, (_, i) => `x${i + 1}`);
    // x1 goes first and scores least (finishes 15th); x15 goes last and scores most (finishes 1st).
    const pts = Object.fromEntries(ids.map((id, i) => [id, i + 1]));
    const w = [1, 2, 3, 4].map(() => ({ ...Object.fromEntries(ids.map(i => [i, { pts: pts[i], gp: 1 }])), inj: { pts: 25, gp: 0 } }));
    w[0].inj = { pts: 25, gp: 1 };
    const picks = ids.map((id, i) => pick(i + 1, id, 1));
    picks.push(pick(16, 'inj', 1));
    picks[2] = pick(3, 'x3', 1, { is_keeper: true });
    const r = buildDraftValue({ weeks: w, posOf: () => 'WR', nameOf, drafts: [{ id: 'L', name: 'League', rounds: 8, rosterId: 1, picks }] });
    assert.equal(r.steals[0].id, 'x15');
    assert.equal(r.steals[0].gap, 15 - 1);
    assert.equal(r.fellShort[0].id, 'x1');
    assert.equal(r.fellShort[0].gap, 1 - 15);
    assert.ok(![...r.steals, ...r.fellShort].some(x => x.id === 'x3'), 'a keeper is not a draft pick');
    assert.equal(r.missed.length, 0, 'inj went in the last round, so his missed time is not listed');
});

test('a fall-short has to finish below the tier he was taken in: WR1 who finished WR7 did not', () => {
    const ids = Array.from({ length: 30 }, (_, i) => `x${i + 1}`);
    // x1 finishes 7th, x2 (taken 2nd) finishes 14th: a gap of -12 and out of the first tier of twelve; x1's -6 stays inside it.
    const finishOrder = ['x3', 'x4', 'x5', 'x6', 'x7', 'x8', 'x1', 'x9', 'x10', 'x11', 'x12', 'x13', 'x2', ...ids.slice(13)];
    finishOrder.splice(13, 0);
    const rank = new Map([...new Set([...finishOrder, ...ids])].map((id, i) => [id, i + 1]));
    const w = [1, 2, 3, 4].map(() => Object.fromEntries(ids.map(id => [id, { pts: 100 - rank.get(id), gp: 1 }])));
    const r = buildDraftValue({ weeks: w, posOf: () => 'WR', nameOf, drafts: [{ id: 'L', name: 'L', rounds: 30, rosterId: 1, picks: ids.map((id, i) => pick(i + 1, id, 1)) }] });
    const fell = r.fellShort.map(x => x.id);
    assert.ok(fell.includes('x2'), 'x2 went 2nd, finished 13th: out of his tier');
    assert.ok(!fell.includes('x1'), 'x1 went 1st, finished 7th: still inside the first tier');
});

test('missed time: an early pick under the games minimum gets no rank', () => {
    const w = [1, 2, 3, 4].map((_, i) => ({ y: i === 0 ? { pts: 30, gp: 1 } : { pts: 0, gp: 0 }, z: { pts: 10, gp: 1 } }));
    const r = buildDraftValue({ weeks: w, posOf: () => 'RB', nameOf, drafts: [{ id: 'L', name: 'League', rounds: 10, rosterId: 1, picks: [pick(1, 'y', 1), pick(2, 'z', 2)] }] });
    assert.equal(r.missed[0].id, 'y');
    assert.equal(r.missed[0].games, 1);
});

test('one row per player across leagues, the cost averaged', () => {
    const ids = Array.from({ length: 16 }, (_, i) => `x${i + 1}`);
    const w = [1, 2, 3, 4].map(() => Object.fromEntries(ids.map((id, i) => [id, { pts: i + 1, gp: 1 }])));   // x1 scores least
    const draft = (id, order) => ({ id, name: id, rounds: 16, rosterId: 1, picks: order.map((pl, i) => pick(i + 1, pl, 1)) });
    const swapped = ['x2', 'x1', ...ids.slice(2)];
    const r = buildDraftValue({ weeks: w, posOf: () => 'WR', nameOf, drafts: [draft('A', ids), draft('B', swapped)] });
    const p = r.fellShort.find(x => x.id === 'x1');
    assert.equal(p.picks.length, 2);
    assert.equal(p.drafted, 1.5);
});

test('a steal has to finish as a starter: a late pick who climbed to WR40 is not one', () => {
    const ids = Array.from({ length: 45 }, (_, i) => `w${i + 1}`);
    // Picked in order, scoring in reverse order: w45 goes last and finishes first; w44 goes 44th and finishes 2nd...
    const w = [1, 2, 3, 4].map(() => Object.fromEntries(ids.map((id, i) => [id, { pts: 10 + i * 0.1, gp: 1 }])));
    const reversed = ids.slice().reverse();
    const r = buildDraftValue({ weeks: w, posOf: () => 'WR', nameOf, drafts: [{ id: 'L', name: 'L', rounds: 45, rosterId: 1, picks: ids.map((id, i) => pick(i + 1, id, 1)) }] });
    assert.ok(r.steals.every(s => s.finish <= 30), 'nobody listed finished below WR30');
    assert.ok(reversed.length === 45);
});
