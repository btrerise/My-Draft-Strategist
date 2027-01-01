// improvements S62: where you are in a league's playoff week (js/mls/week/playoffStatus.js). The brackets are the owner's
// 2025 league's (10 teams, 6 in the playoffs, playoffs from week 15, a week a round), as Sleeper sent them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decidesTitle, playoffStatus, playoffLabel, isTitleGame, isConsolationGame } from '../../js/mls/week/playoffStatus.js';

const WINNERS = [
    { m: 1, r: 1, l: 9, w: 5, t1: 9, t2: 5 }, { m: 2, r: 1, l: 3, w: 7, t1: 7, t2: 3 },
    { m: 3, r: 2, l: 1, w: 5, t1: 1, t2: 5, t2_from: { w: 1 } }, { m: 4, r: 2, l: 7, w: 2, t1: 2, t2: 7, t2_from: { w: 2 } },
    { p: 5, m: 5, r: 2, l: 3, w: 9, t1: 9, t2: 3, t2_from: { l: 2 }, t1_from: { l: 1 } },
    { p: 1, m: 6, r: 3, l: 2, w: 5, t1: 5, t2: 2, t2_from: { w: 4 }, t1_from: { w: 3 } },
    { p: 3, m: 7, r: 3, l: 7, w: 1, t1: 1, t2: 7, t2_from: { l: 4 }, t1_from: { l: 3 } },
];
const LOSERS = [
    { m: 1, r: 1, l: 8, w: 10, t1: 10, t2: 8 }, { m: 2, r: 1, l: 4, w: 6, t1: 4, t2: 6 },
    { m: 3, p: 1, r: 2, l: 6, w: 10, t1: 10, t2: 6, t2_from: { w: 2 }, t1_from: { w: 1 } },
    { m: 4, p: 3, r: 2, l: 8, w: 4, t1: 8, t2: 4, t2_from: { l: 2 }, t1_from: { l: 1 } },
];
const at = (rosterId, week, extra = {}) => playoffStatus({ start: 15, roundType: 0, winners: WINNERS, losers: LOSERS, rosterId, week, ...extra });
const kind = (rid, week, extra) => (at(rid, week, extra) || {}).kind ?? null;

test('before the playoffs, without playoff settings or brackets: null', () => {
    assert.equal(at(5, 14), null);
    assert.equal(playoffStatus({ start: 0, winners: WINNERS, losers: LOSERS, rosterId: 5, week: 15 }), null);
    assert.equal(playoffStatus({ start: 15, winners: [], losers: LOSERS, rosterId: 5, week: 15 }), null);
    assert.equal(at(5, 18), null); // past the bracket's last week
});

test('week 15 (round 1): title games, the top seeds\' byes, consolation games', () => {
    assert.deepEqual(at(5, 15), { round: 1, rounds: 3, kind: 'title', roundName: 'Quarterfinal' });
    assert.equal(kind(1, 15), 'bye');
    assert.equal(kind(2, 15), 'bye');
    assert.equal(kind(4, 15), 'consolation');
    assert.equal(kind(10, 15), 'consolation');
});

test('week 16: semifinals, the 5th-place game, the consolation round 2', () => {
    assert.equal(at(1, 16).roundName, 'Semifinal');
    assert.deepEqual(at(9, 16), { round: 2, rounds: 3, kind: 'place', place: 5 });
    assert.equal(kind(6, 16), 'consolation');
});

test('week 17: the final and the 3rd-place game; everyone else is done', () => {
    assert.equal(at(5, 17).roundName, 'Final');
    assert.equal(kind(7, 17), 'place');
    assert.equal(kind(9, 17), 'out');
    assert.equal(kind(10, 17), 'out');
});

test('a two-week final (playoff_round_type 1) covers weeks 17 and 18', () => {
    assert.equal(at(2, 18, { roundType: 1 }).roundName, 'Final');
    assert.equal(kind(3, 18, { roundType: 1 }), 'out');
});

