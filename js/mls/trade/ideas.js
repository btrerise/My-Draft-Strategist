// --- TRADE ANALYZER: TRADE IDEAS (improvements S61) ---
// Offers worth making in one league: who to ask, what you'd give and get, and why each side would say yes. Pure: no DOM,
// no State; the caller (trade/ideasSection.js) passes the league, the rankings and the market.
//
// An idea has to pass all of these:
//   - Fair to you by your own rankings, and fair by the market, with the Trade Analyzer's own verdict math: the other
//     manager's rankings can't be known, so the market stands in for what they'd accept.
//   - It helps your plan: Competing wants a better starting lineup, Rebuilding wants more future value.
//   - It helps theirs. Their plan is read from their roster (Power Rankings' labels): a Contender wants lineup, a
//     Rebuild wants future value, and anyone in between either one, as long as the other doesn't suffer much.
// Lineup is Power Rankings' Start score and future its Future score, each as a percent of the league's average, so the
// reasons an idea gives match the "after the trade" table the Trade Analyzer then shows.
import { POWER_POSITIONS, POWER_STARTER_CARRY_CAP, pickPowerStarters, powerRankFor, powerValueForRank, powerAgeFactor } from '../../shared/power.js';
import { rankingIndex } from '../../shared/rankings/rankingIndex.js';
import { verdictFromValues } from './makeFair.js';

// The main piece on each side is worth at least this much on the market (about the 128th player): below it a trade
// changes nothing worth a message.
const MIN_MAIN_VALUE = 1000;
// A second piece worth less than this is filler that only costs a roster spot.
const MIN_EXTRA_VALUE = 500;
// What counts as helping, in points of league average.
const MIN_GAIN = 1.5;
// How much of the other measure a plan gives up at most: a contender doesn't empty the future, a rebuild doesn't care
// much about the lineup, and a team in between protects both.
const MAX_LOSS = { win: 12, build: 25, either: 4 };
// How much the plan's other measure counts when ideas are ordered.
const OTHER_WEIGHT = 0.25;

// A rebuilding team doesn't take on a player past these ages, whatever he's worth, and keeps its next 1st: a bad season
// makes that pick an early one, which its plain value doesn't show.
const BUILD_MAX_AGE = { QB: 30, RB: 25, WR: 27, TE: 28 };

export const planOf = (label) => (label === 'Contender' ? 'win' : label === 'Rebuild' ? 'build' : 'either');

// How well a change suits a plan: { ok, gain }. lineup / future: the change in points of league average.
export function planGain(plan, lineup, future) {
    if (plan === 'win') return { ok: lineup >= MIN_GAIN && future >= -MAX_LOSS.win, gain: lineup + OTHER_WEIGHT * future };
    if (plan === 'build') return { ok: future >= MIN_GAIN && lineup >= -MAX_LOSS.build, gain: future + OTHER_WEIGHT * Math.max(lineup, -10) };
    const best = Math.max(lineup, future), worst = Math.min(lineup, future);
    return { ok: best >= MIN_GAIN && worst >= -MAX_LOSS.either, gain: best + OTHER_WEIGHT * worst };
}

// Whether a rebuilding team would make this trade at all. nextDraft: the first draft year still to come.
const buildAllows = (gives, gets, nextDraft) =>
    !gives.some(a => a.isPick && Number(a.season) === nextDraft && /1st/.test(a.name))
    && !gets.some(a => !a.isPick && a.age > (BUILD_MAX_AGE[a.pos] || 99));

const sum = (list, f) => list.reduce((s, x) => s + f(x), 0);

