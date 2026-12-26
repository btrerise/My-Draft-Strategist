// Trade ideas (improvements S61): the fold at the top of the Trade Analyzer (js/mls/trade/ideasSection.js). Which trades it
// picks is tests/unit/tradeIdeas.test.mjs's; this is the flow, and what it says when there's nothing to offer.
// The fixture league: your twelve have one RB (Derrick Henry), Rival Team's have no TE.
import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { openApp, expectClean, showTab, seedMls, loadMlsRankings, callApp, RANKINGS_CSV } from './helpers.mjs';

test.use({ timezoneId: 'UTC', locale: 'en-US' });

const fold = (page) => page.locator('#tradeIdeas');
const body = (page) => page.locator('#tradeIdeasBody');
const cards = (page) => page.locator('.mls-trade-idea');
const fixture = (name) => JSON.parse(readFileSync(new URL(`./fixtures/sleeper/${name}.json`, import.meta.url), 'utf8'));

// The market agrees with your rankings, unless rows says otherwise. null: FantasyCalc doesn't answer.
const ROWS = RANKINGS_CSV.trim().split('\n').slice(1).map(l => l.split(','));
async function stubMarket(page, rows = ROWS) {
    await page.route(/\/api\/fantasycalc\?/, (route) => (rows
        ? route.fulfill({ json: rows.map((r, i) => ({ player: { name: r[1], position: r[2] }, overallRank: i + 1 })) })
        : route.abort()));
}
async function setup(page, { settings = {}, week = 2, rankings = true, market = ROWS } = {}) {
    const state = await openApp(page, '/lineup/');
    await stubMarket(page, market);
    const league = fixture('league');
    league.settings = { ...league.settings, ...settings };
    await page.route(/^https:\/\/api\.sleeper\.app\/v1\/league\/\d+$/, (route) => route.fulfill({ json: league }));
    if (week !== 2) await page.route(/v1\/state\/nfl$/, (route) => route.fulfill({ json: { ...fixture('state-nfl'), week, leg: week, display_week: week } }));
    await seedMls(page);
    if (rankings) await loadMlsRankings(page);
    await showTab(page, 'scout');
    return state;
}
async function openIdeas(page) {
    await fold(page).locator('summary').click();
    await expect(body(page)).not.toHaveAttribute('aria-busy', 'true');
    await expect(body(page)).not.toBeEmpty();
}

test('open the fold: a fair offer to Rival Team with both sides\' reasons; Open analyzes it', async ({ page }) => {
    if (test.info().project.name === 'phone') await page.setViewportSize({ width: 375, height: 812 });
    const state = await setup(page);
    await expect(fold(page)).not.toHaveAttribute('open', '');
    await expect(body(page)).toBeEmpty(); // nothing is worked out until it's opened
    await openIdeas(page);
    await expect(cards(page)).toHaveCount(1); // one per team
    const card = cards(page).first();
    await expect(card.locator('.mls-trade-idea-head')).toHaveText('Rival Team'); // no plan word in a redraft league
    await expect(card.locator('dt')).toHaveText(['Give', 'Get', 'You', 'Them']);
    await expect(card.locator('dd').nth(1)).toContainText('RB');
    await expect(card.locator('dd').nth(2)).toHaveText(/^Starting lineup \d+% → \d+% of average/);
    await expect(card.locator('.mls-trade-idea-foot')).toContainText('Fair by the market');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);

    const pieces = (i) => card.locator('dd').nth(i).locator('.player-name-btn').allTextContents();
    const give = await pieces(0), get = await pieces(1);
    // What was on the form is replaced.
    await callApp(page, 'setTradePlayers', 'give', ['Josh Allen']);
    await card.locator('[data-action="openTradeIdea"]').click();
    await expect(page.locator('#tradeGetTeam')).toHaveValue('Rival Team');
    await expect(page.locator('#tradeGetTokens .mls-trade-token-name')).toHaveText(get);
    await expect(page.locator('#tradeGiveTokens .mls-trade-token-name')).toHaveText(give);
    const market = page.locator('#tradeOutput .trade-verdict-banner', { hasText: 'Market Consensus' });
    await expect(market).toContainText('Fair');
    await expect(page.locator('#tradeOutput .trade-verdict-banner').first()).toBeInViewport();
    await expect(page.locator('#tradeOutput')).toContainText('Power Rankings after the trade');
    // Back to the offer it came from, with the keyboard on its button.
    const back = page.locator('[data-action="backToTradeIdeas"]');
    await back.click();
    await expect(card).toBeInViewport({ ratio: 0.9 });
    await expect(card.locator('[data-action="openTradeIdea"]')).toBeFocused();
    // Another trade has no idea to go back to.
    await callApp(page, 'setTradePlayers', 'give', ['Josh Allen']);
    await callApp(page, 'runScout', 'trade');
    await expect(back).toHaveCount(0);
    await expectClean(page, state);
});

