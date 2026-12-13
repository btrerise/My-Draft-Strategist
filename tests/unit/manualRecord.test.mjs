// A manual league's record from the results you enter (improvements S60, js/mls/leagues/manualRecord.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
// directionLabels.js imports power/shared.js: powerEnv.mjs stubs that module's app imports.
import { loadPower } from './helpers/powerEnv.mjs';
await loadPower();
const { applyResult, recordFromResults, nextResult, seasonKey, refreshManualRecord, resultFor, DEFAULT_PLAYOFF_START } = await import('../../js/mls/leagues/manualRecord.js');
const { competingSuggestion } = await import('../../js/mls/power/directionLabels.js');
const { recordLineText, recordParts } = await import('../../js/mls/week/scoreboard.js');

test('wins, losses and a tie; a missing week is not a loss', () => {
    const r = recordFromResults({ 1: 'W', 2: 'L', 3: 'T', 5: 'W' });
    assert.deepEqual([r.wins, r.losses, r.ties], [2, 1, 1]);
    assert.equal(r.manual, true);
    assert.equal(r.standing, null);
    assert.equal(r.pf, null);
    assert.equal(recordLineText(r), '2–1–1');
    assert.equal(recordParts(r).standing, null);
});

test('no results: no record', () => {
    assert.equal(recordFromResults({}), null);
    assert.equal(recordFromResults(undefined), null);
    assert.equal(recordFromResults({ 4: '' }), null);
});

test('playoff weeks stop the regular-season record', () => {
    const results = { 13: 'W', 14: 'W', 15: 'L', 16: 'W' };
    assert.equal(DEFAULT_PLAYOFF_START, 15);
    const r = recordFromResults(results);
    assert.deepEqual([r.wins, r.losses], [2, 0]);
    const later = recordFromResults(results, 17);
    assert.deepEqual([later.wins, later.losses], [3, 1]);
    assert.equal(recordFromResults({ 15: 'W' }, 15), null);
});

test('a tap cycles blank, W, L, T, blank', () => {
    assert.deepEqual([nextResult(null), nextResult('W'), nextResult('L'), nextResult('T')], ['W', 'L', 'T', '']);
});

test('results are kept by season; a Sleeper league is left alone', () => {
    const l = { leagueId: 'manual_1', manualResults: { 2025: { 1: 'L' }, 2026: { 1: 'W', 2: 'W' } }, playoffWeekStart: 2 };
    refreshManualRecord(l, '2026');
    assert.deepEqual([l.record.wins, l.record.losses], [1, 0]);
    assert.equal(resultFor(l, 1, '2025'), 'L');
    assert.equal(resultFor(l, 3, '2026'), null);
    refreshManualRecord(l, '2024');
    assert.equal(l.record, undefined);
    const sleeper = { leagueId: '123', record: { wins: 5 } };
    refreshManualRecord(sleeper, '2026');
    assert.deepEqual(sleeper.record, { wins: 5 });
    assert.equal(seasonKey(null, new Date('2027-01-10')), '2026');
    assert.equal(seasonKey(null, new Date('2026-09-10')), '2026');
});

test('applyResult: sets, changes and clears a week; Sleeper leagues and bad values are refused', () => {
    const l = { leagueId: 'manual_2' };
    assert.equal(applyResult(l, 3, 'W', '2026'), true);
    assert.equal(applyResult(l, 4, 'L', '2026'), true);
    assert.deepEqual([l.record.wins, l.record.losses], [1, 1]);
    assert.equal(applyResult(l, 4, 'T', '2026'), true);
    assert.equal(l.record.ties, 1);
    assert.equal(applyResult(l, 3, null, '2026'), true);
    assert.equal(applyResult(l, 4, null, '2026'), true);
    assert.equal(l.record, undefined);
    assert.equal(applyResult(l, 19, 'W', '2026'), false);
    assert.equal(applyResult(l, 2, 'X', '2026'), false);
    assert.equal(applyResult({ leagueId: '999' }, 2, 'W', '2026'), false);
});

test('Competing: a manual record moves the suggestion by the record alone', () => {
    const win = recordFromResults({ 1: 'W', 2: 'W', 3: 'W', 4: 'L' });
    const s = competingSuggestion('Retool', win);
    assert.equal(s.verdict, 'competing');
    assert.equal(s.pfRank, null);
    assert.equal(s.paRank, null);
    const lose = recordFromResults({ 1: 'L', 2: 'L', 3: 'L', 4: 'W' });
    assert.equal(competingSuggestion('Contender', lose).verdict, 'retool');
    assert.equal(competingSuggestion('Retool', recordFromResults({ 1: 'W' })).fromRoster, true);
});
