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
//   winning them all, and otherwise points for decides, against the teams level with you on record. Not with the
//   median game (its result is a score, not a single game) or past MAX_EXACT_GAMES games: the runs alone then.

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
    if (rows.every(x => inOrPf(x.place))) return { kind: 'cond', conds: [], join: 'and', pf: pfOf([]) };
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
    const win = branch(0), lose = branch(1);
    // A game whose other result never came up in the runs is over (or as good as): it's fixed.
    const fixed = new Map();
    games.forEach((g, k) => {
        if (k === myGame) return;
        const a = cell(k, 0).runs, b = cell(k, 1).runs;
        if (a && !b) fixed.set(k, 0); else if (b && !a) fixed.set(k, 1);
    });
    const exact = weeksLeft === 1 && !median && myGame >= 0 && games.length <= MAX_EXACT_GAMES && teams.length > 0;
    if (exact) {
        const spots = race === 'bye' ? byes : P;
        const total = cell(-1, 0).runs || 1;
        [[win, true], [lose, false]].forEach(([b, won]) => {
            if (!b) return;
            const rows = outcomes(games, myGame, won, games[myGame][0] === me, fixed)
                .map(res => ({ res, place: placeOf(withWins(teams, games, res), me, spots, divisions) }));
            // How likely a set of results is, from the runs (one game at a time: enough to choose between them).
            const share = (cs) => cs.reduce((p, c) => p * (cell(c.k, c.s).runs / total), 1);
            b.needs = needsOf(rows, games, myGame, share);
            if (b.needs && b.needs.conds) b.needs.conds = b.needs.conds.map(c => ({ ...c, winner: games[c.k][c.s], loser: games[c.k][1 - c.s] }));
        });
    }
    // Games to root for: the conditions the words name, else the runs' biggest movers.
    let root = [];
    const named = [win, lose].map(b => b && b.needs && b.needs.conds).find(cs => cs && cs.length);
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
    [win, lose].forEach(b => { if (b && b.needs && b.needs.pf) b.needs.gaps = b.needs.pf.map(rid => ({ rid, gap: gapOf(rid) })); });
    return { race, settled: null, win, lose, root, exact };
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

// A branch's chance as a word or a percent: "In", "Out", "Bye", "No bye" when proved, else "38%".
export function branchLabel(sc, b) {
    if (!b) return '';
    const bye = sc.race === 'bye';
    if (b.needs && b.needs.kind === 'in') return bye ? 'Bye' : 'In';
    if (b.needs && b.needs.kind === 'out') return bye ? 'No bye' : 'Out';
    return pct(b.share);
}

/**
 * The sentences, one a branch: "Win and you're in." "Lose and you're in if <b>X</b> loses." "Lose and you're in if
 * you finish ahead of <b>X</b> on points for (you lead by 18.4)." nameOf(rid) returns the team's name as safe HTML.
 * Only proved words; without a proof (two weeks left, the median game) there are none, the chances say it.
 */
export function scenarioLines(sc, nameOf) {
    if (!sc || !sc.race) return [];
    const bye = sc.race === 'bye';
    const lines = [];
    [['Win', sc.win], ['Lose', sc.lose]].forEach(([verb, b]) => {
        const n = b && b.needs;
        if (!n) return;
        const yes = bye ? 'the bye is yours' : "you're in";
        if (n.kind === 'in') { lines.push(`${verb} and ${yes}.`); return; }
        if (n.kind === 'out') { lines.push(`${verb} and ${bye ? 'the bye is gone' : "you're out"}.`); return; }
        if (n.kind === 'help') { lines.push(`${verb} and you need help: ${pct(b.share)}.`); return; }
        const parts = [];
        if (n.conds.length) {
            const losers = n.conds.map(c => nameOf(c.loser));
            const more = n.more ? ` (or ${n.more} other result${n.more === 1 ? '' : 's'})` : '';
            parts.push(n.join === 'or' ? `${listOf(losers, 'or')} loses${more}` : (losers.length === 1 ? `${losers[0]} loses` : `${listOf(losers, 'and')} both lose`));
        }
        if (n.gaps && n.gaps.length) {
            const gap = n.gaps.length === 1
                ? ` (you ${n.gaps[0].gap >= 0 ? 'lead' : 'trail'} by ${fmt1(Math.abs(n.gaps[0].gap))})` : '';
            // "if X loses and you finish ahead of them": the same team isn't named twice.
            const same = n.gaps.length === 1 && n.conds.length === 1 && n.conds[0].loser === n.gaps[0].rid;
            parts.push(`you finish ahead of ${same ? 'them' : listOf(n.gaps.map(g => nameOf(g.rid)), 'and')} on points for${gap}`);
        }
        lines.push(`${verb} and ${yes} if ${parts.join(' and ')}.`);
    });
    return lines;
}

// The Dashboard card's short line: "Win and you're in · Lose: needs help", or "If you win 88% · If you lose 34%".
export function cardLineText(sc) {
    if (!sc || !sc.race) return '';
    const bye = sc.race === 'bye';
    const short = (b) => {
        const n = b.needs;
        if (!n) return pct(b.share);
        if (n.kind === 'in') return bye ? 'bye still yours' : 'still in';
        if (n.kind === 'out') return bye ? 'no bye' : 'out';
        return 'needs help';
    };
    const parts = [];
    if (sc.win) parts.push(sc.win.needs && sc.win.needs.kind === 'in' ? (bye ? 'Win and the bye is yours' : "Win and you're in") : (sc.win.needs ? `Win: ${short(sc.win)}` : `If you win ${pct(sc.win.share)}`));
    if (sc.lose) parts.push(sc.lose.needs ? `Lose: ${short(sc.lose)}` : `If you lose ${pct(sc.lose.share)}`);
    return parts.join(' · ');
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
