// --- PLAYOFF CHANCES: EACH TEAM'S WEEKLY MEAN AND SPREAD (improvements S55) ---
// Pure: unit-tested in tests/unit/playoffs.test.mjs. Owner's choice: Sleeper's projections for the week, with the
// points so far when there are none.
// - With projections: the team's best lineup by projection (bestBallLineup, the slots most specific first), its mean
//   the sum of the starters' projections and its spread from each starter's spread (the Matchup Simulator's
//   getPlayerVarianceProfile; with no past weeks given, as since round 8, 40% of his projection). A QB and his own NFL team's WRs and TEs move
//   together, as in sim/worker.js (QB_STACK_CORRELATION), which widens the spread.
// - Without (no projections for the week, or nobody projected): points for per week played so far, and a spread of
//   PF_SPREAD_CV of that.
import { bestBallLineup } from '../week/playerRecap.js';
import { canSimulate, getPlayerVarianceProfile } from './stats.js';

// Keep in step with sim/worker.js's own constant.
export const QB_STACK_CORRELATION = 0.35;
// A team's week-to-week spread as a share of its average (fantasy teams typically swing 15-20%).
export const PF_SPREAD_CV = 0.18;
// Calibrated (S55 round 2) on the owner's 13 head-to-head leagues, weeks 2-10 of 2026 (1,312 team-weeks): actual
// scores sat 26.9 points (sd) from the sum of the starters' projections. About 8.6 of that lasts all season (a team that
// beats or misses its projections keeps doing so: LASTING_SD, drawn once per run in sim/playoffs.js); the rest, 25.5, is
// week to week: 1.5 times the summed per-player spreads at 40% of each projection (WEEKLY_SPREAD_SCALE; round 8, owner's
// choice: no past weekly scores, which in a backtest of the owner's 655 games predicted no better, Brier 0.1861 against
// 0.1862, and cost a slow phone 1-2 s; it was 1.15 on spreads from past weeks).
export const WEEKLY_SPREAD_SCALE = 1.5;
export const LASTING_SD = 8.6;

/**
 * slots: the league's starting slots (league.starterSlots); playerIds: the roster.
 * projOf(id) -> number | undefined; posOf(id) -> fantasy position | null; teamOf(id) -> NFL team | null;
 * historyOf(id) -> [past weekly scores] (may be empty: the Simulator's fallback spread then applies).
 * Returns [mean, sd], or null when nobody in the lineup is projected.
 */
export function projectedStrength(slots, playerIds, { projOf, posOf, teamOf = () => null, historyOf = () => [] }) {
    if (!Array.isArray(slots) || !slots.length || !Array.isArray(playerIds)) return null;
    const pts = (id) => { const v = projOf(id); return typeof v === 'number' && v > 0 ? v : 0; };
    const lineup = [...bestBallLineup(slots, playerIds, pts, posOf)].filter(id => pts(id) > 0);
    if (!lineup.length) return null;
    let mean = 0, variance = 0;
    const sds = new Map();
    lineup.forEach(id => {
        const p = getPlayerVarianceProfile(historyOf(id) || [], { projectedMean: pts(id) });
        mean += p.mean;
        variance += p.stdDev * p.stdDev;
        sds.set(id, p.stdDev);
    });
    // Stacks: every pair within a QB-and-pass-catchers group on one NFL team shares the correlation (worker.js's model).
    const byTeam = new Map();
    lineup.forEach(id => {
        const pos = posOf(id), team = teamOf(id);
        if (!team || !['QB', 'WR', 'TE'].includes(pos)) return;
        if (!byTeam.has(team)) byTeam.set(team, []);
        byTeam.get(team).push(id);
    });
    byTeam.forEach(ids => {
        if (ids.length < 2 || !ids.some(id => posOf(id) === 'QB') || !ids.some(id => posOf(id) !== 'QB')) return;
        for (let i = 0; i < ids.length; i++) {
            for (let j = i + 1; j < ids.length; j++) variance += 2 * QB_STACK_CORRELATION * sds.get(ids[i]) * sds.get(ids[j]);
        }
    });
    return [mean, Math.sqrt(variance) * WEEKLY_SPREAD_SCALE];
}

