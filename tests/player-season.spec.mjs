// A player's season on his card (improvements U3b, js/shared/ui/seasonStats.js, js/mls/week/statSheet.js): the last eight weeks as
// bars, his totals and All games, in the league's scoring. Week 12, with Sleeper's answer for him stubbed.
import { test, expect } from '@playwright/test';
import { openApp, expectClean, showTab, seedMls, playerSeasonFixture } from './helpers.mjs';

const CHASE = '4866'; // the fixtures' id for him
const line = (rec, yd) => ({ rec, rec_tgt: rec + 3, rec_yd: yd, off_snp: 45, tm_off_snp: 60, pts_ppr: rec + yd / 10, pts_half_ppr: rec / 2 + yd / 10, pts_std: yd / 10 });
const WEEKS = { ...Object.fromEntries(Array.from({ length: 12 }, (_, i) => [i + 1, line(i + 1, 40)])), 6: null, 9: { gms_active: 1, gp: 0 } };

test.beforeEach(async ({ page }, info) => {
    await page.setViewportSize(info.project.name === 'phone' ? { width: 375, height: 812 } : { width: 1280, height: 800 });
});

async function setUp(page) {
    const state = await openApp(page, '/lineup/');
    const asked = [], weeks = { ...WEEKS };
    await page.route(/sleeper\.com\/stats\/nfl\/player\//, route => {
        const url = new URL(route.request().url());
        // His team threw 28 a game.
        if (url.pathname.endsWith('/TEAM_CIN')) return route.fulfill({ json: playerSeasonFixture('TEAM_CIN', '2026', 'week', Object.fromEntries(Object.keys(WEEKS).map(w => [w, { rec_tgt: 28 }]))) });
        asked.push(url.searchParams.get('grouping'));
        return route.fulfill({ json: playerSeasonFixture(CHASE, '2026', url.searchParams.get('grouping'), weeks) });
    });
    // The fixtures project week 2 only.
    await page.route(/sleeper\.app\/v1\/projections\/nfl\/regular\/2026\/1\d$/, route => route.fulfill({ json: {} }));
    await seedMls(page);
    await showTab(page, 'roster');
    await page.evaluate(async () => {
        const { State } = await import('/js/mls/state.js');
        State.currentNflWeek = 12;
        const { playerNameHTML } = await import('/js/shared/ui/playerCard.js');
        document.getElementById('rosterTab').insertAdjacentHTML('afterbegin', playerNameHTML({ name: "Ja'Marr Chase" }));
    });
    return { state, asked, weeks };
}
const games = (page) => page.locator('.pcard [data-section="games"]');
const open = (page) => page.locator('#rosterTab > .player-name-btn').click();
const close = async (page) => { await page.keyboard.press('Escape'); await expect(page.locator('.sheet-host')).toHaveCount(0); };

