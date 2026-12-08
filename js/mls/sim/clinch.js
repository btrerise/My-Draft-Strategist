// --- CLINCH WATCH: WHAT HAS TO HAPPEN THIS WEEK (improvements S59) ---
// Pure functions (no DOM, no app state): sim/playoffOdds.js feeds them, unit-tested in tests/unit/clinch.test.mjs.
//
// For one league in its last two regular-season weeks: which race is still open for you (a playoff spot, or the bye
// once the spot is safe), your chance if you win this week and if you lose, and, in the last week, what has to happen,
// in words. Owner's choices (2026-12-08): one race a league, byes too, "points for" as Sleeper says it, at most two
// sentences, and the whole list of paths never shown.
//
// Two sources:
// - The runs (S55's simulation with track: sim/playoffs.js): how your playoff and bye counts split by this week's
//   results. They give the two chances, and the games to root for when nothing can be proved.
// - The last week, proved: every way this week's games can end (each game won or lost: 2^6 = 64 in a 12-team league),
//   each one seeded by record. You're "in" when you make it even losing every points-for tie, "out" when you miss even
//   winning them all, and otherwise points for decides, against the teams level with you. Past MAX_EXACT_GAMES games:
//   the runs alone.
// - The median game (owner's backup, 2026-12-08: 10 of 18 Sleeper leagues play it): your week is two games, so three
//   branches, win both, split, lose both. Who else finishes in the top half isn't enumerated: for each way the
//   head-to-head games end, the median wins go to the teams that hurt you most (to prove "in") and least (to prove
//   "out"). With divisions as well, only the runs (a median win can move a division's lead).

export const CLINCH_WEEKS = 2;          // shown in the last two regular-season weeks
export const MAX_EXACT_GAMES = 10;      // 2^10 outcomes at most to prove
export const SETTLED_SHARE = 0.005;     // under 0.5% or over 99.5% in the runs: all but settled, not a card
export const ROOT_MIN = 0.03;           // a game helps if its result moves your chance by 3 points or more
const ROOT_SHOWN = 2;
const OR_SHOWN = 3;

const winScore = (t) => (Number(t.w) || 0) + (Number(t.t) || 0) / 2;

/**
 * The split from the runs (simulatePlayoffs' out.split) as counts. cell(k, s, r): game k (-1: yours alone), its
 * result s (0: the first team won, 1: the second, 2: tie), your result r (0 won, 1 lost, 2 tied); undefined s or r
 * sums over them. Returns { runs, made, bye }.
 */
export function splitReader(split) {
    const cells = (split && split.cells) || [];
    return (k, s, r) => {
        const out = { runs: 0, made: 0, bye: 0 };
        const ss = s === undefined ? [0, 1, 2] : [s];
        const rs = r === undefined ? [0, 1, 2] : [r];
        const kk = k < 0 ? 0 : k + 1;
        ss.forEach(x => rs.forEach(y => {
            if (k < 0 && x !== 0) return; // your own slot is filed under result 0
            const at = ((kk * 3 + x) * 3 + y) * 3;
            out.runs += cells[at] || 0; out.made += cells[at + 1] || 0; out.bye += cells[at + 2] || 0;
        }));
        return out;
    };
}

/**
 * Where you finish once the week's wins are in, against the first `spots` seeds: 'in' (even losing every points-for
 * tie), 'out' (even winning them all), or { pf: [rids] } (points for decides, against the teams level with you).
 * teams: [{ rid, w, t, div }] with this week's wins added; divisions: each division's best takes a top seed first.
 */
