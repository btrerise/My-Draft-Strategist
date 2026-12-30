// --- TRADE ANALYZER: TRADE IDEAS (improvements S61) ---
// Offers worth making in one league: who to ask, what you'd give and get, and why each side would say yes. Pure: no DOM,
// no State; the caller (trade/ideasSection.js) passes the league, the rankings and the market.
//
// An idea has to pass all of these:
//   - Fair to you by your own rankings, and fair by the market, with the Trade Analyzer's own verdict math: the other
//     manager's rankings can't be known, so the market stands in for what they'd accept. Playing for this season, your
//     own rankings are the In-Season ones; whether the dynasty ones have to call it fair too is yours to choose (longTerm).
//   - It helps your plan: Competing wants a better starting lineup, Rebuilding wants more future value.
//   - It helps theirs. Their plan is read from their roster (Power Rankings' labels): a Contender wants lineup, a
//     Rebuild wants future value, and anyone in between either one, as long as the other doesn't suffer much.
// A lineup is judged on this season (In-Season rankings) for a team that's contending and still in it, and on next season
// (dynasty rankings) for everyone else: rebuilding, or out of the playoffs (Benton's rule, 2026-12-25).
// Lineup is Power Rankings' Start score and future its Future score, each as a percent of the league's average, so the
// reasons an idea gives match the "after the trade" table the Trade Analyzer then shows.
import { POWER_POSITIONS, POWER_STARTER_CARRY_CAP, pickPowerStarters, powerRankFor, powerValueForRank, powerAgeFactor } from '../../shared/power.js';
import { verdictFromValues } from './fairness.js';
import { rankingIndex } from '../../shared/rankings/rankingIndex.js';

// The main piece on each side is worth at least this much on the market (about the 128th player): below it a trade
// changes nothing worth a message.
const MIN_MAIN_VALUE = 1000;
// A second piece worth less than this is filler that only costs a roster spot.
const MIN_EXTRA_VALUE = 500;
// What counts as helping, in points of league average.
const MIN_GAIN = 1.5;
// Start counts each position against the league's average and stops at 150% of it, so a lineup deep at one position can
// score higher after giving up more than it gets. It has to gain this much in plain value too, in percent.
const MIN_VALUE_GAIN = 1;
// How much of the other measure a plan gives up at most: a contender doesn't empty the future, a rebuild doesn't care
// much about the lineup, and a team in between protects both.
const MAX_LOSS = { win: 12, build: 25, either: 4 };
// How much the plan's other measure counts when ideas are ordered.
const OTHER_WEIGHT = 0.25;

// A rebuilding team doesn't take on a player past these ages, whatever he's worth, and keeps its next 1st: a bad season
// makes that pick an early one, which its plain value doesn't show.
const BUILD_MAX_AGE = { QB: 30, RB: 25, WR: 27, TE: 28 };

// An In-Season list leaves out players hurt for the season, so a team judged on this season would hand one over as if he
// were worth nothing. It never gives up one your dynasty rankings have in the top this many.
const HURT_STAR_RANK = 100;

// What a sync calls every roster without a manager (leagues/sync.js): nobody there to say yes.
const NO_MANAGER = 'Unknown Team';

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

