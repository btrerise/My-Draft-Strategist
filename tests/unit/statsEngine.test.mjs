// Characterization tests for js/mls/sim/stats.js (lineup/statsEngine.js until 3F; refactor chunk 0B).
// These pin what the module does TODAY, including the odd bits listed in
// docs/refactor/LOG.md, so a later move can't change it unnoticed. If a test here fails after
// a pure move, the move changed behavior; if a deliberate fix changes it, update the test and
// say so in LOG.md.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import * as stats from '../../js/mls/sim/stats.js';
import {
    MIN_RELIABLE_GAMES, calculateMean, calculateStandardDeviation, standardNormalCDF, scoreCDF, scoreShape,
    gameShareLeft, getBoomBustRates, getProbabilityBeats, getPlayerVarianceProfile, shareLeftOf, steadySpread
} from '../../js/mls/sim/stats.js';

const close = (actual, expected, eps = 1e-9) =>
    assert.ok(Math.abs(actual - expected) < eps, `expected ${actual} to be within ${eps} of ${expected}`);

describe('exports', () => {
    test('public surface is unchanged', () => {
        assert.deepEqual(Object.keys(stats).sort(), [
            'FALLBACK_CV', 'MIN_RELIABLE_GAMES', 'PLAY_RATES', 'PRE_GRACE_MS', 'QB_LINK', 'RANGE_HIGH', 'RANGE_LOW', 'SKEW_SHARE', 'calculateMean', 'calculateStandardDeviation', 'canSimulate', 'drawScore', 'gameShareLeft',
            'getBoomBustRates', 'getPlayerVarianceProfile', 'getProbabilityBeats', 'inverseStandardNormalCDF', 'linkQbs', 'playChance',
            'playerRange', 'qbLinks', 'scoreCDF', 'scoreGap', 'scoreQuantile', 'scoreShape', 'shareLeftOf', 'standardNormalCDF', 'steadySpread'
        ]);
        assert.equal(MIN_RELIABLE_GAMES, 3);
    });
});

describe('calculateMean', () => {
    test('averages the scores', () => {
        assert.equal(calculateMean([10, 20, 30]), 20);
        close(calculateMean([14.2, 8.5, 22.1]), 14.933333333333332);
    });
    test('empty or missing input is 0', () => {
        assert.equal(calculateMean([]), 0);
        assert.equal(calculateMean(null), 0);
        assert.equal(calculateMean(undefined), 0);
    });
});

describe('calculateStandardDeviation', () => {
    test('is the SAMPLE standard deviation (n - 1)', () => {
        assert.equal(calculateStandardDeviation([10, 20, 30]), 10);
        close(calculateStandardDeviation([14.2, 8.5, 22.1, 3]), 8.16680271995514);
    });
    test('fewer than 2 scores is 0', () => {
        assert.equal(calculateStandardDeviation([12]), 0);
        assert.equal(calculateStandardDeviation([]), 0);
        assert.equal(calculateStandardDeviation(null), 0);
    });
});

describe('standardNormalCDF (A&S 7.1.26 erf approximation)', () => {
    test('known points', () => {
        // Not exactly 0.5: the approximation's coefficients sum to 0.999999999.
        assert.equal(standardNormalCDF(0), 0.5000000005);
        close(standardNormalCDF(1.96), 0.9750021738917761, 1e-12);
        close(standardNormalCDF(-1), 0.15865526383236372, 1e-12);
        close(standardNormalCDF(3), 0.9986500327186852, 1e-12);
    });
    test('symmetric around 0', () => {
        close(standardNormalCDF(-1.5) + standardNormalCDF(1.5), 1, 1e-8);
    });
});

