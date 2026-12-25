// What the dynasty market did since your dynasty rankings (improvements S25): the threshold, players new to or gone from
// the market, and which snapshot belongs to a set.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { marketMove, moveText, putSnapshot, snapshotFor, snapshotRanks } from '../../js/mls/rankings/marketMoves.js';

const list = (n, extra = {}) => ({ ...Object.fromEntries(Array.from({ length: n }, (_, i) => [`p${i + 1}`, i + 1])), ...extra });

test('a move counts from 25% of his trade value and 500 points', () => {
    const at = (from, to) => marketMove(list(400, { x: from }), list(400, { x: to }), 'x');
    assert.deepEqual(at(33, 75), { up: false, from: 33, to: 75, spots: 42 });
    assert.deepEqual(at(84, 58), { up: true, from: 84, to: 58, spots: 26 });
    assert.equal(at(1, 10), null); // about 1,500 points, 15%
    assert.equal(at(200, 180), null); // 44%, about 115 points
    assert.equal(at(50, 50), null);
});

test('a player the market starts or stops listing counts from just below its last one', () => {
    const then = list(300), now = list(300);
    delete then.p60; delete now.p70;
    assert.deepEqual(marketMove(then, now, 'p60'), { up: true, from: null, to: 60, spots: null });
    assert.deepEqual(marketMove(then, now, 'p70'), { up: false, from: 70, to: null, spots: null });
    assert.equal(marketMove({ ...then }, list(300, { deep: 250 }), 'deep'), null);
    assert.equal(marketMove(then, now, 'nobody'), null);
});

test('a shorter list never turns a missing player into a riser', () => {
    assert.equal(marketMove(list(300), list(40), 'p90'), null);
    assert.equal(marketMove(list(40), list(300), 'p90'), null);
});

test('snapshotRanks leaves picks out and keeps the better of two players with one name', () => {
    const rows = [{ name: '2027 1st', cleanName: 'st', marketVal: 20 }, { name: 'Josh Allen', cleanName: 'joshallen', marketVal: 2 },
        { name: 'Josh Allen', cleanName: 'joshallen', marketVal: 300 }, { name: 'Bad', cleanName: 'bad', marketVal: NaN }];
    assert.deepEqual(snapshotRanks(rows), { joshallen: 2 });
});

test('a snapshot goes with its set, its rankings and its format', () => {
    const a = { id: 'a', updatedAt: 1 }, b = { id: 'b', updatedAt: 5 };
    let store = putSnapshot({}, [a, b], a, 'sf', { x: 1 }, 10);
    store = putSnapshot(store, [a, b], a, '1qb', { x: 2 }, 11);
    store = putSnapshot(store, [a, b], b, 'sf', { x: 3 }, 12);
    assert.deepEqual(snapshotFor(store, a, 'sf'), { at: 10, ranks: { x: 1 } });
    assert.deepEqual(snapshotFor(store, a, '1qb'), { at: 11, ranks: { x: 2 } });
    assert.equal(snapshotFor(store, b, '1qb'), null);
    // Replaced rankings: the old market no longer counts, and goes at the next save. A deleted set's goes too.
    a.updatedAt = 2;
    assert.equal(snapshotFor(store, a, 'sf'), null);
    store = putSnapshot(store, [a], a, 'sf', { x: 4 }, 20);
    assert.deepEqual(store, { a: { stamp: 2, formats: { sf: { at: 20, ranks: { x: 4 } } } } });
});

test('the explanation names the day it counts from', () => {
    const dec4 = new Date(2026, 11, 4, 9).getTime(), dec26 = new Date(2026, 11, 26, 9).getTime(), now = new Date(2026, 11, 30).getTime();
    assert.equal(moveText({ up: false, from: 33, to: 75, spots: 42 }, dec4 + 5000, dec4, now),
        'Market down 42 spots since your dynasty rankings (Dec 4): 33rd to 75th overall, by FantasyCalc.');
    assert.equal(moveText({ up: true, from: 111, to: 82, spots: 29 }, dec26, dec4, now),
        'Market up 29 spots since Dec 26, the first market saved for your dynasty rankings (Dec 4): 111th to 82nd overall, by FantasyCalc.');
    assert.match(moveText({ up: true, from: null, to: 60, spots: null }, dec4, dec4, now), /^Market up since .*: not on its list then, 60th overall now/);
    assert.match(moveText({ up: false, from: 70, to: null, spots: null }, dec4, dec4, new Date(2027, 1, 1).getTime()), /\(Dec 4, 2026\): 70th overall then, off its list now/);
});
