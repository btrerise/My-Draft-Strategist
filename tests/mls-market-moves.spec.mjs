// "Mkt" chips (improvements S25): in dynasty and keeper leagues, a player whose FantasyCalc dynasty rank moved far since
// the dynasty rankings were saved gets a chip on the Roster tab and in the Trade Analyzer. The threshold and the words are
// unit-tested (unit/marketMoves.test.mjs); here: when the market is saved, what it's compared with, and what asks for it.
import { test, expect } from '@playwright/test';
import { openApp, expectClean, showTab, seedMls, loadMlsRankings, callApp, FIXED_NOW, FIXTURE_LEAGUE_ID, RANKINGS_CSV } from './helpers.mjs';

test.use({ timezoneId: 'UTC', locale: 'en-US' });

const DAY = 24 * 60 * 60 * 1000;
const NAMES = RANKINGS_CSV.trim().split('\n').slice(1).map(l => l.split(',')[1]);
// 200 players: the fixture's 24, then fillers. moves: { name: rank }.
function market(moves = {}) {
    const rest = [...NAMES, ...Array.from({ length: 176 }, (_, i) => `Filler ${String.fromCharCode(65 + (i % 26))}${'abcdefg'[Math.floor(i / 26)]}`)].filter(n => !(n in moves));
    Object.entries(moves).sort((a, b) => a[1] - b[1]).forEach(([n, rank]) => rest.splice(rank - 1, 0, n));
    return rest.map((name, i) => ({ player: { name, position: 'WR' }, overallRank: i + 1 }));
}

// Serves whatever feed.rows holds (null: fails), and counts what's asked.
async function serve(page, rows) {
    const feed = { rows, asked: [] };
    await page.route(/\/api\/fantasycalc\?/, (route) => {
        feed.asked.push(new URL(route.request().url()).searchParams.get('isDynasty'));
        return feed.rows ? route.fulfill({ json: feed.rows }) : route.abort();
    });
    return feed;
}

async function setUp(page, rows, { type = 'dynasty', auto = true } = {}) {
    const feed = await serve(page, rows);
    const state = await openApp(page, '/lineup/');
    await seedMls(page);
    await page.evaluate(async ({ type, auto }) => {
        const { State } = await import('/js/mls/state.js');
        State.leagues.forEach(l => { l.leagueType = type; });
        State.tradeSettings.autoMarket = auto;
        localStorage.setItem('mls_leagues', JSON.stringify(State.leagues));
    }, { type, auto });
    await callApp(page, 'switchActiveLeague', FIXTURE_LEAGUE_ID);
    await loadMlsRankings(page); // saves a ROS set, the league's dynasty rankings
    await showTab(page, 'roster');
    return { feed, state };
}

const saved = (page) => page.evaluate(() => {
    const store = JSON.parse(localStorage.getItem('mls_market_snapshots') || '{}');
    return Object.values(store).flatMap(s => Object.values(s.formats)).map(f => Object.keys(f.ranks).length);
});
const row = (page, name) => page.locator('#rosterList .roster-item').filter({ hasText: name });
const later = async (page, ms) => { await page.clock.setFixedTime(new Date(FIXED_NOW.getTime() + ms)); await callApp(page, 'loadRosterTab'); };

test('a big market move since the dynasty rankings shows on the Roster tab and in the Trade Analyzer', async ({ page }) => {
    const { feed, state } = await setUp(page, market());
    await expect.poll(() => saved(page)).toEqual([200]);
    await expect(page.locator('.mls-mkt-chip:visible')).toHaveCount(0);

    // Two days on: Chase falls to 60th; Jefferson slips two spots, which isn't worth a chip.
    feed.rows = market({ "Ja'Marr Chase": 60 });
    await later(page, 2 * DAY);
    const chip = row(page, "Ja'Marr Chase").locator('.mls-mkt-chip');
    await expect(chip).toHaveText(/^MktMarket down \d+ spots$/);
    await expect(page.locator('#rosterList .roster-item .mls-mkt-chip')).toHaveCount(1);
    // The line above the list names him, whatever position is picked, and credits FantasyCalc.
    const line = page.locator('#rosterList .mls-mkt-line');
    await expect(line).toHaveText(/^Market moves since Sep 15, by FantasyCalc:Ja'Marr ChaseMarket down \d+ spots$/);
    await expect(line.locator('a')).toHaveAttribute('href', 'https://fantasycalc.com');
    await page.locator('#rosterPosCounts').getByRole('button', { name: /QB/ }).click();
    await expect(chip).toHaveCount(0);
    await expect(line).toContainText("Ja'Marr Chase");
    await page.locator('#rosterPosCounts').getByRole('button', { name: /All/ }).click();
    await chip.click();
    await expect(page.locator('.toast-message').filter({ hasText: /^Market down \d+ spots since your dynasty rankings \(Sep 15\): \w+ to 60th overall, by FantasyCalc\.$/ })).toBeVisible();

    await showTab(page, 'scout');
    await callApp(page, 'setTradePlayers', 'get', ['Bijan Robinson']);
    await callApp(page, 'setTradePlayers', 'give', ["Ja'Marr Chase"]);
    await page.locator('[data-action="runScout"][data-scout-type="trade"]').click();
    const trade = page.locator('#tradeOutput .mls-trade-row');
    await expect(trade.filter({ hasText: "Ja'Marr Chase" }).locator('.mls-mkt-chip')).toHaveCount(1);
    await expect(trade.filter({ hasText: 'Bijan Robinson' }).locator('.mls-mkt-chip')).toHaveCount(0);

    // Fetched once a day here, not on every look; and still there after a reload.
    expect(feed.asked).toEqual(['true', 'true']);
    await page.reload();
    await showTab(page, 'roster');
    await expect(chip).toHaveCount(1);

    // New dynasty rankings start again from their own day.
    await later(page, 3 * DAY);
    await page.evaluate(async () => {
        const { State } = await import('/js/mls/state.js');
        const { saveRankingsAsSet } = await import('/js/mls/rankings/sets.js');
        saveRankingsAsSet('ros', State.rankingSets.ros[0].data);
    });
    await callApp(page, 'loadRosterTab');
    await expect(chip).toHaveCount(0);
    expect(await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('mls_market_snapshots'))).length)).toBe(1);
    await expectClean(page, state);
});

