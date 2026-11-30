// Players' stat lines (improvements S57, js/mls/week/statLine.js): under a player's points, from Sleeper's week stats (the
// Scoreboard's one fetch, so Refresh updates them): on the Player Scoreboard's rows and on the Lineup tab's rows. Nothing
// before his game, nothing for a player with no box score, and no lines at all (no toast, no error) when the stats fail.
//
// Fixtures: mls-root-kickoff-find.spec.mjs's Sunday: BUF @ BAL final, the 1:00 games under way, MIN @ CHI at night.
import { test, expect } from '@playwright/test';
import { openApp, expectClean, showTab, seedMls, FIXTURE_LEAGUE_ID, FIXTURE_LEAGUE2_ID } from './helpers.mjs';
import { readFileSync } from 'node:fs';

const SUNDAY = new Date('2026-09-20T18:30:00Z');
const fixture = (name) => readFileSync(new URL(`./fixtures/sleeper/${name}`, import.meta.url), 'utf8');
const GAMES = [['BUF', 'BAL'], ['CIN', 'DAL'], ['LV', 'ATL'], ['DET', 'NYG'], ['HOU', 'PHI'], ['KC', 'DEN'], ['MIN', 'CHI']];
const scoreboard = () => ({
    events: GAMES.map(([a, b]) => {
        const [date, state] = a === 'BUF' ? ['2026-09-17T23:15:00Z', 'post'] : a === 'MIN' ? ['2026-09-21T00:20:00Z', 'pre'] : ['2026-09-20T17:00:00Z', 'in'];
        return { date, status: { type: { state } }, competitions: [{ competitors: [{ team: { abbreviation: a }, homeAway: 'away' }, { team: { abbreviation: b }, homeAway: 'home' }] }] };
    }),
});
// Box scores for the week, on top of the fixture's points: Allen (QB, BUF, final) runs a little, Chase (WR, CIN, live),
// Jefferson (WR, MIN, hasn't played), Tucker (K, BAL) and the Ravens' defense.
const BOX = {
    4984: { pass_cmp: 22, pass_att: 31, pass_yd: 268, pass_td: 2, pass_int: 1, rush_att: 4, rush_yd: 18 },
    4866: { rec: 7, rec_tgt: 9, rec_yd: 94, rec_td: 1 },
    6794: { rec: 3, rec_tgt: 4, rec_yd: 30 },
    17: { fgm: 3, fga: 4, fgm_lng: 47, xpm: 2, xpa: 2 },
    BAL: { int: 1, sack: 3, pts_allow: 17 },
};
const statsWith = (box) => {
    const data = JSON.parse(fixture('stats-2026-2.json'));
    Object.entries(box).forEach(([id, s]) => { data[id] = { ...(data[id] || {}), ...s }; });
    return data;
};

const card = (page) => page.locator('#thisWeekCard');
const board = (page) => card(page).locator('.mls-week-fold[data-fold="root"]');
const rowOf = (page, name) => board(page).locator('.mls-root-row').filter({ has: page.locator('.mls-root-name', { hasText: name }) }).first();

async function setup(page, { stats = BOX, fail = false } = {}) {
    const ref = { box: stats };
    await page.clock.setFixedTime(SUNDAY);
    const state = await openApp(page, '/lineup/');
    await page.clock.setFixedTime(SUNDAY);
    await page.route(/site\.api\.espn\.com\/apis\/site\/v2\/sports\/football\/nfl\/scoreboard/, route => route.fulfill({ json: scoreboard() }));
    await page.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE_ID}/matchups/\\d+$`), route => route.fulfill({ contentType: 'application/json', body: fixture('league-matchups-live.json') }));
    await page.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE2_ID}/matchups/\\d+$`), route => route.fulfill({ contentType: 'application/json', body: fixture('league2-matchups.json') }));
    await page.route(/sleeper\.app\/v1\/stats\/nfl\/regular\/2026\/2$/, route => (fail ? route.fulfill({ status: 500, body: '' }) : route.fulfill({ json: statsWith(ref.box) })));
    await page.evaluate(() => localStorage.setItem('mls_scoreboard_folds', JSON.stringify({ final: false })));
    await seedMls(page);
    await page.fill('#sleeperLeagueId', FIXTURE_LEAGUE2_ID);
    await page.click('#mainSyncBtn');
    await expect(page.locator('#headerLeagueSelect option')).toHaveCount(2);
    await page.waitForLoadState('networkidle');
    return { state, ref };
}

test.describe('Players\' stat lines', () => {
    test('Player Scoreboard rows: a live player\'s line, none before his game, and a finished one\'s when his box opens', async ({ page }) => {
        const { state } = await setup(page);
        await showTab(page, 'scoreboard');
        await expect(board(page).locator('.mls-root-spot')).toBeVisible();
        await expect(rowOf(page, 'Chase').locator('.mls-stat-line')).toHaveText('7 rec, 94 yds, 1 TD (9 tgt)');
        // Jefferson's game hasn't started: no line, though Sleeper has a (stray) entry.
        await expect(rowOf(page, 'Jefferson')).toBeVisible();
        await expect(rowOf(page, 'Jefferson').locator('.mls-stat-line')).toHaveCount(0);
        // A finished game's players fold into "N finished": opened, Allen's line is his final one.
        await board(page).locator('.mls-root-fin-toggle').first().click();
        await expect(rowOf(page, 'Allen').locator('.mls-stat-line').first()).toHaveText('22/31, 268 yds, 2 TD, 1 INT · 4 rush, 18 yds');
        await expect(page.locator('.toast, .mls-toast')).toHaveCount(0);
        await expectClean(page, state);
    });

    test('Refresh updates a live line', async ({ page }) => {
        const { state, ref } = await setup(page);
        await showTab(page, 'scoreboard');
        await expect(rowOf(page, 'Chase').locator('.mls-stat-line')).toHaveText('7 rec, 94 yds, 1 TD (9 tgt)');
        ref.box = { ...BOX, 4866: { rec: 9, rec_tgt: 11, rec_yd: 131, rec_td: 2 } };
        await card(page).locator('[data-action="refreshThisWeek"]').click();
        await expect(rowOf(page, 'Chase').locator('.mls-stat-line')).toHaveText('9 rec, 131 yds, 2 TD (11 tgt)');
        await expectClean(page, state);
    });

    test('the Lineup tab\'s rows carry the same lines', async ({ page }) => {
        const { state } = await setup(page);
        await showTab(page, 'lineup');
        const slot = (name) => page.locator('#lineupTab .lineup-slot').filter({ hasText: name }).first();
        await expect(slot('Chase').locator('.mls-stat-line')).toHaveText('7 rec, 94 yds, 1 TD (9 tgt)');
        await expect(slot('Jefferson').locator('.mls-stat-line')).toHaveCount(0);
        await expectClean(page, state);
    });

    test('the week\'s stats fail to load: no lines, no toast, nothing in the console but a warning', async ({ page }) => {
        const { state } = await setup(page, { fail: true });
        await showTab(page, 'scoreboard');
        await expect(board(page).locator('.mls-root-spot')).toBeVisible();
        await expect(page.locator('.mls-stat-line')).toHaveCount(0);
        await showTab(page, 'lineup');
        await expect(page.locator('#lineupTab .lineup-slot').first()).toBeVisible();
        await expect(page.locator('.mls-stat-line')).toHaveCount(0);
        await expectClean(page, state);
    });
});
