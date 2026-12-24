// improvements S47b: Your playoff picture (js/mls/week/playoffPicture.js). The 2025 bracket is the owner's finished 12-team
// league's (6 in the playoffs, from week 15, a week a round), as Sleeper sent it; records are 14 regular-season games.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pictureFor, pictureHeadline, regularSeasonOf } from '../../js/mls/week/playoffPicture.js';

const SETTINGS = { playoff_week_start: 15, playoff_teams: 6, start_week: 1, playoff_round_type: 0 };
// [rid, wins, losses, points for]
const RECORDS = [[1, 5, 9, 1720], [2, 8, 6, 1992], [3, 10, 4, 2063], [4, 2, 12, 1321], [5, 5, 9, 1962], [6, 9, 5, 2318],
    [7, 12, 2, 2439], [8, 12, 2, 2352], [9, 5, 9, 1624], [10, 3, 11, 1788], [11, 8, 6, 2080], [12, 5, 9, 1682]];
const rosters = (recs) => recs.map(([rid, w, l, pf]) => ({ roster_id: rid, settings: { wins: w, losses: l, ties: 0, fpts: pf } }));
const DONE = [
    { m: 1, r: 1, l: 11, w: 6, t1: 6, t2: 11 }, { m: 2, r: 1, l: 3, w: 2, t1: 2, t2: 3 },
    { m: 3, r: 2, l: 7, w: 6, t1: 7, t2: 6, t2_from: { w: 1 } }, { m: 4, r: 2, l: 8, w: 2, t1: 8, t2: 2, t2_from: { w: 2 } },
    { p: 5, m: 5, r: 2, l: 3, w: 11, t1: 11, t2: 3, t2_from: { l: 2 }, t1_from: { l: 1 } },
    { p: 1, m: 6, r: 3, l: 6, w: 2, t1: 6, t2: 2, t2_from: { w: 4 }, t1_from: { w: 3 } },
    { p: 3, m: 7, r: 3, l: 7, w: 8, t1: 7, t2: 8, t2_from: { l: 4 }, t1_from: { l: 3 } },
];
// The same bracket before round 1 is played (Sleeper fills its teams in from the standings).
const BEFORE = DONE.map(g => ({ ...g, w: null, l: null, ...(g.r > 1 ? { t2: null, ...(g.r > 2 ? { t1: null } : {}) } : {}) }));
const at = (rosterId, winners, extra = {}) => pictureFor({ settings: SETTINGS, rosters: rosters(RECORDS), winners, rosterId, ...extra });

test('before round 1: seeds by record then points for; the top two have byes, 3 v 6 and 4 v 5', () => {
    assert.deepEqual(pick(at(7, BEFORE)), { seed: 1, kind: 'bye', label: 'Bye', roundName: 'Semifinal', weeks: [15], nextWeeks: [16] });
    assert.deepEqual(pick(at(3, BEFORE)), { seed: 3, kind: 'title', label: 'Quarterfinal', opponent: 2, opponentSeed: 6, weeks: [15] });
    assert.deepEqual(pick(at(11, BEFORE)), { seed: 5, kind: 'title', label: 'Quarterfinal', opponent: 6, opponentSeed: 4, weeks: [15] });
    assert.deepEqual(pick(at(5, BEFORE)), { seed: 7, kind: 'missed', label: 'Missed playoffs' });
    assert.equal(at(5, null).kind, 'missed'); // no bracket yet: the seeds alone
});

test('the last regular week Sleeper has not taken in yet: its final scores decide the seeding', () => {
    // Records through week 13 only: roster 2 (7-6) beats roster 11 (8-5) in week 14 and passes it on points for.
    const recs = RECORDS.map(([rid, w, l, pf]) => [rid, w, l - (rid === 2 || rid === 11 ? 0 : 1), pf]).map(([rid, w, l, pf]) => (rid === 2 ? [rid, 7, 6, pf] : rid === 11 ? [rid, 8, 5, pf] : [rid, w, l, pf]));
    const settings = { ...SETTINGS };
    const rs = regularSeasonOf(settings, rosters(recs));
    assert.deepEqual(rs.missing, [14]);
    assert.equal(pictureFor({ settings, rosters: rosters(recs), winners: BEFORE, rosterId: 2 }), null); // its scores not loaded
    const week14 = [{ roster_id: 2, matchup_id: 1, points: 250 }, { roster_id: 11, matchup_id: 1, points: 90 }];
    const r = pictureFor({ settings, rosters: rosters(recs), finals: { 14: week14 }, winners: BEFORE, rosterId: 2 });
    assert.equal(r.seed, 5);
});

