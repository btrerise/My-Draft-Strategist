// Positional Power Rankings' math, for both apps: Lineup Strategist's Power Rankings card, All My Leagues, trades and Scout
// (through js/mls/power/shared.js), and Draft Strategist's team in a rookie draft (js/mds/rookieTeam.js). Moved here from
// js/mls/power/ in improvements S76, unchanged. Pure.
import { rankingIndex } from './rankings/rankingIndex.js';
import { pickKey } from './pickKey.js';

// --- FUTURE VALUE (dynasty / keeper) ---
// Rough positional age curves: a multiplier on each player's rankings value, >1 before a
// position's typical peak and falling off after it (RBs earliest, QBs latest). Custom dynasty
// rankings usually price age in already, so these are deliberately gentle -- they tilt a
// roster's future score toward youth rather than overriding the board. A heuristic, and the
// guide says so; not a projection model. Each row is [max age, multiplier]; unknown age = 1.
const POWER_AGE_CURVES = {
    QB: [[26, 1.10], [30, 1.05], [32, 1.00], [33, 0.90], [34, 0.80], [35, 0.70], [Infinity, 0.55]],
    RB: [[24, 1.15], [25, 1.05], [26, 0.95], [27, 0.80], [28, 0.65], [29, 0.50], [Infinity, 0.35]],
    WR: [[24, 1.15], [26, 1.05], [27, 1.00], [28, 0.90], [29, 0.75], [30, 0.60], [31, 0.45], [Infinity, 0.35]],
    TE: [[25, 1.10], [27, 1.05], [28, 1.00], [29, 0.90], [30, 0.75], [31, 0.60], [Infinity, 0.45]]
};
export function powerAgeFactor(pos, age) {
    const curve = POWER_AGE_CURVES[pos];
    if (!curve || !Number.isFinite(age) || age <= 0) return 1;
    for (const [maxAge, factor] of curve) if (age <= maxAge) return factor;
    return 1;
}

// --- POSITIONAL POWER RANKINGS: SHARED MATH ---
// Scores every manager's QB/RB/WR/TE room in one league from a rankings list, then ranks the
// managers 1..N at each position and overall. Pure (no DOM, no toasts) so the Positional Power
// Rankings card and the All My Leagues player search (see getLeaguePowerContext) run the exact
// same numbers -- the search's "WR Power Rank: 9th" has to match what this league's table says.
// Also splits each roster into its best legal starting lineup vs bench (see
// pickPowerStarters): the position columns measure whole rooms, depth included, but whether a
// team can actually compete comes down to who it can put on the field each week.
// Returns [] when the league has no whole-league roster data.
export const POWER_POSITIONS = ['QB', 'RB', 'WR', 'TE'];
export const POWER_UNRANKED_RANK = 300;
// Power Curve: Heavily weights studs, incrementally adds value for depth
export const powerValueForRank = (rank) => Math.round(100000 / (rank + 5));
export function powerRankFor(rankingsIdx, cleanName) {
    const data = rankingsIdx.get(cleanName);
    // Use custom rank, or market rank. Default to 300 if not on the board.
    return { rank: data ? (data.rank || data.marketVal) : POWER_UNRANKED_RANK, data };
}

// How far above the league average one position's starters can count toward the Start score
// (1.5 = 150% of average). Lets a Josh Allen genuinely lift a lineup without letting him
// single-handedly paper over empty RB and WR rooms. See computePositionalPower step 3a.
export const POWER_STARTER_CARRY_CAP = 1.5;

// Same fallback lineup the rest of this file uses for a league with no saved reqs.
export const POWER_DEFAULT_REQS = { QB: 1, RB: 2, WR: 2, TE: 1, FLEX: 2, SFLEX: 0 };
// Filled in this order: fixed slots first, then Sleeper's restricted flex slots (W/R, W/T; added in
// improvements S1), then FLEX, then Superflex -- most restrictive to least, the optimizer's order.
// Taking the best available player for each slot in that order is optimal for the fixed-FLEX-SFLEX
// chain, where every eligibility set contains the one before it; W/R and W/T don't contain each
// other, so a league with both can (rarely) come out a little below its true best. A player's
// value doesn't depend on which slot he fills. K/DEF slots are skipped: power rankings don't score
// those positions.
const POWER_STARTER_SLOTS = [
    ['QB', ['QB']], ['RB', ['RB']], ['WR', ['WR']], ['TE', ['TE']],
    ['WRRB', ['WR', 'RB']], ['WRTE', ['WR', 'TE']],
    ['FLEX', ['RB', 'WR', 'TE']], ['SFLEX', ['QB', 'RB', 'WR', 'TE']]
];
export function pickPowerStarters(players, reqs) {
    const r = Object.assign({}, POWER_DEFAULT_REQS, reqs || {});
    const pool = [...players].sort((a, b) => b.value - a.value || a.rank - b.rank);
    const used = new Set();
    const starters = [];
    POWER_STARTER_SLOTS.forEach(([slot, eligible]) => {
        let need = parseInt(r[slot], 10) || 0;
        for (const p of pool) {
            if (need <= 0) break;
            if (used.has(p) || !eligible.includes(p.pos)) continue;
            used.add(p);
            starters.push({ ...p, slot });
            need--;
        }
    });
    return { starters, bench: pool.filter(p => !used.has(p)) };
}

