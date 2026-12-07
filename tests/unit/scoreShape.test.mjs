// improvements Q4a: each player's simulated score is his floor plus a lognormal with the same mean and spread as his
// profile (js/mls/sim/stats.js scoreShape). sim/worker.js keeps its own copy of the draw (a classic worker can't
// import); this runs that copy, as the backtest does (docs/improvements/simulator-backtest/sim.mjs), and checks the two
// agree, that the draws keep the profile's mean and spread, and that nothing goes below the floor.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

import {
    drawScore, getProbabilityBeats, inverseStandardNormalCDF, scoreCDF, scoreQuantile, scoreShape, standardNormalCDF,
} from '../../js/mls/sim/stats.js';

const workerSrc = fs.readFileSync(new URL('../../js/mls/sim/worker.js', import.meta.url), 'utf8');
function loadWorker(random) {
    const ctx = { self: {}, Math: Object.create(Math, { random: { value: random } }), Object, Array, Number };
    vm.createContext(ctx);
    vm.runInContext(workerSrc, ctx);
    return ctx;
}
function seeded(seed = 1) {
    let s = seed >>> 0;
    return () => { s = (s * 1664525 + 1013904223) >>> 0; return (s + 0.5) / 4294967296; };
}
const normals = (n, random) => Array.from({ length: n }, () => {
    const u = random(), v = random();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
});
const meanSd = (xs) => {
    const m = xs.reduce((a, x) => a + x, 0) / xs.length;
    return [m, Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / (xs.length - 1))];
};

const minOf = (xs) => xs.reduce((a, x) => Math.min(a, x), Infinity);
const N = 200000;
const zs = normals(N, seeded(11));
const worker = loadWorker(seeded(3));

describe('scoreShape', () => {
    test('a positive mean: lognormal above the floor; a mean at or under the floor: the old normal; no spread: fixed', () => {
        assert.equal(scoreShape({ mean: 12, stdDev: 5 }).kind, 'lognormal');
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
                const w = worker.drawScore(p, z), s = drawScore(scoreShape(p), z);
                assert.ok(Math.abs(w - s) < 1e-9, `${JSON.stringify(p)} z ${z}: worker ${w}, stats ${s}`);
            }
        }
    });
});

describe('the draw (the worker\'s own copy)', () => {
    for (const p of [{ mean: 12, stdDev: 5 }, { mean: 5.7, stdDev: 4.2 }, { mean: 18, stdDev: 7 }, { mean: 3, stdDev: 4 }]) {
        test(`${p.mean} +/- ${p.stdDev}: the profile's mean and spread, within Monte Carlo error, never below 0`, () => {
            const xs = zs.map(z => worker.drawScore(p, z));
            const [m, sd] = meanSd(xs);
            // Standard error of the mean is sd / sqrt(N) (about 0.01 here); allow 5 of them. The spread of a skewed
            // curve converges more slowly, so 3%.
            assert.ok(Math.abs(m - p.mean) < 5 * p.stdDev / Math.sqrt(N), `mean ${m}`);
            assert.ok(Math.abs(sd / p.stdDev - 1) < 0.03, `sd ${sd}`);
            assert.ok(minOf(xs) >= 0);
        });
    }
    test('mid-game: never below his points so far, and the rest keeps its mean and spread', () => {
        const p = { mean: 9.5, stdDev: 3, floorAt: 6 };
        const xs = zs.map(z => worker.drawScore(p, z));
        assert.ok(minOf(xs) >= 6);
        const [m, sd] = meanSd(xs);
        assert.ok(Math.abs(m - 9.5) < 0.03, `mean ${m}`);
        assert.ok(Math.abs(sd / 3 - 1) < 0.03, `sd ${sd}`);
    });
    test('a projection of 0 or less keeps the old draw: normal, clipped at the floor', () => {
        for (const z of [-2, -0.5, 0, 0.5, 2]) {
            assert.equal(worker.drawScore({ mean: 0, stdDev: 4 }, z), Math.max(0, 4 * z));
            assert.equal(worker.drawScore({ mean: -2, stdDev: 3 }, z), Math.max(0, -2 + 3 * z));
        }
        // A mid-game player whose mean is his points so far (nothing left to project) can't go under them.
        assert.equal(worker.drawScore({ mean: 5, stdDev: 2, floorAt: 5 }, -1), 5);
    });
    test('the fat right tail: 3+ spreads over the mean about 1.6% of the time at a 60% spread (normal: 0.13%)', () => {
        const p = { mean: 10, stdDev: 6 };
        const share = zs.filter(z => worker.drawScore(p, z) > 28).length / N;
        assert.ok(share > 0.014 && share < 0.019, `share ${share}`);
        close(1 - scoreCDF(scoreShape(p), 28), 0.0164, 0.0005);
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

function close(actual, expected, eps) {
    assert.ok(Math.abs(actual - expected) < eps, `expected ${actual} to be within ${eps} of ${expected}`);
}

describe('the analytic helpers agree with the draw', () => {
    test('inverseStandardNormalCDF inverts standardNormalCDF', () => {
        for (const u of [1e-6, 0.001, 0.02, 0.1, 0.3, 0.5, 0.8, 0.975, 0.999]) close(standardNormalCDF(inverseStandardNormalCDF(u)), u, 2e-7 + u * 1e-6);
        close(inverseStandardNormalCDF(0.975), 1.959964, 1e-5);
    });
    test('scoreCDF matches the share of draws at or under a line; scoreQuantile inverts it', () => {
        for (const p of [{ mean: 12, stdDev: 5 }, { mean: 9.5, stdDev: 3, floorAt: 6 }, { mean: -1, stdDev: 3 }]) {
            const shape = scoreShape(p), xs = zs.map(z => drawScore(shape, z));
            for (const line of [2, 7, 10, 15, 25]) close(scoreCDF(shape, line), xs.filter(x => x <= line).length / N, 0.004);
            if (shape.kind === 'lognormal') for (const u of [0.05, 0.5, 0.9]) close(scoreCDF(shape, scoreQuantile(shape, u)), u, 1e-6);
        }
        assert.equal(scoreCDF(scoreShape({ mean: 9.5, stdDev: 3, floorAt: 6 }), 5.9), 0);
    });
    test('getProbabilityBeats matches a simulation of the two players', () => {
        const pairs = [[{ mean: 9, stdDev: 6 }, { mean: 13, stdDev: 6 }], [{ mean: 11, stdDev: 7 }, { mean: 12, stdDev: 5 }],
            [{ mean: 6, stdDev: 4 }, { mean: 14, stdDev: 7 }], [{ mean: 8, stdDev: 3, floorAt: 5 }, { mean: 7, stdDev: 4 }]];
        const other = normals(N, seeded(29));
        for (const [a, b] of pairs) {
            const sa = scoreShape(a), sb = scoreShape(b);
            let wins = 0;
            for (let i = 0; i < N; i++) if (drawScore(sa, zs[i]) > drawScore(sb, other[i])) wins++;
            close(getProbabilityBeats(a, b), 100 * wins / N, 0.4);
            close(getProbabilityBeats(a, b) + getProbabilityBeats(b, a), 100, 0.11);
        }
    });
});
