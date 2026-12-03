// The Final Window's optimal stat lines (improvements S37, js/mls/week/optimalLines.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    DEFAULT_SCORING, compactScoring, formatLine, leagueScoring, linesText, mixOf, scoreLine, solvePlayer, windowStatLines,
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
    assert.equal(linesText(ppr, 'WR'), '9 rec 117 yds or more with no TD, 6 rec 82 yds with 1 TD, 4 rec 47 yds with 2 TDs');
    const half = solvePlayer({ ...WR, side: 1 }, { scoring: HALF, base: -20 });
    assert.equal(linesText(half, 'WR'), '11 rec 148 yds or more with no TD, 8 rec 104 yds with 1 TD, 5 rec 60 yds with 2 TDs');
});

test('"any line" when a TD alone is enough, and a box score already in', () => {
    const sol = solvePlayer({ ...WR, side: 1 }, { scoring: PPR, base: -5 });
    assert.equal(linesText(sol, 'WR'), '3 rec 30 yds or more with no TD, any line with 1 TD');
    // Half his game played: 3 rec 40 yds so far, the rest shaped like half his projection, and he's already scored once.
    const mid = solvePlayer({ ...WR, side: 1, current: { rec: 3, rec_yd: 40, rec_td: 1 }, left: 0.5 }, { scoring: PPR, base: -5.5 });
    assert.equal(linesText(mid, 'WR'), '6 rec 73 yds or more with 1 TD, any line with 2 TDs');
});

test('a 6-point passing TD league: their QB, kept under, and two TDs lose it', () => {
    const qb = { pos: 'QB', side: -1, current: {}, left: 1, proj: { pass_cmp: 20, pass_att: 30, pass_yd: 240, rush_yd: 20, pass_td: 1.5 } };
    const six = solvePlayer(qb, { scoring: { ...DEFAULT_SCORING, pass_td: 6 }, base: 10 });
    assert.equal(six.dir, 'under');
    assert.equal(linesText(six, 'QB'), 'under 18/27 209 yds · 18 rush yds with no TD, 7/11 84 yds · 7 rush yds with 1 TD, 2 TDs loses it');
    const four = solvePlayer(qb, { scoring: DEFAULT_SCORING, base: 10 });
    assert.match(linesText(four, 'QB'), /with 2 TDs$/); // 8 points of TDs leave room for a line
});

test('TE premium: a tight end needs fewer catches where each one is worth 1.5', () => {
    const te = { pos: 'TE', side: 1, current: {}, left: 1, proj: { rec: 4, rec_yd: 40 } };
    const plain = solvePlayer(te, { scoring: PPR, base: -19 });
    const tep = solvePlayer(te, { scoring: { ...PPR, bonus_rec_te: 0.5 }, base: -19 });
    assert.equal(formatLine(plain.rows[0].line, 'TE'), '10 rec 96 yds');
    assert.equal(formatLine(tep.rows[0].line, 'TE'), '8 rec 77 yds');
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
    const lamb = out.players.find(p => p.id === 'wr');
    assert.equal(lamb.groups[0].qb, 'Dak Prescott');
    assert.equal(out.players.find(p => p.id === 'qb').groups[0].qb, null);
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
    assert.equal(addison.groups.length, 1);
    assert.deepEqual(addison.groups[0].keys, ['B', 'C']); // same scoring, same margin: one line, two wins
    const butker = out.players.find(p => p.id === 'k');
    assert.equal(butker.groups[0].points, true);
    // B: down 8, Addison at his 12 and Butker adding nothing: up 4, so Butker must stay under 4.
    assert.equal(butker.groups[0].text, 'under 4.0 pts');
    assert.deepEqual(out.quiet.map(p => p.name), ['Aaron Jones']);
});

test('points only: no box score, so every line is in points', () => {
    const out = windowStatLines([{ key: 'A', scoring: PPR, margin: -20, players: [{ id: 'wr', name: 'X', pos: 'WR', team: 'MIN', side: 1, mean: 12, ...WR }] }], { pointsOnly: true });
    assert.equal(out.players[0].groups[0].text, '20.0+ pts');
});