export function placeOf(teams, me, spots, divisions = false) {
    const mine = teams.find(t => t.rid === me);
    if (!mine || spots < 1) return 'out';
    const rank = (meFirst) => {
        const table = teams.slice().sort((a, b) => {
            const d = winScore(b) - winScore(a);
            if (d) return d;
            if (a.rid === me) return meFirst ? -1 : 1;
            if (b.rid === me) return meFirst ? 1 : -1;
            return (Number(b.pf) || 0) - (Number(a.pf) || 0);
        });
        let order = table;
        if (divisions) {
            const leaders = [];
            table.forEach(t => { if (!leaders.some(x => x.div === t.div)) leaders.push(t); });
            order = leaders.concat(table.filter(t => !leaders.includes(t)));
        }
        return order.findIndex(t => t.rid === me);
    };
    if (rank(false) < spots) return 'in';
    if (rank(true) >= spots) return 'out';
    return { pf: teams.filter(t => t.rid !== me && winScore(t) === winScore(mine)).map(t => t.rid) };
}

// Every way the week's undecided games can end, with your game set to `mineWon`. fixed: game index -> result already
// certain. Yields arrays of results (0: the first team won, 1: the second).
function outcomes(games, myGame, mineWon, meIsFirst, fixed) {
    const free = games.map((g, k) => k).filter(k => k !== myGame && !fixed.has(k));
    const list = [];
    for (let mask = 0; mask < (1 << free.length); mask++) {
        const res = games.map((g, k) => (fixed.has(k) ? fixed.get(k) : 0));
        free.forEach((k, i) => { res[k] = (mask >> i) & 1; });
        if (myGame >= 0) res[myGame] = (mineWon === meIsFirst) ? 0 : 1;
        list.push(res);
    }
    return list;
}

// The median game's wins for one way the head-to-head games end: `slots` of them among the other teams, given to the
// teams just below you (worst case: they draw level, and you lose the tie) or kept away from the teams level with you
// (best case: a team level with you would pass you; one just below only draws level, and you win the tie).
function medianPlace(teams, me, mineTop, slots, spots) {
    const mine = teams.find(t => t.rid === me);
    const myScore = winScore(mine) + (mineTop ? 1 : 0);
    const others = teams.filter(t => t.rid !== me);
    const give = (order) => {
        const got = new Set(order.slice(0, Math.max(0, slots)).map(t => t.rid));
        return teams.map(t => ({ ...t, w: (Number(t.w) || 0) + (t.rid === me ? (mineTop ? 1 : 0) : (got.has(t.rid) ? 1 : 0)) }));
    };
    const gap = (t) => myScore - winScore(t);
    const order = (rank) => give(others.slice().sort((a, b) => rank(a) - rank(b)));
    // Worst if you lose every tie: one below you first (they draw level); level or ahead already count against you.
    const worstLost = order(t => (gap(t) === 1 ? 0 : gap(t) <= 0 ? 1 : 2));
    // Worst if you win every tie: those level with you first (they pass you); one below only draws level.
    const worstWon = order(t => (gap(t) === 0 ? 0 : 1));
    // Best: those already ahead first, then anyone not level with you, last those level with you (they'd pass you).
    const best = order(t => (gap(t) < 0 ? 0 : gap(t) === 0 ? 2 : 1));
    const w = placeOf(worstLost, me, spots);
    if (w === 'in') return 'in';
    if (placeOf(best, me, spots) === 'out') return 'out';
    // Winning the ties gets you in whoever else tops the median: points for decides it, against the teams that can
    // draw level with you.
    if (placeOf(worstWon, me, spots) !== 'out') {
        const level = winScore(worstLost.find(t => t.rid === me));
        return { pf: worstLost.filter(t => t.rid !== me && winScore(t) === level).map(t => t.rid) };
    }
    // Otherwise it turns on who else finishes in the top half: open (neither in nor points for).
    return 'open';
}

function withWins(teams, games, res) {
    const out = teams.map(t => ({ ...t }));
    const byRid = new Map(out.map(t => [t.rid, t]));
    games.forEach(([a, b], k) => { const w = byRid.get(res[k] === 0 ? a : b); if (w) w.w = (Number(w.w) || 0) + 1; });
    return out;
}

