// Every network request the three pages make, per step (improvements Q2, docs/improvements/network.md). Opt-in:
//   cd tests && npm run network
// Offline like the specs: Sleeper answers from tests/fixtures/sleeper/ (helpers.mjs), Sleeper's scores (from the ESPN-shaped board below), FantasyCalc,
// the FFC proxy and the T-Score sheets from small stubs, everything else is aborted (and still counted). Each step's
// requests are printed as a table (host + path with ids folded, count, worker or page), and written to
// tests/tools/.network/<project>.json. The clock is helpers.mjs's FIXED_NOW (Tuesday of week 2).
import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import {
    openApp, preparePage, seedMls, loadMlsRankings, callApp, showTab, stubInSeasonSheets, FIXTURE_LEAGUE_ID,
    MLS_TABS, MDS_TABS, TSCORE_TABS, showTScoreTab, routeScoreboard,
} from '../helpers.mjs';
import { cloneLeagues } from './perf-helpers.mjs';

const SCOREBOARD = {
    events: [['BUF', 'BAL', '2026-09-18T00:15:00Z'], ['CIN', 'DAL', '2026-09-20T17:00:00Z'], ['LV', 'KC', '2026-09-22T00:15:00Z']]
        .map(([a, b, date]) => ({ date, status: { type: { state: 'pre' } },
            competitions: [{ competitors: [{ team: { abbreviation: a }, homeAway: 'away' }, { team: { abbreviation: b }, homeAway: 'home' }] }] })),
};

// One line per endpoint: ids and weeks folded so repeats group together.
const fold = (u) => {
    const url = new URL(u);
    if (url.hostname === 'localhost' && !url.pathname.startsWith('/api/')) return null; // the site's own files
    const p = url.pathname.replace(/\/\d{6,}/g, '/:id').replace(/\/(19|20)\d\d(?=\/|$)/g, '/:season').replace(/\/\d{1,2}(?=\/|$)/g, '/:n');
    const host = url.hostname === 'localhost' ? '(site)' : url.hostname;
    return `${host}${p}`;
};

// Which module asked: fetch() wrapped in the page, the first app frame below js/shared/net.js and api/ noted per URL.
async function attribute(page) {
    await page.addInitScript(() => {
        window.__callers = [];
        const real = window.fetch;
        window.fetch = function (input, ...rest) {
            const url = typeof input === 'string' ? input : input.url;
            const frames = (new Error().stack || '').split('\n').map(l => (l.match(/\/js\/[^:)]+/) || [])[0]).filter(Boolean);
            const caller = frames.find(f => !/\/shared\/(net|api\/)/.test(f)) || frames[0] || '?';
            window.__callers.push([url, caller]);
            return real.call(this, input, ...rest);
        };
    });
}

async function recorder(page) {
    await attribute(page);
    let step = 'start';
    const rows = [];
    const onReq = (r) => {
        const key = fold(r.url());
        if (key) rows.push({ step, key, worker: !r.frame?.() ? 'worker' : '' });
    };
    page.context().on('request', onReq);
    return {
        async set(s) {
            try { for (const [k, v] of Object.entries(await callers(page))) allCallers[k] = [...new Set([...(allCallers[k] || []), ...v])]; } catch { /* navigating */ }
            step = s;
        },
        rows,
        async settle(ms = 1500) { await page.waitForLoadState('networkidle').catch(() => {}); await page.waitForTimeout(ms); },
    };
}

async function stubOthers(page) {
    await routeScoreboard(page, (r) => r.fulfill({ json: SCOREBOARD }));
    await page.route(/^http:\/\/localhost(:\d+)?\/api\/fantasycalc\?/, (r) => r.fulfill({ json: [] }));
    await page.route(/^http:\/\/localhost(:\d+)?\/api\/ffc\//, (r) => r.fulfill({ json: { source: 'live', short: false, savedAt: '2026-09-15T10:00:00.000Z', liveCount: 0, meta: { type: 'PPR' }, players: [] } }));
}

async function callers(page) {
    const out = {};
    for (const [u, c] of await page.evaluate(() => (window.__callers || []).map(([u, c]) => [new URL(u, location.href).href, c]))) {
        const k = fold(u);
        if (k) (out[k] ||= new Set()).add(c);
    }
    return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, [...v]]));
}
const allCallers = {};

function report(name, rows, testInfo) {
    const table = {};
    for (const { step, key, worker } of rows) {
        const k = `${step}\t${key}${worker ? ' [worker]' : ''}`;
        table[k] = (table[k] || 0) + 1;
    }
    const lines = Object.entries(table).map(([k, n]) => `${k}\t${n}`);
    console.log(`\n== ${name} (${testInfo.project.name}) ==\n${lines.join('\n')}`);
    mkdirSync(new URL('./.network/', import.meta.url), { recursive: true });
    writeFileSync(new URL(`./.network/${name}-${testInfo.project.name}.json`, import.meta.url), JSON.stringify({ table, callers: allCallers }, null, 1));
}

