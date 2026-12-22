// The Season's and the Playoffs' MVPs and LVPs (improvements S47, js/mls/week/seasonRecap.js): S22's week rules added up
// over weeks; ownership by week; byes; Best Ball; the winners' bracket's weeks (a team out in round 1, a first-round bye,
// two-week rounds); the extras.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { boomBustMin, buildSeasonRecap, playoffWeeks, regularWeeks, roundWeeks } from '../../js/mls/week/seasonRecap.js';

const PLAYERS = {
    chase: { name: "Ja'Marr Chase", pos: 'WR', team: 'CIN' },
    lamb: { name: 'CeeDee Lamb', pos: 'WR', team: 'DAL' },
    henry: { name: 'Derrick Henry', pos: 'RB', team: 'BAL' },
    cook: { name: 'James Cook', pos: 'RB', team: 'BUF' },
    allen: { name: 'Josh Allen', pos: 'QB', team: 'BUF' },
};
const ALL_POST = { CIN: { state: 'post' }, DAL: { state: 'post' }, BAL: { state: 'post' }, BUF: { state: 'post' } };
// One week of one league: points by player; `start` the starters.
const wk = (week, pts, start, margin = null) => ({ week, margin, entry: { players: Object.keys(pts), starters: start, players_points: pts } });
const league = (id, weeks, extra = {}) => ({ id, name: `League ${id}`, bestBall: false, weeks, ...extra });
const input = (extra = {}) => () => ({ games: ALL_POST, byeTeams: [], verdict: null, ...extra });
const build = (leagues, weekInput = input()) => buildSeasonRecap({ leagues, players: PLAYERS, weekInput });
const row = (list, id) => list.find(r => r.id === id);

test('booms add up over weeks, in the leagues where you started him', () => {
    const r = build([
        league('A', [wk(1, { chase: 25 }, ['chase']), wk(2, { chase: 8 }, ['chase']), wk(3, { chase: 22 }, ['chase'])]),
        league('B', [wk(1, { chase: 24 }, ['chase']), wk(2, { chase: 21 }, [])]),
    ]);
    const c = row(r.mvps, 'chase');
    assert.equal(c.booms, 3, 'A wk1, A wk3, B wk1; B wk2 he boomed on the bench');
    assert.equal(c.boomWeeks, 2);
    assert.equal(c.own, 5);
    assert.equal(c.started, 4);
    assert.equal(c.weeksRostered, 3);
    assert.equal(r.leagueCount, 2);
    assert.equal(r.weekCount, 3);
});

test('per league: the weeks he boomed and busted there, and how many leagues', () => {
    const r = build([
        league('A', [wk(1, { chase: 25 }, ['chase']), wk(2, { chase: 3 }, ['chase']), wk(3, { chase: 22 }, ['chase']), wk(4, { chase: 2 }, ['chase']), wk(5, { chase: 1 }, ['chase'])]),
        league('B', [wk(1, { chase: 24 }, ['chase']), wk(2, { chase: 30 }, [])]),
    ]);
    const c = row(r.lvps, 'chase') || row(r.mvps, 'chase');
    const A = c.leagues.find(l => l.id === 'A'), B = c.leagues.find(l => l.id === 'B');
    assert.deepEqual(A.boomWeeks, [1, 3]);
    assert.deepEqual(A.bustWeeks, [2, 4, 5]);
    assert.deepEqual(B.boomWeeks, [1], 'the week 2 boom was on his bench');
    assert.equal(c.boomWeeks, 2);
    assert.equal(c.boomLeagues, 2);
    assert.equal(c.bustWeeks, 3);
    assert.equal(c.bustLeagues, 1);
    assert.equal(c.startedWeekCount, 5);
    assert.equal(c.startedLeagues, 2);
    assert.equal(c.leagues[0].id, 'A', 'the league he did most in first');
});

test('ownership is by week: a player rostered half the season counts only those weeks', () => {
    const weeks = [];
    for (let w = 1; w <= 6; w++) weeks.push(wk(w, w <= 3 ? { lamb: 21, cook: 5 } : { cook: 5 }, w <= 3 ? ['lamb'] : []));
    const r = build([league('A', weeks)]);
    const l = row(r.mvps, 'lamb');
    assert.equal(l.own, 3);
    assert.equal(l.weeksRostered, 3);
    assert.equal(l.booms, 3);
    assert.equal(r.weekCount, 6);
});

