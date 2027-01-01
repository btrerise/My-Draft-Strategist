// Playoff weeks on the Scoreboard (improvements S62, js/mls/week/playoffStatus.js and playoffBrackets.js): from a league's
// playoff_week_start on, its winners' and losers' brackets say which matchup is a title game and which a consolation one,
// and which league has you on a bye or out. The fixtures' week 2 stands in for a playoff week here: both leagues' playoffs
// start in week 2. Fixture League (you trail 98.0 to 110.0, Jefferson to play) is a semifinal; Second Fixture League
// (you lead 130.4 to 95.2) is a consolation game, or a bye / season over in the last test.
import { test, expect } from '@playwright/test';
import { openApp, expectClean, showTab, seedMls, FIXTURE_LEAGUE_ID, FIXTURE_LEAGUE2_ID, routeScoreboard } from './helpers.mjs';
import { readFileSync } from 'node:fs';

const SUNDAY = new Date('2026-09-20T22:00:00Z');
const fixture = (name) => readFileSync(new URL(`./fixtures/sleeper/${name}`, import.meta.url), 'utf8');
const GAMES = [['BUF', 'BAL'], ['CIN', 'DAL'], ['LV', 'ATL'], ['DET', 'NYG'], ['HOU', 'PHI'], ['KC', 'DEN'], ['MIN', 'CHI']];
const scoreboard = () => ({
    events: GAMES.map(([a, b]) => ({
        date: a === 'MIN' ? '2026-09-21T00:20:00Z' : '2026-09-20T17:00:00Z', status: { type: { state: a === 'MIN' ? 'pre' : 'post' } },
        competitions: [{ competitors: [{ team: { abbreviation: a }, homeAway: 'away' }, { team: { abbreviation: b }, homeAway: 'home' }] }],
    })),
});
// You are roster 1 in both leagues, Rival roster 2. Two rounds: a semifinal in week 2, the final in week 3.
const TITLE = [{ r: 1, m: 1, t1: 1, t2: 2, w: null, l: null }, { r: 1, m: 2, t1: 3, t2: 4, w: null, l: null },
    { r: 2, m: 3, p: 1, t1: null, t2: null, t1_from: { w: 1 }, t2_from: { w: 2 } }];
const OTHERS = [{ r: 1, m: 1, t1: 3, t2: 4, w: null, l: null }, { r: 2, m: 2, p: 1, t1: 1, t2: null, t2_from: { w: 1 } }];
// A 3rd-place game in week 2 (a one-round bracket for the test).
const PLACE = [{ r: 1, m: 1, p: 1, t1: 3, t2: 4, w: null, l: null }, { r: 1, m: 2, p: 3, t1: 1, t2: 2, w: null, l: null }];
const CONSOLATION = [{ r: 1, m: 1, t1: 1, t2: 2, w: null, l: null }];

const card = (page) => page.locator('#thisWeekCard');

