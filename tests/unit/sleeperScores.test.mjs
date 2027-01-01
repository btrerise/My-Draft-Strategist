// parseSleeperScores (js/mls/scores.js, improvements Q1): Sleeper's /scores feed -> the { map, games } shape
// the earlier ESPN parser returned. The fixtures copy the fields and strings seen in the 2026-12-13 live log (docs/improvements/kickoffs.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { parseSleeperScores, sleeperScoresUrl, fetchSleeperScores } from '../../js/mls/scores.js';

const KICK = 1797184800000; // 2026-12-13 18:00 UTC, 1:00 PM Eastern
function game({ away = 'TB', home = 'BAL', status = 'pre_game', quarter = '', num = '', clock = '15:00', inProgress = false, over = false, ot = false, started = false, start = KICK } = {}) {
    return { status, start_time: start, metadata: { away_team: away, home_team: home, quarter, quarter_num: num, time_remaining: clock,
        is_in_progress: inProgress, is_over: over, is_overtime: ot, has_started: started, date_time: Number.isFinite(start) ? new Date(start).toISOString() : 'garbage' } };
}
const one = (g) => parseSleeperScores([g]).games.BAL;

test('kickoff time is start_time as an ISO timestamp, for both teams; opponent and home come from the pair', () => {
    const r = parseSleeperScores([game()]);
    assert.equal(r.map.BAL, '2026-12-13T18:00:00.000Z');
    assert.equal(r.map.TB, '2026-12-13T18:00:00.000Z');
    assert.deepEqual(r.games.BAL, { opp: 'TB', home: true, state: 'pre', left: 1 });
    assert.deepEqual(r.games.TB, { opp: 'BAL', home: false, state: 'pre', left: 1 });
});

test('start_time missing: the ISO date_time stands in', () => {
    const g = game(); delete g.start_time;
    assert.equal(parseSleeperScores([g]).map.BAL, '2026-12-13T18:00:00.000Z');
});

test('in play: state in, share left from quarter and clock', () => {
    const q1 = one(game({ status: 'in_game', quarter: '1', num: 1, clock: '15:00', inProgress: true, started: true }));
    assert.equal(q1.state, 'in'); assert.equal(q1.left, 1);
    assert.equal(one(game({ status: 'in_game', quarter: '2', num: 2, clock: '7:30', inProgress: true })).left, (2 * 900 + 450) / 3600);
    assert.equal(one(game({ status: 'in_game', quarter: '4', num: 4, clock: '00:00', inProgress: true })).left, 0);
});

test('halftime (quarter HALF, quarter_num 2, 00:00) is half left; the quarter break (still quarter 1 at 0:00) is three quarters', () => {
    assert.equal(one(game({ status: 'in_game', quarter: 'HALF', num: 2, clock: '00:00', inProgress: true })).left, 0.5);
    assert.equal(one(game({ status: 'in_game', quarter: '1', num: 1, clock: '0:00', inProgress: true })).left, 0.75);
});

test('clocks come as MM:SS or M:SS; a missing or odd one is "unknown", half left', () => {
    assert.equal(one(game({ status: 'in_game', quarter: '3', num: 3, clock: '9:15', inProgress: true })).left, (900 + 555) / 3600);
    assert.equal(one(game({ status: 'in_game', quarter: '3', num: 3, clock: null, inProgress: true })).left, 0.5);
    assert.equal(one(game({ status: 'in_game', quarter: '3', num: 3, clock: 'Delayed', inProgress: true })).left, 0.5);
});

test('"complete" with is_in_progress still true (the last 40 seconds) is not over', () => {
    const g = one(game({ status: 'complete', quarter: '4', num: 4, clock: '00:00', inProgress: true, over: false }));
    assert.equal(g.state, 'in');
    assert.equal(g.left, 0);
});

test('final: is_over or quarter F / F/OT; none of left', () => {
    assert.deepEqual(one(game({ status: 'complete', quarter: 'F', num: 4, clock: '00:00', over: true })), { opp: 'TB', home: true, state: 'post', left: 0 });
    assert.equal(one(game({ status: 'complete', quarter: 'F/OT', num: 6, clock: '00:00', over: true, ot: true })).state, 'post');
    assert.equal(one(game({ status: 'complete', quarter: 'F', num: 4, over: false })).state, 'post');
});

test('overtime: quarter_num runs 4, 5, 6; the period is 5 and a 0:00 clock there is unknown, not over', () => {
    // tied at the end of regulation: quarter OT, quarter_num still 4, is_overtime false
    assert.equal(one(game({ status: 'in_game', quarter: 'OT', num: 4, clock: '10:00', inProgress: true })).left, 600 / 3600);
    assert.equal(one(game({ status: 'in_game', quarter: 'OT', num: 5, clock: '04:30', ot: true, inProgress: true })).left, 270 / 3600);
    const stuck = one(game({ status: 'in_game', quarter: 'OT', num: 6, clock: '00:00', ot: true, inProgress: true }));
    assert.equal(stuck.state, 'in'); assert.equal(stuck.left, 300 / 3600); // half of overtime (R1)
});

test('team codes use the apps\' own (WSH is WAS)', () => {
    const r = parseSleeperScores([game({ away: 'HOU', home: 'WSH' })]);
    assert.equal(r.games.WAS.opp, 'HOU');
    assert.equal(r.map.WSH, undefined);
});

test('games without teams, a time or metadata are skipped; nothing usable is null', () => {
    assert.equal(parseSleeperScores([{ status: 'pre_game' }, game({ home: null }), game({ start: NaN })]), null);
    const mixed = parseSleeperScores([{ status: 'x' }, game()]);
    assert.deepEqual(Object.keys(mixed.map).sort(), ['BAL', 'TB']);
});

test('not a list (an error page, null, an object, an empty week) is null', () => {
    for (const bad of [null, undefined, {}, 'oops', [], { error: 'x' }]) assert.equal(parseSleeperScores(bad), null);
});

test('the request is the regular-season scores URL; a refused or failed request is null', async () => {
    assert.equal(sleeperScoresUrl('2026', 14), 'https://api.sleeper.app/scores/nfl/regular/2026/14');
    assert.equal(await fetchSleeperScores(null, '2026'), null);
    assert.equal(await fetchSleeperScores(14, null), null);
});

test('a game further out than this week has most fields missing (week 15 on the 2026-12-13 feed): pre, a full game left', () => {
    const r = parseSleeperScores([{ status: 'pre_game', start_time: KICK, metadata: { away_team: 'NYJ', home_team: 'ARI' } }]);
    assert.deepEqual(r.games.ARI, { opp: 'NYJ', home: true, state: 'pre', left: 1 });
});