test('a bye week is not a week he was rostered', () => {
    const r = build([league('A', [wk(1, { chase: 22 }, ['chase']), wk(2, { chase: 0 }, ['chase'])])],
        (week) => ({ games: ALL_POST, byeTeams: week === 2 ? ['CIN'] : [] }));
    const c = row(r.mvps, 'chase');
    assert.equal(c.own, 1);
    assert.equal(c.busts, 0);
    assert.equal(row(r.lvps, 'chase'), undefined);
});

test('LVPs: busts where you started him and his game was final, and only when busts outnumber booms', () => {
    const r = build([league('A', [
        wk(1, { henry: 2, cook: 25 }, ['henry', 'cook']), wk(2, { henry: 3, cook: 3 }, ['henry', 'cook']),
        wk(3, { henry: 4, cook: 2 }, ['henry', 'cook']), wk(4, { henry: 2, cook: 1 }, ['henry']),
    ])]);
    assert.equal(row(r.lvps, 'henry').busts, 4);
    assert.equal(row(r.lvps, 'cook').busts, 2, 'one boom, two started busts: net 1, still more busts than booms');
    assert.equal(row(r.mvps, 'cook'), undefined, 'one boom, but his starts added less than they cost');
    assert.ok(row(r.lvps, 'cook').added < 0);
    // He busted on 2 of 3 starts but boomed twice as often: not an LVP.
    const both = build([league('A', [wk(1, { cook: 25 }, ['cook']), wk(2, { cook: 24 }, ['cook']), wk(3, { cook: 2 }, ['cook'])])]);
    assert.equal(row(both.lvps, 'cook'), undefined);
    // A game still open is no bust.
    const open = build([league('A', [wk(1, { henry: 1 }, ['henry'])])], () => ({ games: { BAL: { state: 'in' } } }));
    assert.equal(open.lvps.length, 0);
});

test('Best Ball: started is the lineup it would pick, not the one Sleeper left', () => {
    const entry = { players: ['lamb', 'chase'], starters: ['lamb'], players_points: { lamb: 2, chase: 25 } };
    const r = build([{ id: 'BB', name: 'Best Ball', bestBall: true, slots: ['WR'], weeks: [{ week: 1, margin: null, entry }] }]);
    assert.equal(row(r.mvps, 'chase').booms, 1, 'Chase is the WR best ball picks');
    assert.equal(row(r.lvps, 'lamb'), undefined, 'Lamb sat behind him');
});

test('verdict points: one answer for every league, per week', () => {
    const r = build([
        league('A', [wk(1, { chase: 17 }, ['chase'])]), league('B', [wk(1, { chase: 19 }, ['chase'])]),
    ], () => ({ games: ALL_POST, verdict: { points: { chase: 21 } } }));
    assert.equal(row(r.mvps, 'chase').booms, 2);
    assert.equal(r.scale, 'half');
});

test('most started, and the benching that cost you the game', () => {
    const lost = wk(1, { chase: 3, lamb: 24 }, ['chase'], -6);
    const won = wk(2, { chase: 3, lamb: 24 }, ['chase'], 12);
    const r = build([league('A', [lost, won])]);
    assert.equal(r.mostStarted[0].id, 'chase');
    assert.equal(r.mostStarted[0].started, 2);
    assert.equal(r.costly.length, 1, 'only the loss, which the 21-point gap more than covers');
    assert.equal(r.costly[0].week, 1);
    assert.equal(r.costly[0].bench.id, 'lamb');
    assert.equal(r.costly[0].gap, 21);
    assert.equal(r.costly[0].margin, -6);
    // A loss by more than the gap isn't the benching's doing.
    const big = build([league('A', [wk(1, { chase: 3, lamb: 24 }, ['chase'], -40)])]);
    assert.equal(big.costly.length, 0);
});

