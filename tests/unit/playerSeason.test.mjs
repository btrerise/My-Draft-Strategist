// A player's season from Sleeper's per-player endpoint (improvements U3b, js/shared/api/sleeperStats.js).
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window = { location: { href: 'http://localhost/', hostname: 'localhost' } };
const { getPlayerSeason, playerSeasonFresh, playerSeasonWeeks } = await import('../../js/shared/api/sleeperStats.js');

const row = (date, stats, extra = {}) => ({ date, opponent: 'TB', team: 'CIN', is_away_team: false, stats, ...extra });
const RAW = {
    1: row('2026-09-13', { gp: 1, rec: 2 }), 10: row('2026-11-15', { gp: 1, rec: 11 }, { is_away_team: true }),
    2: row('2026-09-20', { gms_active: 1 }), 3: null,
};
const DAY = 86400e3;
let asked, fail, slow, realWarn;

// The kept copies live in IndexedDB, which node doesn't have: every call here asks, as in a browser that blocks it.
beforeEach(() => {
    asked = []; fail = () => false; slow = null;
    realWarn ??= console.warn; console.warn = () => {};
    globalThis.fetch = async (url) => {
        asked.push(String(url));
        if (fail(String(url))) return new Response('', { status: 503 });
        if (slow && String(url).includes('grouping=season')) await slow;
        return Response.json(String(url).includes('grouping=season') ? { stats: { pos_rank_ppr: 3 } } : RAW);
    };
});

test('weeks come in order; an empty week is left out, and one he sat out says so', () => {
    const weeks = playerSeasonWeeks(RAW);
    assert.deepEqual(weeks.map(w => [w.week, w.played, w.away]), [[1, true, false], [2, false, false], [10, true, true]]);
    assert.deepEqual(playerSeasonWeeks({ 1: null }), []);
    assert.deepEqual(playerSeasonWeeks(null), []);
});

test('a kept copy does until a newer week has finished', () => {
    const at = Date.parse('2026-11-24');
    const kept = { through: 10, at, weeks: playerSeasonWeeks(RAW) };
    assert.equal(playerSeasonFresh(kept, 10, at + 30 * DAY), true);
    assert.equal(playerSeasonFresh(kept, 9, at + 30 * DAY), true);
    assert.equal(playerSeasonFresh(kept, 11, at), false);
    assert.equal(playerSeasonFresh(null, 1), false);
    assert.equal(playerSeasonFresh({ through: 18, at, weeks: [] }, 18, at + DAY / 2), true); // a rookie's last season
    // A season that hasn't started yet isn't kept as empty all year.
    assert.equal(playerSeasonFresh({ through: 18, at, weeks: [] }, 1, at + 200 * DAY), false);
});

test('a copy stored just after his game is asked for again a day later, for stat corrections', () => {
    const at = Date.parse('2026-11-17'); // two days after week 10
    const kept = { through: 10, at, weeks: playerSeasonWeeks(RAW) };
    assert.equal(playerSeasonFresh(kept, 10, at + DAY / 2), true);
    assert.equal(playerSeasonFresh(kept, 10, at + 2 * DAY), false);
});

test('the week being played is never in it, and two cards at once share one request', async () => {
    const [a, b] = await Promise.all([getPlayerSeason('7564', '2026', { through: 9 }), getPlayerSeason('7564', '2026', { through: 9 })]);
    assert.deepEqual(a.weeks.map(w => w.week), [1, 2]);
    assert.equal(a, b);
    assert.equal(a.total.pos_rank_ppr, 3);
    assert.equal(asked.length, 2); // the weeks and the totals
    assert.match(asked.find(u => u.includes('week')), /api\.sleeper\.com\/stats\/nfl\/player\/7564\?season_type=regular&season=2026&grouping=week/);
});

test('a failure gives null; without the totals the weeks still show', async () => {
    asked = [];
    assert.equal((await getPlayerSeason('TEAM_CIN', '2026', { totals: false })).total, null);
    assert.equal(asked.length, 1);
    fail = () => true;
    assert.equal(await getPlayerSeason('1', '2026'), null);
    fail = (url) => url.includes('grouping=season');
    const s = await getPlayerSeason('1', '2026');
    assert.equal(s.weeks.length, 3);
    assert.equal(s.total, null);
});

test('slow season totals don\'t hold his weeks up', { timeout: 5000 }, async () => {
    let answer;
    slow = new Promise(r => { answer = r; });
    const s = await getPlayerSeason('1', '2026');
    assert.equal(s.weeks.length, 3);
    assert.equal(s.total, null);
    answer();
});
