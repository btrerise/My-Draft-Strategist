// FantasyCalc through the site (improvements K8): the browser asks the site's cached copy (/api/fantasycalc, a Pages
// Function, functions/api/fantasycalc.js, not run by serve.mjs, so stubbed here) and never api.fantasycalc.com, and
// FantasyCalc is credited near its numbers: on the Trade Analyzer's line under the verdicts (only when the market came
// from FantasyCalc, not from a file) and beside Auto-Fetch ROS Rankings.
import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { openApp, expectClean, showTab, seedMls, loadMlsRankings, callApp, fetchMarketValue, openMarketSource, FIXTURE_LEAGUE_ID } from './helpers.mjs';

test.use({ timezoneId: 'UTC', locale: 'en-US' });

const FIXTURE_LEAGUE = JSON.parse(readFileSync(new URL('./fixtures/sleeper/league.json', import.meta.url), 'utf8'));
const ROWS = [['Bijan Robinson', 'RB'], ["Ja'Marr Chase", 'WR'], ['Justin Jefferson', 'WR'], ['Jahmyr Gibbs', 'RB'], ['CeeDee Lamb', 'WR']]
    .map(([name, position], i) => ({ player: { name, position }, overallRank: i + 1 }));

test('market values come from /api/fantasycalc, and the Trade Analyzer credits FantasyCalc', async ({ page }) => {
    const proxied = [], direct = [];
    page.on('request', (r) => { if (r.url().includes('api.fantasycalc.com')) direct.push(r.url()); });
    await page.route(/\/api\/fantasycalc\?/, (route) => {
        proxied.push(new URL(route.request().url()).search);
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ROWS) });
    });
    const state = await openApp(page, '/lineup/');
    await seedMls(page);
    await loadMlsRankings(page);

    // Auto-Fetch ROS Rankings has FantasyCalc's mark beside it.
    await showTab(page, 'roster');
    const rosCredit = page.locator('#autoFetchRosBtn + .market-attribution a');
    await expect(rosCredit).toHaveAttribute('href', 'https://fantasycalc.com');
    await expect(rosCredit).toHaveText(/Powered by\s+FantasyCalc/);

    await showTab(page, 'scout');
    await fetchMarketValue(page);
    await expect(page.locator('#marketSuccessMsg')).toContainText('Pulled successfully');
    expect(proxied).toEqual(['?isDynasty=false&numQbs=1&numTeams=8&ppr=1&tep=none']); // the fixture league has 2 teams

    await callApp(page, 'setTradePlayers', 'get', ['Bijan Robinson']);
    await callApp(page, 'setTradePlayers', 'give', ["Ja'Marr Chase"]);
    await page.locator('[data-action="runScout"][data-scout-type="trade"]').click();
    const age = page.locator('#tradeOutput .mls-trade-market-age').first();
    await expect(age).toHaveText(/^Market values from FantasyCalc for 8 teams, updated today at \d/);
    await expect(age.locator('a')).toHaveAttribute('href', 'https://fantasycalc.com');

    // Values from a file (State.marketFormat cleared, as processMarketUpload does) keep the plain wording.
    await page.evaluate(async () => { const { State } = await import('/js/mls/state.js'); State.marketFormat = null; });
    await page.locator('[data-action="runScout"][data-scout-type="trade"]').click();
    await expect(age).toHaveText(/^Market values: Updated today/);
    await expect(age.locator('a')).toHaveCount(0);

    expect(direct).toEqual([]);
    await expectClean(page, state);
});

