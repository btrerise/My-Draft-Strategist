// --- TRADE ANALYZER: TRADE IDEAS, WHERE THE LEAGUE'S SEASON STANDS (improvements S61) ---
// Pure (no DOM, no State): whether trades are closed in a league, and which teams can still win it this season.
// trade/ideasSection.js asks Sleeper and passes the answers in; tests/unit/tradeIdeas.test.mjs runs both.
import { losersGame, roundWeeks } from '../week/seasonRecap.js';

// Past every week of a season: Sleeper counts its weeks from 1 again once the regular season is over.
const AFTER_SEASON = 99;

// The week a league is in, for the two questions below. status: the Sleeper league's; week, seasonType: Sleeper's NFL state.
// Before the league has drafted, and in the summer, no week has been played.
export function leagueWeek({ status, week, seasonType }) {
    if (status === 'pre_draft' || status === 'drafting') return 0;
    if (seasonType === 'post' || (seasonType === 'off' && status === 'post_season')) return AFTER_SEASON;
    return seasonType && seasonType !== 'regular' ? 0 : Number(week) || 0;
}

// Why no trade can be made: 'over' (last season's league, not renewed yet), 'deadline', or null (open). deadline: Sleeper's
// trade_deadline, the last week trades go through (a league with 14 took trades in week 14 and none after); 0 or 99 is none.
export function tradesClosed({ status, season, nflSeason, deadline, week }) {
    if (status === 'complete' || (season && nflSeason && Number(season) < Number(nflSeason))) return 'over';
    const last = Number(deadline) || 0;
    return last > 0 && last < 19 && week > last ? 'deadline' : null;
}

// The roster ids that can still win the title, from Sleeper's winners' bracket, or null when everyone can (before the
// playoffs, a league without them) or it can't be told (no bracket). A round Sleeper hasn't scored yet leaves both in.
// Sleeper can leave a round 1 spot, or a bye's spot in round 2, empty at first (F55): until they're filled every team that
// hasn't lost counts. rosterIds: the league's.
export function stillIn({ start, roundType = 0, winners, week, rosterIds = [] }) {
    if (!(start > 0) || !(week >= start)) return null;
    const games = (Array.isArray(winners) ? winners : []).filter(g => g && Number(g.r) >= 1);
    if (!games.length) return null;
    const rounds = Math.max(...games.map(g => Number(g.r)));
    const weeksOf = (r) => roundWeeks({ playoff_week_start: start, playoff_round_type: roundType }, r, rounds);
    const last = Math.max(...weeksOf(rounds));
    const title = games.filter(g => !(Number(g.p) > 1));
    if (week > last || title.some(g => Number(g.p) === 1 && g.w != null)) return new Set();
    const out = new Set(title.map(g => g.l).filter(id => id != null));
    const roundOne = weeksOf(1).includes(week);
    const empty = (g) => [['t1', 't1_from'], ['t2', 't2_from']].some(([t, from]) => g[t] == null && !g[from]);
    const filling = title.some(g => (Number(g.r) === 1 || (roundOne && Number(g.r) === 2)) && empty(g));
    if (filling) return new Set(rosterIds.filter(id => !out.has(id)));
    return new Set(title.flatMap(g => [g.t1, g.t2].filter(id => id != null && !out.has(id) && !losersGame(games, g, id))));
}
