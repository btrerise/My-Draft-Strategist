// worker.js

/**
 * Standard Normal variate using the Box-Muller transform.
 * This generates a random number that perfectly mimics a bell curve (normal distribution).
 */
function randomNormal() {
    let u = 0, v = 0;
    while (u === 0) u = Math.random(); 
    while (v === 0) v = Math.random();
    return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

/**
 * One player's simulated score from a standard normal z (improvements Q4a): an ex-Gaussian with his profile's mean and
 * spread, mean + stdDev * (a*z + b*(E - 1)), E an exponential with mean 1 drawn here, b = SKEW_SHARE, a = sqrt(1 - b^2),
 * clipped at his floor (0, or his points so far mid-game: floorAt) so nobody simulates to -15. Real scores have a fat
 * right tail (3+ spreads over projection 2.65% of the time; a normal curve allows 0.13%), so with one or two players
 * left a normal draw was too sure; the normal part keeps real duds possible. A player whose mean isn't above his floor
 * (a projection of 0 or less) keeps the plain normal draw. The same shape as sim/stats.js's scoreShape / drawScore
 * (this classic worker can't import it); tests/unit/scoreShape.test.mjs checks they agree. z still carries the
 * QB-stack link; E is each player's own.
 */
const SKEW_SHARE = 0.7;
const SKEW_A = Math.sqrt(1 - SKEW_SHARE * SKEW_SHARE);
function randomExponential() {
    let u = 0;
    while (u === 0) u = Math.random();
    return -Math.log(u);
}
function drawScore(p, z, e = randomExponential()) {
    const floor = typeof p.floorAt === 'number' ? p.floorAt : 0;
    const x = p.mean > floor ? SKEW_A * z + SKEW_SHARE * (e - 1) : z;
    return Math.max(floor, p.mean + p.stdDev * x);
}

// How strongly a QB's simulated score and his own real-NFL-team pass-catchers' simulated
// scores move together within the same iteration. Game script (a shootout inflates the whole
// passing game at once; a run-heavy blowout suppresses it) moves a QB and his WRs/TEs
// together, not independently -- drawing every player fully independently (the previous
// behavior) understated exactly the scenario "stacking" is built around: a QB and his WR
// both having a big (or both having a quiet) week at the same time. This is one flat
// correlation applied to every QB+pass-catcher pair on the same real team, rather than a
// figure weighted by each player's target share -- a reasonable first pass without target-
// share data this app doesn't currently track. One tunable constant, same pattern as other
// single-number estimates elsewhere in this app (e.g. the waiver-adjustment tiering in js/mls/trade/waiverValue.js).
const QB_STACK_CORRELATION = 0.35;

/**
 * Groups one team's players into "stacks": players sharing the same real NFL team (via each
 * player's own .team field) where the group includes a QB and at least one WR/TE. Only
 * QB+pass-catcher pairs correlate -- not RB (a run-heavy day for the offense doesn't reliably
 * move with the passing game's output the way a WR/TE's usage does) and not K/DEF -- and only
 * within one fantasy roster, since there's no fantasy-relevant correlation between two
 * DIFFERENT fantasy teams' players. Returns { realTeamAbbr: [player indices] }, restricted to
 * groups of 2+ that actually contain both a QB and a pass-catcher; every other player index
 * (including a QB with no rostered pass-catcher, or vice versa) draws fully independently,
 * exactly as before this existed.
 */
function buildStackGroups(players) {
    const byTeam = {};
    players.forEach((p, idx) => {
        if (!p.team) return;
        if (p.pos !== 'QB' && p.pos !== 'WR' && p.pos !== 'TE') return;
        if (!byTeam[p.team]) byTeam[p.team] = [];
        byTeam[p.team].push(idx);
    });

    const groups = {};
    Object.keys(byTeam).forEach(team => {
        const idxs = byTeam[team];
        const hasQb = idxs.some(i => players[i].pos === 'QB');
        const hasPassCatcher = idxs.some(i => players[i].pos === 'WR' || players[i].pos === 'TE');
        if (idxs.length >= 2 && hasQb && hasPassCatcher) groups[team] = idxs;
    });
    return groups;
}

/**
 * Draws one simulated week for an entire team: every stack group (see buildStackGroups)
 * shares one draw of a standard normal "shared factor" per iteration, and each member's z
 * blends that shared factor with their own individual one -- z = sqrt(rho)*Zshared + sqrt(1-rho)*Zown,
 * then score = drawScore(player, z). z is still a standard normal (Var of the blend is rho+(1-rho)=1),
 * so each player's own mean/stdDev stays what getPlayerVarianceProfile computed for them, while
 * pairs who share the same Zshared move together (correlation rho between their z's) -- including two pass-catchers on the same stack with each other, not just each of
 * them with the QB, which matches how a real shared game-script factor would actually behave.
 * Everyone outside a stack group draws an independent z.
 *
 * A locked-in player (stdDev === 0, from getPlayerVarianceProfile's actualScore handling in
 * sim/stats.js -- their real game has already happened this week) falls out of this
 * naturally: stdDev multiplies whatever shared+individual factor they'd have drawn, so at 0
 * it always resolves to exactly their real score regardless of whether they're in a stack.
 * That also means a same-team stack can never end up half-locked, half-simulated -- every
 * player on one real NFL team shares the same kickoff, so they lock together too.
 */
function simulateTeamScore(players, stackGroups) {
    const sharedShocks = new Array(players.length).fill(null);

    Object.values(stackGroups).forEach(idxs => {
        const zShared = randomNormal();
        idxs.forEach(i => { sharedShocks[i] = zShared; });
    });

    let total = 0;
    for (let i = 0; i < players.length; i++) {
        const p = players[i];

        // A locked-in player (stdDev === 0, an actual already-played result -- see
        // getPlayerVarianceProfile's actualScore handling in sim/stats.js) is a real
        // recorded fact, not a random draw, so it's added as-is with no floor: a real game
        // can legitimately produce a negative fantasy score (a lost fumble, a pick-six, an
        // injury-shortened outing with more penalty than production), and clamping that up to
        // 0 would silently overwrite a true result with a wrong one. The 0-floor in drawScore exists
        // specifically to keep an unbounded SIMULATED draw from wandering into an unrealistic
        // deep negative -- it was never meant to apply to a number that already happened.
        if (p.stdDev === 0) {
            total += p.mean;
            continue;
        }

        const z = sharedShocks[i] !== null
            ? Math.sqrt(QB_STACK_CORRELATION) * sharedShocks[i] + Math.sqrt(1 - QB_STACK_CORRELATION) * randomNormal()
            : randomNormal();
        const score = drawScore(p, z); // drawn either way, so the stack's draws line up whether or not he plays
        // Questionable / Doubtful (improvements Q4b): p.playP is his chance to play (sim/stats.js playChance); a run
        // where he doesn't, he scores 0.
        if (typeof p.playP === 'number' && p.playP < 1 && Math.random() >= p.playP) continue;
        total += score;
    }
    return total;
}

// Listen for messages from the main UI thread
self.onmessage = function(e) {
    // Expecting payload: { team1: [{mean, stdDev, pos, team}], team2: [...], iterations: 10000 }
    const { team1, team2, iterations = 10000, fallbackCount = 0, projectionCount = 0, actualCount = 0 } = e.data;

    // Built once per run, not per iteration -- which real-team groups qualify as a stack
    // never changes across iterations, only the random draws inside them do.
    const team1Stacks = buildStackGroups(team1);
    const team2Stacks = buildStackGroups(team2);

    let team1Wins = 0;
    let team2Wins = 0;
    let ties = 0;

    // The Monte Carlo Loop
    for (let i = 0; i < iterations; i++) {
        const currentTeam1Score = simulateTeamScore(team1, team1Stacks);
        const currentTeam2Score = simulateTeamScore(team2, team2Stacks);

        // Tally the winner of this specific simulation
        if (currentTeam1Score > currentTeam2Score) {
            team1Wins++;
        } else if (currentTeam2Score > currentTeam1Score) {
            team2Wins++;
        } else {
            ties++;
        }
    }

    // Calculate final win probabilities
    const team1WinProb = ((team1Wins / iterations) * 100).toFixed(2);
    const team2WinProb = ((team2Wins / iterations) * 100).toFixed(2);
    
    // Post the final compiled stats back to the main UI thread
    self.postMessage({
        team1WinProb: Number(team1WinProb),
        team2WinProb: Number(team2WinProb),
        ties,
        iterations,
        fallbackCount,
        projectionCount,
        actualCount
    });
};