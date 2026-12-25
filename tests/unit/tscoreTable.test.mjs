// js/tscore/table.js: the T-Score tables' sorting and name search (improvements T4).
import test from 'node:test';
import assert from 'node:assert/strict';
import { sortBy, nextSort, nameMatches, numberIn, tierOf, nameCellHTML, phoneLabelHTML } from '../../js/tscore/table.js';

test('sortBy: both ways, ties as they came, blanks last either way, the list itself untouched', () => {
    const list = [{ n: 'a', v: 2 }, { n: 'b', v: null }, { n: 'c', v: 5 }, { n: 'd', v: 2 }, { n: 'e', v: 0 }];
    const order = (dir) => sortBy(list, x => x.v, dir).map(x => x.n).join('');
    assert.equal(order('desc'), 'cadeb');
    assert.equal(order('asc'), 'eadcb');
    assert.equal(list[0].n, 'a');
    assert.deepEqual(sortBy(['b', '', 'É', 'a', 'f'], x => x, 'asc'), ['a', 'b', 'É', 'f', '']);
});

test('nextSort: a new column starts its own way, the same one reverses', () => {
    assert.deepEqual(nextSort({ key: 'fpg', dir: 'desc' }, 'adp', 'asc'), { key: 'adp', dir: 'asc' });
    assert.deepEqual(nextSort({ key: 'fpg', dir: 'desc' }, 'xfp'), { key: 'xfp', dir: 'desc' });
    assert.deepEqual(nextSort({ key: 'fpg', dir: 'desc' }, 'fpg'), { key: 'fpg', dir: 'asc' });
    assert.deepEqual(nextSort(null, 'fpg'), { key: 'fpg', dir: 'desc' });
});

test('nameMatches: capitals, accents and punctuation don’t matter, every word must be there', () => {
    assert.ok(nameMatches('A.J. Brown', 'aj br'));
    assert.ok(nameMatches('Amon-Ra St. Brown', 'st brown'));
    assert.ok(nameMatches("Ja'Marr Chase", 'jamarr'));
    assert.ok(nameMatches('Jaxon Smith-Njigba', 'smith-njigba'));
    assert.ok(nameMatches('José Núñez', 'nunez'));
    assert.ok(nameMatches('Puka Nacua', '  '));
    assert.ok(!nameMatches('Puka Nacua', 'puka chase'));
});

test('numberIn and tierOf read what the cells show', () => {
    assert.deepEqual(['+14.74', '\u22120.54', '36.1%', 'n/a', '', '1,204'].map(numberIn), [14.74, -0.54, 36.1, null, null, 1204]);
    assert.ok(tierOf('label-elite') > tierOf('label-high') && tierOf('label-boom') > tierOf('label-depth'));
    assert.equal(tierOf('other'), null);
});

test('nameCellHTML escapes, and leaves the team out when there is none', () => {
    const html = nameCellHTML({ name: 'Al <b>Bo</b>', rank: 3 }, 'RB');
    assert.ok(html.includes('Al &lt;b&gt;Bo') && html.includes('>RB3</span>'));
    assert.ok(nameCellHTML({ name: 'A B', rank: 3, team: 'LA' }, 'WR').includes('WR3 · LA'));
});

test('phoneLabelHTML: a tier shows its first word and keeps the rest for screen readers; any other label shows whole', () => {
    assert.equal(phoneLabelHTML('High-End Starter', 'label-high'), '<span class="label-high">High-End <span class="sr-only">Starter</span></span>');
    assert.equal(phoneLabelHTML('Elite', 'label-elite'), '<span class="label-elite">Elite</span>');
    assert.equal(phoneLabelHTML('My <b> Label', 'label-depth'), '<span class="label-depth">My &lt;b&gt; Label</span>');
});
