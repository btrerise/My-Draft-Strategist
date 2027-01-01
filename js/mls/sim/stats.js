// js/mls/sim/stats.js (lineup/statsEngine.js until refactor chunk 3F)

/**
 * Calculates the mean (average) of an array of weekly scores.
 */
export const calculateMean = (scores) => {
    if (!scores || scores.length === 0) return 0;
    const sum = scores.reduce((acc, val) => acc + val, 0);
    return sum / scores.length;
};

/**
 * Calculates the sample standard deviation (variance).
 * The higher the number, the more volatile (boom/bust) the player is.
 */
export const calculateStandardDeviation = (scores) => {
    // We need at least 2 games played to calculate variance
    if (!scores || scores.length < 2) return 0;
    
    const mean = calculateMean(scores);
    
    // 1. Find the difference between each score and the mean, then square it
    const squareDiffs = scores.map(score => {
        const diff = score - mean;
        return diff * diff;
    });
    
    // 2. Find the average of those squared differences (using length - 1 for a sample)
    const sumOfSquaredDiffs = squareDiffs.reduce((acc, val) => acc + val, 0);
    const variance = sumOfSquaredDiffs / (scores.length - 1); 
    
    // 3. The standard deviation is the square root of the variance
    return Math.sqrt(variance);
};

// --- ANALYTICAL HELPERS FOR THE SIMULATOR'S SCORE SHAPE ---
// worker.js's Monte Carlo loop draws each player's score from the shape below (scoreShape). The functions here answer
// questions about that *same* distribution analytically rather than running a second, separate simulation -- so "boom
// rate" and "bench beats starter" percentages are consistent with what the worker's simulation converges to, not a
// competing estimate.

// Abramowitz & Stegun 7.1.26 approximation of the error function (max error ~1.5e-7) --
// there's no built-in erf/normal-CDF in JS, and this is the standard, well-documented
// approximation for it rather than a home-grown one.
function erf(x) {
    const sign = x < 0 ? -1 : 1;
    x = Math.abs(x);
    const a1 = 0.254829592, a2 = -0.284496736, a3 = 1.421413741, a4 = -1.453152027, a5 = 1.061405429, p = 0.3275911;
    const t = 1 / (1 + p * x);
    const y = 1 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-x * x);
    return sign * y;
}

/** Standard normal CDF: P(Z <= z) for Z ~ Normal(0, 1). */
export function standardNormalCDF(z) {
    return 0.5 * (1 + erf(z / Math.SQRT2));
}

// Acklam's rational approximation of the inverse normal CDF (relative error ~1.2e-9).
const ICDF_A = [-3.969683028665376e+01, 2.209460984245205e+02, -2.759285104469687e+02, 1.383577518672690e+02, -3.066479806614716e+01, 2.506628277459239e+00];
const ICDF_B = [-5.447609879822406e+01, 1.615858368580409e+02, -1.556989798598866e+02, 6.680131188771972e+01, -1.328068155288572e+01];
const ICDF_C = [-7.784894002430293e-03, -3.223964580411365e-01, -2.400758277161838e+00, -2.549732539343734e+00, 4.374664141464968e+00, 2.938163982698783e+00];
const ICDF_D = [7.784695709041462e-03, 3.224671290700398e-01, 2.445134137142996e+00, 3.754408661907416e+00];
/** Inverse standard normal CDF: the z with P(Z <= z) = u, for 0 < u < 1. */
export function inverseStandardNormalCDF(u) {
    const [a, b, c, d] = [ICDF_A, ICDF_B, ICDF_C, ICDF_D];
    if (u < 0.02425) {
        const q = Math.sqrt(-2 * Math.log(u));
        return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
    }
    if (u > 1 - 0.02425) return -inverseStandardNormalCDF(1 - u);
    const q = u - 0.5, r = q * q;
    return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}

// --- THE SHAPE OF ONE PLAYER'S SCORE (improvements Q4a) ---
// Real weekly scores have a fat right tail: Q4's backtest (docs/improvements/simulator.md) saw 3+ spreads over
// projection 2.65% of the time, where a normal curve allows 0.13%, so late in the week, with one or two players left,
// a normal draw was too sure (4 of 598 Monday "99%" calls lost). Each player's score is now an ex-Gaussian with the
// same mean and spread as before: mean + stdDev * (a*Z + b*(E - 1)), Z a standard normal, E an exponential with mean 1,
// b = SKEW_SHARE and a = sqrt(1 - b^2), clipped at his floor (0, or his points so far mid-game) as before. The normal
// part keeps the left tail real (a week under a quarter of the projection: 11.5% seen, 9.1% here, 10.4% normal); the
// exponential part is the big game. Backtest (owner's 13 leagues, weeks 2-12 of 2026): Monday's wrong "99%" calls
// 4 -> 0, kickoff unchanged, each player's own score predicted better than the normal (or a lognormal, the first
// choice, which lost the left tail). Owner's choice, 2026-12-07. A player whose mean isn't above his floor (a
// projection of 0 or less) keeps the old normal draw. sim/worker.js keeps its own copy of the draw (a classic worker
// can't import); tests/unit/scoreShape.test.mjs checks the two agree.
export const SKEW_SHARE = 0.7;
const SKEW_A = Math.sqrt(1 - SKEW_SHARE * SKEW_SHARE);

