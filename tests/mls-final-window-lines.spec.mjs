// The Final Window's Optimal stat lines (improvements S37, js/mls/week/optimalLines.js and week/thisWeek.js's
// statLinesHTML): for each live player, the full-game line that flips each open matchup, in that league's scoring.
//
// Fixtures: mls-final-window.spec.mjs's Monday night (MIN @ CHI and KC @ DEN left): your Justin Jefferson (WR, MIN)
// against their Harrison Butker (K, KC) in all three leagues: Fixture League down 6, Second up 42.2 (settled), Third down
// 2. Here the leagues score yards too (the fixtures' scoring has only rec and TDs), Third is half-PPR, and Jefferson's
// projection has a stat line (4 rec 43 yds, his 8.3 PPR points). Butker is a kicker: points only.
import { test, expect } from '@playwright/test';
import { openApp, expectClean, showTab, seedMls, FIXTURE_LEAGUE_ID, FIXTURE_LEAGUE2_ID, FIXTURE_LEAGUE3_ID } from './helpers.mjs';
import { readFileSync } from 'node:fs';

const MONDAY = new Date('2026-09-21T23:30:00Z'); // 7:30 PM ET, before both Monday kickoffs
const LIVE = new Date('2026-09-22T01:00:00Z');   // MIN @ CHI in the 3rd quarter, KC @ DEN still to come
const SUNDAY_NIGHT = new Date('2026-09-20T23:30:00Z'); // 7:30 PM ET Sunday, before SNF
const BUTKER = '5095';
const JEFFERSON = '6794';
const fixture = (name) => readFileSync(new URL(`./fixtures/sleeper/${name}`, import.meta.url), 'utf8');
const benchButker = (name) => JSON.stringify(JSON.parse(fixture(name)).map(e => {
    const pts = (e.players_points || {})[BUTKER];
    if (typeof pts !== 'number') return e;
    return { ...e, points: Math.round((e.points - pts) * 100) / 100, players_points: { ...e.players_points, [BUTKER]: 0 } };
}));
const GAMES = [['BUF', 'BAL'], ['CIN', 'DAL'], ['LV', 'ATL'], ['DET', 'NYG'], ['HOU', 'PHI'], ['KC', 'DEN'], ['MIN', 'CHI']];
// live: MIN @ CHI under way. sunday: Sunday night, MIN @ CHI on SNF and KC @ DEN on Monday.
const scoreboard = (live, sunday = false) => ({
    events: GAMES.map(([a, b]) => {
        const [date, state] = a === 'MIN' ? [sunday ? '2026-09-21T00:20:00Z' : '2026-09-22T00:15:00Z', live ? 'in' : 'pre'] : a === 'KC' ? ['2026-09-22T01:15:00Z', 'pre'] : ['2026-09-20T17:00:00Z', 'post'];
        const status = state === 'in' ? { type: { state }, period: 3, clock: 600 } : { type: { state } };
        return { date, status, competitions: [{ competitors: [{ team: { abbreviation: a }, homeAway: 'away' }, { team: { abbreviation: b }, homeAway: 'home' }] }] };
    }),
});
// Butker out of the lineup (an empty slot), for Sunday night: then only Jefferson (SNF) is live in these leagues.
const dropButker = (name) => JSON.stringify(JSON.parse(benchButker(name)).map(e => ({ ...e, starters: (e.starters || []).map(id => (id === BUTKER ? '0' : id)) })));
const withScoring = (name, extra) => {
    const l = JSON.parse(fixture(name));
    return { ...l, scoring_settings: { ...l.scoring_settings, pass_yd: 0.04, rush_yd: 0.1, rec_yd: 0.1, ...extra } };
};
const projections = () => {
    const p = JSON.parse(fixture('projections-2026-2.json'));
    p[JEFFERSON] = { ...p[JEFFERSON], rec_tgt: 6, rec: 4, rec_yd: 43, rec_td: 0 };
    return p;
};

