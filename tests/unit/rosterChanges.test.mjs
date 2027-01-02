import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KEEP_MS, MAX_SYNCS, addSync, groupSync, lineWhen, recentSyncs, syncHeading } from '../../js/mls/leagues/rosterChanges.js';

const NOW = new Date(2026, 8, 16, 12, 0).getTime();
const HOUR = 3600000;
const league = (over = {}) => ({ leagueId: '1', leagueName: 'A', added: ['X'], dropped: [], newlyOut: [], ...over });

test('a sync with no changes keeps the earlier ones', () => {
    const store = addSync([], [league()], NOW - HOUR);
    assert.deepEqual(addSync(store, [], NOW), store);
    assert.deepEqual(addSync(store, [league({ added: [] })], NOW), store);
});

test('newest first, two weeks and 30 syncs at most', () => {
    const store = addSync([{ at: NOW - KEEP_MS, leagues: [league()] }, { at: NOW - KEEP_MS + 1, leagues: [league()] }], [league()], NOW);
    assert.deepEqual(store.map(s => s.at), [NOW, NOW - KEEP_MS + 1]);
    let many = [];
    for (let i = 40; i > 0; i--) many = addSync(many, [league()], NOW - i);
    assert.equal(many.length, MAX_SYNCS);
    assert.equal(many[0].at, NOW - 1);
});

test('the old log (leagues with no time) and damaged data are dropped', () => {
    assert.deepEqual(recentSyncs([league()], NOW), []);
    for (const bad of [null, {}, 'x', [null, { at: NOW }, { at: NOW, leagues: [null, {}] }]]) assert.deepEqual(recentSyncs(bad, NOW), []);
});

test('headings', () => {
    assert.match(syncHeading(NOW - HOUR, NOW), /^Today, 11:00/);
    assert.match(syncHeading(NOW - 24 * HOUR, NOW), /^Yesterday, 12:00/);
    assert.equal(syncHeading(NOW - 10 * 24 * HOUR, NOW), 'Sep 6');
});

test('the line: a time today, else only the day', () => {
    assert.match(lineWhen(NOW - HOUR, NOW), /^11:00/);
    assert.equal(lineWhen(NOW - 24 * HOUR, NOW), 'yesterday');
    assert.equal(lineWhen(NOW - 3 * 24 * HOUR, NOW), 'Sun');
    assert.equal(lineWhen(NOW - 10 * 24 * HOUR, NOW), 'Sep 6');
});

test('a player newly out is listed once, with his leagues; adds and drops stay by league', () => {
    const a = league({ newlyOut: ['Puka Nacua (OUT)'], added: [] });
    const b = league({ leagueId: '2', newlyOut: ['Puka Nacua (OUT)', 'Sam LaPorta (IR)'] });
    assert.deepEqual(groupSync([a, b]), {
        out: [{ text: 'Puka Nacua is out', leagues: [a, b] }, { text: 'Sam LaPorta is out (IR)', leagues: [b] }], moves: [b],
    });
});
