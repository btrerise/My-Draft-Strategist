// The Final Window's Optimal stat lines (improvements S37, js/mls/week/optimalLines.js and week/thisWeek.js's
// statLinesHTML): for each live player, the full-game line that flips each open matchup, in that league's scoring.
//
// Fixtures: mls-final-window.spec.mjs's Monday night (MIN @ CHI and KC @ DEN left): your Justin Jefferson (WR, MIN)
// against their Harrison Butker (K, KC) in all three leagues: Fixture League down 6, Second up 42.2 (settled), Third down
// 2. Here the leagues score yards too (the fixtures' scoring has only rec and TDs), Third is half-PPR, and Jefferson's
// projection has a stat line (4 rec 43 yds, his 8.3 PPR points). Butker is a kicker: points only.
import { test, expect } from '@playwright/test';
import { openApp, expectClean, showTab, seedMls, FIXTURE_LEAGUE_ID, FIXTURE_LEAGUE2_ID, FIXTURE_LEAGUE3_ID, routeScoreboard } from './helpers.mjs';
import { readFileSync } from 'node:fs';

const MONDAY = new Date('2026-09-21T23:30:00Z'); // 7:30 PM ET, before both Monday kickoffs
const LIVE = new Date('2026-09-22T01:00:00Z');   // MIN @ CHI in the 3rd quarter, KC @ DEN still to come
const SUNDAY_NIGHT = new Date('2026-09-20T23:30:00Z'); // 7:30 PM ET Sunday, before SNF
const BUTKER = '5095';
const JEFFERSON = '6794';
const fixture = (name) => readFileSync(new URL(`./fixtures/sleeper/${name}`, import.meta.url), 'utf8');
// lead: the opponent's extra points (roster 2), as mls-final-window.spec.mjs's.
const benchButker = (name, lead = 0) => JSON.stringify(JSON.parse(fixture(name)).map(e => {
    const pts = (e.players_points || {})[BUTKER];
    if (typeof pts !== 'number') return e;
    const extra = e.roster_id === 2 ? lead : 0;
    return { ...e, points: Math.round((e.points - pts + extra) * 100) / 100, players_points: { ...e.players_points, [BUTKER]: 0 } };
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
    await routeScoreboard(page, route => route.fulfill({ json: scoreboard(when === LIVE, sunday) }));
    await page.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE_ID}$`), route => route.fulfill({ json: withScoring('league.json') }));
    await page.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE2_ID}$`), route => route.fulfill({ json: withScoring('league2.json') }));
    await page.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE3_ID}$`), route => route.fulfill({ json: sundayBestBall ? (l => ({ ...l, settings: { ...l.settings, best_ball: 1 } }))(withScoring('league3.json', { rec: 0.5 })) : withScoring('league3.json', { rec: 0.5 }) }));
    await page.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE_ID}/matchups/\\d+$`), route => route.fulfill({ contentType: 'application/json', body: sundayBestBall ? dropButker('league-matchups-live.json') : benchButker('league-matchups-live.json') }));
    await page.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE2_ID}/matchups/\\d+$`), route => route.fulfill({ contentType: 'application/json', body: sundayBestBall ? dropButker('league2-matchups.json') : benchButker('league2-matchups.json') }));
    await page.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE3_ID}/matchups/\\d+$`), route => route.fulfill({ contentType: 'application/json', body: benchButker('league3-matchups.json', when === LIVE ? -6 : 0) }));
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

