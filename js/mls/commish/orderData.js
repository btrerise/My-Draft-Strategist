// --- THE COMMISSIONER PAGE'S DATA (improvements S71) ---
// Which leagues you run, and what Sleeper says about one league's rookie draft order: four requests when you open it (the
// league, its rosters, the winners' bracket and the traded picks), kept for ten minutes or until the league syncs. A league renewed for the season to
// come has played nothing yet, so its order comes from last season's league, by Sleeper's previous_league_id: roster ids
// stay the same, and trades are the new league's.
import { State } from '../state.js';
import { getNflState, getSleeperLeague, getSleeperLeagueRosters, getSleeperMatchups, getSleeperTradedPicks, getSleeperWinnersBracket } from '../../shared/api/sleeper.js';
import { leagueDraftYears } from '../trade/makeFair.js';
import { roundWeeks } from '../week/seasonRecap.js';

const FRESH_MS = 10 * 60 * 1000;
const loaded = new Map(); // leagueId -> { at, synced, promise }

// The dynasty leagues you run. `commish` is set by sync, so a league needs one sync to show.
export const commishLeagues = () => (State.leagues || []).filter(l => l.commish && l.leagueType === 'dynasty');
// The draft each league is waiting for, as of its last sync.
export const nextDraftSeason = (l) => leagueDraftYears(l)[0];
// Whether a league's draft order is worth a look: from its playoffs until its rookie draft is held (the sync after it moves
// the draft season on a year). Only the Dashboard's line asks; a tool wanted all season drops this there (renderCommishLinks).
export const orderInSeason = (l, now = new Date()) => now.getFullYear() >= nextDraftSeason(l)
    || Number(State.currentNflWeek) >= (Number(l.playoffStart) || 15);

export function loadOrderData(leagueId, { force = false } = {}) {
    const hit = loaded.get(leagueId);
    const synced = (State.leagues || []).find(l => l.leagueId === leagueId)?.lastSyncedAt;
    if (hit && !force && hit.synced === synced && Date.now() - hit.at < FRESH_MS) return hit.promise;
    const promise = fetchOrderData(leagueId);
    loaded.set(leagueId, { at: Date.now(), synced, promise });
    promise.catch(() => { if (loaded.get(leagueId)?.promise === promise) loaded.delete(leagueId); });
    return promise;
}

const isUpcoming = (league) => ['pre_draft', 'drafting'].includes(league.status);
const list = (answer, what) => { if (!Array.isArray(answer)) throw new Error(`Sleeper didn't send the ${what}.`); return answer; };

async function fetchOrderData(leagueId) {
    const [current, traded] = await Promise.all([getSleeperLeague(leagueId), getSleeperTradedPicks(leagueId)]);
    const upcoming = isUpcoming(current);
    const season = Number(current.season) + (upcoming ? 0 : 1);
    const rounds = Math.max(1, Number(current.settings?.draft_rounds) || 4);
    const prevId = String(current.previous_league_id || '');
    const base = { season, rounds, traded: list(traded, 'traded picks') };
    // A league in its first season, before its first game.
    if (upcoming && !(Number(prevId) > 0)) return { ...base, league: current, rosters: [], winners: [], results: {} };
    const id = upcoming ? prevId : leagueId;
    const [league, rosters, winners] = await Promise.all([
        upcoming ? getSleeperLeague(id) : current, getSleeperLeagueRosters(id), getSleeperWinnersBracket(id),
    ]);
    return { ...base, league, rosters: list(rosters, 'rosters'), winners, results: await lateResults(id, league, winners) };
}

// { match: winner's roster id } for the games that are over but have no winner in Sleeper's bracket yet: it writes them down
// hours after a round's last game (F52). From the scores of all the round's weeks; a tie says nothing.
// The place games too: the picks by final place wait for them (F78).
// A failed request fails the load: without the scores, the page would call finished games unplayed.
async function lateResults(id, league, winners) {
    // Opened straight on this page, the app may not know the week yet.
    let week = State.currentNflWeek, season = State.currentNflSeason;
    if (week == null) {
        const now = await getNflState();
        if (typeof now?.week !== 'number') throw new Error("Sleeper didn't send the week.");
        week = now.week;
        season = now.league_season || now.season;
    }
    const past = Number(league.season) < Number(season);
    const over = (w) => past || w < week;
    const rounds = Math.max(0, ...winners.filter(g => !(Number(g.p) > 1)).map(g => Number(g.r)));
    const late = winners.map(g => ({ g, weeks: roundWeeks(league.settings, Number(g.r), rounds) }))
        .filter(({ g, weeks }) => g.w == null && g.t1 != null && g.t2 != null && weeks.length && weeks.every(over));
    const weeks = [...new Set(late.flatMap(x => x.weeks))];
    const scores = new Map(await Promise.all(weeks.map(async w => [w, await getSleeperMatchups(id, w)])));
    const results = {};
    late.forEach(({ g, weeks }) => {
        let diff = 0;
        for (const w of weeks) {
            const [a, b] = [g.t1, g.t2].map(t => (scores.get(w) || []).find(m => m.roster_id === t));
            if (!a || !b || a.matchup_id == null || a.matchup_id !== b.matchup_id) return;
            diff += Math.round(((a.custom_points ?? a.points) || 0) * 100) - Math.round(((b.custom_points ?? b.points) || 0) * 100);
        }
        if (diff) results[g.m] = diff > 0 ? g.t1 : g.t2;
    });
    return results;
}
