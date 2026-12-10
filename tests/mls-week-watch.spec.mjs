// A page left open across the NFL week change (improvements F24, js/mls/week/weekWatch.js): hidden for an hour or more,
// then visible, and Sleeper says the week moved: the page runs what a load runs. Same week: nothing is redrawn or re-read.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { openApp, expectClean, showTab, seedMls, callApp } from './helpers.mjs';

const NFL = /sleeper\.app\/v1\/state\/nfl$/;
const HOUR = 60 * 60 * 1000;
const T0 = new Date('2026-09-22T03:00:00Z').getTime(); // helpers' fixed "now" is replaced below

const ESPN = /site\.api\.espn\.com\/apis\/site\/v2\/sports\/football\/nfl\/scoreboard/;
const game = (a, b, date) => ({ date, status: { type: { state: 'pre' } },
    competitions: [{ competitors: [{ team: { abbreviation: a }, homeAway: 'away' }, { team: { abbreviation: b }, homeAway: 'home' }] }] });

async function open(page, week) {
    const seen = { state: 0, week };
    const state = await openApp(page, '/lineup/', {
        beforeGoto: async (p) => {
            // Week 3 has no fixtures of its own: its projections are week 2's.
            await p.route(/sleeper\.app\/v1\/projections\/nfl\/regular\/2026\/3$/, route => route.fulfill({ json: JSON.parse(readFileSync(new URL('./fixtures/sleeper/projections-2026-2.json', import.meta.url), 'utf8')) }));
            // Week 2's games are all over by Tuesday; week 3's are the next Sunday.
            await p.route(ESPN, route => route.fulfill({ json: { events: new URL(route.request().url()).searchParams.get('week') === '3'
                ? [game('BUF', 'BAL', '2026-09-27T17:00:00Z'), game('CIN', 'DAL', '2026-09-27T20:25:00Z')]
                : [game('BUF', 'BAL', '2026-09-18T00:15:00Z'), game('CIN', 'DAL', '2026-09-22T00:15:00Z')] } }));
            await p.route(NFL, route => {
                seen.state++;
                route.fulfill({ json: { week: seen.week, display_week: seen.display ?? seen.week, season: '2026', league_season: '2026', season_type: 'regular' } });
            });
        },
    });
    await expect.poll(() => page.evaluate(async () => (await import('/js/mls/state.js')).State.currentNflWeek)).toBe(week);
    return { state, seen };
}
const weekNow = (page) => page.evaluate(async () => (await import('/js/mls/state.js')).State.currentNflWeek);
const setVisibility = (page, visibility) => page.evaluate((v) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => v });
    document.dispatchEvent(new Event('visibilitychange'));
}, visibility);
const at = (page, ms) => page.clock.setFixedTime(new Date(ms));

