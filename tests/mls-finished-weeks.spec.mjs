// A finished week's transactions and matchups are asked for once per browser (improvements Q2b,
// js/mls/leagues/finishedWeeks.js): finished = two NFL weeks later. Sync All forgets the most recent finished week.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { openApp, expectClean, showTab, seedMls, loadMlsRankings, routeScoreboard } from './helpers.mjs';

const fixture = (name) => JSON.parse(readFileSync(new URL(`./fixtures/sleeper/${name}`, import.meta.url), 'utf8'));
const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const FINAL = { events: [['BUF', 'BAL'], ['CIN', 'DAL'], ['MIN', 'CHI']].map(([a, b]) => ({
    date: '2026-12-20T18:00:00Z', status: { type: { state: 'post' } },
    competitions: [{ competitors: [{ team: { abbreviation: a }, homeAway: 'away' }, { team: { abbreviation: b }, homeAway: 'home' }] }],
})) };

// The league synced at `week`. asked: the weeks requested since the last clear, per kind; sleeper: Sleeper's state.
async function open(page, { week, clock, type = 'regular', noDb = false }) {
    const asked = { transactions: [], matchups: [] };
    const app = await openApp(page, '/lineup/', { beforeGoto: async (p) => {
        await p.clock.setFixedTime(new Date(clock));
        if (noDb) await p.addInitScript(() => { IDBFactory.prototype.open = () => { throw new Error('blocked'); }; });
        await routeScoreboard(p, r => r.fulfill({ json: FINAL }));
        await p.route(/sleeper\.app\/v1\/state\/nfl$/, r => r.fulfill({ json: { ...fixture('state-nfl.json'), week, leg: week, display_week: week, season_type: type } }));
        await p.route(/sleeper\.app\/v1\/projections\/nfl\/regular\/2026\/\d+$/, r => r.fulfill({ json: fixture('projections-2026-2.json') }));
        await p.route(/sleeper\.app\/v1\/stats\/nfl\/regular\/2026\/\d+$/, r => r.fulfill({ json: fixture('stats-2026-1.json') }));
        await p.route(/sleeper\.app\/v1\/league\/\d+\/transactions\/\d+$/, r => {
            const w = Number(r.request().url().split('/').pop());
            asked.transactions.push(w);
            r.fulfill({ json: w === 1 ? fixture('league-transactions-trade.json') : [] });
        });
        await p.route(/sleeper\.app\/v1\/league\/\d+\/matchups\/\d+$/, r => {
            asked.matchups.push(Number(r.request().url().split('/').pop()));
            r.fulfill({ json: fixture('league-matchups-final.json') });
        });
        await p.route(/sleeper\.app\/v1\/league\/\d+\/rosters$/, r => r.fulfill({ json: fixture('league-rosters-traded.json') }));
    } });
    await page.clock.setFixedTime(new Date(clock)); // openApp sets its own
    await seedMls(page);
    await loadMlsRankings(page);
    return { asked, app };
}
const clear = (asked) => { asked.transactions.length = 0; asked.matchups.length = 0; };
const weeks = (list) => [...new Set(list)].sort((a, b) => a - b);
async function visitRoster(page, asked) {
    clear(asked);
    await page.reload();
    await page.waitForLoadState('networkidle');
    await showTab(page, 'roster');
    await expect(page.locator('#rosterTradeLine .mls-roster-trade-title')).toContainText('Your trade with Rival Team');
    await page.waitForLoadState('networkidle');
}

