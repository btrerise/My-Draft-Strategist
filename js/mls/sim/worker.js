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
 * (this classic worker can't import it); tests/unit/scoreShape.test.mjs checks they agree. A QB's
 * z and E are tied to his own receivers' first (linkQbs, below).
 */
const SKEW_SHARE = 0.7;
const SKEW_A = Math.sqrt(1 - SKEW_SHARE * SKEW_SHARE);
function randomExponential() {
    let u = 0;
    while (u === 0) u = Math.random();
    return -Math.log(u);
}
function drawScore(p, z, e) {
    const floor = typeof p.floorAt === 'number' ? p.floorAt : 0;
    const x = p.mean > floor ? SKEW_A * z + SKEW_SHARE * (e - 1) : z;
    return Math.max(floor, p.mean + p.stdDev * x);
}

// How strongly a QB's score moves with each of his own NFL team's WRs and TEs on the same roster (improvements Q4e). Game
// script moves a passing game together, but his receivers split the targets, so they aren't linked to each other. Nor is
// anyone else: RBs, K and DEF, or players on the other roster. This is stats.js's QB_LINK, qbLinks and linkQbs
// (measured figures and the reasoning there), copied because this classic worker can't import;
// tests/unit/qbLinks.test.mjs checks they agree.
const QB_LINK = { WR: 0.32, TE: 0.27 };

function qbLinks(players) {
    const out = [];
    players.forEach((q, qb) => {
        if (q.pos !== 'QB' || !q.team) return;
        const to = [];
        players.forEach((p, i) => { if (p.team === q.team && (p.pos === 'WR' || p.pos === 'TE')) to.push([i, QB_LINK[p.pos]]); });
        if (!to.length) return;
        const squares = to.reduce((t, [, r]) => t + r * r, 0);
        const eShare = Math.min(1, 1 / to.reduce((t, [, r]) => t + r, 0));
        const zShare = Math.min((1 - SKEW_SHARE * SKEW_SHARE * eShare) / (SKEW_A * SKEW_A), 1 / Math.sqrt(squares));
        out.push({ qb, to, zShare, eShare, own: Math.sqrt(Math.max(0, 1 - zShare * zShare * squares)) });
    });
    return out;
}

function linkQbs(links, z, e, random) {
    for (const { qb, to, zShare, eShare, own } of links) {
        let sum = own * z[qb], u = random();
        for (const [i, r] of to) {
            sum += zShare * r * z[i];
            if (u >= 0 && u < eShare * r) e[qb] = e[i];
            u -= eShare * r;
        }
        z[qb] = sum;
    }
}

/**
 * Draws one simulated week for an entire team: every player's own z and e, each QB's tied to his receivers' (links:
 * qbLinks, built once per run), then score = drawScore(player, z, e). Every z stays a standard normal and every e an
 * exponential with mean 1, so each player keeps the mean and spread getPlayerVarianceProfile gave him.
 *
 * A locked-in player (stdDev === 0, from getPlayerVarianceProfile's actualScore handling in sim/stats.js -- his real
 * game is over) resolves to exactly his real score whatever he's linked to. Players of one NFL team share a kickoff, so
 * a QB and his receivers lock together.
 */
function simulateTeamScore(players, links, z, e) {
    for (let i = 0; i < players.length; i++) {
        z[i] = randomNormal();
        e[i] = randomExponential();
    }
    linkQbs(links, z, e, Math.random);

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

        const score = drawScore(p, z[i], e[i]);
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

    // Built once per run, not per iteration: who's linked never changes, only the draws do.
    const links1 = qbLinks(team1), links2 = qbLinks(team2);
    const size = Math.max(team1.length, team2.length);
    const z = new Array(size), e2 = new Array(size);

    let team1Wins = 0;
    let team2Wins = 0;
    let ties = 0;

    // The Monte Carlo Loop
    for (let i = 0; i < iterations; i++) {
        const currentTeam1Score = simulateTeamScore(team1, links1, z, e2);
        const currentTeam2Score = simulateTeamScore(team2, links2, z, e2);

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