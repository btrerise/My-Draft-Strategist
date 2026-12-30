// sleeperStats.js (moved from lineup/sleeperService.js in refactor chunk 1B)
import { getCachedData, cacheData } from '../storage/idb.js';
import { mdsFetch } from '../net.js';

const SLEEPER_BASE_URL = 'https://api.sleeper.app/v1';

/**
 * Fetches one week's stats for every NFL player: { player_id: { pts_ppr, pts_half_ppr,
 * pts_std, ... } }. This is Sleeper's per-week endpoint -- unlike the season-level
 * `/stats/nfl/regular/{season}` endpoint (which returns season *totals*, not a week-by-week
 * breakdown), this is what a variance calculation actually needs one call of per week.
 * Completed weeks never change once posted, so they're cached indefinitely per week.
 */
async function getWeekStats(season, week, { quiet = false } = {}) {
    const cacheKey = `stats_${season}_w${week}`;

    // The IndexedDB cache is best-effort in both directions. A read failure (storage blocked,
    // private browsing, a connection closed mid-upgrade -- see storage/idb.js) is treated as a cache
    // miss rather than thrown: this read used to sit outside the try below, so a broken cache
    // took down the whole matchup simulation even though the stats themselves were reachable.
    let cached = null;
    try {
        cached = await getCachedData(cacheKey);
    } catch (e) {
        console.warn('Week stats cache unavailable, fetching from Sleeper instead:', e);
    }
    const played = (stats) => !!stats && Object.keys(stats).length > 0; // Sleeper answers {} for a week not played yet
    if (played(cached)) return cached;

    try {
        const response = await mdsFetch(`${SLEEPER_BASE_URL}/stats/nfl/regular/${season}/${week}`);
        if (!response.ok) throw new Error(`Failed to fetch week ${week} stats`);

        const data = await response.json();
        // Same on the write side: a failed cache write (quota, storage blocked) used to land in
        // the catch below and return null, throwing away stats that had downloaded fine.
        if (played(data)) cacheData(cacheKey, data).catch(e => console.warn('Could not cache week stats:', e));
        return data;
    } catch (error) {
        // quiet (improvements S57's earlier games): a warning, since nothing the person asked for depends on it.
        if (quiet) console.warn(`Week ${week} stats didn't load.`, error);
        else console.error('Sleeper API Error:', error);
        return null;
    }
}

/**
 * A finished week's stats for a player card's earlier games (improvements S57): getWeekStats (the IndexedDB copy a
 * finished week keeps for good), with a warning, not an error, when it fails. null then.
 */
export const getPastWeekStats = (season, week) => getWeekStats(season, week, { quiet: true });

/**
 * The same endpoint for a week still being played (improvements S22, round 8: the Scoreboard's MVPs and LVPs judge Boom /
 * Bust on it): fetched every time, never cached, since getWeekStats above keeps a week for good once it's stored. null
 * when it fails (the caller falls back), with a warning rather than an error.
 */
export async function getLiveWeekStats(season, week) {
    try {
        const response = await mdsFetch(`${SLEEPER_BASE_URL}/stats/nfl/regular/${season}/${week}`);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        return data && typeof data === 'object' ? data : null;
    } catch (e) {
        console.warn(`Week ${week} stats didn't load; MVPs and LVPs use each league's own points.`, e);
        return null;
    }
}

// A completed prior NFL regular season runs 18 weeks (17 games + 1 bye per team since the
// 2021 schedule expansion). Used as the upper bound when pulling supplemental history from
// last season -- some of those weeks won't exist for a given player (bye weeks, IR stints),
// which getWeekStats/the loop below already handle by simply not finding an entry.
const REGULAR_SEASON_WEEKS = 18;

/**
 * Builds { [playerId]: [score, score, ...] } for the given ids across weeks
 * [startWeek, endWeek] (inclusive) of one season. Shared by both the current-season and
 * prior-season lookups below -- the only thing that differs between them is which season and
 * week range gets passed in.
 */