test('no losers\' bracket: out of the winners\' bracket is season over', () => {
    assert.equal(playoffStatus({ start: 15, winners: WINNERS, losers: [], rosterId: 4, week: 15 }).kind, 'out');
});

test('the week after a round Sleeper has no winners for yet: unknown, not Season over (F52)', () => {
    const undecided = (list, from) => list.map(g => (g.r < from ? g : { ...g, w: null, l: null, ...(g.r > from ? { t1: g.t1_from ? null : g.t1, t2: g.t2_from ? null : g.t2 } : {}) }));
    const after15 = { winners: undecided(WINNERS, 1), losers: undecided(LOSERS, 1) };
    for (const rid of [5, 9, 3, 7]) assert.equal(at(rid, 16, after15), null); // played round 1: next round not known
    for (const rid of [4, 10]) assert.equal(at(rid, 16, after15), null);      // the consolation bracket's round 1
    assert.equal(at(1, 16, after15).roundName, 'Semifinal');                    // off a bye: already in round 2
    assert.equal(at(5, 15, after15).roundName, 'Quarterfinal');                 // the round itself reads as before
    const after16 = { winners: undecided(WINNERS, 2), losers: undecided(LOSERS, 2) };
    assert.equal(at(5, 17, after16), null);
    assert.equal(kind(9, 17, after16), 'out');  // a 5th-place game ends the season whoever won it
    assert.equal(kind(10, 17, after16), 'out'); // the consolation bracket's last round
});

test('the same week, with your final scores: your next round, a place game, or over (F54)', () => {
    const undecided = (list, from) => list.map(g => (g.r < from ? g : { ...g, w: null, l: null, ...(g.r > from ? { t1: g.t1_from ? null : g.t1, t2: g.t2_from ? null : g.t2 } : {}) }));
    const after15 = { winners: undecided(WINNERS, 1), losers: undecided(LOSERS, 1) };
    const score = (opponent, mine, theirs) => ({ opponent, mine, theirs });
    assert.deepEqual(at(5, 16, { ...after15, results: { 15: score(9, 120, 100) } }), { round: 2, rounds: 3, kind: 'title', roundName: 'Semifinal' });
    assert.deepEqual(at(9, 16, { ...after15, results: { 15: score(5, 100, 120) } }), { round: 2, rounds: 3, kind: 'place', place: 5 });
    const noFifth = { ...after15, winners: after15.winners.filter(g => g.p !== 5) };
    assert.equal(kind(9, 16, { ...noFifth, results: { 15: score(5, 100, 120) } }), 'out');
    // The scores can't say: a tie, someone else than the bracket's opponent, or none loaded.
    for (const results of [{ 15: score(9, 100, 100) }, { 15: score(3, 120, 100) }, {}, null]) assert.equal(at(5, 16, { ...after15, results }), null);
    assert.equal(at(5, 17, { ...after15, results: { 15: score(9, 120, 100) } }), null); // two rounds on: not known
    const after16 = { winners: undecided(WINNERS, 2), losers: undecided(LOSERS, 2) };
    assert.equal(at(5, 17, { ...after16, results: { 16: score(1, 120, 100) } }).roundName, 'Final');
    assert.equal(at(7, 17, { ...after16, results: { 16: score(2, 90, 100) } }).place, 3);
    // Two weeks a round: both weeks' scores, added up.
    const two = { ...after15, roundType: 2 };
    assert.equal(at(5, 17, { ...two, results: { 16: score(9, 120, 100) } }), null);
    assert.equal(at(5, 17, { ...two, results: { 15: score(9, 90, 100), 16: score(9, 120, 100) } }).roundName, 'Semifinal');
});

