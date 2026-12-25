// Your team in a rookie draft, the rules (improvements S76): every team's players with the picks made so far, how your
// positions rank in the league (Power Rankings' math) and which are thin. Pure, for tests/unit/rookieTeam.test.mjs;
// rookieTeamView.js asks Sleeper and draws it. It informs and never reorders your list.
import { computePositionalPower, POWER_POSITIONS, POWER_UNRANKED_RANK, powerTier } from '../shared/power.js';
import { normalizeName } from '../shared/names.js';

const RANK_FIELD = { QB: 'qbRank', RB: 'rbRank', WR: 'wrRank', TE: 'teRank' };
const SCORED = ['QB', 'RB', 'WR', 'TE', 'K', 'DEF'];

/**
 * Who has whom: { [rosterId]: [Sleeper player id] }. Sleeper adds the drafted rookies to the rosters only once the draft is
 * over, so the picks made so far are added here; a player who's already on a roster stays where Sleeper has him (he may
 * have been traded, or dropped once the draft was over). `before`: without anyone from this draft.
 */
export function teamsNow({ rosters, picks, complete }) {
    const drafted = new Set(picks.map(p => String(p.player_id)));
    const now = {}, before = {}, held = new Set();
    rosters.forEach(r => {
        const ids = [...new Set((r.players || []).map(String))];
        ids.forEach(id => held.add(id));
        now[r.roster_id] = ids;
        before[r.roster_id] = ids.filter(id => !drafted.has(id));
    });
    if (!complete || ![...drafted].some(id => held.has(id))) {
        picks.forEach(p => {
            const id = String(p.player_id);
            if (held.has(id) || !now[p.roster_id]) return;
            held.add(id);
            now[p.roster_id].push(id);
        });
    }
    return { now, before };
}

/** Your set, with the drafted rookies it doesn't have yet added at FantasyCalc's rank. Yours is never changed. */
export function withMissingRookies(own, market, rookieNames) {
    const has = new Set(own.map(r => r.cleanName));
    const missing = new Set(rookieNames.filter(n => n && !has.has(n)));
    const added = (market || []).filter(r => missing.has(r.cleanName)).map(r => ({ ...r, rank: r.rank ?? r.marketVal }));
    return { rankings: added.length ? [...own, ...added] : own, missing: missing.size, added: added.length };
}

/**
 * How your team stands. infoOf(id) -> { name, pos, team } | null; rankings: [{ cleanName, rank }]; mine: your roster id.
 * Returns { teams, positions: { QB: { rank, was, thin, players }, ... }, others } or null when your team has nobody.
 * rank is null with no rankings. `was`: the rank before this draft, when it was another one.
 */
export function standing({ rosters, picks, complete, mine, rankings, infoOf, teamsInDraft }) {
    const { now, before } = teamsNow({ rosters, picks, complete });
    const powerOf = (teams) => {
        const globalRosterMap = {}, globalPosMap = {};
        Object.entries(teams).forEach(([owner, ids]) => ids.forEach(id => {
            const info = infoOf(id);
            const clean = info && normalizeName(info.name);
            if (!clean) return;
            globalRosterMap[clean] = owner;
            globalPosMap[clean] = info.pos;
        }));
        return computePositionalPower({ globalRosterMap, globalPosMap }, rankings);
    };
    const ranked = rankings.length > 0;
    const power = ranked ? powerOf(now) : [];
    const me = power.find(t => t.owner === String(mine));
    const was = ranked && picks.length ? powerOf(before).find(t => t.owner === String(mine)) : null;
    const total = Math.max(power.length, teamsInDraft || 0);

    const rankByName = new Map(rankings.map(r => [r.cleanName, r.rank ?? r.marketVal]));
    const pickById = new Map(picks.map(p => [String(p.player_id), p]));
    const players = (now[mine] || []).map(id => {
        const info = infoOf(id) || { name: `Player ${id}`, pos: '', team: '' };
        const rank = rankByName.get(normalizeName(info.name));
        const pick = pickById.get(id);
        // Only a pick you made yourself: a rookie you traded for was somebody else's.
        return { id, ...info, rank: rank ?? null, pick: pick && String(pick.roster_id) === String(mine) ? pick : null, rookie: !!pick };
    }).sort((a, b) => (a.rank ?? POWER_UNRANKED_RANK) - (b.rank ?? POWER_UNRANKED_RANK) || a.name.localeCompare(b.name));

    const positions = {};
    POWER_POSITIONS.forEach(pos => {
        const rank = me ? me[RANK_FIELD[pos]] : null;
        const old = was ? was[RANK_FIELD[pos]] : null;
        positions[pos] = {
            rank, was: old && old !== rank ? old : null,
            thin: rank != null && powerTier(rank, total) === 'weak',
            players: players.filter(p => p.pos === pos),
        };
    });
    const rest = players.filter(p => !POWER_POSITIONS.includes(p.pos));
    const others = [...new Set([...SCORED.slice(4), ...rest.map(p => p.pos)])]
        .map(pos => ({ pos: pos || 'Other', players: rest.filter(p => p.pos === pos) })).filter(g => g.players.length);
    return { teams: total, positions, others };
}

/**
 * The rankings Lineup Strategist uses for this league: its dynasty set, else a list loaded for that league alone. A league
 * that renewed is found by last season's id until Lineup Strategist has moved it. Null when it has none.
 */
export function leagueRankings(leagues, sets, { leagueId, previousId }) {
    const saved = Array.isArray(leagues) ? leagues : [];
    const league = [leagueId, previousId].filter(Boolean).map(id => saved.find(l => String(l?.leagueId) === String(id))).find(Boolean);
    if (!league) return null;
    const set = league.rosRankingSetId && Array.isArray(sets) ? sets.find(s => s?.id === league.rosRankingSetId) : null;
    if (Array.isArray(set?.data) && set.data.length) return { name: set.name || '', data: set.data };
    if (Array.isArray(league.rosRankings) && league.rosRankings.length) return { name: '', data: league.rosRankings };
    return null;
}

export const ordinal = (n) => {
    const tens = n % 100;
    return `${n}${tens > 10 && tens < 14 ? 'th' : { 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th'}`;
};