describe('getPlayerVarianceProfile', () => {
    // floor / ceiling are the 16th and 84th percentiles of his skewed curve (Q4f; before: mean ± spread, e.g. 9-21 for 15 ± 6).
    // Q4d: every spread is blended with the typical one for his mean (own 6.83 -> 7.56, 4.8 -> 6.57, 6 -> 7.63 / 7.75, 9.81 -> 6.27; Q4g: his own games weigh n / (n + 12)).
    test('full sample: historical mean and steadied sample stdDev, rounded to 2 dp', () => {
        assert.deepEqual(getPlayerVarianceProfile([14.2, 8.5, 22.1]), {
            mean: 14.93, stdDev: 7.56, floor: 7.77, ceiling: 21.94,
            gamesPlayed: 3, usedFallback: false, usingProjection: false, isActual: false
        });
    });
    test('fewer than MIN_RELIABLE_GAMES: his own spread is at least 40% of the mean, then steadied', () => {
        assert.deepEqual(getPlayerVarianceProfile([12]), {
            mean: 12, stdDev: 6.57, floor: 5.77, ceiling: 18.1,
            gamesPlayed: 1, usedFallback: true, usingProjection: false, isActual: false
        });
    });
    test('projectedMean replaces the historical mean; fallback CV uses the projected mean', () => {
        assert.deepEqual(getPlayerVarianceProfile([12], { projectedMean: 15 }), {
            mean: 15, stdDev: 7.63, floor: 7.77, ceiling: 22.08,
            gamesPlayed: 1, usedFallback: true, usingProjection: true, isActual: false
        });
        assert.deepEqual(getPlayerVarianceProfile([], { projectedMean: 15 }), {
            mean: 15, stdDev: 7.75, floor: 7.65, ceiling: 22.19,
            gamesPlayed: 0, usedFallback: true, usingProjection: true, isActual: false
        });
    });
    test('projectedMean null is treated as "no projection"', () => {
        assert.equal(getPlayerVarianceProfile([10, 20, 30], { projectedMean: null }).usingProjection, false);
    });
    test('no games at all', () => {
        assert.deepEqual(getPlayerVarianceProfile(null), {
            mean: 0, stdDev: 0, floor: 0, ceiling: 0,
            gamesPlayed: 0, usedFallback: true, usingProjection: false, isActual: false
        });
    });
    test('actualScore short-circuits everything, stdDev 0', () => {
        assert.deepEqual(getPlayerVarianceProfile([10, 30], { actualScore: 17.456, projectedMean: 12 }), {
            mean: 17.46, stdDev: 0, floor: 17.46, ceiling: 17.46,
            gamesPlayed: 2, usedFallback: false, usingProjection: false, isActual: true
        });
        assert.equal(getPlayerVarianceProfile(null, { actualScore: 0 }).isActual, true);
    });
    test('floor is clamped at 0 (the clip at 0 pulls the 84th percentile in too)', () => {
        assert.deepEqual(getPlayerVarianceProfile([4, -2, 20, 1]), {
            mean: 5.75, stdDev: 6.27, floor: 0, ceiling: 11.57,
            gamesPlayed: 4, usedFallback: false, usingProjection: false, isActual: false
        });
    });
});

// Improvements Q4d: his own spread blended with 2.5 + 0.35 x his mean, his own weighing n / (n + 12) (Q4g; 6 before).
describe('steadySpread', () => {
    test('no games: the typical spread for his projection', () => {
        close(steadySpread(0, 0, 15), 7.75);
        close(steadySpread(99, 0, 4), 3.9);
    });
    test('many games: mostly his own', () => {
        assert.ok(Math.abs(steadySpread(3, 1200, 15) - 3) < 0.1);
        assert.ok(Math.abs(steadySpread(12, 1200, 15) - 12) < 0.1);
    });
    test('twelve games: halfway (as variances), from either side', () => {
        close(steadySpread(2, 12, 10), Math.sqrt((4 + 36) / 2));
        close(steadySpread(10, 12, 10), Math.sqrt((100 + 36) / 2));
    });
    test('a mean of 0 or less keeps his own spread, so a player with nothing known stays a plain 0', () => {
        assert.equal(steadySpread(3.96, 5, -1.8), 3.96);
        assert.equal(steadySpread(0, 0, 0), 0);
    });
    test('projected for almost nothing: at most twice his mean, so no jump between 0 and 0.1', () => {
        close(steadySpread(0, 0, 0.1), 0.2);
        close(steadySpread(0, 0, 1), 2);
        close(steadySpread(0, 0, 2), 3.2);
    });
    test('a WR and a TE: 1.3 times the typical spread, still at most twice his mean (Q4g)', () => {
        for (const pos of ['WR', 'TE']) { close(steadySpread(0, 0, 10, pos), 7.8); close(steadySpread(0, 0, 1, pos), 2); }
        for (const pos of ['QB', 'RB', 'K', 'DEF', undefined, null]) close(steadySpread(0, 0, 10, pos), 6);
    });
    // Measured over 2023-2025: 1,251 WR weeks projected 9 to 13 (10.9 on average) and 566 TE weeks projected 7 to 10 (8.5).
    // Before Q4g the app said 30.2% and 28.6% for these two.
    for (const [pos, projectedMean, weeks, busted] of [
        ['WR', 10.9, [4.1, 18.6, 9.3, 6.2, 21.4, 11.8, 3.5, 10.7, 14.2], 38.4],
        ['TE', 8.5, [3.1, 14.9, 6.4, 4.8, 16.2, 9.7, 2.4, 8.1, 11.3], 35.9]]) {
        test(`a typical ${pos}'s bust chance is near how often such players really bust (Q4g)`, () => {
            const { bustRate } = getBoomBustRates({ ...getPlayerVarianceProfile(weeks, { projectedMean, pos }), pos }, weeks);
            assert.ok(Math.abs(bustRate - busted) < 5, `bust ${bustRate}%, measured ${busted}%`);
        });
    }
    test('a WR mid-game: as wide as before kickoff with it all to play, hardly wider than others near the end (Q4g)', () => {
        const live = (shareLeft, pos) => getPlayerVarianceProfile([], { projectedMean: 10, actualScore: 8, shareLeft, pos }).stdDev;
        close(live(1, 'WR'), 7.8, 0.01);
        close(live(0.25, 'WR'), Math.sqrt(36 * 0.25 + (7.8 ** 2 - 36) * 0.0625), 0.01);
        assert.ok(live(0.05, 'WR') < live(0.05, 'RB') * 1.02, `${live(0.05, 'WR')} vs ${live(0.05, 'RB')}`);
    });
    test('everything that builds a profile passes his position, so he has one spread on every screen', () => {
        const calls = [];
        for (const f of fs.readdirSync(new URL('../../js/', import.meta.url), { recursive: true }).filter(f => f.endsWith('.js'))) {
            const src = fs.readFileSync(new URL(`../../js/${f}`, import.meta.url), 'utf8');
            for (const [, args] of src.matchAll(/getPlayerVarianceProfile\((\w[\w.]*, \{[^}]*\})/g)) calls.push([f, args]);
        }
        assert.ok(calls.length >= 9, `found ${calls.length}`);
        // The one without it is stats.js's own `plain`, the spread before a WR's or TE's extra width.
        assert.deepEqual(calls.filter(([, args]) => !/\bpos\b/.test(args)).map(([f]) => f), ['mls/sim/stats.js']);
    });
    test('a few alike weeks no longer read as a sure thing', () => {
        const weeks = [14.8, 15.1, 15.3, 14.9], profile = getPlayerVarianceProfile(weeks, { projectedMean: 15 });
        const { bustRate } = getBoomBustRates({ ...profile, pos: 'RB' }, weeks);
        assert.ok(bustRate > 5 && bustRate < 15, `bust ${bustRate}%`); // 0% on his own spread of 0.22
        assert.equal(profile.usedFallback, false);
    });
    test('a game under way: the steadied spread for the share left; a finished one: none', () => {
        const half = getPlayerVarianceProfile([10, 20, 30], { projectedMean: 20, actualScore: 9, shareLeft: 0.5 });
        close(half.stdDev, steadySpread(10, 3, 20) * Math.SQRT1_2, 0.01);
        assert.equal(getPlayerVarianceProfile([10, 20, 30], { actualScore: 9 }).stdDev, 0);
    });
});