test('seven playoff teams, before Sleeper names round 1\'s winners: a loser still has a game, not Season over (F54)', () => {
    const winners = [{ m: 1, r: 1, t1: 7, t2: 4 }, { m: 2, r: 1, t1: 3, t2: 6 }, { m: 3, r: 1, t1: 10, t2: 9 }, { m: 4, r: 2, t1: 11, t2: null },
        { m: 5, r: 2, t1: null, t2: null }, { m: 6, r: 2, t1: null, t2: null }, { m: 7, p: 1, r: 3, t1_from: { w: 4 }, t2_from: { w: 5 } },
        { m: 8, p: 3, r: 3, t1_from: { l: 4 }, t2_from: { l: 5 } }, { m: 9, p: 5, r: 3, t1_from: { l: 1 }, t2_from: { w: 6 } }].map(g => ({ w: null, l: null, ...g }));
    const s = playoffStatus({ start: 15, winners, losers: [], rosterId: 3, week: 16, results: { 15: { mine: 101.6, theirs: 140.6, opponent: 6 } } });
    assert.deepEqual([s.kind, s.place], ['place', 5]);
});

test('labels and groups', () => {
    assert.equal(playoffLabel(at(5, 15)), 'Quarterfinal');
    assert.equal(playoffLabel(at(9, 16)), 'For 5th');
    assert.equal(playoffLabel(at(7, 17)), 'For 3rd');
    assert.equal(playoffLabel(at(4, 15)), 'Consolation');
    assert.equal(playoffLabel(at(1, 15)), 'Bye');
    assert.equal(playoffLabel(at(9, 17)), 'Season over');
    assert.ok(isTitleGame(at(5, 15)) && !isConsolationGame(at(5, 15)));
    assert.ok(isConsolationGame(at(9, 16)) && isConsolationGame(at(4, 15)));
    assert.ok(!isConsolationGame(at(1, 15)) && !isTitleGame(null));
});

// The owner's 2025 seven-team league, as Sleeper sent it: game 6 is round 2's losers' game, with no place on it.
const SEVEN = [{ m: 1, r: 1, l: 7, w: 2, t1: 2, t2: 7 }, { m: 2, r: 1, l: 11, w: 3, t1: 3, t2: 11 }, { m: 3, r: 1, l: 12, w: 6, t1: 12, t2: 6 },
    { m: 4, r: 2, l: 6, w: 14, t1: 14, t2: 6 }, { m: 5, r: 2, l: 2, w: 3, t1: 3, t2: 2 }, { m: 6, r: 2, l: 7, w: 11, t1: 7, t2: 11 },
    { p: 1, m: 7, r: 3, l: 14, w: 3, t1: 14, t2: 3, t2_from: { w: 5 }, t1_from: { w: 4 } }, { p: 3, m: 8, r: 3, l: 6, w: 2, t1: 6, t2: 2, t2_from: { l: 5 }, t1_from: { l: 4 } },
    { p: 5, m: 9, r: 3, l: 12, w: 11, t1: 12, t2: 11, t2_from: { w: 6 } }];
test('seven playoff teams: round 2\'s losers\' game is for 5th, not a Semifinal', () => {
    const s = (rosterId, week, winners = SEVEN) => playoffStatus({ start: 15, winners, losers: [], rosterId, week });
    assert.deepEqual(s(11, 16), { round: 2, rounds: 3, kind: 'place', place: 5 });
    assert.equal(s(7, 16).kind, 'place');
    assert.equal(s(2, 16).roundName, 'Semifinal');
    assert.equal(s(14, 16).roundName, 'Semifinal'); // had the bye
    assert.equal(s(11, 16, SEVEN.filter(g => g.m !== 9)).kind, 'consolation'); // no 5th-place game to name
});

test('decidesTitle: only the final, in the last week of a two-week one (R1)', () => {
    const title = (rid, week, roundType = 0) => decidesTitle(at(rid, week, { roundType }), { start: 15, roundType, week });
    assert.equal(title(5, 16), false); // a semifinal
    assert.equal(title(5, 17), true);
    assert.equal(title(1, 17), false); // for 3rd
    assert.equal(title(5, 17, 1), false); // a two-week final's first week
    assert.equal(title(5, 18, 1), true);
    assert.equal(decidesTitle(null, { start: 15, week: 17 }), false);
});