// teams: computePositionalPower's teams for the league (labelled by assignPowerLabels).
// value(asset) -> your value; market(asset) -> the market's. asset: { cleanName, name, pos, isPick }.
// start / futureRankings: the lists Power Rankings' Start and Future read. ages: clean name -> age. picks: league.picks;
// pickRank(pick): the rank a pick counts like. skip: clean names never offered (yours, locked).
export function tradeIdeas({ league, teams, competing, startRankings, futureRankings, ages = {}, pickRank = null, value, market, waiver, skip = new Set(), limit = 5 }) {
    const you = teams.find(t => t.owner === 'You');
    if (!you) return [];
    const startIdx = rankingIndex(startRankings), futureIdx = rankingIndex(futureRankings);

    // Everything each team could trade, with what it's worth to you, to the market, to a lineup and to a future.
    const assetsOf = (team) => {
        const players = POWER_POSITIONS.flatMap(pos => team.players[pos]).map(p => {
            const s = powerRankFor(startIdx, p.cleanName);
            const age = ages[p.cleanName];
            return { cleanName: p.cleanName, name: p.name, pos: p.pos, age: Number.isFinite(age) ? age : null, isPick: false,
                rank: s.rank, value: powerValueForRank(s.rank), // pickPowerStarters' own fields
                future: Math.round(powerValueForRank(powerRankFor(futureIdx, p.cleanName).rank) * powerAgeFactor(p.pos, age)) };
        });
        const picks = !pickRank ? [] : ((league.picks || {})[team.owner] || []).map((pk, i) => {
            const r = pickRank(pk, league);
            return { cleanName: `${pk.name}#${i}`, name: pk.name, pos: 'Pick', isPick: true, from: pk.from, season: pk.season,
                rank: 999, value: 0, future: r && r.rank > 0 ? powerValueForRank(r.rank) : 0 };
        });
        return players.concat(picks).map(a => ({ ...a, mine: value(a) || 0, theirs: market(a) || 0 }));
    };
    // The league averages stay put: one trade barely moves them, and the finished ideas are scored again in full.
    const avg = {}, weight = {};
    POWER_POSITIONS.forEach(pos => {
        avg[pos] = sum(teams, t => t.starterByPos[pos]) / teams.length;
        weight[pos] = sum(teams, t => t.starterCountByPos[pos]) / teams.length;
    });
    const totalWeight = sum(POWER_POSITIONS, pos => weight[pos]) || 1;
    const lineupScore = (assets) => {
        const by = { QB: 0, RB: 0, WR: 0, TE: 0 };
        pickPowerStarters(assets.filter(a => !a.isPick), league.reqs).starters.forEach(p => { by[p.pos] += p.value; });
        return 100 * sum(POWER_POSITIONS, pos => weight[pos] * Math.min(avg[pos] > 0 ? by[pos] / avg[pos] : 1, POWER_STARTER_CARRY_CAP)) / totalWeight;
    };
    const all = new Map(teams.map(t => [t.owner, assetsOf(t)]));
    const futureAvg = sum([...all.values()], list => sum(list, a => a.future)) / teams.length || 1;
    const before = new Map(teams.map(t => [t.owner, lineupScore(all.get(t.owner))]));
    const change = (owner, out, inn) => {
        const gone = new Set(out);
        const after = all.get(owner).filter(a => !gone.has(a)).concat(inn);
        return { lineup: lineupScore(after) - before.get(owner), future: 100 * (sum(inn, a => a.future) - sum(out, a => a.future)) / futureAvg };
    };

    const plan = competing ? 'win' : 'build';
    const nextDraft = Math.min(...Object.values(league.picks || {}).flat().map(p => Number(p.season)));
    // One piece, or a main piece and one more.
    const offers = (assets) => {
        const singles = assets.filter(a => a.theirs >= MIN_MAIN_VALUE).map(a => [a]);
        const extra = assets.filter(a => a.theirs >= MIN_EXTRA_VALUE);
        const pairs = [];
        extra.forEach((a, i) => extra.slice(i + 1).forEach(b => {
            // Two of the same pick make one line in the Trade Analyzer hard to read; skip them.
            if (Math.max(a.theirs, b.theirs) >= MIN_MAIN_VALUE && !(a.isPick && b.isPick)) pairs.push([a, b]);
        }));
        return { singles, pairs };
    };
    // Your lineup is never made better by the same thing you gave, so a trade of picks for picks is no idea.
    const mine = offers(all.get('You').filter(a => !skip.has(a.cleanName)));
    const ideas = [];
    teams.filter(t => t.owner !== 'You').forEach(team => {
        const theirPlan = planOf(team.label);
        const theirs = offers(all.get(team.owner).filter(a => a.isPick || a.mine > 0));
        const consider = (give, get) => {
            if (give.every(a => a.isPick) && get.every(a => a.isPick)) return;
            if (plan === 'build' && !buildAllows(give, get, nextDraft)) return;
            if (theirPlan === 'build' && !buildAllows(get, give, nextDraft)) return;
            const mkt = verdictFromValues(get.map(a => a.theirs), give.map(a => a.theirs), waiver);
            if (!mkt || mkt.verdict !== 'fair') return;
            const own = verdictFromValues(get.map(a => a.mine), give.map(a => a.mine), waiver);
            if (!own || own.verdict === 'them') return;
            const youChange = change('You', give, get);
            const forYou = planGain(plan, youChange.lineup, youChange.future);
            if (!forYou.ok) return;
            const theirChange = change(team.owner, get, give);
            const forThem = planGain(theirPlan, theirChange.lineup, theirChange.future);
            if (!forThem.ok) return;
            // Both sides have to want it: the smaller gain counts most. Your own ranking edge breaks close calls.
            const a = Math.min(forYou.gain, 25), b = Math.min(forThem.gain, 25);
            const edge = Math.max(-10, Math.min(25, own.diff > 0 ? own.swingPct : -own.swingPct));
            ideas.push({ partner: team.owner, theirPlan, give, get, own, market: mkt, you: youChange, them: theirChange,
                score: 2 * Math.min(a, b) + 0.5 * Math.max(a, b) + 0.3 * edge - 1.5 * (give.length + get.length - 2) });
        };
        mine.singles.forEach(g => { theirs.singles.forEach(r => consider(g, r)); theirs.pairs.forEach(r => consider(g, r)); });
        mine.pairs.forEach(g => theirs.singles.forEach(r => consider(g, r)));
    });
    return spread(ideas.sort((a, b) => b.score - a.score), limit);
}