test('Lineup Strategist', async ({ page }, testInfo) => {
    test.setTimeout(240_000);
    const rec = await recorder(page);
    await rec.set('first visit');
    await openApp(page, '/lineup/', { beforeGoto: stubOthers });
    await rec.settle();

    await rec.set('add league (sync)');
    await seedMls(page);
    await loadMlsRankings(page);
    await rec.settle();

    await rec.set('reload');
    await page.reload();
    await rec.settle(3000);

    for (const tab of MLS_TABS) {
        await rec.set(`tab ${tab}`);
        await showTab(page, tab);
        await rec.settle();
    }
    await rec.set('tab scout: waiver modes');
    await showTab(page, 'scout');
    for (const mode of ['auto', 'list', 'top']) {
        const b = page.locator(`#waiverModeToggle [data-mode="${mode}"]`);
        if (await b.isVisible()) await b.click();
        await rec.settle(500);
    }
    await rec.set('run matchup sim');
    await showTab(page, 'lineup');
    const sim = page.locator('[data-action="runMatchupSim"]:visible').first();
    if (await sim.count()) { await sim.click(); await rec.settle(4000); }
    await rec.set('scoreboard: week back and forward');
    await showTab(page, 'scoreboard');
    for (const d of ['-1', '1', '1']) {
        const b = page.locator(`[data-action="stepScoreboardWeek"][data-step="${d}"]:visible:not([disabled])`).first();
        if (await b.count()) { await b.click(); await rec.settle(); }
    }

    await rec.set('Sync All, 1 league');
    await showTab(page, 'setup');
    await page.evaluate(async () => { const { syncAllLeagues } = await import('/js/mls/render/dashboard.js'); await syncAllLeagues(document.getElementById('syncAllBtn')); });
    await rec.settle();

    await rec.set('reload with 20 leagues');
    await cloneLeagues(page, FIXTURE_LEAGUE_ID, 20);
    await page.reload();
    await rec.settle(3000);

    await rec.set('Sync All, 20 leagues');
    await page.evaluate(async () => { const { syncAllLeagues } = await import('/js/mls/render/dashboard.js'); await syncAllLeagues(document.getElementById('syncAllBtn')); });
    await rec.settle();

    await rec.set('tabs with 20 leagues');
    for (const tab of ['roster', 'lineup', 'scoreboard', 'scout', 'setup']) { await showTab(page, tab); await rec.settle(500); }
    await rec.set('end');
    report('mls', rec.rows, testInfo);
});

test('T-Score', async ({ page }, testInfo) => {
    const rec = await recorder(page);
    await rec.set('first visit');
    await openApp(page, '/t-score/', { beforeGoto: (p) => stubInSeasonSheets(p) });
    await rec.settle();
    await rec.set('reload');
    await page.reload();
    await rec.settle();
    await rec.set('each tab');
    for (const tab of TSCORE_TABS) { await showTScoreTab(page, tab); await rec.settle(300); }
    report('tscore', rec.rows, testInfo);
});

test('Draft Strategist', async ({ page }, testInfo) => {
    const rec = await recorder(page);
    await rec.set('first visit');
    await openApp(page, '/', { beforeGoto: stubOthers });
    await rec.settle();
    await rec.set('reload');
    await page.reload();
    await rec.settle();
    await rec.set('each tab');
    for (const tab of MDS_TABS) { await showTab(page, tab); await rec.settle(300); }
    await rec.set('Quick-Start (FFC)');
    await showTab(page, 'setup');
    await page.selectOption('#adpFormatSelect', 'ffc|half-ppr').catch(() => {});
    const qs = page.getByRole('button', { name: /Quick-Start/ }).first();
    if (await qs.isVisible()) { await qs.click(); await rec.settle(); }
    report('mds', rec.rows, testInfo);
});

// The same league late in the season (Sleeper's state says week 14; the clock stays FIXED_NOW, so kickoffs are off, and
// weeks the fixtures don't have answer 404, which still counts): what grows with the week number.
test('Lineup Strategist, week 14', async ({ page }, testInfo) => {
    test.setTimeout(240_000);
    const rec = await recorder(page);
    const state = JSON.parse(readFileSync(new URL('../fixtures/sleeper/state-nfl.json', import.meta.url), 'utf8'));
    // Every week's projections are week 2's: a 404 isn't kept, so it would be counted again and again.
    const week2Projections = JSON.parse(readFileSync(new URL('../fixtures/sleeper/projections-2026-2.json', import.meta.url), 'utf8'));
    const late = { ...state, week: 14, display_week: 14, leg: 14 };
    await rec.set('add league (sync)');
    await openApp(page, '/lineup/', { beforeGoto: async (p) => { await stubOthers(p); await p.route(/\/v1\/state\/nfl$/, (r) => r.fulfill({ json: late })); await p.route(/\/v1\/projections\/nfl\/regular\/2026\/\d+$/, (r) => r.fulfill({ json: week2Projections })); } });
    await seedMls(page);
    await loadMlsRankings(page);
    await rec.settle();
    await rec.set('reload');
    await page.reload();
    await rec.settle(3000);
    for (const tab of MLS_TABS) {
        await rec.set(`tab ${tab}`);
        await showTab(page, tab);
        await rec.settle();
    }
    await rec.set('reload again');
    await page.reload();
    await rec.settle(3000);
    for (const tab of ['roster', 'scoreboard', 'scout']) { await rec.set(`again: tab ${tab}`); await showTab(page, tab); await rec.settle(); }
    await rec.set('end');
    report('mls-week14', rec.rows, testInfo);
});
