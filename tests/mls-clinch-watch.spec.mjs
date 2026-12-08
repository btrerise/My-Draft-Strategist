// Clinch Watch (improvements S59; js/mls/week/clinchWatch.js, the proofs and words unit-tested in tests/unit/clinch.test.mjs):
// the Scoreboard section, the Dashboard card's line that opens it, and the week-end pop-up.
//
// The fixture league is mls-playoff-odds.spec.mjs's: six teams, three make the playoffs (the top seed gets a bye),
// Sleeper's week stubbed to 14, the last before the playoffs. Ace is 12-1, you're 8-5 and play Dee (7-6), Cam is 8-5 and
// plays Eve (6-7), Fay is 1-12. A win puts you in (9-5: only Ace and Cam can match you); a loss leaves you level on
// record with Dee (and Cam, if Cam loses), so points for decides.
import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { openApp, expectClean, showTab, seedMls, FIXTURE_LEAGUE_ID } from './helpers.mjs';

const fixture = (name) => JSON.parse(readFileSync(new URL(`./fixtures/sleeper/${name}`, import.meta.url), 'utf8'));
const NAMES = { 1: 'mds_test', 2: 'Ace', 3: 'Cam', 4: 'Dee', 5: 'Eve', 6: 'Fay' };
const RECORDS = { 1: [8, 5, 1500], 2: [12, 1, 1700], 3: [8, 5, 1450], 4: [7, 6, 1520], 5: [6, 7, 1400], 6: [1, 12, 1100] };
const WEEK14 = [[1, 4], [2, 6], [3, 5]];
const SPARE = { 2: ['8138', '9224'], 3: ['9480', '9488'], 5: ['9997', '10229'], 6: ['11566'] };
const FROM = { 1: 0, 4: 1 };

function rosters(records = RECORDS) {
    const base = fixture('league-rosters.json');
    return Object.keys(NAMES).map(Number).map(rid => {
        const from = rid in FROM ? base[FROM[rid]] : { players: SPARE[rid], starters: [], reserve: [], taxi: [] };
        const [w, l, fpts] = records[rid];
        return { ...from, roster_id: rid, owner_id: `90000${rid}`, league_id: FIXTURE_LEAGUE_ID, players: from.players || [],
            settings: { wins: w, losses: l, ties: 0, fpts, fpts_against: 1400 } };
    });
}
const users = () => Object.entries(NAMES).map(([rid, name]) => ({ user_id: `90000${rid}`, username: name.toLowerCase(), display_name: name, league_id: FIXTURE_LEAGUE_ID, metadata: {} }));
const STARTER = { 1: '4866', 2: '8138', 3: '9480', 4: '9509', 5: '9997', 6: '11566' };
const matchups = (pairs, scores = null) => pairs.flatMap(([a, b], i) => [a, b].map(rid => ({
    roster_id: rid, matchup_id: i + 1, starters: scores ? [STARTER[rid]] : [], players: scores ? [STARTER[rid]] : [],
    points: scores ? scores[rid] : 0, players_points: scores ? { [STARTER[rid]]: scores[rid] } : {},
})));
const espn = (state) => ({ events: [['CIN', 'ATL'], ['BUF', 'DET'], ['BAL', 'WAS']].map(([a, b]) => ({
    date: state === 'post' ? '2026-09-15T13:00:00Z' : '2026-09-15T20:00:00Z', status: { type: { state } },
    competitions: [{ competitors: [{ team: { abbreviation: a }, homeAway: 'away' }, { team: { abbreviation: b }, homeAway: 'home' }] }],
})) });

async function routeLeague(page, { week = 14, records = RECORDS, scores = null } = {}) {
    const league = fixture('league.json');
    league.settings = { ...league.settings, playoff_week_start: 15, playoff_teams: 3 };
    await page.route(/sleeper\.app\/v1\/state\/nfl$/, r => r.fulfill({ json: { ...fixture('state-nfl.json'), week, leg: week, display_week: week } }));
    await page.route(/sleeper\.app\/v1\/projections\/nfl\/regular\/2026\/\d+$/, r => r.fulfill({ json: fixture('projections-2026-2.json') }));
    await page.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE_ID}$`), r => r.fulfill({ json: league }));
    await page.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE_ID}/rosters$`), r => r.fulfill({ json: rosters(records) }));
    await page.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE_ID}/users$`), r => r.fulfill({ json: users() }));
    await page.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE_ID}/matchups/\\d+$`), r => r.fulfill({ json: matchups(WEEK14, scores) }));
    if (scores) await page.route(/site\.api\.espn\.com\/apis\/site\/v2\/sports\/football\/nfl\/scoreboard/, r => r.fulfill({ json: espn('post') }));
}

