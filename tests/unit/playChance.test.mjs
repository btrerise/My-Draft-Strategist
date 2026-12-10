// improvements Q4b: a Questionable starter counts at about 71% to play (Doubtful 7%) until his status is settled.
// playChance (sim/stats.js) decides the chance; the worker (sim/worker.js) draws it per run; S55's liveDraws carries it.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

import { PLAY_RATES, playChance } from '../../js/mls/sim/stats.js';
import { liveDraws } from '../../js/mls/sim/playoffStrength.js';

function seeded(seed = 1) {
    let s = seed >>> 0;
    return () => { s = (s * 1664525 + 1013904223) >>> 0; return (s + 0.5) / 4294967296; };
}
const workerSrc = fs.readFileSync(new URL('../../js/mls/sim/worker.js', import.meta.url), 'utf8');
// Runs the worker's message handler on one matchup, returning team 1's win chance.
function winChance(team1, team2, seed = 5, iterations = 20000) {
    const random = seeded(seed);
    let result = null;
    const ctx = { self: { postMessage: (m) => { result = m; } }, Math: Object.create(Math, { random: { value: random } }), Object, Array, Number };
    vm.createContext(ctx);
    vm.runInContext(workerSrc, ctx);
    ctx.self.onmessage({ data: { team1, team2, iterations } });
    return result.team1WinProb;
}

describe('playChance', () => {
    test('Questionable 71%, Doubtful 7%, from the sources in the comment', () => {
        assert.deepEqual(PLAY_RATES, { Q: 0.71, D: 0.07 });
        assert.equal(playChance('Q', { projected: 12 }), 0.71);
        assert.equal(playChance('D', { projected: 8 }), 0.07);
    });
    test('no status, or a status that is not Q or D: counted in full', () => {
        assert.equal(playChance(null, { projected: 12 }), 1);
        assert.equal(playChance('OUT', { projected: 12 }), 1); // Out stays excluded elsewhere
    });
    test('once his game kicked off, or Sleeper dropped his projection: counted in full', () => {
        assert.equal(playChance('Q', { projected: 12, kickedOff: true }), 1);
        assert.equal(playChance('Q', { projected: null }), 1);
        assert.equal(playChance('D', { projected: null }), 1);
    });
});

describe('the worker draws playP', () => {
    const star = (extra = {}) => ({ mean: 20, stdDev: 5, pos: 'RB', team: 'AAA', ...extra });
    const rest = { mean: 100, stdDev: 12, pos: 'K', team: 'ZZZ' };
    const opp = [{ mean: 118, stdDev: 12, pos: 'K', team: 'YYY' }];

    test('a Questionable starter lowers the chance about as expected', () => {
        const full = winChance([star(), rest], opp);
        const q = winChance([star({ playP: 0.71 }), rest], opp);
        // Without him the team is 100 vs 118; with him 120 vs 118. At 71% the chance is the mix of the two.
        const without = winChance([rest], opp);
        const expected = 0.71 * full + 0.29 * without;
        assert.ok(q < full - 3, `${q} should be clearly below ${full}`);
        assert.ok(Math.abs(q - expected) < 2, `${q} should be near ${expected.toFixed(1)}`);
    });
    test('playP 1 or none changes nothing (same seed, same answer)', () => {
        const a = winChance([star(), rest], opp);
        assert.equal(winChance([star({ playP: 1 }), rest], opp), a);
    });
    test('kicked off: a locked player counts in full whatever he carries', () => {
        // The callers send no playP once his game kicked off (playChance returns 1); a locked score is a fixed number.
        const locked = { mean: 20, stdDev: 0, pos: 'RB', team: 'AAA' };
        assert.equal(winChance([locked, rest], opp), winChance([{ ...locked, playP: 1 }, rest], opp));
    });
});

describe("S55's live week", () => {
    const base = { actual: null, shareLeft: 0, projected: 15 };
    test('a Questionable starter with a game to come carries playP; a settled one does not', () => {
        const d = liveDraws([{ id: 'a', ...base, playP: 0.71 }, { id: 'b', ...base, playP: 1 }, { id: 'c', ...base }]);
        assert.deepEqual(d.draws.map(x => x.playP), [0.71, undefined, undefined]);
    });
    test('his projected points count at the chance in the share still to play', () => {
        const q = liveDraws([{ id: 'a', ...base, playP: 0.5 }, { id: 'b', ...base }]);
        const full = liveDraws([{ id: 'a', ...base }, { id: 'b', ...base }]);
        assert.equal(full.share, 1);
        assert.equal(q.share, 1); // both still all to play: the share of what's planned is unchanged
    });
    test('once his game kicked off he has no playP', () => {
        const d = liveDraws([{ id: 'a', actual: 4, shareLeft: 0.5, projected: 15, playP: 1 }]);
        assert.equal(d.draws[0].playP, undefined);
    });
});