test('from round 1 on, the bracket: rounds, places, the title', () => {
    const mid = DONE.map(g => (g.r >= 2 ? { ...g, w: null, l: null } : g));
    assert.deepEqual(pick(at(7, mid)), { seed: 1, kind: 'title', label: 'Semifinal', opponent: 6, opponentSeed: 4, weeks: [16] });
    assert.deepEqual(pick(at(11, mid)), { seed: 5, kind: 'place', label: 'For 5th', opponent: 3, opponentSeed: 3, weeks: [16] });
    assert.deepEqual(pick(at(2, DONE)), { seed: 6, kind: 'champion', label: 'Champion' });
    assert.deepEqual(pick(at(6, DONE)), { seed: 4, kind: 'place', label: '2nd place' });
    assert.deepEqual(pick(at(8, DONE)), { seed: 2, kind: 'place', label: '3rd place' });
    assert.deepEqual(pick(at(3, DONE)), { seed: 3, kind: 'place', label: '6th place' });
    assert.deepEqual(pick(at(5, DONE)), { seed: 7, kind: 'missed', label: 'Missed playoffs' });
    // A bracket with no place games: out where you lost.
    const noPlaces = DONE.filter(g => !g.p || g.p === 1);
    assert.deepEqual(pick(at(3, noPlaces)), { seed: 3, kind: 'out', label: 'Out' });
    assert.equal(at(3, noPlaces).roundName, 'Quarterfinal');
});

// F52: Sleeper writes a round's winners hours after its last game. Until then, your result from the final scores.
const SETTLED = (r) => DONE.map(g => (g.r < r ? g : { ...g, w: null, l: null, ...(g.r > r ? { t1: g.t1_from ? null : g.t1, t2: g.t2_from ? null : g.t2 } : {}) }));
const won = (opponent, week) => ({ results: { [week]: { mine: 120.5, theirs: 100, opponent } }, overThrough: week });
const lost = (opponent, week) => ({ results: { [week]: { mine: 100, theirs: 100.02, opponent } }, overThrough: week });

test('round 1 Final, no winners from Sleeper yet: won, out or on to a place game; nobody named next', () => {
    const w = at(6, BEFORE, won(11, 15));
    assert.deepEqual(pick(w), { seed: 4, kind: 'title', label: 'Semifinal', opponent: null, opponentSeed: null, weeks: [16] });
    assert.equal(w.won, 'Quarterfinal');
    const l = at(11, BEFORE, lost(6, 15));
    assert.deepEqual(pick(l), { seed: 5, kind: 'place', label: 'For 5th', opponent: null, opponentSeed: null, weeks: [16] });
    assert.equal(l.roundName, 'Quarterfinal');
    const noPlaces = BEFORE.filter(g => !g.p || g.p === 1);
    assert.deepEqual(pick(at(11, noPlaces, lost(6, 15))), { seed: 5, kind: 'out', label: 'Out' });
    // A first-round bye: the semifinal is next.
    assert.deepEqual(pick(at(7, BEFORE, { overThrough: 15 })), { seed: 1, kind: 'title', label: 'Semifinal', opponent: null, opponentSeed: null, weeks: [16] });
    assert.equal(at(7, BEFORE, { overThrough: 14 }).kind, 'bye');
    assert.equal(pictureHeadline([w, l]), 'Alive in 1 of 2 playoff leagues');
});

test('the semifinal, the final and the place games Final before Sleeper has them', () => {
    const semis = SETTLED(2), finals = SETTLED(3);
    const s = at(6, semis, won(7, 16));
    assert.deepEqual([s.won, s.label, s.opponent, s.weeks], ['Semifinal', 'Final', null, [17]]);
    assert.deepEqual(pick(at(7, semis, lost(6, 16))), { seed: 1, kind: 'place', label: 'For 3rd', opponent: null, opponentSeed: null, weeks: [17] });
    assert.deepEqual(pick(at(11, semis, won(3, 16))), { seed: 5, kind: 'place', label: '5th place' });
    assert.deepEqual(pick(at(3, semis, lost(11, 16))), { seed: 3, kind: 'place', label: '6th place' });
    assert.deepEqual(pick(at(2, finals, won(6, 17))), { seed: 6, kind: 'champion', label: 'Champion' });
    assert.deepEqual(pick(at(6, finals, lost(2, 17))), { seed: 4, kind: 'place', label: '2nd place' });
    assert.deepEqual(pick(at(7, finals, won(8, 17))), { seed: 1, kind: 'place', label: '3rd place' });
});