test.describe('finished weeks are kept in the browser', () => {
    const DEC = { week: 14, clock: '2026-12-09T12:00:00Z' };

    test("the Roster tab's past trade asks only for the open weeks on a later visit", async ({ page }) => {
        const { asked, app } = await open(page, DEC);
        await visitRoster(page, asked);
        await visitRoster(page, asked); // the trade itself, in week 1, comes from the kept copy
        expect(weeks(asked.transactions)).toEqual([13, 14]);
        await expectClean(page, app);
    });

    test('Sync all reads the most recent finished week again, and only that one; the quiet sync does not', async ({ page }) => {
        const { asked } = await open(page, DEC);
        await visitRoster(page, asked);
        const syncAll = (quiet) => page.evaluate(async (q) => {
            const { syncAllLeagues } = await import('/js/mls/render/dashboard.js');
            await syncAllLeagues(q ? null : document.getElementById('syncAllBtn'), { quiet: q });
        }, quiet);
        await syncAll(true);
        await visitRoster(page, asked);
        expect(weeks(asked.transactions)).toEqual([13, 14]);
        await showTab(page, 'setup');
        await syncAll(false);
        await visitRoster(page, asked);
        expect(weeks(asked.transactions)).toEqual([12, 13, 14]);
        await visitRoster(page, asked);
        expect(weeks(asked.transactions)).toEqual([13, 14]);
    });

    test('a Sync all tapped while the quiet one runs, or before the week is known, still forgets it', async ({ page }) => {
        const { asked } = await open(page, DEC);
        await visitRoster(page, asked);
        await visitRoster(page, asked);
        await page.evaluate(async () => {
            const { syncAllLeagues } = await import('/js/mls/render/dashboard.js');
            const quiet = syncAllLeagues(null, { quiet: true });
            await Promise.all([quiet, syncAllLeagues(document.getElementById('syncAllBtn'))]);
        });
        // The Roster tab, still showing, reads its trades again after the sync.
        await expect.poll(() => weeks(asked.transactions)).toEqual([12, 13, 14]);
        await expect(page.locator('#rosterTradeLine .mls-roster-trade-title')).toBeVisible();
        await page.waitForLoadState('networkidle');
        clear(asked);
        const again = await page.evaluate(async () => {
            const { State } = await import('/js/mls/state.js');
            const { forgetLatestFinishedWeek, isFinishedWeek, leagueTransactions } = await import('/js/mls/leagues/finishedWeeks.js');
            const week = State.currentNflWeek;
            State.currentNflWeek = null;
            await forgetLatestFinishedWeek();
            State.currentNflWeek = week;
            await Promise.all([leagueTransactions(State.leagues[0], 11), leagueTransactions(State.leagues[0], 12)]);
            return isFinishedWeek(State.leagues[0], 12);
        });
        expect(again).toBe(true);
        expect(asked.transactions).toEqual([12]);
    });

    test('without IndexedDB it asks Sleeper for every week, as before', async ({ page }) => {
        const { asked } = await open(page, { ...DEC, noDb: true });
        await visitRoster(page, asked);
        await visitRoster(page, asked);
        expect(weeks(asked.transactions)).toEqual(range(1, 14));
    });

    // Sleeper's week counts preseason weeks in August, and files every offseason move under week 1. (The clock is a day
    // after the fixture's trade.)
    test('nothing is kept in the preseason', async ({ page }) => {
        const { asked } = await open(page, { week: 4, clock: '2026-09-09T12:00:00Z', type: 'pre' });
        await visitRoster(page, asked);
        await visitRoster(page, asked);
        expect(weeks(asked.transactions)).toEqual(range(1, 4));
    });

    // A league renewed in January is next season's, while Sleeper's state is still on this one.
    test("nothing is kept for a league of another season", async ({ page }) => {
        const { asked } = await open(page, DEC);
        const other = () => page.evaluate(async () => {
            const { State } = await import('/js/mls/state.js');
            const { leagueTransactions } = await import('/js/mls/leagues/finishedWeeks.js');
            const next = { ...State.leagues[0], season: 2027 };
            await leagueTransactions(next, 1);
            await leagueTransactions(next, 1);
            await leagueTransactions({ ...next, season: null }, 1);
        });
        await page.waitForLoadState('networkidle');
        clear(asked);
        await other();
        expect(asked.transactions).toEqual([1, 1, 1]);
    });

    test("the Scoreboard's week arrows ask for a finished week's matchups once; Refresh asks again (R1)", async ({ page }) => {
        const { asked, app } = await open(page, { week: 16, clock: '2026-12-22T12:00:00Z' });
        const card = page.locator('#thisWeekCard');
        const visit = async () => {
            await page.reload();
            await page.waitForLoadState('networkidle');
            await showTab(page, 'scoreboard');
            clear(asked);
            for (let i = 0; i < 3; i++) await card.locator('.mls-week-nav button').first().click();
            await expect(card.locator('.mls-week-tile').first()).toBeVisible();
            await page.waitForLoadState('networkidle');
        };
        await visit();
        await expect.poll(() => weeks(asked.matchups)).toContain(13);
        // Kept before the next visit's reload (the write isn't waited for by the page).
        await expect.poll(() => page.evaluate(async () => !!(await (await import('/js/shared/storage/idb.js')).getCachedData('finished_2026_13_matchups_1000000000000000001')))).toBe(true);
        await visit();
        expect(weeks(asked.matchups)).not.toContain(13);
        await expect(card.locator('.mls-week-tile-pts').first()).not.toHaveText('');
        await card.locator('[data-action="refreshThisWeek"]').first().click();
        await expect.poll(() => weeks(asked.matchups)).toContain(13);
        await expectClean(page, app);
    });

    test("the Scoreboard's Regular season asks for finished weeks' matchups once", async ({ page }) => {
        const { asked, app } = await open(page, { week: 16, clock: '2026-12-22T12:00:00Z' });
        const card = page.locator('#thisWeekCard');
        const visit = async () => {
            clear(asked);
            await page.reload();
            await page.waitForLoadState('networkidle');
            await showTab(page, 'scoreboard');
            await card.locator('.mls-week-modes .segmented-btn').nth(1).click();
            await expect(card.locator('.mls-season-loading')).toHaveCount(0, { timeout: 20000 });
            await expect(card.locator('.mls-week-summary').first()).toHaveText('1 league · 14 weeks');
            return card.innerText();
        };
        const first = await visit();
        expect(weeks(asked.matchups)).toEqual(expect.arrayContaining(range(1, 14)));
        const second = await visit();
        expect(weeks(asked.matchups).filter(w => w <= 14)).toEqual([]);
        expect(second).toBe(first);
        await expectClean(page, app);
    });
});