describe('getBoomBustRates', () => {
    const wr = { mean: 15, stdDev: 6, pos: 'WR' };
    const blended = [5, 7.5, 20, 21, 8];

    test('isActual: every field null, tier "actual"', () => {
        assert.deepEqual(getBoomBustRates({ mean: 30, stdDev: 0, pos: 'QB', isActual: true }, []), {
            bustRate: null, boomRate: null, bustThreshold: null, boomThreshold: null, isEstimated: false, tier: 'actual'
        });
    });
    // Q4a: the model is the Simulator's skewed curve (an ex-Gaussian, same mean and spread). On the normal curve this
    // WR, 15 +/- 6, was Bust 10.6% / Boom 20.2%: the skew moves weight from both lines toward a typical week just under
    // his mean, and into rare big games well past the boom line.
    test('tier 1: projection uses the model (the Simulator\'s curve) even with plenty of games', () => {
        assert.deepEqual(getBoomBustRates({ ...wr, usingProjection: true }, [1, 2, 3, 4, 5]), {
            bustRate: 8.5, boomRate: 18, bustThreshold: 7.5, boomThreshold: 20, isEstimated: false, tier: 'projection'
        });
    });
    test('tier 2: week >= 5 and >= 3 current-season games counts this season only', () => {
        assert.deepEqual(getBoomBustRates(wr, blended, { currentWeek: 5, currentSeasonScores: [25, 3, 10] }), {
            bustRate: 33.3, boomRate: 33.3, bustThreshold: 7.5, boomThreshold: 20, isEstimated: false, tier: 'current-season'
        });
    });
    test('tier 2 gate: week 4, too few current games, or a non-number week all fall to tier 3', () => {
        const tier3 = { bustRate: 40, boomRate: 40, bustThreshold: 7.5, boomThreshold: 20, isEstimated: false, tier: 'blended' };
        assert.deepEqual(getBoomBustRates(wr, blended), tier3);
        assert.deepEqual(getBoomBustRates(wr, blended, { currentWeek: 4, currentSeasonScores: [25, 3, 10] }), tier3);
        assert.deepEqual(getBoomBustRates(wr, blended, { currentWeek: 6, currentSeasonScores: [25, 3] }), tier3);
        assert.deepEqual(getBoomBustRates(wr, blended, { currentWeek: '6', currentSeasonScores: [25, 3, 10] }), tier3);
    });
    // Refactor 9A: these were strict (exactly 20 was not a boom), pinned by 0B as CURRENT BEHAVIOR.
    test('tier 3 thresholds are inclusive for QB/RB/WR/TE: exactly 7.5 is a bust, exactly 20 is a boom', () => {
        // blended = [5, 7.5, 20, 21, 8]: 5 and 7.5 bust (<= 7.5), 20 and 21 boom (>= 20).
        const r = getBoomBustRates(wr, blended);
        assert.equal(r.bustRate, 40);
        assert.equal(r.boomRate, 40);
        // Same for QB at 24/12: a 24-point week is a boom, a 12-point week is a bust.
        assert.deepEqual(getBoomBustRates({ mean: 24, stdDev: 5, pos: 'QB' }, [24, 24, 12, 12]), {
            bustRate: 50, boomRate: 50, bustThreshold: 12, boomThreshold: 24, isEstimated: false, tier: 'blended'
        });
    });
    test('each position line: on it counts, a hundredth inside it does not', () => {
        const rates = (pos, scores) => {
            const r = getBoomBustRates({ mean: 12, stdDev: 5, pos }, scores);
            return [r.bustRate, r.boomRate];
        };
        assert.deepEqual(rates('QB', [12, 24, 12.01, 23.99]), [25, 25]);
        assert.deepEqual(rates('RB', [7, 20, 7.01, 19.99]), [25, 25]);
        assert.deepEqual(rates('WR', [7.5, 20, 7.51, 19.99]), [25, 25]);
        assert.deepEqual(rates('TE', [5.5, 15, 5.51, 14.99]), [25, 25]);
        // tier 2 (current season) uses the same test.
        const cur = getBoomBustRates({ mean: 12, stdDev: 5, pos: 'TE' }, [], { currentWeek: 6, currentSeasonScores: [5.5, 15, 10] });
        assert.deepEqual([cur.tier, cur.bustRate, cur.boomRate], ['current-season', 33.3, 33.3]);
    });
    // Refactor 9B follow-up: K/DEF lines were strict (9A), pinned by "K / DEF lines stay strict".
    test('K / DEF lines are inclusive since 9B; a player with no points is a bust, not a boom', () => {
        // mean 8: lines at 4 and 12, and exactly 4 / 12 count (was 0% / 0%).
        const k = getBoomBustRates({ mean: 8, stdDev: 3, pos: 'K' }, [4, 12, 8]);
        assert.deepEqual([k.bustRate, k.boomRate], [33.3, 33.3]);
        // A hundredth inside a line doesn't.
        const inside = getBoomBustRates({ mean: 8, stdDev: 3, pos: 'K' }, [4.01, 11.99, 8]);
        assert.deepEqual([inside.bustRate, inside.boomRate], [0, 0]);
        // mean 0: the lines come from the floor, 2 and 6. Before 9B both were 0, and strict made 0 neither.
        const def = getBoomBustRates({ mean: 0, stdDev: 2, pos: 'DEF' }, [0, 0, 0]);
        assert.deepEqual([def.bustThreshold, def.boomThreshold, def.bustRate, def.boomRate], [2, 6, 100, 0]);
        // The floor's lines count too: exactly 2 is a bust and exactly 6 a boom (was 0% / 0%).
        const onFloor = getBoomBustRates({ mean: 1, stdDev: 3, pos: 'DEF' }, [2, 6, 2, 6]);
        assert.deepEqual([onFloor.bustRate, onFloor.boomRate], [50, 50]);
    });
    // Refactor 9B: K/DEF lines are 0.5x and 1.5x of max(mean, 4). Before, a mean of zero or less put the
    // bust line on or above the boom line, so one week could count as both.
    test('K / DEF with a negative average: lines from the floor (2 / 6), never a bust and a boom at once', () => {
        // The simulator spec's Juliet DEF: weeks -7, 0, -4, 3, -1 (mean -1.8). Was 60% / 60% at lines -0.9 / -2.7.
        assert.deepEqual(getBoomBustRates({ mean: -1.8, stdDev: 3.96, pos: 'DEF' }, [-7, 0, -4, 3, -1]), {
            bustRate: 80, boomRate: 0, bustThreshold: 2, boomThreshold: 6, isEstimated: false, tier: 'blended'
        });
        // 9A's example, a mean of -2: was Bust 60% / Boom 80% at lines -1 / -3.
        const ex = getBoomBustRates({ mean: -2, stdDev: 1.5, pos: 'DEF' }, [-2, -2, -1, -4, 0]);
        assert.deepEqual([ex.bustRate, ex.boomRate], [100, 0]);
        // Too few games, so the model answers. Was 63.1% / 63.1%.
        assert.deepEqual(getBoomBustRates({ mean: -2, stdDev: 3, pos: 'DEF' }, []), {
            bustRate: 90.9, boomRate: 0.4, bustThreshold: 2, boomThreshold: 6, isEstimated: true, tier: 'model-fallback'
        });
    });
    test('K / DEF with an average of 0', () => {
        // Was 25% / 50% (lines both 0: -3 a bust; 1 and 7 booms).
        assert.deepEqual(getBoomBustRates({ mean: 0, stdDev: 4, pos: 'DEF' }, [0, 1, 7, -3]), {
            bustRate: 75, boomRate: 25, bustThreshold: 2, boomThreshold: 6, isEstimated: false, tier: 'blended'
        });
        // Model: was 50% / 50%.
        const m = getBoomBustRates({ mean: 0, stdDev: 4, pos: 'K' }, []);
        assert.deepEqual([m.bustRate, m.boomRate, m.bustThreshold, m.boomThreshold], [69.1, 6.7, 2, 6]);
    });
    test('K / DEF with a small positive average: lines no longer squeeze together', () => {
        // Mean 1: lines were 0.5 / 1.5 (45% / 45% in the model). 59.9% / 10.6% on the normal curve, before Q4a.
        const m = getBoomBustRates({ mean: 1, stdDev: 4, pos: 'DEF' }, []);
        assert.deepEqual([m.bustRate, m.boomRate, m.bustThreshold, m.boomThreshold], [63.9, 10.2, 2, 6]);
        // Counted: was 0% / 50% (2 and 6.5 above 1.5); 2 is on the bust line.
        const k = getBoomBustRates({ mean: 1, stdDev: 4, pos: 'K' }, [1, 2, 0.5, 6.5]);
        assert.deepEqual([k.bustRate, k.boomRate, k.bustThreshold, k.boomThreshold], [75, 25, 2, 6]);
        // Just under the floor: 3.99 gives the floor's lines (were 2 / 5.99).
        const under = getBoomBustRates({ mean: 3.99, stdDev: 2, pos: 'K' }, [1.9, 2, 6, 6.1]);
        assert.deepEqual([under.bustThreshold, under.boomThreshold, under.bustRate, under.boomRate], [2, 6, 50, 50]);
    });
    test('K / DEF averaging at least the floor keep their own lines (0.5x / 1.5x of the mean)', () => {
        // Exactly 4: the floor and the mean agree. 2 and 6 are on the lines, so they count.
        assert.deepEqual(getBoomBustRates({ mean: 4, stdDev: 2, pos: 'K' }, [1.9, 2, 6, 6.1]), {
            bustRate: 50, boomRate: 50, bustThreshold: 2, boomThreshold: 6, isEstimated: false, tier: 'blended'
        });
        assert.deepEqual(getBoomBustRates({ mean: 5, stdDev: 2, pos: 'DEF' }, [2.4, 2.5, 7.5, 7.6]), {
            bustRate: 50, boomRate: 50, bustThreshold: 2.5, boomThreshold: 7.5, isEstimated: false, tier: 'blended'
        });
        // Counted and modelled against 0.5x / 1.5x of the mean itself, for a range of means at or above 4.
        // The floor doesn't move these lines; only weeks exactly on a line changed (inclusive since 9B).
        const scores = [-3, 0, 1.5, 2, 3.1, 4.4, 6, 6.6, 9, 12, 15.2, 21];
        const pct = n => Number((n / scores.length * 100).toFixed(1));
        for (const mean of [4, 4.5, 5, 6.93, 8, 12.67]) {
            for (const pos of ['K', 'DEF']) {
                const counted = getBoomBustRates({ mean, stdDev: 3, pos }, scores);
                assert.deepEqual([counted.bustRate, counted.boomRate], [
                    pct(scores.filter(x => x <= mean * 0.5).length), pct(scores.filter(x => x >= mean * 1.5).length)
                ], `mean ${mean} ${pos}`);
                const model = getBoomBustRates({ mean, stdDev: 3, pos }, []);
                assert.deepEqual([model.bustRate, model.boomRate, model.bustThreshold, model.boomThreshold], [
                    Number((scoreCDF(scoreShape({ mean, stdDev: 3 }), mean * 0.5) * 100).toFixed(1)),
                    Number(((1 - scoreCDF(scoreShape({ mean, stdDev: 3 }), mean * 1.5)) * 100).toFixed(1)),
                    Number((mean * 0.5).toFixed(2)), Number((mean * 1.5).toFixed(2))
                ], `model mean ${mean} ${pos}`);
            }
        }
    });
    test('K / DEF: no average gives a week that is both a bust and a boom', () => {
        for (let mean = -10; mean <= 12; mean += 0.25) {
            const r = getBoomBustRates({ mean, stdDev: 0, pos: 'DEF' }, []);
            assert.ok(r.bustThreshold < r.boomThreshold, `mean ${mean}`);
            for (let s = -15; s <= 25; s += 0.5) {
                const one = getBoomBustRates({ mean, stdDev: 4, pos: 'DEF' }, [s, s, s]);
                assert.ok(!(one.bustRate === 100 && one.boomRate === 100), `mean ${mean}, week ${s}`);
            }
        }
    });
    test('tier 4: too little blended data falls back to the model, flagged isEstimated', () => {
        assert.deepEqual(getBoomBustRates(wr, [5, 20]), {
            bustRate: 8.5, boomRate: 18, // 10.6 / 20.2 on the normal curve, before Q4a
            bustThreshold: 7.5, boomThreshold: 20, isEstimated: true, tier: 'model-fallback'
        });
    });
    test('position thresholds: QB 24/12, RB 20/7, WR 20/7.5, TE 15/5.5', () => {
        const t = pos => {
            const r = getBoomBustRates({ mean: 10, stdDev: 3, pos }, [10, 10, 10]);
            return [r.boomThreshold, r.bustThreshold];
        };
        assert.deepEqual(t('QB'), [24, 12]);
        assert.deepEqual(t('RB'), [20, 7]);
        assert.deepEqual(t('WR'), [20, 7.5]);
        assert.deepEqual(t('TE'), [15, 5.5]);
    });
    test('K / DEF (and any unknown pos): thresholds relative to max(own mean, 4), 0.5x and 1.5x by default', () => {
        // 4 is on the bust line (counts since 9B; was 25%).
        assert.deepEqual(getBoomBustRates({ mean: 8, stdDev: 3, pos: 'K' }, [4, 8, 12.5, 3.9]), {
            bustRate: 50, boomRate: 25, bustThreshold: 4, boomThreshold: 12, isEstimated: false, tier: 'blended'
        });
        assert.deepEqual(getBoomBustRates({ mean: 8, stdDev: 3, pos: 'DEF' }, [4, 8, 12.5, 3.9], { bustMultiplier: 0.25, boomMultiplier: 2 }), {
            bustRate: 0, boomRate: 0, bustThreshold: 2, boomThreshold: 16, isEstimated: false, tier: 'blended'
        });
        const unknown = getBoomBustRates({ mean: 10, stdDev: 3, pos: 'LB' }, [10, 10, 10]);
        assert.deepEqual([unknown.bustThreshold, unknown.boomThreshold], [5, 15]);
        // 9B: the floor applies to unknown positions too, and the multipliers apply to the floor.
        const lowUnknown = getBoomBustRates({ mean: 1, stdDev: 3, pos: 'LB' }, [1, 1, 1]);
        assert.deepEqual([lowUnknown.bustThreshold, lowUnknown.boomThreshold], [2, 6]);
        const custom = getBoomBustRates({ mean: 0, stdDev: 2, pos: 'DEF' }, [0, 0, 0], { bustMultiplier: 0.25, boomMultiplier: 2 });
        assert.deepEqual([custom.bustThreshold, custom.boomThreshold, custom.bustRate, custom.boomRate], [1, 8, 100, 0]);
    });
    test('multipliers do not affect positions with fixed thresholds', () => {
        const r = getBoomBustRates(wr, blended, { bustMultiplier: 0.1, boomMultiplier: 9 });
        assert.deepEqual([r.bustThreshold, r.boomThreshold], [7.5, 20]);
    });
    test('stdDev 0 in the model: all-or-nothing; on the line counts for every position', () => {
        assert.deepEqual(getBoomBustRates({ mean: 8, stdDev: 0, pos: 'K' }, []), {
            bustRate: 0, boomRate: 0, bustThreshold: 4, boomThreshold: 12, isEstimated: true, tier: 'model-fallback'
        });
        assert.deepEqual(getBoomBustRates({ mean: 30, stdDev: 0, pos: 'QB' }, []), {
            bustRate: 0, boomRate: 100, bustThreshold: 12, boomThreshold: 24, isEstimated: true, tier: 'model-fallback'
        });
        assert.equal(getBoomBustRates({ mean: 5, stdDev: 0, pos: 'RB' }, []).bustRate, 100);
        // Refactor 9A: exactly on the line counts (both were 0 before).
        assert.equal(getBoomBustRates({ mean: 20, stdDev: 0, pos: 'RB' }, []).boomRate, 100);
        assert.equal(getBoomBustRates({ mean: 7, stdDev: 0, pos: 'RB' }, []).bustRate, 100);
        // No data at all for a kicker: mean 0, stdDev 0. 9B: the floor's lines (2 / 6) make 0 a bust
        // (was neither, at lines 0 / 0).
        const k0 = getBoomBustRates({ mean: 0, stdDev: 0, pos: 'K' }, []);
        assert.deepEqual([k0.bustRate, k0.boomRate, k0.bustThreshold, k0.boomThreshold], [100, 0, 2, 6]);
        // A negative mean with no spread: a bust, never a boom (was 0 / 100 at lines -1 / -3).
        const dNeg = getBoomBustRates({ mean: -2, stdDev: 0, pos: 'DEF' }, []);
        assert.deepEqual([dNeg.bustRate, dNeg.boomRate], [100, 0]);
        // A K exactly on its own line counts since 9B (was 0): mean 8 -> lines 4 / 12 never equal 8,
        // so move one line to the mean with a multiplier of 1.
        const kBust = getBoomBustRates({ mean: 8, stdDev: 0, pos: 'K' }, [], { bustMultiplier: 1 });
        assert.deepEqual([kBust.bustRate, kBust.boomRate], [100, 0]);
        const kBoom = getBoomBustRates({ mean: 8, stdDev: 0, pos: 'K' }, [], { boomMultiplier: 1 });
        assert.deepEqual([kBoom.bustRate, kBoom.boomRate], [0, 100]);
        // The no-data kicker sits below the floor's bust line (2), not on it; one at exactly 2 counts too.
        const k2 = getBoomBustRates({ mean: 2, stdDev: 0, pos: 'K' }, []);
        assert.deepEqual([k2.bustRate, k2.boomRate, k2.bustThreshold], [100, 0, 2]);
    });
});