async function buildScoreHistory(playerIds, season, startWeek, endWeek, scoring) {
    const pointsOf = typeof scoring === 'function' ? scoring : (row) => row[scoring];
    const history = {};
    playerIds.forEach(id => { history[id] = []; });
    if (endWeek < startWeek) return history;

    const weekNumbers = [];
    for (let w = startWeek; w <= endWeek; w++) weekNumbers.push(w);

    const weeksStats = await Promise.all(weekNumbers.map(w => getWeekStats(season, w)));

    weeksStats.forEach(weekData => {
        if (!weekData) return; // that week's fetch failed -- skip it, don't break the rest
        playerIds.forEach(id => {
            const playerWeek = weekData[id];
            const score = playerWeek ? pointsOf(playerWeek) : undefined;
            if (typeof score === 'number') history[id].push(score);
        });
    });

    return history;
}

/**
 * Builds two views of a player's weekly scores: `currentSeasonOnly` (weeks 1 through
 * throughWeek - 1 of the current season -- i.e. every completed week so far, with the
 * in-progress week excluded since its score isn't final yet) and `blended` (the same, plus
 * last season's scores appended for anyone whose current-season sample is still short).
 *
 * Both views are returned, rather than just the merged one, because callers don't all want
 * the same trade-off: the Monte Carlo mean/stdDev is fine leaning on blended data (some
 * historical basis beats none for a stable estimate), but Boom/Bust specifically needs to
 * know which games actually happened THIS season -- see js/mls/sim/stats.js's tiered
 * getBoomBustRates, which prefers currentSeasonOnly once the season has matured enough that
 * last year's role isn't the best available signal for a player's role today.
 *
 * @param {Array<string>} playerIds
 * @param {string|number} season
 * @param {number} throughWeek - the current NFL week; current-season history is built up to
 *   (not including) this
 * @param {'pts_ppr'|'pts_half_ppr'|'pts_std'|Function} scoring - how a week's stat row becomes points:
 *   one of Sleeper's three totals, or a league's own scorer (js/mls/scoring.js, improvements S49)
 * @param {Object} [options]
 * @param {number} [options.minGamesBeforeSupplementing=3] - a player's current-season sample
 *   must be at least this long before prior-season data is skipped for them; matches
 *   js/mls/sim/stats.js's own reliability threshold so a player isn't measured as "reliable" here
 *   but then flagged as a fallback estimate there, or vice versa.
 * @returns {Promise<{blended: Object, currentSeasonOnly: Object}>} a week is silently skipped
 *   for a player if they have no entry that week (bye, DNP, not yet in the league, etc.)
 *   rather than counted as a 0 -- a 0 would understate that player's real variance/mean.
 */
export async function getPlayerWeeklyScoreHistory(playerIds, season, throughWeek, scoring = 'pts_ppr', options = {}) {
    const { minGamesBeforeSupplementing = 3 } = options;

    const currentSeasonOnly = await buildScoreHistory(playerIds, season, 1, throughWeek - 1, scoring);

    // blended starts as a copy of currentSeasonOnly's arrays -- supplementation below appends
    // to these copies, never the originals, so currentSeasonOnly stays an untouched record of
    // "what actually happened this year" even for players who get supplemented.
    const blended = {};
    playerIds.forEach(id => { blended[id] = [...currentSeasonOnly[id]]; });

    const needsSupplement = playerIds.filter(id => currentSeasonOnly[id].length < minGamesBeforeSupplementing);
    if (needsSupplement.length > 0) {
        const priorSeason = String(Number(season) - 1);
        const priorSeasonHistory = await buildScoreHistory(needsSupplement, priorSeason, 1, REGULAR_SEASON_WEEKS, scoring);
        needsSupplement.forEach(id => {
            blended[id] = [...blended[id], ...priorSeasonHistory[id]];
        });
    }

    return { blended, currentSeasonOnly };
}

