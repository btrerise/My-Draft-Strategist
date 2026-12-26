// --- PLAYOFF WEEKS: EACH LEAGUE'S BRACKETS, FETCHED WITH THE WEEK'S MATCHUPS (improvements S62) ---
// The Scoreboard (week/thisWeek.js) loads them beside each league's matchups from its playoff_week_start on, and reads
// each league's status (week/playoffStatus.js) when it draws. In memory for the visit, no storage key: Sleeper fills
// the next round in once a week is over, so a bracket older than BRACKET_FRESH_MS is fetched again with the matchups.
// The playoff settings are saved by sync (league.playoffStart, league.playoffRoundType); a league synced before S62 reads
// them from Sleeper once per visit, kept on the league in memory, as its auto-subs setting is.
import { getSleeperLeague, getSleeperLosersBracket, getSleeperWinnersBracket } from '../../shared/api/sleeper.js';
import { playoffStatus } from './playoffStatus.js';
import { settledStep, undecidedGame } from './playoffPicture.js';
import { losersGame, roundWeeks } from './seasonRecap.js';
import { forgetTitle, leagueSeason, rememberTitle, seasonIsOver, wonTitle } from '../../shared/titles.js';

export const BRACKET_FRESH_MS = 10 * 60 * 1000;
// Sent on document when a league's brackets change, so the Dashboard's cards (render/leagueCards.js) redraw.
export const PLAYOFF_EVENT = 'mls:playoff-brackets';
const brackets = new Map();   // leagueId -> { winners, losers, fetchedAt }
// leagueId -> the request under way. The Dashboard asks for every league on each redraw, and each league's answer redraws
// it: without this, 19 leagues sent thousands of repeat requests in half a minute (F51).
const loading = new Map();
const settingsAsked = new Map();

// Before week EARLIEST no league is in its playoffs, so an old sync's league isn't asked about them yet.
const EARLIEST = 10;
async function playoffSettings(l, week) {
    if (l.playoffStart !== undefined || !(week >= EARLIEST)) return;
    if (!settingsAsked.has(l.leagueId)) {
        settingsAsked.set(l.leagueId, getSleeperLeague(l.leagueId).then(d => d && d.settings).catch(() => undefined));
    }
    const s = await settingsAsked.get(l.leagueId);
    if (s && l.playoffStart === undefined) {
        l.playoffStart = Number(s.playoff_week_start) || 0;
        l.playoffRoundType = Number(s.playoff_round_type) || 0;
    } else if (!s) settingsAsked.delete(l.leagueId);
}

// League l's brackets for `week`, when it's a playoff week there. Never throws: a league whose brackets don't load
// draws as before (no status).
export async function loadPlayoffBrackets(l, week, { force = false } = {}) {
    try {
        await playoffSettings(l, week);
        if (!(l.playoffStart > 0) || !(week >= l.playoffStart)) return;
        const had = brackets.get(l.leagueId);
        if (!force && had && Date.now() - had.fetchedAt < BRACKET_FRESH_MS) return;
        // Asked for already and not answered yet: wait for that answer (F51).
        if (!loading.has(l.leagueId)) loading.set(l.leagueId, fetchBrackets(l).finally(() => loading.delete(l.leagueId)));
        await loading.get(l.leagueId);
    } catch (e) { /* no status for this league */ }
}

async function fetchBrackets(l) {
    const leagueId = l.leagueId;
    const had = brackets.get(leagueId);
    const [winners, losers] = await Promise.all([getSleeperWinnersBracket(leagueId), getSleeperLosersBracket(leagueId).catch(() => [])]);
    brackets.set(leagueId, { winners, losers, fetchedAt: Date.now() });
    // For the Guide's champion octopus (E1). A title goes again if the season's final is changed to someone else's.
    const season = leagueSeason(l);
    if (wonTitle(winners, l.rosterId)) rememberTitle(leagueId, season);
    else if (!seasonIsOver(season) && winners.some(g => g && Number(g.p) === 1 && g.w != null)) forgetTitle(leagueId);
    if (!had || JSON.stringify([had.winners, had.losers]) !== JSON.stringify([winners, losers])) changed();
}

