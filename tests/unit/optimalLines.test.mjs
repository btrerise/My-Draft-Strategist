// The Final Window's optimal stat lines (improvements S37, js/mls/week/optimalLines.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    DEFAULT_SCORING, compactScoring, formatLine, leagueScoring, linesText, mixOf, sameSwings, scoreLine, solvePlayer, windowStatLines,
} from '../../js/mls/week/optimalLines.js';

const PPR = { ...DEFAULT_SCORING, rec: 1 };
const HALF = { ...DEFAULT_SCORING, rec: 0.5 };
const WR = { pos: 'WR', current: {}, left: 1, proj: { rec: 5, rec_yd: 70, rec_td: 0.4 } };

test('scoring: a line in a league\'s own scoring, its per-position and threshold bonuses, what sync stores', () => {
    assert.equal(scoreLine({ rec: 5, rec_yd: 70, rec_td: 1 }, PPR, 'WR'), 5 + 7 + 6);
    assert.equal(scoreLine({ rec: 5, rec_yd: 70 }, { ...PPR, bonus_rec_te: 0.5 }, 'TE'), 5 + 7 + 2.5);
    assert.equal(scoreLine({ rec: 5, rec_yd: 70 }, { ...PPR, bonus_rec_te: 0.5 }, 'WR'), 12);
    assert.equal(scoreLine({ rec_yd: 100 }, { rec_yd: 0.1, bonus_rec_yd_100: 3 }, 'WR'), 13);
    assert.equal(scoreLine({ rec_yd: 99 }, { rec_yd: 0.1, bonus_rec_yd_100: 3 }, 'WR').toFixed(1), '9.9');
    assert.deepEqual(compactScoring({ rec: 1, pass_td: 6, idp_tkl: 0, x: 'y', rush_yd: 0.1 }), { rec: 1, pass_td: 6, rush_yd: 0.1 });
    assert.deepEqual(leagueScoring({ scoring: { rec: 0.5 } }), { rec: 0.5 });
    assert.equal(leagueScoring({ pprVal: 1 }).rec, 1); // synced before S37: Sleeper's default with its rec
    assert.equal(leagueScoring({}).rec, undefined);
    assert.equal(mixOf({ pts_ppr: 12 }), null); // a points-only projection: no shape to scale
});

test('a PPR and a half-PPR league: the line he needs for each TD count', () => {
    // Down 20 with everyone else at projection; each "t" of his projection is 5 rec 70 yds.
    const ppr = solvePlayer({ ...WR, side: 1 }, { scoring: PPR, base: -20 });
    assert.equal(ppr.swings, true);
    assert.equal(linesText(ppr, 'WR'), 'needs: no TD 9 rec 118 yds · with 1 TD 6 rec 83 yds · with 2 TDs 4 rec 48 yds');
    // Half-PPR: no TD would take over twice his projection, so out of reach (round 4's cap).
    const half = solvePlayer({ ...WR, side: 1 }, { scoring: HALF, base: -20 });
    assert.equal(linesText(half, 'WR'), 'needs: no TD out of reach · with 1 TD 8 rec 104 yds · with 2 TDs 5 rec 60 yds');
});

test('"any line" when a TD alone is enough, and a box score already in', () => {
    const sol = solvePlayer({ ...WR, side: 1 }, { scoring: PPR, base: -5 });
    assert.equal(linesText(sol, 'WR'), 'needs: no TD 3 rec 30 yds · with 1 TD any line');
    // Half his game played: 3 rec 40 yds so far, the rest shaped like half his projection, and he's already scored once.
    const mid = solvePlayer({ ...WR, side: 1, current: { rec: 3, rec_yd: 40, rec_td: 1 }, left: 0.5 }, { scoring: PPR, base: -5.5 });
    assert.equal(linesText(mid, 'WR'), 'needs: no more TD 6 rec 73 yds · with 1 more TD any line');
});

