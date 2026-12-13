// A manual league's W-L (improvements S60, the owner's choices): you enter each week's result (Won / Lost / Tied) on the
// Scoreboard once the week is Final, or in the Results grid on the Setup tab for any week. Saved on the league object
// (no storage key of its own, so Backup and Restore carry it with mls_leagues):
//   league.manualResults = { '2026': { '3': 'W', '4': 'L', '5': 'T' } }   (by season, then week)
//   league.playoffWeekStart = 15                                            (weeks from here on don't count)
// league.record is worked out from them in the shape a sync writes (scoreboard.js's seasonRecord), so the Dashboard card,
// the Roster tab and Competing / Rebuilding read it as they read a Sleeper league's. A manual league has no points and
// no standings, so those fields are null. A week with no result is missing, not a loss. Sleeper leagues never get here.
// This module is pure (no app imports), for the unit tests; manualResults.js saves and draws.

export const RESULTS = ['W', 'L', 'T'];
export const DEFAULT_PLAYOFF_START = 15;
export const GRID_WEEKS = 18;
export const isManualLeague = (l) => !!(l && l.leagueId && /^(manual|handoff)_/.test(l.leagueId));

// The season results belong to: Sleeper's (State.currentNflSeason), or before that has loaded the year a season in
// progress started in (January to March still belong to last year's).
export function seasonKey(season, now = new Date()) {
    if (season) return String(season);
    return String(now.getMonth() < 3 ? now.getFullYear() - 1 : now.getFullYear());
}

export const playoffStartOf = (league) => Number(league && league.playoffWeekStart) || DEFAULT_PLAYOFF_START;

// { '3': 'W', ... } for one season ({} with none).
export function seasonResults(league, season) {
    const all = league && league.manualResults;
    const s = all && typeof all === 'object' ? all[String(season)] : null;
    return s && typeof s === 'object' ? s : {};
}

export function resultFor(league, week, season) {
    const r = seasonResults(league, season)[String(week)];
    return RESULTS.includes(r) ? r : null;
}

// The regular-season record from a season's results, in seasonRecord's shape; null before any result.
export function recordFromResults(results, playoffStart = DEFAULT_PLAYOFF_START) {
    let wins = 0, losses = 0, ties = 0;
    Object.entries(results || {}).forEach(([week, r]) => {
        if (!(Number(week) >= 1 && Number(week) < playoffStart)) return;
        if (r === 'W') wins++; else if (r === 'L') losses++; else if (r === 'T') ties++;
    });
    if (wins + losses + ties === 0) return null;
    return { wins, losses, ties, pf: null, pa: null, standing: null, pfRank: null, paRank: null, of: null,
        division: null, divisionRank: null, seed: null, playoffTeams: null, manual: true };
}

// Writes league.record from its results (in memory). A Sleeper league is left alone.
export function refreshManualRecord(league, season) {
    if (!isManualLeague(league)) return;
    const rec = recordFromResults(seasonResults(league, season), playoffStartOf(league));
    if (rec) league.record = rec; else delete league.record;
}

// Sets (or, with null, clears) one week's result on the league and its record. false for a Sleeper league or a bad value.
export function applyResult(league, week, result, season) {
    const wk = Number(week);
    if (!isManualLeague(league) || !(wk >= 1 && wk <= GRID_WEEKS) || (result !== null && !RESULTS.includes(result))) return false;
    const all = league.manualResults && typeof league.manualResults === 'object' ? league.manualResults : {};
    const s = { ...(all[String(season)] || {}) };
    if (result) s[String(wk)] = result; else delete s[String(wk)];
    league.manualResults = { ...all, [String(season)]: s };
    refreshManualRecord(league, season);
    return true;
}

// The Setup grid's tap: blank, W, L, T, blank.
const NEXT = { '': 'W', W: 'L', L: 'T', T: '' };
export const nextResult = (r) => NEXT[r || ''];
