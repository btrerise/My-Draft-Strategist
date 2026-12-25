// --- EARLIER SEASONS, FETCHED WHEN YOU OPEN THEM (improvements S63) ---
// The Scoreboard's year menu (week/thisWeek.js) asks here which seasons your leagues have and, once you pick one, for each
// league as it was then: its settings, teams and your roster, under that season's own id (leagues/pastSeasons.js). Nothing
// is copied into localStorage. A finished season doesn't change, so Sleeper's answers are kept in IndexedDB beside its weeks
// (leagues/finishedWeeks.js); without IndexedDB, for the visit.
import { getSleeperLeague, getSleeperLeagueRosters, getSleeperLeagueUsers, getSleeperUser, getSleeperUserLeagues } from '../../shared/api/sleeper.js';
import { cacheData, getCachedData } from '../../shared/storage/idb.js';
import { State } from '../state.js';
import { saveLeagues } from '../save.js';
import { eachLimited } from '../../shared/eachLimited.js';
import { isManualLeague, seasonResults } from './manualRecord.js';
import { findPastSeasons, leagueIdIn, pastLeagueFrom, previousLeagueId, seasonsKnown, seasonsOf, stillLeft } from './pastSeasons.js';

const PARALLEL = 5;
const LAST_WEEK = 18;
// The week an earlier season opens on, and its last until your leagues say otherwise. The NFL had a week less before 2021.
export const titleWeekOf = (season) => (Number(season) < 2021 ? 16 : 17);

const sleeperLeagues = () => (State.leagues || []).filter(l => l && l.leagueId && !isManualLeague(l));
// With the ones you've left and added (S78, leagues/leftLeagues.js).
const everyLeague = () => { const saved = sleeperLeagues(); return [...saved, ...stillLeft(State.pastLeagues, saved)]; };

// The seasons the menu lists before this one, newest first: [{ season, count }]. A league that moved to next year while
// Sleeper is still on this one has this year's weeks under its old id, so this year is listed too.
export function pastYears() {
    const now = Number(State.currentNflSeason);
    if (!now) return [];
    const moved = sleeperLeagues().some(l => Number(l.season) > now);
    const counts = new Map(seasonsOf(everyLeague()).map(s => [s.season, s.count]));
    (State.leagues || []).filter(isManualLeague).forEach(l => Object.keys(l.manualResults || {}).forEach(y => {
        if (Object.keys(seasonResults(l, y)).length) counts.set(Number(y), (counts.get(Number(y)) || 0) + 1);
    }));
    return [...counts].map(([season, count]) => ({ season, count }))
        .filter(({ season }) => season < now || (season === now && moved && lastWeekOf(season) >= 1))
        .sort((a, b) => b.season - a.season);
}
// Whether a season has been played: an earlier one, or this one once Sleeper is past its regular season (its `week` then
// counts playoff weeks, or is 0).
export const seasonOver = (season) => Number(season) < Number(State.currentNflSeason) || ['post', 'off'].includes(State.currentSeasonType);
// The latest week to show of a season: the last one your leagues played, or in this one the week before Sleeper's.
export function lastWeekOf(season) {
    if (!seasonOver(season)) return State.currentSeasonType === 'pre' ? 0 : Math.min(LAST_WEEK, (State.currentNflWeek || 1) - 1);
    const synced = (pastSeason(season)?.leagues || []).map(l => l.lastWeek || 0);
    const entered = (State.leagues || []).filter(isManualLeague).flatMap(l => Object.keys(seasonResults(l, season)).map(Number));
    return Math.max(...(synced.length ? synced : [titleWeekOf(season)]), ...entered);
}

// Your user id, from the username each league was synced with.
const userIds = new Map();
export function userIdOf(username) {
    const key = String(username || '').toLowerCase();
    if (!userIds.has(key)) {
        userIds.set(key, getSleeperUser(username).then(u => u.user_id));
        userIds.get(key).catch(() => userIds.delete(key));
    }
    return userIds.get(key);
}