test('a player you locked is never offered; Competing changes what a dynasty league\'s ideas aim for', async ({ page }) => {
    await setup(page, { settings: { type: 2 } });
    await openIdeas(page);
    // Rebuilding until you say otherwise, and nothing here adds future value: it says what it looked for, with the switch.
    await expect(body(page)).toContainText("You're Rebuilding here, so an idea has to add future value.");
    await expect(body(page)).toContainText('Nothing worth offering right now');
    await expect(body(page).locator('[data-action="openCompetingSwitch"]')).toBeVisible();
    await page.evaluate(async () => {
        const { State } = await import('/js/mls/state.js');
        const league = State.leagues.find(l => l.leagueId === State.activeLeagueId);
        league.powerCompeting = true;
        State.lockedPlayersMap[league.leagueId] = league.roster.map(p => p.id);
    });
    await showTab(page, 'roster');
    await showTab(page, 'scout');
    await expect(body(page)).toContainText('Nothing worth offering right now');
    await page.evaluate(async () => {
        const { State } = await import('/js/mls/state.js');
        State.lockedPlayersMap[State.activeLeagueId] = [];
    });
    await showTab(page, 'roster');
    await showTab(page, 'scout');
    await expect(body(page)).toContainText("You're Competing here, so these make your starting lineup better this season.");
    await expect(cards(page)).toHaveCount(1);
    await expect(cards(page).locator('.mls-trade-idea-plan')).toHaveText(/^(Contending|Retooling|Rebuilding)$/);
});

test('past the trade deadline: no ideas, and why', async ({ page }) => {
    const state = await setup(page, { settings: { trade_deadline: 11 }, week: 12 });
    await openIdeas(page);
    await expect(body(page)).toHaveText("Trades are closed: this league's trade deadline was week 11.");
    await expect(cards(page)).toHaveCount(0);
    await expectClean(page, state);
});

test('out of a redraft league\'s playoffs: nothing left to trade for', async ({ page }) => {
    await page.route(/winners_bracket$/, (route) => route.fulfill({ json: [{ r: 1, m: 1, t1: 2, t2: 1, w: 2, l: 1, p: 1 }] }));
    await setup(page, { week: 16 });
    await page.route(/winners_bracket$/, (route) => route.fulfill({ json: [{ r: 1, m: 1, t1: 2, t2: 1, w: 2, l: 1, p: 1 }] }));
    await openIdeas(page);
    await expect(body(page)).toContainText('Your season is over in this league');
});

test('no rankings: says to load them', async ({ page }) => {
    await setup(page, { rankings: false });
    await openIdeas(page);
    await expect(body(page)).toContainText('Load your ROS rankings for this league first');
    await body(page).getByRole('button', { name: 'Open the Roster tab' }).click();
    await expect(page.locator('#rosterTab')).toHaveClass(/active/);
});

test('no market values: says why, and Try again works once they load', async ({ page }) => {
    await setup(page, { market: null });
    await openIdeas(page);
    await expect(body(page)).toContainText("Couldn't get market values");
    await stubMarket(page);
    await body(page).getByRole('button', { name: 'Try again' }).click();
    await expect(cards(page)).toHaveCount(1);
});

test('a manual league: the app knows only your roster', async ({ page }) => {
    await setup(page);
    await page.evaluate(async () => {
        const { State } = await import('/js/mls/state.js');
        State.leagues.find(l => l.leagueId === State.activeLeagueId).username = 'Manual';
    });
    await openIdeas(page);
    await expect(body(page)).toContainText('in a manual league the app knows only yours');
});

test('Competing with In-Season rankings: both numbers on each idea, and the long-term choice', async ({ page }) => {
    if (test.info().project.name === 'phone') await page.setViewportSize({ width: 375, height: 812 });
    const state = await setup(page, { settings: { type: 2 } });
    const compete = (withSeason) => page.evaluate(async (season) => {
        const { State } = await import('/js/mls/state.js');
        const league = State.leagues.find(l => l.leagueId === State.activeLeagueId);
        league.powerCompeting = true;
        if (!season) return;
        const dynasty = State.rankingSets.ros.find(s => s.id === league.rosRankingSetId);
        State.rankingSets.ros.push({ ...dynasty, id: 'season-test', name: 'In-Season test', data: dynasty.data.map(r => ({ ...r })) });
        league.seasonRankingSetId = 'season-test';
    }, withSeason);
    const choice = body(page).getByRole('group', { name: 'What an idea may cost you long-term' });
    // No In-Season set: it says what this season is judged by, and there's nothing to choose.
    await compete(false);
    await openIdeas(page);
    await expect(body(page)).toContainText('This league has no In-Season rankings, so this season is judged by your dynasty rankings.');
    await expect(choice).toHaveCount(0);
    await compete(true);
    await showTab(page, 'roster');
    await showTab(page, 'scout');
    await expect(choice).toBeVisible();
    await expect(body(page)).not.toContainText('has no In-Season rankings');
    await expect(cards(page).first().locator('.mls-trade-idea-foot')).toContainText(/By your rankings:\s*(even|[+−][\d,]+) this season, (even|[+−][\d,]+) long-term/);
    const first = choice.getByRole('button', { name: 'This season first' });
    await expect(first).toHaveAttribute('aria-pressed', 'false');
    await first.click();
    await expect(first).toHaveAttribute('aria-pressed', 'true');
    await expect(first).toBeFocused();
    await expect(body(page)).toContainText('an idea can cost you long-term');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    // Remembered after a reload.
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('mls_trade_settings')).ideasSeasonFirst)).toBe(true);
    // Rebuilding is judged on the long term alone.
    await page.evaluate(async () => { const { State } = await import('/js/mls/state.js'); State.leagues.find(l => l.leagueId === State.activeLeagueId).powerCompeting = false; });
    await showTab(page, 'roster');
    await showTab(page, 'scout');
    await expect(body(page)).toContainText("You're Rebuilding here");
    await expect(choice).toHaveCount(0);
    await expectClean(page, state);
});

