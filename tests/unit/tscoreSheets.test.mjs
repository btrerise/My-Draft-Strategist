// Draft Strategist's read of the preseason T-Score sheets (js/mds/tscoreSheets.js, improvements F15).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parsePreseasonSheet, savedCopyWillDo } from '../../js/mds/tscoreSheets.js';

const HEADER = ['Rank', 'Player', 'T-Score (A)', 'Label', 'ADP', 'Exp T-Score', 'T-Score Diff', 'Classification', 'Yds/Gm', '1st D/Gm', 'RZ Tgts'];
const filler = (n) => Array.from({ length: n }, (_, i) => [String(i + 10), `Player ${String.fromCharCode(97 + i)}`, '50', 'Depth Player', '', '', '', '', '', '', '']);

test('a sheet\'s rows become the T-Score page\'s players; blank lines and notes are skipped', () => {
    const rows = [HEADER, ['2', "Ja'Marr Chase", '91.5', 'Elite', '3.2', '80.1', '11.4', 'Value', '98.1', '4.9', '22'],
        ['', '', ''], ['', 'Notes: updated in May', ''], ['3', 'New Label', '60', 'Something', '', '', '', 'Sleeper'], ...filler(20)];
    const players = parsePreseasonSheet(rows, 'wr');
    assert.equal(players.length, 22);
    assert.deepEqual(players[0], { rank: 2, name: "Ja'Marr Chase", cleanName: 'jamarrchase', score: 91.5, label: 'Elite', cssClass: 'label-elite',
        adp: '3.2', expScore: '80.1', diff: '11.4', classification: 'Value', stat1: '98.1', stat2: '4.9', stat3: '22' });
    assert.equal(players[1].cssClass, 'label-depth');
    assert.equal(players[1].stat3, '');
});

test('columns are found by name, in any order or case; "T-Score" does for "T-Score (A)"', () => {
    const order = [3, 1, 0, 7, 2];
    const rows = [HEADER, ...filler(20)].map(r => order.map(i => r[i]));
    rows[0][4] = 't-score ';
    assert.equal(parsePreseasonSheet(rows, 'rb')[0].score, 50);
});

test('a sheet without a needed column, or with too few players, is refused', () => {
    assert.throws(() => parsePreseasonSheet([HEADER.filter(h => h !== 'Label'), ...filler(20)], 'wr'), /no column for: label/);
    assert.throws(() => parsePreseasonSheet([HEADER, ...filler(19)], 'wr'), /only 19 players/);
    assert.throws(() => parsePreseasonSheet([], 'wr'), /no column/);
});

test('a saved copy does for 12 hours, but not one without a time, from the future, or on a reload', () => {
    const now = 1e12, hour = 3600000;
    assert.equal(savedCopyWillDo({ fetchedAt: now - 11 * hour }, now, false), true);
    assert.equal(savedCopyWillDo({ fetchedAt: now - 12 * hour }, now, false), false);
    assert.equal(savedCopyWillDo({ fetchedAt: now + hour }, now, false), false);
    assert.equal(savedCopyWillDo({ fetchedAt: now - hour }, now, true), false);
    for (const old of [null, { wr: [], rb: [] }]) assert.equal(savedCopyWillDo(old, now, false), false);
});
