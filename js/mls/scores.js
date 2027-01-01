// Kickoff times and game states from Sleeper's scores feed (improvements Q1; research in docs/improvements/kickoffs.md).
// Sleeper's app endpoint returns every game of a regular-season week with its kickoff, state, quarter and clock: from
// the vendor the rest of the app already uses (ESPN's unofficial scoreboard, which this replaced, was dropped for its terms).
// Undocumented, so a failed or empty answer leaves kickoffs unknown, as every consumer already allows. The live log of 2026-12-13 (10 games, one in overtime) is the
// source of the rules below; its first-seen strings are in kickoffs.md.
import { TEAM_CODE_ALIASES } from './constants.js';
import { gameShareLeft } from './sim/stats.js';
import { mdsFetch } from '../shared/net.js';

const CLOCK_RE = /^(\d{1,2}):(\d{2})$/;
const code = (t) => (t ? (TEAM_CODE_ALIASES[t] || t) : null);

export const sleeperScoresUrl = (season, week) => `https://api.sleeper.app/scores/nfl/regular/${season}/${week}`;

// 'pre' | 'in' | 'post'. Over only when Sleeper says so: for about 40 seconds after the last whistle it shows status
// "complete" with is_in_progress still true and the quarter still 4, so "complete" alone is not "over".
function gameState(g, m) {
    if (m.is_over === true || m.quarter === 'F' || m.quarter === 'F/OT') return 'post';
    if (m.is_in_progress === true || m.has_started === true || g.status === 'in_game') return 'in';
    return 'pre';
}

// Sleeper's game -> the status shape gameShareLeft reads (type.state, period, clock in seconds). Halftime is
// quarter "HALF" with quarter_num 2 and 0:00, which reads as half left. Overtime is period 5, and a 0:00 clock there is
// unknown (Sleeper showed 00:00 for about two minutes mid-overtime), so it reads as half of overtime left rather than none.
function statusFor(state, m) {
    const ot = m.is_overtime === true || m.quarter === 'OT';
    const period = ot ? 5 : Number(m.quarter_num);
    const mm = CLOCK_RE.exec(String(m.time_remaining == null ? '' : m.time_remaining));
    let clock = mm ? Number(mm[1]) * 60 + Number(mm[2]) : NaN;
    if (ot && clock === 0) clock = NaN;
    return { type: { state }, period, clock };
}

// Sleeper's scores response -> { map: team -> ISO kickoff, games: team -> { opp, home, state, left } }, or null for anything that isn't a list with a usable game.
export function parseSleeperScores(data) {
    if (!Array.isArray(data)) return null;
    const map = {};
    const games = {};
    data.forEach(g => {
        const m = g && g.metadata;
        if (!m) return;
        const home = code(m.home_team), away = code(m.away_team);
        const ms = g.start_time != null ? Number(g.start_time) : Date.parse(m.date_time);
        if (!home || !away || !Number.isFinite(ms)) return;
        const iso = new Date(ms).toISOString();
        const state = gameState(g, m);
        const left = gameShareLeft(statusFor(state, m));
        map[home] = iso;
        map[away] = iso;
        games[home] = { opp: away, home: true, state, left };
        games[away] = { opp: home, home: false, state, left };
    });
    return Object.keys(map).length ? { map, games } : null;
}

// One week's games, or null when the request fails, is refused (the test server answers 404) or holds nothing.
export function fetchSleeperScores(week, season) {
    if (week == null || !season) return Promise.resolve(null);
    return mdsFetch(sleeperScoresUrl(season, week))
        .then(res => (res.ok ? res.json() : null))
        .then(parseSleeperScores)
        .catch(() => null);
}
