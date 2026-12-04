// League-switch timing with 21 leagues on a 4x-slowed CPU (improvements F22; S17's method, as tab-switch.tool.mjs).
// Opt-in:
//
//   cd tests && npm run perf:leagues                       # the working tree
//   PERF_REF=origin/main npm run perf:leagues              # a git ref, for a before/after
//   PERF_PROFILE=1 npm run perf:leagues -- --project phone # also the functions that took the most time, per tab
//
// Lineup Strategist with the fixture league synced and ranked, cloned 20 times in storage (21 leagues), reloaded, and
// the CPU slowed 4x. On each tab the league is switched ROUNDS times the way the header's arrows do it
// (switchActiveLeague with animate), alternating between two leagues. For each it records the time until the new
// frame (the switch's promise, which resolves once the update has run inside the transition, plus one frame), the
// longest main-thread task, the total time in long tasks until the transition ended, and what the switch rewrote:
// the elements added to the page, by where they were added (each tab, the header, anything else). The printed table
// is the median per tab.
import { test } from '@playwright/test';
import { openApp, seedMls, loadMlsRankings, callApp, transitionsDone, FIXTURE_LEAGUE_ID } from '../helpers.mjs';
import { cloneLeagues, routeRef, addSelfTimes, median } from './perf-helpers.mjs';

const REF = process.env.PERF_REF || null;
const ROUNDS = Number(process.env.PERF_ROUNDS || 5);
const PROFILE = !!process.env.PERF_PROFILE;
const LEAGUES = 21;
const TABS = ['setup', 'roster', 'lineup', 'scoreboard', 'scout', 'guide', 'settings'];

test('league switches with 21 leagues, 4x CPU', async ({ page }, testInfo) => {
    test.setTimeout(600_000);
    await routeRef(page, REF);
    await openApp(page, '/lineup/');
    await seedMls(page);
    await loadMlsRankings(page);
    await callApp(page, 'optimizeLineup', true);
    const ids = await cloneLeagues(page, FIXTURE_LEAGUE_ID, LEAGUES);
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

    const results = new Map(TABS.map(t => [t, []]));
    const profiles = new Map(TABS.map(t => [t, new Map()]));
    if (PROFILE) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 }); }
    const pair = [FIXTURE_LEAGUE_ID, ids[ids.length - 1]];
    for (const tab of TABS) {
        await callApp(page, 'showTab', tab, false, { instant: true });
        await transitionsDone(page);
        await page.waitForTimeout(500);
        for (let round = 0; round < ROUNDS; round++) {
            const to = pair[(round + 1) % 2];
            if (PROFILE) await cdp.send('Profiler.start');
            const r = await page.evaluate(async (to) => {
                const mod = await import(document.querySelector('script[src*="mls/main.js"]').src);
                window.__longTasks.length = 0;
                const added = {};
                const where = (n) => {
                    const el = n.nodeType === 1 ? n : n.parentElement;
                    if (!el) return 'other';
                    const tab = el.closest('.tab-content');
                    if (tab) return tab.id.replace(/Tab$/, '');
                    if (el.closest('.header')) return 'header';
                    return 'other';
                };
                const mo = new MutationObserver(recs => {
                    for (const rec of recs) {
                        if (rec.type !== 'childList') continue;
                        let n = 0;
                        for (const a of rec.addedNodes) n += a.nodeType === 1 ? 1 + a.getElementsByTagName('*').length : 0;
                        if (n) { const k = where(rec.target); added[k] = (added[k] || 0) + n; }
                    }
                });
                mo.observe(document.body, { childList: true, subtree: true });
                const t0 = performance.now();
                await mod.switchActiveLeague(to, { animate: true });   // what the header's arrows call
                await new Promise(r => requestAnimationFrame(r));
                const frame = performance.now() - t0;
                while (document.documentElement.hasAttribute('data-vt-busy')) await new Promise(r => requestAnimationFrame(r));
                await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
                const total = performance.now() - t0;
                mo.takeRecords();
                mo.disconnect();
                const tasks = window.__longTasks;
                return { frame, total, longest: Math.max(0, ...tasks.map(t => t.dur)), longSum: tasks.reduce((s, t) => s + t.dur, 0), added };
            }, to);
            results.get(tab).push(r);
            if (PROFILE) addSelfTimes(profiles.get(tab), (await cdp.send('Profiler.stop')).profile);
            await page.waitForTimeout(300);
        }
    }
    const lines = [`${REF || 'working tree'}, ${testInfo.project.name}: median of ${ROUNDS} (ms; elements added per switch)`,
        'tab           tap to new frame   longest task   long tasks total   tap to end   elements added (where)'];
    for (const [tab, rs] of results) {
        const areas = [...new Set(rs.flatMap(r => Object.keys(r.added)))].sort();
        const added = areas.map(a => `${a} ${median(rs.map(r => r.added[a] || 0))}`).join(', ') || 'none';
        lines.push(`${tab.padEnd(12)}${String(Math.round(median(rs.map(r => r.frame)))).padStart(17)}${String(Math.round(median(rs.map(r => r.longest)))).padStart(15)}${String(Math.round(median(rs.map(r => r.longSum)))).padStart(19)}${String(Math.round(median(rs.map(r => r.total)))).padStart(13)}   ${added}`);
    }
    if (PROFILE) {
        for (const [tab, times] of profiles) {
            lines.push(`\n${tab}: self time per function, ms per switch (top 15)`);
            for (const [fn, ms] of [...times].sort((a, b) => b[1] - a[1]).slice(0, 15)) lines.push(`  ${(ms / ROUNDS).toFixed(1).padStart(7)}  ${fn}`);
        }
    }
    console.log(lines.join('\n'));
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
});
