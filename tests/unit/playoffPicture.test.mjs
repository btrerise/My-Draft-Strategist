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
});

function pick(r) {
    const out = { seed: r.seed, kind: r.kind, label: r.label };
    ['opponent', 'opponentSeed', 'roundName', 'weeks', 'nextWeeks'].forEach(k => { if (r[k] !== undefined && !(k === 'roundName' && r.kind !== 'bye')) out[k] = r[k]; });
    return out;
}