// What one branch (you win, or you lose) needs, from its outcomes' places: { kind, conds, join, pf }.
// kind: 'in' | 'out' | 'cond' (in if conds hold; with pf, and then ahead of those teams on points for) | 'help'.
function needsOf(rows, games, myGame, share) {
    if (!rows.length) return null;
    const isIn = (p) => p === 'in';
    const inOrPf = (p) => p === 'in' || (p && p.pf);
    if (rows.every(x => isIn(x.place))) return { kind: 'in' };
    if (rows.every(x => x.place === 'out')) return { kind: 'out' };
    const conds = [];
    games.forEach((g, k) => { if (k !== myGame) [0, 1].forEach(s => { if (rows.some(x => x.res[k] === s) && rows.some(x => x.res[k] !== s)) conds.push({ k, s }); }); });
    const holds = (x, cs) => cs.every(c => x.res[c.k] === c.s);
    const under = (cs) => rows.filter(x => holds(x, cs));
    const all = (cs, ok) => { const u = under(cs); return u.length > 0 && u.every(x => ok(x.place)); };
    const likely = (cs) => share(cs);
    const pfOf = (cs) => [...new Set(under(cs).flatMap(x => (x.place && x.place.pf) || []))];
    const pick = (ok, withPf) => {
        const singles = conds.filter(c => all([c], ok));
        if (singles.length) {
            // Each one is enough alone: "if A or B loses". Most likely first.
            // With points for too, only the likeliest: each result can leave a different team level with you.
            const list = singles.sort((a, b) => likely([b]) - likely([a])).slice(0, withPf ? 1 : OR_SHOWN);
            return { kind: 'cond', conds: list, join: 'or', more: withPf ? 0 : singles.length - list.length, ...(withPf ? { pf: pfOf(list) } : {}) };
        }
        let best = null;
        for (let i = 0; i < conds.length; i++) for (let j = i + 1; j < conds.length; j++) {
            const cs = [conds[i], conds[j]];
            if (cs[0].k === cs[1].k || !all(cs, ok)) continue;
            if (!best || likely(cs) > likely(best)) best = cs;
        }
        return best ? { kind: 'cond', conds: best, join: 'and', ...(withPf ? { pf: pfOf(best) } : {}) } : null;
    };
    const plain = pick(isIn, false);
    if (plain) return plain;
    // Points for decides it, with no other result needed, or after one or two.
    if (rows.every(x => inOrPf(x.place))) { const pf = pfOf([]); return pf.length ? { kind: 'cond', conds: [], join: 'and', pf } : { kind: 'help' }; }
    const viaPf = pick(inOrPf, true);
    if (viaPf && viaPf.pf.length && viaPf.pf.length <= 2) return viaPf;
    return { kind: 'help' };
}

/**
 * One league's scenario, or null when there's nothing to show.
 * teams: standings with any finished week added [{ rid, w, l, t, pf, div }]; split: simulatePlayoffs' out.split;
 * me: your roster id; weeksLeft: regular-season weeks still to play, this one included; certain: { clinched,
 * eliminated } (S55's proof); odds: { playoff, bye }; byes: the bracket's byes; pfNow: { rid: points for with this
 * week's scores so far }, for the gap in the words.
 * Returns { race, settled, win, lose, root, exact } where race is 'playoff' | 'bye' | null; settled (when race is null)
 * is 'clinched' | 'bye' | 'eliminated' | 'lock' | 'longshot'; win / lose: { share, needs } or null when it can't
 * happen; root: [{ winner, loser }].
 */
