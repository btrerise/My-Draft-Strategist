// Tab-switch timing with 21 leagues on a 4x-slowed CPU (improvements S17; S16's method). Opt-in:
//
//   cd tests && npm run perf:tabs                       # the working tree
//   PERF_REF=origin/main npm run perf:tabs              # a git ref, for a before/after
//   PERF_PROFILE=1 npm run perf:tabs -- --project phone # also the functions that took the most time, per switch
//
// Lineup Strategist with the fixture league synced and ranked, then cloned 20 times in storage (21 leagues),
// reloaded, and the CPU slowed 4x through the DevTools protocol. Each switch below is made ROUNDS times with
// showTab (what the tab bar's buttons call); for each it records the time until the new tab's work has run
// (`showTab`'s promise: one frame plus the update), the longest main-thread task while it ran, and the total time in long
// tasks (over 50 ms) until the transition ended. The printed table is the median per switch.
import { test } from '@playwright/test';
import { openApp, seedMls, loadMlsRankings, callApp, transitionsDone, FIXTURE_LEAGUE_ID } from '../helpers.mjs';
import { cloneLeagues, routeRef, addSelfTimes, median } from './perf-helpers.mjs';

const REF = process.env.PERF_REF || null;
const ROUNDS = Number(process.env.PERF_ROUNDS || 5);
const PROFILE = !!process.env.PERF_PROFILE;
const LEAGUES = 21;
const SWITCHES = [['lineup', 'setup'], ['setup', 'lineup'], ['lineup', 'roster'], ['roster', 'setup'], ['setup', 'roster'], ['roster', 'lineup']];

test('tab switches with 21 leagues, 4x CPU', async ({ page }, testInfo) => {
    test.setTimeout(600_000);
    await routeRef(page, REF);
    await openApp(page, '/lineup/');
    await seedMls(page);
    await loadMlsRankings(page);
    await callApp(page, 'optimizeLineup', true);
    await cloneLeagues(page, FIXTURE_LEAGUE_ID, LEAGUES);
    await page.reload();
    await page.waitForLoadState('networkidle');
    const cards = await page.locator('#leagueCards .mls-lc-card').count();
    if (cards !== LEAGUES) throw new Error(`expected ${LEAGUES} league cards, found ${cards}`);

    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await page.evaluate(() => {
        window.__longTasks = [];
        new PerformanceObserver(list => { for (const e of list.getEntries()) window.__longTasks.push({ start: e.startTime, dur: e.duration }); })
            .observe({ type: 'longtask', buffered: false });
    });

    const results = new Map(SWITCHES.map(s => [s.join(' → '), []]));
    const profiles = new Map(SWITCHES.map(s => [s.join(' → '), new Map()]));
    if (PROFILE) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 }); }
    for (let round = 0; round < ROUNDS; round++) {
        for (const [from, to] of SWITCHES) {
            await callApp(page, 'showTab', from, false, { instant: true });
            await transitionsDone(page);
            await page.waitForTimeout(300);
            if (PROFILE) await cdp.send('Profiler.start');
            const r = await page.evaluate(async (to) => {
                const mod = await import(document.querySelector('script[src*="mls/main.js"]').src);
                window.__longTasks.length = 0;
                const t0 = performance.now();
                await mod.showTab(to);   // what the tab bar's button calls
                const update = performance.now() - t0;
                // Wait for the transition to end (data-vt-busy cleared) and the frame after it.
                while (document.documentElement.hasAttribute('data-vt-busy')) await new Promise(r => requestAnimationFrame(r));
                await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
                const total = performance.now() - t0;
                // Every long task since the reset above (the specs' fake clock also fakes performance.now(), so the
                // entries' timestamps can't be compared with t0).
                const tasks = window.__longTasks;
                return { update, total, longest: Math.max(0, ...tasks.map(t => t.dur)), longSum: tasks.reduce((s, t) => s + t.dur, 0) };
            }, to);
            results.get(`${from} → ${to}`).push(r);
            if (PROFILE) addSelfTimes(profiles.get(`${from} → ${to}`), (await cdp.send('Profiler.stop')).profile);
        }
    }
    const lines = [`${REF || 'working tree'}, ${testInfo.project.name}: median of ${ROUNDS} (ms)`, 'switch              tap to new tab   longest task   long tasks total   tap to transition end'];
    for (const [name, rs] of results) {
        lines.push(`${name.padEnd(20)}${String(Math.round(median(rs.map(r => r.update)))).padStart(14)}${String(Math.round(median(rs.map(r => r.longest)))).padStart(12)}${String(Math.round(median(rs.map(r => r.longSum)))).padStart(19)}${String(Math.round(median(rs.map(r => r.total)))).padStart(24)}`);
    }
    if (PROFILE) {
        for (const [name, times] of profiles) {
            lines.push(`\n${name}: self time per function, ms per switch (top 15)`);
            for (const [fn, ms] of [...times].sort((a, b) => b[1] - a[1]).slice(0, 15)) lines.push(`  ${(ms / ROUNDS).toFixed(1).padStart(7)}  ${fn}`);
        }
    }
    console.log(lines.join('\n'));
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
});
