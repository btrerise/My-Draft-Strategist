import test from 'node:test';
import assert from 'node:assert/strict';
import { lineupSlots, slotCounts } from '../../js/mds/lineupSlots.js';

const p = (name, posGroup) => ({ name, posGroup });
const names = ({ slots, bench }) => [slots.map(s => `${s.label} ${s.player?.name || '-'}`), bench.map(b => b.name)];

test('own spots first, then the flex spots that take the fewest positions, then the bench', () => {
    const team = [p('A', 'RB'), p('B', 'RB'), p('C', 'TE'), p('D', 'TE'), p('E', 'QB'), p('F', 'QB'), p('G', 'WR'), p('H', 'QB')];
    const got = lineupSlots({ QB: 1, RB: 1, WR: 1, TE: 1, WRRB: 1, WT: 1, FLEX: 1, SFLEX: 1, K: 1 }, team);
    assert.deepEqual(names(got), [['QB1 E', 'RB1 A', 'WR1 G', 'TE1 C', 'K1 -', 'W/R B', 'W/T D', 'FLX -', 'SFLX F'], ['H']]);
    assert.deepEqual(slotCounts(got.slots).map(c => `${c.group} ${c.filled}/${c.total}`), ['QB 1/1', 'RB 1/1', 'WR 1/1', 'TE 1/1', 'FLX 2/3', 'SFLX 1/1', 'K 0/1']);
});

test('nobody picked: every spot open, none for a position the league does not start', () => {
    const got = lineupSlots({ QB: 1, RB: 2, DEF: 0 }, []);
    assert.deepEqual(names(got), [['QB1 -', 'RB1 -', 'RB2 -'], []]);
    assert.deepEqual(slotCounts(got.slots).map(c => c.group), ['QB', 'RB']);
});

test('a WR leaves W/R to a later RB, and W/T to a later TE', () => {
    const team = [p('A', 'RB'), p('B', 'WR'), p('C', 'WR'), p('D', 'RB')];
    assert.deepEqual(names(lineupSlots({ RB: 1, WR: 1, WRRB: 1, WT: 1 }, team)), [['RB1 A', 'WR1 B', 'W/R D', 'W/T C'], []]);
    assert.deepEqual(names(lineupSlots({ WR: 1, WT: 1 }, [p('B', 'WR'), p('C', 'WR'), p('E', 'TE')])), [['WR1 B', 'W/T E'], ['C']]);
});
