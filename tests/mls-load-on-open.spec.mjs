// Scout's and the Matchup Simulator's code isn't part of the Lineup Strategist's start-up (improvements S20, js/mls/lazy.js):
// it's fetched in the background once the page has painted, or at once when something needs it first. Whatever you tap
// meanwhile waits for it and runs once, and a failed download offers Retry.
import { test, expect } from '@playwright/test';
import { preparePage, expectClean, openApp, seedMls, loadMlsRankings, showTab, transitionsDone, FIXTURE_LEAGUE_ID, WAIVER_RANKINGS_CSV } from './helpers.mjs';

const SCOUT = ['/js/mls/scout/tab.js', '/js/mls/scout/engine.js', '/js/mls/scout/waivers.js', '/js/mls/scout/topAvailable.js',
    '/js/mls/scout/allLeaguesSearch.js', '/js/mls/scout/marketDisconnect.js', '/js/mls/trade/verdict.js', '/js/mls/trade/picker.js',
    '/js/mls/trade/fairSection.js', '/js/mls/trade/makeFair.js', '/js/mls/trade/ideas.js', '/js/mls/trade/ideasSection.js',
    '/js/mls/trade/ideasState.js', '/js/mls/trade/openedIdea.js', '/js/mls/trade/lineupSection.js', '/js/mls/trade/lineupImpact.js'];
const SIM = ['/js/mls/sim/tab.js', '/js/mls/sim/ui.js', '/js/mls/sim/matchup.js', '/js/mls/scout/waiverInsights.js'];

/** No background fetch, as on a phone that asks sites to save data: the code loads only when it's needed. */
const noPrefetch = (page) => page.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true }, configurable: true }));

/** Every script the page asks for, in order. */
function scripts(page) {
    const seen = [];
    page.on('request', (r) => { const { pathname } = new URL(r.url()); if (pathname.endsWith('.js')) seen.push(pathname); });
    return seen;
}
const times = (seen, path) => seen.filter((p) => p === path).length;

/** Opens a tab without waiting for its code, which helpers.mjs's showTab does. */
async function showTabNow(page, tab) {
    await page.locator(`.nav-btn[data-target="${tab}"]`).click();
    await expect(page.locator(`#${tab}Tab`)).toHaveClass(/active/);
    await transitionsDone(page);
}

/** Holds the group's entry file until release(). */
async function hold(page, path) {
    let release;
    const until = new Promise((r) => { release = r; });
    await page.route(`**${path}`, async (route) => { await until; await route.continue(); });
    return () => release();
}

/** A league and rankings from an earlier visit, then a fresh page with nothing of Scout's loaded. */
async function returnVisit(page) {
    await noPrefetch(page);
    const state = await openApp(page, '/lineup/');
    await seedMls(page);
    await loadMlsRankings(page, WAIVER_RANKINGS_CSV, 30);
    const seen = scripts(page);
    await page.goto('/t-score/');
    await page.goto('/lineup/');
    await expect(page.locator('#leagueCards')).toContainText('Fixture League');
    return { state, seen };
}

test('start-up leaves out Scout and the Simulator, and each loads once when it is needed', async ({ page }) => {
    const { state, seen } = await returnVisit(page);
    await page.waitForLoadState('networkidle');
    for (const tab of ['lineup', 'roster', 'scoreboard', 'setup']) await showTab(page, tab);
    expect(seen.filter((p) => SCOUT.includes(p) || SIM.includes(p))).toEqual([]);

    // Rapid taps: Scout and back and Scout again.
    await page.locator('.nav-btn[data-target="scout"]').click();
    await page.locator('.nav-btn[data-target="lineup"]').click();
    await page.locator('.nav-btn[data-target="scout"]').click();
    await transitionsDone(page);
    await expect(page.locator('#scoutTab')).toHaveClass(/active/);
    await expect(page.locator('#waiverOutput .mls-ta-row').first()).toBeVisible();
    for (const p of SCOUT) expect(times(seen, p), p).toBe(1);
    expect(seen.filter((p) => SIM.includes(p))).toEqual([]);

    await showTab(page, 'lineup');
    await page.locator('#run-sim-btn').click();
    await expect(page.locator('#monte-carlo-results')).toBeVisible();
    await expect(page.locator('#monte-carlo-results')).not.toContainText('Loading');
    for (const p of SIM) expect(times(seen, p), p).toBe(1);
    await expectClean(page, state);
});