test('decisive starts: in a win, the starter whose edge beats the margin; one per win', () => {
    // WR midpoint 13.75: Chase 30 is +16.25, Lamb 20 is +6.25. Won by 10: Chase decides it. Won by 20: nobody. Lost: none.
    const r = build([league('A', [wk(1, { chase: 30, lamb: 20 }, ['chase', 'lamb'], 10), wk(2, { chase: 30, lamb: 20 }, ['chase', 'lamb'], 20), wk(3, { chase: 30 }, ['chase'], -5)])]);
    assert.equal(r.decisive.length, 1);
    assert.equal(r.decisive[0].week, 1);
    assert.equal(r.decisive[0].player.id, 'chase');
    assert.equal(r.decisive[0].margin, 10);
    // A benched player isn't credited.
    const b = build([league('A', [wk(1, { chase: 30, lamb: 9 }, ['lamb'], 3)])]);
    assert.equal(b.decisive.length, 0);
});

test('nothing counted: an empty recap', () => {
    const r = build([league('A', [])]);
    assert.deepEqual([r.mvps, r.lvps, r.mostStarted, r.costly], [[], [], [], []]);
    assert.equal(r.leagueCount, 0);
    assert.equal(r.scale, null);
});

test('regular season weeks, and the weeks of a round', () => {
    assert.deepEqual(regularWeeks({ playoff_week_start: 15 }), Array.from({ length: 14 }, (_, i) => i + 1));
    assert.deepEqual(regularWeeks({ playoff_week_start: 15 }, 6), [1, 2, 3, 4, 5, 6]);
    assert.equal(regularWeeks({}).length, 17, 'no playoff_week_start: no playoffs');
    assert.deepEqual(roundWeeks({ playoff_week_start: 15 }, 2, 3), [16]);
    assert.deepEqual(roundWeeks({ playoff_week_start: 15, playoff_round_type: 1 }, 3, 3), [17, 18], 'a two-week final');
    assert.deepEqual(roundWeeks({ playoff_week_start: 15, playoff_round_type: 2 }, 2, 3), [17, 18]);
    assert.deepEqual(roundWeeks({}, 1, 3), []);
});

const BRACKET = [
    { r: 1, m: 1, t1: 3, t2: 6, w: 3, l: 6 }, { r: 1, m: 2, t1: 4, t2: 5, w: 5, l: 4 },
    { r: 2, m: 3, t1: 1, t2: 3, w: 1, l: 3 }, { r: 2, m: 4, t1: 2, t2: 5, w: 2, l: 5 },
    { r: 3, m: 5, t1: 1, t2: 2, w: 2, l: 1, p: 1 }, { r: 3, m: 6, t1: 3, t2: 5, w: 3, l: 5, p: 3 },
];
const S = { playoff_week_start: 15 };

test('playoff weeks: out in round 1 is one week; a first-round bye is no game', () => {
    const out = playoffWeeks({ settings: S, bracket: BRACKET, rosterId: 6 });
    assert.deepEqual(out.weeks, [{ week: 15, round: 1, result: 'L' }]);
    assert.equal(out.done, true);
    const bye = playoffWeeks({ settings: S, bracket: BRACKET, rosterId: 1 });
    assert.deepEqual(bye.weeks.map(w => w.week), [16, 17], 'no week 15: the bye');
    assert.equal(bye.done, true, 'lost the final');
    const champ = playoffWeeks({ settings: S, bracket: BRACKET, rosterId: 2 });
    assert.deepEqual(champ.weeks.map(w => w.result), ['W', 'W']);
    assert.equal(champ.done, true);
    const never = playoffWeeks({ settings: S, bracket: BRACKET, rosterId: 9 });
    assert.deepEqual(never.weeks, []);
    assert.equal(never.done, true);
});

