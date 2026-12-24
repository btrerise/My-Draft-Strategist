// What Draft Strategist's player card works out (improvements U3c, js/mds/cardFacts.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { adpInfo, isDraftOver, lastSeason, pickOnClock, pickText, scoringOf } from '../../js/mds/cardFacts.js';

test('last season is the one before the season being drafted', () => {
    assert.equal(lastSeason(new Date(2027, 7, 20)), 2026);
    assert.equal(lastSeason(new Date(2027, 1, 1)), 2026);
    assert.equal(lastSeason(new Date(2027, 0, 20)), 2025); // 2026 is still ending
});

test('the points follow the ADP format, PPR without one', () => {
    const key = (format) => scoringOf({ format }).key;
    assert.equal(key('FFC: Redraft - 1QB (Half-PPR)'), 'pts_half_ppr');
    assert.equal(key('SLEEPER: Redraft - 1QB (Standard)'), 'pts_std');
    assert.equal(key('Sleeper 2027 ADP: Redraft - 1QB (Standard)'), 'pts_std'); // since improvements F38
    assert.equal(key('FFC: Redraft - 1QB (PPR)'), 'pts_ppr');
    assert.equal(scoringOf(null).key, 'pts_ppr');
});

test('a fetched ADP is compared with your rank; a value of your own is not', () => {
    const at = (adp, rank = 26, adpFrom = 'ffc') => adpInfo({ adp, rank, adpFrom });
    assert.deepEqual(at('28.4'), { tile: { value: '28.4', label: 'ADP', note: 'Goes 2 later' }, credit: 'ADP: Fantasy Football Calculator.' });
    assert.equal(at('20.0').tile.note, 'Goes 6 earlier');
    assert.equal(at('26.2').tile.note, 'Same as your rank');
    assert.equal(at('200', 999).tile.note, '');
    assert.equal(at('5.0', 3, 'sleeper').credit, 'ADP: Sleeper.');
    assert.equal(at('-'), null);
    assert.equal(adpInfo({ rank: 1 }), null);
    assert.deepEqual(adpInfo({ adp: '$54', rank: 3 }), { tile: { value: '$54', label: 'Market' }, credit: '' });
    assert.equal(adpInfo({ adp: '54', rank: 3 }).tile.label, 'Market');
});

test("the pick on the clock is Sleeper's count when a draft is synced", () => {
    assert.equal(pickOnClock({ draftedPlayers: [1, 2, 3] }), 4);
    assert.equal(pickOnClock({ draftedPlayers: [1, 2, 3], rawDraftPicks: [{}, {}] }), 3); // one marked by hand
    assert.equal(pickOnClock({ draftedPlayers: [], rawDraftPicks: [] }), 1);
    assert.equal(pickOnClock(null), 1);
});

test('a pick as round and pick in the round', () => {
    assert.equal(pickText(1, 12), '1.01');
    assert.equal(pickText(12, 12), '1.12');
    assert.equal(pickText(28, 12), '3.04');
});

test('isDraftOver: what the sync saved, else a synced draft with every pick in; never a manual one', () => {
    const settings = { teams: 2, rounds: 2 };
    assert.equal(isDraftOver({ settings, rawDraftPicks: [{}, {}, {}] }), false);
    assert.equal(isDraftOver({ settings, rawDraftPicks: [{}, {}, {}, {}] }), true);
    assert.equal(isDraftOver({ settings, rawDraftPicks: [{}, {}, {}, {}], complete: false }), false); // your slots changed the rounds
    assert.equal(isDraftOver({ settings, rawDraftPicks: [{}], complete: true }), true); // ended early
    assert.equal(isDraftOver({ settings, rawDraftPicks: [], draftedPlayers: [1, 2, 3, 4] }), false);
    assert.equal(isDraftOver({ settings: {}, rawDraftPicks: [{}] }), false);
    assert.equal(isDraftOver(null), false);
});
