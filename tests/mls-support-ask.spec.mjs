// The Final-week ask and the season thank-you (improvements K4, js/mls/week/supportAsk.js, rules in
// js/shared/support/askRules.js). Tuesday of week 6 (2026-10-13): Sleeper's week is 6, its display_week (the recap) is 5,
// every week-5 game is final; week 6 starts Thursday night. Fixture League's matchup is the final fixture (118 to 110, a
// win) and Second Fixture League's a win too, so the title is "Glad it helped"; with the live fixture (98 to 110) it's 1-1.
import { test, expect } from '@playwright/test';
import { openApp, showTab, seedMls, FIXTURE_LEAGUE_ID, FIXTURE_LEAGUE2_ID, routeScoreboard } from './helpers.mjs';
import { readFileSync } from 'node:fs';

const fixture = (name) => readFileSync(new URL(`./fixtures/sleeper/${name}`, import.meta.url), 'utf8');
const KEY = 'mls_support_ask';
const TUESDAY = new Date('2026-10-13T15:00:00Z');
const TEAMS = [['BUF', 'BAL'], ['CIN', 'DAL'], ['LV', 'ATL'], ['DET', 'NYG'], ['HOU', 'PHI'], ['KC', 'DEN'], ['MIN', 'CHI']];

// state: 'post' for every game, or { BUF: 'pre' } to leave a team's game open; kickoff: the first game's ISO time.
function scoreboard(kick, state = 'post', open = null, rest = '2026-10-18T17:00:00Z') {
    return {
        events: TEAMS.map(([a, b], i) => ({
            date: i === 0 ? kick : rest,
            status: { type: { state: open && open.includes(a) ? 'pre' : state } },
            competitions: [{ competitors: [{ team: { abbreviation: a }, homeAway: 'away' }, { team: { abbreviation: b }, homeAway: 'home' }] }],
        })),
    };
}

// opts: week (Sleeper's week) / recap (display_week); board: (espnWeek) => scoreboard JSON; seed: the stored ask (or null);
// matchups: 'final' | 'live'; at: the clock.
async function setup(page, opts = {}) {
    const o = { title: 'Week 5 recap', week: 6, recap: 5, matchups: 'final', seed: { season: 2026, moments: { weeks: [4] } }, at: TUESDAY, board: (w) => w === 5 ? scoreboard('2026-10-11T17:00:00Z') : scoreboard('2026-10-16T00:15:00Z', 'pre'), ...opts };
    const state = await openApp(page, '/lineup/', {
        beforeGoto: async (p) => {
            await p.route(/api\.sleeper\.app\/v1\/state\/nfl$/, route => route.fulfill({ json: { ...JSON.parse(fixture('state-nfl.json')), week: o.week, display_week: o.recap } }));
            await routeScoreboard(p, route => {
                const w = Number(new URL(route.request().url()).searchParams.get('week') || o.week);
                return route.fulfill({ json: o.board(w) });
            });
            await p.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE_ID}/matchups/\\d+$`), route =>
                route.fulfill({ contentType: 'application/json', body: fixture(o.matchups === 'final' ? 'league-matchups-final.json' : 'league-matchups-live.json') }));
            await p.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE2_ID}/matchups/\\d+$`), route =>
                route.fulfill({ contentType: 'application/json', body: fixture('league2-matchups.json') }));
            // Seeded once: a reload keeps what the page wrote.
            await p.addInitScript(([key, seed]) => { if (seed && localStorage.getItem(key) == null) localStorage.setItem(key, JSON.stringify(seed)); }, [KEY, o.seed]);
        },
    });
    await page.clock.setFixedTime(o.at);
    await seedMls(page);
    await page.fill('#sleeperLeagueId', FIXTURE_LEAGUE2_ID);
    await page.click('#mainSyncBtn');
    await expect(page.locator('#headerLeagueSelect option')).toHaveCount(2);
    await page.waitForLoadState('networkidle');
    await showTab(page, 'scoreboard');
    await expect(page.locator('#thisWeekCard .mls-week-title')).toHaveText(o.title);
    return state;
}
async function reopen(page) {
    await page.reload();
    await page.waitForLoadState('networkidle');
    await page.clock.setFixedTime(TUESDAY);
    await showTab(page, 'scoreboard');
    await expect(page.locator('#thisWeekCard .mls-week-title')).toHaveText('Week 5 recap');
}
const ask = (page) => page.locator('#supportAskCard');
const stored = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), KEY);