test('bars for the last eight finished weeks, totals and rank, and every game in All games', async ({ page }) => {
    const { state, asked } = await setUp(page);
    await open(page);
    await expect(games(page).locator('.pcard-bar-wk')).toHaveText(['4', '5', '6', '7', '8', '9', '10', '11']);
    await expect(games(page).locator('.pcard-bar')).toHaveCount(6); // week 6 his bye, week 9 sat out
    await expect(games(page).locator('.pcard-bar-none')).toHaveText(['BYE', 'DNP']);
    await expect(games(page)).toContainText(/9 games · WR\d in (half )?PPR|9 games · WR\d in standard/);
    await expect(games(page).locator('.pcard-tile')).toHaveText(['78Targets31% share', '51Catches', '360Yards', '0TDs', '75%Snaps']);

    const fold = games(page).locator('[data-fold="allgames"]');
    await expect(fold.locator('.pcard-game').first()).toBeHidden();
    await fold.locator('summary').click();
    // Newest first; this week (12), still being played, isn't there.
    await expect(fold.locator('.pcard-game')).toHaveCount(11);
    await expect(fold.locator('.pcard-game').first()).toContainText(/Wk 11.*vs NYJ.*11 rec, 40 yds \(14 tgt\).*75% of snaps · 50% of targets/s);
    await expect(fold.locator('.pcard-game').nth(2)).toContainText('Did not play');
    await expect(fold.locator('.pcard-game').nth(5)).toContainText('Bye');
    // The points are the league's scoring of that week.
    const want = await page.evaluate(async (row) => {
        const { leaguePoints } = await import('/js/mls/scoring.js');
        const { getActiveLeague } = await import('/js/mls/helpers.js');
        return leaguePoints(row, getActiveLeague()).toFixed(1);
    }, WEEKS[11]);
    await expect(fold.locator('.pcard-game-pts').first()).toHaveText(want);
    // Nothing sticks out of the card.
    expect(await page.locator('.pcard-tile').evaluateAll(els => els.filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.textContent))).toEqual([]);

    // Opened again, it's read from the browser's own copy.
    await close(page);
    expect([...asked].sort()).toEqual(['season', 'week']);
    await open(page);
    await expect(games(page).locator('.pcard-bar')).toHaveCount(6);
    expect(asked).toHaveLength(2);
    await close(page);
    await expectClean(page, state);
});

test('a newer finished week asks Sleeper again; out for the last eight weeks, his totals show without bars', async ({ page }) => {
    const { state, asked, weeks } = await setUp(page);
    await open(page);
    await expect(games(page).locator('.pcard-bar')).toHaveCount(6);
    await close(page);
    for (let w = 5; w <= 12; w++) weeks[w] = null;
    await page.evaluate(async () => { (await import('/js/mls/state.js')).State.currentNflWeek = 13; });
    await open(page);
    await expect(games(page)).toContainText('4 games');
    await expect(games(page).locator('.pcard-bar')).toHaveCount(0);
    await expect(games(page)).not.toContainText('Last games');
    expect(asked).toHaveLength(4);
    await close(page);
    await expectClean(page, state);
});

test('Sleeper doesn\'t answer after a newer week: the kept weeks show, and the missing one is named', async ({ page }) => {
    const { state } = await setUp(page);
    await open(page);
    await expect(games(page).locator('.pcard-bar')).toHaveCount(6);
    await close(page);
    await page.route(/sleeper\.com\/stats\/nfl\/player\//, route => route.fulfill({ status: 503, body: '' }));
    await page.evaluate(async () => { (await import('/js/mls/state.js')).State.currentNflWeek = 13; });
    await open(page);
    await expect(games(page)).toContainText("Week 12 didn't load.");
    await expect(games(page).locator('.pcard-bar-wk').last()).toHaveText('11');
    await expect(games(page)).toContainText('9 games');
    await close(page);
    await expectClean(page, state);
});

test('after the season (Sleeper\'s "off") every week counts', async ({ page }) => {
    const { state } = await setUp(page);
    await page.evaluate(async () => { Object.assign((await import('/js/mls/state.js')).State, { currentNflWeek: 1, currentSeasonType: 'off' }); });
    await page.route(/sleeper\.app\/v1\/projections\//, route => route.fulfill({ json: {} }));
    await open(page);
    await expect(games(page)).toContainText('Season10 games');
    await close(page);
    await expectClean(page, state);
});

test('the team\'s targets arriving late keep All games open and focused', async ({ page }) => {
    const { state } = await setUp(page);
    let answer;
    const late = new Promise(r => { answer = r; });
    await page.route(/player\/TEAM_CIN/, async route => { await late; return route.fallback(); });
    await open(page);
    const summary = games(page).locator('[data-fold="allgames"] > summary');
    await summary.focus();
    await page.keyboard.press('Enter');
    await expect(games(page)).not.toContainText('% share');
    answer();
    await expect(games(page)).toContainText('31% share');
    await expect(games(page).locator('[data-fold="allgames"]')).toHaveAttribute('open', '');
    await expect(summary).toBeFocused();
    await close(page);
    await expectClean(page, state);
});
