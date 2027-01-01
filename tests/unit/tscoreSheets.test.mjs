// Draft Strategist's read of the preseason T-Score sheets (js/mds/tscoreSheets.js, improvements F15).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parsePreseasonSheet, savedCopyWillDo } from '../../js/mds/tscoreSheets.js';

const HEADER = ['Rank', 'Player', 'T-Score (A)', 'Label', 'ADP', 'Exp T-Score', 'T-Score Diff', 'Classification', 'Yds/Gm', '1st D/Gm', 'RZ Tgts'];
const filler = (n) => Array.from({ length: n }, (_, i) => [String(i + 10), `Player ${String.fromCharCode(97 + i)}`, '50', 'Depth Player', '', '', '', '', '', '', '']);

test('a sheet\'s rows become scores by clean name; blank lines, notes and broken labels are skipped', () => {
    const rows = [HEADER, ['2', "Ja'Marr Chase", '91.5', 'Elite', '3.2', '80.1', '11.4', 'Value', '98.1', '4.9', '22'],
        ['', '', ''], ['', 'Notes: updated in May', ''], ['3', 'No Label', '60', ''], ['4', 'Broken Label', '60', '#REF!'], ...filler(20)];
    const players = parsePreseasonSheet(rows, 'wr');
    assert.equal(players.length, 21);
    assert.deepEqual(players[0], ['jamarrchase', { s: 91.5, l: 'Elite', c: 'label-elite' }]);
});

test('columns are found by name, in any order or case; "T-Score" does for "T-Score (A)"', () => {
    const order = [3, 1, 0, 7, 2];
    const rows = [HEADER, ...filler(20)].map(r => order.map(i => r[i]));
    rows[0][4] = 't-score ';
    assert.equal(parsePreseasonSheet(rows, 'rb')[0][1].s, 50);
});

test('a sheet without a needed column, or with too few players, is refused', () => {
    assert.throws(() => parsePreseasonSheet([HEADER.filter(h => h !== 'Label'), ...filler(20)], 'wr'), /no column for: label/);
    assert.throws(() => parsePreseasonSheet([HEADER, ...filler(19)], 'wr'), /only 19 usable/);
    assert.throws(() => parsePreseasonSheet([HEADER, ...filler(30).map(r => r.with(3, '#REF!'))], 'wr'), /only 0 usable/);
    assert.throws(() => parsePreseasonSheet([], 'wr'), /no column/);
});

test('a saved copy does for 12 hours, but not one without a time, from the future, or on a reload', () => {
    const now = 1.8e12, hour = 3600000;
    assert.equal(savedCopyWillDo(now - 11 * hour, now, false), true);
    assert.equal(savedCopyWillDo(now - 12 * hour, now, false), false);
    assert.equal(savedCopyWillDo(now + hour, now, false), false);
    assert.equal(savedCopyWillDo(now - hour, now, true), false);
    assert.equal(savedCopyWillDo(0, now, false), false);
});