// From points for: [mean, sd] per week played, or null before any week.
export function pointsForStrength(pf, weeksPlayed) {
    if (!(weeksPlayed > 0) || !(pf > 0)) return null;
    const mean = pf / weeksPlayed;
    return [mean, mean * PF_SPREAD_CV];
}

/**
 * This week's score once its games are under way (round 4), each starter as the Matchup Simulator counts and draws him
 * (Q4a, owner's choice: S55 and the Simulator agree on the week being played). His final points are fixed; anyone still
 * to play is one draw on the Simulator's curve (sim/stats.js scoreShape: his projection, or his average without one,
 * his spread from his own past weeks, his points so far as a floor while his game is on), drawn per player in
 * sim/playoffs.js, with the Simulator's QB stacks. Who counts is the Simulator's rule (canSimulate; Out, IR and byes
 * left out until they play). Before Q4a the team was one normal around the summed projections, its spread 1.5 times
 * the players' 40%-of-projection spreads: on the owner's 13 leagues (weeks 2-12 of 2026) these draws scored better at
 * every checkpoint (Monday: Brier 0.0420 -> 0.0410, log loss 0.145 -> 0.135), and a single big game late in the week
 * can now flip the odds the way it can flip the matchup.
 * players: [{ id, actual: number | null (set once his game kicked off), shareLeft: 0-1, projected: number | null,
 * excluded }]. historyOf(id) -> past weekly scores; posOf(id), teamOf(id): for the stacks.
 * Returns { fixed, draws: [{ mean, stdDev, floorAt?, stack (index, or -1) }], stacks (how many), rho, share }: share is
 * the part of the week's projected points still to play (0-1), which scales the lasting miss (a week that's mostly
 * played can't be off by much more).
 */
export function liveDraws(players, { historyOf = () => [], posOf = () => null, teamOf = () => null } = {}) {
    let fixed = 0, planned = 0, left = 0;
    const draws = [];
    (players || []).forEach(p => {
        const actual = typeof p.actual === 'number' ? p.actual : null;
        const projected = typeof p.projected === 'number' ? p.projected : null;
        const scores = historyOf(p.id) || [];
        if (p.excluded && actual === null) return;
        if (!canSimulate(scores, { projectedMean: projected, actualScore: actual })) return;
        const shareLeft = actual === null ? 0 : (p.shareLeft || 0);
        const prof = getPlayerVarianceProfile(scores, { projectedMean: projected, actualScore: actual, shareLeft });
        const full = projected !== null && projected > 0 ? projected : 0;
        planned += full;
        left += actual === null ? full : full * Math.min(shareLeft, 1);
        if (!(prof.stdDev > 0)) { fixed += prof.mean; return; }
        const d = { mean: prof.mean, stdDev: prof.stdDev, pos: posOf(p.id), team: teamOf(p.id), stack: -1 };
        // Questionable / Doubtful, game still to come (Q4b): plays with his chance, else 0. His planned points count at it.
        if (actual === null && p.playP > 0 && p.playP < 1) { d.playP = p.playP; planned -= full * (1 - p.playP); left -= full * (1 - p.playP); }
        if (typeof prof.floorAt === 'number') d.floorAt = prof.floorAt;
        draws.push(d);
    });
    // Stacks: a QB and his own NFL team's WRs and TEs still to play share part of their draw (sim/worker.js's model).
    const byTeam = new Map();
    draws.forEach((d, i) => {
        if (!d.team || !['QB', 'WR', 'TE'].includes(d.pos)) return;
        if (!byTeam.has(d.team)) byTeam.set(d.team, []);
        byTeam.get(d.team).push(i);
    });
    let stacks = 0;
    byTeam.forEach(list => {
        if (list.length < 2 || !list.some(i => draws[i].pos === 'QB') || !list.some(i => draws[i].pos !== 'QB')) return;
        list.forEach(i => { draws[i].stack = stacks; });
        stacks++;
    });
    return {
        fixed, stacks, rho: QB_STACK_CORRELATION, share: planned > 0 ? left / planned : 0,
        draws: draws.map(({ mean, stdDev, floorAt, stack, playP }) => ({ mean, stdDev, stack, ...(typeof floorAt === 'number' ? { floorAt } : {}), ...(playP ? { playP } : {}) })),
    };
}