// opts.future (optional) adds a futureScore/futureRank per team:
//   { mode: 'age', ages: { [cleanName]: age } } -- this league's rankings value x age curve
//   { mode: 'market', rankings: [...] }          -- dynasty Market Consensus value, no age
// Either can carry pickRank(pick) -> { rank, source } | null: then the picks in league.picks (improvements S19)
// count toward each team's future value too.
// Without it, teams carry no future fields -- the All My Leagues search doesn't use them.
// opts.startRankings / opts.futureRankings (improvements S23): a dynasty league's In-Season set scores the
// starting lineup (Start) while `rankings` (its dynasty set) scores Ovr and the rooms, and Future's age
// mode takes each player's value from futureRankings. Both default to `rankings`, which gives exactly the
// numbers from before S23.
export function computePositionalPower(league, rankings, opts = {}) {
    if (!league || !league.globalRosterMap || !league.globalPosMap) return [];
    const rankingsIdx = rankingIndex(rankings);
    const startIdx = opts.startRankings && opts.startRankings !== rankings ? rankingIndex(opts.startRankings) : rankingsIdx;
    const futureIdx = opts.futureRankings && opts.futureRankings !== rankings ? rankingIndex(opts.futureRankings) : rankingsIdx;
    // A player valued by another rankings list: same shape as the room entries below.
    const revalue = (p, idx) => {
        if (idx === rankingsIdx) return p;
        const { rank, data } = powerRankFor(idx, p.cleanName);
        return { ...p, name: data ? data.name : p.name, rank, value: powerValueForRank(rank), tier: data?.tier };
    };
    let teamScoresMap = {};

    // 1. Initialize scoring objects for every manager
    Object.values(league.globalRosterMap).forEach(owner => {
        if (!teamScoresMap[owner]) {
            teamScoresMap[owner] = {
                owner: owner,
                scores: { QB: 0, RB: 0, WR: 0, TE: 0 },
                total: 0,
                players: { QB: [], RB: [], WR: [], TE: [] } // For our tooltips
            };
        }
    });

    // 2. Assign Power Points to EVERY rostered player
    Object.keys(league.globalRosterMap).forEach(cleanName => {
        let owner = league.globalRosterMap[cleanName];
        let pos = league.globalPosMap[cleanName];
        const { rank, data } = powerRankFor(rankingsIdx, cleanName);
        let actualName = data ? data.name : cleanName;
        let powerValue = powerValueForRank(rank);

        if (teamScoresMap[owner] && POWER_POSITIONS.includes(pos)) {
            teamScoresMap[owner].scores[pos] += powerValue;
            teamScoresMap[owner].total += powerValue;
            teamScoresMap[owner].players[pos].push({ name: actualName, cleanName, pos, rank: rank, value: powerValue, tier: data?.tier });
        }
    });

    let teamScores = Object.values(teamScoresMap);
    if (teamScores.length === 0) return teamScores;

    // 3. Sort player arrays so the tooltip shows the best players at the top, and split each
    // roster into starters vs bench against this league's own lineup requirements.
    teamScores.forEach(team => {
        POWER_POSITIONS.forEach(pos => {
            team.players[pos].sort((a, b) => a.rank - b.rank);
        });
        const all = POWER_POSITIONS.flatMap(pos => team.players[pos]).map(p => revalue(p, startIdx));
        const { starters, bench } = pickPowerStarters(all, league.reqs);
        team.starters = starters;
        team.bench = bench;
        team.startSeparate = startIdx !== rankingsIdx; // Start read another set (S23): the Ovr tooltip lists the rooms instead
        team.starterRaw = starters.reduce((sum, p) => sum + p.value, 0);
        team.benchScore = bench.reduce((sum, p) => sum + p.value, 0);
        // Starters grouped by their real position (a WR in FLEX counts as a WR), for the
        // balance score below.
        team.starterByPos = { QB: 0, RB: 0, WR: 0, TE: 0 };
        team.starterCountByPos = { QB: 0, RB: 0, WR: 0, TE: 0 };
        starters.forEach(p => { team.starterByPos[p.pos] += p.value; team.starterCountByPos[p.pos]++; });
    });

    // 3a. Starting lineup strength, BALANCED across positions. A plain sum of starter values
    // let one or two studs hide empty rooms elsewhere -- the power curve is steep (a rank-1
    // player is worth ~9x a rank-50 one), so an elite QB + TE could post the league's best
    // "starters" total with the league's worst RBs and WRs. Instead, each position's starters
    // are measured against the league average at that position, capped so one room can only
    // carry so much (POWER_STARTER_CARRY_CAP), and averaged with weights equal to how many
    // lineup spots that position fills on an average team here (so 3 WR spots count 3x one TE
    // spot, and Superflex leagues weight QBs accordingly). starterRatios is kept for the Start
    // tooltip, so the rank is explainable.
    const avgStarterByPos = {}, slotWeight = {};
    POWER_POSITIONS.forEach(pos => {
        avgStarterByPos[pos] = teamScores.reduce((sum, t) => sum + t.starterByPos[pos], 0) / teamScores.length;
        slotWeight[pos] = teamScores.reduce((sum, t) => sum + t.starterCountByPos[pos], 0) / teamScores.length;
    });
    const totalWeight = POWER_POSITIONS.reduce((sum, pos) => sum + slotWeight[pos], 0) || 1;
    teamScores.forEach(team => {
        team.starterRatios = {};
        let weighted = 0;
        POWER_POSITIONS.forEach(pos => {
            const ratio = avgStarterByPos[pos] > 0 ? team.starterByPos[pos] / avgStarterByPos[pos] : 1;
            team.starterRatios[pos] = ratio;
            weighted += slotWeight[pos] * Math.min(ratio, POWER_STARTER_CARRY_CAP);
        });
        team.starterScore = weighted / totalWeight;
    });

    // 3b. Future value, when asked for.
    const future = opts.future || null;
    if (future) {
        const marketIdx = future.mode === 'market' ? rankingIndex(future.rankings) : null;
        teamScores.forEach(team => {
            const all = POWER_POSITIONS.flatMap(pos => team.players[pos]).map(p => revalue(p, futureIdx));
            team.futurePlayers = all.map(p => {
                if (future.mode === 'market') {
                    const { rank } = powerRankFor(marketIdx, p.cleanName);
                    return { ...p, futureValue: powerValueForRank(rank), futureRank: rank };
                }
                const age = future.ages ? future.ages[p.cleanName] : undefined;
                return { ...p, age: Number.isFinite(age) ? age : null, futureValue: Math.round(p.value * powerAgeFactor(p.pos, age)) };
            });
            // The draft picks Sleeper says this team holds (improvements S19, round 3), on the same curve: each counts
            // like a player of the rank future.pickRank gives it (the market's value, else a set table).
            if (future.pickRank && league.picks) {
                (league.picks[team.owner] || []).forEach((pk, i) => {
                    const r = future.pickRank(pk, league);
                    if (!r || !(r.rank > 0)) return;
                    const via = pk.from ? ` (via ${pk.from === 'You' ? 'you' : pk.from})` : '';
                    const value = powerValueForRank(r.rank);
                    team.futurePlayers.push({ name: `${pk.name}${via}`, cleanName: `${pickKey(pk.name)}#${i}`, pos: 'Pick', isPick: true,
                        rank: r.rank, futureRank: r.rank, value, futureValue: value, age: null, moved: !!pk.moved, pickSource: r.source });
                });
            }
            team.futurePlayers.sort((a, b) => b.futureValue - a.futureValue);
            team.futureScore = team.futurePlayers.reduce((sum, p) => sum + p.futureValue, 0);
        });
    }

    // 4. Rank teams 1 to N (Highest Power Score = Rank 1)
    const scoreOf = (team, key) => key === 'total' ? team.total
        : key === 'starters' ? team.starterScore
        : key === 'bench' ? team.benchScore
        : key === 'future' ? team.futureScore
        : team.scores[key];
    const assignRanks = (arr, posKey, rankKey) => {
        let sorted = [...arr].sort((a, b) => scoreOf(b, posKey) - scoreOf(a, posKey)); // Descending Sort

        sorted.forEach((team, idx) => {
            let original = arr.find(t => t.owner === team.owner);
            original[rankKey] = idx + 1;
        });
    };

    assignRanks(teamScores, 'QB', 'qbRank');
    assignRanks(teamScores, 'RB', 'rbRank');
    assignRanks(teamScores, 'WR', 'wrRank');
    assignRanks(teamScores, 'TE', 'teRank');
    assignRanks(teamScores, 'total', 'overallRank');
    assignRanks(teamScores, 'starters', 'starterRank');
    assignRanks(teamScores, 'bench', 'benchRank');
    if (future) assignRanks(teamScores, 'future', 'futureRank');

    // Final sort by overall rank for the table display
    teamScores.sort((a, b) => a.overallRank - b.overallRank);
    return teamScores;
}

// Top third / middle / bottom third -- the same split renderPowerRankingsTable colors its
// cells by (green / neutral / red), so a "weak" label in the All My Leagues search lines up
// with a red cell in that league's table.
export function powerTier(rank, totalTeams) {
    if (rank <= Math.ceil(totalTeams / 3)) return 'strong';
    if (rank > Math.floor(totalTeams * 2 / 3)) return 'weak';
    return 'middle';
}