test.describe('A page left open across the week change', () => {
    test('hidden an hour or more, then visible: the new week is loaded', async ({ page }) => {
        const { state, seen } = await open(page, 2);
        await seedMls(page);
        // A lock from this week: the new week clears it, as a reload would.
        await page.evaluate(async () => {
            const { State } = await import('/js/mls/state.js');
            State.lockedPlayersMap = { 'lg': ['4984'] };
            localStorage.setItem('mls_locks_map', JSON.stringify(State.lockedPlayersMap));
            localStorage.setItem('mls_locks_week', '2026-2');
        });
        await at(page, T0);
        await setVisibility(page, 'hidden');
        seen.week = 3; // Sleeper's week moves while the page is away
        await at(page, T0 + 20 * HOUR);
        const before = seen.state;
        await setVisibility(page, 'visible');
        await expect.poll(() => weekNow(page)).toBe(3);
        expect(seen.state - before).toBe(1); // one look: its answer is what the switch uses
        expect(await page.evaluate(() => [localStorage.getItem('mls_locks_week'), localStorage.getItem('mls_locks_map')])).toEqual(['2026-3', '{}']);
        await expectClean(page, state);
    });

    test('Tuesday: week moved on but the recap week has not; Wednesday moves the recap week', async ({ page }) => {
        // Sleeper on Tuesday night: week 3 for lineups, display_week 2 for the recap (the Match tab shows 2, Team shows 3).
        const { seen } = await open(page, 2);
        const recap = () => page.evaluate(async () => (await import('/js/mls/state.js')).State.recapNflWeek);
        await at(page, T0);
        await setVisibility(page, 'hidden');
        seen.week = 3; seen.display = 2;
        await at(page, T0 + 2 * HOUR);
        await setVisibility(page, 'visible');
        await expect.poll(() => weekNow(page)).toBe(3);
        expect(await recap()).toBe(2);
        // Wednesday: same week, the recap week moves.
        await setVisibility(page, 'hidden');
        seen.display = 3;
        await at(page, T0 + 30 * HOUR);
        await setVisibility(page, 'visible');
        await expect.poll(recap).toBe(3);
        expect(await weekNow(page)).toBe(3);
    });

    test('same week: one look at Sleeper, nothing redrawn', async ({ page }) => {
        const { state, seen } = await open(page, 2);
        await at(page, T0);
        await page.evaluate(() => { window.__redraws = 0; new MutationObserver(() => window.__redraws++).observe(document.body, { childList: true, subtree: true, characterData: true }); });
        await setVisibility(page, 'hidden');
        await at(page, T0 + 3 * HOUR);
        const before = seen.state;
        await setVisibility(page, 'visible');
        await expect.poll(() => seen.state - before).toBe(1);
        await page.waitForTimeout(300);
        expect(seen.state - before).toBe(1);
        expect(await weekNow(page)).toBe(2);
        expect(await page.evaluate(() => window.__redraws)).toBe(0);
        await expectClean(page, state);
    });

    test('away under an hour: no check at all', async ({ page }) => {
        const { seen } = await open(page, 2);
        await at(page, T0);
        await setVisibility(page, 'hidden');
        seen.week = 3;
        await at(page, T0 + 50 * 60 * 1000);
        const before = seen.state;
        await setVisibility(page, 'visible');
        await page.waitForTimeout(300);
        expect(seen.state).toBe(before);
        expect(await weekNow(page)).toBe(2);
    });

    test('Sleeper unreachable: the page stays on its week, quietly', async ({ page }) => {
        const { seen } = await open(page, 2);
        await page.unroute(NFL);
        await page.route(NFL, route => route.fulfill({ status: 503, body: '' }));
        await at(page, T0);
        await setVisibility(page, 'hidden');
        await at(page, T0 + 5 * HOUR);
        await setVisibility(page, 'visible');
        await page.waitForTimeout(300);
        expect(await weekNow(page)).toBe(2);
        void seen;
    });

    test('a trade in progress waits until you leave it', async ({ page }) => {
        const { seen } = await open(page, 2);
        await seedMls(page);
        await showTab(page, 'scout');
        await callApp(page, 'setTradePlayers', 'give', ['Justin Jefferson']);
        await at(page, T0);
        await setVisibility(page, 'hidden');
        seen.week = 3;
        await at(page, T0 + 20 * HOUR);
        await setVisibility(page, 'visible');
        await page.waitForTimeout(500);
        expect(await weekNow(page)).toBe(2); // held: a trade is open
        await showTab(page, 'lineup');
        await page.locator('body').click({ position: { x: 5, y: 5 } });
        await expect.poll(() => weekNow(page)).toBe(3);
    });

    test('the starter alert plans from the new week\'s kickoffs', async ({ page }) => {
        const { seen } = await open(page, 2);
        await page.evaluate(() => localStorage.setItem('mls_starter_alerts', JSON.stringify({ on: true, leadMinutes: 60, staleRankings: true })));
        await at(page, T0 + 12 * HOUR); // Tuesday midday: week 2 is over
        await callApp(page, 'initStarterAlerts');
        await expect(page.locator('#starterAlertsNext')).toContainText('No games left this week');
        await setVisibility(page, 'hidden');
        seen.week = 3;
        await at(page, T0 + 20 * HOUR);
        await setVisibility(page, 'visible');
        await expect.poll(() => weekNow(page)).toBe(3);
        await expect(page.locator('#starterAlertsNext')).toContainText('Next check');
    });
});
