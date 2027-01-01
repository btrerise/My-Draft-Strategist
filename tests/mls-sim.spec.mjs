// MLS matchup simulator with a fixed seed (refactor 3F, which moved lineup/monteCarloUi.js,
// statsEngine.js and worker.js to js/mls/sim/). Characterization: it pins today's numbers.
// The smoke test's simulator run stops at "Not enough roster data" with the fixture league, so
// this is the test that actually reaches the Web Worker. Math.random is replaced by a seeded
// generator in the page and, by rewriting the worker script on its way in, in the worker. A
// failure after a pure move means the move changed the simulation.
import { test, expect } from '@playwright/test';
import { preparePage, expectClean, seedSimRandom } from './helpers.mjs';

test('matchup simulator gives the same results for a fixed seed', async ({ page }) => {
    const state = await preparePage(page);
    const workerUrls = await seedSimRandom(page);
    await page.goto('/lineup/');
    await page.waitForLoadState('networkidle');

    const { text, raw } = await page.evaluate(async () => {
        // Same URL as the page's own import, so this is the app's module and its worker.
        const ui = await import('/js/mls/sim/ui.js');
        const mk = (name, pos, base, n, extra = {}) => ({
            name, pos, team: 'KC',
            weeklyScores: Array.from({ length: n }, (_, i) => base + ((i * 7) % 11) - 5),
            currentSeasonScores: Array.from({ length: Math.min(n, 2) }, (_, i) => base + i),
            ...extra,
        });
        // Refactor 9B: a kicker and a defense per team. India K and Lima K are typical; Juliet DEF
        // averages below zero (weeks -7, 0, -4, 3, -1); Kilo DEF averages 1.5 from two games, so the model answers.
        const t1 = [mk('Alpha QB', 'QB', 22, 9), mk('Bravo RB', 'RB', 14, 6, { projectedMean: 16.5 }), mk('Charlie WR', 'WR', 12, 2), mk('Delta TE', 'TE', 8, 12, { actualScore: 11.2 }),
            mk('India K', 'K', 8, 6), mk('Juliet DEF', 'DEF', -2, 5)];
        const t2 = [mk('Echo QB', 'QB', 20, 8), mk('Fox RB', 'RB', 15, 10), mk('Golf WR', 'WR', 13, 1, { projectedMean: 9 }), mk('Hotel TE', 'TE', 7, 0),
            mk('Kilo DEF', 'DEF', 3, 2), mk('Lima K', 'K', 9, 10)];
        ui.runMatchupSimulation(t1, t2, {
            lineupDiffersFromSleeper: true, currentWeek: 2,
            benchInsights: [{ benchName: 'Bench Guy', benchPos: 'WR', starterName: 'Charlie WR', starterPos: 'WR', benchWinPct: 0.55 }],
            waiverInsights: [{ faName: 'FA Guy', faPos: 'RB', starterName: 'Bravo RB', starterPos: 'RB', faWinPct: 0.61 }],
            waiverInsightsStatus: { checkedCount: 3, positions: ['RB', 'WR'], noRankings: false, failed: false },
        });
        const el = document.getElementById('monte-carlo-results');
        for (let i = 0; i < 200 && !el.querySelector('.simulation-card'); i++) await new Promise(r => setTimeout(r, 50));
        // A fresh worker, straight from the worker file, without the UI module in between.
        const raw = await new Promise((resolve) => {
            const w = new Worker('/js/mls/sim/worker.js');
            w.onmessage = (e) => { resolve(e.data); w.terminate(); };
            w.postMessage({
                team1: [{ name: 'A', pos: 'QB', mean: 20, stdDev: 6 }, { name: 'B', pos: 'RB', mean: 12, stdDev: 5, isActual: true }],
                team2: [{ name: 'C', pos: 'QB', mean: 18, stdDev: 7 }],
                iterations: 5000, fallbackCount: 1, projectionCount: 0, actualCount: 1,
            });
        });
        return { text: el.textContent.replace(/ /g, ' ').replace(/\s+/g, ' '), raw };
    });

    expect(workerUrls).toEqual(['/js/mls/sim/worker.js', '/js/mls/sim/worker.js']);
    // Improvements Q4e: a QB linked to his own NFL team's receivers on either side; both lineups here share one NFL team,
    // so the two scores rise together and the favorite gains (was 85.26% / 14.74%).
    // Improvements Q4a: each player drawn on the skewed curve, and Boom/Bust from it (was 84.77% / 15.23%; Bravo RB
    // 0.5% / 17%, Charlie WR 27.2% / 2.7%, Golf WR 33.8% / 0.1%, Kilo DEF 54% / 18.2% on the normal curve).
    // Improvements Q4d: each spread blended with the typical one for his projection or average (was 86.74% / 13.26%; Bravo RB
    // 0.1% / 15.3%, Charlie WR 27.7% / 4%, Golf WR 35.5% / 0.8%, Kilo DEF 57.9% / 16.3%, and narrower ranges). These fixtures'
    // few games sit close together, so they move more than real players do.
    // Improvements Q4g: a WR's and a TE's typical spread 1.3 times as wide, and his own games weighing less (was 79.77% / 20.23%;
    // Charlie WR 31.6% / 6.2%, Golf WR 41.5% / 3.4%, Bravo RB 4.8% / 25.8%).
    expect(text).toContain('Your team: 76.78% Opponent: 23.22%');
    expect(text).toContain('0 ties in 10,000 simulations');
    // Improvements Q4f: each range is the 16th-84th percentiles of his curve (was mean ± spread: Alpha 18.25–25.31,
    // Echo 16.8–23.7, Fox 11.62–18.58, Bravo 12.83–20.17, Charlie ~5.55–15.45, Golf ~5.4–12.6, India 4–11.34,
    // Lima 5.62–12.58, Kilo ~0–6.45). Juliet DEF (avg under 0) is on the normal curve: unchanged.
    // Refactor 9A: a score exactly on a QB/RB/WR/TE line counts. Alpha QB's history has one 24 (was 22.2%),
    // Echo QB's one 24 (was 12.5%), Fox RB's one 20 (was 0%). The model-based numbers can't change.
    expect(text).toContain('Alpha QB Bust: 0% • Boom: 33.3% 14.2–29.19 (21.78 avg)');
    expect(text).toContain('Echo QB Bust: 0% • Boom: 25% 12.91–27.43 (20.25 avg)');
    expect(text).toContain('Fox RB Bust: 0% • Boom: 10% 9.21–20.86 (15.1 avg)');
    expect(text).toContain('Bravo RB Bust: 6.9% • Boom: 27.4% 9.79–23.07 (16.5 proj)');
    expect(text).toContain('Delta TE Final 11.2 pts (actual)');
    expect(text).toContain('Charlie WR Bust: 36.6% • Boom: 10.4% ~3.24–17.61 (10.5 avg)');
    expect(text).toContain('Golf WR Bust: 44.5% • Boom: 6.8% ~2.25–15.61 (9 proj)');
    expect(text).toContain('Hotel TE Bust: 100% • Boom: 0% ~0–0 (0 avg)');
    // Refactor 9B: K/DEF lines are 0.5x and 1.5x of max(average, 4). The kickers average over 4, so they
    // keep their numbers. Juliet DEF (avg -1.8) was 60% / 60% at lines -0.9 / -2.7, now 2 / 6; Kilo DEF
    // (avg 1.5, model) was 44% / 44% at lines 0.75 / 2.25. Win probabilities are unchanged.
    expect(text).toContain('India K Bust: 16.7% • Boom: 16.7% 3.18–12.06 (7.67 avg)');
    expect(text).toContain('Lima K Bust: 10% • Boom: 10% 4.54–13.56 (9.1 avg)');
    expect(text).toContain('Juliet DEF Bust: 80% • Boom: 0% 0–2.03 (-1.8 avg)');
    expect(text).toContain('Kilo DEF Bust: 59.9% • Boom: 9% ~0–4.61 (1.5 avg)');
    expect(raw).toEqual({ team1WinProb: 91.56, team2WinProb: 8.44, // 89.7 / 10.3 before Q4a
        ties: 0, iterations: 5000, fallbackCount: 1, projectionCount: 0, actualCount: 1 });
    await expectClean(page, state);
});

