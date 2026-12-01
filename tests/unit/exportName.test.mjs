import test from 'node:test';
import assert from 'node:assert/strict';
import { exportFileName, safeNamePart, backupFileName } from '../../js/shared/exportName.js';

test('name, week, thing, app; letters, digits and underscores only', () => {
    assert.equal(exportFileName({ name: 'How I Met Your Punter', week: 9, thing: 'Lineup', app: 'MLS' }), 'How_I_Met_Your_Punter_Week_9_Lineup_MLS.png');
    assert.equal(exportFileName({ week: 7, thing: 'Recap', app: 'MLS' }), 'Week_7_Recap_MLS.png');
    assert.equal(exportFileName({ name: '', thing: 'Team', app: 'MDS' }), 'Team_MDS.png');
});

test('accents, punctuation and emoji collapse to one underscore; edges trimmed', () => {
    assert.equal(safeNamePart('  Café   "Déjà-vu" ⚡ League!! '), 'Cafe_Deja_vu_League');
    assert.equal(safeNamePart(null), '');
});

test('a long league name is cut, and the rest of the name stays whole', () => {
    const f = exportFileName({ name: 'A'.repeat(39) + ' ' + 'B'.repeat(50), week: 3, thing: 'Trade', app: 'MLS' });
    assert.match(f, /^A{39}(_B)?_Week_3_Trade_MLS\.png$/);
    assert.ok(f.length <= 40 + 30);
});

test('backups keep their date, with underscores', () => {
    assert.match(backupFileName('MDS'), /^MDS_Backup_\d{4}_\d{2}_\d{2}\.json$/);
});