// log P(Z <= w) with good relative accuracy far into the tails (Numerical Recipes' erfc, fractional error < 1.2e-7):
// the ex-Gaussian's CDF multiplies a large exponential by a tiny normal tail, where the A&S erf above loses its digits.
function logNormalCDF(w) {
    const z = Math.abs(w) / Math.SQRT2, t = 1 / (1 + 0.5 * z);
    const logErfc = Math.log(t) - z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806
        + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277))))))));
    return w <= 0 ? Math.log(0.5) + logErfc : Math.log1p(-0.5 * Math.exp(logErfc));
}

/**
 * profile: { mean, stdDev, floorAt? } -> { kind: 'fixed' | 'exgauss' | 'normal', floor, mean, stdDev }.
 * exgauss: score = max(floor, mean + stdDev * (a*Z + b*(E - 1))); normal: score = max(floor, mean + stdDev * Z).
 */
export function scoreShape({ mean, stdDev, floorAt } = {}) {
    const floor = typeof floorAt === 'number' ? floorAt : 0;
    if (!(stdDev > 0)) return { kind: 'fixed', value: mean };
    return { kind: mean > floor ? 'exgauss' : 'normal', floor, mean, stdDev };
}

/** One score from a shape, given a standard normal z and an exponential e (mean 1; the normal shape ignores it). */
export function drawScore(shape, z, e = 1) {
    if (shape.kind === 'fixed') return shape.value;
    const x = shape.kind === 'exgauss' ? SKEW_A * z + SKEW_SHARE * (e - 1) : z;
    return Math.max(shape.floor, shape.mean + shape.stdDev * x);
}

/** P(score <= x). */
export function scoreCDF(shape, x) {
    if (shape.kind === 'fixed') return x >= shape.value ? 1 : 0;
    if (x < shape.floor) return 0;
    const q = (x - shape.mean) / shape.stdDev;
    if (shape.kind === 'normal') return standardNormalCDF(q);
    // P(a*Z + b*E <= y) = Phi(y/a) - exp(-y/b + a^2/(2b^2)) * Phi(y/a - a/b), y = q + b.
    const a = SKEW_A, b = SKEW_SHARE, y = q + b;
    const p = Math.exp(logNormalCDF(y / a)) - Math.exp(-y / b + (a * a) / (2 * b * b) + logNormalCDF(y / a - a / b));
    return Math.min(1, Math.max(0, p));
}

/** The score at quantile u (0 < u < 1), by bisection on scoreCDF. */
export function scoreQuantile(shape, u) {
    if (shape.kind === 'fixed') return shape.value;
    if (shape.kind === 'normal') return Math.max(shape.floor, shape.mean + shape.stdDev * inverseStandardNormalCDF(u));
    if (scoreCDF(shape, shape.floor) >= u) return shape.floor;
    let lo = shape.floor, hi = shape.mean + 40 * shape.stdDev;
    for (let i = 0; i < 60; i++) {
        const mid = (lo + hi) / 2;
        if (scoreCDF(shape, mid) < u) lo = mid; else hi = mid;
    }
    return (lo + hi) / 2;
}

// --- A QB AND HIS OWN RECEIVERS (improvements Q4e) ---
// How strongly a QB's score moves with each of his own NFL team's WRs and TEs, as measured: scored minus projected
// (PPR) over 2024, 2025 and weeks 2-16 of 2026, WR 0.32 +/- 0.03 (3,999 pairs), TE 0.27 +/- 0.05 (1,419). His
// receivers don't move with each other (WR-WR -0.02, WR-TE -0.01: they split the targets), nor do RBs with either.
// So the QB is built from his receivers, never the other way round: each receiver draws his own z and e (scoreShape),
// and the QB takes a share of every receiver's z, and now and then one receiver's whole big game (his e). Both parts
// carry the link, so the scores themselves correlate at these figures; before, one shared factor of 0.35 sat in the
// normal part alone, which left QB-WR near 0.18 and gave two WRs the same 0.18. Every player keeps his own mean,
// spread and curve. sim/worker.js keeps its own copy (a classic worker can't import); tests/unit/qbLinks.test.mjs
// checks they agree. How it was measured: docs/improvements/simulator.md, section 6.
export const QB_LINK = { WR: 0.32, TE: 0.27 };

/**
 * players: [{ pos, team }]: both sides of a matchup (the Final Window: every live player; the playoff chances: one team). Returns [{ qb: index,
 * to: [[receiver's index, link], ...], zShare, eShare, own }], one per QB with a WR or TE of his own NFL team there; own is
 * the part of his z that stays his. zShare and eShare are 1 up to three receivers. More would claim more than all of his
 * big games, so each gets less of his e and more of his z, for the same link; from about six (only across many leagues
 * at once) his z runs out too and the links ease a little.
 */