// Improvements Q4b: a Questionable starter counts at 71% to play. The results say so under the chance, with a tag on
// his row, and the chance is lower than with him counted in full.
test('matchup simulator names Questionable starters counted at 71%', async ({ page }) => {
    const state = await preparePage(page);
    await seedSimRandom(page);
    await page.goto('/lineup/');
    await page.waitForLoadState('networkidle');
    const run = (extra) => page.evaluate(async (extra) => {
        const ui = await import('/js/mls/sim/ui.js');
        const mk = (name, pos, base, more = {}) => ({
            name, pos, team: 'KC', weeklyScores: Array.from({ length: 8 }, (_, i) => base + ((i * 7) % 11) - 5),
            currentSeasonScores: [base], projectedMean: base, ...more,
        });
        const mine = [mk('Alpha QB', 'QB', 20), mk('Bravo RB', 'RB', 22, extra), mk('Charlie WR', 'WR', 12)];
        const theirs = [mk('Echo QB', 'QB', 20), mk('Fox RB', 'RB', 15), mk('Golf WR', 'WR', 14)];
        ui.runMatchupSimulation(mine, theirs, { currentWeek: 5 });
        const el = document.getElementById('monte-carlo-results');
        for (let i = 0; i < 200 && !el.querySelector('.simulation-card'); i++) await new Promise(r => setTimeout(r, 50));
        return { text: el.textContent.replace(/\s+/g, ' '), tags: [...el.querySelectorAll('.sim-play-tag')].map(t => t.textContent), you: Number(el.querySelector('.legend-you').textContent.match(/([\d.]+)%/)[1]) };
    }, extra);

    const full = await run({});
    expect(full.text).not.toContain('counted at');
    expect(full.tags).toEqual([]);

    const q = await run({ playP: 0.71, injStatus: 'Q' });
    expect(q.text).toContain('1 Questionable player counted at 71%');
    expect(q.tags).toEqual(['Q 71%']);
    expect(q.you).toBeLessThan(full.you - 5);
    await expectClean(page, state);
});