test('an opened idea judged on next season shows Long-term before Now', async ({ page }) => {
    await setup(page, { settings: { type: 2 } });
    await page.evaluate(async () => {
        const { State } = await import('/js/mls/state.js');
        const league = State.leagues.find(l => l.leagueId === State.activeLeagueId);
        const dynasty = State.rankingSets.ros.find(s => s.id === league.rosRankingSetId);
        State.rankingSets.ros.push({ ...dynasty, id: 'season-test', name: 'In-Season test' });
        league.seasonRankingSetId = 'season-test';
    });
    await page.evaluate(async () => {
        const { rememberOpenedIdea } = await import('/js/mls/trade/openedIdea.js');
        const { openTrade } = await import('/js/mls/trade/picker.js');
        openTrade({ team: 'Rival Team', get: [{ name: 'Bijan Robinson', pos: 'RB' }], give: [{ name: "Ja'Marr Chase", pos: 'WR' }] });
        rememberOpenedIdea({ partner: 'Rival Team', nextSeason: true, get: ['Bijan Robinson'], give: ["Ja'Marr Chase"] });
    });
    await callApp(page, 'runScout', 'trade');
    await expect(page.locator('#tradeOutput .mls-trade-tile').first()).toHaveClass(/is-later/);
    await expect(page.locator('#tradeOutput .mls-trade-tile')).toHaveCount(2);
    // The same trade built by hand keeps Now first.
    await callApp(page, 'setTradePlayers', 'give', ['CeeDee Lamb']);
    await callApp(page, 'runScout', 'trade');
    await expect(page.locator('#tradeOutput .mls-trade-tile').first()).toHaveClass(/is-now/);
});

test('a player you\'d give who isn\'t in your rankings is named, since he counts as 0', async ({ page }) => {
    // Your rankings leave out Brock Bowers, a spare tight end of yours; the market has him, 60th, as the extra piece.
    await setup(page);
    await openIdeas(page); // brings the market in
    await page.evaluate(async () => {
        const { State } = await import('/js/mls/state.js');
        State.rosRankings = State.rosRankings.filter(r => r.cleanName !== 'brockbowers');
        State.marketRankings = State.marketRankings.map(r => (r.cleanName === 'brockbowers' ? { ...r, marketVal: 60 } : r));
    });
    await showTab(page, 'roster');
    await showTab(page, 'scout');
    await expect(cards(page).first().locator('.mls-trade-idea-foot')).toContainText("Brock Bowers isn't in your rankings, so he counts as 0");
});

test('new rosters or starting slots: the ideas on screen are worked out again', async ({ page }) => {
    await setup(page);
    await openIdeas(page);
    await expect(cards(page)).toHaveCount(1);
    await expect(cards(page).locator('dd').nth(0)).not.toContainText('RB'); // your one back stays
    const you = cards(page).locator('dd').nth(2);
    const before = await you.textContent();
    // The slots change on another tab, without a sync.
    await page.evaluate(async () => {
        const { State } = await import('/js/mls/state.js');
        const league = State.leagues.find(l => l.leagueId === State.activeLeagueId);
        league.reqs = { ...league.reqs, RB: 3, WR: 1 };
    });
    await showTab(page, 'roster');
    await showTab(page, 'scout');
    await expect(you).not.toHaveText(before);
    // A sync that finds you've traded for all their backs: the next ideas know it, even one that ends while they're worked out.
    const rosters = fixture('league-rosters');
    [rosters[0].players, rosters[1].players] = [rosters[1].players, rosters[0].players];
    await page.route(/\/league\/\d+\/rosters$/, (route) => route.fulfill({ json: rosters }));
    await page.evaluate(async () => { (await import('/js/mls/leagues/sync.js')).syncActiveLeague(); });
    await expect(cards(page).locator('dd').nth(0)).toContainText('RB');
});
