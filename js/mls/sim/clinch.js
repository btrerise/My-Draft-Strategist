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
//   branches, win both, split, lose both. Who else finishes in the top half is enumerated too, up to MEDIAN_ROWS ways a
//   branch (462 top halves x 32 results in a 12-team league), so the words can name a rival's whole week: "if Bob loses
//   both", "if Bob doesn't win both" (owner's live pass: with head-to-head results alone, a split read "you need help"
//   when it was Bob's week that decided it). Past that, for each way the head-to-head games end, the median wins go to
//   the teams that hurt you most (to prove "in") and least (to prove "out"). With divisions as well, only the runs (a
//   median win can move a division's lead).

export const CLINCH_WEEKS = 2;          // shown in the last two regular-season weeks
export const MAX_EXACT_GAMES = 10;      // 2^10 outcomes at most to prove
export const SETTLED_SHARE = 0.005;     // under 0.5% or over 99.5% in the runs: all but settled, not a card
export const ROOT_MIN = 0.03;           // a game helps if its result moves your chance by 3 points or more
export const MEDIAN_ROWS = 20000;       // ways a median branch can end, at most, to enumerate the top half
const ROOT_SHOWN = 2;
const OR_SHOWN = 3;
// How often a team that loses its head-to-head game also misses the median's top half (and a winner tops it): only to
// choose between conditions that each prove it, never shown.
const MEDIAN_FOLLOWS = 0.75;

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
    if (!divisions) {
        // Without divisions, no sort: the teams ahead on record, and those level (they pass you on lost ties).
        const my = winScore(mine);
        let ahead = 0, level = 0;
        teams.forEach(t => { if (t.rid !== me) { const d = winScore(t) - my; if (d > 0) ahead++; else if (d === 0) level++; } });
        if (ahead + level < spots) return 'in';
        if (ahead >= spots) return 'out';
        return { pf: teams.filter(t => t.rid !== me && winScore(t) === my).map(t => t.rid) };
    }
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
// cands: the conditions to try, { key, p, test(row), team, max }: a game's result, or with the median a team's week.
function needsOf(rows, cands) {
    if (!rows.length) return null;
    const isIn = (p) => p === 'in';
    const inOrPf = (p) => p === 'in' || (p && p.pf);
    if (rows.every(x => isIn(x.place))) return { kind: 'in' };
    if (rows.every(x => x.place === 'out')) return { kind: 'out' };
    // Rows as packed bits, 32 to a word: which rows each condition holds in, and which aren't in (or not even points
    // for). A median branch has thousands of rows and the search tries hundreds of pairs.
    const n = rows.length, words = Math.ceil(n / 32);
    const bitsOf = (f) => { const b = new Uint32Array(words); rows.forEach((x, i) => { if (f(x)) b[i >> 5] |= 1 << (i & 31); }); return b; };
    const notIn = bitsOf(x => !isIn(x.place)), notPf = bitsOf(x => !inOrPf(x.place)), every = bitsOf(() => true);
    const conds = cands.map(c => ({ ...c, bits: bitsOf(c.test) }))
        .filter(c => c.bits.some(w => w !== 0) && c.bits.some((w, i) => w !== every[i]));
    const has = (c, i) => (c.bits[i >> 5] >>> (i & 31)) & 1;
    const under = (cs) => rows.filter((x, i) => cs.every(c => has(c, i)));
    const all = (cs, ok) => {
        const bad = ok === isIn ? notIn : notPf, a = cs[0] ? cs[0].bits : every, b = cs[1] ? cs[1].bits : every;
        let any = 0;
        for (let w = 0; w < words; w++) {
            const m = a[w] & b[w];
            if (m & bad[w]) return false;
            any |= m;
        }
        return any !== 0;
    };
    const likely = (cs) => cs.reduce((p, c) => p * c.p, 1);
    const pfOf = (cs) => [...new Set(under(cs).flatMap(x => (x.place && x.place.pf) || []))];
    const pick = (ok, withPf) => {
        // A team's weaker condition covers its stronger one ("doesn't win both" holds whenever "loses both" does).
        const singles = conds.filter(c => all([c], ok))
            .filter((c, i, list) => !list.some(d => d !== c && d.team != null && d.team === c.team && d.max > c.max));
        if (singles.length) {
            // Each one is enough alone: "if A or B loses". Most likely first.
            // With points for too, only the likeliest: each result can leave a different team level with you.
            const list = singles.sort((a, b) => likely([b]) - likely([a])).slice(0, withPf ? 1 : OR_SHOWN);
            return { kind: 'cond', conds: list, join: 'or', more: withPf ? 0 : singles.length - list.length, ...(withPf ? { pf: pfOf(list) } : {}) };
        }
        let best = null;
        for (let i = 0; i < conds.length; i++) for (let j = i + 1; j < conds.length; j++) {
            const cs = [conds[i], conds[j]];
            if (cs[0].key === cs[1].key || !all(cs, ok)) continue;
            if (!best || likely(cs) > likely(best)) best = cs;
        }
        return best ? { kind: 'cond', conds: best, join: 'and', ...(withPf ? { pf: pfOf(best) } : {}) } : null;
    };
    const plain = pick(isIn, false);
    // "If Bob loses both" proves it, and his split leaves points for to decide: say both, "if Bob loses both, or splits
    // and you finish ahead of them on points for" (owner's live pass: losing both alone overstated it).
    if (plain && plain.conds.length === 1 && plain.conds[0].max === 0) {
        const one = conds.find(c => c.team === plain.conds[0].team && c.max === 1);
        const pf = one && all([one], inOrPf) ? pfOf([one]) : [];
        if (pf.length && pf.length <= 2) return { ...plain, orSplit: true, pf };
    }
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
        // How likely a game's result is, from the runs (one game at a time: enough to choose between conditions).
        const pOf = (k, s) => cell(k, s).runs / total;
        // The head-to-head conditions: a game's result, "if A loses".
        const gameConds = games.flatMap((g, k) => (k === myGame ? [] : [0, 1].map(s => ({
            key: `g${k}`, k, s, p: pOf(k, s), winner: g[s], loser: g[1 - s], test: (x) => x.res[k] === s,
        }))));
        // With the median: who else tops it, every way, when there aren't too many (bit i of x.top: others[i] did).
        const others = teams.filter(t => t.rid !== me).map(t => t.rid);
        const freeGames = games.filter((g, k) => k !== myGame && !fixed.has(k)).length;
        const tops = (n) => {
            const out = [];
            const rec = (i, mask, left) => {
                if (!left) { out.push(mask); return; }
                if (others.length - i < left) return;
                rec(i + 1, mask | (1 << i), left - 1);
                rec(i + 1, mask, left);
            };
            if (n >= 0 && others.length < 31) rec(0, 0, n);
            return out;
        };
        const choose = (n, k) => { let c = 1; for (let i = 0; i < k; i++) c = c * (n - i) / (i + 1); return c; };
        const full = median && others.length < 31 && choose(others.length, half - 1) * 2 ** freeGames <= MEDIAN_ROWS;
        // A team's week with the median: "if B loses both" (no wins), "if B doesn't win both" (one at most).
        // Your opponent too: your game settles their head-to-head result, the median their week.
        const weekConds = !full ? [] : games.flatMap((g, k) => [0, 1].filter(side => g[side] !== me).flatMap(side => {
            const rid = g[side], bit = others.indexOf(rid), pLose = k === myGame ? 0.5 : pOf(k, 1 - side);
            const wins = (x) => (x.res[k] === side ? 1 : 0) + ((x.top >> bit) & 1);
            return [
                { key: `t${rid}`, k, team: rid, max: 0, verb: 'loses both', p: pLose * MEDIAN_FOLLOWS, winner: g[1 - side], loser: rid, test: (x) => wins(x) === 0 },
                { key: `t${rid}`, k, team: rid, max: 1, verb: "doesn't win both", p: 1 - (1 - pLose) * MEDIAN_FOLLOWS, winner: g[1 - side], loser: rid, test: (x) => wins(x) <= 1 },
            ];
        }));
        ways.forEach(([b, list]) => {
            if (!b) return;
            const rows = full
                ? list.flatMap(([won, top]) => {
                    const masks = tops(half - (top ? 1 : 0));
                    return outcomes(games, myGame, won, first, fixed).flatMap(res => {
                        // placeOf without divisions, unrolled: thousands of rows.
                        const after = withWins(teams, games, res);
                        const my = winScore(after.find(t => t.rid === me)) + (top ? 1 : 0);
                        const base = others.map(rid => winScore(after.find(t => t.rid === rid)) - my);
                        return masks.map(mask => {
                            let ahead = 0, level = 0;
                            for (let i = 0; i < base.length; i++) { const d = base[i] + ((mask >> i) & 1); if (d > 0) ahead++; else if (d === 0) level++; }
                            const place = ahead + level < spots ? 'in' : ahead >= spots ? 'out'
                                : { pf: others.filter((rid, i) => base[i] + ((mask >> i) & 1) === 0) };
                            return { res, top: mask, place };
                        });
                    });
                })
                : list.flatMap(([won, top]) => outcomes(games, myGame, won, first, fixed).map(res => ({ res, place: place(res, top) })));
            b.needs = needsOf(rows, full ? weekConds : gameConds);
            // Plain data from here on (no row bits or tests).
            if (b.needs && b.needs.conds) b.needs.conds = b.needs.conds.map(({ k, team, max, verb, winner, loser }) => ({ k, team, max, verb, winner, loser }));
        });
    }
    // Games to root for: the conditions the words name, else the runs' biggest movers.
    let root = [];
    const named = [win, splitB, lose].map(b => b && b.needs && b.needs.conds).find(cs => cs && cs.length);
    // (Not your own game: "if your opponent loses both" is their median game, not one to root for.)
    if (named) root = named.filter(c => c.k !== myGame).slice(0, ROOT_SHOWN).map(c => ({ winner: c.winner, loser: c.loser }));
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
function pfWords(n, nameOf, { gaps = true } = {}) {
    // A rival the sentence has just named ("if X loses and…") is "them" from then on (owner's live pass: "if X loses
    // and you finish ahead of X and Y" said X twice), and comes first.
    const named = n.conds.length === 1 ? n.conds[0].loser : null;
    const nm = (rid) => (rid === named ? 'them' : nameOf(rid));
    const g = [...n.gaps].sort((a, b) => Number(b.rid === named) - Number(a.rid === named));
    const gap = (x) => `${x.gap >= 0 ? 'lead' : 'trail'} ${nm(x.rid)} by ${fmt1(Math.abs(x.gap))}`;
    if (g.length >= 3) return { many: `points for against ${g.length} teams level with you` };
    // The cards give the gaps on a line of their own (cardLines): "you stay ahead of them and Y on points for".
    if (!gaps) return { text: `you stay ahead of ${g.map(x => nm(x.rid)).join(' and ')} on points for` };
    if (g.length === 1) return { text: `you finish ahead of ${nm(g[0].rid)} on points for (you ${g[0].gap >= 0 ? 'lead' : 'trail'} by ${fmt1(Math.abs(g[0].gap))})` };
    // "(you trail A by 20.0 and B by 3.1)": the verb once when both go the same way.
    const second = (g[0].gap >= 0) === (g[1].gap >= 0) ? `${nm(g[1].rid)} by ${fmt1(Math.abs(g[1].gap))}` : gap(g[1]);
    return { text: `you finish ahead of ${nm(g[0].rid)} and ${nm(g[1].rid)} on points for (you ${gap(g[0])} and ${second})` };
}

