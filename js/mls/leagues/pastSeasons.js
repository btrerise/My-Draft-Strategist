// --- A RENEWED LEAGUE'S EARLIER SEASONS (improvements S63) ---
// Sleeper keeps every season of a league online under its own id, each naming the one before it (previous_league_id). A
// saved league keeps only those ids: previousId (from each sync) and pastSeasons ([{ season, id }], newest first; away:
// true for one you weren't in, which stays for the ids before it), looked
// up once and carried by Backup with the league. An earlier season's league, teams and rosters are asked for when it opens.
// Pure but for the functions passed in, for the unit tests.
import { findUserRoster } from '../../shared/api/sleeper.js';
import { seasonLastWeek } from '../scout/faab.js';
import { isGuillotine, playsMedian, seasonRecord, teamNamesFrom } from '../week/scoreboard.js';

const MAX_SEASONS = 15; // Sleeper's first leagues are 2017's; also stops a chain that loops

// A league's previous season's id, or null (Sleeper answers null, "" or "0" for a league that wasn't renewed).
export function previousLeagueId(leagueData) {
    const id = String((leagueData && leagueData.previous_league_id) || '');
    return id && id !== '0' ? id : null;
}

// Whether every earlier season is known: the kept list starts at the league's previous season.
export const seasonsKnown = (league) => !league.previousId || (league.pastSeasons || [])[0]?.id === league.previousId;

// The league's earlier seasons, newest first. Follows previousId back until a season it already has, so next year's renewal
// asks about one. Rejects when Sleeper can't be reached: the list isn't complete, so the caller doesn't keep it.
export async function findPastSeasons(league, fetchLeague) {
    const kept = league.pastSeasons || [];
    const found = [];
    const seen = new Set([league.leagueId]);
    let id = league.previousId || null;
    while (id && !seen.has(id) && found.length < MAX_SEASONS) {
        const at = kept.findIndex(s => s.id === id);
        if (at !== -1) return [...found, ...kept.slice(at)];
        seen.add(id);
        const data = await fetchLeague(id);
        if (!data || !Number(data.season)) break; // deleted on Sleeper
        found.push({ season: Number(data.season), id });
        id = previousLeagueId(data);
    }
    return found;
}

// The league's id in a season, or null (none, or you weren't in it). A league that moved in February is already next season's while Sleeper still
// shows the last one, so this asks by season rather than taking leagueId for the current one.
export function leagueIdIn(league, season) {
    const y = Number(season);
    if (Number(league.season) === y) return league.leagueId;
    return (league.pastSeasons || []).find(s => s.season === y && !s.away)?.id || null;
}

// The seasons with at least one of your leagues, newest first: [{ season, count }].
export function seasonsOf(leagues) {
    const counts = new Map();
    (leagues || []).forEach(l => {
        const years = new Set([Number(l.season), ...(l.pastSeasons || []).filter(s => !s.away).map(s => s.season)]);
        years.forEach(y => { if (y) counts.set(y, (counts.get(y) || 0) + 1); });
    });
    return [...counts].map(([season, count]) => ({ season, count })).sort((a, b) => b.season - a.season);
}

// The last week a league played: its final's, two-week rounds counted (playoff_round_type 1: the final, 2: every round). A
// league with no playoffs can play to the NFL's last week.
function lastWeekFrom(s, season) {
    const start = Number(s.playoff_week_start) || 0, nflLast = season < 2021 ? 17 : 18;
    if (!start || isGuillotine(s)) return nflLast;
    const last = seasonLastWeek(s), type = Number(s.playoff_round_type) || 0;
    return Math.min(nflLast, last + (type === 2 ? last - start + 1 : type === 1 ? 1 : 0));
}

// An earlier season's league in the shape the week views read, from Sleeper's answers for its id. Your team is found by
// your user id, not the saved rosterId. null when you weren't in the league that season. What's yours on the saved league
// ($ Paid) comes along; its settings, slots and scoring are that season's own.
export function pastLeagueFrom(league, { data, users, rosters, userId }) {
    const mine = Array.isArray(rosters) ? findUserRoster(rosters, userId) : null;
    if (!data || !mine) return null;
    const s = data.settings || {};
    return {
        leagueId: String(data.league_id), season: Number(data.season) || null, name: data.name || league.name,
        currentId: league.leagueId, paid: !!league.paid, rosterId: mine.roster_id,
        formatBadge: s.best_ball === 1 ? 'Best Ball' : '',
        leagueType: s.type === 2 ? 'dynasty' : (s.type === 1 ? 'keeper' : 'redraft'),
        starterSlots: Array.isArray(data.roster_positions) ? data.roster_positions.filter(p => p !== 'BN') : null,
        teamNames: teamNamesFrom(users, rosters), medianMatch: playsMedian(s), guillotine: isGuillotine(s),
        playoffStart: Number(s.playoff_week_start) || 0, playoffRoundType: Number(s.playoff_round_type) || 0,
        lastWeek: lastWeekFrom(s, Number(data.season)), maxSubs: Number(s.max_subs) || 0, record: seasonRecord(rosters, mine.roster_id, data),
        // Who ended the season on the taxi squad or IR: left out of "Best possible" (week/thisWeek.js, pastWeekModel).
        roster: [...(mine.taxi || []).map(id => ({ id, isTaxi: true })), ...(mine.reserve || []).map(id => ({ id, isReserve: true }))],
    };
}