const card = (page) => page.locator('#thisWeekCard');
const section = (page) => card(page).locator('.mls-week-fold[data-fold="final"]');
const part = (page) => section(page).locator('.mls-fw-sl-part');

async function addLeague(page, id, count) {
    await page.fill('#sleeperLeagueId', id);
    await page.click('#mainSyncBtn');
    await expect(page.locator('#headerLeagueSelect option')).toHaveCount(count);
}
async function setup(page, when, { failStats = false, sundayBestBall = false } = {}) {
    const sunday = when === SUNDAY_NIGHT;
    await page.clock.setFixedTime(when);
    const state = await openApp(page, '/lineup/');
    await page.clock.setFixedTime(when);
    await page.route(/site\.api\.espn\.com\/apis\/site\/v2\/sports\/football\/nfl\/scoreboard/, route => route.fulfill({ json: scoreboard(when === LIVE, sunday) }));
    await page.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE_ID}$`), route => route.fulfill({ json: withScoring('league.json') }));
    await page.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE2_ID}$`), route => route.fulfill({ json: withScoring('league2.json') }));
    await page.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE3_ID}$`), route => route.fulfill({ json: sundayBestBall ? (l => ({ ...l, settings: { ...l.settings, best_ball: 1 } }))(withScoring('league3.json', { rec: 0.5 })) : withScoring('league3.json', { rec: 0.5 }) }));
    await page.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE_ID}/matchups/\\d+$`), route => route.fulfill({ contentType: 'application/json', body: sundayBestBall ? dropButker('league-matchups-live.json') : benchButker('league-matchups-live.json') }));
    await page.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE2_ID}/matchups/\\d+$`), route => route.fulfill({ contentType: 'application/json', body: sundayBestBall ? dropButker('league2-matchups.json') : benchButker('league2-matchups.json') }));
    await page.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE3_ID}/matchups/\\d+$`), route => route.fulfill({ contentType: 'application/json', body: benchButker('league3-matchups.json') }));
    await page.route(/sleeper\.app\/v1\/projections\/nfl\/regular\/2026\/2$/, route => route.fulfill({ json: projections() }));
    // This week's box score: Jefferson has 3 catches for 40 yards in the 3rd quarter.
    await page.route(/sleeper\.app\/v1\/stats\/nfl\/regular\/2026\/2$/, route => (failStats
        ? route.fulfill({ status: 500, body: 'down' })
        : route.fulfill({ json: { [JEFFERSON]: { rec: 3, rec_yd: 40, rec_tgt: 4, pts_ppr: 7, pts_half_ppr: 5.5, pts_std: 4 } } })));
    await seedMls(page);
    await addLeague(page, FIXTURE_LEAGUE2_ID, 2);
    await addLeague(page, FIXTURE_LEAGUE3_ID, 3);
    await page.waitForLoadState('networkidle');
    await showTab(page, 'scoreboard');
    await expect(card(page).locator('.mls-week-fold[data-fold="league"]')).toBeVisible();
    return state;
}

