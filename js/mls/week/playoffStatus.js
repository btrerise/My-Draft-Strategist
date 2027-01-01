// --- PLAYOFF WEEKS: WHERE YOU ARE IN EACH LEAGUE'S BRACKETS (improvements S62) ---
// Pure (no DOM, no app state): week/playoffBrackets.js feeds it Sleeper's brackets, unit-tested in
// tests/unit/playoffStatus.test.mjs.
//
// From the league's playoff_week_start on, Sleeper gives a matchup_id to every bracket game of the week: the winners'
// bracket (the title run, plus its 3rd- and 5th-place games, which carry p: 3 / p: 5) and the losers' bracket
// (consolation or toilet bowl). A team on a first-round bye, or out of both brackets, has none. Seen on the owner's
// 2025 league, weeks 15-17. So each league's week is one of:
//   title        a winners' bracket game that can still win the title (round named: Quarterfinal, Semifinal, Final)
//   place        a winners' bracket game for a place (3rd, 5th): no title in it
//   consolation  a losers' bracket game
//   bye          no game this round, but a later winners' bracket game is already yours (a top seed's first round)
//   out          none of those: your season is over
// null before the playoffs, without playoff settings, past the bracket's last week, without the brackets, or while Sleeper
// hasn't said who won your last round and your final scores (`results`, F54) can't say either.
import { losersGame, roundWeeks } from './seasonRecap.js';
import { settledStep } from './playoffPicture.js';

const ROUND_NAMES = ['Final', 'Semifinal', 'Quarterfinal'];
const ordinal = (n) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th')}`;

// The chip each kind shows (and the Guide's legend): short, so it fits beside a league name on a phone.
export function playoffLabel(s) {
    if (!s) return '';
    if (s.kind === 'title') return s.roundName || 'Playoffs';
    if (s.kind === 'place') return `For ${ordinal(s.place)}`;
    if (s.kind === 'consolation') return 'Consolation';
    if (s.kind === 'bye') return 'Bye';
    if (s.kind === 'out') return 'Season over';
    return '';
}

// Counted in the week's record as a playoff game (the rest of a playoff week is Consolation, a bye, or over).
export const isTitleGame = (s) => !!s && s.kind === 'title';
// Whether winning this week wins the league (improvements R1): the final, unless it runs two weeks (one week's score alone
// decides nothing there, and the Final Window knows only this week's).
export const decidesTitle = (s, { start, roundType = 0 }) => isTitleGame(s) && s.round === s.rounds
    && roundWeeks({ playoff_week_start: start, playoff_round_type: roundType }, s.round, s.rounds).length === 1;
// A game that's played but can't win you the title.
export const isConsolationGame = (s) => !!s && (s.kind === 'consolation' || s.kind === 'place');

/**
 * start: Sleeper's playoff_week_start; roundType: its playoff_round_type (0 a week a round, 1 a two-week final, 2 two
 * weeks a round); winners / losers: its brackets ([{ r, m, t1, t2, w, l, p }]); rosterId: yours; week: the NFL week;
 * results: { week: { mine, theirs, opponent } }, your final scores in the weeks that are over (playoffPicture.js).
 * Returns { kind, round, rounds, roundName, place } or null (see the top).
 */
export function playoffStatus({ start, roundType = 0, winners, losers, rosterId, week, results = null }) {
    const s = Number(start) || 0;
    if (!(s > 0) || !(Number(week) >= s) || rosterId == null || !Array.isArray(winners) || !winners.length) return null;
    const settings = { playoff_week_start: s, playoff_round_type: Number(roundType) || 0 };
    const games = (list) => (Array.isArray(list) ? list : []).filter(g => g && Number(g.r) >= 1);
    const win = games(winners), lose = games(losers);
    const rounds = win.reduce((m, g) => Math.max(m, Number(g.r)), 0);
    let round = 0;
    for (let r = 1; r <= rounds; r++) if (roundWeeks(settings, r, rounds).includes(Number(week))) { round = r; break; }
    if (!round) return null;
    const mine = (g) => g.t1 === rosterId || g.t2 === rosterId;
    const base = { round, rounds };
    const w = win.find(g => Number(g.r) === round && mine(g));
    if (w) {
        const p = Number(w.p) || 0;
        if (p > 1) return { ...base, kind: 'place', place: p };
        const after = losersGame(win, w, rosterId);
        if (after) return after.place ? { ...base, kind: 'place', place: after.place } : { ...base, kind: 'consolation' };
        return { ...base, kind: 'title', roundName: ROUND_NAMES[rounds - round] || `Round ${round}` };
    }
    const lostRounds = lose.reduce((m, g) => Math.max(m, Number(g.r)), 0);
    // The losers' bracket can be shorter than the winners': it plays its own rounds in the first weeks.
    if (lose.some(g => Number(g.r) === round && round <= lostRounds && mine(g))) return { ...base, kind: 'consolation' };
    if (win.some(g => Number(g.r) > round && mine(g) && !(g.t1 === rosterId ? g.t1_from : g.t2_from))) return { ...base, kind: 'bye' };
    // Sleeper names a round's winners hours after its last game (F52): until then your next game isn't in the bracket, so
    // this week comes from your final scores (F54), or is unknown (null), not over. A place game, or the consolation
    // bracket's last round, ends the season anyway.
    const undecided = (g) => Number(g.r) < round && g.w == null && mine(g) && !(Number(g.p) >= 1);
    if (win.some(undecided)) {
        const step = results ? settledStep({ settings, winners: win, rosterId, results }) : null;
        if (!step) return null;
        if (step.end) return { ...base, kind: 'out' };
        if (step.round !== round - 1) return null;
        if (step.next === 'title') return { ...base, kind: 'title', roundName: ROUND_NAMES[rounds - round] || `Round ${round}` };
        return step.place ? { ...base, kind: 'place', place: step.place } : { ...base, kind: 'consolation' };
    }
    if (round <= lostRounds && lose.some(undecided)) return null;
    return { ...base, kind: 'out' };
}
