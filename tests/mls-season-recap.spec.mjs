// The Scoreboard's Season and Playoffs views (improvements S47, js/mls/week/seasonView.js and seasonRecap.js).
// Fixtures: it's week 16 (Sleeper's state is stubbed), every game is final, and both leagues answer the same two
// matchups for every week (Fixture League: you 118 to Rival's 110; Second Fixture League: you 130.4 to 95.2), so a
// starter's boom shows up once a league and week. Both leagues' playoffs start in week 15. Fixture League's winners'
// bracket has you winning round 1 (week 15) and playing round 2 (week 16, not decided); in Second Fixture League you
// aren't in it.
import { test, expect } from '@playwright/test';
import { openApp, expectClean, showTab, seedMls, FIXTURE_LEAGUE_ID, FIXTURE_LEAGUE2_ID, routeScoreboard } from './helpers.mjs';
import { readFileSync } from 'node:fs';

const fixture = (name) => readFileSync(new URL(`./fixtures/sleeper/${name}`, import.meta.url), 'utf8');
const GAMES = [['BUF', 'BAL'], ['CIN', 'DAL'], ['LV', 'ATL'], ['DET', 'NYG'], ['HOU', 'PHI'], ['KC', 'DEN'], ['MIN', 'CHI']];
const scoreboard = (state = 'post') => ({
    events: GAMES.map(([a, b]) => ({
        date: '2026-12-20T18:00:00Z', status: { type: { state } },
        competitions: [{ competitors: [{ team: { abbreviation: a }, homeAway: 'away' }, { team: { abbreviation: b }, homeAway: 'home' }] }],
    })),
});
const card = (page) => page.locator('#thisWeekCard');
const modes = (page) => card(page).locator('.mls-week-modes .mls-segmented-btn');

// week: Sleeper's current week. bracket1: Fixture League's winners' bracket ('ok' | 'fail' | 'out'). games: every game's state.
// playoffTeams: Sleeper's playoff_teams for both leagues (the fixtures have none, so no playoff picture).
async function setup(page, { week = 16, bracket1 = 'ok', clock = '2026-12-22T12:00:00Z', games = 'post', playoffTeams = null, maxSubs = 0 } = {}) {
    const requested = [];
    await page.clock.setFixedTime(new Date(clock));
    const state = await openApp(page, '/lineup/', {
        beforeGoto: async (p) => {
            await p.route(/sleeper\.app\/v1\/state\/nfl$/, route => route.fulfill({ json: { ...JSON.parse(fixture('state-nfl.json')), week, leg: week, display_week: week } }));
        },
    });
    await page.clock.setFixedTime(new Date(clock));
    await page.route(/sleeper\.app\/v1\/projections\/nfl\/regular\/2026\/\d+$/, route => route.fulfill({ contentType: 'application/json', body: fixture('projections-2026-2.json') }));
    await routeScoreboard(page, route => route.fulfill({ json: scoreboard(games) }));
    if (playoffTeams) {
        await page.route(/sleeper\.app\/v1\/league\/\d+$/, route => {
            const id = route.request().url().match(/league\/(\d+)$/)[1];
            const d = JSON.parse(fixture(id === FIXTURE_LEAGUE2_ID ? 'league2.json' : 'league.json'));
            return route.fulfill({ json: { ...d, settings: { ...d.settings, playoff_teams: playoffTeams, max_subs: maxSubs } } });
        });
    }
    await page.route(/sleeper\.app\/v1\/league\/\d+\/matchups\/\d+$/, route => {
        const m = route.request().url().match(/league\/(\d+)\/matchups\/(\d+)/);
        requested.push(`${m[1]}|${m[2]}`);
        return route.fulfill({ contentType: 'application/json', body: fixture(m[1] === FIXTURE_LEAGUE2_ID ? 'league2-matchups.json' : 'league-matchups-final.json') });
    });
    await page.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE_ID}/winners_bracket$`), route => {
        if (bracket1 === 'fail') return route.fulfill({ status: 500, body: '' });
        const rounds = Array.isArray(bracket1) ? bracket1 : bracket1 === 'out'
            ? [{ r: 1, m: 1, t1: 1, t2: 4, w: 4, l: 1 }, { r: 2, m: 2, t1: 4, t2: 3, w: null, l: null }]
            : [{ r: 1, m: 1, t1: 1, t2: 4, w: 1, l: 4 }, { r: 2, m: 2, t1: 1, t2: 3, w: null, l: null }];
        return route.fulfill({ json: rounds });
    });
    await page.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE2_ID}/winners_bracket$`), route =>
        route.fulfill({ json: [{ r: 1, m: 1, t1: 2, t2: 3, w: 2, l: 3 }, { r: 2, m: 2, t1: 2, t2: 4, w: null, l: null }] }));
    // Fixture League's finished snake draft: you took Jefferson first (WR1, finished 12th of the fixture's 12: inside the first tier) and London sixth (WR6, finished 1st).
    await page.route(/sleeper\.app\/v1\/draft\/2000000000000000001$/, route => route.fulfill({ json: { draft_id: '2000000000000000001', status: 'complete', type: 'snake', season: '2026', settings: { rounds: 10 } } }));
    await page.route(/sleeper\.app\/v1\/draft\/2000000000000000001\/picks$/, route => route.fulfill({
        json: [[1, '6794', 1], [2, '7569', 2], [3, '7523', 2], [4, '9493', 2], [5, '9997', 2], [6, '7564', 1]].map(([n, id, roster]) => ({ pick_no: n, round: 1, roster_id: roster, player_id: id })),
    }));
    await seedMls(page);
    await page.fill('#sleeperLeagueId', FIXTURE_LEAGUE2_ID);
    await page.click('#mainSyncBtn');
    await expect(page.locator('#headerLeagueSelect option')).toHaveCount(2);
    await page.waitForLoadState('networkidle');
    await showTab(page, 'scoreboard');
    return { state, requested };
}