/**
 * One week's projections for every NFL player, or null when Sleeper doesn't answer. Everything that needs them asks here
 * (improvements Q2c): a request on its way is shared, and an answer is reused for PROJECTION_TTL_MS, in memory only.
 * Deliberately NOT cached for good like getWeekStats -- a completed week's stats are immutable once
 * posted, but a projection is live data that Sleeper updates through the week as inactives,
 * injury designations, and depth-chart news come in. Caching it the same way would mean a
 * projection fetched Tuesday morning never refreshing by kickoff.
 * Nothing is asked for without a season (null): never a year typed here, which would be the wrong one next year (F63).
 * A failure, or an answer with no numbers (a week Sleeper hasn't projected yet), isn't kept: the next ask tries again.
 */
export const PROJECTION_TTL_MS = 5 * 60 * 1000;
const weekProjections = new Map();     // "season_week" -> { data, at }
const projectionRequests = new Map();  // "season_week" -> the request under way
const projectionTimes = new WeakMap(); // an answer -> when it arrived

export function getWeeklyProjections(season, week) {
    if (!season) return Promise.resolve(null);
    const key = `${season}_${week}`;
    const kept = weekProjections.get(key);
    if (kept && Date.now() - kept.at <= PROJECTION_TTL_MS) return Promise.resolve(kept.data);
    if (projectionRequests.has(key)) return projectionRequests.get(key);
    const request = fetchWeeklyProjections(season, week).then(data => {
        projectionRequests.delete(key);
        const at = Date.now();
        // Half a megabyte a week: the ones too old to use are let go.
        weekProjections.forEach((v, k) => { if (at - v.at > PROJECTION_TTL_MS) weekProjections.delete(k); });
        if (data) projectionTimes.set(data, at);
        if (hasProjections(data)) weekProjections.set(key, { data, at });
        return data;
    });
    projectionRequests.set(key, request);
    return request;
}

// When an answer of getWeeklyProjections arrived, so a caller that keeps it counts its age from then, not from when it asked.
export const projectionsFetchedAt = (data) => projectionTimes.get(data) ?? Date.now();

// Sleeper's answer has numbers in it: a week it hasn't projected yet comes back empty, not as an error (improvements
// F50). Worked out once per answer, since the Lineup tab asks for every player.
const numbersIn = new WeakMap();
export function hasProjections(data) {
    if (!data) return false;
    if (!numbersIn.has(data)) numbersIn.set(data, Object.values(data).some(r => r && ['pts_ppr', 'pts_half_ppr', 'pts_std'].some(k => typeof r[k] === 'number')));
    return numbersIn.get(data);
}

async function fetchWeeklyProjections(season, week) {
    try {
        const response = await mdsFetch(`${SLEEPER_BASE_URL}/projections/nfl/regular/${season}/${week}`);
        if (!response.ok) throw new Error('Failed to fetch weekly projections');
        return await response.json();
    } catch (error) {
        console.error('Sleeper API Error:', error);
        return null;
    }
}
// --- One player's season, week by week (improvements U3b) ---
// His whole season in one small answer (12 KB, 2.6 KB gzipped), where the week files above are every player's (~500 KB
// a week). On api.sleeper.com, like the season projections in sleeper.js, and as undocumented. Checked 2026-12-23: an
// unknown id answers with every week null; a week on his team's list that he didn't play has a row without `gp`.
const PLAYER_STATS_URL = 'https://api.sleeper.com/stats/nfl/player';
const DAY_MS = 24 * 60 * 60 * 1000;
const SETTLING_MS = 4 * DAY_MS; // stat corrections come in the first days after a game
const TOTALS_WAIT_MS = 1000; // how long his weeks wait for his season totals (only the position rank comes from them)

// IndexedDB entries (not localStorage keys): player_season_<season>_<player id>, beside stats_ above, finished_
// (js/mls/leagues/finishedWeeks.js) and faab_bids3_ (js/mls/scout/faabHistory.js).
const playerSeasonKey = (id, season) => `player_season_${season}_${id}`;

/**
 * Whether a kept copy still does: it has every finished week, and wasn't stored while its newest game's stats could
 * still be corrected (that one is asked for again after a day, and so is one with no weeks: the season may start later). kept: { through, at, weeks }; through: the last finished week.
 */