// Records every market request, and makes the fixture league (total_rosters 2) this many teams at each sync.
async function sized(page, total) {
    const asked = [], league = { teams: total };
    await page.route(/\/api\/fantasycalc\?/, (route) => {
        asked.push(new URL(route.request().url()).search);
        return route.fulfill({ json: ROWS });
    });
    await page.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE_ID}$`), (route) => route.fulfill({ json: { ...FIXTURE_LEAGUE, total_rosters: league.teams } }));
    return { asked, league };
}
const inUse = (page) => page.evaluate(async () => (await import('/js/mls/state.js')).State.marketFormat?.teams);

test('TE premium on asks FantasyCalc for tep=te+, and a 16-team league for 14 teams', async ({ page }) => {
    const state = await openApp(page, '/lineup/');
    const { asked } = await sized(page, 16);
    await seedMls(page);
    await showTab(page, 'scout');
    await openMarketSource(page);
    await page.locator('#marketTep').check();
    await fetchMarketValue(page);
    await expect(page.locator('#marketSuccessMsg')).toContainText('Pulled successfully');
    expect(asked).toEqual(['?isDynasty=false&numQbs=1&numTeams=14&ppr=1&tep=te%2B']);
    await expectClean(page, state);
});

// Improvements F71: the size came from league.settings.teams, which a sync never saved, so every league read as 12.
test.describe('a 10-team league asks for 10 teams', () => {
    const TEN = '?isDynasty=false&numQbs=1&numTeams=10&ppr=1&tep=none', TWELVE = TEN.replace('10', '12');

    test('in the Trade Analyzer', async ({ page }) => {
        const state = await openApp(page, '/lineup/');
        const { asked } = await sized(page, 10);
        await seedMls(page);
        await loadMlsRankings(page);
        await showTab(page, 'scout');
        await callApp(page, 'setTradePlayers', 'get', ['Bijan Robinson']);
        await callApp(page, 'setTradePlayers', 'give', ["Ja'Marr Chase"]);
        await page.locator('[data-action="runScout"][data-scout-type="trade"]').click();
        await expect(page.locator('#tradeOutput .mls-trade-market-age').first()).toHaveText(/^Market values from FantasyCalc for 10 teams, updated today at \d/);
        expect(asked).toEqual([TEN]);
        await expectClean(page, state);
    });

    test('in Trade ideas', async ({ page }) => {
        const state = await openApp(page, '/lineup/');
        const { asked } = await sized(page, 10);
        await seedMls(page);
        await loadMlsRankings(page);
        await showTab(page, 'scout');
        await page.locator('#tradeIdeas summary').click();
        await expect.poll(() => asked).toEqual([TEN]);
        await expect(page.locator('#tradeIdeasBody')).not.toHaveAttribute('aria-busy', 'true');
        await expectClean(page, state);
    });

    test('in Auto-Fetch ROS rankings', async ({ page }) => {
        const state = await openApp(page, '/lineup/');
        const { asked } = await sized(page, 10);
        await seedMls(page);
        await showTab(page, 'roster');
        await page.locator('#autoFetchRosBtn').click();
        await expect.poll(() => asked).toEqual([TEN]);
        await expectClean(page, state);
    });

    test('from its next sync on, when it was synced before sizes were saved', async ({ page }) => {
        const state = await openApp(page, '/lineup/');
        const { asked } = await sized(page, 10);
        await seedMls(page);
        await loadMlsRankings(page);
        await page.evaluate(async () => { (await import('/js/mls/state.js')).State.leagues.forEach(l => { delete l.teamCount; }); });
        await showTab(page, 'scout');
        await fetchMarketValue(page);
        await expect.poll(() => inUse(page)).toBe(12);
        await showTab(page, 'setup');
        await page.locator('[data-action="syncAllLeagues"]:visible').first().click();
        await expect.poll(() => page.evaluate(async () => (await import('/js/mls/state.js')).State.leagues[0].teamCount)).toBe(10);
        await showTab(page, 'scout');
        await page.locator('#tradeIdeas summary').click(); // the 12-team values on hand aren't this league's any more
        await expect.poll(() => inUse(page)).toBe(10);
        expect(asked).toEqual([TWELVE, TEN]);
        await expectClean(page, state);
    });

    test('and says so when the values on hand are for another size and can\'t be fetched again', async ({ page }) => {
        const state = await openApp(page, '/lineup/');
        const { asked, league } = await sized(page, 16);
        await seedMls(page);
        await loadMlsRankings(page);
        await showTab(page, 'scout');
        await fetchMarketValue(page);
        await expect.poll(() => inUse(page)).toBe(14);
        const warning = page.locator('#marketMetaDisplay .mls-market-format-warning');
        await expect(page.locator('#marketMetaDisplay')).toContainText('Market consensus loaded');
        await expect(warning).toHaveCount(0); // FantasyCalc's 14 is the nearest to 16

        await page.evaluate(async () => { (await import('/js/mls/state.js')).State.tradeSettings.autoMarket = false; });
        league.teams = 10;
        await showTab(page, 'setup');
        await page.locator('[data-action="syncAllLeagues"]:visible').first().click();
        await expect.poll(() => page.evaluate(async () => (await import('/js/mls/state.js')).State.leagues[0].teamCount)).toBe(10);
        await showTab(page, 'scout');
        await callApp(page, 'setTradePlayers', 'get', ['Bijan Robinson']);
        await callApp(page, 'setTradePlayers', 'give', ["Ja'Marr Chase"]);
        await page.locator('[data-action="runScout"][data-scout-type="trade"]').click();
        await expect(page.locator('#tradeOutput')).toContainText('Fetched for 14 teams; this league is 10 teams. Fetch again in Trade Finder (below).');
        await expect(warning).toContainText('Fetched for 14 teams; this league is 10 teams.');
        expect(asked).toHaveLength(1);
        await expectClean(page, state);
    });
});