test.describe('The Final-week ask', () => {
    test('shown after the 2nd Final week: the card, its words and buttons, under the recap', async ({ page }) => {
        await setup(page);
        await expect(ask(page)).toBeVisible();
        await expect(ask(page).locator('.mls-support-ask-title')).toHaveText('Week 5 is final. Glad it helped.');
        await expect(ask(page).locator('.mls-support-ask-title svg[aria-hidden="true"]')).toHaveCount(1);
        await expect(ask(page).locator('.mls-support-ask-text')).toContainText('one person');
        // In the page's flow, straight after the recap card, not over anything.
        await expect(page.locator('#thisWeekCard + #supportAskCard')).toHaveCount(1);
        const kofi = ask(page).locator('a.kofi-btn');
        await expect(kofi).toHaveText('Support on Ko-fi');
        await expect(kofi).toHaveAttribute('href', 'https://ko-fi.com/btrerise');
        await expect(kofi).toHaveAttribute('rel', 'noopener noreferrer');
        await expect(kofi).toHaveAttribute('data-umami-event-where', 'ask-final');
        await expect(ask(page).locator('button.share-btn')).toHaveText('Share with your league');
        await expect(ask(page).getByRole('button', { name: 'Maybe later', exact: true })).toBeVisible();
        await expect(ask(page).getByRole('button', { name: 'I already chipped in' })).toBeVisible();
        await expect(ask(page).locator('[aria-label^="Maybe later (close"]')).toBeVisible();
        // Counted as the ask, and the week as seen.
        const st = await stored(page);
        expect(st.moments.weeks).toEqual([4, 5]);
        expect(st.asksThisSeason).toBe(1);
        // Reload: the same card, until it is answered.
        await reopen(page);
        await expect(ask(page).locator('.mls-support-ask-title')).toHaveText('Week 5 is final. Glad it helped.');
        expect((await stored(page)).asksThisSeason).toBe(1);
    });

    test('a week you did not win says "On to next week."', async ({ page }) => {
        await setup(page, { matchups: 'live' });
        await expect(ask(page).locator('.mls-support-ask-title')).toHaveText('Week 5 is final. On to next week.');
    });

    test('not after the 1st Final week, and the week is counted', async ({ page }) => {
        await setup(page, { seed: null });
        await expect(ask(page)).toBeHidden();
        expect((await stored(page)).moments.weeks).toEqual([5]);
    });

    test('not before week 4', async ({ page }) => {
        await setup(page, { week: 4, recap: 3, seed: { season: 2026, moments: { weeks: [2] } }, board: (w) => w === 3 ? scoreboard('2026-09-27T17:00:00Z') : scoreboard('2026-10-02T00:15:00Z', 'pre'), title: 'Week 3 recap' });
        await expect(ask(page)).toBeHidden();
        expect((await stored(page)).moments.weeks).toEqual([2, 3]);
    });

    test('not while the week is Provisional', async ({ page }) => {
        await setup(page, { board: (w) => w === 5 ? scoreboard('2026-10-11T17:00:00Z', 'post', ['MIN']) : scoreboard('2026-10-16T00:15:00Z', 'pre') });
        await expect(page.locator('#thisWeekCard .mls-week-status')).toHaveText('Provisional');
        await expect(ask(page)).toBeHidden();
        expect((await stored(page)).moments.weeks).toEqual([4]);
    });

    test('not inside the quiet window: 3 hours before a starter\'s kickoff, and not without kickoff data', async ({ page }) => {
        // Thursday 22:00Z; Buffalo, with a starter, kicks off at 00:15Z, 2h15 away.
        await setup(page, { at: new Date('2026-10-15T22:00:00Z') });
        await expect(ask(page)).toBeHidden();
        expect((await stored(page)).asksThisSeason ?? 0).toBe(0);
    });
    test('not outside it either when week 6 has no kickoff times yet', async ({ page }) => {
        await setup(page, { board: (w) => w === 5 ? scoreboard('2026-10-11T17:00:00Z') : { events: [] } });
        await expect(ask(page)).toBeHidden();
    });
    test('and the card is back once the quiet window has no starter in it', async ({ page }) => {
        // Wednesday: the Thursday game is 33 hours away.
        await setup(page, { at: new Date('2026-10-14T15:00:00Z') });
        await expect(ask(page)).toBeVisible();
    });

    test('not on a past week from the arrows; back on this week\'s recap', async ({ page }) => {
        await setup(page);
        await expect(ask(page)).toBeVisible();
        await page.locator('#thisWeekCard .mls-week-step[data-step="-1"]').click();
        await expect(page.locator('#thisWeekCard .mls-week-title')).toHaveText('Week 4 recap');
        await expect(ask(page)).toBeHidden();
        await page.locator('#thisWeekCard [data-action="scoreboardThisWeek"]').click();
        await expect(page.locator('#thisWeekCard .mls-week-title')).toHaveText('Week 5 recap');
        await expect(ask(page)).toBeVisible();
    });

    test('the Dashboard and other tabs never show it', async ({ page }) => {
        await setup(page);
        for (const tab of ['setup', 'lineup', 'scout']) {
            await showTab(page, tab);
            await expect.poll(() => ask(page).evaluate(el => el.checkVisibility())).toBe(false); // not toBeHidden(): WebKit, S43
        }
    });

    test('Maybe later: gone, quiet for 30 days, still gone after a reload', async ({ page }) => {
        await setup(page);
        await ask(page).getByRole('button', { name: 'Maybe later', exact: true }).click();
        await expect(ask(page)).toBeHidden();
        const st = await stored(page);
        expect(st.snoozeUntil - st.lastAskAt).toBe(30 * 24 * 3600 * 1000);
        expect(st.shown).toBeNull();
        await reopen(page);
        await expect(ask(page)).toBeHidden();
    });

    test('the × is Maybe later', async ({ page }) => {
        await setup(page);
        await ask(page).locator('[aria-label^="Maybe later (close"]').click();
        await expect(ask(page)).toBeHidden();
        expect((await stored(page)).snoozeUntil).toBeGreaterThan(0);
        await reopen(page);
        await expect(ask(page)).toBeHidden();
    });

    test('I already chipped in: gone for good on this device', async ({ page }) => {
        await setup(page);
        await ask(page).getByRole('button', { name: 'I already chipped in' }).click();
        await expect(ask(page)).toBeHidden();
        expect((await stored(page)).chippedIn).toBe(true);
        await reopen(page);
        await expect(ask(page)).toBeHidden();
    });

    test('Support on Ko-fi counts as asked: the card goes, the link opens, a reload keeps it gone', async ({ page }) => {
        await setup(page);
        // Keep the test on the page: the click still reaches the app's handler.
        await ask(page).locator('a.kofi-btn').evaluate(a => a.addEventListener('click', e => e.preventDefault()));
        await ask(page).locator('a.kofi-btn').click();
        await expect(ask(page)).toBeHidden();
        const st = await stored(page);
        expect(st.asksThisSeason).toBe(1);
        expect(st.shown).toBeNull();
        await reopen(page);
        await expect(ask(page)).toBeHidden();
    });

    test('Share with your league shares and leaves the card up', async ({ page }) => {
        await setup(page);
        await page.evaluate(() => { window.__shared = []; navigator.share = async (d) => { window.__shared.push(d); }; });
        await ask(page).locator('button.share-btn').click();
        await expect.poll(() => page.evaluate(() => window.__shared.length)).toBe(1);
        expect(await page.evaluate(() => window.__shared[0].url)).toBe('https://mydraftstrategist.com/lineup/?ref=share');
        await expect(ask(page)).toBeVisible();
    });

    test('the thank-you after the championship week, once, when the last ask was 30+ days ago', async ({ page }) => {
        const at = new Date('2026-12-29T15:00:00Z');
        const seed = { season: 2026, moments: { weeks: [8, 9, 16] }, asksThisSeason: 1, lastAskAt: at.getTime() - 50 * 24 * 3600 * 1000, snoozeUntil: at.getTime() - 20 * 24 * 3600 * 1000 };
        await setup(page, { week: 18, recap: 17, at, seed, title: 'Week 17 recap',
            board: (w) => w === 17 ? scoreboard('2026-12-27T17:00:00Z') : scoreboard('2027-01-03T18:00:00Z', 'pre', null, '2027-01-03T18:00:00Z') });
        await expect(ask(page).locator('.mls-support-ask-title')).toHaveText('That’s a wrap on the season.');
        await expect(ask(page).locator('a.kofi-btn')).toHaveAttribute('data-umami-event-where', 'thanks');
        expect((await stored(page)).thanked).toBe(true);
        await ask(page).getByRole('button', { name: 'Maybe later', exact: true }).click();
        await page.reload();
        await page.waitForLoadState('networkidle');
        await showTab(page, 'scoreboard');
        await expect(ask(page)).toBeHidden();
    });
});