// The winning bids behind the suggested FAAB bids (js/mls/scout/faabHistory.js, improvements F58).
test.describe('FAAB history keeps only weeks that were played', () => {
    // Sleeper's answers, changed by each test: its NFL state, and which weeks have winning bids so far.
    async function openFaab(page, first) {
        const sleeper = { ...first, played: [], asked: [] };
        await open(page, { week: first.week, clock: '2026-12-09T12:00:00Z', type: first.type });
        await page.route(/sleeper\.app\/v1\/state\/nfl$/, r => r.fulfill({ json: { ...fixture('state-nfl.json'), week: sleeper.week, leg: sleeper.week, display_week: sleeper.week, season_type: sleeper.type, season: sleeper.season, league_season: sleeper.season } }));
        await page.route(/sleeper\.app\/v1\/league\/\d+\/transactions\/\d+$/, r => {
            const w = Number(r.request().url().split('/').pop());
            sleeper.asked.push(w);
            r.fulfill({ json: sleeper.played.includes(w) ? fixture('league-transactions-faab.json') : [] });
        });
        await page.evaluate(() => localStorage.setItem('mls_faab_settings', JSON.stringify({ on: true, style: 'conservative' })));
        return sleeper;
    }
    // A new visit: the weeks whose winning bids the suggestions read, for the league as one of `season`.
    async function visitBids(page, sleeper, season) {
        await page.reload();
        await page.waitForLoadState('networkidle');
        sleeper.asked.length = 0;
        const read = await page.evaluate(async (s) => {
            const { State } = await import('/js/mls/state.js');
            const { faabBidsFor } = await import('/js/mls/scout/faabHistory.js');
            const league = { ...State.leagues[0], leagueId: '1000000000000000777', season: s, waivers: { type: 'faab', budget: 100 } };
            const bids = (await faabBidsFor([league], State.currentNflWeek))[league.leagueId];
            return bids && bids.map(b => b.week);
        }, season);
        await page.waitForLoadState('networkidle');
        return weeks(read);
    }

    test("a preseason visit doesn't hide the season's first weeks", async ({ page }) => {
        const sleeper = await openFaab(page, { week: 4, type: 'pre', season: '2026' });
        expect(await visitBids(page, sleeper, 2026)).toEqual([]);
        Object.assign(sleeper, { week: 5, type: 'regular', played: [1, 2, 3, 4] });
        expect(await visitBids(page, sleeper, 2026)).toEqual([1, 2, 3, 4]);
    });

    test("a league renewed before this season ends doesn't hide next season's weeks", async ({ page }) => {
        const sleeper = await openFaab(page, { week: 17, type: 'regular', season: '2026' });
        expect(await visitBids(page, sleeper, 2027)).toEqual([]);
        Object.assign(sleeper, { week: 5, season: '2027', played: [1, 2, 3, 4] });
        expect(await visitBids(page, sleeper, 2027)).toEqual([1, 2, 3, 4]);
    });

    test("this season's finished weeks are still asked for once", async ({ page }) => {
        const sleeper = await openFaab(page, { week: 5, type: 'regular', season: '2026' });
        sleeper.played = [1, 2, 3, 4];
        expect(await visitBids(page, sleeper, 2026)).toEqual([1, 2, 3, 4]);
        expect(await visitBids(page, sleeper, 2026)).toEqual([1, 2, 3, 4]);
        expect(weeks(sleeper.asked)).toEqual([4, 5]);
    });
});