test('once Sleeper has the round, its bracket wins over the scores', () => {
    assert.equal(at(2, DONE, lost(6, 17)).kind, 'champion');
    assert.equal(at(3, SETTLED(2), won(2, 15)).label, 'For 5th');
});

test('a tie is left to Sleeper; scores that are missing, or against another team, change nothing', () => {
    const t = at(6, BEFORE, { results: { 15: { mine: 110.1, theirs: 110.1, opponent: 11 } }, overThrough: 15 });
    assert.deepEqual([t.tied, t.label, t.opponent, t.opponentSeed], [true, 'Quarterfinal', 11, 5]);
    const before = at(6, BEFORE);
    assert.deepEqual(at(6, BEFORE, { results: {}, overThrough: 15 }), before);
    assert.deepEqual(at(6, BEFORE, won(3, 15)), before);
    assert.deepEqual(at(6, BEFORE, { results: { 15: { mine: 0, theirs: 0, opponent: 11 } }, overThrough: 15 }), before);
    assert.equal(at(6, null, won(11, 15)).label, 'Quarterfinal'); // the bracket didn't load
});

test('a two-week round: its result only once both weeks are over, from their sum', () => {
    const settings = { ...SETTINGS, playoff_round_type: 2 };
    const one = { 15: { mine: 150, theirs: 100, opponent: 11 } };
    assert.equal(at(6, BEFORE, { settings, results: one, overThrough: 15 }).won, undefined);
    assert.equal(at(7, BEFORE, { settings, overThrough: 15 }).kind, 'bye');
    const r = at(6, BEFORE, { settings, results: { ...one, 16: { mine: 80, theirs: 129.9, opponent: 11 } }, overThrough: 16 });
    assert.deepEqual([r.won, r.weeks], ['Quarterfinal', [17, 18]]);
});

test('a league that re-seeds has no links in its bracket: the 5th-place game still, never an opponent', () => {
    const bare = BEFORE.map(({ t1_from, t2_from, ...g }) => (g.r === 2 && !g.p ? g : { ...g, ...(g.r > 1 ? { t1: null, t2: null } : {}) }));
    assert.equal(at(6, bare, won(11, 15)).opponent, null);
    assert.equal(at(11, bare, lost(6, 15)).label, 'For 5th');
    // Seven teams (his Gridiron league): round 2 has a losers' game Sleeper doesn't mark: every loser still plays for 5th (F54).
    const seven = [{ m: 1, r: 1, t1: 6, t2: 11, w: null }, { m: 2, r: 1, t1: 2, t2: 3, w: null }, { m: 3, r: 1, t1: 4, t2: 5, w: null },
        { m: 4, r: 2, t1: 7, t2: null }, { m: 5, r: 2, t1: null, t2: null }, { m: 6, r: 2, t1: null, t2: null }, { p: 1, m: 7, r: 3 }, { p: 3, m: 8, r: 3 }, { p: 5, m: 9, r: 3 }];
    assert.deepEqual([at(11, seven, lost(6, 15)).label, at(11, seven, lost(6, 15)).roundName], ['For 5th', 'Quarterfinal']);
});

test('no playoffs, a guillotine league or your roster missing: null', () => {
    assert.equal(pictureFor({ settings: { ...SETTINGS, playoff_teams: 0 }, rosters: rosters(RECORDS), rosterId: 3 }), null);
    assert.equal(pictureFor({ settings: { ...SETTINGS, type: 3 }, rosters: rosters(RECORDS), rosterId: 3 }), null);
    assert.equal(at(99, BEFORE), null);
});

test('the headline: before round 1, then once it is played', () => {
    assert.equal(pictureHeadline([at(7, BEFORE), at(3, BEFORE), at(5, BEFORE)]), 'Playoffs in 2 of 3 leagues · 1 bye');
    const mid = DONE.map(g => (g.r >= 2 ? { ...g, w: null, l: null } : g));
    assert.equal(pictureHeadline([at(7, mid), at(3, mid), at(5, mid)]), 'Alive in 1 of 2 playoff leagues');
    assert.equal(pictureHeadline([at(2, DONE), at(5, DONE)]), 'Alive in 0 of 1 playoff league · Champion in 1');
    assert.equal(pictureHeadline([at(2, DONE), at(5, DONE)], { over: true }), 'Made the playoffs in 1 of 2 leagues · Champion in 1');
});

