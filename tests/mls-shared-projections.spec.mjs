// One copy of a week's projections for the whole of Lineup Strategist (improvements Q2c). The Lineup tab, the Dashboard,
// the Scoreboard and the Matchup Simulator each downloaded their own (docs/improvements/network.md), and the Simulator
// asked again for the NFL week and the matchups the page already had. getWeeklyProjections (js/shared/api/sleeperStats.js)
// now shares a request on its way and keeps an answer 5 minutes; the Simulator reads the rest from the page.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { openApp, expectClean, showTab, seedMls, loadMlsRankings, seedSimRandom, routeScoreboard, FIXTURE_LEAGUE_ID } from './helpers.mjs';

const SUNDAY = new Date('2026-09-20T15:00:00Z');       // the morning of week 2's Sunday
const AFTER_MONDAY = new Date('2026-09-22T04:30:00Z'); // week 2's last game kicked off over 2.5 hours ago
const later = (minutes) => new Date(SUNDAY.getTime() + minutes * 60 * 1000);
const fixture = (name) => JSON.parse(readFileSync(new URL(`./fixtures/sleeper/${name}`, import.meta.url), 'utf8'));
const GAMES = [['BUF', 'BAL', '2026-09-20T17:00:00Z'], ['CIN', 'DAL', '2026-09-20T20:25:00Z'], ['MIN', 'CHI', '2026-09-22T00:15:00Z']];
const board = { events: GAMES.map(([a, b, date]) => ({ date, status: { type: { state: 'pre' } },
    competitions: [{ competitors: [{ team: { abbreviation: a }, homeAway: 'away' }, { team: { abbreviation: b }, homeAway: 'home' }] }] })) };

// A synced league with rankings, its lineup the same on Sleeper as here. seen: requests so far; sleeper.starters: your
// lineup there; sleeper.projections: how it answers ('ok', 'empty', 'down').
async function open(page) {
    const seen = { projections: [], state: 0, matchups: 0 };
    const sleeper = { starters: null, projections: 'ok' };
    const app = await openApp(page, '/lineup/', { beforeGoto: async (p) => {
        await p.clock.setFixedTime(SUNDAY);
        await routeScoreboard(p, r => r.fulfill({ json: board }));
        await p.route(/sleeper\.app\/v1\/state\/nfl$/, r => { seen.state++; r.fulfill({ json: fixture('state-nfl.json') }); });
        await p.route(/sleeper\.app\/v1\/projections\/nfl\/regular\/2026\/\d+$/, r => {
            seen.projections.push(Number(r.request().url().split('/').pop()));
            if (sleeper.projections === 'down') return r.fulfill({ status: 503, body: '' });
            return r.fulfill({ json: sleeper.projections === 'empty' ? {} : fixture('projections-2026-2.json') });
        });
        await p.route(new RegExp(`/v1/league/${FIXTURE_LEAGUE_ID}/matchups/2$`), r => {
            seen.matchups++;
            r.fulfill({ json: fixture('league-matchups.json').map(m => (m.roster_id === 1 && sleeper.starters ? { ...m, starters: sleeper.starters } : m)) });
        });
    } });
    await seedSimRandom(page);
    await seedMls(page);
    await loadMlsRankings(page);
    await showTab(page, 'lineup');
    sleeper.starters = await lineupIds(page);
    expect(sleeper.starters.length).toBeGreaterThan(0);
    return { seen, sleeper, app };
}
const lineupIds = (page) => page.evaluate(async (id) => (await import('/js/mls/state.js')).State.manualStartersMap[id].filter(s => s.player).map(s => s.player.id), FIXTURE_LEAGUE_ID);
const reset = (seen) => Object.assign(seen, { projections: [], state: 0, matchups: 0 });
async function reload(page, seen) {
    reset(seen);
    await page.reload();
    await page.waitForLoadState('networkidle');
}
async function runSim(page) {
    await showTab(page, 'lineup');
    await page.click('#run-sim-btn');
    await expect(page.locator('#monte-carlo-results .simulation-card')).toBeVisible({ timeout: 15000 });
    await page.waitForLoadState('networkidle');
}
// The page's own copy, asked for the way its modules ask.
const ask = (page, times = 1) => page.evaluate(async (n) => {
    const { getWeeklyProjections } = await import('/js/shared/api/sleeperStats.js');
    const got = await Promise.all(Array.from({ length: n }, () => getWeeklyProjections('2026', 2)));
    return got.map(d => (d ? Object.keys(d).length : null));
}, times);

test('a visit downloads the week\'s projections once, and the Simulator asks for nothing the page has', async ({ page }) => {
    const { seen, app } = await open(page);
    await reload(page, seen);
    await showTab(page, 'lineup');
    await showTab(page, 'scoreboard');
    await page.waitForLoadState('networkidle');
    expect(seen.projections).toEqual([2]);
    const before = { state: seen.state, matchups: seen.matchups };
    await runSim(page);
    expect(seen.projections).toEqual([2]);
    expect({ state: seen.state, matchups: seen.matchups }).toEqual(before);
    await expectClean(page, app);
});