// lenses: { now, next }, each { teams, rankings }: the league's Power Rankings (computePositionalPower, labelled by
// assignPowerLabels) with Start by the In-Season rankings and by the dynasty rankings. A redraft league passes the same
// one twice. alive(owner): whether that team can still win this season.
// value(asset) -> your value (dynasty rankings; redraft: ROS); seasonValue(asset) -> by the In-Season rankings;
// market(asset) -> the market's. asset: { cleanName, name, pos, isPick }.
// longTerm: false lets an offer cost you long-term, by the dynasty rankings, when you play for this season.
// futureRankings: the list Power Rankings' Future reads. ages: clean name -> age. pickRank(pick, league): the rank a pick
// counts like. skip: clean names never offered (yours, locked).
// nameFor(clean name): a name for a player neither list has. seasonOnly: a redraft league, where only this season counts: no future value, and no offers to teams already out of it.
export function tradeIdeas({ league, lenses, competing, alive = () => true, futureRankings, ages = {}, pickRank = null, value, seasonValue = value, longTerm = true, market, waiver, skip = new Set(), nameFor = () => '', seasonOnly = false, limit = 5 }) {
    if (!lenses.now.teams.some(t => t.owner === 'You')) return [];
    const find = (lens, owner) => lenses[lens].teams.find(t => t.owner === owner);
    // Which season a team plays for. The others' plan is their label in the season they're judged on.
    const lensOf = (owner) => (alive(owner) && (owner === 'You' ? competing : find('now', owner).label === 'Contender') ? 'now' : 'next');
    const futureIdx = rankingIndex(futureRankings);
    const owners = lenses.now.teams.map(t => t.owner);

    // Everything each team could trade, with what it's worth to you, to the market, to a lineup and to a future.
    const idx = { now: rankingIndex(lenses.now.rankings), next: rankingIndex(lenses.next.rankings) };
    // Power Rankings has only the clean name of a player missing from its list.
    const nameOf = (p) => (idx.next.get(p.cleanName) || idx.now.get(p.cleanName))?.name || nameFor(p.cleanName) || p.name;
    const assetsOf = (owner) => {
        const team = find('now', owner);
        const players = POWER_POSITIONS.flatMap(pos => team.players[pos]).map(p => {
            const age = ages[p.cleanName];
            const next = powerRankFor(idx.next, p.cleanName).rank;
            return { cleanName: p.cleanName, name: nameOf(p), pos: p.pos, age: Number.isFinite(age) ? age : null, isPick: false,
                rank: { now: powerRankFor(idx.now, p.cleanName).rank, next },
                hurtStar: !idx.now.get(p.cleanName) && next <= HURT_STAR_RANK,
                future: Math.round(powerValueForRank(powerRankFor(futureIdx, p.cleanName).rank) * powerAgeFactor(p.pos, age)) };
        });
        const picks = !pickRank ? [] : ((league.picks || {})[owner] || []).map((pk, i) => {
            const r = pickRank(pk, league);
            return { cleanName: `${pk.name}#${i}`, name: pk.name, pos: 'Pick', isPick: true, from: pk.from, season: pk.season,
                future: r && r.rank > 0 ? powerValueForRank(r.rank) : 0 };
        });
        return players.concat(picks).map(a => ({ ...a, mine: value(a) || 0, season: seasonValue(a) || 0, theirs: market(a) || 0 }));
    };
    const sides = new Map(owners.map(o => [o, { lens: lensOf(o), assets: assetsOf(o) }]));
    // The league averages stay put: one trade barely moves them, and the finished ideas are scored again in full.
    const scale = Object.fromEntries(['now', 'next'].map(lens => {
        const teams = lenses[lens].teams;
        const avg = {}, weight = {};
        POWER_POSITIONS.forEach(pos => {
            avg[pos] = sum(teams, t => t.starterByPos[pos]) / teams.length;
            weight[pos] = sum(teams, t => t.starterCountByPos[pos]) / teams.length;
        });
        return [lens, { avg, weight, total: sum(POWER_POSITIONS, pos => weight[pos]) || 1 }];
    }));
    // { score: Power Rankings' Start, value: the starters' plain value }
    const lineupOf = (assets, lens) => {
        const by = { QB: 0, RB: 0, WR: 0, TE: 0 }, { avg, weight, total } = scale[lens];
        const players = assets.filter(a => !a.isPick).map(a => ({ pos: a.pos, rank: a.rank[lens], value: powerValueForRank(a.rank[lens]) }));
        pickPowerStarters(players, league.reqs).starters.forEach(p => { by[p.pos] += p.value; });
        const score = 100 * sum(POWER_POSITIONS, pos => weight[pos] * Math.min(avg[pos] > 0 ? by[pos] / avg[pos] : 1, POWER_STARTER_CARRY_CAP)) / total;
        return { score, value: sum(POWER_POSITIONS, pos => by[pos]) };
    };
    const futureAvg = sum([...sides.values()], s => sum(s.assets, a => a.future)) / owners.length || 1;
    sides.forEach(s => { s.before = lineupOf(s.assets, s.lens); });
    const change = (owner, out, inn) => {
        const s = sides.get(owner), gone = new Set(out);
        const after = s.assets.filter(a => !gone.has(a)).concat(inn);
        const now = lineupOf(after, s.lens);
        const lineup = now.score - s.before.score;
        const better = now.value >= s.before.value * (1 + MIN_VALUE_GAIN / 100);
        return { lineup: better ? lineup : Math.min(lineup, 0), future: seasonOnly ? 0 : 100 * (sum(inn, a => a.future) - sum(out, a => a.future)) / futureAvg };
    };
    const canGive = (owner) => (a) => !(a.hurtStar && sides.get(owner).lens === 'now');

    const plan = competing ? 'win' : 'build';
    const mineKey = sides.get('You').lens === 'now' && !seasonOnly ? 'season' : 'mine';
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
    const mine = offers(sides.get('You').assets.filter(a => !skip.has(a.cleanName)).filter(canGive('You')));
    const ideas = [];
    owners.filter(o => o !== 'You' && o !== NO_MANAGER && !(seasonOnly && !alive(o))).forEach(owner => {
        const theirLens = sides.get(owner).lens;
        const theirPlan = seasonOnly ? 'win' : planOf(find(theirLens, owner).label);
        const theirs = offers(sides.get(owner).assets.filter(a => a.isPick || a[mineKey] > 0).filter(canGive(owner)));
        const consider = (give, get) => {
            if (give.every(a => a.isPick) && get.every(a => a.isPick)) return;
            if (plan === 'build' && !buildAllows(give, get, nextDraft)) return;
            if (theirPlan === 'build' && !buildAllows(get, give, nextDraft)) return;
            const mkt = verdictFromValues(get.map(a => a.theirs), give.map(a => a.theirs), waiver);
            if (!mkt || mkt.verdict !== 'fair') return;
            const own = verdictFromValues(get.map(a => a[mineKey]), give.map(a => a[mineKey]), waiver);
            if (!own || own.verdict === 'them') return;
            // A pick you'd get plays no part this season, so the players have to be fair by themselves. (Its value still counts in
            // the number shown, as it does in the Trade Analyzer's Now.)
            if (mineKey === 'season' && get.some(a => a.isPick)
                && verdictFromValues(get.map(a => (a.isPick ? 0 : a.season)), give.map(a => a.season), waiver)?.verdict === 'them') return;
            // null when it's judged by one set only.
            const later = mineKey === 'season' ? verdictFromValues(get.map(a => a.mine), give.map(a => a.mine), waiver) : null;
            if (mineKey === 'season' && longTerm && later?.verdict === 'them') return;
            const youChange = change('You', give, get);
            const forYou = planGain(plan, youChange.lineup, youChange.future);
            if (!forYou.ok) return;
            const theirChange = change(owner, get, give);
            const forThem = planGain(theirPlan, theirChange.lineup, theirChange.future);
            if (!forThem.ok) return;
            // Both sides have to want it: the smaller gain counts most. Your own ranking edge breaks close calls.
            const a = Math.min(forYou.gain, 25), b = Math.min(forThem.gain, 25);
            const edge = Math.max(-10, Math.min(25, own.diff > 0 ? own.swingPct : -own.swingPct));
            ideas.push({ partner: owner, theirPlan, theirLens, yourLens: sides.get('You').lens, give, get, own, later, market: mkt, you: youChange, them: theirChange,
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
    return up.by > 0 ? `${up.pos} ${ord(up.from)} → ${ord(up.to)}`.replaceAll(' ', '\u00a0') : ''; // kept on one line
}
const lineupLine = (side, season) => {
    const room = bestRoom(side);
    return `${season}starting lineup ${pct(side.before)}% → ${pct(side.after)}% of average${room ? `, ${room}` : ''}`;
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
// { you, plan, them }: a line each, and the plan their roster suggests.
// twoSets: this season's and next season's lineups come from different rankings, so a line about next season's says so (the
// table Open shows has this season's).
export function ideaReasons(idea, impact, competing, { twoSets = false } = {}) {
    const n = impact.teams, p = impact.partner;
    const season = (lens) => (twoSets && lens === 'next' ? "next season's " : '');
    const you = cap(competing ? lineupLine(impact.you, season(idea.yourLens)) : futureLine(impact.you, idea.get));
    const plan = { win: 'Contending', build: 'Rebuilding', either: 'Retooling' }[idea.theirPlan];
    const byLineup = idea.theirPlan === 'win' || (idea.theirPlan === 'either' && idea.them.lineup >= idea.them.future);
    const main = idea.give.slice().sort((a, b) => b.theirs - a.theirs)[0];
    // A position they're short at is the plainest reason, when that's what they'd get.
    const need = byLineup && ROOMS.map(([pos, key]) => ({ pos, rank: p.before[key] }))
        .filter(r => r.rank > n / 2 && r.pos === main.pos)[0];
    const what = !byLineup ? futureLine(p, idea.give)
        : need ? `${ord(need.rank)} of ${n} at ${need.pos}, and gets ${main.name}` : lineupLine(p, season(idea.theirLens));
    return { you, plan, them: cap(what) };
}

// The players you'd give who count as 0 by your rankings, here and in the Trade Analyzer, so a total says more than you did.
// twoSets: the idea shows a number by each set, so which one leaves him out matters.
export function unrankedNotes(give, twoSets = false) {
    const note = (test, set = '', when = '') => {
        const names = give.filter(a => !a.isPick && test(a)).map(a => a.name), many = names.length > 1;
        return names.length ? [`${names.join(' and ')} ${many ? "aren't" : "isn't"} in your ${set}rankings, so ${many ? 'they count' : 'he counts'} as 0${when}`] : [];
    };
    if (!twoSets) return note(a => !a.mine);
    return [...note(a => !a.mine && !a.season), ...note(a => a.mine && !a.season, 'In-Season ', ' this season'), ...note(a => !a.mine && a.season, 'dynasty ', ' long-term')];
}