test.describe('Season and Playoffs MVPs and LVPs', () => {
    test('before week 14 is Final there is no choice: the Scoreboard is the week, as before', async ({ page }) => {
        await setup(page, { week: 14, clock: '2026-12-08T12:00:00Z', games: 'in' });
        await expect(card(page).locator('.mls-week-title')).toHaveText(/^Week 14/);
        await expect(card(page).locator('.mls-week-modes')).toHaveCount(0);
        await expect(card(page).locator('.mls-season-soon')).toContainText("open here after week 14's games");
        await showTab(page, 'setup');
        await expect(page.locator('#weekSummaryLine .mls-po-chip')).toHaveCount(0);
    });

    test('once week 14 is Final the recaps open, without waiting for Sleeper to reach week 15', async ({ page }) => {
        await setup(page, { week: 14, clock: '2026-12-15T05:00:00Z', playoffTeams: 2 });
        await expect(modes(page)).toHaveText(['Week 14', 'Regular season', 'Playoffs']);
        // The week's button names the week on screen, also from the other views (F36).
        await card(page).locator('.mls-week-step[data-step="-1"]').click();
        await expect(modes(page)).toHaveText(['Week 13', 'Regular season', 'Playoffs']);
        await modes(page).nth(1).click();
        await expect(modes(page)).toHaveText(['Week 13', 'Regular season', 'Playoffs']);
        await modes(page).nth(0).click();
        await expect(card(page).locator('.mls-week-title')).toHaveText(/^Week 13 /);
        await card(page).locator('.mls-week-back').click();
        await expect(modes(page)).toHaveText(['Week 14', 'Regular season', 'Playoffs']);
        await expect(card(page).locator('.mls-season-soon')).toHaveCount(0);
        await modes(page).nth(1).click();
        await expect(card(page).locator('.mls-season-loading')).toHaveCount(0, { timeout: 20000 });
        await expect(card(page).locator('.mls-week-summary').first()).toHaveText('2 leagues · 14 weeks');
        // Playoffs: Your playoff picture (S47b), a line a league, before any MVPs.
        await modes(page).nth(2).click();
        // Fixture League: in the bracket; Second Fixture League: not in it, so one line under the cards.
        await expect(card(page).locator('.mls-ppx-row')).toHaveCount(1, { timeout: 20000 });
        await expect(card(page).locator('.mls-ppx-missed')).toContainText('Missed in 1: Second Fixture League');
        await expect(card(page).locator('.mls-week-title')).toHaveText('Playoffs');
        await expect(card(page).locator('.mls-ppx-head')).toBeVisible();
        await expect(card(page).locator('.mls-week-empty')).toContainText('once the first round is played');
        // The Dashboard's Scoreboard line carries a Playoff picture tag, which opens it.
        await showTab(page, 'setup');
        const line = page.locator('#weekSummaryLine');
        await expect(line.locator('.mls-po-chip')).toHaveText('Playoff picture');
        await line.click();
        await expect(card(page).locator('.mls-week-title')).toHaveText('Playoffs');
        await expect(modes(page).nth(2)).toHaveAttribute('aria-pressed', 'true');
    });

    // F52: Sleeper writes a round's winners hours after its last game; until then your line comes from the final scores.
    test("Your playoff picture says how your round went once its games are Final, before Sleeper's bracket does", async ({ page }) => {
        const title = [{ r: 1, m: 1, t1: 1, t2: 4, w: 1, l: 4 }, { r: 2, m: 2, p: 1, t1: 1, t2: 2, w: null, l: null }];
        const { state } = await setup(page, { bracket1: title, playoffTeams: 4 });
        await modes(page).nth(2).click();
        const row = card(page).locator('.mls-ppx-row').filter({ hasText: /^Fixture League/ });
        await expect(row.locator('.mls-po-chip')).toHaveText('Champion', { timeout: 20000 });
        await expect(row).toContainText('won the title');
        await expect(card(page).locator('.mls-ppx-head')).toContainText('Champion in 1');
        await expectClean(page, state);
    });

    test('Your playoff picture: a semifinal won, with the next opponent to be decided; games still on change nothing', async ({ page }) => {
        const semi = [{ r: 1, m: 1, t1: 1, t2: 4, w: 1, l: 4 }, { r: 2, m: 2, t1: 1, t2: 2, w: null, l: null }, { r: 3, m: 3, p: 1, t1: null, t2: null, t1_from: { w: 2 }, w: null, l: null }];
        await setup(page, { bracket1: semi, playoffTeams: 4, games: 'in' });
        await modes(page).nth(2).click();
        const line = card(page).locator('.mls-ppx-row').filter({ hasText: /^Fixture League/ });
        await expect(line.locator('.mls-po-chip')).toHaveText('Semifinal', { timeout: 20000 });
        await expect(line).toContainText(', week 16');
        await expect(card(page).locator('.mls-season-loading')).toHaveCount(0, { timeout: 20000 });
        // The last game ends: the next look reads the final scores.
        await routeScoreboard(page, route => route.fulfill({ json: scoreboard('post') }));
        await page.clock.setFixedTime(new Date('2026-12-22T12:10:00Z'));
        await card(page).locator('[data-action="refreshThisWeek"]').click();
        await expect(line.locator('.mls-po-chip')).toHaveText('Final', { timeout: 20000 });
        await expect(line).toContainText('won the Semifinal; week 17 opponent TBD');
    });

    test('Your playoff picture: scores that fail to load leave the line as it was', async ({ page }) => {
        const title = [{ r: 1, m: 1, t1: 1, t2: 4, w: 1, l: 4 }, { r: 2, m: 2, p: 1, t1: 1, t2: 2, w: null, l: null }];
        await setup(page, { bracket1: title, playoffTeams: 4 });
        await page.route(/sleeper\.app\/v1\/league\/\d+\/matchups\/16$/, route => route.fulfill({ status: 500, body: '' }));
        await modes(page).nth(2).click();
        await expect(card(page)).toContainText("Some weeks didn't load in: Fixture League", { timeout: 20000 });
        const row = card(page).locator('.mls-ppx-row').filter({ hasText: /^Fixture League/ });
        await expect(row.locator('.mls-po-chip')).toHaveText('Final');
        await expect(row).toContainText(', week 16');
    });

    test('Your playoff picture: with an auto-sub named, no result until the final stats say whether he counts', async ({ page }) => {
        const title = [{ r: 1, m: 1, t1: 1, t2: 4, w: 1, l: 4 }, { r: 2, m: 2, p: 1, t1: 1, t2: 2, w: null, l: null }];
        await setup(page, { bracket1: title, playoffTeams: 4, maxSubs: 2 });
        const { starters, players } = JSON.parse(fixture('league-matchups-final.json')).find(e => e.roster_id === 1);
        const starter = starters[0], sub = players.find(id => !starters.includes(id));
        await page.evaluate(([id, a, b]) => localStorage.setItem('mls_auto_subs', JSON.stringify({ [id]: { '2026-16': { [a]: b } } })), [FIXTURE_LEAGUE_ID, starter, sub]);
        await page.route(/sleeper\.app\/v1\/stats\/nfl\/regular\/2026\/16$/, route => route.fulfill({ status: 500, body: '' }));
        await modes(page).nth(2).click();
        const chip = card(page).locator('.mls-ppx-row').filter({ hasText: /^Fixture League/ }).locator('.mls-po-chip');
        await expect(card(page).locator('.mls-recap-table.is-mvp')).toBeVisible({ timeout: 20000 });
        await expect(card(page).locator('.mls-season-loading')).toHaveCount(0, { timeout: 20000 });
        await expect(chip).toHaveText('Final');
        await page.route(/sleeper\.app\/v1\/stats\/nfl\/regular\/2026\/16$/, route => route.fulfill({ json: { [starter]: { gp: 1, gms_active: 1 } } }));
        await card(page).locator('[data-action="refreshThisWeek"]').click();
        await expect(chip).toHaveText('Champion', { timeout: 20000 });
    });

    test('week 16: Week, Season and Playoffs; Season adds up weeks 1 to 14 of both leagues, Final', async ({ page }) => {
        const { state, requested } = await setup(page);
        await expect(modes(page)).toHaveText(['Week 16', 'Regular season', 'Playoffs']);
        await expect(modes(page).nth(0)).toHaveAttribute('aria-pressed', 'true');
        await modes(page).nth(1).click();
        await expect(card(page).locator('.mls-week-title')).toHaveText('Regular season MVPs & LVPs');
        await expect(modes(page).nth(1)).toHaveAttribute('aria-pressed', 'true');
        await expect(modes(page).nth(1)).toBeFocused();
        await expect(card(page).locator('.mls-recap-table.is-mvp')).toBeVisible({ timeout: 20000 });
        // Never "Final" while the weeks are still coming in: the pill waits for the last one.
        await expect(card(page).locator('.mls-season-loading')).toHaveCount(0, { timeout: 20000 });
        await expect(card(page).locator('.mls-week-summary').first()).toHaveText('2 leagues · 14 weeks');
        await expect(card(page).locator('.mls-week-status')).toHaveText('Final');
        // 14 regular-season weeks in each of two leagues, no playoff week.
        expect(requested.filter(r => r.startsWith(FIXTURE_LEAGUE_ID)).map(r => Number(r.split('|')[1])).filter(w => w <= 14)).toHaveLength(14);
        // (Week 16 is the weekly view's own read.)
        expect(requested.some(r => { const w = Number(r.split('|')[1]); return w >= 15 && w !== 16; })).toBe(false);
        // The top MVP started and boomed in both leagues in weeks 3 to 14: 24 booms in 12 weeks. (The fixtures have Sleeper's
        // stats for weeks 1 and 2 only, and there Chase's own stat line doesn't reach his Boom line; a week whose stats
        // didn't load is judged on each league's own points.)
        const top = card(page).locator('.mls-recap-table.is-mvp .mls-recap-row:not(.mls-recap-headrow)').first();
        // Points added (a signed number): his points above a typical WR start, over every start in both leagues.
        await expect(top.locator('.mls-recap-verdict')).toHaveText(/^\+\d+$/);
        // The sentence under his name, and the top picks above the tables.
        await expect(top.locator('.mls-season-sub')).toHaveText('Boomed in 12 of 13 started weeks, across 2 leagues');
        await expect(card(page).locator('.mls-season-pick.is-mvp')).toContainText("Regular season MVP");
        await expect(card(page).locator('.mls-season-pick.is-mvp')).toContainText('points added');
        await expect(card(page).locator('.mls-season-pick.is-mvp')).toContainText("Ja'Marr Chase");
        await expect(card(page).locator('.mls-season-pick.is-boom')).toContainText('Biggest boom');
        await expect(card(page).locator('.mls-season-pick.is-boom')).toContainText(/\d+\.\d points in week \d+/);
        // Average points per start, not a season total.
        await expect(card(page).locator('.mls-recap-table.is-mvp .mls-recap-headrow')).toContainText('Pts added');
        await expect(card(page).locator('.mls-recap-table.is-mvp .mls-recap-headrow')).toContainText('Avg pts');
        await expect(top.locator('.mls-recap-pts')).toHaveText(/^\d{1,2}\.\d$/);
        // Jefferson boomed and busted in about as many weeks: Boom or bust, in neither list.
        await expect(card(page).locator('.mls-season-pick.is-bb')).toContainText('Justin Jefferson');
        await expect(card(page).locator('.mls-recap-table.is-bb')).toContainText('Boomed in 11 weeks, busted in 13, across 2 leagues');
        await expect(card(page).locator('.mls-recap-table.is-mvp')).not.toContainText('Justin Jefferson');
        await expect(card(page).locator('.mls-recap-table.is-lvp')).toHaveCount(0);
        await expect(card(page)).toContainText('No LVPs: nobody you started lost points and busted.');
        // The steady one: positive points added, never a bust, no boom weeks to be an MVP.
        await expect(card(page).locator('.mls-season-pick.is-rock')).toContainText('Brock Bowers');
        await expect(card(page).locator('.mls-recap-table.is-rock')).toContainText('Never busted in 13 started weeks, across 2 leagues');
        await expect(card(page).locator('.mls-recap-table.is-rock .mls-recap-verdict').last()).toHaveText(/^\+\d+$/);
        await card(page).locator('.mls-recap-table.is-rock .mls-season-open').click();
        await expect(card(page).locator('.mls-season-detail').first()).toContainText('a start, 13 weeks');
        await card(page).locator('.mls-recap-table.is-rock .mls-season-open').click();
        await card(page).locator('.mls-recap-table.is-bb .mls-season-open').click();
        await expect(card(page).locator('.mls-season-detail').first()).toContainText('boomed weeks');
        await card(page).locator('.mls-recap-table.is-bb .mls-season-open').click();
        // Tap him: each league with the weeks he boomed there.
        await top.locator('.mls-season-open').click();
        const detail = card(page).locator('.mls-season-detail').first();
        await expect(detail.locator('li')).toHaveCount(2);
        await expect(detail.locator('li').first()).toContainText('weeks 2–5, 7–14'); // week 6 is his bye
        await expect(detail).toContainText('On your roster 13 weeks in 2 leagues; started 13 weeks in 2 leagues'); // not week 6
        await expect(top.locator('.mls-season-open')).toHaveAttribute('aria-expanded', 'true');
        await expect(top.locator('.mls-season-open')).toBeFocused();
        await top.locator('.mls-season-open').click();
        await expect(card(page).locator('.mls-season-detail')).toHaveCount(0);
        await expect(modes(page).nth(0)).toHaveText('Week 16');
        await expectClean(page, state);
    });

    test('Playoffs: only the weeks you were in a winners\' bracket game, Provisional while one is open', async ({ page }) => {
        const { state, requested } = await setup(page);
        await modes(page).nth(2).click();
        await expect(card(page).locator('.mls-week-title')).toHaveText('Playoffs');
        await expect(card(page).locator('.mls-recap-table.is-mvp')).toBeVisible({ timeout: 20000 });
        // Fixture League only: week 15 (won round 1) and week 16 (round 2, still open). Second Fixture League: not in it.
        await expect(card(page).locator('.mls-week-summary').first()).toHaveText('1 league · 2 weeks');
        await expect(card(page).locator('.mls-week-status')).toHaveText('Provisional');
        await expect(card(page).locator('.mls-recap-foot')).toContainText('Provisional until your last bracket game is final');
        await expect(card(page)).toContainText('1 league with no winners\' bracket game for you');
        const top = card(page).locator('.mls-recap-table.is-mvp .mls-recap-row:not(.mls-recap-headrow)').first();
        await expect(top.locator('.mls-recap-verdict')).toHaveText(/^\+\d+$/);
        // Only the weekly view's own week 16 was read for it; no week 15.
        expect(requested.filter(r => r.startsWith(FIXTURE_LEAGUE2_ID) && !r.endsWith('|16'))).toHaveLength(0);
        await expectClean(page, state);
    });

    test('Playoffs, out in round 1: that league counts its one week; Week brings the weekly view back', async ({ page }) => {
        await setup(page, { bracket1: 'out' });
        await modes(page).nth(2).click();
        await expect(card(page).locator('.mls-recap-table.is-mvp')).toBeVisible({ timeout: 20000 });
        await expect(card(page).locator('.mls-week-summary').first()).toHaveText('1 league · 1 week');
        await expect(card(page).locator('.mls-week-status')).toHaveText('Final');
        await modes(page).nth(0).click();
        await expect(card(page).locator('.mls-week-title')).toHaveText(/^Week 16/);
        await expect(card(page).locator('.mls-week-modes')).toHaveCount(1);
    });

    test('a bracket that did not load says so, and Refresh tries again', async ({ page }) => {
        await setup(page, { bracket1: 'fail' });
        await modes(page).nth(2).click();
        await expect(card(page)).toContainText("Couldn't read from Sleeper: Fixture League", { timeout: 20000 });
        await expect(card(page)).toContainText('None of your Sleeper leagues has you in a winners\' bracket game yet');
    });

    test('Export Recap is there for the view, and leaving the tab goes back to the week', async ({ page }) => {
        await setup(page);
        await modes(page).nth(1).click();
        await expect(card(page).locator('#exportScoreboardBtn')).toBeVisible({ timeout: 20000 });
        await showTab(page, 'lineup');
        await showTab(page, 'scoreboard');
        await expect(card(page).locator('.mls-week-title')).toHaveText(/^Week 16/);
    });

    test('Season: Steals of your drafts and Fell short, from pick cost in his own position against finish', async ({ page }) => {
        const { state } = await setup(page);
        // Every regular-season week's stats, from the 2025 fixtures (the helpers only have a few 2026 weeks).
        await page.route(/sleeper\.app\/v1\/stats\/nfl\/regular\/2026\/\d+$/, route => route.fulfill({ contentType: 'application/json', body: fixture(`stats-2025-${route.request().url().match(/\/(\d+)$/)[1]}.json`) }));
        await modes(page).nth(1).click();
        await expect(card(page).locator('.mls-season-loading')).toHaveCount(0, { timeout: 20000 });
        const steals = card(page).locator('.mls-recap-table.is-steal');
        await expect(steals).toBeVisible();
        await expect(steals.locator('.mls-recap-name').first()).toContainText('London');
        await expect(steals).toContainText('finished WR1');
        // Jefferson went WR1 and finished 12th of the fixture's 12: still inside the first tier of twelve, so not a fall-short.
        await expect(card(page).locator('[aria-label="Fell short"]')).toContainText('Nobody you picked early fell short');
        await expectClean(page, state);
    });

    test('weeks 12 to 14 say when the recaps open, with no mode choice yet', async ({ page }) => {
        await setup(page, { week: 13, clock: '2026-12-01T12:00:00Z' });
        await expect(card(page).locator('.mls-season-soon')).toContainText("open here after week 14's games");
        await expect(card(page).locator('.mls-week-modes')).toHaveCount(0);
    });

    test('once the championship week is behind us there is a Full season: the regular season plus your playoff games', async ({ page }) => {
        await setup(page, { week: 18, clock: '2027-01-05T12:00:00Z' });
        await expect(modes(page)).toHaveText(['Week 18', 'Regular season', 'Playoffs', 'Full season']);
        await expect(card(page).locator('.mls-season-soon')).toHaveCount(0);
        await modes(page).nth(3).click();
        await expect(card(page).locator('.mls-week-title')).toHaveText('Full season MVPs & LVPs');
        await expect(card(page).locator('.mls-season-loading')).toHaveCount(0, { timeout: 20000 });
        await expect(card(page).locator('.mls-week-summary').first()).toHaveText('2 leagues · 16 weeks');
    });
});