test('the code is fetched in the background only once the page has painted', async ({ page }) => {
    const countFrames = () => page.addInitScript(() => {
        let frames = 0;
        const tick = () => { frames++; requestAnimationFrame(tick); };
        window.addEventListener('load', () => requestAnimationFrame(tick));
        const real = window.requestIdleCallback;
        window.requestIdleCallback = (...args) => { window.__prefetchAtFrame ??= frames; return real.apply(window, args); };
    });
    const seen = scripts(page);
    const state = await openApp(page, '/lineup/', { beforeGoto: countFrames }); // after the tests' fixed clock is in place
    await expect.poll(() => SCOUT.concat(SIM).filter((p) => times(seen, p) !== 1)).toEqual([]);
    expect(await page.evaluate(() => window.__prefetchAtFrame)).toBeGreaterThanOrEqual(2);
    await expectClean(page, state);
});

test('taps made while Scout loads run once, in order, and a slow load says so', async ({ page }) => {
    const { state } = await returnVisit(page);
    const release = await hold(page, '/js/mls/scout/tab.js');
    await page.locator('.nav-btn[data-target="scout"]').click();
    await transitionsDone(page);
    await expect(page.locator('#waiverOutput')).toContainText('Loading');
    // The trade form already fits the league: a redraft one has no draft picks.
    await expect(page.locator('#tradeGetPickRow')).toBeHidden();
    await expect(page.locator('#tradeGetTeam option')).not.toHaveCount(1);
    // Position, then the mode: the last word is the list for running backs.
    await page.locator('#waiverModeToggle [data-mode="auto"]').click();
    await expect(page.locator('#waiverModeToggle [data-mode="auto"]')).toHaveAttribute('aria-pressed', 'true'); // at once
    await page.locator('#waiverModeToggle [data-mode="top"]').click();
    await page.locator('[data-action="setWaiverPos"][data-pos="RB"]').click();
    await page.locator('#tradeGetSearch').fill('Bijan');
    release();
    await expect(page.locator('#waiverOutput .mls-ta-row').first()).toBeVisible();
    await expect(page.locator('#waiverOutput .mls-ta-row .pos-badge:not(.RB)')).toHaveCount(0);
    await expect(page.locator('.mls-lazy-line')).toHaveCount(0);
    // What was typed gets its suggestions without another key.
    await expect(page.locator('#tradeGetSearch')).toHaveValue('Bijan');
    await expect(page.locator('#scoutTab .autocomplete-item').first()).toBeVisible();
    await expectClean(page, state);
});

test('a player card opens the Trade Analyzer on a fresh page, with him in it once', async ({ page }) => {
    const { state } = await returnVisit(page);
    await showTab(page, 'lineup');
    await page.locator('#optimalLineupContainer .player-name-btn').first().click();
    await page.getByRole('button', { name: 'Shop him' }).click();
    await expect(page.locator('#scoutTab')).toHaveClass(/active/);
    await expect(page.locator('#tradeGiveTokens .mls-trade-token')).toHaveCount(1);
    await expectClean(page, state);
});

test('a failed download shows a toast, and Retry runs what was tapped', async ({ page }) => {
    const { state } = await returnVisit(page);
    const asked = [];
    page.on('request', (r) => { if (r.url().includes('/scout/tab.js')) asked.push(new URL(r.url()).search); });
    await page.route('**/js/mls/scout/tab.js*', (route) => route.abort('internetdisconnected'));
    await page.locator('.nav-btn[data-target="scout"]').click();
    const toast = page.locator('#mds-toast');
    await expect(toast).toContainText("The Scout tools didn't load");
    await expect(page.locator('.mls-lazy-line')).toHaveCount(0);
    await expect(page.locator('#scoutTab')).toHaveClass(/active/);
    await expect(page.locator('#waiverOutput .mls-ta-row')).toHaveCount(0);
    await page.unroute('**/js/mls/scout/tab.js*');
    await toast.getByRole('button', { name: 'Retry' }).click();
    await expect(page.locator('#waiverOutput .mls-ta-row').first()).toBeVisible();
    // A new address: Safari and older Chrome (153) never ask again for one that failed.
    expect(asked).toEqual(['', '?retry=1']);
    expect(state.errors.filter((e) => !/ERR_INTERNET_DISCONNECTED/.test(e))).toEqual([]);
});