// A busier Monday: BUF @ BAL too, so Allen, Lamar, Henry, Tucker and the Ravens are live with Jefferson and Butker,
// each projected with a stat line, and the margins set near even at projection.
const BUSY_IDS = ['4984', '4881', '3198', '17', 'BAL', '5095', '6794'];
const BUSY_PROJ = {
    4984: { pass_cmp: 21, pass_att: 32, pass_yd: 235, pass_td: 1.7, rush_att: 6, rush_yd: 35, rush_td: 0.3, pts_ppr: 22, pts_half_ppr: 22, pts_std: 22 },
    4881: { pass_cmp: 18, pass_att: 27, pass_yd: 210, pass_td: 1.5, rush_att: 9, rush_yd: 55, rush_td: 0.3, pts_ppr: 22, pts_half_ppr: 22, pts_std: 22 },
    3198: { rush_att: 19, rush_yd: 88, rush_td: 0.8, rec: 1.5, rec_yd: 10, pts_ppr: 16, pts_half_ppr: 15, pts_std: 14 },
    6794: { rec_tgt: 9, rec: 6, rec_yd: 85, rec_td: 0.5, pts_ppr: 17.5, pts_half_ppr: 14.5, pts_std: 11.5 },
    17: { pts_ppr: 8, pts_half_ppr: 8, pts_std: 8 }, BAL: { pts_ppr: 7, pts_half_ppr: 7, pts_std: 7 }, 5095: { pts_ppr: 8, pts_half_ppr: 8, pts_std: 8 },
};
const busyBody = (name, offset) => {
    const m = JSON.parse(fixture(name));
    const sum = (e) => (e.starters || []).filter(id => BUSY_IDS.includes(id)).reduce((t, id) => t + (BUSY_PROJ[id]?.pts_ppr || 0), 0);
    const out = m.map(e => ({ ...e, players_points: { ...e.players_points, ...Object.fromEntries(BUSY_IDS.map(id => [id, 0])) } }));
    out[0].points = 70;
    out[1].points = Math.round((70 + sum(m[0]) - sum(m[1]) - offset) * 10) / 10;
    return JSON.stringify(out);
};
async function setupBusy(page) {
    const when = MONDAY;
    await page.clock.setFixedTime(when);
    const state = await openApp(page, '/lineup/');
    await page.clock.setFixedTime(when);
    const games = GAMES.map(([a, b]) => [a, b, a === 'BUF' || a === 'MIN' ? '2026-09-22T00:15:00Z' : (a === 'KC' ? '2026-09-22T01:15:00Z' : null)]);
    await routeScoreboard(page, route => route.fulfill({ json: { events: games.map(([a, b, d]) => ({ date: d || '2026-09-20T17:00:00Z', status: { type: { state: d ? 'pre' : 'post' } }, competitions: [{ competitors: [{ team: { abbreviation: a }, homeAway: 'away' }, { team: { abbreviation: b }, homeAway: 'home' }] }] })) } }));
    await page.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE_ID}$`), route => route.fulfill({ json: withScoring('league.json') }));
    await page.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE2_ID}$`), route => route.fulfill({ json: withScoring('league2.json', { pass_td: 6 }) }));
    await page.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE3_ID}$`), route => route.fulfill({ json: withScoring('league3.json', { rec: 0.5 }) }));
    await page.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE_ID}/matchups/\\d+$`), route => route.fulfill({ contentType: 'application/json', body: busyBody('league-matchups-live.json', -4) }));
    await page.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE2_ID}/matchups/\\d+$`), route => route.fulfill({ contentType: 'application/json', body: busyBody('league2-matchups.json', 3) }));
    await page.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE3_ID}/matchups/\\d+$`), route => route.fulfill({ contentType: 'application/json', body: busyBody('league3-matchups.json', 1) }));
    await page.route(/sleeper\.app\/v1\/projections\/nfl\/regular\/2026\/2$/, route => route.fulfill({ json: { ...JSON.parse(fixture('projections-2026-2.json')), ...BUSY_PROJ } }));
    await page.route(/sleeper\.app\/v1\/stats\/nfl\/regular\/2026\/2$/, route => route.fulfill({ json: {} }));
    await seedMls(page);
    await addLeague(page, FIXTURE_LEAGUE2_ID, 2);
    await addLeague(page, FIXTURE_LEAGUE3_ID, 3);
    await page.waitForLoadState('networkidle');
    await showTab(page, 'scoreboard');
    await expect(section(page).locator('.mls-fw-lines').first()).toBeVisible();
    return state;
}