test('playoff weeks: a 3rd- or 5th-place game is not a playoff week (S64)', () => {
    // Team 3 won round 1, lost the semifinal (week 16) and then played the 3rd-place game in week 17.
    const third = playoffWeeks({ settings: S, bracket: BRACKET, rosterId: 3 });
    assert.deepEqual(third.weeks, [{ week: 15, round: 1, result: 'W' }, { week: 16, round: 2, result: 'L' }]);
    assert.equal(third.done, true, 'done at the semifinal loss');
    // While the place game is still to play, the season is over all the same.
    const open = playoffWeeks({ settings: S, bracket: BRACKET.map(m => (m.p === 3 ? { ...m, w: null, l: null } : m)), rosterId: 5, through: 17 });
    assert.deepEqual(open.weeks.map(w => w.week), [15, 16]);
    assert.equal(open.done, true);
    // A 5th-place game in round 2 (a team that lost in round 1).
    const fifth = playoffWeeks({ settings: S, bracket: [...BRACKET, { r: 2, m: 7, t1: 4, t2: 6, w: 4, l: 6, p: 5 }], rosterId: 4 });
    assert.deepEqual(fifth.weeks.map(w => w.week), [15]);
});

test('playoff weeks: only weeks played so far, and provisional while your last match is open', () => {
    const live = BRACKET.map(m => (m.r >= 2 ? { ...m, w: null, l: null } : m));
    const r = playoffWeeks({ settings: S, bracket: live, rosterId: 3, through: 16 });
    assert.deepEqual(r.weeks.map(w => w.week), [15, 16]);
    assert.equal(r.done, false);
    const early = playoffWeeks({ settings: S, bracket: live, rosterId: 3, through: 15 });
    assert.deepEqual(early.weeks.map(w => w.week), [15]);
    assert.equal(playoffWeeks({ settings: S, bracket: null, rosterId: 3 }).weeks.length, 0);
});

// A starter in league A with these weekly points (week 1 on), games all final.
const season = (weeks, pts) => build([league('A', pts.map((p, i) => wk(i + 1, { chase: p }, ['chase'])).slice(0, weeks))]);

test('boom or bust: a quarter of the weeks each, within 2:1, and out of the MVP and LVP lists', () => {
    assert.equal(boomBustMin(14), 4);
    assert.equal(boomBustMin(12), 3);
    assert.equal(boomBustMin(8), 2);
    assert.equal(boomBustMin(3), null, 'the Playoffs: off');
    // 4 booms, 4 busts, 4 middling in 12 weeks.
    const r = season(12, [25, 3, 12, 25, 3, 12, 25, 3, 12, 25, 3, 12]);
    assert.equal(r.boomOrBust.length, 1);
    assert.equal(r.boomOrBust[0].id, 'chase');
    assert.equal(r.mvps.length, 0);
    assert.equal(r.lvps.length, 0);
    assert.equal(r.boomBustMin, 3);
});

test('boom or bust: lopsided, too few, or too few weeks stay on their own list', () => {
    // 6 boom weeks to 3 bust weeks is 2:1, in; 7 to 3 is not (an MVP).
    assert.equal(season(12, [25, 25, 25, 25, 25, 25, 3, 3, 3, 12, 12, 12]).boomOrBust.length, 1);
    const lopsided = season(12, [25, 25, 25, 25, 25, 25, 25, 3, 3, 3, 12, 12]);
    assert.equal(lopsided.boomOrBust.length, 0);
    assert.equal(lopsided.mvps.length, 1);
    // 2 booms and 2 busts of 12 weeks: under a quarter each, so in no list.
    const few = season(12, [25, 25, 3, 3, 12, 12, 12, 12, 12, 12, 12, 12]);
    assert.equal(few.boomOrBust.length, 0);
    assert.equal(few.mvps.length, 0);
    // Three weeks, 2 booms and 1 bust: no category in a short view.
    const short = season(3, [25, 25, 3]);
    assert.equal(short.boomOrBust.length, 0);
    assert.equal(short.boomBustMin, null);
});

test('a full season needs a quarter of the weeks in boom weeks to be an MVP, in bust weeks to be an LVP; a short view needs one', () => {
    const rest = [12, 12, 12, 12, 12, 12, 12, 12, 12, 12];
    // 12 weeks: 3 needed. Two boom weeks and two bust weeks: neither list (and not Boom or bust either).
    const two = season(12, [25, 25, 3, 3, ...rest]);
    assert.deepEqual([two.mvps.length, two.lvps.length, two.boomOrBust.length], [0, 0, 0]);
    assert.equal(season(12, [25, 25, 25, ...rest.slice(1), 12]).mvps.length, 1);
    assert.equal(season(12, [3, 3, 3, ...rest.slice(1), 12]).lvps.length, 1);
    // 14 weeks: 4 needed.
    assert.equal(season(14, [25, 25, 25, ...Array(11).fill(12)]).mvps.length, 0);
    assert.equal(season(14, [25, 25, 25, 25, ...Array(10).fill(12)]).mvps.length, 1);
    // Three playoff weeks: one boom is enough.
    assert.equal(season(3, [25, 12, 12]).mvps.length, 1);
});