export function qbLinks(players) {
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

/** Ties each QB's own z and e to his receivers' (links from qbLinks), in place. random() is called once per QB. */
export function linkQbs(links, z, e, random) {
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

// --- A PLAYER'S RANGE (improvements Q4f) ---
// The range the Simulator shows for a player (his rows, Look Up a Specific Player) is the middle two-thirds of the
// curve he's drawn from: the 16th to 84th percentiles of scoreShape, so 2 weeks in 3 land in it. On a normal curve
// that is exactly his mean plus and minus one spread (RANGE_LOW is P(Z <= -1)), the range shown before Q4a skewed the
// draws; on the skewed curve it sits a little lower and reaches a little further up, as the draws do. Owner's choice
// (2026-12-12): 16th-84th over 10th-90th. Closed form from the same parameters, not from the runs, so the rows match
// before the run finishes. A player on the normal fallback (a mean at or under his floor) keeps a symmetric range, and
// nobody's low end goes under his floor (0, or his points so far while his game is on).
export const RANGE_LOW = standardNormalCDF(-1);
export const RANGE_HIGH = 1 - RANGE_LOW;

/** profile: { mean, stdDev, floorAt? } -> { floor, ceiling }: his 16th and 84th percentiles, to 2 decimals. */
export function playerRange(profile) {
    const shape = scoreShape(profile);
    const r2 = (x) => Number(x.toFixed(2));
    return { floor: r2(scoreQuantile(shape, RANGE_LOW)), ceiling: r2(scoreQuantile(shape, RANGE_HIGH)) };
}

// Absolute, position-specific point thresholds for Boom/Bust, matching a commonly-used FF
// boom/bust framework rather than a threshold derived from each player's own average. This
// means "boom" is the same real accomplishment (e.g. 20+ points from a WR) whether it's your
// league's elite WR1 or your flex-streaming WR3 -- a relative-to-self threshold would instead
// call a bench player's mediocre-but-above-their-own-average week a "boom," which isn't how
// anyone actually uses the term. K and DEF aren't part of that published framework, so those
// two positions fall back to the relative-to-mean approach below rather than a fabricated
// absolute number with no source behind it. These are applied as published, without any
// per-scoring-format rescaling -- introducing our own scaling guess for half-PPR/standard
// leagues would turn "the recognized standard" into "our modified version of it."
const POSITION_BOOM_BUST_THRESHOLDS = {
    QB: { boom: 24, bust: 12 },
    RB: { boom: 20, bust: 7 },
    WR: { boom: 20, bust: 7.5 },
    TE: { boom: 15, bust: 5.5 }
};

// Boom/bust thresholds for positions outside that framework (K, DEF) are defined relative to
// the player's OWN mean (half of it for bust, 1.5x for boom) rather than a fixed point total,
// so they mean the same thing for a low-scoring kicker as for a high-scoring one.
const DEFAULT_BUST_MULTIPLIER = 0.5;
const DEFAULT_BOOM_MULTIPLIER = 1.5;

// The mean those multipliers apply to never goes below this many points (refactor 9B). Without it,
// a defense averaging below zero had its bust line above its boom line, so one week counted as both,
// and an average near zero squeezed the two lines together (an average of 1 put them at 0.5 and 1.5).
// 4 sits below every kicker's and all but one defense's 2025 season average (Sleeper default
// scoring), so normal kickers and defenses keep their own relative lines; the owner chose it in 9B.
const RELATIVE_LINE_FLOOR = 4;

// Once the season has genuinely progressed, a player's own current-season games are a more
// honest read on their role right now than anything blended in from last year -- last year's
// box scores describe a different opportunity than a player might have today (a bigger role,
// a coaching change, etc.), and Boom/Bust's whole premise is "how does this player perform
// under their CURRENT circumstances." This is a week-based gate rather than a per-player
// exception someone has to remember to revisit: once currentWeek reaches this value, weeks 1
// through (MIN_WEEK_FOR_CURRENT_SEASON_ONLY - 1) are complete, i.e. "4 weeks of current-season
// data" per week 5. Below this, or for any player who individually still hasn't cleared
// MIN_RELIABLE_GAMES on current-season games alone (a bye-heavy or injury-shortened stretch),
// Boom/Bust falls back to blended data -- prior season isn't thrown out, just demoted to a
// fallback rather than trusted as a primary signal once something better exists.
const MIN_WEEK_FOR_CURRENT_SEASON_ONLY = 5;

// A score exactly on a line counts. The published thresholds read as "20+ points", so a score on the
// line is a boom (or a bust) there (refactor 9A; before it, exactly 20 was not a boom). K/DEF lines
// count the same way since 9B: RELATIVE_LINE_FLOOR keeps them at least 2 and 6, so they can't meet.
// (Before the floor, a player with no data had both lines at 0, which is why 9A kept them strict.)
function thresholdTests(bustThreshold, boomThreshold) {
    return { isBust: s => s <= bustThreshold, isBoom: s => s >= boomThreshold };
}

function computeEmpiricalBoomBust(scores, bustThreshold, boomThreshold, meta) {
    const n = scores.length;
    const { isBust, isBoom } = thresholdTests(bustThreshold, boomThreshold);
    const bustCount = scores.filter(isBust).length;
    const boomCount = scores.filter(isBoom).length;
    return {
        bustRate: Number((bustCount / n * 100).toFixed(1)),
        boomRate: Number((boomCount / n * 100).toFixed(1)),
        bustThreshold: Number(bustThreshold.toFixed(2)),
        boomThreshold: Number(boomThreshold.toFixed(2)),
        ...meta
    };
}

function computeModelBoomBust({ mean, stdDev, floorAt }, bustThreshold, boomThreshold, meta) {
    // A 0 stdDev means the "distribution" is a single fixed point at mean -- it's either
    // always or never past a threshold, never sometimes, so the CDF math below (which
    // takes a spread) doesn't apply. The CDF itself doesn't care whether the line counts:
    // a single exact value has probability 0.
    if (stdDev === 0) {
        const { isBust, isBoom } = thresholdTests(bustThreshold, boomThreshold);
        return {
            bustRate: isBust(mean) ? 100 : 0,
            boomRate: isBoom(mean) ? 100 : 0,
            bustThreshold: Number(bustThreshold.toFixed(2)),
            boomThreshold: Number(boomThreshold.toFixed(2)),
            ...meta
        };
    }
    const shape = scoreShape({ mean, stdDev, floorAt });
    const bustRate = scoreCDF(shape, bustThreshold) * 100;
    const boomRate = (1 - scoreCDF(shape, boomThreshold)) * 100;
    return {
        bustRate: Number(bustRate.toFixed(1)),
        boomRate: Number(boomRate.toFixed(1)),
        bustThreshold: Number(bustThreshold.toFixed(2)),
        boomThreshold: Number(boomThreshold.toFixed(2)),
        ...meta
    };
}

/**
 * Given a player's variance profile and their actual weekly scores, returns how often (as a
 * %) they scored at or below a "bust" threshold or at or above a "boom" threshold (see
 * thresholdTests). Thresholds come from
 * POSITION_BOOM_BUST_THRESHOLDS when the player's position is in that table; otherwise (K,
 * DEF) they're derived from the player's own mean instead, or RELATIVE_LINE_FLOOR when the mean is
 * lower (see that table's comment).
 *
 * Which DATA answers the question is a tiered fallback, evaluated fresh on every call so
 * there's nothing to remember to come back and change later:
 *   1. A Sleeper projection (profile.usingProjection) already encodes "this player's
 *      situation is different now" -- role change, coaching change, opportunity shift --
 *      better than any of our own counting could, so Boom/Bust is computed from the model
 *      (mean/stdDev through scoreShape, the Simulator's own curve) to stay consistent with that same corrected mean,
 *      rather than re-litigating it against old box scores.
 *   2. Without a projection, once the season has matured (see MIN_WEEK_FOR_CURRENT_SEASON_ONLY)
 *      AND this specific player has enough of their own current-season games, Boom/Bust is
 *      counted directly from THIS season's games only.
 *   3. Otherwise, blended current+prior-season data (today's/early-season default) -- counted
 *      empirically whenever there's enough combined sample, since real fantasy scoring isn't
 *      symmetric (floored at 0, can spike well past 2x), which a player's own game log
 *      captures better than any fitted curve.
 *   4. If even blended data doesn't clear the bar, the model estimate, flagged
 *      isEstimated to match getPlayerVarianceProfile's own usedFallback marker.
 *
 * @param {{mean: number, stdDev: number, pos: string, usingProjection?: boolean}} profile
 * @param {Array<number>} weeklyScores - blended current+prior-season scores (tier 3/4 input)
 * @param {Object} [options]
 * @param {Array<number>} [options.currentSeasonScores] - this season's games only (tier 2 input)
 * @param {number} [options.currentWeek] - the current NFL week, used for the tier 2 gate
 * @param {number} [options.bustMultiplier=0.5] - K/DEF-only bust threshold, as a fraction of max(mean, RELATIVE_LINE_FLOOR)
 * @param {number} [options.boomMultiplier=1.5] - K/DEF-only boom threshold, as a multiple of max(mean, RELATIVE_LINE_FLOOR)
 */
export function getBoomBustRates(profile, weeklyScores, options = {}) {
    const {
        bustMultiplier = DEFAULT_BUST_MULTIPLIER, boomMultiplier = DEFAULT_BOOM_MULTIPLIER,
        currentSeasonScores = null, currentWeek = null
    } = options;
    const { mean, stdDev, pos, usingProjection, isActual } = profile;

    // Once a player has actually played, "how often would they bust/boom" isn't a forward
    // projection anymore -- it already happened, once, for real. None of the four tiers below
    // are meaningful questions to ask about a fixed, already-known result, so this skips them
    // entirely rather than computing a number that would look like a probability but isn't one.
    if (isActual) {
        return { bustRate: null, boomRate: null, bustThreshold: null, boomThreshold: null, isEstimated: false, tier: 'actual' };
    }

    const positionThresholds = POSITION_BOOM_BUST_THRESHOLDS[pos];
    const lineBase = Math.max(mean, RELATIVE_LINE_FLOOR);
    const bustThreshold = positionThresholds ? positionThresholds.bust : lineBase * bustMultiplier;
    const boomThreshold = positionThresholds ? positionThresholds.boom : lineBase * boomMultiplier;

    // Tier 1: projection-driven mean -- stay consistent with it rather than counting old games.
    if (usingProjection) {
        return computeModelBoomBust(profile, bustThreshold, boomThreshold, { isEstimated: false, tier: 'projection' });
    }

    // Tier 2: season has matured AND this player individually has enough current-season games.
    const seasonHasMatured = typeof currentWeek === 'number' && currentWeek >= MIN_WEEK_FOR_CURRENT_SEASON_ONLY;
    const hasEnoughCurrentSeasonGames = Array.isArray(currentSeasonScores) && currentSeasonScores.length >= MIN_RELIABLE_GAMES;
    if (seasonHasMatured && hasEnoughCurrentSeasonGames) {
        return computeEmpiricalBoomBust(currentSeasonScores, bustThreshold, boomThreshold, { isEstimated: false, tier: 'current-season' });
    }

    // Tier 3: blended current+prior-season data, same as before this tiering existed.
    if (weeklyScores && weeklyScores.length >= MIN_RELIABLE_GAMES) {
        return computeEmpiricalBoomBust(weeklyScores, bustThreshold, boomThreshold, { isEstimated: false, tier: 'blended' });
    }

    // Tier 4: not even blended data clears the bar.
    return computeModelBoomBust(profile, bustThreshold, boomThreshold, { isEstimated: true, tier: 'model-fallback' });
}

// Steps getProbabilityBeats adds up over: 2,000 moved 47 of 3,000 random pairs by 0.1-0.2 points and took 4x as long.
const BEATS_STEPS = 500;

// P(A > B) + half of P(A = B), A and B independent and both drawn: B's CDF averaged over A's distribution on a grid of
// scores from the lower floor to well past both tails. Only the floors can tie (the clipped draws pile up there).
function beatsOnGrid(a, b) {
    const lo = Math.min(a.floor, b.floor);
    const hi = Math.max(a.mean, b.mean) + 15 * Math.max(a.stdDev, b.stdDev);
    const step = (hi - lo) / BEATS_STEPS;
    let prev = scoreCDF(a, lo);
    let p = prev * scoreCDF(b, lo) * 0.5;
    for (let i = 1; i <= BEATS_STEPS; i++) {
        const x = lo + i * step, cur = scoreCDF(a, x);
        p += (cur - prev) * scoreCDF(b, x - step / 2);
        prev = cur;
    }
    return p;
}

/**
 * P(player A outscores player B in a given week), each drawn independently from the Simulator's own shape (scoreShape)
 * -- the same independence the worker's team-vs-team simulation assumes for players not linked to a QB. Two skewed
 * curves have no closed-form difference, so this adds it up on a grid (beatsOnGrid), both ways round; the mean of the
 * two keeps P(A > B) + P(B > A) at exactly 100. A player with no spread is one fixed score, answered exactly from the
 * other's CDF.
 * A profile with a `playP` below 1 (Questionable / Doubtful until settled, improvements Q4b) plays with that chance and
 * otherwise scores 0, as the worker draws him; a 0-0 is a tie.
 * @param {{mean: number, stdDev: number, floorAt?: number, playP?: number}} profileA
 * @param {{mean: number, stdDev: number, floorAt?: number, playP?: number}} profileB
 * @returns {number} probability (0-100) that A outscores B
 */
export function getProbabilityBeats(profileA, profileB) {
    const pa = chanceOf(profileA), pb = chanceOf(profileB);
    if (pa === 1 && pb === 1) return Number((beatsPlaying(profileA, profileB) * 100).toFixed(1));
    const a = scoreShape(profileA), b = scoreShape(profileB);
    // P(a score beats 0, a tie counting half): his score is above 0, or exactly 0 (the clipped pile at the floor).
    const overZero = (s) => (s.kind === 'fixed' ? (s.value > 0 ? 1 : (s.value < 0 ? 0 : 0.5)) : 1 - scoreCDF(s, 0) + 0.5 * (scoreCDF(s, 0) - scoreCDF(s, -1e-9)));
    const p = pa * pb * beatsPlaying(profileA, profileB)
        + pa * (1 - pb) * overZero(a)
        + (1 - pa) * pb * (1 - overZero(b))
        + (1 - pa) * (1 - pb) * 0.5;
    return Number((p * 100).toFixed(1));
}
const chanceOf = (prof) => (prof && prof.playP > 0 && prof.playP < 1 ? prof.playP : 1);

// P(A > B) for two players who both play, 0-1.
function beatsPlaying(profileA, profileB) {
    const a = scoreShape(profileA), b = scoreShape(profileB);
    let p;
    if (a.kind === 'fixed' && b.kind === 'fixed') {
        p = a.value > b.value ? 1 : (a.value < b.value ? 0 : 0.5); // exact tie, no variance on either side
    } else if (b.kind === 'fixed') {
        p = 1 - scoreCDF(a, b.value);
    } else if (a.kind === 'fixed') {
        p = scoreCDF(b, a.value);
    } else {
        p = (beatsOnGrid(a, b) + 1 - beatsOnGrid(b, a)) / 2;
    }
    return p;
}

// A single game (or even two) can't produce a statistically meaningful standard deviation --
// calculateStandardDeviation correctly returns 0 for those cases, but feeding a 0 stdDev into
// the Monte Carlo worker makes that player's simulated score *deterministic* (no randomNormal()
// contribution at all). Early in the season, when most/all players are in this position, that
// silently turns the whole "simulation" into a single fixed comparison of everyone's known
// score-to-date -- guaranteeing a 100/0 (or 0/100) result with zero ties, which is exactly what
// a small sample size produces but looks indistinguishable from a broken data pipeline.
//
// MIN_RELIABLE_GAMES/FALLBACK_CV give small samples a non-zero, honestly-labeled estimate
// instead: below the threshold, stdDev floors at (mean * FALLBACK_CV) -- 40% is a commonly-cited
// ballpark coefficient of variation for single-game fantasy scoring across skill positions, used
// here only as a floor, not a measurement (steadySpread then blends it). getPlayerVarianceProfile reports usedFallback so
// callers can label these players' ranges as estimated rather than implying it's the same rigor
// as a full-sample standard deviation.
// Exported so other modules (e.g. js/shared/api/sleeperStats.js's prior-season supplementation) use the
// exact same "is this sample big enough" threshold rather than a second hardcoded copy that
// could silently drift out of sync with this one.
export const MIN_RELIABLE_GAMES = 3;
export const FALLBACK_CV = 0.40;

// --- A STEADIER SPREAD (improvements Q4d) ---
// A spread from 3 to 15 of his own games is right on average but noisy one player at a time: a few alike weeks gave a
// starter a tiny one, and a bust chance under 5% that came true 13% of the time. So it's blended with the typical
// spread of a player projected like him, TYPICAL_BASE + TYPICAL_SHARE x his mean (from Q4's backtest), his own weighing
// n / (n + OWN_GAMES_WEIGHT) after n games. A WR's and a TE's typical spread is WIDER times that (Q4g): their real misses ran 3 to 20%
// past the spread the app gave, so bust chances read too low, and weighing a player's own games against 12 rather than 6 was truer at every
// position (simulator.md, section 8; owner's choice, 2026-12-31: everywhere the spread is used). Tested on the owner's 13 leagues (weeks 2-16 of 2026) and on 2023-2025, which
// played no part in choosing it: truer Boom/Bust and bench calls, win chances as accurate as before
// (docs/improvements/simulator.md, section 7). Owner's choice, 2026-12-31. Never more than TYPICAL_MAX x his mean: someone
// projected for 0.1 would otherwise score about a point in the runs, as they can't go under 0.
const TYPICAL_BASE = 2.5, TYPICAL_SHARE = 0.35, TYPICAL_MAX = 2, OWN_GAMES_WEIGHT = 12;
const WIDER = { WR: 1.3, TE: 1.3 };

/** own: the spread from his n games; mean: his projection or average; pos: his position. At a mean of 0 or less nothing is typical: his own stays. */
export function steadySpread(own, n, mean, pos) {
    if (!(mean > 0)) return own;
    const w = n / (n + OWN_GAMES_WEIGHT), typical = Math.min((WIDER[pos] || 1) * (TYPICAL_BASE + TYPICAL_SHARE * mean), TYPICAL_MAX * mean);
    return Math.sqrt(w * own * own + (1 - w) * typical * typical);
}

// The share of an NFL game still to play (0-1), from the scores feed status for it: 1 before kickoff, 0 once
// final, and in between from the quarter and the clock (four 15-minute quarters; at halftime, quarter 2 with 0:00
// left, so half). Overtime counts as what's left of its 10 minutes against a full game, half of them with no clock (R1).
// A game under way with no clock otherwise: half. Used by getPlayerVarianceProfile's shareLeft (improvements S21, round 12).
export function gameShareLeft(status) {
    const state = status && status.type && status.type.state;
    if (state === 'post') return 0;
    if (state !== 'in') return 1;
    const period = Number(status.period), clock = Number(status.clock);
    if (period > 4 && !(clock >= 0)) return 300 / 3600;
    if (!(period >= 1) || !(clock >= 0)) return 0.5;
    const seconds = period <= 4 ? (4 - period) * 900 + Math.min(clock, 900) : Math.min(clock, 600);
    return Math.min(Math.max(seconds / 3600, 0), 1);
}

// How long after the listed kickoff a game the feed still shows as not started counts as just started (F45). Sleeper
// flips it a few minutes late; past this, a 'pre' entry is a feed that stopped refreshing, not a game about to start.
export const PRE_GRACE_MS = 30 * 60 * 1000;

// The share left of a game whose kickoff time has passed, from the scores feed's entry for the team ({ state, left },
// scores.js) and its listed kickoff (ISO or ms): none once it's over, else the feed's share left. A game the clock says
// has started but the feed still shows as not started (Sleeper flips it a few minutes after the listed kickoff, and the
// app re-reads the feed at most every 2 minutes) has all of it left for PRE_GRACE_MS: before F45 only 'in' counted, so
// in those minutes every player in the 4 pm games read as Final on his 0 points in the Simulator (owner's report,
// 2026-12-20). After that, or with no entry (the feed didn't load and the kickoff is a saved one), the time since kickoff
// says about how much is left (R1: 0 made the chances near certain mid-game). No kickoff: 0, his points as they stand.
const GAME_MS = 195 * 60 * 1000; // about how long a game takes, kickoff to final whistle
export function shareLeftOf(game, kickoff = null, now = Date.now()) {
    if (game && game.state === 'post') return 0;
    if (game && game.state === 'in') return typeof game.left === 'number' ? Math.min(Math.max(game.left, 0), 1) : 0.5;
    const ms = kickoff == null ? NaN : new Date(kickoff).getTime();
    if (!Number.isFinite(ms) || now < ms) return 0;
    if (game && now - ms <= PRE_GRACE_MS) return 1;
    return Math.max(1 - (now - ms) / GAME_MS, 0);
}

/**
 * The share of players listed Questionable / Doubtful on the final injury report who then played (improvements Q4b):
 * about 71% and 7% (Footballguys, 2016-2025 reports; docs/improvements/simulator.md). Until his status is settled a
 * starter with one of these counts at that chance, else 0 points, in every run (the worker's `playP`).
 */
export const PLAY_RATES = { Q: 0.71, D: 0.07 };

/**
 * The chance a player plays, for the Simulator and the other places a week is simulated (This week's chances, S55's
 * live week). status: getShortInjuryStatus's code. His status is settled, so he counts in full (1), once his game has
 * kicked off (his points are real) or once Sleeper has no projection for him (it drops an inactive player's), and
 * for any other status. Q4b's rule; Out, IR and the like stay out (SIM_EXCLUDE_STATUSES).
 */
export function playChance(status, { projected = null, kickedOff = false } = {}) {
    if (kickedOff || typeof projected !== 'number') return 1;
    return Object.prototype.hasOwnProperty.call(PLAY_RATES, status) ? PLAY_RATES[status] : 1;
}

/**
 * The one rule for "can this player be simulated at all" (improvements Q4c), shared by the Simulator (matchup.js,
 * bench and waiver comparisons) and This week's chances (winChance.js). A player counts with game history, or with a
 * projection (a rookie, a call-up, a player back from a lost season: his projection and the fallback spread, which
 * getPlayerVarianceProfile applies below MIN_RELIABLE_GAMES), or with a result this week. With none of the three he is
 * left out, since a missing week isn't a 0.
 */
export const canSimulate = (weeklyScores, { projectedMean = null, actualScore = null } = {}) =>
    (Array.isArray(weeklyScores) && weeklyScores.length > 0) || typeof projectedMean === 'number' || typeof actualScore === 'number';

/**
 * Generates the full variance profile for a player to be used in the Monte Carlo simulation.
 * @param {Array} weeklyScores - Array of fantasy points scored in each week (e.g., [14.2, 8.5, 22.1])
 * @param {Object} [options]
 * @param {number|null} [options.projectedMean] - a matchup-specific projection (e.g. Sleeper's
 *   own weekly projection, which factors in this week's opponent, injury designation, bye
 *   weeks, etc.) to use as the distribution's center instead of the flat trailing average of
 *   weeklyScores. Volatility (stdDev) still comes from real history, steadied by steadySpread -- a
 *   single projected number is a point estimate, not a distribution, so it has nothing to say
 *   about spread. Omitted/null when no projection is available, which is the common case for
 *   deep bench/waiver-tier players Sleeper doesn't bother projecting.
 * @param {number|null} [options.actualScore] - this week's real, already-recorded fantasy
 *   score, once this player's real game has started producing live stats (most obviously
 *   Thursday Night, but just as relevant for the Sunday early slate once it's wrapped up, or
 *   checking win odds ahead of Sunday/Monday night with the early games already final).
 *   Sleeper itself keeps the pre-game projection visible even after real stats exist, purely
 *   for comparison -- it's not still a live estimate at that point, and simulating a
 *   distribution around it would just be wrong once a real result exists. actualScore takes
 *   priority over BOTH projectedMean and the historical trailing average whenever it's
 *   present, short-circuiting the rest of this function entirely -- unless shareLeft says
 *   his game is still being played.
 * @param {string|null} [options.pos] - his position, for the typical spread (steadySpread). Every caller passes it, or the same
 *   WR would get a different spread on two screens.
 * @param {number} [options.shareLeft=0] - the share of his game still to play (0-1), while it's
 *   under way: his points so far plus the rest of his usual game, scaled to that share.
 */
export const getPlayerVarianceProfile = (weeklyScores, options = {}) => {
    const { projectedMean = null, actualScore = null, shareLeft = 0, pos = null } = options;

    // A game still being played (improvements S21, round 12): his points so far are real, but they aren't his final
    // score. A receiver on 3 points in the first quarter used to count as finished on 3, so win chances during games
    // were badly off, and a matchup still wide open could read 0% or 100%. Now he's his points so far plus the rest of
    // his game: his usual distribution (projection or history, as below) scaled to the share of the game left (from
    // the scores feed's quarter and clock, gameShareLeft in lineup/gameInfo.js). The spread scales with the square root of that
    // share, as independent stretches of play add up. floorAt keeps a simulated draw from dropping below what he
    // has already scored.
    if (typeof actualScore === 'number' && shareLeft > 0) {
        const share = Math.min(shareLeft, 1);
        const full = getPlayerVarianceProfile(weeklyScores, { projectedMean, pos });
// A WR's and a TE's extra width (WIDER, Q4g) is mostly a projection that's off, and what's left of that miss shrinks with the share
        // itself, not its square root. Without this, a WR's last minutes were drawn further above what he's expected to add.
        const plain = getPlayerVarianceProfile(weeklyScores, { projectedMean }).stdDev;
        const restMean = full.mean * share, restSd = Math.sqrt(plain ** 2 * share + (full.stdDev ** 2 - plain ** 2) * share ** 2);
        return {
            mean: Number((actualScore + restMean).toFixed(2)),
            stdDev: Number(restSd.toFixed(2)),
            // The 16th to 84th percentiles of his final score (Q4f), never under what he has (S21 started the range at
            // his points so far; the floor in scoreShape keeps that guarantee).
            ...playerRange({ mean: actualScore + restMean, stdDev: restSd, floorAt: actualScore }),
            floorAt: actualScore,
            gamesPlayed: full.gamesPlayed,
            usedFallback: full.usedFallback,
            // Boom/Bust from the model (getBoomBustRates' tier 1), around this live mean: counting his old full games
            // against a part-played one would mean nothing.
            usingProjection: true,
            isActual: false,
            inProgress: true,
            actualSoFar: Number(actualScore.toFixed(2)),
        };
    }

    // stdDev collapses to 0 here on purpose: there's no more uncertainty about a game that's
    // already been played. That single change is enough to make every downstream consumer --
    // the Monte Carlo worker's draws, floor/ceiling display, getProbabilityBeats' bench
    // comparisons -- treat this player as a fixed number rather than a distribution, with no
    // separate "locked" code path needed anywhere else in the pipeline.
    if (typeof actualScore === 'number') {
        return {
            mean: Number(actualScore.toFixed(2)),
            stdDev: 0,
            floor: Number(actualScore.toFixed(2)),
            ceiling: Number(actualScore.toFixed(2)),
            gamesPlayed: weeklyScores ? weeklyScores.length : 0,
            usedFallback: false,
            usingProjection: false,
            isActual: true
        };
    }

    const historicalMean = calculateMean(weeklyScores);
    const sampleStdDev = calculateStandardDeviation(weeklyScores);
    const gamesPlayed = weeklyScores ? weeklyScores.length : 0;

    const usingProjection = typeof projectedMean === 'number';
    const mean = usingProjection ? projectedMean : historicalMean;

    const usedFallback = gamesPlayed < MIN_RELIABLE_GAMES;
    const ownSpread = usedFallback ? Math.max(sampleStdDev, mean * FALLBACK_CV) : sampleStdDev;
    const stdDev = steadySpread(ownSpread, gamesPlayed, mean, pos);

    return {
        mean: Number(mean.toFixed(2)),
        stdDev: Number(stdDev.toFixed(2)),
        // The 16th to 84th percentiles of the curve he's drawn from (Q4f), never below zero.
        ...playerRange({ mean, stdDev }),
        gamesPlayed,
        usedFallback,
        usingProjection,
        isActual: false
    };
};
/**
 * Checks one side of the Simulator against Sleeper (bug, Dec 20 2026: a starter left out made the Simulator's 87% disagree
 * with the Dashboard's 50%). players: the side's simulated players ({ id, actualScore }); entry: Sleeper's matchup entry
 * for that roster; starterIds: its starters. Compares the points so far the Simulator counts (each actualScore) with
 * Sleeper's for the same starters (players_points). Returns null when they agree (to 0.05), else
 * { sim, sleeper, missing: [{ id, points }] }: the starters with points on Sleeper that the Simulator doesn't count as
 * played (left out, or his game not seen as started, as with a team change the player list hasn't caught up with).
 */
export function scoreGap(players, entry, starterIds) {
    const pts = (entry && entry.players_points) || {};
    const round = (n) => Math.round(n * 100) / 100;
    const sleeper = round((starterIds || []).reduce((sum, id) => sum + (typeof pts[id] === 'number' ? pts[id] : 0), 0));
    const counted = new Set();
    const sim = round((players || []).reduce((sum, p) => {
        if (typeof p.actualScore !== 'number') return sum;
        counted.add(p.id);
        return sum + p.actualScore;
    }, 0));
    if (Math.abs(sim - sleeper) < 0.05) return null;
    const missing = (starterIds || []).filter(id => !counted.has(id) && typeof pts[id] === 'number' && pts[id] !== 0)
        .map(id => ({ id, points: pts[id] }));
    return { sim, sleeper, missing };
}
