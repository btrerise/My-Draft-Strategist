// improvements Q4b: a Questionable starter counts at about 71% to play (Doubtful 7%) until his status is settled.
// playChance (sim/stats.js) decides the chance; the worker (sim/worker.js) draws it per run; S55's liveDraws carries it.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

import { PLAY_RATES, getProbabilityBeats, playChance } from '../../js/mls/sim/stats.js';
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

describe('getProbabilityBeats with playP', () => {
    const a = { mean: 15, stdDev: 5 }, b = { mean: 12, stdDev: 4 };
    const full = getProbabilityBeats(a, b);
    test('no playP, or 1: the same answer as before', () => {
        assert.equal(getProbabilityBeats({ ...a, playP: 1 }, b), full);
    });
    test('a Questionable bench player is worth less against a starter: about 71% of the full chance', () => {
        const q = getProbabilityBeats({ ...a, playP: 0.71 }, b);
        assert.ok(Math.abs(q - 0.71 * full) < 1.5, `${q} should be near ${(0.71 * full).toFixed(1)}`);
    });
    test('a Questionable starter makes the bench player likelier to win', () => {
        const q = getProbabilityBeats(a, { ...b, playP: 0.71 });
        assert.ok(Math.abs(q - (0.71 * full + 29)) < 1.5, `${q} should be near ${(0.71 * full + 29).toFixed(1)}`);
    });
    test('both ways round add to 100', () => {
        const x = { ...a, playP: 0.71 }, y = { ...b, playP: 0.07 };
        assert.ok(Math.abs(getProbabilityBeats(x, y) + getProbabilityBeats(y, x) - 100) < 0.2);
    });
    test('matches the worker: a simulation of the two with the same chances', () => {
        const rnd = seeded(9), N = 100000;
        const norm = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd());
        let wins = 0;
        for (let i = 0; i < N; i++) {
            const sa = rnd() < 0.71 ? Math.max(0, 15 + 5 * norm()) : 0, sb = rnd() < 0.07 ? Math.max(0, 12 + 4 * norm()) : 0;
            wins += sa > sb ? 1 : (sa === sb ? 0.5 : 0);
        }
        // The plain normal draw here against the model's skewed one: a few points of room.
        assert.ok(Math.abs(getProbabilityBeats({ ...a, playP: 0.71 }, { ...b, playP: 0.07 }) - 100 * wins / N) < 3);
    });
});