test('average points per start, and the biggest boom', () => {
    const r = build([
        league('A', [wk(1, { chase: 30, lamb: 5 }, ['chase']), wk(2, { chase: 20 }, ['chase']), wk(3, { chase: 10 }, [])]),
        league('B', [wk(1, { chase: 24, lamb: 26 }, ['lamb'])]),
    ]);
    const c = row(r.mvps, 'chase');
    assert.equal(c.started, 2);
    assert.equal(c.avgPts, 25, '(30 + 20) over two starts');
    assert.equal(c.best.points, 30);
    assert.equal(c.best.week, 1);
    assert.deepEqual(r.biggestBoom, { id: 'chase', name: "Ja'Marr Chase", pos: 'WR', points: 30, week: 1 });
    // Nobody boomed: none.
    assert.equal(build([league('A', [wk(1, { chase: 5 }, ['chase'])])]).biggestBoom, null);
});

test('boom or bust: the most extreme first', () => {
    const wkRow = (week, a, b) => wk(week, { chase: a, lamb: b }, ['chase', 'lamb']);
    // Chase: 4 boom / 4 bust weeks in one league; Lamb the same weeks but in two leagues, so twice the booms and busts.
    const A = [], B = [];
    for (let w = 1; w <= 12; w++) { const v = w <= 4 ? 25 : w <= 8 ? 3 : 12; A.push(wkRow(w, v, v)); B.push(wk(w, { lamb: v }, ['lamb'])); }
    const r = build([league('A', A), league('B', B)]);
    assert.deepEqual(r.boomOrBust.map(p => p.id), ['lamb', 'chase']);
});

test('MVPs and LVPs rank by points added: the players who moved your results most, in your leagues', () => {
    // Chase: 4 boom weeks (25) in 3 leagues, 12 otherwise; Lamb: 5 boom weeks (25) in 1 league. Typical WR start: 13.75.
    const A = [], B = [], C = [];
    for (let w = 1; w <= 8; w++) {
        A.push(wk(w, { chase: w <= 4 ? 25 : 12, lamb: w <= 5 ? 25 : 12 }, ['chase', 'lamb']));
        B.push(wk(w, { chase: w <= 4 ? 25 : 12 }, ['chase']));
        C.push(wk(w, { chase: w <= 4 ? 25 : 12 }, ['chase']));
    }
    const r = build([league('A', A), league('B', B), league('C', C)]);
    const chase = row(r.mvps, 'chase'), lamb = row(r.mvps, 'lamb');
    assert.equal(chase.added, 3 * (4 * 11.25 + 4 * -1.75), 'three leagues: 114 x 3 over eight weeks');
    assert.equal(lamb.added, 5 * 11.25 + 3 * -1.75);
    assert.deepEqual(r.mvps.map(p => p.id), ['chase', 'lamb'], 'in more of your leagues, so he moved more');
    // The other way round: three leagues of Henry at 2 points for 3 weeks (-35.25 x 3) against Cook's 4 in one (-47).
    const D = [], E = [], F = [];
    for (let w = 1; w <= 8; w++) {
        D.push(wk(w, { henry: w <= 3 ? 2 : 14, cook: w <= 4 ? 2 : 14 }, ['henry', 'cook']));
        E.push(wk(w, { henry: w <= 3 ? 2 : 14 }, ['henry']));
        F.push(wk(w, { henry: w <= 3 ? 2 : 14 }, ['henry']));
    }
    const l = build([league('D', D), league('E', E), league('F', F)]);
    assert.deepEqual(l.lvps.map(p => p.id), ['henry', 'cook']);
    assert.ok(l.lvps[0].added < l.lvps[1].added);
});

