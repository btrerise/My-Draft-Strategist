// The Simulator's starters against Sleeper's matchup (bug, Dec 20 2026): Sleeper's player list still had Mike Evans as
// Out after he'd played (15.6 points), so the Simulator left him off the opponent's side and gave 87% where the
// Dashboard, which keeps anyone with a result, gave 50%. A starter whose game has kicked off counts at his real points,
// whatever his listed status; and when the Simulator's points so far still don't add up to Sleeper's for a side, the
// results say so.
//
// Fixtures: the Fixture League on the Monday night of week 2 (league-matchups-live.json): every game final but MIN @ CHI
// and KC @ DEN. Butker (KC) hasn't played, so his 6 points come off, as in mls-final-window.spec.mjs: the opponent
// (roster 2) has 104: Lamar 24, Bijan 19, Gibbs 17, Nabers 14, Collins 12, Barkley 13, PHI DEF 5.
import { test, expect } from '@playwright/test';
import { openApp, expectClean, showTab, seedMls, seedSimRandom, routeScoreboard, FIXTURE_LEAGUE_ID } from './helpers.mjs';
import { readFileSync } from 'node:fs';

const MONDAY = new Date('2026-09-21T23:30:00Z'); // 7:30 PM ET, before both Monday kickoffs
const COLLINS = '7569'; // HOU, final, 12 points
const BARKLEY = '4892'; // PHI, final, 13 points
const BUTKER = '5095';
const fixture = (name) => readFileSync(new URL(`./fixtures/sleeper/${name}`, import.meta.url), 'utf8');
const matchups = () => JSON.stringify(JSON.parse(fixture('league-matchups-live.json')).map(e => {
    const pts = (e.players_points || {})[BUTKER];
    if (typeof pts !== 'number') return e;
    return { ...e, points: Math.round((e.points - pts) * 100) / 100, players_points: { ...e.players_points, [BUTKER]: 0 } };
}));
const GAMES = [['BUF', 'BAL'], ['CIN', 'DAL'], ['LV', 'ATL'], ['DET', 'NYG'], ['HOU', 'PHI'], ['KC', 'DEN'], ['MIN', 'CHI']];
const scoreboard = {
    events: GAMES.map(([a, b]) => {
        const [date, state] = a === 'MIN' ? ['2026-09-22T00:15:00Z', 'pre'] : a === 'KC' ? ['2026-09-22T01:15:00Z', 'pre'] : ['2026-09-20T17:00:00Z', 'post'];
        return { date, status: { type: { state } }, competitions: [{ competitors: [{ team: { abbreviation: a }, homeAway: 'away' }, { team: { abbreviation: b }, homeAway: 'home' }] }] };
    }),
};

// players: changes to Sleeper's player list, by id.
async function runSim(page, players = {}) {
    await page.clock.setFixedTime(MONDAY);
    const state = await openApp(page, '/lineup/', {
        beforeGoto: async (p) => {
            await p.route(/sleeper\.app\/v1\/players\/nfl$/, route => {
                const map = JSON.parse(fixture('players-nfl.json'));
                for (const [id, change] of Object.entries(players)) map[id] = { ...map[id], ...change };
                route.fulfill({ json: map });
            });
        },
    });
    await page.clock.setFixedTime(MONDAY);
    await routeScoreboard(page, route => route.fulfill({ json: scoreboard }));
    await page.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE_ID}/matchups/\\d+$`), route => route.fulfill({ contentType: 'application/json', body: matchups() }));
    await seedSimRandom(page);
    await seedMls(page);
    await showTab(page, 'lineup');
    await page.click('#run-sim-btn');
    const card = page.locator('#monte-carlo-results .simulation-card');
    await expect(card).toBeVisible({ timeout: 15000 });
    const opponent = card.locator('.sim-team-column').nth(1);
    return { state, card, opponent };
}

test.describe('Simulator starters match Sleeper', () => {
    test('a starter listed Out who has played counts at his real points', async ({ page }) => {
        const { state, card, opponent } = await runSim(page, { [COLLINS]: { injury_status: 'Out' } });
        const row = opponent.locator('.sim-player-row', { hasText: 'Nico Collins' });
        await expect(row).toHaveCount(1);
        await expect(row).toContainText('12 pts (actual)');
        await expect(opponent.locator('.sim-player-row')).toHaveCount(8);
        await expect(card.locator('.sim-check-note')).toHaveCount(0);
        await expectClean(page, state);
    });

    test("a side whose points so far don't add up to Sleeper's is flagged", async ({ page }) => {
        // Barkley's team in the player list is out of date (a trade Sleeper's list hasn't caught up with): KC hasn't
        // kicked off, so the Simulator projects him, while Sleeper has his 13 points.
        const { state, card } = await runSim(page, { [BARKLEY]: { team: 'KC' } });
        const note = card.locator('.sim-check-note');
        await expect(note).toHaveCount(1);
        await expect(note).toContainText("Opponent: points so far here are 91, Sleeper has 104");
        await expect(note).toContainText('Not counted as played: Saquon Barkley (13).');
        await expectClean(page, state);
    });
});