// recap: Tuesday after week 2 (Sleeper's week is 3, its display_week still 2), so the strip shows week 2 and the Lineup
// tab week 3. league1Week3Out: you lost week 2's semifinal, so week 3 has no game for you. undecided: Sleeper has no
// winners for week 2 yet (its brackets as they stand here), so no week 3 game either; your points that week.
async function setup(page, { league2 = 'consolation', league1 = 'title', recap = false, league1Week3Out = false, undecided = null, bestBall = false } = {}) {
    await page.clock.setFixedTime(SUNDAY);
    const beforeGoto = recap ? (p) => p.route(/sleeper\.app\/v1\/state\/nfl$/, r => r.fulfill({ json: { ...JSON.parse(fixture('state-nfl.json')), week: 3, leg: 3, display_week: 2 } }))
        .then(() => p.route(/sleeper\.app\/v1\/projections\/nfl\/regular\/2026\/3$/, r => r.fulfill({ contentType: 'application/json', body: fixture('projections-2026-2.json') }))) : undefined;
    const state = await openApp(page, '/lineup/', { beforeGoto });
    await page.clock.setFixedTime(SUNDAY);
    await routeScoreboard(page, route => route.fulfill({ json: scoreboard() }));
    // Both leagues' playoffs start in week 2, as sync saves it.
    for (const [id, file] of [[FIXTURE_LEAGUE_ID, 'league.json'], [FIXTURE_LEAGUE2_ID, 'league2.json']]) {
        await page.route(new RegExp(`sleeper\\.app/v1/league/${id}$`), route => {
            const l = JSON.parse(fixture(file));
            l.settings = { ...l.settings, playoff_week_start: 2, playoff_round_type: 0, ...(bestBall ? { best_ball: 1 } : {}) };
            return route.fulfill({ json: l });
        });
    }
    await page.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE_ID}/matchups/\\d+$`), route => {
        const m = JSON.parse(fixture('league-matchups-live.json'));
        if (league1 === 'out' || ((league1Week3Out || undecided != null) && route.request().url().endsWith('/3'))) m.forEach(e => { e.matchup_id = null; });
        if (undecided != null) m.find(e => e.roster_id === 1).points = undecided;
        return route.fulfill({ json: m });
    });
    await page.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE2_ID}/matchups/\\d+$`), route => {
        const m = JSON.parse(fixture('league2-matchups.json'));
        // A bye or a season that's over: Sleeper gives you no matchup_id.
        if (league2 === 'bye' || league2 === 'out') m.forEach(e => { e.matchup_id = null; });
        return route.fulfill({ json: m });
    });
    await page.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE_ID}/winners_bracket$`), route => route.fulfill({ json: league1 === 'out' ? OTHERS.slice(0, 1) : league1Week3Out ? [{ ...TITLE[0], w: 2, l: 1 }, ...TITLE.slice(1)] : TITLE }));
    await page.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE2_ID}/winners_bracket$`), route =>
        route.fulfill({ json: league2 === 'bye' ? OTHERS : league2 === 'place' ? PLACE : [{ r: 1, m: 1, t1: 3, t2: 4, w: null, l: null }] }));
    await page.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE2_ID}/losers_bracket$`), route =>
        route.fulfill({ json: league2 === 'consolation' ? CONSOLATION : [] }));
    await page.evaluate(() => localStorage.setItem('mls_scoreboard_folds', JSON.stringify({ final: false })));
    await seedMls(page);
    await page.fill('#sleeperLeagueId', FIXTURE_LEAGUE2_ID);
    await page.click('#mainSyncBtn');
    await expect(page.locator('#headerLeagueSelect option')).toHaveCount(2);
    await page.waitForLoadState('networkidle');
    await showTab(page, league1 === 'out' ? 'setup' : 'scoreboard');
    return state;
}

test.describe('Playoff weeks on the Scoreboard', () => {
    test('the title game first with its round, the consolation game apart with its own record', async ({ page }) => {
        const state = await setup(page);
        const head = card(page).locator('.mls-week-head');
        // The record counts the semifinal only (you trail it); the consolation win has its own chip, not in the header.
        await expect(head.locator('.mls-week-summary')).toHaveText('Playoffs 0–1 · 1 still live');
        await expect(card(page).locator('h4.mls-week-sub')).toContainText(['Playoffs, closest first', 'Consolation']);
        const tiles = card(page).locator('.mls-week-tile');
        await expect(tiles).toHaveCount(2);
        await expect(tiles.nth(0)).toContainText('Fixture League');
        await expect(tiles.nth(0).locator('.mls-po-chip.is-title')).toHaveText('Semifinal');
        await expect(tiles.nth(1)).toContainText('Second Fixture League');
        await expect(tiles.nth(1).locator('.mls-po-chip.is-consolation')).toHaveText('Consolation');
        // On the "vs" line, and the consolation tile is dimmed (round 2).
        await expect(tiles.nth(0).locator('.mls-week-tile-who .mls-po-chip')).toHaveCount(1);
        await expect(tiles.nth(1)).toHaveClass(/is-cons/);
        await expect(tiles.nth(0)).not.toHaveClass(/is-cons/);
        // The splits count the semifinal; the consolation game is a chip of its own.
        await expect(card(page).locator('.mls-week-split')).toContainText(['Redraft 0–1', 'Consolation 1–0']);
        // Biggest win was the consolation game's: with one game counted, there's nothing to compare.
        await expect(card(page).locator('.mls-week-extreme')).toHaveCount(0);
        await expectClean(page, state);
    });

    test('a bye and a season that\'s over are named under the tiles, not as "No matchup"', async ({ page }) => {
        const state = await setup(page, { league2: 'bye' });
        await expect(card(page).locator('.mls-week-tile')).toHaveCount(1);
        await expect(card(page).locator('.mls-week-notes')).toContainText('Playoff bye this week: Second Fixture League');
        await expect(card(page).locator('.mls-week-notes')).not.toContainText('No matchup this week');
        await expect(card(page).locator('.mls-week-head')).toContainText('Playoffs 0–1');
        await expectClean(page, state);
    });

    test('season over', async ({ page }) => {
        const state = await setup(page, { league2: 'out' });
        await expect(card(page).locator('.mls-week-notes')).toContainText('Season over: Second Fixture League');
        await expectClean(page, state);
    });

    test('the Dashboard: each card\'s playoff chip, a finished season last and without to-dos (part 2)', async ({ page }) => {
        const state = await setup(page, { league1: 'out' });
        const cards = page.locator('#leagueCards > .mls-lc-card');
        await expect(cards).toHaveCount(2);
        // Your league order is Fixture League first; its season is over, so it goes last.
        await expect(cards.nth(0)).toHaveAttribute('data-league-id', FIXTURE_LEAGUE2_ID);
        await expect(cards.nth(0).locator('.mls-po-chip')).toHaveText('Consolation');
        await expect(cards.nth(1)).toHaveAttribute('data-league-id', FIXTURE_LEAGUE_ID);
        await expect(cards.nth(1).locator('.mls-po-chip.is-out')).toHaveText('Season over');
        await expect(cards.nth(1)).not.toHaveClass(/needs-you/);
        await expect(cards.nth(1).locator('.mls-lc-todo')).toHaveCount(0);
        // Round 2: folded, no Rankings or Lineup warnings, no Best available.
        await expect(cards.nth(1)).toHaveClass(/is-collapsed/);
        await expect(cards.nth(1).locator('.mls-lc-status .badge')).toHaveCount(1);
        await expect(cards.nth(1).locator('.mls-lc-ba')).toHaveCount(0);
        // Edit (reorder mode) shows your own order, so the arrows move what you see.
        await page.locator('[data-action="toggleLeagueReorder"]').first().click();
        await expect(cards.nth(0)).toHaveAttribute('data-league-id', FIXTURE_LEAGUE_ID);
        await expectClean(page, state);
    });

    test('a place game: its own heading and record chip, dimmed (round 2)', async ({ page }) => {
        const state = await setup(page, { league2: 'place' });
        await expect(card(page).locator('h4.mls-week-sub')).toContainText(['Playoffs, closest first', 'Place games']);
        const tile = card(page).locator('.mls-week-tile', { hasText: 'Second Fixture League' });
        await expect(tile.locator('.mls-po-chip.is-place')).toHaveText('For 3rd');
        await expect(tile).toHaveClass(/is-cons/);
        await expect(card(page).locator('.mls-week-split')).toContainText(['Place games 1–0']);
        await expectClean(page, state);
    });
});

// The Lineup tab's matchup strip (S64): the same chip and words as the Scoreboard, for the league you're on.
async function strip(page, leagueId) {
    await page.selectOption('#headerLeagueSelect', leagueId);
    await showTab(page, 'lineup');
    return page.locator('#lineupMatchupStrip');
}

const optimizeBtn = (page) => page.locator('#lineupTab [data-action="optimizeLineup"]');
// Playwright waits for an aria-disabled button to be enabled; a person can tap it. A forced click lands on whatever is there,
// so bring it out from under the bottom bar first.
const tapOptimize = async (page) => {
    await optimizeBtn(page).evaluate(b => b.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await optimizeBtn(page).click({ force: true });
};
const toast = (page) => page.locator('#mds-toast');
const lineupOf = (page) => page.evaluate(async () => { const { State } = await import('/js/mls/state.js'); return JSON.stringify(State.manualStartersMap[State.activeLeagueId]); });

test.describe('Playoff weeks on the Lineup tab\'s strip (S64)', () => {
    test('a title game shows its round, a consolation game says so', async ({ page }) => {
        const state = await setup(page);
        const semi = await strip(page, FIXTURE_LEAGUE_ID);
        await expect(semi).toBeVisible();
        await expect(semi.locator('.mls-po-chip.is-title')).toHaveText('Semifinal');
        await expect(semi).not.toContainText('Median');
        const cons = await strip(page, FIXTURE_LEAGUE2_ID);
        await expect(cons.locator('.mls-po-chip.is-consolation')).toHaveText('Consolation');
        await expectClean(page, state);
    });

    test('a playoff bye: the strip stays, with Bye', async ({ page }) => {
        const state = await setup(page, { league2: 'bye' });
        const el = await strip(page, FIXTURE_LEAGUE2_ID);
        await expect(el).toBeVisible();
        await expect(el.locator('.mls-po-chip.is-bye')).toHaveText('Bye');
        await expect(el).toContainText('Playoff bye this week');
        // Fix 1: nothing asks you to work on a lineup that doesn't count; one line says why.
        await expect(page.locator('#lineupRestNote')).toHaveText(/doesn.t count this week \(playoff bye\)/);
        for (const sel of ['#weeklyRankingsCard', '.lineup-needs-box', '.lineup-lock-countdown', '#setupChecklist']) {
            await expect(page.locator(sel)).toBeHidden();
        }
        await expect(page.locator('#shareLineupBtn')).toBeVisible();
        // Optimize stays, gray; a tap says why and leaves the lineup alone (F79). A sync wouldn't help on a bye.
        await expect(optimizeBtn(page)).toHaveAttribute('aria-disabled', 'true');
        const before = await lineupOf(page);
        await tapOptimize(page);
        await expect(toast(page).locator('.toast-message')).toHaveText(/playoff bye, so there.s nothing to optimize/);
        await expect(toast(page).locator('.toast-action-btn')).toBeHidden();
        expect(await lineupOf(page)).toBe(before);
        // Share's menu opens inside the window (M9).
        await page.click('#shareLineupBtn');
        const menu = await page.locator('#shareLineupMenu').boundingBox();
        expect(menu.x).toBeGreaterThanOrEqual(0);
        expect(menu.x + menu.width).toBeLessThanOrEqual(page.viewportSize().width);
        await page.keyboard.press('Escape');
        // Another league's Lineup tab is as before.
        await strip(page, FIXTURE_LEAGUE_ID);
        await expect(page.locator('#lineupRestNote')).toBeHidden();
        await expect(page.locator('[data-action="optimizeLineup"]')).toBeVisible();
        await expect(page.locator('#weeklyRankingsCard')).toBeVisible();
        await expectClean(page, state);
    });

    test('season over: the strip says so', async ({ page }) => {
        const state = await setup(page, { league2: 'out' });
        const el = await strip(page, FIXTURE_LEAGUE2_ID);
        await expect(el).toBeVisible();
        await expect(el.locator('.mls-po-chip.is-out')).toHaveText('Season over');
        await expect(el).toContainText('No more games in this league');
        await expect(page.locator('#lineupRestNote')).toHaveText(/\(season over\)\.$/);
        await expect(page.locator('#weeklyRankingsCard')).toBeHidden();
        // F79: gray Optimize says why, with a Sync, for someone back after a new season began.
        await expect(optimizeBtn(page)).toHaveAttribute('aria-disabled', 'true');
        await tapOptimize(page);
        await expect(toast(page).locator('.toast-message')).toHaveText('Your season in this league is over. If a new one has started, sync to catch up.');
        const asked = page.waitForRequest(new RegExp(`/league/${FIXTURE_LEAGUE2_ID}/rosters$`));
        await toast(page).locator('.toast-action-btn').click();
        await asked;
        await expect(toast(page).locator('.toast-message')).toHaveText('Second Fixture League is synced. Sleeper has no new season for it yet.');
        // Sync from the message is for the league it's about, also after you've switched to another.
        await tapOptimize(page);
        await page.selectOption('#headerLeagueSelect', FIXTURE_LEAGUE_ID);
        const askedAgain = page.waitForRequest(new RegExp(`/league/${FIXTURE_LEAGUE2_ID}/rosters$`));
        await toast(page).locator('.toast-action-btn').click();
        await askedAgain;
        await expect(toast(page).locator('.toast-message')).toHaveText('Second Fixture League is synced. Sleeper has no new season for it yet.');
        expect(await page.evaluate(async () => (await import('/js/mls/state.js')).State.activeLeagueId)).toBe(FIXTURE_LEAGUE_ID);
        // A league with no players yet, whose strip doesn't draw on a switch: its own message, not the old league's (F79 review).
        await strip(page, FIXTURE_LEAGUE2_ID);
        await expect(optimizeBtn(page)).toHaveAttribute('aria-disabled', 'true');
        await page.evaluate(async () => {
            const { State } = await import('/js/mls/state.js');
            State.leagues.push({ leagueId: 'manual_empty', name: 'Empty', roster: [], reqs: { QB: 1, RB: 2, WR: 2, TE: 1, FLEX: 1, SFLEX: 0, K: 0, DEF: 0 } });
            (await import('/js/mls/main.js')).switchActiveLeague('manual_empty', { animate: true });
        });
        await expect(optimizeBtn(page)).toHaveAttribute('aria-disabled', 'false');
        await tapOptimize(page);
        await expect(toast(page).locator('.toast-message')).toHaveText('This league has no players yet. Add them on the Dashboard.');
        // A league with a game: Optimize is green and works again.
        await strip(page, FIXTURE_LEAGUE_ID);
        await expect(optimizeBtn(page)).toHaveAttribute('aria-disabled', 'false');
        await expectClean(page, state);
    });
});

// Back next season without a sync since (F79): the league is still last season's.
test.describe('Optimize with last season\'s league', () => {
    async function nextSeason(page, type, week, date, league2) {
        const state = await setup(page, { league2 });
        await page.route(/sleeper\.app\/v1\/state\/nfl$/, r => r.fulfill({ json: { ...JSON.parse(fixture('state-nfl.json')), week, leg: week, display_week: week, season: '2027', league_season: '2027', previous_season: '2026', season_type: type } }));
        await page.route(/\/projections\/nfl\/regular\/2027\/\d+$/, r => r.fulfill({ contentType: 'application/json', body: fixture('projections-2026-2.json') }));
        await page.clock.setFixedTime(new Date(date));
        await page.reload();
        await page.waitForLoadState('networkidle');
        await strip(page, FIXTURE_LEAGUE2_ID);
        return state;
    }
    test('once the season is on, it optimizes, and says the roster is old', async ({ page }) => {
        const state = await nextSeason(page, 'regular', 1, '2027-09-16T16:00:00Z', 'out');
        await expect(optimizeBtn(page)).not.toHaveAttribute('aria-disabled', 'true');
        await tapOptimize(page);
        await expect(toast(page).locator('.toast-message')).toHaveText('This lineup uses last season\u2019s roster. Sync to catch up.');
        await expect(toast(page).locator('.toast-action-btn')).toHaveText('Sync');
        await expectClean(page, state);
    });
    test('in the old league\'s playoff weeks, last season\'s bye isn\'t this season\'s', async ({ page }) => {
        await nextSeason(page, 'regular', 2, '2027-12-22T16:00:00Z', 'bye');
        await tapOptimize(page);
        await expect(toast(page).locator('.toast-message')).toHaveText(/If a new one has started, sync/);
    });
    test('before the season, as always: the league may not be renewed yet', async ({ page }) => {
        await nextSeason(page, 'pre', 1, '2027-08-25T16:00:00Z', 'out');
        await tapOptimize(page);
        await expect(toast(page).locator('.toast-message')).toHaveText(/^(Lineup optimized|Optimal lineup set)/);
    });
});

// The Lineup tab sets this week's lineup (Sleeper's week), while the strip shows the recap week through Tuesday: whether
// your lineup counts follows this week, not the strip's (found by a code review of S64).
test.describe('Playoff weeks on the Lineup tab, on recap days', () => {
    test('off a playoff bye: the final this week still gets Rankings and Optimize', async ({ page }) => {
        const state = await setup(page, { league2: 'bye', recap: true });
        const el = await strip(page, FIXTURE_LEAGUE2_ID);
        await expect(el.locator('.mls-po-chip.is-bye')).toHaveText('Bye');
        await expect(page.locator('#lineupRestNote')).toBeHidden();
        await expect(page.locator('[data-action="optimizeLineup"]')).toBeVisible();
        await expect(page.locator('#weeklyRankingsCard')).toBeVisible();
        await expectClean(page, state);
    });

    test('out after last week\'s semifinal: no to-dos for this week', async ({ page }) => {
        const state = await setup(page, { league1Week3Out: true, recap: true });
        await strip(page, FIXTURE_LEAGUE_ID);
        await expect(page.locator('#lineupRestNote')).toHaveText(/\(season over\)\.$/);
        await expect(optimizeBtn(page)).toHaveAttribute('aria-disabled', 'true');
        await expectClean(page, state);
    });

    // Sleeper has no winner yet: your final scores against Rival's 110 say how it went (F54).
    test('the scores say you won last week\'s semifinal: the Final on the Dashboard, and Optimize stays', async ({ page }) => {
        const state = await setup(page, { undecided: 120, recap: true });
        const asked = [];
        page.on('request', r => { if (/\/matchups\//.test(r.url())) asked.push(r.url()); });
        await showTab(page, 'setup');
        const first = page.locator('#leagueCards > .mls-lc-card').first();
        await expect(first).toContainText('Fixture League');
        await expect(first.locator('.mls-po-chip.is-title')).toHaveText('Final');
        expect(asked).toEqual([]); // read from the scores already loaded
        await strip(page, FIXTURE_LEAGUE_ID);
        await expect(page.locator('#lineupRestNote')).toBeHidden();
        await expect(page.locator('[data-action="optimizeLineup"]')).toBeVisible();
        await expectClean(page, state);
    });
    test('a league where you missed the playoffs goes below one you can still win, before it has a chip', async ({ page }) => {
        const state = await setup(page, { undecided: 120, recap: true });
        await showTab(page, 'setup');
        await page.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE2_ID}/winners_bracket$`), route =>
            route.fulfill({ json: TITLE.map(g => (g.r === 1 ? { ...g, t1: g.t1 + 2, t2: g.t2 + 2 } : g)) }));
        await page.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE2_ID}/losers_bracket$`), route =>
            route.fulfill({ json: [...CONSOLATION, { r: 2, m: 2, p: 1, t1: null, t2: null, t1_from: { w: 1 }, w: null, l: null }] }));
        // Your own order puts it first.
        await page.evaluate(() => localStorage.setItem('mls_leagues', JSON.stringify(JSON.parse(localStorage.getItem('mls_leagues')).reverse())));
        await page.reload();
        const cards = page.locator('#leagueCards > .mls-lc-card');
        await expect(cards.nth(1)).toContainText('Second Fixture League');
        await expect(cards.nth(1).locator('.mls-po-chip')).toHaveCount(0);
        await expect(cards.nth(0).locator('.mls-po-chip')).toHaveText('Final');
        await expectClean(page, state);
    });
    // Sleeper's week moves on: `week` and `display` from now on.
    const onWeek = async (page, week, display) => {
        await page.route(/sleeper\.app\/v1\/state\/nfl$/, r => r.fulfill({ json: { ...JSON.parse(fixture('state-nfl.json')), week, leg: week, display_week: display } }));
        await page.route(/sleeper\.app\/v1\/projections\/nfl\/regular\/2026\/\d+$/, r => r.fulfill({ contentType: 'application/json', body: fixture('projections-2026-2.json') }));
    };
    test('once every bracket is over, the cards are back in your own order', async ({ page }) => {
        const state = await setup(page, { undecided: 120, recap: true });
        await onWeek(page, 4, 4);
        await showTab(page, 'setup');
        await page.evaluate(() => localStorage.setItem('mls_leagues', JSON.stringify(JSON.parse(localStorage.getItem('mls_leagues')).reverse())));
        await page.reload();
        await page.waitForLoadState('networkidle');
        await expect(page.locator('#leagueCards > .mls-lc-card').first()).toContainText('Second Fixture League');
        await expect(page.locator('#leagueCards .mls-po-chip')).toHaveCount(0);
        await expectClean(page, state);
    });
    test('a semifinal still being played says nothing about next week', async ({ page }) => {
        const state = await setup(page, { undecided: 98 });
        await onWeek(page, 2, 2);
        await page.selectOption('#headerLeagueSelect', FIXTURE_LEAGUE_ID);
        await page.goto('/lineup/?week=3');
        // The Lineup tab loads week 2, live, for the open league.
        const live = page.waitForResponse(new RegExp(`${FIXTURE_LEAGUE_ID}/matchups/2$`));
        await showTab(page, 'lineup');
        await live;
        await showTab(page, 'scoreboard');
        await page.waitForLoadState('networkidle');
        await expect(card(page)).toContainText('Week 3');
        await expect(card(page).getByText('Season over')).toHaveCount(0);
        await expectClean(page, state);
    });
    test('from Wednesday, Refresh reads the finished round again: a stat correction can change it', async ({ page }) => {
        const state = await setup(page, { undecided: 98, recap: true });
        await onWeek(page, 3, 3);
        await page.reload();
        await showTab(page, 'setup');
        await expect(page.locator('#leagueCards .mls-po-chip')).toHaveText('Season over');
        await page.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE_ID}/matchups/2$`), route => {
            const m = JSON.parse(fixture('league-matchups-live.json'));
            m.find(e => e.roster_id === 1).points = 111;
            return route.fulfill({ json: m });
        });
        await showTab(page, 'scoreboard');
        await page.locator('[data-action="refreshThisWeek"]').click();
        await page.waitForLoadState('networkidle');
        await showTab(page, 'setup');
        await expect(page.locator('#leagueCards .mls-po-chip')).toHaveText('Final');
        await expectClean(page, state);
    });
    test('Best Ball: the lineup it picks decides, not the points Sleeper has before it sets it', async ({ page }) => {
        // Sleeper's points say 120 to 110; the best lineups score 98 to 110.
        const state = await setup(page, { undecided: 120, recap: true, bestBall: true });
        await showTab(page, 'setup');
        await expect(page.locator('#leagueCards .mls-po-chip')).toHaveText('Season over');
        await expectClean(page, state);
    });
    test('the scores say you lost it: Season over, without to-dos', async ({ page }) => {
        const state = await setup(page, { undecided: 98, recap: true });
        await strip(page, FIXTURE_LEAGUE_ID);
        await expect(page.locator('#lineupRestNote')).toBeVisible();
        await showTab(page, 'setup');
        // Listed last. The other league's consolation bracket has no winner either: no chip.
        await expect(page.locator('#leagueCards .mls-po-chip')).toHaveText(['Season over']);
        await expect(page.locator('#leagueCards > .mls-lc-card').last().locator('.mls-po-chip.is-out')).toHaveCount(1);
        await expectClean(page, state);
    });
    // Opened straight on the Dashboard: the chip arrives with the scores, without a tap.
    test('a reload on the Dashboard fills the chip in by itself', async ({ page }) => {
        const state = await setup(page, { undecided: 120, recap: true });
        await showTab(page, 'setup');
        await page.reload();
        await expect(page.locator('#leagueCards .mls-po-chip.is-title')).toHaveText('Final');
        await expectClean(page, state);
    });
    test('last week\'s semifinal has no winner on Sleeper yet, and a tie doesn\'t say: no Season over, and Optimize stays (F52)', async ({ page }) => {
        const state = await setup(page, { undecided: 110, recap: true });
        await strip(page, FIXTURE_LEAGUE_ID);
        await expect(page.locator('#lineupRestNote')).toBeHidden();
        await expect(page.locator('[data-action="optimizeLineup"]')).toBeVisible();
        await showTab(page, 'setup');
        await expect(page.locator('#leagueCards > .mls-lc-card')).toHaveCount(2);
        await expect(page.locator('#leagueCards .mls-po-chip.is-out')).toHaveCount(0);
        await expectClean(page, state);
    });
});