test('Rock: positive points added, almost never a bust, too few boom weeks to be an MVP', () => {
    // 12 weeks of 16 points (WR: above the typical 13.75, above Bust, under Boom): a Rock, in two leagues.
    const steady = (id, pts) => [league('A', Array.from({ length: 12 }, (_, i) => wk(i + 1, { [id]: pts }, [id]))), league('B', Array.from({ length: 12 }, (_, i) => wk(i + 1, { [id]: pts }, [id])))];
    const r = build(steady('chase', 16));
    assert.equal(r.rocks.length, 1);
    assert.equal(r.rocks[0].id, 'chase');
    assert.equal(r.rocks[0].added, 2 * 12 * 2.25);
    assert.equal(r.mvps.length + r.lvps.length + r.boomOrBust.length, 0);
    // One bust week in 12 is allowed (15%); three are not.
    // 18 is a good week without being a boom (the WR line is 20).
    const mk = (n) => build([league('A', Array.from({ length: 12 }, (_, i) => wk(i + 1, { chase: i < n ? 3 : 18 }, ['chase'])))]);
    assert.equal(mk(1).rocks.length, 1);
    assert.equal(mk(3).rocks.length, 0);
    // A boomer is an MVP, not a Rock: 4 boom weeks of 12 (25) and the rest 14.
    const boomer = build([league('A', Array.from({ length: 12 }, (_, i) => wk(i + 1, { chase: i < 4 ? 25 : 14 }, ['chase'])))]);
    assert.equal(boomer.rocks.length, 0);
    assert.equal(boomer.mvps.length, 1);
    // Started in half the weeks (6 of 12), not 5.
    const startedIn = (n) => build([league('A', Array.from({ length: 12 }, (_, i) => wk(i + 1, { chase: 16 }, i < n ? ['chase'] : [])))]).rocks.length;
    assert.equal(startedIn(6), 1);
    assert.equal(startedIn(5), 0);
    // Started in too few weeks: none.
    assert.equal(build([league('A', Array.from({ length: 12 }, (_, i) => wk(i + 1, { chase: 16 }, i < 2 ? ['chase'] : [])))]).rocks.length, 0);
    // A short view (the Playoffs): two started weeks, no bust.
    assert.equal(season(3, [16, 16, 3]).rocks.length, 0, 'a bust week in three is too many');
    assert.equal(season(3, [16, 16, 16]).rocks.length, 1);
});

// The owner's 2025 seven-team league, as Sleeper sent it: game 6 is round 2's losers' game, with no place on it.
const SEVEN = [{ m: 1, r: 1, l: 7, w: 2, t1: 2, t2: 7 }, { m: 2, r: 1, l: 11, w: 3, t1: 3, t2: 11 }, { m: 3, r: 1, l: 12, w: 6, t1: 12, t2: 6 },
    { m: 4, r: 2, l: 6, w: 14, t1: 14, t2: 6 }, { m: 5, r: 2, l: 2, w: 3, t1: 3, t2: 2 }, { m: 6, r: 2, l: 7, w: 11, t1: 7, t2: 11 },
    { p: 1, m: 7, r: 3, l: 14, w: 3, t1: 14, t2: 3, t2_from: { w: 5 }, t1_from: { w: 4 } }, { p: 3, m: 8, r: 3, l: 6, w: 2, t1: 6, t2: 2, t2_from: { l: 5 }, t1_from: { l: 4 } },
    { p: 5, m: 9, r: 3, l: 12, w: 11, t1: 12, t2: 11, t2_from: { w: 6 } }];
test('playoffWeeks: seven playoff teams, the losers\' game after a round 1 loss does not count (F52)', () => {
    const settings = { playoff_week_start: 15, playoff_round_type: 0 };
    const lost = playoffWeeks({ settings, bracket: SEVEN, rosterId: 11 });
    assert.deepEqual([lost.weeks.map(w => w.week), lost.done], [[15], true]);
    assert.deepEqual(playoffWeeks({ settings, bracket: SEVEN, rosterId: 3 }).weeks.map(w => w.week), [15, 16, 17]);
});
