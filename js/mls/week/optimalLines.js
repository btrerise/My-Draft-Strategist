// --- THE FINAL WINDOW'S OPTIMAL STAT LINES (improvements S37) ---
// For each live player in the week's last window, the full-game stat line at which one of your matchups flips, in
// football terms ("18/28 215 yds · 35 rush yds with no TD"), scored in each league with its own scoring, with everyone
// else in that matchup at his projection. Pure: no app state, DOM or fetches (tests/unit/optimalLines.test.mjs).
// week/thisWeek.js gathers the inputs (Sleeper's live box score, its projected stats, each league's stored scoring and
// S36's points still to come) and draws the result.
//
// Owner's choices (2026-12-03): a line is his box score so far plus the rest of his game shaped like his Sleeper
// projection, scaled up or down until the matchup flips; one row each for none, 1 and 2 more TDs; the chip counts the
// wins his night swings ("2 W"); a player who swings nothing is named in one note. Kickers, defenses and anyone without
// a projected stat mix are solved in points.
//
// The model, per player and matchup:
//   final line = box score so far + t × (his projected stats for the rest of his game) + k TDs of his kind
//   (QB a passing TD, RB a rushing TD, WR/TE a receiving TD), for t from 0 (nothing more) to MAX_T (three times
//   the rest of his projection) and k = 0, 1, 2.
//   The matchup ends at base + side × (points the line adds), where base is the margin with everyone else at his
//   projection and this player adding nothing, and side is +1 for your player, −1 for theirs. A win is > 0.
// A pass-catcher whose QB is in the same matchup (either side) moves the QB too: what the catcher gains or loses
// against his own projection is added to the QB's passing (yards, completions, first downs, TDs) and scored at the
// league's passing rates (a Lamb TD is a Dak TD).

export const MAX_T = 3;
const STEPS = 300;
export const TD_ROWS = [0, 1, 2];

// Sleeper's default scoring, for a league synced before S37 stored its own (rec from the league's stored pprVal).
export const DEFAULT_SCORING = Object.freeze({
    pass_yd: 0.04, pass_td: 4, pass_int: -1, pass_2pt: 2,
    rush_yd: 0.1, rush_td: 6, rush_2pt: 2,
    rec_yd: 0.1, rec_td: 6, rec_2pt: 2, fum_lost: -2,
});

// Stats scored at a flat rate per unit, by the key Sleeper uses in both scoring_settings and its stats rows.
const LINEAR = ['pass_yd', 'pass_td', 'pass_cmp', 'pass_att', 'pass_inc', 'pass_int', 'pass_2pt', 'pass_fd',
    'rush_yd', 'rush_td', 'rush_att', 'rush_2pt', 'rush_fd', 'rec', 'rec_yd', 'rec_td', 'rec_2pt', 'rec_fd', 'rec_tgt',
    'fum', 'fum_lost'];
// Per-reception bonuses by position (TE premium and the like).
const REC_BONUS = { TE: 'bonus_rec_te', RB: 'bonus_rec_rb', WR: 'bonus_rec_wr' };
// One-time bonuses at a threshold: [scoring key, stat (or stats summed), at least].
const THRESHOLDS = [
    ['bonus_pass_yd_300', ['pass_yd'], 300], ['bonus_pass_yd_400', ['pass_yd'], 400],
    ['bonus_rush_yd_100', ['rush_yd'], 100], ['bonus_rush_yd_200', ['rush_yd'], 200],
    ['bonus_rec_yd_100', ['rec_yd'], 100], ['bonus_rec_yd_200', ['rec_yd'], 200],
    ['bonus_rush_rec_yd_100', ['rush_yd', 'rec_yd'], 100], ['bonus_rush_rec_yd_200', ['rush_yd', 'rec_yd'], 200],
    ['bonus_pass_cmp_25', ['pass_cmp'], 25], ['bonus_rush_att_20', ['rush_att'], 20],
];
// What the rest of his game is shaped like: his projection's counting stats, without TDs (those are the rows),
// turnovers and two-point tries (left as they are).
const MIX = ['pass_cmp', 'pass_att', 'pass_inc', 'pass_yd', 'pass_fd', 'rush_att', 'rush_yd', 'rush_fd',
    'rec_tgt', 'rec', 'rec_yd', 'rec_fd'];
const TD_KEY = { QB: 'pass_td', RB: 'rush_td', WR: 'rec_td', TE: 'rec_td' };
// What a pass-catcher's line adds to his QB's.
const TO_QB = [['rec_yd', 'pass_yd'], ['rec', 'pass_cmp'], ['rec_fd', 'pass_fd'], ['rec_td', 'pass_td']];

const num = (v) => (typeof v === 'number' && isFinite(v) ? v : 0);

/** A league's scoring_settings as stored at sync: only the numbers that aren't zero (IDP and the like drop out). */
export function compactScoring(settings) {
    const out = {};
    for (const [k, v] of Object.entries(settings || {})) if (typeof v === 'number' && isFinite(v) && v !== 0) out[k] = v;
    return out;
}