// The results a branch needs: "A or B loses", "A and B both lose", with the median "A loses both", "neither A nor B
// wins both", "A loses both or B doesn't win both".
function condWords(conds, join, nameOf) {
    const verbOf = (c) => c.verb || 'loses';
    const names = conds.map(c => nameOf(c.loser));
    const v = verbOf(conds[0]);
    if (conds.length === 1) return `${names[0]} ${v}`;
    if (!conds.every(c => verbOf(c) === v)) return listOf(conds.map((c, i) => `${names[i]} ${verbOf(c)}`), join);
    if (join === 'or') return `${listOf(names, 'or')} ${v}`;
    if (v === 'loses both') return `${listOf(names, 'and')} each lose both`;
    if (v === "doesn't win both") return `neither ${names[0]} nor ${names[1]} wins both`;
    return `${listOf(names, 'and')} both lose`;
}

/**
 * Clinch Watch's card words (owner's choice A, 2026-12-08): one line a result that has a condition, and the points-for
 * gaps once, on their own line. { lines: [{ verb: 'Win both', text: 'yours if <b>X</b> loses both, or splits and you
 * stay ahead of them on points for.' }], pf: 'you lead <b>X</b> by 78.9, <b>Y</b> by 144.6' | '' }. Results that are
 * settled ("in", "out", a long shot) are left to the chance boxes.
 */