// Leagues saved twice: last season's under its old id beside the one renewed from it (added by hand before F35 asked).
// [{ old, copy }], in list order. Not one you've said to leave alone (copy.keptTwice).
export function savedTwice(leagues) {
    const byId = new Map((leagues || []).map(l => [l.leagueId, l]));
    return (leagues || []).flatMap(copy => {
        const ids = [copy.previousId, ...(copy.pastSeasons || []).map(s => s.id)];
        const old = ids.map(id => byId.get(id)).find(l => l && l !== copy);
        return old && !copy.keptTwice ? [{ old, copy }] : [];
    });
}

// Keep one of a league saved twice: the older copy takes the newer one's synced data at once, so it's never left with last
// season's roster if the sync after it fails. What's yours on the older copy stays. It still has its old id (moveLeagueId).
const YOURS = ['rosRankings', 'weeklyRankings', 'rosRankingsUpdatedAt', 'weeklyRankingsUpdatedAt', 'rosRankingSetId', 'weeklyRankingSetId',
    'seasonRankingSetId', 'powerCompeting', 'qbMarketPrices', 'rosterSortSeason', 'keeperStyle', 'seasonMovedToRos', 'paid', 'leagueId'];
export function takeSyncedData(old, copy) {
    const yours = Object.fromEntries(YOURS.map(k => [k, old[k]]));
    return Object.assign(old, copy, yours);
}

// Every league id your saved leagues reach: their own and their earlier seasons'.
const idsOf = (leagues) => new Set((leagues || []).flatMap(l => [l.leagueId, l.previousId, ...(l.pastSeasons || []).map(s => s.id)]).filter(Boolean));

// Leagues you've left that you added to past seasons (S78), without any a saved league now reaches (you're back in it).
export function stillLeft(pastLeagues, saved) {
    const ids = idsOf(saved);
    return (Array.isArray(pastLeagues) ? pastLeagues : []).filter(l => l && l.leagueId && ![l.leagueId, ...(l.pastSeasons || []).map(s => s.id)].some(id => ids.has(id)));
}

// found: [{ id, previousId, name, season, username }], Sleeper's leagues of yours in earlier seasons. One entry a league,
// its seasons joined by previousId, without the saved leagues' own: { leagueId, season, name, username, pastSeasons }, as a
// saved league has them, and was: its name before the last one. The ones you were in longest first, then the newest.
export function groupLeftLeagues(found, saved) {
    const ids = idsOf(saved);
    const byId = new Map(found.filter(l => !ids.has(l.id)).map(l => [l.id, l]));
    const followed = new Set([...byId.values()].map(l => l.previousId));
    return [...byId.values()].filter(l => !followed.has(l.id)).map(last => {
        const chain = [];
        for (let l = byId.get(last.previousId); l && l !== last && !chain.includes(l); l = byId.get(l.previousId)) chain.push(l);
        return {
            leagueId: last.id, season: last.season, name: last.name, username: last.username,
            pastSeasons: chain.map(l => ({ season: l.season, id: l.id })),
            was: chain.map(l => l.name).find(n => n !== last.name) || null,
        };
    }).sort((a, b) => b.pastSeasons.length - a.pastSeasons.length || b.season - a.season || a.name.localeCompare(b.name));
}

// The added leagues after a Save of the list: rows (groupLeftLeagues') and the ids checked in it. An added league is its
// row's by any of its seasons, as its row moves to a newer id when it's played another. One with no row (its username
// isn't saved any more) wasn't yours to uncheck, so it stays.
const chainIds = (l) => [l.leagueId, ...(l.pastSeasons || []).map(s => s.id)];
export const isAdded = (row, pastLeagues) => { const ids = new Set(chainIds(row)); return (pastLeagues || []).some(l => chainIds(l).some(id => ids.has(id))); };
export function saveLeftLeagues(pastLeagues, rows, checkedIds) {
    const checked = rows.filter(r => checkedIds.has(r.leagueId));
    return {
        next: [...(pastLeagues || []).filter(l => !isAdded(l, rows)), ...checked.map(({ was, ...l }) => l)],
        added: checked.filter(r => !isAdded(r, pastLeagues)),
        removed: rows.filter(r => !checkedIds.has(r.leagueId) && isAdded(r, pastLeagues)),
    };
}
