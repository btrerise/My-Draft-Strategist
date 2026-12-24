// --- A LEAGUE'S FINISHED WEEKS, KEPT IN THE BROWSER (improvements Q2b) ---
// A league's transactions and matchups for a week that's over don't change, but every visit asked Sleeper for them again
// (docs/improvements/network.md, card 2). Once a week is finished, Sleeper's answer is kept in IndexedDB
// (js/shared/storage/idb.js) and read from there on later visits.
//
// Benton's terms: a week is finished two NFL weeks later (waivers and stat corrections have settled by then), and a Sync All
// you tap forgets the most recent finished week, in case a commissioner reversed something in it. Nothing else clears them.
//
// Only for a league of the season being played, or an earlier season opened in the Scoreboard's year menu (S63, all of it
// finished; a saved league not renewed yet can still trade under last season's id). A league renewed for next year has none
// of these weeks behind it, and in the preseason Sleeper's `week` counts preseason weeks. A league with no `season` (last
// synced before E1) is asked as before.
import { cacheData, deleteCachedRange, getCachedData } from '../../shared/storage/idb.js';
import { getSleeperMatchups, getSleeperTransactions } from '../../shared/api/sleeper.js';
import { State } from '../state.js';

const SETTLED_AFTER = 2; // NFL weeks
const FETCH = { matchups: getSleeperMatchups, transactions: getSleeperTransactions };

// IndexedDB entries (not localStorage keys): finished_<season>_<week>_<matchups | transactions>_<league id>, the week before
// the league so one range covers a week in every league. (FAAB's finished weeks are faab_bids3_, scout/faabHistory.js.)
const weekPrefix = (season, week) => `finished_${season}_${week}_`;
const cacheKey = (kind, league, week) => `${weekPrefix(league.season, week)}${kind}_${league.leagueId}`;

export function isFinishedWeek(league, week) {
    if (!league || league.season == null || !State.currentNflSeason) return false;
    if (Number(league.season) < Number(State.currentNflSeason)) return !!league.currentId && week >= 1; // an earlier season (S63)
    return Number(league.season) === Number(State.currentNflSeason)
        && (State.currentSeasonType === 'regular' || State.currentSeasonType === 'post')
        && week >= 1 && week <= State.currentNflWeek - SETTLED_AFTER;
}

// What Sleeper answers for a league's week: the kept copy of a finished week, else Sleeper (kept if the week is finished).
// fresh: skip the kept copy and replace it (a Refresh). Rejects when Sleeper does; without IndexedDB it just asks.
async function leagueWeek(kind, league, week, { fresh = false } = {}) {
    const key = isFinishedWeek(league, week) ? cacheKey(kind, league, week) : null;
    if (key && owed) forgetLatestFinishedWeek();
    if (key) await forgetting;
    if (key && !fresh) {
        try {
            const kept = await getCachedData(key);
            if (Array.isArray(kept)) return kept;
        } catch (e) { /* no IndexedDB (private window): ask Sleeper */ }
    }
    const got = await FETCH[kind](league.leagueId, week);
    // An empty matchups answer isn't a played week, so it's asked again next time. No transactions is a real answer.
    if (key && Array.isArray(got) && (got.length || kind === 'transactions')) cacheData(key, got).catch(() => {});
    return got;
}
export const leagueMatchups = (league, week, opts) => leagueWeek('matchups', league, week, opts);
export const leagueTransactions = (league, week, opts) => leagueWeek('transactions', league, week, opts);

// Sync All: forget the most recent finished week, in every league. Never rejects. Tapped before Sleeper's week is known (a
// slow phone), it's owed until a finished week is next read; reads wait for one under way.
let owed = false;
let forgetting = null;
const weekKnown = () => State.currentNflWeek != null && !!State.currentNflSeason;
export function forgetLatestFinishedWeek() {
    owed = !weekKnown();
    if (owed) return Promise.resolve();
    const week = State.currentNflWeek - SETTLED_AFTER;
    if (!(week >= 1)) return Promise.resolve();
    const prefix = weekPrefix(State.currentNflSeason, week);
    forgetting = deleteCachedRange(prefix, `${prefix}\uffff`).catch(() => { /* no IndexedDB: nothing was kept */ });
    return forgetting;
}