// A league's winners' bracket as last loaded, or null (Trade ideas, S61: which teams are still in it).
export const winnersBracketOf = (l) => brackets.get(l.leagueId)?.winners || null;

// One event for any number of leagues loading together.
let pending = false;
function changed() {
    if (pending || typeof document === 'undefined') return;
    pending = true;
    setTimeout(() => { pending = false; document.dispatchEvent(new CustomEvent(PLAYOFF_EVENT)); }, 0);
}

// Every Sleeper league's brackets for `week`, a few at a time (the Dashboard, for the lineup week).
export async function loadAllPlayoffBrackets(leagues, week) {
    const list = [...leagues];
    const run = async () => { while (list.length) await loadPlayoffBrackets(list.shift(), week); };
    await Promise.all([run(), run(), run(), run()]);
}

// A league where your lineup doesn't count this week: a playoff bye, or your season is over (S62 part 2). The Dashboard
// leaves its to-dos out.
export function restingIn(l, week) {
    const s = playoffStatusFor(l, week);
    return !!s && (s.kind === 'bye' || s.kind === 'out');
}

// Your final scores in league l's `weeks`: { week: { mine, theirs, opponent } } (F54). week/thisWeek.js, which holds the
// matchups, sets it.
let scoresFor = () => null;
export const setRoundScores = (fn) => { scoresFor = fn; };
// The weeks before `week` of your bracket game that Sleeper has no winner for yet: [] when there's none.
export function undecidedWeeks(l, week) {
    const b = brackets.get(l.leagueId);
    if (!b || !(l.playoffStart > 0) || l.rosterId == null) return [];
    const u = undecidedGame({ settings: { playoff_week_start: l.playoffStart, playoff_round_type: l.playoffRoundType }, winners: b.winners, rosterId: l.rosterId });
    return u && u.weeks.every(w => w < week) ? u.weeks : [];
}
// In its playoffs in `week` (not after them, when no league has a chip), and you're not in its winners' bracket: no title to win there, whatever the chip (F54).
export function missedPlayoffs(l, week) {
    const b = brackets.get(l.leagueId);
    if (!b || !Array.isArray(b.winners) || !b.winners.length || !(l.playoffStart > 0) || !(week >= l.playoffStart) || l.rosterId == null) return false;
    const rounds = Math.max(0, ...b.winners.map(g => (g && Number(g.r)) || 0));
    if (week > Math.max(...roundWeeks({ playoff_week_start: l.playoffStart, playoff_round_type: l.playoffRoundType }, rounds, rounds))) return false;
    return !b.winners.some(g => g && (g.t1 === l.rosterId || g.t2 === l.rosterId));
}
// Whether league l's title is out of your reach in `week` (F55): true once you missed the playoffs, lost your title run (a
// place or consolation game may be left) or the final is behind you; false while you're in it, or before the playoffs;
// null when it can't say (brackets not loaded, or your last round not settled yet). shownWeek: Sleeper's display_week, which
// waits for Wednesday: until then the bracket can be drawn from standings without the last regular week.
export function titleOutOfReach(l, week, shownWeek = week) {
    if (l.playoffStart === undefined) return null;
    if (!(week >= l.playoffStart)) return false;
    if (l.rosterId === null) return true;   // synced, and no team of yours in it any more
    const b = brackets.get(l.leagueId);
    const rounds = Math.max(0, ...((b && b.winners) || []).map(g => (g && Number(g.r)) || 0));
    if (!rounds) return b && week >= 18 ? true : null;   // no bracket was ever drawn
    if (week > Math.max(...roundWeeks({ playoff_week_start: l.playoffStart, playoff_round_type: l.playoffRoundType }, rounds, rounds))) return true;
    const me = l.rosterId;
    if (missedPlayoffs(l, week)) {
        if (!(shownWeek >= l.playoffStart)) return null;
        if (playoffStatusFor(l, week)?.kind === 'consolation') return true;
        // Only once every team is in: Sleeper can leave a round 1 spot, or a bye's spot in round 2, empty at first.
        const empty = (g) => [['t1', 't1_from'], ['t2', 't2_from']].some(([t, from]) => g[t] == null && !g[from]);
        const roundOne = roundWeeks({ playoff_week_start: l.playoffStart, playoff_round_type: l.playoffRoundType }, 1, rounds).includes(week);
        return b.winners.some(g => g && (Number(g.r) === 1 || (roundOne && Number(g.r) === 2 && !(Number(g.p) > 1))) && empty(g)) ? null : true;
    }
    // Your last title game won, and your next one maybe not in the bracket yet: still in it.
    const run = b.winners.filter(g => g && (g.t1 === me || g.t2 === me) && !(Number(g.p) > 1) && !losersGame(b.winners, g, me)).sort((x, y) => y.r - x.r);
    if (run.length && run[0].w === me) return false;
    const s = playoffStatusFor(l, week);
    return s ? s.kind !== 'title' && s.kind !== 'bye' : null;
}
// Redraws the Dashboard's cards when a league's status in `week` changed since the last call (the scores came in).
let statusKey = '';
export function announceStatuses(leagues, week) {
    const key = JSON.stringify([week, leagues.map(l => [l.leagueId, playoffStatusFor(l, week)])]);
    if (key === statusKey) return;
    statusKey = key;
    changed();
}