// The best ideas with some variety: one per team, nobody you'd get named twice, and each of your players in two at most.
export function spread(sorted, limit) {
    const teams = new Set(), used = new Map(), out = [];
    for (const idea of sorted) {
        if (out.length >= limit) break;
        if (teams.has(idea.partner)) continue;
        if (idea.give.some(a => (used.get(a.name) || 0) >= 2)) continue;
        teams.add(idea.partner);
        idea.give.forEach(a => used.set(a.name, (used.get(a.name) || 0) + 1));
        out.push(idea);
    }
    return out;
}

const ord = (n) => { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
const ROOMS = [['QB', 'qbRank'], ['RB', 'rbRank'], ['WR', 'wrRank'], ['TE', 'teRank']];
const pct = (team) => Math.round((team.starterScore || 0) * 100);
// The position that climbs the most: "RB 4th → 2nd", or ''.
function bestRoom({ before, after }) {
    const up = ROOMS.map(([pos, key]) => ({ pos, from: before[key], to: after[key], by: before[key] - after[key] })).sort((a, b) => b.by - a.by)[0];
    return up.by > 0 ? `${up.pos} ${ord(up.from)} → ${ord(up.to)}` : '';
}
const lineupLine = (side) => {
    const room = bestRoom(side);
    return `lineup ${pct(side.before)}% → ${pct(side.after)}% of average${room ? `, ${room}` : ''}`;
};
const futureLine = (side, gets) => {
    const { before: b, after: a } = side;
    const young = gets.filter(x => !x.isPick && x.age && x.age <= 25).map(x => `${x.name} is ${x.age}`);
    const picks = gets.filter(x => x.isPick).map(x => `a ${x.name}`);
    const why = young.concat(picks).slice(0, 2).join(', ');
    const move = a.futureRank === b.futureRank ? `future value up ${Math.max(1, Math.round(100 * (a.futureScore / b.futureScore - 1)))}%` : `future value ${ord(b.futureRank)} → ${ord(a.futureRank)}`;
    return `${move}${why ? ` (${why})` : ''}`;
};
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// Why each side would say yes, from the Power Rankings before and after (powerTradeImpact, trade/lineupImpact.js).
// { you, them }: one line each. them opens with the plan their roster suggests.
export function ideaReasons(idea, impact, competing) {
    const n = impact.teams, p = impact.partner;
    const you = cap(competing ? lineupLine(impact.you) : futureLine(impact.you, idea.get));
    const lead = { win: 'Contending', build: 'Rebuilding', either: 'Retooling' }[idea.theirPlan];
    const byLineup = idea.theirPlan === 'win' || (idea.theirPlan === 'either' && idea.them.lineup >= idea.them.future);
    const main = idea.give.slice().sort((a, b) => b.theirs - a.theirs)[0];
    // A position they're short at is the plainest reason, when that's what they'd get.
    const need = byLineup && ROOMS.map(([pos, key]) => ({ pos, rank: p.before[key] }))
        .filter(r => r.rank > n / 2 && r.pos === main.pos)[0];
    const what = !byLineup ? futureLine(p, idea.give)
        : need ? `${ord(need.rank)} of ${n} at ${need.pos}, and gets ${main.name}` : lineupLine(p);
    return { you, them: `${lead}: ${what}` };
}
