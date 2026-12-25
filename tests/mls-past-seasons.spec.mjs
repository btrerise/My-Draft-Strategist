// A renewed league's earlier seasons on the Scoreboard (improvements S63, js/mls/leagues/pastSeasons.js and
// pastSeasonData.js, week/thisWeek.js): the year menu under the week's title, that season's weeks, recaps and past lineups
// from its old id, and a league saved under both ids.
//
// Fixtures: Sunday of week 2 of 2026. Fixture League was renewed from OLD_2025, itself from OLD_2024, where you had no
// team (Sleeper's list of your 2024 leagues leaves it out, unless a test says so). Second Fixture League is new in 2026. In 2025 it was named Old Fixture League, your roster was id 2 of the same two teams (so you're the
// one who scored 110 against 118), and the other team won the title.
import { test, expect } from '@playwright/test';
import { openApp, expectClean, showTab, seedMls, FIXTURE_LEAGUE_ID, FIXTURE_LEAGUE2_ID, routeScoreboard } from './helpers.mjs';
import { readFileSync } from 'node:fs';

const OLD_2025 = '9000000000000002025', OLD_2024 = '9000000000000002024';
const SUNDAY = new Date('2026-09-20T22:00:00Z');
const read = (name) => JSON.parse(readFileSync(new URL(`./fixtures/sleeper/${name}`, import.meta.url), 'utf8'));
const LEAGUE = read('league.json'), USERS = read('league-users.json'), ROSTERS = read('league-rosters.json');
const card = (page) => page.locator('#thisWeekCard');
const year = (page) => card(page).locator('.mls-year-select');
const ADD = "Add leagues you've left…"; // last in the menu (S78)
const title = (page) => card(page).locator('.mls-week-title');
const past = (page) => page.locator('#lineupPastWeek');