test.describe('Final Window: Optimal stat lines', () => {
    test('Monday night before kickoff: each card has its stat lines in its league\'s scoring; the summary, yours first', async ({ page }) => {
        const state = await setup(page, MONDAY);
        await expect(part(page)).toBeVisible();
        await expect(part(page).locator('h4')).toHaveText('Optimal stat lines');
        // Scoring is stored at sync.
        const scoring = await page.evaluate(() => JSON.parse(localStorage.getItem('mls_leagues') || '[]').map(l => l.scoring && l.scoring.rec));
        expect(scoring.sort()).toEqual([0.5, 1, 1]);

        // In each open matchup's card, in place of the points What if… table: yours first, the TD rows from here.
        const matches = section(page).locator('.mls-fw-match');
        const first = matches.filter({ hasText: /^\s*Fixture League/ });
        const third = matches.filter({ hasText: 'Third Fixture League' });
        for (const m of [first, third]) {
            const lines = m.locator('.mls-fw-lines .mls-fw-sl-line');
            await expect(lines).toHaveCount(2);
            // His name, then a row per TD count.
            await expect(lines.nth(0).locator('.mls-fw-sl-who')).toHaveText('WR Justin Jefferson');
            const rows = lines.nth(0).locator('.mls-fw-sl-rows li');
            await expect(rows.nth(0)).toHaveText(/^needs \d+ rec \d+ yds$/);
            await expect(rows.nth(0).locator('b')).toHaveText(/^\d+ rec \d+ yds$/);
            await expect(rows.nth(1)).toHaveText(/^(or \d+ rec \d+ yds \+ TD|any line \+ TD)$/);
            await expect(lines.nth(1).locator('.mls-fw-sl-who')).toHaveText('K Harrison Butker');
            await expect(lines.nth(1).locator('.mls-fw-sl-rows li')).toHaveText([/^keep him under \d+\.\d pts \((no FG|\d FGs? at most)\)$/]);
            await expect(m.locator('.mls-fw-whatif-toggle')).toHaveCount(0);
        }
        // Half-PPR (Third) and PPR (Fixture League) give different lines.
        expect(await first.locator('.mls-fw-sl-line').first().textContent()).not.toEqual(await third.locator('.mls-fw-sl-line').first().textContent());

        // The summary under the cards: yours first, with the chip and the leagues.
        const rows = part(page).locator('.mls-fw-sl');
        await expect(rows).toHaveCount(2);
        await expect(rows.nth(0)).toContainText('Justin Jefferson');
        await expect(rows.nth(0).locator('.mls-fw-swing-badge')).toHaveText('swings 2 W');
        await expect(rows.nth(0).locator('.mls-fw-sl-leagues')).toContainText('Fixture League');
        await expect(rows.nth(1)).toContainText('Harrison Butker');
        await expect(part(page).locator('.mls-fw-sl-fallback')).toHaveCount(0);
        await expectClean(page, state);
    });

    test('Mid-game: his box score so far is part of the line', async ({ page }) => {
        const state = await setup(page, LIVE);
        const line = section(page).locator('.mls-fw-lines .mls-fw-sl-line').filter({ hasText: 'Justin Jefferson' }).first();
        await expect(line).toBeVisible();
        // At least the 3 catches for 40 yards he has.
        const [, rec, yds] = (await line.textContent()).match(/(\d+) rec (\d+) yds/);
        expect(Number(rec)).toBeGreaterThanOrEqual(3);
        expect(Number(yds)).toBeGreaterThanOrEqual(40);
        await expectClean(page, state);
    });

    test('The live stats fail: points, the What if… tables stay, and a note says so', async ({ page }) => {
        const state = await setup(page, MONDAY, { failStats: true });
        await expect(part(page).locator('.mls-fw-sl-fallback')).toContainText("Live stats didn't load");
        const cards = section(page).locator('.mls-fw-match');
        await expect(cards.first().locator('.mls-fw-whatif-toggle')).toHaveCount(1);
        await expect(section(page).locator('.mls-fw-lines')).toHaveCount(0);
        await expect(part(page).locator('.mls-fw-sl').first()).toContainText('Justin Jefferson');
        await expectClean(page, state);
    });

    test('Sunday night: a Best Ball league\'s Monday player no longer keeps the window off', async ({ page }) => {
        const state = await setup(page, SUNDAY_NIGHT, { sundayBestBall: true });
        await expect(section(page)).toBeVisible();
        await expect(section(page).locator('.mls-week-fold-toggle')).toContainText('MIN @ CHI');
        await expect(section(page).locator('.mls-week-fold-toggle')).not.toContainText('KC @ DEN');
        await expect(section(page).locator('.mls-fw-note')).toContainText(['Not counted, Best Ball']);
        await expectClean(page, state);
    });
});