test('a file deeper in the group that fails also recovers, and a second failure offers a reload', async ({ page }) => {
    const { state } = await returnVisit(page);
    await page.route('**/js/mls/trade/ideas.js', (route) => route.abort('internetdisconnected'));
    await page.locator('.nav-btn[data-target="scout"]').click();
    const toast = page.locator('#mds-toast');
    await toast.getByRole('button', { name: 'Retry' }).click();
    await expect(toast).toContainText("The Scout tools still didn't load. Reload the page to try again.");
    await page.unroute('**/js/mls/trade/ideas.js');
    await toast.getByRole('button', { name: 'Reload page' }).click();
    await expect(page.locator('#waiverOutput .mls-ta-row').first()).toBeVisible(); // a reload opens on the same tab
    expect(state.errors.filter((e) => !/ERR_INTERNET_DISCONNECTED/.test(e))).toEqual([]);
});

test('switching leagues drops a simulation still waiting for its code', async ({ page }) => {
    const { state } = await returnVisit(page);
    await showTab(page, 'lineup');
    const release = await hold(page, '/js/mls/sim/tab.js');
    await page.locator('#run-sim-btn').click();
    await expect(page.locator('#monte-carlo-results')).toContainText('Loading');
    await page.evaluate(async (id) => (await import('/js/mls/main.js')).switchActiveLeague(id), FIXTURE_LEAGUE_ID);
    release();
    await page.evaluate(async () => { await (await import('/js/mls/lazy.js')).simulator.load(); });
    await expect(page.locator('#monte-carlo-results')).toBeHidden();
    await expectClean(page, state);
});

/** A second league, the same as the first but for its id and name; `change` is merged into both. */
const secondLeague = (page, change = {}) => page.evaluate(async (c) => {
    const { State } = await import('/js/mls/state.js');
    Object.assign(State.leagues[0], c);
    State.leagues.push({ ...structuredClone(State.leagues[0]), leagueId: '2', name: 'Second League' });
}, change);
const switchTo = (page, id) => page.evaluate(async (l) => { await (await import('/js/mls/main.js')).switchActiveLeague(l); }, id);
const scoutLoaded = (page) => page.evaluate(async () => { await (await import('/js/mls/lazy.js')).scout.load(); });
const saved = (page) => page.evaluate(async () => { const { mode, pos } = (await import('/js/mls/state.js')).State.waiverScanSettings; return `${mode} ${pos}`; });

async function shopHim(page) {
    await showTab(page, 'lineup');
    await page.locator('#optimalLineupContainer .player-name-btn').first().click();
    await page.getByRole('button', { name: 'Shop him' }).click();
    await expect(page.locator('#scoutTab')).toHaveClass(/active/);
}

test('a player sent to the Trade Analyzer while it loads stays out of the league you switch to', async ({ page }) => {
    const { state } = await returnVisit(page);
    await secondLeague(page);
    const release = await hold(page, '/js/mls/scout/tab.js');
    await shopHim(page);
    await expect(page.locator('#waiverOutput')).toContainText('Loading');
    await switchTo(page, '2');
    release();
    await scoutLoaded(page);
    await expect(page.locator('#waiverOutput .mls-ta-row').first()).toBeVisible();
    await expect(page.locator('#scoutTab .mls-trade-token')).toHaveCount(0);
    await expectClean(page, state);
});

test("Retry doesn't bring the old league's player along either", async ({ page }) => {
    await returnVisit(page);
    await secondLeague(page);
    await page.route('**/js/mls/scout/tab.js*', (route) => route.abort('internetdisconnected'));
    // The tab and the player ask in one go, so one failure covers both.
    await shopHim(page);
    const toast = page.locator('#mds-toast');
    await expect(toast).toContainText("didn't load");
    await switchTo(page, '2');
    await page.unroute('**/js/mls/scout/tab.js*');
    await toast.locator('.toast-action-btn').click();
    await expect(page.locator('#waiverOutput .mls-ta-row').first()).toBeVisible();
    await expect(page.locator('#scoutTab .mls-trade-token')).toHaveCount(0);
});

