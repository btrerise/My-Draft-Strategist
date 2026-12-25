// The start card's "Use market rankings" (improvements U2a): FantasyCalc's values for every league with no ROS rankings,
// each for its own format. Auto-Fetch (rosFetch.js) makes one set, in the open league's format, and offers it to the others.
import { fetchMarketConsensusData } from '../../shared/api/market.js';
import { getActiveLeague, isBestBallLeague } from '../helpers.js';
import { ensureLineupProjections } from '../lineup/gameInfo.js';
import { ensureMarketMoves } from '../main.js';
import { getLeagueRankings, hydrateRankingsForLeague } from '../leagues/sync.js';
import { reoptimizeProjectionlessLeagues } from '../render/dashboard.js';
import { optimizeLineup } from '../render/lineup.js';
import { saveRankingSets } from '../save.js';
import { keepMarketSet, leagueMarketFormat } from '../scout/marketDisconnect.js';
import { marketFormatOf } from '../scout/marketSets.js';
import { State } from '../state.js';
import { groupByFormat } from './marketFormats.js';
import { rosRowsFromMarket } from './rosFetch.js';
import { SEASON_SET_KEY } from './season.js';

// Fetches every format before saving anything, so a failure (thrown) leaves the leagues as they were. Returns the
// leagues it filled (then call redoLineups), or null when the browser had no room (the save says so).
export async function loadMarketRankingsForLeagues() {
    const leagues = State.leagues.filter(l => !getLeagueRankings(l, 'ros'));
    const groups = groupByFormat(leagues.map(l => ({ id: l.leagueId, teams: l.settings?.teams, ...leagueMarketFormat(l) })));
    const fetched = await Promise.all(groups.map(async (g) => {
        const { parsed } = await fetchMarketConsensusData('fantasycalc', g.type, g.qbs, g.ppr, String(g.tep), g.teams);
        if (!parsed.length) throw new Error('No players returned from the market data source.');
        return parsed;
    }));

    const now = Date.now();
    const sets = groups.map((g, i) => ({ id: `rset_${now}_${i}`, name: `FantasyCalc ${g.label} – ${new Date(now).toLocaleDateString()}`, createdAt: now, updatedAt: now, data: rosRowsFromMarket(fetched[i]) }));
    // Only the leagues still here, and still without rankings. By id: a sync meanwhile replaces the league's object.
    const asked = new Set(leagues.map(l => l.leagueId));
    const filled = State.leagues.filter(l => asked.has(l.leagueId) && !getLeagueRankings(l, 'ros'));
    const before = filled.map(l => [l, l.rosRankingSetId, l[SEASON_SET_KEY]]);
    State.rankingSets.ros.push(...sets);
    filled.forEach(l => groups.forEach((g, i) => {
        if (g.main.includes(l.leagueId)) l.rosRankingSetId = sets[i].id;
        if (g.season.includes(l.leagueId) && !l[SEASON_SET_KEY]) l[SEASON_SET_KEY] = sets[i].id;
    }));
    if (!saveRankingSets('ros', { lost: "these rankings weren't saved and nothing was changed." }, ['leagues'])) {
        State.rankingSets.ros = State.rankingSets.ros.filter(s => !sets.includes(s));
        before.forEach(([l, ros, season]) => { l.rosRankingSetId = ros; l[SEASON_SET_KEY] = season; });
        return null;
    }
    hydrateRankingsForLeague(getActiveLeague());
    // The dynasty ones are also the day's market kept beside those sets (improvements S25), so nothing is fetched twice.
    groups.forEach((g, i) => { if (g.type === 'dynasty') keepMarketSet(marketFormatOf(g, g.teams), fetched[i], now); });
    ensureMarketMoves({ activeToo: false });
    return filled;
}

// The lineups the import built had no rankings to go by. Behind the card: opening a lineup sooner builds it then.
export async function redoLineups(leagues) {
    leagues.filter(l => !isBestBallLeague(l) && State.manualStartersMap[l.leagueId]).forEach(l => State.projectionlessLineups.add(l.leagueId));
    await ensureLineupProjections();
    reoptimizeProjectionlessLeagues();
    if (State.manualStartersMap[State.activeLeagueId]) optimizeLineup(true, false, { background: true });
}