test('projections are never more than 5 minutes old, whoever downloaded them', async ({ page }) => {
    const { seen, app } = await open(page);
    await reload(page, seen);
    await page.clock.setFixedTime(later(6));
    await runSim(page); // drawing the Lineup tab, or the Simulator: one new copy between them
    expect(seen.projections).toEqual([2, 2]);
    // Four minutes on, the Lineup tab takes that copy; two more and it's 6 minutes old, however late the tab took it.
    await page.clock.setFixedTime(later(10));
    await page.evaluate(async () => {
        const { State } = await import('/js/mls/state.js');
        State.lineupProjections = { week: null, data: null, fetchedAt: 0 };
        (await import('/js/mls/lineup/gameInfo.js')).refreshLineupStats();
    });
    await expect.poll(() => page.evaluate(async () => (await import('/js/mls/state.js')).State.lineupProjections.week)).toBe(2);
    expect(seen.projections).toEqual([2, 2]);
    await page.clock.setFixedTime(later(12));
    await page.evaluate(async () => (await import('/js/mls/lineup/gameInfo.js')).refreshLineupStats());
    await expect.poll(() => seen.projections.length).toBe(3);
    await expectClean(page, app);
});

test('a failed or empty answer isn\'t kept', async ({ page }) => {
    const { seen, sleeper } = await open(page);
    await page.clock.setFixedTime(later(6));
    for (const how of ['down', 'empty']) {
        sleeper.projections = how;
        reset(seen);
        expect(await ask(page, 3)).toEqual(Array(3).fill(how === 'down' ? null : 0)); // asked for together: one request
        expect(seen.projections).toEqual([2]);
        await ask(page);
        expect(seen.projections).toEqual([2, 2]);
    }
    sleeper.projections = 'ok';
    expect((await ask(page))[0]).toBeGreaterThan(0);
});

test.describe('the Simulator still asks for matchups when the page\'s copy may be out of date', () => {
    const run = async (page, change) => {
        const { seen, app } = await open(page);
        await reload(page, seen);
        await showTab(page, 'lineup');
        await page.waitForLoadState('networkidle');
        const loaded = seen.matchups;
        await change();
        await runSim(page);
        expect(seen.matchups).toBeGreaterThan(loaded);
        await expectClean(page, app);
    };
    test('over 2 minutes old', async ({ page }) => {
        await run(page, () => page.clock.setFixedTime(later(3)));
    });
    test('a game has ended since', async ({ page }) => {
        await run(page, () => page.evaluate(async () => { (await import('/js/mls/state.js')).State.gamesByTeam.CIN.state = 'post'; }));
    });
    test('the league was synced since', async ({ page }) => {
        await run(page, async () => {
            await page.clock.setFixedTime(later(1));
            await page.evaluate(async (id) => {
                const l = (await import('/js/mls/state.js')).State.leagues.find(x => x.leagueId === id);
                l.startersAt = l.lastSyncedAt = Date.now();
            }, FIXTURE_LEAGUE_ID);
        });
    });
    test('your lineup there wasn\'t this one: you may have just set it on Sleeper', async ({ page }) => {
        await run(page, () => page.evaluate(async (id) => {
            const mine = (await import('/js/mls/state.js')).State.lineupActualPoints[id].matchups.find(m => m.roster_id === 1);
            mine.starters = mine.starters.slice(1);
        }, FIXTURE_LEAGUE_ID));
        await expect(page.locator('#monte-carlo-results')).not.toContainText('it differs from what');
    });
});

test('when Sleeper stops answering, the Simulator runs on the page\'s last projections', async ({ page }) => {
    const { seen, sleeper } = await open(page);
    await reload(page, seen);
    const range = async () => {
        await runSim(page);
        return page.locator('#monte-carlo-results .sim-player-row').allTextContents();
    };
    const before = await range();
    expect(before.join()).toContain('proj');
    sleeper.projections = 'down';
    await page.clock.setFixedTime(later(6));
    expect(await range()).toEqual(before);
    expect(seen.projections.length).toBeGreaterThan(1); // it did ask
});

test('after the week\'s last game, the Simulator asks Sleeper whether the week has moved', async ({ page }) => {
    const { seen } = await open(page);
    await page.clock.setFixedTime(AFTER_MONDAY);
    reset(seen);
    await runSim(page);
    expect(seen.state).toBeGreaterThan(0);
});

// F74: the Lineup tab, opened while the projections and the game times are both on their way. The start-up's own request
// answers first, then the game times fail, so nothing else draws the tab again.
test.describe('the Lineup tab shows how the projections came out while it waited on game times', () => {
    const numbers = (page) => page.locator('#lineupTab .mls-pts-main').filter({ hasText: /^\d+\.\d$/ });
    const openWaiting = async (page, how) => {
        const { sleeper } = await open(page);
        sleeper.projections = how;
        const gate = () => { let open; const held = new Promise(r => { open = r; }); return { held, open }; };
        const projections = gate(), times = gate();
        await page.route(/sleeper\.app\/v1\/projections\//, async r => { await projections.held; await r.fallback(); });
        await routeScoreboard(page, async r => { await times.held; await r.fulfill({ status: 503, body: '' }); });
        const asked = [/\/v1\/projections\//, /\/scores\/nfl\//].map(re => page.waitForRequest(re));
        await page.reload();
        await Promise.all(asked);
        await showTab(page, 'lineup');
        await expect(page.locator('#lineupTab .lineup-slot').first()).toBeVisible();
        await expect(numbers(page)).toHaveCount(0); // dashes until then
        projections.open();
        await expect.poll(() => page.evaluate(async () => {
            const { State } = await import('/js/mls/state.js');
            return State.lineupStatsRefreshing && (State.lineupProjections.week ?? State.projectionsFailedWeek);
        })).toBe(2);
        times.open();
    };
    test('they arrived: projected points', async ({ page }) => {
        await openWaiting(page, 'ok');
        await expect(numbers(page)).not.toHaveCount(0);
    });
    test('they failed: the note that says so', async ({ page }) => {
        await openWaiting(page, 'down');
        await expect(page.locator('#lineupTab .mls-projections-note')).toContainText('projections aren\'t in from Sleeper yet');
    });
});
