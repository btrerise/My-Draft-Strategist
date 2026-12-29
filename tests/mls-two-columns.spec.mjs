// Two columns on a computer (improvements M12, css/mls.css TWO COLUMNS): Lineup, Roster and Scout from 1200px, the
// Dashboard's leagues two across (three from 1600px), and one column again when the All leagues panel takes the room.
import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { openApp, expectClean, seedMls, showTab, loadMlsRankings, transitionsDone } from './helpers.mjs';

const league = JSON.parse(readFileSync(new URL('./fixtures/sleeper/league.json', import.meta.url), 'utf8'));
const MORE = ['1000000000000000002', '1000000000000000003'];
const box = (page, sel) => page.locator(sel).evaluate(e => {
    const r = e.getBoundingClientRect();
    return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width };
});
const card = (id) => `.settings-card:has(${id})`;
const LINEUP = card('#optimalLineupContainer'), BENCH = card('#benchContainer'), SIM = card('#run-sim-btn');
const ROSTER = card('#rosterList');

// Each test sets its own window, so once is enough.
test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop', 'sets its own window size'));

async function open(page, width, { leagues = 1 } = {}) {
    await page.setViewportSize({ width, height: 900 });
    const state = await openApp(page, '/lineup/');
    await seedMls(page);
    for (const id of MORE.slice(0, leagues - 1)) {
        await page.route(new RegExp(`sleeper\\.app/v1/league/${id}$`), (r) => r.fulfill({ json: { ...league, league_id: id, name: `League ${id.at(-1)}` } }));
        await page.fill('#sleeperLeagueId', id);
        await page.click('#mainSyncBtn');
        await expect(page.locator(`#headerLeagueSelect option[value="${id}"]`)).toBeAttached();
        await page.waitForLoadState('networkidle');
    }
    await loadMlsRankings(page);
    return state;
}