async function open(page, opts) {
    const state = await openApp(page, '/lineup/', { beforeGoto: (p) => routeLeague(p, opts) });
    await seedMls(page);
    await showTab(page, 'setup');
    return state;
}
const card = (page) => page.locator('#leagueCards > .mls-lc-card').filter({ has: page.locator('.mls-lc-name', { hasText: 'Fixture League' }) });
const section = (page) => page.locator('#thisWeekCard .mls-week-fold[data-fold="clinch"]');

test.describe('Clinch Watch', () => {
    test('the Dashboard line opens the Scoreboard section: what a win and a loss do, in words', async ({ page }) => {
        const state = await open(page);
        const line = card(page).locator('.mls-lc-clinch');
        await expect(line).toHaveText(/^Win and you're in · Lose: \d{1,2}%$/);
        await line.click();
        await expect(page.locator('#scoreboardTab')).toHaveClass(/\bactive\b/);
        const sec = section(page);
        await expect(sec.locator('.mls-week-fold-toggle')).toHaveText(/Clinch Watch1 league on the line/);
        await expect(sec.locator('.mls-week-fold-toggle')).toBeFocused();
        const c = sec.locator('.mls-cw-card');
        await expect(c).toHaveCount(1);
        await expect(c.locator('.mls-week-name')).toHaveText('Fixture League');
        await expect(c.locator('.mls-clinch-badge')).toHaveText('Playoff spot');
        await expect(c.locator('.mls-clinch-badge')).toHaveClass(/\bis-spot\b/);
        // A loss leaves you level with Dee, and with Cam if Cam loses too: points for, named with no gap (two teams).
        // Only the result with a condition ("Win In" is in the boxes below), and the points-for gaps on a line of their own.
        await expect(c.locator('.mls-cw-line')).toHaveText([/^Lose: you're in if you stay ahead of (Dee and Cam|Cam and Dee|Dee) on points for\.$/]);
        await expect(c.locator('.mls-cw-pf')).toHaveText(/^Points for: you (lead|trail) (Dee|Cam) by \d+\.\d(, (lead |trail )?(Dee|Cam) by \d+\.\d)?\.$/);
        await expect(c.locator('.mls-cw-branch').nth(0)).toHaveText('Win In');
        await expect(c.locator('.mls-cw-branch').nth(1)).toHaveText(/^Lose \d{1,2}%$/);
        // Before kickoff, a game to root for has no score yet.
        await expect(c.locator('.mls-cw-live')).toHaveCount(0);
        // Ace (clinched) isn't you, so no settled line; the note says how it's worked out.
        await expect(sec.locator('.mls-cw-note')).toContainText('The words go by the records');
        // It folds, and stays folded on a redraw.
        await sec.locator('.mls-week-fold-toggle').click();
        await expect(sec.locator('.mls-week-fold-body')).toBeHidden();
        await page.locator('#thisWeekCard [data-action="refreshThisWeek"]').click();
        await expect(section(page).locator('.mls-week-fold-body')).toBeHidden();
        await expectClean(page, state);
    });

    test('settled: no section, and no line on the card', async ({ page }) => {
        // You're 10-3 with Cam 8-5 the next best but one: in whatever happens.
        const state = await open(page, { records: { ...RECORDS, 1: [10, 3, 1600] } });
        await expect(card(page).locator('.mls-lc-odds')).toBeVisible();
        await expect(card(page).locator('.mls-lc-clinch')).toHaveCount(0);
        await showTab(page, 'scoreboard');
        await expect(page.locator('#thisWeekCard .mls-week-fold[data-fold="league"]')).toBeVisible();
        await expect(section(page)).toHaveCount(0);
        await expectClean(page, state);
    });

    test('Monday night: one pop-up with the totals once the week is final, and only once', async ({ page }) => {
        // Sleeper's week has moved on to 15; week 14's final scores: you beat Dee, so you're 9-5 and in.
        const state = await open(page, { week: 15, scores: { 1: 150, 4: 80, 3: 90, 5: 120, 2: 130, 6: 70 } });
        const toast = page.locator('.toast-message');
        await expect(toast).toHaveText('Week 14 is final. Playoffs clinched in 1 of 1 league.');
        expect(await page.evaluate(() => localStorage.getItem('mls_clinch_week_end'))).toMatch(/:14$/);
        // The regular season is over: no section.
        await showTab(page, 'scoreboard');
        await expect(section(page)).toHaveCount(0);
        await page.reload();
        await showTab(page, 'setup');
        await expect(card(page).locator('.mls-lc-odds')).toHaveText(/^Playoffs Clinched/);
        await expect(page.locator('.toast-message', { hasText: 'Week 14 is final' })).toHaveCount(0);
        await expectClean(page, state);
    });
});
