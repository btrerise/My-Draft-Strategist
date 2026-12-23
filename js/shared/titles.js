// --- YOUR LEAGUE TITLES, EVERY SEASON (improvements E1) ---
// How many leagues you've won, for the Guide's champion octopus (js/shared/ui/easterEggs.js). This season's come from the
// playoff brackets Lineup Strategist loads anyway (js/mls/week/playoffBrackets.js); countTitles() asks Sleeper about
// every season since 2017, including leagues you've left. That's a few requests for each old league, so only the
// octopus's own taps start it, and a season that's over is asked about once.
import { findUserRoster, getSleeperLeagueRosters, getSleeperUser, getSleeperUserLeagues, getSleeperWinnersBracket } from './api/sleeper.js';
import { KEYS } from './storage/keys.js';

const FIRST_SEASON = 2017; // Sleeper's first with leagues
const PARALLEL = 6;

// The league's title is roster rosterId's: it won the final (p: 1 in Sleeper's winners' bracket).
export const wonTitle = (winners, rosterId) => rosterId != null && Array.isArray(winners) && winners.some(g => g && Number(g.p) === 1 && g.w === rosterId);

// A guillotine league has no bracket: its champion is the one roster never eliminated, once the league is complete.
export function lastStanding(rosters) {
    const alive = rosters.filter(r => !(r.settings && r.settings.eliminated));
    return rosters.length > 1 && alive.length === 1 ? alive[0].roster_id : null;
}

// A season is over for good from March: every league's final has been played and entered.
export const seasonIsOver = (season, now = new Date()) => now >= new Date(season + 1, 2, 1);

// The season being played on a date: January and February belong to last year's.
const seasonNow = (now) => now.getFullYear() - (now.getMonth() < 2 ? 1 : 0);

// What's saved: { leagues: { the id of each league you won: its season }, checked: { userId: [seasons asked about in full] } }.
const isMap = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
function readTitles() {
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(KEYS.mls.titles)); } catch (e) { /* unreadable: start over */ }
    const { leagues, checked } = saved || {};
    return { leagues: isMap(leagues) ? leagues : {}, checked: isMap(checked) ? checked : {} };
}
function saveTitles(change) {
    const titles = readTitles();
    change(titles);
    try { localStorage.setItem(KEYS.mls.titles, JSON.stringify(titles)); } catch (e) { /* storage full or blocked: asked again next time */ }
}

// The season of each title you've won, oldest first: [2022, 2023, 2023].
export const titleSeasons = () => Object.values(readTitles().leagues).map(Number).sort((a, b) => a - b);
export function rememberTitle(leagueId, season) {
    if (readTitles().leagues[leagueId] !== season) saveTitles(t => { t.leagues[leagueId] = season; });
}
// Sleeper now says someone else won: a stat correction or a commissioner's fix.
export function forgetTitle(leagueId) {
    if (readTitles().leagues[leagueId]) saveTitles(t => { delete t.leagues[leagueId]; });
}

// A saved league's season. One synced before sync kept it: the season it was last synced in.
export const leagueSeason = (l) => Number(l.season) || seasonNow(new Date(l.lastSyncedAt || Date.now()));

// The Sleeper usernames this browser's leagues and drafts came from.
function usernames() {
    const names = new Map(); // lower case -> as typed
    const add = (name) => { const n = String(name || '').trim(); if (n && n !== 'Manual') names.set(n.toLowerCase(), n); };
    try { Object.values(JSON.parse(localStorage.getItem(KEYS.mls.leagues)) || {}).forEach(l => add(l && l.username)); } catch (e) { /* none */ }
    try { add(localStorage.getItem(KEYS.mds.username)); } catch (e) { /* storage blocked */ }
    return [...names.values()];
}

async function wonLeague(league, userId) {
    const winners = await getSleeperWinnersBracket(league.league_id);
    const guillotine = !winners.length && Number(league.settings && league.settings.type) === 3 && league.status === 'complete';
    if (!guillotine && !winners.some(g => g && Number(g.p) === 1 && g.w)) return false;
    const rosters = await getSleeperLeagueRosters(league.league_id);
    const mine = findUserRoster(rosters, userId);
    if (!mine) return false;
    return guillotine ? lastStanding(rosters) === mine.roster_id : wonTitle(winners, mine.roster_id);
}

async function checkUser(username, now) {
    const { user_id: userId } = await getSleeperUser(username);
    const done = readTitles().checked[userId] || [];
    const seasons = [];
    for (let s = now.getFullYear(); s >= FIRST_SEASON; s--) if (!done.includes(s)) seasons.push(s);
    const queue = [];
    const lanes = () => Promise.all(Array.from({ length: PARALLEL }, async () => { while (queue.length) await queue.shift()(); }));
    const left = new Map(); // season -> its leagues still to answer; one that fails keeps the season open
    const settle = (season) => {
        left.set(season, left.get(season) - 1);
        if (left.get(season) || !seasonIsOver(season, now)) return;
        saveTitles(t => { t.checked[userId] = [...new Set([...(t.checked[userId] || []), season])]; });
    };
    const found = [];
    for (const season of seasons) {
        queue.push(async () => {
            try {
                // This season's unfinished leagues have no champion yet.
                const leagues = (await getSleeperUserLeagues(userId, season) || []).filter(l => seasonIsOver(season, now) || l.status === 'complete');
                found.push(...leagues.map(l => [l, season]));
                left.set(season, leagues.length + 1);
                settle(season);
            } catch (e) { /* asked again next time */ }
        });
    }
    await lanes();
    for (const [league, season] of found) {
        queue.push(async () => {
            try {
                if (await wonLeague(league, userId)) rememberTitle(league.league_id, season);
                settle(season);
            } catch (e) { /* asked again next time */ }
        });
    }
    await lanes();
}

// Looks for your titles in every season Sleeper has (titleSeasons has them after). Never throws: what can't be reached isn't counted this time.
let counting = null;
export function countTitles(now = new Date()) {
    counting ||= (async () => {
        for (const name of usernames()) await checkUser(name, now).catch(() => {});
    })().finally(() => { counting = null; });
    return counting;
}