// offline.on: Sleeper doesn't answer for the old leagues. asked: the old ids' requests.
async function setup(page, { renewed = true, second = true, listed2024 = false } = {}) {
    const offline = { on: false }, asked = [];
    await page.clock.setFixedTime(SUNDAY);
    const state = await openApp(page, '/lineup/');
    await page.clock.setFixedTime(SUNDAY);
    await routeScoreboard(page, route => route.fulfill({ json: { events: [] } }));
    await page.route(/sleeper\.app\/v1\/stats\/nfl\/regular\/2025\/\d+$/, (route) => {
        if (offline.on) return route.abort();
        return route.fulfill({ json: read(`stats-2025-${route.request().url().match(/(\d+)$/)[1]}.json`) });
    });
    if (renewed) await page.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE_ID}$`), r => r.fulfill({ json: { ...LEAGUE, previous_league_id: OLD_2025 } }));
    await page.route(/sleeper\.app\/v1\/user\/\d+\/leagues\/nfl\/202[45]$/, (route) => {
        const ids = route.request().url().endsWith('2025') ? [OLD_2025] : (listed2024 ? [OLD_2024] : []);
        return route.fulfill({ json: ids.map(league_id => ({ league_id })) });
    });
    await page.route(/sleeper\.app\/v1\/league\/90000000000000020\d\d(\/.*)?$/, (route) => {
        const [, id, what = ''] = route.request().url().match(/league\/(\d+)(\/.*)?$/);
        asked.push(`${id}${what}`);
        if (offline.on) return route.abort();
        const old = id === OLD_2025;
        const swapped = ROSTERS.map(r => ({ ...r, owner_id: ROSTERS.find(x => x !== r).owner_id, taxi: null, reserve: null }));
        const answers = {
            '': { ...LEAGUE, league_id: id, name: 'Old Fixture League', season: old ? '2025' : '2024', status: 'complete', previous_league_id: old ? OLD_2024 : null },
            '/users': USERS,
            '/rosters': old ? swapped : ROSTERS.map(r => ({ ...r, owner_id: 'someone', co_owners: null })),
            '/winners_bracket': [{ r: 1, m: 1, t1: 1, t2: 3, w: 1, l: 3 }, { r: 2, m: 2, t1: 1, t2: 2, w: 1, l: 2, p: 1 }],
            '/losers_bracket': [],
        };
        if (/^\/matchups\/\d+$/.test(what)) return route.fulfill({ json: read('league-matchups-final.json') });
        return what in answers ? route.fulfill({ json: answers[what] }) : route.fulfill({ status: 404, json: null });
    });
    await seedMls(page);
    if (second) {
        await page.fill('#sleeperLeagueId', FIXTURE_LEAGUE2_ID);
        await page.click('#mainSyncBtn');
        await expect(page.locator('#headerLeagueSelect option')).toHaveCount(2);
    }
    await page.waitForLoadState('networkidle');
    return { state, offline, asked };
}
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('mls_leagues')));

test.describe('Past seasons on the Scoreboard', () => {
    test('the year menu opens last season on week 17, read-only, and Back returns to this week', async ({ page }) => {
        const { state, asked } = await setup(page);
        await showTab(page, 'scoreboard');
        await expect(year(page).locator('option')).toHaveText(['2026', '2025 (1 league)', ADD]);
        // Only the chain was asked for: no old matchups, teams or rosters until you open a season.
        expect(asked).toEqual([OLD_2025, OLD_2024]);
        const league = (await saved(page)).find(l => l.leagueId === FIXTURE_LEAGUE_ID);
        expect(league.pastSeasons).toEqual([{ season: 2025, id: OLD_2025 }, { season: 2024, id: OLD_2024, away: true }]);

        await year(page).selectOption('2025');
        await expect(title(page)).toHaveText('Week 17 Recap');
        const tiles = card(page).locator('.mls-week-tile');
        await expect(tiles).toHaveCount(1);
        await expect(tiles).toContainText('Old Fixture League');
        await expect(tiles.locator('.mls-week-tile-pts')).toHaveText(['110.0', '118.0']);
        await expect(tiles.locator('.mls-week-result')).toHaveText('L');
        await expect(card(page).locator('.mls-week-actions')).toContainText('Final');
        // Not for a season that's over.
        await expect(card(page)).not.toContainText('Who to root for');
        await expect(card(page)).not.toContainText('to win');
        await expect(card(page)).not.toContainText('Rebuilding');
        await expect(card(page)).not.toContainText('Mark the leagues you pay for');
        await expect(page.locator('#supportAskCard')).toBeHidden();
        await expect(card(page).locator('.mls-week-fold-toggle').filter({ hasText: 'MVPs & LVPs' })).toBeVisible();
        await expect(page.locator('#scoreboardWeekAnnouncer')).toHaveText('2025 Week 17 Recap, final');
        // Nothing of the season is copied into the saved league.
        expect(JSON.stringify(await saved(page))).not.toContain('Old Fixture League');

        await card(page).locator('.mls-week-step[data-step="-1"]').click();
        await expect(title(page)).toHaveText('Week 16 Recap');
        await expect(year(page)).toHaveValue('2025');
        await card(page).getByRole('button', { name: 'Back to 2026' }).click();
        await expect(title(page)).toHaveText(/^Week 2 /);
        await expect(year(page)).toHaveValue('');
        await expect(year(page)).toBeFocused();
        await expect(card(page).locator('.mls-week-tile')).toHaveCount(2);
        await expectClean(page, state);
    });

    test('a tile opens that season\'s lineup; the arrows stay in the season; the Scoreboard keeps its place', async ({ page }) => {
        const { state } = await setup(page);
        await showTab(page, 'scoreboard');
        await year(page).selectOption('2025');
        await card(page).locator('.mls-week-tile-btn[data-season="2025"]').click();
        await expect(page.locator('#lineupTab')).toHaveClass(/\bactive\b/);
        await expect(page.locator('#headerLeagueSelect')).toHaveValue(FIXTURE_LEAGUE_ID);
        await expect(past(page).locator('.mls-week-title')).toHaveText('2025 Week 17 · final');
        await expect(past(page).locator('.mls-past-line')).toContainText('110.0–118.0');
        await expect(past(page).locator('ul[aria-label="Starters"] > li').first()).toBeVisible();
        // Sleeper only knows today's teams, so none are shown.
        await expect(past(page).locator('.mls-player-row-meta .badge').filter({ hasText: /BUF|CIN|MIN/ })).toHaveCount(0);
        // Nobody played in week 18, so the season ends at 17.
        await expect(past(page).locator('.mls-week-step[data-step="1"]')).toBeDisabled();
        await past(page).locator('.mls-week-step[data-step="-1"]').click();
        await expect(past(page).locator('.mls-week-title')).toHaveText('2025 Week 16 · final');
        // A league that wasn't there yet.
        await page.selectOption('#headerLeagueSelect', FIXTURE_LEAGUE2_ID);
        await expect(past(page)).toContainText("You weren't in this league in 2025.");
        await showTab(page, 'scoreboard');
        await expect(year(page)).toHaveValue('2025');
        await showTab(page, 'lineup');
        await expect(past(page)).toBeHidden();
        await showTab(page, 'setup');
        await showTab(page, 'scoreboard');
        await expect(year(page)).toHaveValue('');
        await expectClean(page, state);
    });

    test('Regular season and Playoffs show that season\'s MVPs and how it ended', async ({ page }) => {
        const { state } = await setup(page);
        await showTab(page, 'scoreboard');
        await year(page).selectOption('2025');
        await card(page).getByRole('button', { name: 'Reg. season' }).click();
        await expect(card(page).locator('.mls-week-summary').first()).toHaveText('1 league · 14 weeks');
        await expect(card(page).locator('.mls-recap-table').first()).toBeVisible();
        await expect(year(page)).toHaveValue('2025');
        await card(page).getByRole('button', { name: 'Playoffs' }).click();
        await expect(card(page).locator('.mls-week-title')).toHaveText('Playoffs');
        await expect(card(page).locator('.mls-week-actions')).toContainText('Final');
        await card(page).getByRole('button', { name: 'Back to 2026' }).click();
        await expect(title(page)).toHaveText(/^Week 2 /);
        await expectClean(page, state);
    });

    test('a season Sleeper lists for you but where you had no team says so', async ({ page }) => {
        const { state } = await setup(page, { listed2024: true });
        await showTab(page, 'scoreboard');
        await year(page).selectOption('2024');
        await expect(card(page)).toContainText("You weren't in any of these leagues in 2024.");
        await expectClean(page, state);
    });

    test('offline: a plain message, and Try again loads it', async ({ page }) => {
        const { offline } = await setup(page);
        await showTab(page, 'scoreboard');
        await expect(year(page).locator('option')).toHaveCount(3);
        offline.on = true;
        await year(page).selectOption('2025');
        await expect(card(page)).toContainText("The 2025 season didn't load from Sleeper. Check your connection and try again.");
        await expect(year(page)).toHaveValue('2025');
        offline.on = false;
        await card(page).getByRole('button', { name: 'Try again' }).click();
        await expect(card(page).locator('.mls-week-tile')).toHaveCount(1);
        await expect(card(page).locator('.mls-week-tile-pts')).toHaveText(['110.0', '118.0']);
    });

    test('an opened season is kept in the browser: after a reload it needs nothing about the league from Sleeper', async ({ page }) => {
        const { offline } = await setup(page);
        await showTab(page, 'scoreboard');
        await year(page).selectOption('2025');
        await expect(card(page).locator('.mls-week-tile')).toHaveCount(1);
        await page.reload();
        offline.on = true;
        await showTab(page, 'scoreboard');
        await year(page).selectOption('2025');
        await expect(card(page).locator('.mls-week-tile-pts')).toHaveText(['110.0', '118.0']);
    });

    test('no earlier season: only this year, and leagues you\'ve left', async ({ page }) => {
        const { state } = await setup(page, { renewed: false });
        await showTab(page, 'scoreboard');
        await page.waitForLoadState('networkidle');
        await expect(title(page)).toHaveText(/^Week 2 /);
        await expect(year(page).locator('option')).toHaveText(['2026', ADD]);
        await expectClean(page, state);
    });

    test('a manual league\'s results from an earlier season are shown, not edited', async ({ page }) => {
        const { state } = await setup(page, { renewed: false });
        await page.evaluate(async () => {
            const { State } = await import('/js/mls/state.js');
            State.leagues.push({ leagueId: 'manual_1', name: 'Work League', roster: [], reqs: {}, manualResults: { 2025: { 17: 'W' } } });
        });
        await showTab(page, 'scoreboard');
        await year(page).selectOption('2025');
        const tile = card(page).locator('.mls-week-tile');
        await expect(tile).toHaveCount(1);
        await expect(tile).toContainText('Work League');
        await expect(tile.locator('.mls-week-result')).toHaveText('W');
        await expect(tile.locator('button')).toHaveCount(0);
        await expect(card(page).locator('.mls-week-head')).toContainText('Record 1–0');
        await expectClean(page, state);
    });
});

// What the code review found.
test.describe('Past seasons when something changes underneath', () => {
    test('a season opened before the lookup finished gets the leagues it finds', async ({ page }) => {
        await setup(page);
        let answer;
        const held = new Promise(resolve => { answer = resolve; });
        await page.route(new RegExp(`/v1/league/${OLD_2025}$`), async (route) => { await held; return route.fallback(); });
        await page.evaluate(async () => {
            const { State } = await import('/js/mls/state.js');
            State.leagues.push({ leagueId: 'manual_1', name: 'Work League', roster: [], reqs: {}, manualResults: { 2025: { 17: 'W' } } });
        });
        await showTab(page, 'scoreboard');
        await year(page).selectOption('2025');
        await expect(card(page).locator('.mls-week-tile')).toHaveCount(1);
        answer();
        await expect(card(page).locator('.mls-week-tile')).toHaveCount(2);
        await expect(card(page).locator('.mls-week-tile-pts')).toHaveText(['110.0', '118.0']);
    });

    test('a league moved to its new season after its old one was opened: the tile opens the moved league', async ({ page }) => {
        const { state } = await setup(page, { second: false });
        const set = (league) => page.evaluate(async (l) => { Object.assign((await import('/js/mls/state.js')).State.leagues[0], l); }, league);
        await set({ leagueId: OLD_2025, season: 2025, previousId: null, pastSeasons: null });
        await showTab(page, 'scoreboard');
        await year(page).selectOption('2025');
        const tile = card(page).locator('.mls-week-tile-btn[data-season="2025"]');
        await expect(tile).toHaveAttribute('data-league-id', OLD_2025);
        await showTab(page, 'setup');
        await set({ leagueId: FIXTURE_LEAGUE_ID, season: 2026, previousId: OLD_2025, pastSeasons: [{ season: 2025, id: OLD_2025 }] });
        await showTab(page, 'scoreboard');
        await year(page).selectOption('2025');
        await expect(tile).toHaveAttribute('data-league-id', FIXTURE_LEAGUE_ID);
        await tile.click();
        await expect(past(page).locator('.mls-week-title')).toHaveText('2025 Week 17 · final');
        await expectClean(page, state);
    });

    test('moved to 2027 while Sleeper is still on 2026: the whole season is in the menu in the postseason and offseason', async ({ page }) => {
        await setup(page, { second: false });
        const years = await page.evaluate(async (oldId) => {
            const { State } = await import('/js/mls/state.js');
            const { pastYears, lastWeekOf } = await import('/js/mls/leagues/pastSeasonData.js');
            Object.assign(State.leagues[0], { season: 2027, previousId: oldId, pastSeasons: [{ season: 2026, id: oldId }] });
            return [['regular', 18], ['post', 4], ['off', 0], ['pre', 3]].map(([type, week]) => {
                Object.assign(State, { currentSeasonType: type, currentNflWeek: week });
                return [type, pastYears().map(y => y.season), lastWeekOf(2026)];
            });
        }, OLD_2025);
        expect(years).toEqual([['regular', [2026], 17], ['post', [2026], 17], ['off', [2026], 17], ['pre', [], 0]]);
    });

    test('a saved league not renewed yet: its weeks\' trades aren\'t kept for good, an opened old season\'s are', async ({ page }) => {
        await setup(page, { second: false });
        expect(await page.evaluate(async () => {
            const { isFinishedWeek } = await import('/js/mls/leagues/finishedWeeks.js');
            return [isFinishedWeek({ leagueId: 'x', season: 2025 }, 3), isFinishedWeek({ leagueId: 'x', season: 2025, currentId: 'y' }, 3)];
        })).toEqual([false, true]);
    });
});

// Leagues you've left (improvements S78, js/mls/leagues/leftLeagues.js).
test.describe("Add leagues you've left", () => {
    const LEFT_2024 = '9000000000000003024', LEFT_2023 = '9000000000000003023', MOCK = '9000000000000003124';
    const link = (page) => card(page).getByRole('button', { name: "Add leagues you've left" });
    const dialog = (page) => page.locator('#mds-confirm-overlay');
    const toast = (page, text) => page.locator('.toast-message').filter({ hasText: text });
    // On 2025, with a league Sleeper lists for 2023 and 2024 and a mock draft in 2024.
    async function open(page) {
        const out = await setup(page);
        const lists = { 2025: [{ league_id: OLD_2025, name: 'Old Fixture League' }],
            2024: [{ league_id: LEFT_2024, name: 'Left League ', previous_league_id: LEFT_2023 }, { league_id: MOCK, name: 'Mock Draft' }],
            2023: [{ league_id: LEFT_2023, name: 'Its First Name' }] };
        const sleeper = { down: false };
        await page.route(/sleeper\.app\/v1\/user\/\d+\/leagues\/nfl\/20(1\d|2[0-5])$/, (route) => (sleeper.down ? route.abort() : route.fulfill({ json: lists[route.request().url().slice(-4)] || [] })));
        await page.route(/sleeper\.app\/v1\/stats\/nfl\/regular\/202[34]\/\d+$/, r => r.fulfill({ json: read('stats-2025-17.json') }));
        await page.route(/sleeper\.app\/v1\/league\/900000000000000302[34](\/.*)?$/, (route) => {
            const [, id, what = ''] = route.request().url().match(/league\/(\d+)(\/.*)?$/);
            const answers = { '': { ...LEAGUE, league_id: id, name: id === LEFT_2024 ? 'Left League' : 'Its First Name', season: id === LEFT_2024 ? '2024' : '2023', status: 'complete', previous_league_id: null },
                '/users': USERS, '/rosters': ROSTERS, '/winners_bracket': [], '/losers_bracket': [] };
            return route.fulfill({ json: /^\/matchups/.test(what) ? read('league-matchups-final.json') : answers[what] });
        });
        await showTab(page, 'scoreboard');
        await year(page).selectOption('2025');
        await expect(card(page).locator('.mls-week-tile')).toHaveCount(1);
        return { ...out, sleeper };
    }

    test('a checked league shows in every year you were in it, opens its lineup, and can be taken out again', async ({ page }) => {
        const { state } = await open(page);
        await link(page).click();
        const rows = dialog(page).locator('.mls-league-picker-row');
        await expect(rows).toHaveCount(2);
        await expect(rows.nth(0)).toContainText('Left League');
        await expect(rows.nth(0)).toContainText('2023 to 2024 · was Its First Name');
        await expect(rows.nth(1)).toContainText('Mock Draft');
        await rows.nth(0).locator('input').check();
        await dialog(page).getByRole('button', { name: 'Save' }).click();
        await expect(toast(page, 'Added Left League, 2023 to 2024.')).toBeVisible();
        await expect(year(page).locator('option')).toHaveText(['2026', '2025 (1 league)', '2024 (1 league)', '2023 (1 league)', ADD]);
        await expect(link(page)).toBeFocused();

        await year(page).selectOption('2023');
        const tile = card(page).locator('.mls-week-tile-btn[data-season="2023"]');
        await expect(tile).toContainText('Its First Name');
        const header = await page.locator('#headerLeagueSelect').inputValue();
        await tile.click();
        await expect(past(page).locator('.mls-week-title')).toHaveText('2023 Week 17 · final');
        await expect(past(page).locator('.mls-past-league')).toHaveText('Its First Name');
        await expect(past(page).locator('ul[aria-label="Starters"] > li').first()).toBeVisible();
        await expect(page.locator('#headerLeagueSelect')).toHaveValue(header);
        await past(page).locator('.mls-week-step[data-step="-1"]').click();
        await expect(past(page).locator('.mls-past-league')).toHaveText('Its First Name');
        // Another league in the header: that league's lineup.
        await page.selectOption('#headerLeagueSelect', header === FIXTURE_LEAGUE_ID ? FIXTURE_LEAGUE2_ID : FIXTURE_LEAGUE_ID);
        await expect(past(page)).toContainText("You weren't in this league in 2023.");

        // Kept over a reload; unchecking it leaves a year with nothing in it.
        await page.reload();
        await showTab(page, 'scoreboard');
        await year(page).selectOption('2024');
        await expect(card(page).locator('.mls-week-tile')).toHaveCount(1);
        await link(page).click();
        await expect(rows.nth(0).locator('input')).toBeChecked();
        await rows.nth(0).locator('input').uncheck();
        await dialog(page).getByRole('button', { name: 'Save' }).click();
        await expect(toast(page, 'Removed Left League.')).toBeVisible();
        await expect(title(page)).toHaveText(/^Week 2 /);
        await expect(year(page).locator('option')).toHaveText(['2026', '2025 (1 league)', ADD]);
        await expectClean(page, state);
    });

    test('Cancel changes nothing; Sleeper down says so', async ({ page }) => {
        const { sleeper } = await open(page);
        await link(page).click();
        await dialog(page).locator('input').first().check();
        await dialog(page).getByRole('button', { name: 'Cancel' }).click();
        await expect(year(page).locator('option')).toHaveCount(3);
        expect(await page.evaluate(() => localStorage.getItem('mls_past_leagues'))).toBeNull();
        sleeper.down = true;
        await link(page).click();
        await expect(toast(page, "Your old leagues didn't load from Sleeper.")).toBeVisible();
        await expect(link(page)).toBeEnabled();
    });

    test('from the year menu, on this season: the menu gets the years, and this week stays', async ({ page }) => {
        const { state } = await open(page);
        await card(page).getByRole('button', { name: 'Back to 2026' }).click();
        await expect(title(page)).toHaveText(/^Week 2 /);
        await year(page).selectOption({ label: ADD });
        await dialog(page).locator('input').first().check();
        await dialog(page).getByRole('button', { name: 'Save' }).click();
        await expect(year(page).locator('option')).toHaveText(['2026', '2025 (1 league)', '2024 (1 league)', '2023 (1 league)', ADD]);
        await expect(year(page)).toHaveValue('');
        await expect(year(page)).toBeFocused();
        await expect(card(page).locator('.mls-year-face')).toHaveText('2026');
        await expect(title(page)).toHaveText(/^Week 2 /);
        await expectClean(page, state);
    });

    test('a username nobody has any more doesn\'t block the list; leaving the tab while it searches does', async ({ page }) => {
        await open(page);
        await page.route(/sleeper\.app\/v1\/user\/renamed_away$/, r => r.fulfill({ json: null }));
        await page.evaluate(async () => { (await import('/js/mls/state.js')).State.leagues[1].username = 'renamed_away'; });
        await link(page).click();
        await expect(dialog(page).locator('.mls-league-picker-row')).toHaveCount(2);
        await dialog(page).getByRole('button', { name: 'Cancel' }).click();

        let answer, asked;
        const held = new Promise(resolve => { answer = resolve; }), searching = new Promise(resolve => { asked = resolve; });
        await page.route(/leagues\/nfl\/2023$/, async (route) => { asked(); await held; return route.fallback(); });
        await link(page).click();
        await searching;
        await showTab(page, 'roster');
        const done = page.waitForResponse(/leagues\/nfl\/2023$/);
        answer();
        await done;
        await page.waitForLoadState('networkidle');
        await expect(dialog(page)).toBeHidden();
    });

    test('nothing left to add says so', async ({ page }) => {
        await setup(page);
        await page.route(/sleeper\.app\/v1\/user\/\d+\/leagues\/nfl\/20(1\d|2[0-3])$/, r => r.fulfill({ json: [] }));
        await showTab(page, 'scoreboard');
        await year(page).selectOption('2025');
        await link(page).click();
        await expect(toast(page, 'Sleeper has no other leagues of yours from earlier seasons.')).toBeVisible();
    });

    test('on a phone, the year menu and the arrows and view buttons around it don\'t cover one another', async ({ page }, info) => {
        test.skip(info.project.name !== 'phone', 'phones only');
        await open(page);
        const tops = await card(page).evaluate((el) => {
            el.scrollIntoView({ block: 'start' });
            window.scrollBy(0, -120);
            return ['.mls-week-step[data-step="-1"]', '.mls-year-select', ...['week', 'season', 'playoffs', 'full'].map(m => `[data-mode="${m}"]`)].map((sel) => {
                const c = el.querySelector(sel), r = c.getBoundingClientRect();
                const at = (y) => c.contains(document.elementFromPoint(r.left + r.width / 2, y));
                return at(r.top + 1) && at(r.bottom - 1);
            });
        });
        expect(tops).toEqual([true, true, true, true, true, true]);
    });

    test('the four view buttons fit on one line', async ({ page }) => {
        await open(page);
        // In the site's own font: the tests block it, and a fallback font can be wider. Handed over as bytes, because Safari's
        // engine remembers the blocked request.
        const font = readFileSync(new URL('../fonts/outfit-latin.woff2', import.meta.url)).toString('base64');
        await page.evaluate(async (b64) => {
            const face = new FontFace('Site Font', Uint8Array.from(atob(b64), c => c.charCodeAt(0)), { weight: '400 700' });
            document.fonts.add(await face.load());
            document.querySelectorAll('.mls-week-modes .mls-segmented-btn').forEach(b => { b.style.fontFamily = "'Site Font'"; });
        }, font);
        const lines = await card(page).locator('.mls-week-modes .mls-segmented-btn').evaluateAll(all => all.map(b => { const r = document.createRange(); r.selectNodeContents(b); return new Set([...r.getClientRects()].map(x => Math.round(x.top))).size; }));
        expect(lines).toEqual([1, 1, 1, 1]);
    });
});

test.describe('A league saved twice', () => {
    const dialog = (page) => page.locator('#mds-confirm-overlay');
    async function savedTwice(page) {
        const out = await setup(page, { second: false });
        await page.evaluate(async (oldId) => {
            const { State } = await import('/js/mls/state.js');
            const now = State.leagues[0];
            State.leagues.unshift({ ...structuredClone(now), leagueId: oldId, season: 2025, previousId: null, pastSeasons: undefined, paid: true, roster: [] });
            (await import('/js/mls/leagues/renewalPrompt.js')).askAboutRenewals();
        }, OLD_2025);
        await expect(dialog(page).locator('h3')).toHaveText('Saved twice: Fixture League');
        await expect(dialog(page)).toContainText('saved once for 2025 and once for 2026. Keep one, on the 2026 season,');
        return out;
    }
    const ids = async (page) => (await saved(page)).map(l => [l.leagueId, !!l.paid]);

    test('Keep one: the older copy\'s settings, on this season\'s id, with last season still in the menu', async ({ page }) => {
        const { state } = await savedTwice(page);
        await dialog(page).getByRole('button', { name: 'Keep one' }).click();
        await expect(page.locator('.toast-message').filter({ hasText: 'Fixture League is saved once now, on the 2026 season.' })).toBeVisible();
        expect(await ids(page)).toEqual([[FIXTURE_LEAGUE_ID, true]]);
        await expect(page.locator('#headerLeagueSelect option')).toHaveCount(1);
        await showTab(page, 'scoreboard');
        await expect(year(page).locator('option')).toHaveCount(3);
        await expectClean(page, state);
    });

    test('Keep one with Sleeper down: this season\'s roster stays, with a message', async ({ page }) => {
        await savedTwice(page);
        await page.route(new RegExp(`/v1/league/${FIXTURE_LEAGUE_ID}$`), r => r.abort());
        await dialog(page).getByRole('button', { name: 'Keep one' }).click();
        await expect(page.locator('.toast-message').filter({ hasText: "Couldn't sync Fixture League yet" })).toBeVisible();
        const [league, ...rest] = await saved(page);
        expect(rest).toEqual([]);
        expect([league.leagueId, league.season, league.paid, league.previousId]).toEqual([FIXTURE_LEAGUE_ID, 2026, true, OLD_2025]);
        expect(league.roster.length).toBeGreaterThan(0);
    });

    test('Not now: both stay, it isn\'t asked again, and the season shows the league once', async ({ page }) => {
        const { state } = await savedTwice(page);
        await dialog(page).getByRole('button', { name: 'Not now' }).click();
        await expect(dialog(page)).toBeHidden();
        expect((await ids(page)).length).toBe(2);
        await page.evaluate(async () => (await import('/js/mls/leagues/renewalPrompt.js')).askAboutRenewals());
        await expect(dialog(page)).toBeHidden();
        await showTab(page, 'scoreboard');
        await year(page).selectOption('2025');
        await expect(card(page).locator('.mls-week-tile')).toHaveCount(1);
        await expectClean(page, state);
    });
});
