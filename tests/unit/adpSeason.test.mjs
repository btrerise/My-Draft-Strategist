// Which season's Sleeper ADP Draft Strategist asks for (improvements F38, js/mds/adpSeason.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { adpSeasons, sleeperAdpMap } from '../../js/mds/adpSeason.js';

const dec2026 = { season: '2026', league_season: '2026', league_create_season: '2027' }; // Sleeper's answer on 2026-12-23
const aug2027 = { season: '2027', league_season: '2027', league_create_season: '2027' };

test('without a synced draft: the season Sleeper is opening leagues for, then the one being played', () => {
    assert.deepEqual(adpSeasons(null, dec2026), [2027, 2026]);
    assert.deepEqual(adpSeasons(null, aug2027), [2027]);
    assert.deepEqual(adpSeasons(null, { season: '2027' }), [2027]);
});

test("a synced draft's own season comes first, and never gives way to a later one", () => {
    assert.deepEqual(adpSeasons('2026', dec2026), [2026]);
    assert.deepEqual(adpSeasons('2027', dec2026), [2027, 2026]);
    assert.deepEqual(adpSeasons('2025', dec2026), [2025]);
});

test("without Sleeper's answer: the calendar year, then the year before", () => {
    assert.deepEqual(adpSeasons(null, null, new Date('2027-08-10T12:00:00Z')), [2027, 2026]);
    assert.deepEqual(adpSeasons('', { league_season: null }, new Date('2027-08-10T12:00:00Z')), [2027, 2026]);
});

test("Sleeper's 999 (nobody drafts him), a missing number and a broken answer are no ADP", () => {
    const rows = [
        { player_id: '1', stats: { adp_ppr: 1.2 } }, { player_id: '2', stats: { adp_ppr: 999 } },
        { player_id: '3', stats: { adp_std: 4 } }, { player_id: '4' }, null, { stats: { adp_ppr: 3 } },
    ];
    assert.deepEqual(sleeperAdpMap(rows, 'adp_ppr'), { 1: 1.2 });
    assert.deepEqual(sleeperAdpMap(null, 'adp_ppr'), {});
});