test('a 6-point passing TD league: their QB, kept under, and two TDs lose it', () => {
    const qb = { pos: 'QB', side: -1, current: {}, left: 1, proj: { pass_cmp: 20, pass_att: 30, pass_yd: 240, rush_yd: 20, pass_td: 1.5 } };
    const six = solvePlayer(qb, { scoring: { ...DEFAULT_SCORING, pass_td: 6 }, base: 10 });
    assert.equal(six.dir, 'under');
    assert.equal(linesText(six, 'QB'), 'keep him under: no TD 18/26 208 yds · 18 rush yds · with 1 TD 7/11 84 yds · 7 rush yds · with 2 TDs you lose');
    const four = solvePlayer(qb, { scoring: DEFAULT_SCORING, base: 10 });
    assert.match(linesText(four, 'QB'), /· with 2 TDs \d+\/\d+ \d+ yds/); // 8 points of TDs leave room for a line
});

test('less than one touch on top of the TDs reads as "any line"', () => {
    // Down 13: two TDs leave 1 point, under one of his catches (2.4 points in PPR).
    const sol = solvePlayer({ ...WR, side: 1 }, { scoring: PPR, base: -13 });
    assert.equal(linesText(sol, 'WR'), 'needs: no TD 6 rec 77 yds · with 1 TD 3 rec 42 yds · with 2 TDs any line');
    // Theirs, the same the other way: a TD and next to nothing loses it.
    const theirs = solvePlayer({ ...WR, side: -1 }, { scoring: PPR, base: 7 });
    assert.equal(linesText(theirs, 'WR'), 'keep him under: no TD 3 rec 42 yds · with 1 TD you lose');
});

test('TE premium: a tight end needs fewer catches where each one is worth 1.5', () => {
    const te = { pos: 'TE', side: 1, current: {}, left: 1, proj: { rec: 4, rec_yd: 40 } };
    const plain = solvePlayer(te, { scoring: PPR, base: -15 });
    const tep = solvePlayer(te, { scoring: { ...PPR, bonus_rec_te: 0.5 }, base: -15 });
    assert.equal(formatLine(plain.rows[0].line, 'TE'), '8 rec 76 yds');
    assert.equal(formatLine(tep.rows[0].line, 'TE'), '7 rec 61 yds');
});

test('a QB and his WR in one matchup: the catcher\'s yards and TDs are his QB\'s too', () => {
    const wr = { ...WR, side: 1 };
    const alone = solvePlayer(wr, { scoring: PPR, base: -20, qb: null });
    const sameSide = solvePlayer(wr, { scoring: PPR, base: -20, qb: { side: 1 } });
    const otherSide = solvePlayer(wr, { scoring: PPR, base: -20, qb: { side: -1 } });
    const yds = (s, k) => s.rows[k].line.rec_yd;
    for (const k of [0, 1]) {
        assert.ok(yds(sameSide, k) < yds(alone, k), `same side, ${k} TD`);
        assert.ok(yds(otherSide, k) > yds(alone, k), `other side, ${k} TD`);
    }
    // Through windowStatLines: the note names the QB, and a QB isn't linked to himself.
    const out = windowStatLines([{
        key: 'L1', scoring: PPR, margin: -20, players: [
            { id: 'wr', name: 'CeeDee Lamb', pos: 'WR', team: 'DAL', side: 1, mean: 0, ...WR },
            { id: 'qb', name: 'Dak Prescott', pos: 'QB', team: 'DAL', side: 1, mean: 0, current: {}, left: 1, proj: { pass_cmp: 22, pass_att: 33, pass_yd: 250, pass_td: 1.6 } },
        ],
    }]);
    const lines = out.byMatchup.get('L1');
    assert.equal(lines.find(x => x.id === 'wr').qb, 'Dak Prescott');
    assert.equal(lines.find(x => x.id === 'qb').qb, null);
});

