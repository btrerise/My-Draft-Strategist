// A player's season on his card (improvements U3b, js/shared/ui/seasonStats.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BYE_WEEKS } from '../../js/shared/data/byes.js';
import { seasonAverage, seasonBarsHTML, seasonGamesHTML, seasonLog, seasonTiles, withTeamTargets } from '../../js/shared/ui/seasonStats.js';
import { leaguePoints } from '../../js/mls/scoring.js';

const game = (week, stats, over = {}) => ({ week, opponent: 'TB', away: false, team: 'CIN', date: '', played: true, stats, ...over });
const bye = BYE_WEEKS[2026].CIN;
const score = (s) => s.pts;
const texts = (html, cls) => [...html.matchAll(new RegExp(`class="${cls}"[^>]*>([^<]*)<`, 'g'))].map(m => m[1]);

test('every week has its kind: played, sat out, bye, or nothing for him', () => {
    const weeks = [game(1, { pts: 10 }), game(2, {}, { played: false }), game(bye + 1, { pts: 20 })];
    const log = seasonLog(weeks, { through: bye + 1, season: 2026, score });
    assert.deepEqual([log[0].kind, log[1].kind, log[2].kind, log[bye - 1].kind, log[bye].kind], ['played', 'out', 'out', 'bye', 'played']);
    assert.equal(log.length, bye + 1);
    assert.equal(seasonAverage(log), 15); // only the games he played
    // A season whose byes aren't known: a week without a row could be one.
    assert.equal(seasonLog(weeks, { through: 3, season: 1999, score })[2].kind, 'none');
});

test('a traded player\'s bye is the team\'s he was on then', () => {
    const [other, week] = Object.entries(BYE_WEEKS[2026]).find(([, w]) => w > bye);
    const weeks = [game(bye - 1, { pts: 1 }), game(week + 1, { pts: 1 }, { team: other })];
    const log = seasonLog(weeks, { through: week + 1, season: 2026, score, team: other });
    assert.equal(log[bye - 1].kind, 'bye');
});

test('points are the league\'s own scoring', () => {
    const tePremium = { scoring: { rec: 1, rec_yd: 0.1, bonus_rec_te: 0.5 }, pprVal: 1 };
    const log = seasonLog([game(1, { pts_ppr: 9, rec: 4, rec_yd: 50, bonus_rec_te: 4 })], { through: 1, season: 2026, score: (row) => leaguePoints(row, tePremium) });
    assert.equal(log[0].points, 11);
});

test('a game without a point counts as 0: Sleeper leaves its totals out', () => {
    const half = { scoring: { rec: 0.5, bonus_rec_te: 0.5 }, pprVal: 0.5 };
    const log = seasonLog([game(1, { pts_half_ppr: 10 }), game(2, { off_snp: 30 }), game(3, { pts_half_ppr: 8 }), game(4, { bonus_rec_te: 1 })],
        { through: 4, season: 2026, score: (row) => leaguePoints(row, half) });
    assert.deepEqual(log.map(w => w.points), [10, 0, 8, 0.5]);
    assert.equal(seasonAverage(log), 4.625);
    assert.deepEqual(texts(seasonBarsHTML(log), 'pcard-bar-pts'), ['10', '0', '8', '1']);
});

test('all games: no snap share for a kicker, whose row has only the team\'s snaps', () => {
    const html = seasonGamesHTML(seasonLog([game(1, { fgm: 1, st_snp: 9, tm_off_snp: 58 })], { through: 1, season: 2026, score }), () => ['1/1 FG']);
    assert.doesNotMatch(html, /snaps/);
});

test('bars: the last weeks only, whole points, a bye named, and every value read out', () => {
    const weeks = [1, 2, 3, 4, 5, 7, 8, 9, 10].map(w => game(w, { pts: w + 0.4 }));
    const log = seasonLog(weeks, { through: 10, season: 2026, score });
    const html = seasonBarsHTML(log, { count: 8, average: 5.6 });
    assert.deepEqual(texts(html, 'pcard-bar-wk'), ['3', '4', '5', '6', '7', '8', '9', '10']);
    assert.deepEqual(texts(html, 'pcard-bar-pts'), ['3', '4', '5', '7', '8', '9', '10']);
    assert.match(html, /week 3 3\.4, .*week 6 bye, .*week 10 10\.4\./);
    assert.match(html, /<strong>5\.6<\/strong>/);
});