// The owner's 2025 seven-team league, as Sleeper sent it: game 6 is round 2's losers' game, with no place on it.
const SEVEN = [{ m: 1, r: 1, l: 7, w: 2, t1: 2, t2: 7 }, { m: 2, r: 1, l: 11, w: 3, t1: 3, t2: 11 }, { m: 3, r: 1, l: 12, w: 6, t1: 12, t2: 6 },
    { m: 4, r: 2, l: 6, w: 14, t1: 14, t2: 6 }, { m: 5, r: 2, l: 2, w: 3, t1: 3, t2: 2 }, { m: 6, r: 2, l: 7, w: 11, t1: 7, t2: 11 },
    { p: 1, m: 7, r: 3, l: 14, w: 3, t1: 14, t2: 3, t2_from: { w: 5 }, t1_from: { w: 4 } }, { p: 3, m: 8, r: 3, l: 6, w: 2, t1: 6, t2: 2, t2_from: { l: 5 }, t1_from: { l: 4 } },
    { p: 5, m: 9, r: 3, l: 12, w: 11, t1: 12, t2: 11, t2_from: { w: 6 } }];
test('seven playoff teams: round 2\'s losers\' game is for 5th, from the bracket and from the scores', () => {
    const recs = [3, 14, 2, 6, 12, 11, 7, 1].map((rid, k) => [rid, 13 - k, 1 + k, 2000 - k]);
    const settings = { ...SETTINGS, playoff_teams: 7 };
    const open = SEVEN.map(g => (g.r >= 2 ? { ...g, w: null, l: null, ...(g.r > 2 ? { t1: null, t2: null } : {}) } : g));
    const p = (rosterId, winners, extra = {}) => pictureFor({ settings, rosters: rosters(recs), winners, rosterId, ...extra });
    const r = p(11, open);
    assert.deepEqual([r.kind, r.label, r.roundName, r.opponent, r.weeks], ['place', 'For 5th', 'Quarterfinal', 7, [16]]);
    assert.equal(p(2, open).label, 'Semifinal');
    const w = p(11, open, won(7, 16));
    assert.deepEqual([w.label, w.opponent, w.weeks, w.won], ['For 5th', null, [17], undefined]);
    assert.deepEqual([p(7, open, lost(11, 16)).label, p(7, open, lost(11, 16)).roundName], ['Out', 'Quarterfinal']);
    // No links at all: a semifinal's loser still plays for 3rd, and the losers' game's winner for 5th.
    const bare = open.map(({ t1_from, t2_from, ...g }) => g);
    assert.equal(p(2, bare, lost(3, 16)).label, 'For 3rd');
    assert.equal(p(11, bare, won(7, 16)).label, 'For 5th');
    // Links to an unmarked losers' game, and from it to a 7th-place game, are followed.
    const linked = [...open.map(g => (g.r === 1 ? { ...g, w: null, l: null } : g.m === 6 ? { ...g, t1: null, t2: null, t1_from: { l: 1 }, t2_from: { l: 2 } } : g)), { p: 7, m: 10, r: 3, t1_from: { l: 6 } }];
    assert.equal(p(11, linked, lost(3, 15)).label, 'For 5th');
    assert.equal(p(7, [...open, { p: 7, m: 10, r: 3, t1_from: { l: 6 } }], lost(11, 16)).label, 'For 7th');
    // Round 1's losers, before Sleeper names its winners (the owner's Gridiron, 2026-12-22): a game for 5th is ahead, not Out.
    const fresh = SEVEN.map(g => (g.r === 1 ? { ...g, w: null, l: null } : { ...g, w: null, l: null, t1: g.m === 4 ? 14 : null, t2: null, ...(g.m === 9 ? { t1_from: { l: 1 } } : {}) }));
    for (const [me, them] of [[11, 3], [12, 6], [7, 2]]) assert.equal(p(me, fresh, lost(them, 15)).label, 'For 5th');
    assert.equal(p(3, fresh, won(11, 15)).label, 'Semifinal');
    assert.equal(p(7, SEVEN).label, 'Out');
    assert.equal(p(11, SEVEN).label, '5th place');
});

function pick(r) {
    const out = { seed: r.seed, kind: r.kind, label: r.label };
    ['opponent', 'opponentSeed', 'roundName', 'weeks', 'nextWeeks'].forEach(k => { if (r[k] !== undefined && !(k === 'roundName' && r.kind !== 'bye')) out[k] = r[k]; });
    return out;
}
