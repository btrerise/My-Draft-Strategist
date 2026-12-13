// Kickoffs and game states from Sleeper's scores, ESPN's scoreboard as the backup (improvements Q1; js/mls/scores.js and
// loadScoreboard in js/mls/state.js). The parser's
// rules (overtime, the "complete but not over" seconds) are unit-tested in tests/unit/sleeperScores.test.mjs; this covers
// which source wins and what the page keeps. The fixture's NFL week is 2 of 2026.
import { test, expect } from '@playwright/test';
import { openApp, expectClean } from './helpers.mjs';

const SCORES_RE = /api\.sleeper\.app\/scores\/nfl\/regular\/2026\/2$/;
const ESPN_RE = /site\.api\.espn\.com\/apis\/site\/v2\/sports\/football\/nfl\/scoreboard/;
const SLEEPER_KICK = Date.UTC(2026, 8, 20, 17, 0); // BUF at BAL in Sleeper's feed: Sunday 1:00 PM Eastern
const ESPN_KICK = '2026-09-21T01:15:00Z';          // the same two teams in ESPN's: a different time, so the winner is visible

const sleeperGame = (over = {}) => ({
    status: 'in_game', start_time: SLEEPER_KICK,
    metadata: { away_team: 'BUF', home_team: 'BAL', quarter: '3', quarter_num: 3, time_remaining: '5:00', is_in_progress: true, is_over: false, is_overtime: false, has_started: true, ...over },
});
const espnBoard = { events: [{ date: ESPN_KICK, status: { type: { state: 'pre' } },
    competitions: [{ competitors: [{ team: { abbreviation: 'BUF' }, homeAway: 'away' }, { team: { abbreviation: 'BAL' }, homeAway: 'home' }] }] }] };

// scores: an array = Sleeper answers with it, a number = that HTTP status, 'abort' = the request fails.
// espn: true = the board above, false = 503.
async function open(page, { scores = 404, espn = true } = {}) {
    const hits = { scores: 0, espn: 0 };
    const state = await openApp(page, '/lineup/', {
        beforeGoto: async (p) => {
            await p.route(SCORES_RE, route => {
                hits.scores++;
                if (scores === 'abort') return route.abort();
                return Array.isArray(scores) || (scores && typeof scores === 'object') ? route.fulfill({ json: scores }) : route.fulfill({ status: scores, body: 'null' });
            });
            await p.route(ESPN_RE, route => { hits.espn++; return espn ? route.fulfill({ json: espnBoard }) : route.fulfill({ status: 503, body: '' }); });
        },
    });
    return { state, hits };
}
const read = (page) => page.evaluate(async () => {
    const { State } = await import('/js/mls/state.js');
    return { times: State.gameTimesByTeam, games: State.gamesByTeam, week: State.gameTimesFetchedForWeek,
        saved: JSON.parse(localStorage.getItem('mls_kickoffs') || 'null') };
});
const settled = (page, fn) => expect.poll(async () => fn(await read(page))).toBe(true);

test.describe('kickoff sources', () => {
    test('Sleeper answers: its kickoff and game state are used, and ESPN is not asked', async ({ page }) => {
        const { state, hits } = await open(page, { scores: [sleeperGame()] });
        await settled(page, r => r.week === 2);
        const r = await read(page);
        expect(r.times.BAL).toBe(new Date(SLEEPER_KICK).toISOString());
        expect(r.times.BUF).toBe(r.times.BAL);
        expect(r.games.BAL).toMatchObject({ opp: 'BUF', home: true, state: 'in' });
        expect(r.games.BAL.left).toBeCloseTo((900 + 300) / 3600, 5);
        expect(r.saved).toMatchObject({ season: '2026', week: 2 });
        expect(r.saved.times.BAL).toBe(new Date(SLEEPER_KICK).toISOString());
        expect(hits.scores).toBeGreaterThan(0);
        expect(hits.espn).toBe(0);
        await expectClean(page, state);
    });

    test('a game Sleeper shows as final reads post; one not started reads pre', async ({ page }) => {
        await open(page, { scores: [
            sleeperGame({ quarter: 'F', quarter_num: 4, time_remaining: '00:00', is_in_progress: false, is_over: true }),
            { status: 'pre_game', start_time: SLEEPER_KICK + 3 * 3600e3, metadata: { away_team: 'DET', home_team: 'LAR', quarter: '', quarter_num: '', time_remaining: '15:00', is_in_progress: false, is_over: false, has_started: false } },
        ] });
        await settled(page, r => r.week === 2);
        const r = await read(page);
        expect(r.games.BAL.state).toBe('post');
        expect(r.games.BAL.left).toBe(0);
        expect(r.games.DET).toMatchObject({ state: 'pre', left: 1 });
    });

    for (const [name, scores] of [['refuses (404)', 404], ['fails', 'abort'], ['sends an empty week', []], ['sends something that is not a list', { error: 'nope' }]]) {
        test(`Sleeper ${name}: ESPN's scoreboard is used`, async ({ page }) => {
            const { state, hits } = await open(page, { scores });
            await settled(page, r => r.week === 2);
            const r = await read(page);
            expect(r.times.BAL).toBe(ESPN_KICK);
            expect(r.games.BAL).toMatchObject({ opp: 'BUF', state: 'pre' });
                expect(hits.espn).toBeGreaterThan(0);
            await expectClean(page, state);
        });
    }

    test('both fail: no kickoffs are made up, and the next call asks again', async ({ page }) => {
        const { state, hits } = await open(page, { scores: 'abort', espn: false });
        await expect.poll(() => hits.espn).toBeGreaterThan(0);
        const r = await read(page);
        expect(r.times).toEqual({});
        expect(r.games).toEqual({});
        expect(r.week).toBeNull();
        expect(r.saved).toBeNull();
        await expectClean(page, state);
    });

    test('a visit with kickoffs saved from before keeps them when both sources fail', async ({ page }) => {
        const saved = { season: '2026', week: 2, times: { BAL: '2026-09-20T17:00:00Z', BUF: '2026-09-20T17:00:00Z' } };
        await page.addInitScript((s) => { if (!sessionStorage.getItem('q1-seeded')) { sessionStorage.setItem('q1-seeded', '1'); localStorage.setItem('mls_kickoffs', JSON.stringify(s)); } }, saved);
        const { state } = await open(page, { scores: 'abort', espn: false });
        await page.waitForTimeout(300);
        const r = await read(page);
        expect(r.times).toEqual(saved.times);
        await expectClean(page, state);
    });
});