// League l's status in `week` from what's loaded: { kind, ... } (week/playoffStatus.js) or null.
export function playoffStatusFor(l, week) {
    const b = brackets.get(l.leagueId);
    if (!b || !(l.playoffStart > 0) || l.rosterId == null) return null;
    return playoffStatus({ start: l.playoffStart, roundType: l.playoffRoundType, winners: b.winners, losers: b.losers, rosterId: l.rosterId, week, results: scoresFor(l, undecidedWeeks(l, week)) });
}

// Whether `week` is half of a two-week playoff round in league l, so its score alone decides nothing. A round that can't be
// told yet (a two-week final, brackets not loaded) counts as one.
export function inTwoWeekRound(l, week) {
    if (!(l.playoffStart > 0) || !(week >= l.playoffStart) || !l.playoffRoundType) return false;
    if (l.playoffRoundType === 2) return true;
    const b = brackets.get(l.leagueId);
    const rounds = Math.max(0, ...((b && b.winners) || []).map(g => (g && Number(g.r)) || 0));
    return !rounds || roundWeeks({ playoff_week_start: l.playoffStart, playoff_round_type: l.playoffRoundType }, rounds, rounds).includes(week);
}

// Whether league l's title is yours, seen from `week`, for the Scoreboard's champion banner (E1): { won, week: the final's
// last week, weeks: how many it takes }. won: true or false once Sleeper's bracket or your final scores say, else null (the
// game is on, or just over). null before the final's last week and in a league without a bracket (guillotine).
export function titleOf(l, week) {
    const b = brackets.get(l.leagueId);
    if (!b || !Array.isArray(b.winners) || !(l.playoffStart > 0) || l.rosterId == null) return null;
    const final = b.winners.find(g => g && Number(g.p) === 1);
    if (!final) return null;
    const settings = { playoff_week_start: l.playoffStart, playoff_round_type: l.playoffRoundType };
    const weeks = roundWeeks(settings, Number(final.r), Number(final.r));
    const last = Math.max(...weeks);
    if (!(week >= last)) return null;
    const about = { week: last, weeks: weeks.length };
    if (final.w != null) return { ...about, won: wonTitle(b.winners, l.rosterId) };
    const step = settledStep({ settings, winners: b.winners, rosterId: l.rosterId, results: scoresFor(l, undecidedWeeks(l, week + 1)) });
    return { ...about, won: step && step.end ? step.end === 'champion' : null };
}