export function cardLines(sc, nameOf) {
    if (!sc || !sc.race) return { lines: [], pf: '' };
    const yes = sc.race === 'bye' ? 'yours' : "you're in";
    const lines = [], gaps = new Map();
    branchesOf(sc).forEach(({ verb, b }) => {
        const n = b.needs;
        if (!n || n.kind !== 'cond') return;
        const conds = n.conds.length ? condWords(n.conds, n.join, nameOf) + (n.more ? ` (or ${n.more} other result${n.more === 1 ? '' : 's'})` : '') : '';
        const w = n.gaps && n.gaps.length ? pfWords(n, nameOf, { gaps: false }) : null;
        if (w && w.many) {
            lines.push({ verb, text: `${conds ? `if ${conds}, ` : ''}it comes down to ${w.many} (${pct(b.share)}).` });
            return;
        }
        // In the sentence's order: the team the condition names first.
        const named = n.conds.length === 1 ? n.conds[0].loser : null;
        if (w) [...n.gaps].sort((x, y) => Number(y.rid === named) - Number(x.rid === named)).forEach(x => { if (!gaps.has(x.rid)) gaps.set(x.rid, x.gap); });
        const text = n.orSplit ? `${yes} if ${conds}, or splits and ${w.text}.` : `${yes} if ${[conds, w && w.text].filter(Boolean).join(' and ')}.`;
        lines.push({ verb, text });
    });
    // "you lead A by 78.9, B by 144.6"; the verb again only where it changes ("you trail A by 57.2, lead B by 40.9").
    let last = null;
    const pf = [...gaps].map(([rid, gap]) => {
        const v = gap >= 0 ? 'lead' : 'trail';
        const part = `${v === last ? '' : `${v} `}${nameOf(rid)} by ${fmt1(Math.abs(gap))}`;
        last = v;
        return part;
    }).join(', ');
    return { lines, pf: pf ? `you ${pf}` : '' };
}

/**
 * The sentences, one a branch: "Win and you're in." "Lose and you're in if <b>X</b> loses." "Lose and you're in if
 * you finish ahead of <b>X</b> on points for (you lead by 18.4)." "Split and you need help (38%)." nameOf(rid) returns
 * the team's name as safe HTML. Only proved words; two weeks out there are none, the chances say it.
 * The Final Window's words; Clinch Watch's cards use cardLines.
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
            const more = n.more ? ` (or ${n.more} other result${n.more === 1 ? '' : 's'})` : '';
            parts.push(condWords(n.conds, n.join, nameOf) + more);
        }
        if (n.orSplit) { lines.push(`${verb} and ${yes} if ${parts[0]}, or splits and ${pfWords(n, nameOf).text}.`); return; }
        if (n.gaps && n.gaps.length) {
            const w = pfWords(n, nameOf);
            if (w.many) {
                const need = n.conds.length ? ` if ${condWords(n.conds, n.join, nameOf)},` : '';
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