/** The scoring a league plays by: its own when synced since S37, else Sleeper's default with its stored rec value. */
export function leagueScoring(league) {
    if (league && league.scoring && typeof league.scoring === 'object' && Object.keys(league.scoring).length) return league.scoring;
    const rec = num(league && league.pprVal);
    return rec ? { ...DEFAULT_SCORING, rec } : { ...DEFAULT_SCORING };
}

/** A stat line's fantasy points in one league's scoring. pos: for the per-reception bonuses. */
export function scoreLine(stats, scoring, pos) {
    const s = stats || {}, sc = scoring || {};
    let pts = 0;
    for (const k of LINEAR) if (sc[k]) pts += sc[k] * num(s[k]);
    const rb = REC_BONUS[pos];
    if (rb && sc[rb]) pts += sc[rb] * num(s.rec);
    for (const [k, keys, at] of THRESHOLDS) if (sc[k] && keys.reduce((t, x) => t + num(s[x]), 0) >= at) pts += sc[k];
    return pts;
}

/** The counting stats of his projection (no TDs), or null when they don't add up to anything (a points-only projection). */
export function mixOf(proj) {
    if (!proj) return null;
    const mix = {};
    let any = false;
    for (const k of MIX) { const v = num(proj[k]); if (v > 0) { mix[k] = v; any = true; } }
    return any ? mix : null;
}

const add = (a, b, f = 1) => { const o = { ...a }; for (const [k, v] of Object.entries(b || {})) o[k] = num(o[k]) + f * num(v); return o; };

/**
 * Solves one player in one matchup.
 * p: { pos, current: box score so far ({} before kickoff), proj: his projected full-game stats, left: share of his game
 *   still to play (1 before kickoff), side: 1 yours, -1 theirs, mean: his points still to come (for points mode) }.
 * m: { scoring, base, qb: { side } | null (his QB, when in this matchup and the player catches passes), points: bool }.
 * Returns { swings, dir: 'over' | 'under', rows: [{ tds (full-game total), kind: 'line' | 'any' | 'none', line }] }
 * in stat mode, or { swings, dir, points: true, need } in points mode (need: points to add, from here).
 */
export function solvePlayer(p, m) {
    const side = p.side >= 0 ? 1 : -1;
    const dir = side > 0 ? 'over' : 'under';
    const mix = m.points ? null : mixOf(p.proj);
    const tdKey = TD_KEY[p.pos];
    if (!mix || !tdKey) {
        // Points: he wins it for you past −base (yours), or while under base (theirs).
        const most = Math.max(3 * num(p.mean), 10);
        const started = num(p.left) < 1 || Object.keys(p.current || {}).length > 0;
        return { points: true, dir, started, need: Math.abs(m.base), swings: (m.base > 1e-9) !== (m.base + side * most > 1e-9) };
    }
    const cur = p.current || {};
    const left = Math.max(num(p.left), 0);
    const rest = {};
    for (const [k, v] of Object.entries(mix)) rest[k] = v * left;
    const curPts = scoreLine(cur, m.scoring, p.pos);
    const curTds = num(cur[tdKey]);
    // His line at projection, for the QB link: what he gains on it is what the QB gains.
    const atProj = add(add(cur, rest), { [tdKey]: num(p.proj && p.proj[tdKey]) * left });
    const qbRate = (k) => num(m.scoring[k]);
    const lineAt = (t, k) => add(add(cur, rest, t), { [tdKey]: k });
    const margin = (t, k) => {
        const line = lineAt(t, k);
        let v = m.base + side * (scoreLine(line, m.scoring, p.pos) - curPts);
        if (m.qb && tdKey === 'rec_td') {
            let q = 0;
            for (const [from, to] of TO_QB) q += qbRate(to) * (num(line[from]) - num(atProj[from]));
            v += (m.qb.side >= 0 ? 1 : -1) * q;
        }
        return v;
    };
    const wins = (t, k) => margin(t, k) > 1e-9;
    const swings = wins(0, 0) !== wins(MAX_T, TD_ROWS[TD_ROWS.length - 1]);
    const rows = TD_ROWS.map(k => {
        const quiet = wins(0, k);
        if (dir === 'over' && quiet) return { tds: curTds + k, kind: 'any' };
        if (dir === 'under' && !quiet) return { tds: curTds + k, kind: 'none' };
        // The first step where it turns (a win for yours, a loss for theirs).
        for (let i = 1; i <= STEPS; i++) {
            const t = MAX_T * i / STEPS;
            if (wins(t, k) !== quiet) return { tds: curTds + k, kind: 'line', line: roundLine(lineAt(t, k)) };
        }
        return { tds: curTds + k, kind: dir === 'over' ? 'none' : 'any' };
    });
    return { swings, dir, rows };
}