test.describe('Final Window: Optimal stat lines', () => {
    test('Monday night before kickoff: each card has its stat lines in its league\'s scoring, yours first, a row per TD count', async ({ page }) => {
        const state = await setup(page, MONDAY);
        // Scoring is stored at sync.
        const scoring = await page.evaluate(() => JSON.parse(localStorage.getItem('mls_leagues') || '[]').map(l => l.scoring && l.scoring.rec));
        expect(scoring.sort()).toEqual([0.5, 1, 1]);

        // In each open matchup's card, in place of the points What if… table, and with a short points line above.
        const matches = section(page).locator('.mls-fw-match');
        const first = matches.filter({ hasText: /^\s*Fixture League/ });
        const third = matches.filter({ hasText: 'Third Fixture League' });
        // Round 7: the margin at projection too; round 8: once, when it's the same (Jefferson's and Butker's cancel).
        await expect(first.locator('.mls-fw-need')).toHaveText('Down 6.0 now and at projection · 2 to play');
        // Both players swing both matchups, in both cards: one line under the sub-heading (round 7), none in the cards,
        // no chip on each.
        await expect(section(page).locator('.mls-fw-sl-every')).toHaveText(['Every player tonight swings both of your live matchups. Each line has everyone else at his projection.']);
        await expect(first.locator('.mls-fw-sl-every')).toHaveCount(0);
        await expect(first.locator('.mls-fw-swing-badge')).toHaveCount(0);
        for (const m of [first, third]) {
            const lines = m.locator('.mls-fw-lines .mls-fw-sl-line');
            await expect(lines).toHaveCount(2);
            // His name line says what he must do and opens his rows; closed, the row for his projected TDs (none here).
            const who = lines.nth(0).locator('button.mls-fw-sl-who');
            await expect(who).toHaveText('WR Justin Jefferson needs');
            await expect(who).toHaveAttribute('aria-expanded', 'false');
            await expect(who.locator('svg.chevron')).toHaveAttribute('aria-hidden', 'true');
            await expect(who.locator('svg.chevron')).toHaveClass(/chevron-flip/); // down when closed (round 7)
            const shown = lines.nth(0).locator('.mls-fw-sl-rows li:not([hidden])');
            await expect(shown).toHaveCount(1);
            await expect(shown.locator('.mls-fw-sl-td')).toHaveText('no TD');
            await expect(shown.locator('b')).toHaveText(/^\d+ rec \d+ yds$/);
            await who.click();
            await expect(who).toHaveAttribute('aria-expanded', 'true');
            const all = lines.nth(0).locator('.mls-fw-sl-rows li:not([hidden])');
            expect(await all.count()).toBeGreaterThanOrEqual(2);
            await expect(all.nth(1).locator('.mls-fw-sl-td')).toHaveText('with 1 TD');
            await expect(all.nth(1).locator('b')).toHaveText(/^(\d+ rec \d+ yds|any line)$/);
            // Their kicker: one row, no label, no toggle.
            await expect(lines.nth(1).locator('.mls-fw-sl-who')).toHaveText('K Harrison Butker keep him under');
            await expect(lines.nth(1).locator('button')).toHaveCount(0);
            await expect(lines.nth(1).locator('.mls-fw-sl-rows li')).toHaveText([/^\d+\.\d pts \((no FG; (1 XP is|\d+ XPs are) fine|no FG, not even an XP|\d FGs?( and (1 XP|\d+ XPs))? at most)\)$/]);
            await expect(m.locator('.mls-fw-whatif-toggle, .mls-fw-sl-all')).toHaveCount(0);
        }
        // Half-PPR (Third) and PPR (Fixture League) give different lines.
        expect(await first.locator('.mls-fw-sl-rows').first().textContent()).not.toEqual(await third.locator('.mls-fw-sl-rows').first().textContent());
        // An opened player stays open when the section is drawn again (folded and opened).
        const fold = section(page).locator('.mls-week-fold-toggle').first();
        await fold.click();
        await fold.click();
        await expect(first.locator('button.mls-fw-sl-who').first()).toHaveAttribute('aria-expanded', 'true');
        await expect(first.locator('.mls-fw-sl-line').first().locator('.mls-fw-sl-rows li:not([hidden])')).not.toHaveCount(1);
        // No summary list under the cards (round 4), no fallback note.
        await expect(section(page).locator('.mls-fw-sl-fallback, .mls-fw-sl-quiet')).toHaveCount(0);
        await expectClean(page, state);
    });

    // Third Fixture League 4 up here rather than 2 down (Q4a): from 2 down, Jefferson half through his game had to
    // outscore Butker by 2 more, which needs a kicker's dud under 2 points: 0.9% on the normal curve, under the 0.5%
    // "settled" line on the skewed one, so with nothing at stake the window had no lines to show. With a WR's wider spread
    // (Q4g) more than one matchup rides on him, so a "swings 2 W" follows his name line.
    test('Mid-game: his box score so far is part of the line', async ({ page }) => {
        const state = await setup(page, LIVE);
        const line = section(page).locator('.mls-fw-lines .mls-fw-sl-line').filter({ hasText: 'Justin Jefferson' }).first();
        await expect(line).toBeVisible();
        // Round 6: what he has so far on his name line, and the row shown says it's the full game.
        await expect(line.locator('.mls-fw-sl-who')).toContainText('WR Justin Jefferson 3 rec 40 yds so far · needs');
        const shown = line.locator('.mls-fw-sl-rows li:not([hidden])');
        await expect(shown.locator('.mls-fw-sl-full')).toHaveText('full game');
        // At least the 3 catches for 40 yards he has.
        const [, rec, yds] = (await shown.locator('b').textContent()).match(/(\d+) rec (\d+) yds/);
        expect(Number(rec)).toBeGreaterThanOrEqual(3);
        expect(Number(yds)).toBeGreaterThanOrEqual(40);
        await expectClean(page, state);
    });

    test('The live stats fail: points, the What if… tables stay, and a note says so', async ({ page }) => {
        const state = await setup(page, MONDAY, { failStats: true });
        await expect(section(page).locator('.mls-fw-sl-fallback')).toContainText("Live stats didn't load");
        // Round 6: just under "What each matchup needs", above the cards.
        await expect(section(page).locator('.mls-fw-sub-row + .mls-fw-sl-fallback + .mls-fw-list')).toHaveCount(1);
        const cards = section(page).locator('.mls-fw-match');
        await expect(cards.first().locator('.mls-fw-whatif-toggle')).toHaveCount(1);
        await expect(section(page).locator('.mls-fw-lines')).toHaveCount(0);
        // The points sentence stays where there are no stat lines.
        await expect(cards.first().locator('.mls-fw-need')).toContainText('needs');
        await expectClean(page, state);
    });

    test('Sunday night: a Best Ball league\'s Monday player no longer keeps the window off', async ({ page }) => {
        const state = await setup(page, SUNDAY_NIGHT, { sundayBestBall: true });
        await expect(section(page)).toBeVisible();
        await expect(section(page).locator('.mls-week-fold-toggle')).toContainText('MIN @ CHI');
        await expect(section(page).locator('.mls-week-fold-toggle')).not.toContainText('KC @ DEN');
        await expect(section(page).locator('.mls-fw-note')).toContainText(['Not counted, Best Ball']);
        // One matchup: no swings sentence, just what the lines assume (round 8).
        await expect(section(page).locator('.mls-fw-sl-intro')).toHaveText('Each line has everyone else at his projection.');
        await expectClean(page, state);
    });

    test('A busy night: three players a card, the rest behind Show all; a running back doesn\'t move his QB', async ({ page }) => {
        const state = await setupBusy(page);
        const card1 = section(page).locator('.mls-fw-match').first();
        const lines = card1.locator('.mls-fw-sl-line');
        await expect(lines).toHaveCount(7);
        await expect(card1.locator('.mls-fw-sl-line:visible')).toHaveCount(3);
        await expect(card1.locator('.mls-fw-need')).toHaveText(/^Down \d+\.\d now · (up|down) \d+\.\d at projection · 7 to play$/);
        await expect(section(page).locator('.mls-fw-sl-intro')).toHaveText('Every player tonight swings all 3 of your live matchups. Each line has everyone else at his projection.');
        await expect(card1.locator('.mls-fw-sl-every')).toHaveCount(0);
        const all = card1.locator('.mls-fw-sl-all');
        await expect(all).toHaveText('Show all 7 players');
        await all.click();
        await expect(card1.locator('.mls-fw-sl-line:visible')).toHaveCount(7);
        await expect(all).toHaveText('Show fewer players');
        // Yours first, theirs after.
        const names = await lines.locator('.mls-fw-sl-who strong').allTextContents();
        // Their QB (Lamar, or Allen in Third) and their kicker are the last two.
        expect(names.slice(-1)).toEqual(['Harrison Butker']);
        expect(['Lamar Jackson', 'Josh Allen']).toContain(names[5]);
        expect(names.slice(0, 5)).toContain('Derrick Henry');
        // Henry's rushing isn't his QB's, and his 1.5 catches stay out of the line.
        const henry = lines.filter({ hasText: 'Derrick Henry' });
        await expect(henry.locator('.mls-fw-sl-qb')).toHaveCount(0);
        await expect(henry.locator('.mls-fw-sl-rows')).not.toContainText('rec');
        // A line past twice his projection reads "out of reach" rather than a 475-yard night.
        for (const t of await card1.locator('.mls-fw-sl-rows li').allTextContents()) {
            const m = t.match(/(\d+)\/(\d+) (\d+) yds/);
            if (m) expect(Number(m[3])).toBeLessThanOrEqual(2 * 235 + 1);
        }
        await expectClean(page, state);
    });
});
