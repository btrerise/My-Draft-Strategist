// improvements Q4a: each player's simulated score is an ex-Gaussian with his profile's mean and spread, clipped at his
// floor (js/mls/sim/stats.js scoreShape). sim/worker.js keeps its own copy of the draw (a classic worker can't import);
// this runs that copy, as the backtest does (docs/improvements/simulator-backtest/sim.mjs), and checks the two agree,
// that the draws keep the profile's mean and spread, that nothing goes below the floor, and that the analytic helpers
// (Boom/Bust's CDF, the Final Window's quantile, bench-vs-starter) describe the same draws.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

import {
    SKEW_SHARE, drawScore, getProbabilityBeats, inverseStandardNormalCDF, scoreCDF, scoreQuantile, scoreShape, standardNormalCDF,
} from '../../js/mls/sim/stats.js';

function seeded(seed = 1) {
    let s = seed >>> 0;
    return () => { s = (s * 1664525 + 1013904223) >>> 0; return (s + 0.5) / 4294967296; };
}
const workerSrc = fs.readFileSync(new URL('../../js/mls/sim/worker.js', import.meta.url), 'utf8');
function loadWorker(random) {
    const ctx = { self: {}, Math: Object.create(Math, { random: { value: random } }), Object, Array, Number };
    vm.createContext(ctx);
    vm.runInContext(workerSrc, ctx);
    return ctx;
}
const close = (actual, expected, eps) => assert.ok(Math.abs(actual - expected) < eps, `expected ${actual} to be within ${eps} of ${expected}`);
const minOf = (xs) => xs.reduce((a, x) => Math.min(a, x), Infinity);
const meanSd = (xs) => {
    const m = xs.reduce((a, x) => a + x, 0) / xs.length;
    return [m, Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / (xs.length - 1))];
};

const N = 200000;
const rnd = seeded(11);
const zs = Array.from({ length: N }, () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd()));
const es = Array.from({ length: N }, () => -Math.log(rnd()));
const worker = loadWorker(seeded(3));
const draws = (p) => zs.map((z, i) => worker.drawScore(p, z, es[i]));

describe('scoreShape', () => {
    test('a mean above the floor: the ex-Gaussian; at or under it: the old normal; no spread: fixed', () => {
        assert.equal(SKEW_SHARE, 0.7);
        assert.equal(scoreShape({ mean: 12, stdDev: 5 }).kind, 'exgauss');
        assert.equal(scoreShape({ mean: 12, stdDev: 5, floorAt: 7 }).floor, 7);
        assert.equal(scoreShape({ mean: 0, stdDev: 4 }).kind, 'normal');
        assert.equal(scoreShape({ mean: -2, stdDev: 3 }).kind, 'normal');
        assert.deepEqual(scoreShape({ mean: 9, stdDev: 0 }), { kind: 'fixed', value: 9 });
    });
    test('the worker\'s draw is the same function as stats.js\'s', () => {
        const profiles = [{ mean: 12, stdDev: 5 }, { mean: 4, stdDev: 6 }, { mean: 30, stdDev: 3 }, { mean: 9.5, stdDev: 3, floorAt: 6 },
            { mean: 0, stdDev: 4 }, { mean: -2, stdDev: 3 }, { mean: 5, stdDev: 2, floorAt: 5 }];
        for (const p of profiles) {
            for (const z of [-4, -1.5, -0.3, 0, 0.7, 2, 3.5]) {
                for (const e of [0.01, 0.5, 1, 2.5, 6]) {
                    const w = worker.drawScore(p, z, e), s = drawScore(scoreShape(p), z, e);
                    assert.ok(Math.abs(w - s) < 1e-9, `${JSON.stringify(p)} z ${z} e ${e}: worker ${w}, stats ${s}`);
                }
            }
        }
    });
});