export function clinchScenario({ teams = [], split = null, me, weeksLeft, median = false, playoffTeams, divisions = false, certain = {}, odds = {}, byes = 0, pfNow = {} }) {
    if (!(weeksLeft >= 1 && weeksLeft <= CLINCH_WEEKS) || me == null) return null;
    const P = Number(playoffTeams) || 0;
    let race = null, settled = null;
    if (certain.eliminated) settled = 'eliminated';
    else if (!certain.clinched) {
        if ((odds.playoff ?? 0) >= 1 - SETTLED_SHARE) settled = 'lock';
        else if ((odds.playoff ?? 0) < SETTLED_SHARE) settled = 'longshot';
        else race = 'playoff';
    } else if (byes > 0 && (odds.bye ?? 0) >= SETTLED_SHARE && (odds.bye ?? 0) < 1 - SETTLED_SHARE) race = 'bye';
    else settled = byes > 0 && (odds.bye ?? 0) >= 1 - SETTLED_SHARE ? 'bye' : 'clinched';
    if (!race) return { race: null, settled, win: null, lose: null, root: [], exact: false };

    const cell = splitReader(split);
    const games = (split && split.games) || [];
    const field = race === 'bye' ? 'bye' : 'made';
    const myGame = games.findIndex(([a, b]) => a === me || b === me);
    const branch = (r) => {
        const c = cell(-1, 0, r);
        return c.runs ? { share: c[field] / c.runs, runs: c.runs } : null;
    };
    // With the median game: won both, lost both, split (r 0, 1, 2). Without: won, lost (a tie isn't a branch).
    const win = branch(0), lose = branch(1), splitB = median ? branch(2) : null;
    // A game whose other result never came up in the runs is over (or as good as): it's fixed.
    const fixed = new Map();
    games.forEach((g, k) => {
        if (k === myGame) return;
        const a = cell(k, 0).runs, b = cell(k, 1).runs;
        if (a && !b) fixed.set(k, 0); else if (b && !a) fixed.set(k, 1);
    });
    const exact = weeksLeft === 1 && myGame >= 0 && games.length <= MAX_EXACT_GAMES && teams.length > 0 && !(median && divisions);
    if (exact) {
        const spots = race === 'bye' ? byes : P;
        const total = cell(-1, 0).runs || 1;
        // The median game's top half: how many of the others win it, with you in it or not.
        const half = Math.floor(teams.length / 2);
        const place = (res, top) => {
            const after = withWins(teams, games, res);
            return median ? medianPlace(after, me, top, half - (top ? 1 : 0), spots) : placeOf(after, me, spots, divisions);
        };
        const first = games[myGame][0] === me;
        // Each branch's ways: [your head-to-head result, in the median's top half].
        const ways = median ? [[win, [[true, true]]], [lose, [[false, false]]], [splitB, [[true, false], [false, true]]]] : [[win, [[true, false]]], [lose, [[false, false]]]];
        ways.forEach(([b, list]) => {
            if (!b) return;
            const rows = list.flatMap(([won, top]) => outcomes(games, myGame, won, first, fixed).map(res => ({ res, place: place(res, top) })));
            // How likely a set of results is, from the runs (one game at a time: enough to choose between them).
            const share = (cs) => cs.reduce((p, c) => p * (cell(c.k, c.s).runs / total), 1);
            b.needs = needsOf(rows, games, myGame, share);
            if (b.needs && b.needs.conds) b.needs.conds = b.needs.conds.map(c => ({ ...c, winner: games[c.k][c.s], loser: games[c.k][1 - c.s] }));
        });
    }
    // Games to root for: the conditions the words name, else the runs' biggest movers.
    let root = [];
    const named = [win, splitB, lose].map(b => b && b.needs && b.needs.conds).find(cs => cs && cs.length);
    if (named) root = named.slice(0, ROOT_SHOWN).map(c => ({ winner: games[c.k][c.s], loser: games[c.k][1 - c.s] }));
    else {
        const all = cell(-1, 0), base = all.runs ? all[field] / all.runs : 0;
        root = games.flatMap((g, k) => (k === myGame || fixed.has(k) ? [] : [0, 1].map(s => {
            const c = cell(k, s);
            return { k, s, lift: c.runs ? c[field] / c.runs - base : 0 };
        }))).filter(x => x.lift >= ROOT_MIN).sort((a, b) => b.lift - a.lift)
            .filter((x, i, list) => list.findIndex(y => y.k === x.k) === i).slice(0, ROOT_SHOWN)
            .map(x => ({ winner: games[x.k][x.s], loser: games[x.k][1 - x.s] }));
    }
    const gapOf = (rid) => (Number(pfNow[me]) || 0) - (Number(pfNow[rid]) || 0);
    [win, splitB, lose].forEach(b => { if (b && b.needs && b.needs.pf) b.needs.gaps = b.needs.pf.map(rid => ({ rid, gap: gapOf(rid) })); });
    return { race, settled: null, median: !!median, win, split: splitB, lose, root, exact };
}

