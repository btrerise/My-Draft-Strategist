// Kickoffs and game states from Sleeper's scores, and nothing else (improvements Q1; js/mls/scores.js, refreshGameTimes
// in js/mls/state.js). ESPN's scoreboard was dropped, so a failed Sleeper answer means kickoffs stay unknown, as every
// consumer already allows. The parser's rules (overtime, the "complete but not over" seconds) are unit-tested in
// tests/unit/sleeperScores.test.mjs; this covers what the page does with the answer. The fixture's NFL week is 2 of 2026.
import { test, expect } from '@playwright/test';
import { openApp, expectClean } from './helpers.mjs';

const SCORES_RE = /api\.sleeper\.app\/scores\/nfl\/regular\/2026\/2$/;
const ESPN_RE = /espn\.com/;
const KICK = Date.UTC(2026, 8, 20, 17, 0); // BUF at BAL: Sunday 1:00 PM Eastern

const game = (over = {}, away = 'BUF', home = 'BAL', start = KICK) => ({
    status: 'in_game', start_time: start,
    metadata: { away_team: away, home_team: home, quarter: '3', quarter_num: 3, time_remaining: '5:00', is_in_progress: true, is_over: false, is_overtime: false, has_started: true, ...over },
});

// scores: an array or object = Sleeper answers with it, a number = that HTTP status, 'abort' = the request fails.
async function open(page, { scores = 404 } = {}) {
    const hits = { scores: 0, espn: 0, urls: [] };
    const state = await openApp(page, '/lineup/', {
        beforeGoto: async (p) => {
            await p.route(SCORES_RE, route => {
                hits.scores++; hits.urls.push(route.request().url());
                if (scores === 'abort') return route.abort();
                return typeof scores === 'number' ? route.fulfill({ status: scores, body: 'null' }) : route.fulfill({ json: scores });
            });
            await p.route(ESPN_RE, route => { hits.espn++; return route.abort(); });
        },
    });
    return { state, hits };
}
const read = (page) => page.evaluate(async () => {
    const { State } = await import('/js/mls/state.js');
    return { times: State.gameTimesByTeam, games: State.gamesByTeam, week: State.gameTimesFetchedForWeek,
        saved: JSON.parse(localStorage.getItem('mls_kickoffs') || 'null') };
});
const loaded = (page) => expect.poll(async () => (await read(page)).week).toBe(2);

test.describe('kickoff times and game states from Sleeper', () => {
    test('the week\'s kickoff, state and share left are read from Sleeper\'s scores and saved for the next visit', async ({ page }) => {
        const { state, hits } = await open(page, { scores: [game()] });
        await loaded(page);
        const r = await read(page);
        expect(r.times.BAL).toBe(new Date(KICK).toISOString());
        expect(r.times.BUF).toBe(r.times.BAL);
        expect(r.games.BAL).toMatchObject({ opp: 'BUF', home: true, state: 'in' });
        expect(r.games.BAL.left).toBeCloseTo((900 + 300) / 3600, 5);
        expect(r.saved).toMatchObject({ season: '2026', week: 2 });
        expect(r.saved.times.BAL).toBe(new Date(KICK).toISOString());
        expect(hits.urls[0]).toContain('/scores/nfl/regular/2026/2');
        expect(hits.espn).toBe(0);
        await expectClean(page, state);
    });

    test('a final game reads post and one not started reads pre', async ({ page }) => {
        await open(page, { scores: [
            game({ quarter: 'F', quarter_num: 4, time_remaining: '00:00', is_in_progress: false, is_over: true }),
            { ...game({ quarter: '', quarter_num: '', time_remaining: '15:00', is_in_progress: false, has_started: false }, 'DET', 'LAR', KICK + 3 * 3600e3), status: 'pre_game' },
        ] });
        await loaded(page);
        const r = await read(page);
        expect(r.games.BAL).toMatchObject({ state: 'post', left: 0 });
        expect(r.games.DET).toMatchObject({ state: 'pre', left: 1 });
    });

    for (const [name, scores] of [['refuses (404)', 404], ['fails', 'abort'], ['sends an empty week', []], ['sends something that is not a list', { error: 'nope' }]]) {
        test(`Sleeper ${name}: kickoffs stay unknown, nothing is saved, ESPN is never asked, the page is clean`, async ({ page }) => {
            const { state, hits } = await open(page, { scores });
            await expect.poll(() => hits.scores).toBeGreaterThan(0);
            await page.waitForTimeout(200);
            const r = await read(page);
            expect(r.times).toEqual({});
            expect(r.games).toEqual({});
            expect(r.week).toBeNull();
            expect(r.saved).toBeNull();
            expect(hits.espn).toBe(0);
            await expectClean(page, state);
        });
    }

    test('kickoffs saved by an earlier visit are kept when Sleeper can\'t be read', async ({ page }) => {
        const saved = { season: '2026', week: 2, times: { BAL: '2026-09-20T17:00:00Z', BUF: '2026-09-20T17:00:00Z' } };
        await page.addInitScript((s) => { if (!sessionStorage.getItem('q1-seeded')) { sessionStorage.setItem('q1-seeded', '1'); localStorage.setItem('mls_kickoffs', JSON.stringify(s)); } }, saved);
        const { state, hits } = await open(page, { scores: 'abort' });
        await expect.poll(() => hits.scores).toBeGreaterThan(0);
        await page.waitForTimeout(200);
        expect((await read(page)).times).toEqual(saved.times);
        await expectClean(page, state);
    });
});