test('a failed fetch shows nothing, and the first market that loads is the one compared with', async ({ page }) => {
    const { feed, state } = await setUp(page, null);
    await expect.poll(() => feed.asked.length).toBeGreaterThan(0);
    await expect(page.locator('.mls-mkt-chip:visible')).toHaveCount(0);
    await expect(page.locator('.toast-message').filter({ hasText: /market/i })).toHaveCount(0);

    // Next visit, on the Dashboard: saved without opening the Roster tab.
    feed.rows = market();
    await page.clock.setFixedTime(new Date(FIXED_NOW.getTime() + DAY));
    await page.goto('/lineup/#setup');
    await page.reload();
    await expect.poll(() => saved(page)).toEqual([200]);
    feed.rows = market({ "Ja'Marr Chase": 60 });
    await showTab(page, 'roster');
    await later(page, 3 * DAY);
    await expect(row(page, "Ja'Marr Chase").locator('.mls-mkt-chip')).toHaveAttribute('data-tip',
        /since Sep 16, the first market saved for your dynasty rankings \(Sep 15\):/);
    await expectClean(page, state);
});

test('values from your own file stay in use, and the chips still come', async ({ page }) => {
    const { feed, state } = await setUp(page, market());
    await expect.poll(() => saved(page)).toEqual([200]);
    await page.evaluate(async () => {
        const { State } = await import('/js/mls/state.js');
        State.marketRankings = [{ name: "Ja'Marr Chase", cleanName: 'jamarrchase', marketVal: 7, pos: 'WR' }];
        State.marketFormat = null;
    });
    feed.rows = market({ "Ja'Marr Chase": 60 });
    await page.clock.setFixedTime(new Date(FIXED_NOW.getTime() + 2 * DAY));
    await showTab(page, 'scout');
    await callApp(page, 'setTradePlayers', 'get', ['Bijan Robinson']);
    await callApp(page, 'setTradePlayers', 'give', ["Ja'Marr Chase"]);
    await page.locator('[data-action="runScout"][data-scout-type="trade"]').click();
    await expect(page.locator('#tradeOutput .mls-mkt-chip')).toHaveCount(1);
    await expect(page.locator('#tradeOutput .mls-mkt-credit a')).toHaveText('FantasyCalc');
    expect(await page.evaluate(async () => (await import('/js/mls/state.js')).State.marketRankings.length)).toBe(1);
    await expectClean(page, state);
});

test('opened while its market is still loading, the Roster tab redraws once it lands; a day-old market shows nothing', async ({ page }) => {
    const { feed, state } = await setUp(page, market());
    await expect.poll(() => saved(page)).toEqual([200]);
    await showTab(page, 'scout');
    feed.rows = market({ "Ja'Marr Chase": 60 });
    let release;
    const held = new Promise((r) => { release = r; });
    await page.route(/\/api\/fantasycalc\?/, async (route) => { await held; await route.fallback(); });
    // Asked with the tab hidden (as on a page load), then opened: the fetch is the first call's.
    await later(page, 2 * DAY);
    await showTab(page, 'roster');
    const chips = page.locator('#rosterList .roster-item .mls-mkt-chip');
    await expect(chips).toHaveCount(0);
    release();
    await expect(chips).toHaveCount(1);

    feed.rows = null;
    await later(page, 2.5 * DAY);
    await expect(chips).toHaveCount(1);
    await later(page, 4 * DAY);
    await expect(chips).toHaveCount(0);
    await expectClean(page, state);
});

for (const [name, opts] of [['a redraft league', { type: 'redraft' }], ['Auto-fetch market values off', { auto: false }]]) {
    test(`${name}: no chips, and nothing asked`, async ({ page }) => {
        const { feed, state } = await setUp(page, market(), opts);
        await later(page, 2 * DAY);
        await page.evaluate(async () => (await import('/js/mls/main.js')).ensureMarketMoves());
        expect(feed.asked).toEqual([]);
        await expect(page.locator('.mls-mkt-chip:visible')).toHaveCount(0);
        await expectClean(page, state);
    });
}