test('a player who can\'t flip it, a kicker in points, and one player across matchups', () => {
    const out = windowStatLines([
        { key: 'A', scoring: PPR, margin: -100, players: [{ id: 'wr', name: 'Jordan Addison', pos: 'WR', team: 'MIN', side: 1, mean: 12, ...WR }] },
        { key: 'B', scoring: PPR, margin: -8, players: [
            { id: 'wr', name: 'Jordan Addison', pos: 'WR', team: 'MIN', side: 1, mean: 12, ...WR },
            { id: 'k', name: 'Harrison Butker', pos: 'K', team: 'KC', side: -1, mean: 8, current: {}, left: 1, proj: { fgm: 2 } },
        ] },
        { key: 'C', scoring: PPR, margin: -8, players: [
            { id: 'wr', name: 'Jordan Addison', pos: 'WR', team: 'MIN', side: 1, mean: 12, ...WR },
            { id: 'k', name: 'Harrison Butker', pos: 'K', team: 'KC', side: -1, mean: 8, current: {}, left: 1, proj: { fgm: 2 } },
        ] },
        { key: 'D', scoring: PPR, margin: 50, players: [{ id: 'rb', name: 'Aaron Jones', pos: 'RB', team: 'MIN', side: -1, mean: 10, current: {}, left: 1, proj: { rush_yd: 50, rec: 2, rec_yd: 15 } }] },
    ]);
    const addison = out.players.find(p => p.id === 'wr');
    assert.equal(addison.swings, 2); // not A: 100 down is out of reach
    assert.deepEqual(addison.keys, ['B', 'C']);
    assert.equal(out.byMatchup.get('B')[0].text, out.byMatchup.get('C')[0].text); // same scoring, same margin
    // Yours first, in the list and in each matchup.
    assert.deepEqual(out.players.map(p => p.id), ['wr', 'k']);
    assert.deepEqual(out.byMatchup.get('B').map(x => x.id), ['wr', 'k']);
    const butker = out.byMatchup.get('B')[1];
    assert.equal(butker.points, true);
    // B: down 8, Addison at his 12 and Butker adding nothing: up 4, so Butker must stay under 4: one FG at most.
    assert.equal(butker.text, 'keep him under: 4.0 pts (1 FG at most)');
    assert.deepEqual(out.quiet.map(p => p.name), ['Aaron Jones']);
    // A kicker you need: field goals rounded up.
    const k = solvePlayer({ pos: 'K', side: 1, current: {}, left: 1, mean: 8 }, { scoring: PPR, base: -6 });
    assert.equal(linesText(k, 'K'), 'needs: 6.0+ pts (2 FGs)');
    assert.equal(linesText(solvePlayer({ pos: 'K', side: -1, current: {}, left: 1, mean: 8 }, { scoring: PPR, base: 2.3 }), 'K'), 'keep him under: 2.3 pts (no FG; 2 XPs are fine)');
});

test('points only: no box score, so every line is in points', () => {
    const out = windowStatLines([{ key: 'A', scoring: PPR, margin: -20, players: [{ id: 'wr', name: 'X', pos: 'WR', team: 'MIN', side: 1, mean: 12, ...WR }] }], { pointsOnly: true });
    assert.equal(out.byMatchup.get('A')[0].text, 'needs: 20.0+ pts');
});

test('round 4-5: the collapsed row, a running back\'s few catches left out, "1 yd", no QB link for a running back', () => {
    // His collapsed row is his projected TDs, rounded: 0.4 is none, the same in every league.
    assert.equal(solvePlayer({ ...WR, side: 1 }, { scoring: PPR, base: -20 }).likely, 0);
    assert.equal(solvePlayer({ ...WR, side: 1, proj: { ...WR.proj, rec_td: 0.8 } }, { scoring: HALF, base: -12 }).likely, 1);
    // 1.5 projected catches: the line is all rushing.
    const rb = { pos: 'RB', side: 1, current: {}, left: 1, proj: { rush_att: 19, rush_yd: 88, rec: 1.5, rec_yd: 10, rush_td: 0.8 } };
    assert.equal(linesText(solvePlayer(rb, { scoring: PPR, base: -14 }), 'RB'), 'needs: no TD 141 rush yds · with 1 TD 81 rush yds · with 2 TDs 21 rush yds');
    assert.equal(formatLine({ rec: 1, rec_yd: 1 }, 'WR'), '1 rec 1 yd');
    const out = windowStatLines([{ key: 'L', scoring: PPR, margin: -14, players: [
        { id: 'rb', name: 'Derrick Henry', pos: 'RB', team: 'BAL', side: 1, mean: 0, ...rb },
        { id: 'qb', name: 'Lamar Jackson', pos: 'QB', team: 'BAL', side: -1, mean: 0, current: {}, left: 1, proj: { pass_cmp: 18, pass_att: 27, pass_yd: 210 } },
    ] }]);
    assert.equal(out.byMatchup.get('L').find(x => x.id === 'rb').qb, null);
    assert.equal(out.byMatchup.get('L')[0].swings, 1);
});

