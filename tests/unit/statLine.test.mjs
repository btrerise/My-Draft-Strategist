// Players' stat lines (improvements S57): js/mls/week/statLine.js, from Sleeper's week stat keys.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatStatLine } from '../../js/mls/week/statLine.js';

test('a QB who runs: passing first, then rushing', () => {
    const s = { pass_cmp: 28, pass_att: 40, pass_yd: 306, pass_td: 2, pass_int: 1, rush_att: 4, rush_yd: 31, int: 0 };
    assert.equal(formatStatLine(s, 'QB'), '28/40, 306 yds, 2 TD, 1 INT · 4 rush, 31 yds');
});
test('a QB with a lost fumble and a rushing TD', () => {
    const s = { pass_cmp: 10, pass_att: 20, pass_yd: 90, rush_att: 2, rush_yd: 5, rush_td: 1, fum_lost: 1 };
    assert.equal(formatStatLine(s, 'QB'), '10/20, 90 yds · 2 rush, 5 yds, 1 TD · 1 fum lost');
});
test('an RB leads with rushing, then receiving', () => {
    const s = { rush_att: 32, rush_yd: 244, rush_td: 3, rec: 3, rec_tgt: 3, rec_yd: 42 };
    assert.equal(formatStatLine(s, 'RB'), '32 rush, 244 yds, 3 TD · 3 rec, 42 yds (3 tgt)');
});
test('a WR leads with receiving and shows targets', () => {
    assert.equal(formatStatLine({ rec: 7, rec_tgt: 15, rec_yd: 136 }, 'WR'), '7 rec, 136 yds (15 tgt)');
});
test('a WR with a carry gets the rushing part after', () => {
    const s = { rec: 5, rec_tgt: 7, rec_yd: 51, rec_td: 1, rush_att: 1, rush_yd: 8 };
    assert.equal(formatStatLine(s, 'WR'), '5 rec, 51 yds, 1 TD (7 tgt) · 1 rush, 8 yds');
    assert.equal(formatStatLine(s, 'TE'), '5 rec, 51 yds, 1 TD (7 tgt) · 1 rush, 8 yds');
});
test('a target with no catch is still a line', () => {
    assert.equal(formatStatLine({ rec_tgt: 3, rec: 0, rec_yd: 0 }, 'WR'), '0 rec, 0 yds (3 tgt)');
});
test('a kicker: field goals with the long, then extra points', () => {
    assert.equal(formatStatLine({ fgm: 4, fga: 5, fgm_lng: 44, xpm: 1, xpa: 1 }, 'K'), '4/5 FG, long 44 · 1/1 XP');
    assert.equal(formatStatLine({ fgm: 0, fga: 1, xpm: 2, xpa: 2 }, 'K'), '0/1 FG · 2/2 XP');
    assert.equal(formatStatLine({ xpm: 3, xpa: 3 }, 'K'), '3/3 XP');
});
test('a defense: takeaways, then points allowed', () => {
    const s = { int: 2, sack: 3, fum_rec: 1, pts_allow: 30, yds_allow: 370 };
    assert.equal(formatStatLine(s, 'DEF'), '2 INT, 3 sacks, 1 fum rec · 30 pts allowed');
    assert.equal(formatStatLine({ sack: 1, def_td: 1, def_st_td: 1, safe: 1, pts_allow: 3 }, 'DEF'), '1 sack, 2 TD, 1 safety · 3 pts allowed');
    assert.equal(formatStatLine({ pts_allow: 0 }, 'DEF'), '0 pts allowed');
});
test('no stats: no line', () => {
    assert.equal(formatStatLine(undefined, 'WR'), '');
    assert.equal(formatStatLine({}, 'QB'), '');
    assert.equal(formatStatLine({ gp: 1, off_snp: 12, pass_att: 0, rec: 0 }, 'RB'), '');
    assert.equal(formatStatLine({ fga: 0, xpa: 0 }, 'K'), '');
    assert.equal(formatStatLine({}, 'DEF'), '');
    assert.equal(formatStatLine({ rec: 3 }, 'LB'), '');
    assert.equal(formatStatLine({ rec: 'x', rec_yd: NaN }, 'WR'), '');
});

import { earlierGames } from '../../js/mls/week/statLine.js';
const WEEKS = {
    1: { 7: { rec: 4, rec_tgt: 6, rec_yd: 40, pts_half_ppr: 6 } },
    2: { 7: { rec: 5, rec_yd: 60, pts_half_ppr: 8.5 } },
    3: { 7: { gp: 1, off_snp: 4 } },                       // played, no box score: skipped
    4: { 7: { rec: 2, rec_yd: 20, pts_half_ppr: 3 } },
    5: { 7: { rec: 9, rec_tgt: 12, rec_yd: 130, rec_td: 1, pts_half_ppr: 24 } },
    6: { 7: { rec: 6, rec_yd: 77 } },
};
const base = { season: '2026', score: (row) => row.pts_half_ppr ?? null, load: async (_s, w) => WEEKS[w] || null };
test('earlier games: the last three he played, newest first, skipping a bye and an empty week', async () => {
    const games = await earlierGames({ id: '7', pos: 'WR' }, { ...base, week: 7, byeWeek: 5 });
    assert.deepEqual(games.map(g => g.week), [6, 4, 2]);
    assert.equal(games[0].line, '6 rec, 77 yds');
    assert.equal(games[0].points, null);
    assert.equal(games[1].points, 3);
});
test('earlier games: nothing before week 1, and a week that fails ends the list', async () => {
    assert.deepEqual(await earlierGames({ id: '7', pos: 'WR' }, { ...base, week: 1 }), []);
    const games = await earlierGames({ id: '7', pos: 'WR' }, { ...base, week: 7, load: async (_s, w) => (w <= 5 ? null : WEEKS[w]) });
    assert.deepEqual(games.map(g => g.week), [6]);
});
test('earlier games: stops loading once the sheet is closed', async () => {
    let loads = 0;
    const games = await earlierGames({ id: '7', pos: 'WR' }, { ...base, week: 7, load: async (_s, w) => { loads++; return WEEKS[w]; }, isOpen: () => false });
    assert.equal(loads, 1);
    assert.deepEqual(games, []);
});
test('earlier games: the league\'s own points win over Sleeper\'s total, which fills in when there are none', async () => {
    const games = await earlierGames({ id: '7', pos: 'WR' }, { ...base, week: 5, pointsFor: async (w) => (w === 4 ? 19.5 : null) });
    assert.deepEqual(games.map(g => [g.week, g.points]), [[4, 19.5], [2, 8.5], [1, 6]]);
});