// --- Words ---
const pct = (share) => {
    const p = share * 100;
    if (p < 0.5) return '<1%';
    if (p >= 99.5) return '>99%';
    return `${Math.round(p)}%`;
};
const listOf = (names, join) => (names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} ${join} ${names[names.length - 1]}`);
const fmt1 = (n) => (Math.round((Number(n) || 0) * 10) / 10).toFixed(1);

// The branches that can happen, in order, with their words: Win / Lose, or with the median game Win both / Split /
// Lose both. { key, verb ("Win both"), when ("win both": "if you win both") , b }.
export function branchesOf(sc) {
    if (!sc || !sc.race) return [];
    const list = sc.median
        ? [['win', 'Win both', 'win both', sc.win], ['split', 'Split', 'split', sc.split], ['lose', 'Lose both', 'lose both', sc.lose]]
        : [['win', 'Win', 'win', sc.win], ['lose', 'Lose', 'lose', sc.lose]];
    return list.filter(x => x[3]).map(([key, verb, when, b]) => ({ key, verb, when, b }));
}

// A branch's chance as a word or a percent: "In", "Out", "Bye", "No bye" when proved, else "38%".
export function branchLabel(sc, b) {
    if (!b) return '';
    const bye = sc.race === 'bye';
    if (b.needs && b.needs.kind === 'in') return bye ? 'Bye' : 'In';
    if (b.needs && b.needs.kind === 'out') return bye ? 'No bye' : 'Out';
    return pct(b.share);
}

// Points for against the teams level with you: "you finish ahead of X on points for (you lead by 18.4)"; two teams with
// both gaps; three or more: "it comes down to points for against 4 teams level with you" (beating some of them can be
// enough, so naming them all would overstate it).
function pfWords(n, nameOf) {
    const g = n.gaps;
    const gap = (x) => `${x.gap >= 0 ? 'lead' : 'trail'} ${nameOf(x.rid)} by ${fmt1(Math.abs(x.gap))}`;
    if (g.length >= 3) return { many: `points for against ${g.length} teams level with you` };
    const same = g.length === 1 && n.conds.length === 1 && n.conds[0].loser === g[0].rid;
    if (g.length === 1) return { text: `you finish ahead of ${same ? 'them' : nameOf(g[0].rid)} on points for (you ${g[0].gap >= 0 ? 'lead' : 'trail'} by ${fmt1(Math.abs(g[0].gap))})` };
    // "(you trail A by 20.0 and B by 3.1)": the verb once when both go the same way.
    const second = (g[0].gap >= 0) === (g[1].gap >= 0) ? `${nameOf(g[1].rid)} by ${fmt1(Math.abs(g[1].gap))}` : gap(g[1]);
    return { text: `you finish ahead of ${nameOf(g[0].rid)} and ${nameOf(g[1].rid)} on points for (you ${gap(g[0])} and ${second})` };
}

/**
 * The sentences, one a branch: "Win and you're in." "Lose and you're in if <b>X</b> loses." "Lose and you're in if
 * you finish ahead of <b>X</b> on points for (you lead by 18.4)." "Split and you need help (38%)." nameOf(rid) returns
 * the team's name as safe HTML. Only proved words; two weeks out there are none, the chances say it.
 */
export function scenarioLines(sc, nameOf) {
    if (!sc || !sc.race) return [];
    const bye = sc.race === 'bye';
    const yes = bye ? 'the bye is yours' : "you're in";
    const lines = [];
    branchesOf(sc).forEach(({ verb, b }) => {
        const n = b.needs;
        if (!n) return;
        if (n.kind === 'in') { lines.push(`${verb} and ${yes}.`); return; }
        if (n.kind === 'out') { lines.push(`${verb} and ${bye ? 'the bye is gone' : "you're out"}.`); return; }
        // Not proved either way: the chance, in words at the ends ("<1%" isn't "needing help").
        const help = () => (b.share < SETTLED_SHARE ? `${verb} and it's a long shot (<1%).`
            : b.share >= 1 - SETTLED_SHARE ? `${verb} and ${bye ? 'the bye is all but yours' : "you're all but in"} (>99%).`
                : `${verb} and you need help (${pct(b.share)}).`);
        if (n.kind === 'help') { lines.push(help()); return; }
        const parts = [];
        if (n.conds.length) {
            const losers = n.conds.map(c => nameOf(c.loser));
            const more = n.more ? ` (or ${n.more} other result${n.more === 1 ? '' : 's'})` : '';
            parts.push(n.join === 'or' ? `${listOf(losers, 'or')} loses${more}` : (losers.length === 1 ? `${losers[0]} loses` : `${listOf(losers, 'and')} both lose`));
        }
        if (n.gaps && n.gaps.length) {
            const w = pfWords(n, nameOf);
            if (w.many) {
                const need = n.conds.length ? ` you need ${listOf(n.conds.map(c => nameOf(c.loser)), n.join)} to lose, then` : '';
                lines.push(`${verb} and${need} it comes down to ${w.many} (${pct(b.share)}).`);
                return;
            }
            parts.push(w.text);
        }
        lines.push(`${verb} and ${yes} if ${parts.join(' and ')}.`);
    });
    return lines;
}