describe('getProbabilityBeats', () => {
    // Q4a: both on the Simulator's skewed curve. On the normal curve these were 68 / 50 / 32. Equal means no longer
    // make it exactly 50: the wider player's typical week sits further under his mean, so the steadier one wins a
    // little more often.
    test('on the Simulator\'s curve, rounded to 1 dp; A and B always add to 100', () => {
        assert.equal(getProbabilityBeats({ mean: 15, stdDev: 5 }, { mean: 12, stdDev: 4 }), 68.5);
        assert.equal(getProbabilityBeats({ mean: 10, stdDev: 3 }, { mean: 10, stdDev: 4 }), 51);
        assert.equal(getProbabilityBeats({ mean: 12, stdDev: 4 }, { mean: 15, stdDev: 5 }), 31.5);
        assert.equal(getProbabilityBeats({ mean: 9, stdDev: 6 }, { mean: 9, stdDev: 6 }), 50);
    });
    test('one side fixed (his game is over): exact, from the other side\'s curve', () => {
        const live = { mean: 12, stdDev: 6 };
        const p = Number(((1 - scoreCDF(scoreShape(live), 10)) * 100).toFixed(1));
        assert.equal(getProbabilityBeats(live, { mean: 10, stdDev: 0 }), p);
        assert.equal(getProbabilityBeats({ mean: 10, stdDev: 0 }, live), Number((100 - p).toFixed(1)));
    });
    test('no variance on either side: 100 / 0 / 50', () => {
        assert.equal(getProbabilityBeats({ mean: 11, stdDev: 0 }, { mean: 10, stdDev: 0 }), 100);
        assert.equal(getProbabilityBeats({ mean: 9, stdDev: 0 }, { mean: 10, stdDev: 0 }), 0);
        assert.equal(getProbabilityBeats({ mean: 10, stdDev: 0 }, { mean: 10, stdDev: 0 }), 50);
    });
});