test('round 5: one line for a card whose players all swing the same, else a chip each', () => {
    assert.equal(sameSwings([{ swings: 3 }, { swings: 3 }]), 3);
    assert.equal(sameSwings([{ swings: 3 }, { swings: 1 }]), null);
    assert.equal(sameSwings([]), null);
    // Addison swings B and C, Jones only D: in a card with both, they'd differ.
    const out = windowStatLines([
        { key: 'B', scoring: PPR, margin: -8, players: [{ id: 'wr', name: 'A', pos: 'WR', team: 'MIN', side: 1, mean: 12, ...WR }] },
        { key: 'C', scoring: PPR, margin: -8, players: [{ id: 'wr', name: 'A', pos: 'WR', team: 'MIN', side: 1, mean: 12, ...WR }, { id: 'te', name: 'T', pos: 'TE', team: 'KC', side: -1, mean: 0, current: {}, left: 1, proj: { rec: 4, rec_yd: 40 } }] },
    ]);
    assert.deepEqual(out.byMatchup.get('C').map(z => z.swings), [2, 1]);
    assert.equal(sameSwings(out.byMatchup.get('C')), null);
});

test('round 6: what he has so far, a collapsed row that isn\'t a dead end, extra points under a field goal', () => {
    const mid = solvePlayer({ ...WR, side: 1, current: { rec: 3, rec_yd: 40 }, left: 0.5 }, { scoring: PPR, base: -5.5 });
    assert.equal(mid.sofar, '3 rec 40 yds');
    assert.equal(solvePlayer({ ...WR, side: 1 }, { scoring: PPR, base: -20 }).sofar, null); // not started
    // Half-PPR, down 20: his projected row (no TD) is out of reach, so collapsed shows 1 TD.
    const yours = windowStatLines([{ key: 'A', scoring: HALF, margin: -20, players: [{ id: 'wr', name: 'X', pos: 'WR', team: 'MIN', side: 1, mean: 0, ...WR }] }]);
    const z = yours.byMatchup.get('A')[0];
    assert.equal(z.rows[0].value, 'out of reach');
    assert.equal(z.likely, 1);
    // Theirs, projected for a TD, where one loses it: collapsed shows no TD.
    const theirs = windowStatLines([{ key: 'B', scoring: PPR, margin: 7, players: [{ id: 'wr', name: 'Y', pos: 'WR', team: 'MIN', side: -1, mean: 0, ...WR, proj: { ...WR.proj, rec_td: 1 } }] }]);
    const y = theirs.byMatchup.get('B')[0];
    assert.equal(y.rows[y.rows.length - 1].value, 'you lose');
    assert.equal(y.likely, 0);
    // A kicker kept under a field goal: the extra points that still leave you ahead.
    const k = (base) => linesText(solvePlayer({ pos: 'K', side: -1, current: {}, left: 1, mean: 8 }, { scoring: PPR, base }), 'K');
    assert.equal(k(1.5), 'keep him under: 1.5 pts (no FG; 1 XP is fine)');
    assert.equal(k(1), 'keep him under: 1.0 pts (no FG, not even an XP)');
});

test('round 7: the margin with everyone at projection, for the card\'s "at projection"', () => {
    const out = windowStatLines([{ key: 'A', scoring: PPR, margin: -6, players: [
        { id: 'wr', name: 'X', pos: 'WR', team: 'MIN', side: 1, mean: 12, ...WR },
        { id: 'k', name: 'K', pos: 'K', team: 'KC', side: -1, mean: 8, current: {}, left: 1 },
    ] }]);
    assert.equal(out.projected.get('A'), -2);
});

test('round 8: a kicker kept under counts the extra points beside his field goals', () => {
    const k = (base) => linesText(solvePlayer({ pos: 'K', side: -1, current: {}, left: 1, mean: 8 }, { scoring: PPR, base }), 'K');
    assert.equal(k(5.5), 'keep him under: 5.5 pts (1 FG and 2 XPs at most)');
    assert.equal(k(4.5), 'keep him under: 4.5 pts (1 FG and 1 XP at most)');
    assert.equal(k(7), 'keep him under: 7.0 pts (2 FGs at most)');
});