export function playerSeasonFresh(kept, through, now = Date.now()) {
    if (!kept || !Array.isArray(kept.weeks) || !(kept.through >= through)) return false;
    const newest = Math.max(0, ...kept.weeks.map(w => Date.parse(w.date) || 0));
    return (newest > 0 && kept.at - newest >= SETTLING_MS) || now - kept.at < DAY_MS;
}

/** Sleeper's answer as [{ week, opponent, away, team, date, played, stats }], in order; a week with nothing for him is left out. */
export function playerSeasonWeeks(raw) {
    return Object.entries(raw || {}).filter(([, g]) => g && typeof g === 'object')
        .map(([week, g]) => ({
            week: Number(week), opponent: g.opponent || '', away: !!g.is_away_team, team: g.team || '', date: g.date || '',
            played: !!(g.stats && g.stats.gp > 0), stats: g.stats || {},
        }))
        .filter(g => Number.isInteger(g.week)).sort((a, b) => a.week - b.week);
}

const playerSeasonRequests = new Map(); // cache key + week -> the request under way
/**
 * A player's season: { weeks, total, through } or null when Sleeper doesn't answer (a warning, no error). weeks: playerSeasonWeeks,
 * only those up to `through`, so a game still being played is never in it. The answer's `through` is lower than the one asked
 * for when Sleeper didn't answer and the kept copy is from before the newest weeks. total: his season totals with Sleeper's own
 * position ranks (pos_rank_ppr, pos_rank_half_ppr, pos_rank_std), or null (also when they're slow: they're kept for next time).
 * id: Sleeper's, a team code for a defense, or TEAM_CIN for a whole offense (its rec_tgt: the team's targets, for his share).
 * totals: false skips the season totals (total is null), one request less. through: the last finished week; leave it out for a season that's over.
 * One copy per player and season is kept in IndexedDB, and asked for again once a newer week has finished.
 */
export function getPlayerSeason(id, season, { through = REGULAR_SEASON_WEEKS, totals = true } = {}) {
    const key = playerSeasonKey(id, season);
    const asked = `${key}|${through}`;
    if (!playerSeasonRequests.has(asked)) {
        playerSeasonRequests.set(asked, loadPlayerSeason(key, id, season, through, totals).finally(() => playerSeasonRequests.delete(asked)));
    }
    return playerSeasonRequests.get(asked);
}

async function loadPlayerSeason(key, id, season, through, totals) {
    const shown = (copy) => {
        const upTo = Math.min(through, copy.through);
        return { weeks: copy.weeks.filter(w => w.week <= upTo), total: copy.total, through: upTo };
    };
    let kept = null;
    try { kept = await getCachedData(key); } catch (e) { /* no IndexedDB (private window): ask Sleeper */ }
    if (playerSeasonFresh(kept, through)) return shown(kept);
    const ask = async (grouping) => {
        const response = await mdsFetch(`${PLAYER_STATS_URL}/${encodeURIComponent(id)}?season_type=regular&season=${encodeURIComponent(season)}&grouping=${grouping}`);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json();
    };
    try {
        const summing = totals ? ask('season').catch(() => undefined) : Promise.resolve(null);
        const raw = await ask('week');
        if (!raw || typeof raw !== 'object') throw new Error('No season in the answer');
        const copyWith = (sum) => ({ through, at, weeks, total: (sum && sum.stats) || null });
        const at = Date.now(), weeks = playerSeasonWeeks(raw);
        // Kept once the totals are in, however late. When they failed it's shown but not kept, so the next card asks again.
        summing.then(sum => sum !== undefined && cacheData(key, copyWith(sum))).catch(() => {});
        return shown(copyWith(await Promise.race([summing, new Promise(r => setTimeout(r, TOTALS_WAIT_MS))])));
    } catch (e) {
        console.warn("A player's season stats didn't load.", e);
        return kept && Array.isArray(kept.weeks) ? shown(kept) : null; // its corrections are missing, or its newest weeks
    }
}