// Looks up the earlier seasons of leagues that don't have them yet, and saves their ids. Resolves to whether any were
// added. A league Sleeper didn't answer for is asked about again the next time the Scoreboard opens.
let lookup = null;
const gone = new Set(); // leagues whose last season was deleted on Sleeper: not asked about again this visit
export function lookUpPastSeasons() {
    if (!lookup) lookup = lookUp().finally(() => { lookup = null; });
    return lookup;
}
async function lookUp() {
    let changed = false;
    // Undefined: last synced before the app saved it. null: Sleeper says it has none.
    const asking = sleeperLeagues().filter(l => !gone.has(l.leagueId) && (l.previousId === undefined || !seasonsKnown(l)));
    await eachLimited(asking, PARALLEL, async (l) => {
        try {
            const previousId = l.previousId === undefined ? previousLeagueId(await getSleeperLeague(l.leagueId)) : l.previousId;
            const found = await findPastSeasons({ ...l, previousId }, (id) => getSleeperLeague(id, { nullIfGone: true }));
            // A sync may have replaced the league object meanwhile.
            const now = State.leagues.find(x => x.leagueId === l.leagueId);
            if (!now) return;
            now.previousId = previousId;
            if (found.length) now.pastSeasons = await markAway(found, l.username);
            else if (previousId) gone.add(l.leagueId);
            changed = true;
        } catch (e) { /* asked again next time */ }
    });
    if (changed) saveLeagues({ silent: true });
    return changed;
}

// Marks the seasons you weren't in the league, so the menu doesn't offer or count them. Sleeper lists your leagues by
// season, one request for all of them; if it doesn't answer, the season stays in the menu and says so when opened.
const myLeagues = new Map(); // `${userId}|${season}` -> Promise of a Set of league ids, or null
async function markAway(found, username) {
    const userId = await userIdOf(username).catch(() => null);
    if (!userId) return found;
    return Promise.all(found.map(async (s) => {
        const key = `${userId}|${s.season}`;
        if (!myLeagues.has(key)) myLeagues.set(key, getSleeperUserLeagues(userId, s.season).then(list => new Set(list.map(l => String(l.league_id)))).catch(() => { myLeagues.delete(key); return null; }));
        const mine = await myLeagues.get(key);
        return mine && !mine.has(s.id) ? { ...s, away: true } : s;
    }));
}

// season -> { leagues (pastLeagueFrom's shape, in your list's order), failed: [names] }, once loaded.
const seasons = new Map();
const loading = new Map();
export const pastSeason = (season) => seasons.get(Number(season)) || null;
export const pastSeasonLoading = (season) => loading.has(Number(season));

const seasonKey = (season, id) => `finished_${season}_league_${id}`;
async function answersFor(season, id) {
    try {
        const kept = await getCachedData(seasonKey(season, id));
        if (kept && kept.data) return kept;
    } catch (e) { /* no IndexedDB: ask Sleeper */ }
    const [data, users, rosters] = await Promise.all([getSleeperLeague(id), getSleeperLeagueUsers(id), getSleeperLeagueRosters(id)]);
    if (!Array.isArray(users) || !Array.isArray(rosters)) throw new Error('Sleeper sent an error instead of the teams.');
    const got = { data, users, rosters };
    if (data && data.status === 'complete') cacheData(seasonKey(season, id), got).catch(() => {});
    return got;
}

// Each of your leagues as it was in `season`. A league you weren't in then is left out. Never rejects: a league that
// didn't load is named in `failed`, and asked for again on the next call.
export function loadPastSeason(season) {
    const y = Number(season);
    const had = seasons.get(y);
    if (had && !had.failed.length && had.key === listKey(y)) return Promise.resolve(had);
    if (!loading.has(y)) loading.set(y, load(y).finally(() => loading.delete(y)));
    return loading.get(y);
}
// The ids a season is made of, and the saved leagues they're of: one more synced league, a chain just looked up, or a
// league moved to its new season loads it again.
const listKey = (y) => everyLeague().map(l => [leagueIdIn(l, y), l.leagueId]).filter(([id]) => id).join(' ');
export const pastSeasonStale = (season) => !!pastSeason(season) && pastSeason(season).key !== listKey(Number(season));

async function load(y) {
    const key = listKey(y);
    const byId = new Map();
    const failed = [];
    const wanted = new Map(); // one entry for a league saved under both ids
    everyLeague().forEach(l => { const id = leagueIdIn(l, y); if (id && !wanted.has(id)) wanted.set(id, l); });
    await eachLimited([...wanted], PARALLEL, async ([id, l]) => {
        try {
            const [answers, userId] = await Promise.all([answersFor(y, id), userIdOf(l.username)]);
            const past = pastLeagueFrom(l, { ...answers, userId });
            if (past) byId.set(id, past);
        } catch (e) { failed.push(l.name || 'Unnamed league'); }
    });
    const out = { key, failed, leagues: [...wanted.keys()].map(id => byId.get(id)).filter(Boolean) };
    seasons.set(y, out);
    return out;
}