// The Dashboard card's short line. When a win settles it: "Win and you're in · Lose: 34%". Otherwise the chances, with
// the race named for a bye (the card's line above it is the playoff chance): "Bye: 57% if you win · none if you lose",
// "62% if you win both · 30% if you split · out if you lose both".
export function cardLineText(sc) {
    const list = branchesOf(sc);
    if (!list.length) return '';
    const bye = sc.race === 'bye';
    const word = (b) => {
        const n = b.needs;
        if (n && n.kind === 'in') return bye ? 'yours' : 'in';
        if (n && n.kind === 'out') return bye ? 'none' : 'out';
        return pct(b.share);
    };
    const [top, ...rest] = list;
    if (top.b.needs && top.b.needs.kind === 'in') {
        const after = (b) => {
            const n = b.needs;
            if (n && n.kind === 'in') return bye ? 'bye still yours' : 'still in';
            if (n && n.kind === 'out') return bye ? 'no bye' : 'out';
            return pct(b.share);
        };
        return [`${top.verb} and ${bye ? 'the bye is yours' : "you're in"}`, ...rest.map(x => `${x.verb}: ${after(x.b)}`)].join(' · ');
    }
    return (bye ? 'Bye: ' : '') + list.map(x => `${word(x.b)} if you ${x.when}`).join(' · ');
}

/**
 * The week-end pop-up's words (owner's choice: one, with the totals): "Week 14 is final. Playoffs clinched in 5 of 9
 * leagues (2 with a bye), eliminated in 2, 2 still to decide." counts: { leagues, clinched, byes, eliminated }.
 */
export function weekEndText(week, c) {
    const open = c.leagues - c.clinched - c.eliminated;
    const parts = [`Playoffs clinched in ${c.clinched} of ${c.leagues} league${c.leagues === 1 ? '' : 's'}${c.byes ? ` (${c.byes} with a bye)` : ''}`];
    if (c.eliminated) parts.push(`eliminated in ${c.eliminated}`);
    if (open > 0) parts.push(`${open} still to decide`);
    return `Week ${week} is final. ${parts.join(', ')}.`;
}