// Improvements S21, round 12: a player mid-game is his points so far plus the rest of his game, not a final score.
describe('a game still being played', () => {
    // Owner's report (2026-12-20): at 4:28 pm ET Lamb, Bowers and Javonte Williams read "Final, 0 pts (actual)" in the
    // Simulator. Their 4:25 games had passed kickoff on the clock while Sleeper's feed (last read under 2 minutes
    // before) still said pre_game, and only 'in' counted as still being played.
    test('shareLeftOf: a kicked-off game the feed still shows as not started has all of it left, not none', () => {
        const kick = Date.parse('2026-12-20T21:25:00Z'), at = (min) => kick + min * 60000;
        assert.equal(shareLeftOf({ state: 'pre', left: 1 }, '2026-12-20T21:25:00Z', at(3)), 1);
        assert.equal(shareLeftOf({ state: 'pre' }, kick, at(30)), 1);
        // A 'pre' long after kickoff is a feed that stopped refreshing, and no entry one that didn't load: the time since
        // kickoff says about how much is left (R1), none once the game must be over.
        close(shareLeftOf({ state: 'pre', left: 1 }, kick, at(39)), 0.8);
        close(shareLeftOf(undefined, '2026-12-20T21:25:00Z', at(97.5)), 0.5);
        assert.equal(shareLeftOf(undefined, kick, at(195)), 0);
        assert.equal(shareLeftOf({ state: 'pre', left: 1 }, kick, at(300)), 0);
        assert.equal(shareLeftOf(undefined, kick, at(-5)), 0);
        assert.equal(shareLeftOf({ state: 'pre', left: 1 }, null, at(3)), 0);
        assert.equal(shareLeftOf({ state: 'in', left: 0.25 }, kick, at(200)), 0.25);
        assert.equal(shareLeftOf({ state: 'in' }), 0.5);
        assert.equal(shareLeftOf({ state: 'post', left: 0 }, kick, at(3)), 0);
        assert.equal(shareLeftOf(null, null, at(3)), 0);
        // What the Simulator then shows: in progress on his 0 so far, not Final.
        const prof = getPlayerVarianceProfile([10, 14, 8, 12], { projectedMean: 12, actualScore: 0, shareLeft: shareLeftOf({ state: 'pre', left: 1 }, kick, at(3)) });
        assert.equal(prof.isActual, false);
        assert.equal(prof.inProgress, true);
    });

    test('gameShareLeft: before 1, final 0, in between from the quarter and clock', () => {
        const st = (state, period, clock) => ({ type: { state }, period, clock });
        assert.equal(gameShareLeft(st('pre')), 1);
        assert.equal(gameShareLeft(st('post', 4, 0)), 0);
        assert.equal(gameShareLeft(st('in', 1, 900)), 1);
        assert.equal(gameShareLeft(st('in', 2, 0)), 0.5); // halftime
        assert.equal(gameShareLeft(st('in', 4, 450)), 0.125);
        close(gameShareLeft(st('in', 5, 300)), 300 / 3600); // overtime
        close(gameShareLeft(st('in', 5)), 300 / 3600); // overtime, no clock: half of it (R1), not half a game
        assert.equal(gameShareLeft(st('in')), 0.5); // no clock
        assert.equal(gameShareLeft(null), 1);
    });
    test('shareLeft: points so far plus the rest, spread by the square root of the share', () => {
        const full = getPlayerVarianceProfile([10, 30, 20], { projectedMean: 16 });
        const p = getPlayerVarianceProfile([10, 30, 20], { projectedMean: 16, actualScore: 3, shareLeft: 0.25 });
        assert.equal(p.mean, 7); // 3 + 16 x 0.25
        close(p.stdDev, Number((full.stdDev * 0.5).toFixed(2)));
        assert.equal(p.floorAt, 3);
        assert.equal(p.isActual, false);
        assert.equal(p.inProgress, true);
        assert.equal(p.usingProjection, true);
        assert.equal(p.actualSoFar, 3);
        // shareLeft 0 (the game is final, or no clock asked): the fixed actual score, as before.
        assert.deepEqual(getPlayerVarianceProfile([10, 30], { actualScore: 3, shareLeft: 0 }), getPlayerVarianceProfile([10, 30], { actualScore: 3 }));
    });
});