test('a filter tapped while Scout loads gives way to a later View on the Dashboard', async ({ page }) => {
    const { state } = await returnVisit(page);
    const release = await hold(page, '/js/mls/scout/tab.js');
    await showTabNow(page, 'scout');
    await page.locator('#waiverModeToggle [data-mode="auto"]').click();
    await page.evaluate(async (id) => (await import('/js/mls/render/dashboard.js')).findLeaguePlayers(id, 'RB'), FIXTURE_LEAGUE_ID); // Find RB
    release();
    await scoutLoaded(page);
    expect(await saved(page)).toBe('top RB');
    await expect(page.locator('#waiverOutput .mls-ta-row').first()).toBeVisible();
    await expectClean(page, state);
});

test('two draft picks added while Scout loads are the two that were chosen', async ({ page }) => {
    const { state } = await returnVisit(page);
    await secondLeague(page, { leagueType: 'dynasty' });
    await switchTo(page, '2');
    const release = await hold(page, '/js/mls/scout/tab.js');
    await showTabNow(page, 'scout');
    const row = page.locator('#tradeGetPickRow');
    await row.locator('#tradeGetPickRound').selectOption('1st');
    await row.locator('[data-action="addTradePick"]').click();
    await row.locator('#tradeGetPickRound').selectOption('2nd');
    await row.locator('[data-action="addTradePick"]').click();
    release();
    await expect(page.locator('#tradeGetTokens .mls-trade-token-name')).toHaveText([/ 1st$/, / 2nd$/]);
    await expectClean(page, state);
});

test("a gap typed in the Trade Finder while Scout loads isn't reset", async ({ page }) => {
    const { state } = await returnVisit(page);
    const release = await hold(page, '/js/mls/scout/tab.js');
    await showTabNow(page, 'scout');
    await page.locator('#disconnectMode').selectOption('percent');
    await expect(page.locator('#thresholdLabel')).toContainText('percentage'); // at once
    await page.locator('#disconnectThreshold').fill('35');
    release();
    await scoutLoaded(page);
    await expect(page.locator('#disconnectThreshold')).toHaveValue('35');
    await expectClean(page, state);
});

for (const [what, use, answer] of [
    ['Trade ideas', (page) => page.locator('#tradeIdeas > summary').click(), '#tradeIdeasBody > *'],
    ['the trade search', (page) => page.locator('#tradeGetSearch').fill('Bijan'), '#scoutTab .autocomplete-item'],
]) {
    test(`after a failed download, opening ${what} tries again`, async ({ page }) => {
        await returnVisit(page);
        await page.route('**/js/mls/scout/tab.js*', (route) => route.abort('internetdisconnected'));
        await showTabNow(page, 'scout');
        const toast = page.locator('#mds-toast');
        await expect(toast).toContainText("didn't load");
        await toast.locator('.toast-dismiss-btn').click();
        await page.unroute('**/js/mls/scout/tab.js*');
        await use(page);
        await expect(page.locator(answer).first()).toBeVisible();
    });
}

test.describe('offline', () => {
    test.use({ serviceWorkers: 'allow' });
    test.skip(({ browserName }) => browserName === 'webkit', "Playwright can stub a service worker's own requests only in Chromium");

    test('once the site is saved on the device, Scout opens offline though it never has before', async ({ page }) => {
        await preparePage(page);
        await noPrefetch(page);
        await page.goto('/t-score/');
        await page.evaluate(() => navigator.serviceWorker.ready);
        await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
        await page.context().route(/^http:\/\/localhost/, (route) => route.abort('internetdisconnected'));
        await page.goto('/lineup/#scout');
        await expect(page.locator('#scoutTab')).toHaveClass(/active/);
        await expect.poll(() => page.evaluate(async () => (await import('/js/mls/lazy.js')).scout.ifLoaded(() => true) || false)).toBe(true);
        await expect(page.locator('#mds-toast.show')).toHaveCount(0);
    });
});
