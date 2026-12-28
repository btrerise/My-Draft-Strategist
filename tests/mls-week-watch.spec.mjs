// A page left open across the NFL week change (improvements F24, js/mls/week/weekWatch.js): hidden for an hour or more,
// then visible, and Sleeper says the week moved: the page runs what a load runs. Same week: nothing is redrawn or re-read.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { openApp, expectClean, showTab, seedMls, callApp, routeScoreboard, loadMlsRankings } from './helpers.mjs';

const NFL = /sleeper\.app\/v1\/state\/nfl$/;
const HOUR = 60 * 60 * 1000;
const T0 = new Date('2026-09-22T03:00:00Z').getTime(); // helpers' fixed "now" is replaced below

const game = (a, b, date) => ({ date, status: { type: { state: 'pre' } },
    competitions: [{ competitors: [{ team: { abbreviation: a }, homeAway: 'away' }, { team: { abbreviation: b }, homeAway: 'home' }] }] });

async function open(page, week) {
    const seen = { state: 0, week };
    const state = await openApp(page, '/lineup/', {
        beforeGoto: async (p) => {
            // Week 3 has no fixtures of its own: its projections are week 2's.
            await p.route(/sleeper\.app\/v1\/projections\/nfl\/regular\/2026\/3$/, route => route.fulfill({ json: JSON.parse(readFileSync(new URL('./fixtures/sleeper/projections-2026-2.json', import.meta.url), 'utf8')) }));
            // Week 2's games are all over by Tuesday; week 3's are the next Sunday.
            await routeScoreboard(p, route => route.fulfill({ json: { events: new URL(route.request().url()).searchParams.get('week') === '3'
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

// Improvements F50: a page you keep using through Monday night. Sleeper's week moves soon after the last game ends, but the
// page only looked after an hour away, so its lineups, optimizer and Best Available kept the finished week's projections.
test.describe('Monday night, the page still open', () => {
    const KICK = Date.parse('2026-09-22T00:15:00Z'); // CIN at DAL, week 2's last game
    const tap = (page) => page.locator('body').click({ position: { x: 5, y: 5 } });
    const board = (over) => ({ events: [game('BUF', 'BAL', '2026-09-18T00:15:00Z'), game('CIN', 'DAL', '2026-09-22T00:15:00Z')]
        .map((g, i) => ({ ...g, status: { type: { state: i === 0 || over ? 'post' : 'in' } } })) });

    // The league synced, on the Lineup tab, during the week's last game. live.over: whether that game has ended;
    // live.week3: how Sleeper answers for week 3's projections ('ok', 'empty', 'down'); live.asked: the weeks asked for.
    async function duringLastGame(page, week3 = 'ok') {
        const { seen, state } = await open(page, 2);
        const live = { over: false, week3, asked: [] };
        await routeScoreboard(page, route => route.fulfill({ json: new URL(route.request().url()).searchParams.get('week') === '3'
            ? { events: [game('BUF', 'BAL', '2026-09-27T17:00:00Z'), game('CIN', 'DAL', '2026-09-27T20:25:00Z')] } : board(live.over) }));
        const rows = JSON.parse(readFileSync(new URL('./fixtures/sleeper/projections-2026-2.json', import.meta.url), 'utf8'));
        await page.route(/sleeper\.app\/v1\/projections\/nfl\/regular\/2026\/\d+$/, route => {
            const wk = Number(route.request().url().split('/').pop());
            live.asked.push(wk);
            if (wk === 3 && live.week3 === 'down') return route.fulfill({ status: 503, body: '' });
            return route.fulfill({ json: wk === 3 && live.week3 === 'empty' ? {} : rows });
        });
        await at(page, KICK + 2 * HOUR);
        await page.evaluate(async () => { (await import('/js/mls/state.js')).State.gameTimesFetchedForWeek = null; });
        await seedMls(page);
        await loadMlsRankings(page);
        await showTab(page, 'lineup');
        await expect.poll(() => page.evaluate(async () => (await import('/js/mls/state.js')).State.gamesByTeam.DAL?.state)).toBe('in');
        await expect.poll(() => page.evaluate(async () => (await import('/js/mls/state.js')).State.lineupProjections.week)).toBe(2);
        return { seen, state, live };
    }

    test('the last game ends and Sleeper moves on: the next tap plans next week, with its projections', async ({ page }) => {
        const { seen, live } = await duringLastGame(page);
        const before = seen.state;
        await tap(page);
        await page.waitForTimeout(600);
        expect(seen.state).toBe(before); // a game is still on: Sleeper's week isn't asked for
        live.over = true; seen.week = 3; seen.display = 2;
        await at(page, KICK + 3.5 * HOUR);
        await tap(page);
        await expect.poll(() => weekNow(page)).toBe(3);
        await expect.poll(() => page.evaluate(async () => (await import('/js/mls/state.js')).State.lineupProjections.week)).toBe(3);
        expect(live.asked).toContain(3);
        // The recap stays on the week that ended.
        expect(await page.evaluate(async () => (await import('/js/mls/state.js')).State.recapNflWeek)).toBe(2);
        await expect(page.locator('.mds-toast')).toContainText('Week 2 is over. Your lineups now plan week 3.');
        await expect(page.locator('.mls-projections-note')).toHaveCount(0);
    });

    test('Sleeper hasn\'t moved yet: it asks again, not on every tap', async ({ page }) => {
        const { seen, live } = await duringLastGame(page);
        live.over = true;
        await at(page, KICK + 3.5 * HOUR);
        const before = seen.state;
        await tap(page);
        await expect.poll(() => seen.state - before).toBe(1);
        await tap(page); await tap(page);
        await page.waitForTimeout(600);
        expect(seen.state - before).toBe(1);
        expect(await weekNow(page)).toBe(2);
        seen.week = 3; seen.display = 2;
        await at(page, KICK + 3.6 * HOUR);
        await tap(page);
        await expect.poll(() => weekNow(page)).toBe(3);
    });

    for (const how of ['empty', 'down']) {
        test(`next week's projections aren't in (${how}): the Lineup tab says so and shows none of last week's`, async ({ page }) => {
            const { seen, live } = await duringLastGame(page, how);
            await expect(page.locator('#optimalLineupContainer .mls-pts-main').first()).toBeVisible();
            live.over = true; seen.week = 3; seen.display = 2;
            await at(page, KICK + 3.5 * HOUR);
            await tap(page);
            await expect.poll(() => weekNow(page)).toBe(3);
            await expect(page.locator('#lineupTab .mls-projections-note')).toHaveText("Week 3 projections aren't in from Sleeper yet. Until they are, lineups go by your rankings.");
            expect(await page.locator('#optimalLineupContainer .mls-pts-main').filter({ hasText: /\d/ }).count()).toBe(0);
            await showTab(page, 'setup');
            await expect(page.locator('#bestAvailableSummary')).toContainText("Week 3 projections aren't in yet");
            // They arrive: the note goes.
            live.week3 = 'ok';
            await at(page, KICK + 4 * HOUR);
            await showTab(page, 'lineup');
            await expect(page.locator('#lineupTab .mls-projections-note')).toHaveCount(0);
            await expect(page.locator('#optimalLineupContainer .mls-pts-main').filter({ hasText: /\d/ }).first()).toBeVisible();
        });
    }

    // The first WR swapped with the last bench player in the saved lineup, unlocked: a lineup only a rebuild changes back.
    const starters = (page) => page.evaluate(async () => {
        const { State } = await import('/js/mls/state.js');
        return (State.manualStartersMap[State.activeLeagueId] || []).map(s => s.player && s.player.id);
    });
    // What Optimize picks now, as sorted ids, and whether the saved lineup is that.
    const expectOptimal = async (page) => {
        await expect.poll(async () => page.evaluate(async () => {
            const { State } = await import('/js/mls/state.js');
            const { optimizeLineup } = await import('/js/mls/render/lineup.js');
            const ids = (list) => JSON.stringify(list.map(s => s.player && s.player.id).sort());
            const id = State.activeLeagueId, saved = [State.manualStartersMap[id], State.manualBenchMap[id]];
            const now = ids(saved[0]);
            optimizeLineup(true, false, { batch: true });
            const best = ids(State.manualStartersMap[id]);
            [State.manualStartersMap[id], State.manualBenchMap[id]] = saved;
            return now === best;
        })).toBe(true);
    };
    const spoil = (page) => page.evaluate(async () => {
        const { State } = await import('/js/mls/state.js');
        const st = State.manualStartersMap[State.activeLeagueId], bench = State.manualBenchMap[State.activeLeagueId];
        const s = st.find(x => x.slot.startsWith('WR') && x.player), i = bench.length - 1;
        [s.player, bench[i]] = [bench[i], s.player];
        // No empty slots: those are filled again whatever the week.
        State.manualStartersMap[State.activeLeagueId] = st.filter(x => x.player);
        localStorage.setItem('mls_manual_starters', JSON.stringify(State.manualStartersMap));
        localStorage.setItem('mls_manual_bench', JSON.stringify(State.manualBenchMap));
    });

    for (const tab of ['lineup', 'setup']) {
        test(`the switch rebuilds the saved lineup for the new week (${tab} tab)`, async ({ page }) => {
            const { seen, state, live } = await duringLastGame(page);
            await expect(page.locator('#lineupWeekLabel')).toHaveText('· Week 2');
            const best = await starters(page);
            await showTab(page, tab);
            await spoil(page);
            const spoiled = await starters(page);
            expect(spoiled).not.toEqual(best);
            await tap(page);
            await page.waitForTimeout(600);
            expect(await starters(page)).toEqual(spoiled); // the same week: your lineup is left alone
            live.over = true; seen.week = 3; seen.display = 2;
            await at(page, KICK + 3.5 * HOUR);
            await tap(page);
            await expect.poll(() => weekNow(page)).toBe(3);
            await expectOptimal(page);
            expect(await starters(page)).not.toEqual(spoiled);
            // Nobody is held by last week's kickoffs.
            expect(await page.evaluate(async () => { const { State } = await import('/js/mls/state.js'); return State.manualStartersMap[State.activeLeagueId].filter(s => s.player && s.player.autoLocked).length; })).toBe(0);
            await showTab(page, 'lineup');
            await expect(page.locator('#lineupWeekLabel')).toHaveText('· Week 3');
            await expectClean(page, state);
        });
    }

    test('opened after the switch: last week\'s saved lineup is rebuilt, this week\'s is kept', async ({ page }) => {
        const { seen } = await duringLastGame(page);
        await at(page, KICK - 6 * 24 * HOUR); // before any kickoff, which would hold players
        await callApp(page, 'optimizeLineup', true);
        await spoil(page);
        const spoiled = await starters(page);
        await page.reload();
        await expect.poll(() => weekNow(page)).toBe(2);
        await showTab(page, 'lineup');
        await page.waitForTimeout(600);
        expect(await starters(page)).toEqual(spoiled);
        seen.week = 3; seen.display = 2;
        await at(page, KICK + 4 * HOUR);
        await page.reload();
        await expect.poll(() => weekNow(page)).toBe(3);
        await showTab(page, 'lineup');
        await expectOptimal(page);
        expect(await starters(page)).not.toEqual(spoiled);
    });

    const over = async (page, { seen, live }) => {
        live.over = true; seen.week = 3; seen.display = 2;
        await at(page, KICK + 3.5 * HOUR);
        await page.evaluate(async () => { (await import('/js/mls/state.js')).State.gameTimesFetchedAt = 0; });
    };

    test('the switch on another tab: the Dashboard rebuilds the lineup when it opens', async ({ page }) => {
        const run = await duringLastGame(page);
        await spoil(page);
        const spoiled = await starters(page);
        await showTab(page, 'roster');
        await over(page, run);
        await tap(page);
        await expect.poll(() => weekNow(page)).toBe(3);
        expect(await starters(page)).toEqual(spoiled);
        await showTab(page, 'setup');
        await expect.poll(() => starters(page)).not.toEqual(spoiled);
        await expectOptimal(page);
    });

    test('an empty answer is asked for again, and the Dashboard rebuilds once the numbers are in', async ({ page }) => {
        const run = await duringLastGame(page, 'empty');
        await showTab(page, 'setup');
        await over(page, run);
        await tap(page);
        await expect.poll(() => weekNow(page)).toBe(3);
        const waiting = () => page.evaluate(async () => { const { State } = await import('/js/mls/state.js'); return State.projectionlessLineups.has(State.activeLeagueId); });
        await expect.poll(waiting).toBe(true);
        run.live.week3 = 'ok';
        await at(page, KICK + 4 * HOUR);
        await showTab(page, 'roster');
        await showTab(page, 'setup');
        await expect.poll(waiting).toBe(false);
        await expectOptimal(page);
    });

    test('the switch waits for a swap half made, and for Sync all', async ({ page }) => {
        const run = await duringLastGame(page);
        await page.waitForTimeout(500); // the setup's own last tap is looked at 400 ms later (TAP_SETTLE_MS), and would ask too
        await over(page, run);
        const before = run.seen.state;
        await page.locator('#lineupTab .lineup-slot').first().click({ position: { x: 2, y: 2 } });
        await page.waitForTimeout(600);
        expect(run.seen.state).toBe(before); // a tap on a lineup row isn't the moment
        await page.evaluate(async () => { const { State } = await import('/js/mls/state.js'); State.swapSourceId = State.manualStartersMap[State.activeLeagueId].find(s => s.player).player.id; });
        await tap(page);
        await expect.poll(() => run.seen.state).toBe(before + 1);
        await page.waitForTimeout(300);
        expect(await weekNow(page)).toBe(2);
        await page.evaluate(async () => {
            (await import('/js/mls/state.js')).State.swapSourceId = null;
            (await import('/js/shared/ui/toast.js')).setToastsSuppressed(true);
        });
        await tap(page);
        await page.waitForTimeout(800);
        expect(await weekNow(page)).toBe(2);
        await page.evaluate(async () => (await import('/js/shared/ui/toast.js')).setToastsSuppressed(false));
        await expect.poll(() => weekNow(page)).toBe(3);
        await expect(page.locator('.mds-toast')).toContainText('Week 2 is over.');
    });

    test('the Simulator finds the week has moved: last week\'s lineup is rebuilt before it runs', async ({ page }) => {
        const run = await duringLastGame(page);
        await spoil(page);
        const spoiled = await starters(page);
        await over(page, run);
        await page.evaluate(async () => { await (await import('/js/mls/sim/matchup.js')).runMatchupSim(); });
        expect(await weekNow(page)).toBe(3);
        expect(await starters(page)).not.toEqual(spoiled);
        await expectOptimal(page);
    });

    test('the scores failed while the game was on: the next tap asks for them again', async ({ page }) => {
        const run = await duringLastGame(page);
        await over(page, run);
        await page.evaluate(async () => { (await import('/js/mls/state.js')).State.gameTimesFetchedForWeek = null; });
        await tap(page);
        await expect.poll(() => weekNow(page)).toBe(3);
    });
});