// Q4c: a starter with no game history but a projection counts at his projection, with the fallback spread.
describe('canSimulate (players with no game history)', () => {
    test('history, or a projection, or a result this week: counts; none of the three: left out', () => {
        assert.equal(stats.canSimulate([10], {}), true);
        assert.equal(stats.canSimulate([], { projectedMean: 12.4 }), true);
        assert.equal(stats.canSimulate([], { projectedMean: 0 }), true);
        assert.equal(stats.canSimulate([], { actualScore: 31 }), true);
        assert.equal(stats.canSimulate([], {}), false);
        assert.equal(stats.canSimulate(undefined, { projectedMean: null }), false);
    });
    test('a projected rookie gets his projection with the typical spread for it (Q4d; 40% of it before)', () => {
        const p = getPlayerVarianceProfile([], { projectedMean: 15 });
        assert.equal(p.mean, 15);
        assert.equal(p.stdDev, 7.75);
        assert.equal(p.usedFallback, true);
    });
});

// Bug, Dec 20 2026: a starter left out of the Simulator's side. scoreGap checks a side's points so far against Sleeper's.
describe('scoreGap', () => {
    const entry = { players_points: { a: 15.6, b: 20.15, c: 0, d: 0 } };
    test('agrees when every starter with points is counted', () => {
        assert.equal(stats.scoreGap([{ id: 'a', actualScore: 15.6 }, { id: 'b', actualScore: 20.15 }, { id: 'c', actualScore: null }], entry, ['a', 'b', 'c', 'd']), null);
    });
    test('names a starter left out, or counted without his points', () => {
        assert.deepEqual(stats.scoreGap([{ id: 'b', actualScore: 20.15 }, { id: 'c', actualScore: null }], entry, ['a', 'b', 'c', 'd']),
            { sim: 20.15, sleeper: 35.75, missing: [{ id: 'a', points: 15.6 }] });
        assert.deepEqual(stats.scoreGap([{ id: 'a', actualScore: null }, { id: 'b', actualScore: 20.15 }], entry, ['a', 'b']).missing, [{ id: 'a', points: 15.6 }]);
    });
    test('no matchup data: nothing to compare', () => {
        assert.equal(stats.scoreGap([{ id: 'a', actualScore: null }], {}, ['a']), null);
    });
});