// Whole numbers, up: a line he must reach (or stay under) is never shown short of where it turns.
function roundLine(line) {
    const out = {};
    for (const [k, v] of Object.entries(line)) out[k] = Math.ceil(num(v) - 1e-9);
    if (num(out.pass_att) < num(out.pass_cmp)) out.pass_att = out.pass_cmp;
    return out;
}

/** "18/28 215 yds · 35 rush yds", "11 rec 169 yds", "62 rush yds · 3 rec 21 yds": what the line says, by position. */
export function formatLine(line, pos) {
    const l = line || {};
    const pass = `${num(l.pass_cmp)}/${num(l.pass_att)} ${num(l.pass_yd)} yds`;
    const rush = num(l.rush_yd) || num(l.rush_att) ? `${num(l.rush_yd)} rush yds` : '';
    const rec = num(l.rec) || num(l.rec_yd) ? `${num(l.rec)} rec ${num(l.rec_yd)} yds` : '';
    const parts = pos === 'QB' ? [pass, rush] : (pos === 'RB' ? [rush, rec] : [rec, rush]);
    return parts.filter(Boolean).join(' · ') || '0 yds';
}

const tdText = (n) => (n === 0 ? 'no TD' : `${n} TD${n === 1 ? '' : 's'}`);

/**
 * One player's lines in one matchup, as words. Over: "11 rec 169 yds or more with no TD, 6 rec 98 yds with 1 TD, any
 * line with 2 TDs". Under: "under 18/28 215 yds with no TD, 12/19 142 yds with 1 TD, 2 TDs loses it". Rows past the
 * first that settles it either way are left out (more TDs can't undo it).
 */
export function linesText(sol, pos) {
    if (sol.points) { const more = sol.started ? ' more' : ''; return sol.dir === 'over' ? `${sol.need.toFixed(1)}+${more} pts` : `under ${sol.need.toFixed(1)}${more} pts`; }
    const out = [];
    let lines = 0;
    for (const r of sol.rows) {
        if (r.kind === 'line') {
            const l = formatLine(r.line, pos);
            if (sol.dir === 'over') out.push(`${l}${lines ? '' : ' or more'} with ${tdText(r.tds)}`);
            else out.push(`${lines ? '' : 'under '}${l} with ${tdText(r.tds)}`);
            lines++;
            continue;
        }
        if (sol.dir === 'over') out.push(r.kind === 'any' ? `any line with ${tdText(r.tds)}` : `out of reach with ${tdText(r.tds)}`);
        else out.push(r.kind === 'none' ? `${tdText(r.tds)} loses it` : `anything with ${tdText(r.tds)}`);
        if ((sol.dir === 'over' && r.kind === 'any') || (sol.dir === 'under' && r.kind === 'none')) break;
    }
    return out.join(', ');
}

/**
 * Every live player's lines across the window.
 * matchups: [{ key, scoring, margin, players: [{ id, name, pos, team, side: 1 | -1, mean, left, current, proj }] }]
 *   margin: yours less theirs now; mean: his points still to come at projection (S36's remainingProfiles).
 * pointsOnly: no live box score (it didn't load), so every line is in points (the section's fallback).
 * Returns { players: [{ id, name, pos, team, swings (matchups), groups: [{ dir, text, keys, qb }] }] (most swings
 * first), quiet: [{ id, name, pos }] (live players who swing nothing) }.
 */
export function windowStatLines(matchups, { pointsOnly = false } = {}) {
    const byPlayer = new Map();
    for (const m of matchups || []) {
        const players = m.players || [];
        const atProj = num(m.margin) + players.reduce((t, p) => t + (p.side >= 0 ? 1 : -1) * num(p.mean), 0);
        for (const p of players) {
            const side = p.side >= 0 ? 1 : -1;
            const base = atProj - side * num(p.mean);
            const qbP = ['WR', 'TE', 'RB'].includes(p.pos) && p.team
                ? players.find(x => x !== p && x.pos === 'QB' && x.team === p.team) : null;
            const sol = solvePlayer({ ...p, side }, { scoring: m.scoring || DEFAULT_SCORING, base, qb: qbP ? { side: qbP.side } : null, points: pointsOnly });
            if (!byPlayer.has(p.id)) byPlayer.set(p.id, { id: p.id, name: p.name, pos: p.pos, team: p.team, swings: 0, groups: [] });
            const entry = byPlayer.get(p.id);
            if (!sol.swings) continue;
            entry.swings++;
            const text = linesText(sol, p.pos);
            const qb = qbP && !sol.points ? qbP.name : null;
            const same = entry.groups.find(g => g.dir === sol.dir && g.text === text && g.qb === qb);
            if (same) same.keys.push(m.key);
            else entry.groups.push({ dir: sol.dir, text, keys: [m.key], qb, points: !!sol.points });
        }
    }
    const all = [...byPlayer.values()];
    const players = all.filter(e => e.swings).sort((a, b) => b.swings - a.swings || String(a.name).localeCompare(String(b.name)));
    const quiet = all.filter(e => !e.swings).map(({ id, name, pos }) => ({ id, name, pos }));
    return { players, quiet };
}
