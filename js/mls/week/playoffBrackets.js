// --- PLAYOFF WEEKS: EACH LEAGUE'S BRACKETS, FETCHED WITH THE WEEK'S MATCHUPS (improvements S62) ---
// The Scoreboard (week/thisWeek.js) loads them beside each league's matchups from its playoff_week_start on, and reads
// each league's status (week/playoffStatus.js) when it draws. In memory for the visit, no storage key: Sleeper fills
// the next round in once a week is over, so a bracket older than BRACKET_FRESH_MS is fetched again with the matchups.
// The playoff settings are saved by sync (league.playoffStart, league.playoffRoundType); a league synced before S62 reads
// them from Sleeper once per visit, kept on the league in memory, as its auto-subs setting is.
import { getSleeperLeague, getSleeperLosersBracket, getSleeperWinnersBracket } from '../../shared/api/sleeper.js';
import { playoffStatus } from './playoffStatus.js';

export const BRACKET_FRESH_MS = 10 * 60 * 1000;
const brackets = new Map();   // leagueId -> { winners, losers, fetchedAt }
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
        const [winners, losers] = await Promise.all([getSleeperWinnersBracket(l.leagueId), getSleeperLosersBracket(l.leagueId).catch(() => [])]);
        brackets.set(l.leagueId, { winners, losers, fetchedAt: Date.now() });
    } catch (e) { /* no status for this league */ }
}

// League l's status in `week` from what's loaded: { kind, ... } (week/playoffStatus.js) or null.
export function playoffStatusFor(l, week) {
    const b = brackets.get(l.leagueId);
    if (!b || !(l.playoffStart > 0) || l.rosterId == null) return null;
    return playoffStatus({ start: l.playoffStart, roundType: l.playoffRoundType, winners: b.winners, losers: b.losers, rosterId: l.rosterId, week });
}
