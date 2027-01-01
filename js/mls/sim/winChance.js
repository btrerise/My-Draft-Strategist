// --- WIN CHANCES FOR THE DASHBOARD'S "THIS WEEK" CARD (improvements S21) ---
// The Matchup Simulator's own math (getPlayerVarianceProfile, sim/stats.js, and the Monte Carlo worker,
// sim/worker.js), run for several leagues' matchups at once and returned as numbers instead of drawn into the
// Simulator card. Nothing here changes how a matchup is simulated; it only gathers the inputs the way runMatchupSim
// (sim/matchup.js) does:
// - a player whose game has kicked off counts as his actual points so far, plus the rest of his game while it's still
//   being played (shareLeft: the Simulator's rule, sim/stats.js), and as a fixed number once it's final;
// - Questionable and Doubtful players count at their chance to play until settled (Q4b: playP, sim/stats.js playChance);
//   Out, IR and the like are left out (isExcludedFromSimulation), as is anyone with no game history and no projection (canSimulate);
// - everyone else is his Sleeper projection, with the spread of his past weekly scores.
// It has its own Worker, so a run here never answers (or cancels) the Simulator card's run on the Lineup tab.
// Callers draw their scores first and add these when they arrive: a failure just leaves the percents out.
import { getPlayerWeeklyScoreHistory } from '../../shared/api/sleeperStats.js';
import { MIN_RELIABLE_GAMES, canSimulate, getPlayerVarianceProfile } from './stats.js';

const ITERATIONS = 10000;
const WORKER_TIMEOUT_MS = 10000;

let worker = null;
function getWorker() {
    if (!worker) worker = new Worker('../js/mls/sim/worker.js'); // resolved against /lineup/, like sim/ui.js's
    return worker;
}

// One matchup through the worker: resolves team1's win chance (0-100), or null if the worker fails or stalls.
function simulate(team1, team2) {
    return new Promise((resolve) => {
        let w;
        try { w = getWorker(); } catch (e) { resolve(null); return; }
        const done = (val) => { clearTimeout(timer); w.onmessage = null; w.onerror = null; resolve(val); };
        const timer = setTimeout(() => { worker = null; try { w.terminate(); } catch (e) { /* already gone */ } done(null); }, WORKER_TIMEOUT_MS);
        w.onmessage = (e) => done(e.data && typeof e.data.team1WinProb === 'number' ? e.data.team1WinProb : null);
        w.onerror = (e) => { if (e && e.preventDefault) e.preventDefault(); worker = null; done(null); };
        w.postMessage({ team1, team2, iterations: ITERATIONS });
    });
}

// One history request per set of scoring rules: the week files are shared (and cached in IndexedDB), and each league's
// scorer (../scoring.js) reads its own points out of them. Map score -> { id: [scores] } (null when it failed).
async function historiesFor(matchups, season, week) {
    const histories = new Map();
    for (const score of new Set(matchups.map(m => m.score))) {
        const ids = [...new Set(matchups.filter(m => m.score === score).flatMap(m => [...m.mine, ...m.theirs]).map(p => p.id))];
        try {
            const { blended } = await getPlayerWeeklyScoreHistory(ids, season, week, score, { minGamesBeforeSupplementing: MIN_RELIABLE_GAMES });
            histories.set(score, blended || {});
        } catch (e) {
            histories.set(score, null);
        }
    }
    return histories;
}

/**
 * matchups: [{ key, score, mine: [player], theirs: [player] }], where a player is
 *   { id, pos, team, actual: number | null (set once his game has kicked off), shareLeft: 0-1 (of his game still to
 *   play, while it's under way), projected: number | null, excluded }.
 * Returns Map key -> your win chance in percent (one decimal), for each matchup the worker answered.
 * season / week: this week's, for the score history (weeks before it).
 */
export async function matchupWinChances(matchups, { season, week }) {
    const out = new Map();
    if (!matchups.length || week == null || week < 2) return out;

    const histories = await historiesFor(matchups, season, week);
    for (const m of matchups) {
        const history = histories.get(m.score);
        if (!history) continue;
        const profiles = (players) => players.reduce((arr, p) => {
            const scores = history[p.id] || [];
            const actual = typeof p.actual === 'number' ? p.actual : null;
            if (p.excluded && !actual) return arr; // still on 0 after kickoff: he isn't playing (R1; the Simulator's rule, sim/matchup.js)
            if (!canSimulate(scores, { projectedMean: p.projected, actualScore: actual })) return arr; // same rule as the Simulator
            arr.push({ pos: p.pos, team: p.team, ...(p.playP < 1 ? { playP: p.playP } : {}), ...getPlayerVarianceProfile(scores, { pos: p.pos, projectedMean: p.projected, actualScore: actual, shareLeft: p.shareLeft || 0 }) });
            return arr;
        }, []);
        const team1 = profiles(m.mine), team2 = profiles(m.theirs);
        if (!team1.length || !team2.length) continue;
        const pct = await simulate(team1, team2);
        if (pct !== null) out.set(m.key, Math.round(pct * 10) / 10);
    }
    return out;
}

/**
 * The Final Window (improvements S36): each live player's points still to come, as the Simulator would draw them, in
 * each matchup's own scoring. matchups: as matchupWinChances takes, with only the live players on each side.
 * Returns Map key -> { mine: [{ id, pos, team, mean, sd }], theirs: [...] }: mean and sd of what's left (his profile's
 * mean less what he has so far). Unlike the Simulator, a player with no game history still counts, at his projection
 * with the Simulator's fallback spread (getPlayerVarianceProfile with no scores); with neither, at 0. A league whose
 * history didn't load uses projections the same way, so the window never loses a matchup to a failed request.
 */
export async function remainingProfiles(matchups, { season, week }) {
    const out = new Map();
    if (!matchups.length || week == null) return out;
    const histories = week >= 2 ? await historiesFor(matchups, season, week) : new Map();
    const rest = (p, history) => {
        const scores = (history && history[p.id]) || [];
        const actual = typeof p.actual === 'number' ? p.actual : null;
        const shareLeft = actual === null ? 1 : (p.shareLeft || 0);
        if (actual !== null && shareLeft <= 0) return { id: p.id, pos: p.pos, team: p.team, mean: 0, sd: 0 };
        const prof = getPlayerVarianceProfile(scores, { pos: p.pos, projectedMean: p.projected, actualScore: actual, shareLeft });
        const mean = (Number(prof.mean) || 0) - (actual || 0), sd = Number(prof.stdDev) || 0;
        return { id: p.id, pos: p.pos, team: p.team, mean: isFinite(mean) ? Math.max(mean, 0) : 0, sd: isFinite(sd) ? Math.max(sd, 0) : 0 };
    };
    for (const m of matchups) {
        const history = histories.get(m.score) || null;
        out.set(m.key, { mine: m.mine.map(p => rest(p, history)), theirs: m.theirs.map(p => rest(p, history)) });
    }
    return out;
}