test('bars: none when he played in none of those weeks; negative and zero points still draw', () => {
    assert.equal(seasonBarsHTML(seasonLog([game(1, { pts: 9 })], { through: 12, season: 2026, score })), '');
    const html = seasonBarsHTML(seasonLog([game(1, { pts: -1 }), game(2, { pts: 0 })], { through: 2, season: 2026, score }), { average: -0.5 });
    assert.deepEqual(texts(html, 'pcard-bar-pts'), ['-1', '0']);
    assert.doesNotMatch(html, /NaN|Infinity/);
});

test('totals by position; none without a game or for a position with no box score', () => {
    const one = (stats, pos) => seasonTiles(seasonLog([game(1, stats), game(2, stats)], { through: 2, season: 2026, score }), pos).map(t => t.value);
    assert.deepEqual(one({ rec_tgt: 9, rec: 6, rec_yd: 500, rush_yd: 10, rec_td: 1, off_snp: 45, tm_off_snp: 60 }, 'WR'), ['18', '12', '1,020', '2', '75%']);
    assert.deepEqual(one({ pass_yd: 300, pass_td: 2, pass_int: 1, rush_yd: 20 }, 'QB'), ['600', '4', '2', '40', '0']);
    assert.deepEqual(one({ fgm: 2, fga: 3, fgm_lng: 51, fgm_50p: 1, xpm: 1, xpa: 1 }, 'K'), ['4/6', '2', '51', '2/2']);
    assert.deepEqual(one({ sack: 3, int: 1, pts_allow: 17 }, 'DEF'), ['6', '2', '0', '0', '17.0']);
    assert.deepEqual(one({ rush_att: 15, rec_tgt: 5, rec: 4, rush_yd: 70, rec_yd: 30, rush_td: 1 }, 'RB'), ['30', '10', '8', '200', '2']);
    assert.equal(one({ rec: 1 }, 'TE')[4], '–'); // no snap counts
    assert.deepEqual(one({ tkl: 5 }, 'LB'), []);
    assert.deepEqual(seasonTiles(seasonLog([], { through: 2, season: 2026, score }), 'WR'), []);
});

test('all games: newest first, with a week he missed named and names escaped', () => {
    const log = seasonLog([game(1, { pts: 10.25, off_snp: 1, tm_off_snp: 2 }), game(2, {}, { played: false, away: true })], { through: 2, season: 2026, score });
    const html = seasonGamesHTML(log, () => ['5 rec', '<b>']);
    assert.ok(html.indexOf('Wk 2') < html.indexOf('Wk 1'));
    assert.match(html, /@ TB.*Did not play.*vs TB.*5 rec.*&lt;b&gt;.*50% of snaps.*10\.3|10\.2/s);
});

test('his share of the targets: the games he played, each against his team that week', () => {
    const weeks = [game(1, { rec_tgt: 10 }), game(2, {}, { played: false }), game(3, { rec_tgt: 5 }, { team: 'BUF' })];
    const team = (n, week) => ({ week, stats: { rec_tgt: n } });
    const log = withTeamTargets(seasonLog(weeks, { through: 3, season: 2026, score: () => 1 }), { CIN: [team(40, 1), team(40, 2), team(40, 3)], BUF: [team(20, 3)] });
    assert.deepEqual(seasonTiles(log, 'WR')[0], { label: 'Targets', value: '15', note: '25% share' });
    const html = seasonGamesHTML(log, () => ['x']);
    assert.match(html, /Wk 3.*25% of targets.*Wk 1.*25% of targets/s);
    // The team's didn't load: no share, no "NaN%".
    const bare = withTeamTargets(seasonLog(weeks, { through: 3, season: 2026, score: () => 1 }), {});
    assert.deepEqual(seasonTiles(bare, 'WR')[0], { label: 'Targets', value: '15' });
    assert.doesNotMatch(seasonGamesHTML(bare, () => ['x']), /% of targets|NaN/);
});

test('all games: missed games in a row are one line, a bye breaks it', () => {
    const out = (w) => game(w, {}, { played: false });
    // Weeks 4 and 7 have no row at all, as on injured reserve.
    const log = seasonLog([game(1, { pts: 1 }), ...[2, 3, 5, 8].map(out), game(9, { pts: 2 }), out(10)], { through: 10, season: 2026, score });
    assert.equal(bye, 6);
    assert.deepEqual([...seasonGamesHTML(log, () => ['x']).matchAll(/<b>Wk ([^<]*)<\/b>/g)].map(m => m[1]), ['10', '9', '7–8', '6', '2–5', '1']);
});