describe('the draw (the worker\'s own copy)', () => {
    // Spreads up to about half the mean, where the floor at 0 clips almost nothing: the profile's mean and spread.
    for (const p of [{ mean: 12, stdDev: 5 }, { mean: 18, stdDev: 7 }, { mean: 25, stdDev: 6 }]) {
        test(`${p.mean} +/- ${p.stdDev}: the profile's mean and spread, within Monte Carlo error`, () => {
            const [m, sd] = meanSd(draws(p));
            // Standard error of the mean is sd / sqrt(N); allow 5 of them. The spread of a skewed curve converges more
            // slowly, so 2%.
            close(m, p.mean, 5 * p.stdDev / Math.sqrt(N));
            close(sd / p.stdDev, 1, 0.02);
        });
    }
    test('never below 0; a wide spread is clipped there as the normal draw always was, lifting the mean less', () => {
        for (const p of [{ mean: 5.7, stdDev: 4.2 }, { mean: 3, stdDev: 4 }]) {
            const xs = draws(p);
            assert.ok(minOf(xs) >= 0);
            const [m] = meanSd(xs);
            // The old normal draw clipped at 0 averaged mean * Phi(mean/sd) + sd * phi(mean/sd): 5.94 and 3.52 here.
            const k = p.mean / p.stdDev, clippedNormal = p.mean * standardNormalCDF(k) + p.stdDev * Math.exp(-k * k / 2) / Math.sqrt(2 * Math.PI);
            assert.ok(m >= p.mean - 0.05 && m < clippedNormal, `mean ${m}, clipped normal ${clippedNormal}`);
        }
    });
    test('mid-game: never below his points so far, and the rest keeps its mean and spread', () => {
        const xs = draws({ mean: 9.5, stdDev: 1.5, floorAt: 6 });
        assert.ok(minOf(xs) >= 6);
        const [m, sd] = meanSd(xs);
        close(m, 9.5, 0.03);
        close(sd / 1.5, 1, 0.02);
    });
    test('a projection of 0 or less keeps the old draw: normal, clipped at the floor', () => {
        for (const z of [-2, -0.5, 0, 0.5, 2]) {
            assert.equal(worker.drawScore({ mean: 0, stdDev: 4 }, z, 3), Math.max(0, 4 * z));
            assert.equal(worker.drawScore({ mean: -2, stdDev: 3 }, z, 3), Math.max(0, -2 + 3 * z));
        }
        // A mid-game player whose mean is his points so far (nothing left to project) can't go under them.
        assert.equal(worker.drawScore({ mean: 5, stdDev: 2, floorAt: 5 }, -1, 1), 5);
    });
    test('both tails: big games 3+ spreads over the mean (a normal curve: 0.13%) and real duds both stay possible', () => {
        const p = { mean: 10, stdDev: 4 };
        const xs = draws(p);
        const over = xs.filter(x => x > 22).length / N, under = xs.filter(x => x < 2.5).length / N;
        close(over, 1 - scoreCDF(scoreShape(p), 22), 0.0015);
        assert.ok(over > 0.007 && over < 0.012, `over ${over}`);
        // A quarter of his mean: about 1 week in 150 here (a normal curve: 1 in 33; a lognormal: 1 in 200,000).
        close(under, scoreCDF(scoreShape(p), 2.5), 0.001);
        assert.ok(under > 0.003, `under ${under}`);
    });
    test('the whole worker still answers, and a lineup of locked-in scores is certain', () => {
        let out;
        worker.self.postMessage = (d) => { out = d; };
        worker.self.onmessage({ data: { team1: [{ mean: 20, stdDev: 0 }], team2: [{ mean: 3, stdDev: 2 }, { mean: 4, stdDev: 2, floorAt: 2 }], iterations: 2000 } });
        assert.equal(out.iterations, 2000);
        assert.ok(out.team1WinProb > 98 && out.team1WinProb <= 100);
        worker.self.onmessage({ data: { team1: [{ mean: 20, stdDev: 0 }], team2: [{ mean: 19.9, stdDev: 0 }], iterations: 100 } });
        assert.equal(out.team1WinProb, 100);
    });
});

describe('the analytic helpers agree with the draw', () => {
    test('inverseStandardNormalCDF inverts standardNormalCDF', () => {
        for (const u of [1e-6, 0.001, 0.02, 0.1, 0.3, 0.5, 0.8, 0.975, 0.999]) close(standardNormalCDF(inverseStandardNormalCDF(u)), u, 2e-7 + u * 1e-6);
        close(inverseStandardNormalCDF(0.975), 1.959964, 1e-5);
    });
    test('scoreCDF matches the share of draws at or under a line; scoreQuantile inverts it', () => {
        for (const p of [{ mean: 12, stdDev: 5 }, { mean: 9.5, stdDev: 3, floorAt: 6 }, { mean: -1, stdDev: 3 }, { mean: 3, stdDev: 4 }]) {
            const shape = scoreShape(p), xs = zs.map((z, i) => drawScore(shape, z, es[i]));
            for (const line of [0, 2, 7, 10, 15, 25, 40]) close(scoreCDF(shape, line), xs.filter(x => x <= line).length / N, 0.004);
            for (const u of [0.05, 0.5, 0.9, 0.999]) {
                const q = scoreQuantile(shape, u);
                if (q > shape.floor) close(scoreCDF(shape, q), u, 1e-6);
            }
        }
        assert.equal(scoreCDF(scoreShape({ mean: 9.5, stdDev: 3, floorAt: 6 }), 5.9), 0);
        // Far tails stay between 0 and 1 and keep their order (the CDF multiplies a big exponential by a tiny tail).
        const s = scoreShape({ mean: 30, stdDev: 2 });
        let prev = 0;
        for (let x = 0; x <= 80; x += 0.5) { const c = scoreCDF(s, x); assert.ok(c >= prev - 1e-12 && c <= 1, `x ${x}: ${c}`); prev = c; }
    });
    test('getProbabilityBeats matches a simulation of the two players, and both ways add to 100', () => {
        const pairs = [[{ mean: 9, stdDev: 6 }, { mean: 13, stdDev: 6 }], [{ mean: 11, stdDev: 7 }, { mean: 12, stdDev: 5 }],
            [{ mean: 6, stdDev: 4 }, { mean: 14, stdDev: 7 }], [{ mean: 8, stdDev: 3, floorAt: 5 }, { mean: 7, stdDev: 4 }]];
        const r2 = seeded(29);
        const z2 = zs.map(() => Math.sqrt(-2 * Math.log(r2())) * Math.cos(2 * Math.PI * r2())), e2 = zs.map(() => -Math.log(r2()));
        for (const [a, b] of pairs) {
            const sa = scoreShape(a), sb = scoreShape(b);
            let wins = 0;
            for (let i = 0; i < N; i++) {
                const x = drawScore(sa, zs[i], es[i]), y = drawScore(sb, z2[i], e2[i]);
                wins += x > y ? 1 : (x === y ? 0.5 : 0);
            }
            close(getProbabilityBeats(a, b), 100 * wins / N, 0.4);
            close(getProbabilityBeats(a, b) + getProbabilityBeats(b, a), 100, 0.11);
        }
    });
});