async function tab(page, name) {
    await showTab(page, name);
    await transitionsDone(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${name} scrolls sideways`).toBeLessThanOrEqual(0);
}

async function expectBeside(page, left, right) {
    const [a, b] = [await box(page, left), await box(page, right)];
    expect(Math.round(b.left - a.right)).toBe(24);
    expect(Math.abs(a.width - b.width)).toBeLessThan(1);
    return [a, b];
}
async function expectStacked(page, first, second) {
    const [a, b] = [await box(page, first), await box(page, second)];
    expect(Math.round(b.left)).toBe(Math.round(a.left));
    expect(b.top).toBeGreaterThanOrEqual(a.bottom);
}

for (const width of [1200, 1280, 1600]) {
    test(`${width}px: Lineup, Roster and Scout in two even columns`, async ({ page }) => {
        const state = await open(page, width);
        await tab(page, 'lineup');
        await expectBeside(page, LINEUP, BENCH);
        const weekly = await box(page, '#weeklyRankingsCard');
        expect(Math.round(weekly.top)).toBe(Math.round((await box(page, LINEUP)).top));

        // A long bench doesn't push the Matchup Simulator away from the lineup, and neither does a short one.
        for (const height of ['', '3000px']) {
            await page.locator(BENCH).evaluate((e, h) => { e.style.height = h; }, height);
            const gap = (await box(page, SIM)).top - (await box(page, LINEUP)).bottom;
            expect(gap).toBeGreaterThan(0);
            expect(gap).toBeLessThan(25);
        }

        await tab(page, 'roster');
        const [, power] = await expectBeside(page, '#rosRankingsCard', '#powerRankingsCard');
        expect(Math.round(power.top)).toBe(Math.round((await box(page, '#rosRankingsCard')).top));
        await expectStacked(page, '#rosRankingsCard', ROSTER);
        await expect(page.locator('.mls-roster-power-link')).not.toContainText('below', { useInnerText: true });

        await tab(page, 'scout');
        await expectBeside(page, '#waiverCard', card('#analyzeTradeBtn'));
        await expectStacked(page, card('#analyzeTradeBtn'), card('#marketMetaDisplay'));
        await expectClean(page, state);
    });
}

test('replacing a Weekly set: "What changed" goes under Weekly rankings, and the lineup stays at the top', async ({ page }) => {
    const state = await open(page, 1280);
    await tab(page, 'lineup');
    const toggle = page.locator('#weeklyRankingsCard .rankings-card-toggle');
    if (await toggle.getAttribute('aria-expanded') !== 'true') await toggle.click();
    const csv = 'RK,PLAYER NAME,POS,TEAM,TIERS,BYE WEEK\n1,Garrett Wilson,WR,NYJ,1,9\n2,Saquon Barkley,RB,PHI,1,9\n3,Josh Allen,QB,BUF,1,7\n';
    await page.setInputFiles('#weeklyFileInput', { name: 'rankings.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
    await expect(page.locator('#rankingsPreviewConfirmBtn')).toHaveText('Replace set');
    await page.click('#rankingsPreviewConfirmBtn');
    await expect(page.locator('#weeklyRankingsChange .mls-change-card')).toBeVisible();
    await transitionsDone(page);
    await expectStacked(page, '#weeklyRankingsCard', '#weeklyRankingsChange');
    await expectStacked(page, '#weeklyRankingsChange', BENCH);
    await expectBeside(page, LINEUP, '#weeklyRankingsChange');
    expect(Math.round((await box(page, LINEUP)).top)).toBe(Math.round((await box(page, '#weeklyRankingsCard')).top));
    await expectClean(page, state);
});

test('1199px: one column, in the phone\'s order', async ({ page }) => {
    const state = await open(page, 1199, { leagues: 2 });
    await tab(page, 'setup');
    await expectStacked(page, '#leagueCards > li:nth-child(1)', '#leagueCards > li:nth-child(2)');
    await tab(page, 'lineup');
    await expectStacked(page, '#weeklyRankingsCard', LINEUP);
    await expectStacked(page, LINEUP, BENCH);
    await expectStacked(page, BENCH, SIM);
    await tab(page, 'roster');
    await expectStacked(page, ROSTER, '#powerRankingsCard');
    await expect(page.locator('.mls-roster-power-link')).toContainText('below', { useInnerText: true });
    await tab(page, 'scout');
    await expectStacked(page, '#waiverCard', card('#analyzeTradeBtn'));
    await expectClean(page, state);
});

test('Dashboard: one league takes the row, with the setup cards side by side below', async ({ page }) => {
    const state = await open(page, 1280);
    await tab(page, 'setup');
    const list = await box(page, '#leagueCards');
    expect((await box(page, '#leagueCards > li')).width).toBeGreaterThanOrEqual(list.width);
    await expectBeside(page, '#setupSyncCard', '#activeReqCard');
    expect((await box(page, '#setupSyncCard')).top).toBeGreaterThanOrEqual((await box(page, '#dashboardCommandCenter')).bottom);
    expect((await box(page, '#setupTab > .hero-kofi')).top).toBeGreaterThanOrEqual((await box(page, '#activeReqCard')).bottom);
    await expectClean(page, state);
});

test('Dashboard: leagues two across at 1280px, three across at 1600px on a 1440px page', async ({ page }) => {
    const state = await open(page, 1280, { leagues: 3 });
    await tab(page, 'setup');
    const tops = () => page.locator('#leagueCards > li').evaluateAll(l => l.map(e => Math.round(e.getBoundingClientRect().top)));
    let t = await tops();
    expect(t[1]).toBe(t[0]);
    expect(t[2]).toBeGreaterThan(t[0]);
    await page.setViewportSize({ width: 1600, height: 900 });
    await page.locator('.close-menu-btn').click(); // the menu beside the page (M15) takes 184px of it
    t = await tops();
    expect(new Set(t).size).toBe(1);
    expect((await box(page, '#mainApp > .container')).width).toBe(1440);
    await expectClean(page, state);
});

test('All leagues open: one column at 1280px, still two at 1600px', async ({ page }) => {
    const state = await open(page, 1280, { leagues: 2 });
    await tab(page, 'lineup');
    await page.click('#allLeaguesBtn');
    await expect(page.locator('body')).toHaveClass(/has-league-panel/);
    // The panel's own list stays one league a row.
    const lefts = () => page.locator('#leaguePanel .mls-lc-card').evaluateAll(l => l.map(e => e.offsetLeft)); // it may still be sliding in
    expect(new Set(await lefts()).size).toBe(1);
    await expectStacked(page, '#weeklyRankingsCard', LINEUP);
    await expectStacked(page, LINEUP, BENCH);
    await tab(page, 'roster');
    await expectStacked(page, ROSTER, '#powerRankingsCard');
    await tab(page, 'scout');
    await expectStacked(page, '#waiverCard', card('#analyzeTradeBtn'));
    await page.setViewportSize({ width: 1600, height: 900 });
    await expectBeside(page, '#waiverCard', card('#analyzeTradeBtn'));
    await tab(page, 'lineup');
    await expectBeside(page, LINEUP, BENCH);
    await expectClean(page, state);
});

test('a dynasty trade\'s draft-pick menus stay inside their side at 1200px', async ({ page }) => {
    const state = await open(page, 1200);
    await page.evaluate(async () => {
        const { State } = await import('/js/mls/state.js');
        State.leagues.find(l => l.leagueId === State.activeLeagueId).leagueType = 'dynasty';
    });
    await tab(page, 'roster');
    await tab(page, 'scout');
    const row = page.locator('.mls-trade-pick-row').first();
    await expect(row).toBeVisible();
    expect(await row.evaluate(e => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
    await expectClean(page, state);
});

test('a past week: starters beside the bench, one list under 1200px or beside All leagues', async ({ page }) => {
    const matchups = readFileSync(new URL('./fixtures/sleeper/league-matchups-final.json', import.meta.url), 'utf8');
    await page.route(/sleeper\.app\/v1\/league\/\d+\/matchups\/1$/, (r) => r.fulfill({ contentType: 'application/json', body: matchups }));
    const state = await open(page, 1280, { leagues: 2 });
    await tab(page, 'lineup');
    await page.click('#lineupPrevWeek');
    const col = (n) => `.mls-past-cols > div:nth-child(${n})`;
    await expect(page.locator('#lineupPastWeek ul[aria-label="Bench"]')).toBeVisible();
    const [a, b] = [await box(page, col(1)), await box(page, col(2))];
    expect(b.top).toBe(a.top);
    expect(b.left).toBeGreaterThan(a.right);
    await page.click('#allLeaguesBtn');
    await expectStacked(page, col(1), col(2));
    await page.click('#allLeaguesBtn');
    await page.setViewportSize({ width: 1100, height: 900 });
    await expectStacked(page, col(1), col(2));
    await expectClean(page, state);
});

test('the trade search boxes\' hints fit at 1200px', async ({ page }) => {
    const state = await open(page, 1200);
    await page.route(/\/fonts\/[^/]+\.woff2$/, (r) => r.continue());
    await tab(page, 'scout');
    for (const id of ['#tradeGetSearch', '#tradeGiveSearch']) {
        const [room, need] = await page.locator(id).evaluate(e => {
            const s = getComputedStyle(e), c = document.createElement('canvas').getContext('2d');
            c.font = s.font;
            return [e.offsetWidth - 2 - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight), c.measureText(e.placeholder).width];
        });
        expect(need).toBeLessThanOrEqual(room);
    }
    await expectClean(page, state);
});
