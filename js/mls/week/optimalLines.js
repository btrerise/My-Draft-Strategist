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
//   (QB a passing TD, RB a rushing TD, WR/TE a receiving TD), for t from 0 (nothing more) to MAX_T (twice
//   the rest of his projection) and k = 0, 1, 2.
//   The matchup ends at base + side × (points the line adds), where base is the margin with everyone else at his
//   projection and this player adding nothing, and side is +1 for your player, −1 for theirs. A win is > 0.
// A pass-catcher whose QB is in the same matchup (either side) moves the QB too: what the catcher gains or loses
// against his own projection is added to the QB's passing (yards, completions, first downs, TDs) and scored at the
// league's passing rates (a Lamb TD is a Dak TD).

// Twice the rest of his projection at most (round 4: three times let a QB "need 43/65 475 yds"); past it, out of reach.
export const MAX_T = 2;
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

// The parts of a game a line shows, by position (round 4): a running back's catches only when he's projected 2 or more,
// a QB's or a receiver's rushing only at 10 yards or more. Under that they only cluttered the line ("8 rush yds · 1 rec
// 1 yd"); the line is then scaled on what's left, so it stays a line that flips the matchup.
const PASS = ['pass_cmp', 'pass_att', 'pass_inc', 'pass_yd', 'pass_fd'];
const RUSH = ['rush_att', 'rush_yd', 'rush_fd'];
const CATCH = ['rec_tgt', 'rec', 'rec_yd', 'rec_fd'];
function partsFor(proj, pos) {
    const runs = num(proj.rush_yd) >= 10;
    if (pos === 'QB') return runs ? [...PASS, ...RUSH] : PASS;
    if (pos === 'RB') return num(proj.rec) >= 2 ? [...RUSH, ...CATCH] : RUSH;
    return runs ? [...CATCH, ...RUSH] : CATCH;
}

/** The counting stats of his projection that his line shows (no TDs), or null when nothing's left (a points-only projection). */
export function mixOf(proj, pos) {
    if (!proj) return null;
    const mix = {};
    let any = false;
    for (const k of (pos ? partsFor(proj, pos) : MIX)) { const v = num(proj[k]); if (v > 0) { mix[k] = v; any = true; } }
    return any ? mix : null;
}

const add = (a, b, f = 1) => { const o = { ...a }; for (const [k, v] of Object.entries(b || {})) o[k] = num(o[k]) + f * num(v); return o; };

/**
 * Solves one player in one matchup.
 * p: { pos, current: box score so far ({} before kickoff), proj: his projected full-game stats, left: share of his game
 *   still to play (1 before kickoff), side: 1 yours, -1 theirs, mean: his points still to come (for points mode) }.
 * m: { scoring, base, qb: { side } | null (his QB, when in this matchup and the player catches passes), points: bool }.
 * Returns { swings, dir: 'over' | 'under', rows: [{ k (TDs from here), tds (full-game total), kind: 'line' | 'any' |
 * 'none', line }] } in stat mode, or { swings, dir, points: true, need, fg } in points mode (need: points to add, from
 * here; fg: a kicker's field goal value).
 */
export function solvePlayer(p, m) {
    const side = p.side >= 0 ? 1 : -1;
    const dir = side > 0 ? 'over' : 'under';
    const mix = m.points ? null : mixOf(p.proj, p.pos);
    const tdKey = TD_KEY[p.pos];
    if (!mix || !tdKey) {
        // Points: he wins it for you past −base (yours), or while under base (theirs).
        const most = Math.max(3 * num(p.mean), 10);
        const started = num(p.left) < 1 || Object.keys(p.current || {}).length > 0;
        // A kicker's points also as field goals, at the league's 30-39 yard value (Sleeper's default 3).
        const fg = p.pos === 'K' ? (num(m.scoring && (m.scoring.fgm_30_39 ?? m.scoring.fgm)) || 3) : null;
        const xp = p.pos === 'K' ? (num(m.scoring && m.scoring.xpm) || 1) : null;
        const need = Math.abs(m.base);
        // How far from his projection the turn is, in projections (to pick the most realistic swings in a card).
        const dist = num(p.mean) > 0 ? Math.abs(need / num(p.mean) - 1) : need / 10;
        return { points: true, dir, started, fg, xp, need, dist, likely: 0, swings: (m.base > 1e-9) !== (m.base + side * most > 1e-9) };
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
    // Less than one of his average touches (a catch, a carry or a completion, in this league's points) on top of k TDs
    // reads as "any line" (yours) or "k TDs lose it" (theirs): "2 rec 13 yds + 2 TDs" only means "anything".
    const touches = num(mix.rec) + num(mix.rush_att) + num(mix.pass_cmp);
    const perTouch = touches ? scoreLine(mix, m.scoring, p.pos) / touches : 0;
    // His TDs still to come at projection, to say which row is closest to his projection.
    const projTds = num(p.proj && p.proj[tdKey]) * left;
    const rows = TD_ROWS.map(k => {
        const quiet = wins(0, k);
        const row = (kind, t, line) => ({ k, tds: curTds + k, kind, t, dist: Math.abs(t - 1) + Math.abs(k - projTds), ...(line ? { line } : {}) });
        if (dir === 'over' && quiet) return row('any', 0);
        if (dir === 'under' && !quiet) return row('none', 0);
        // The first step where it turns (a win for yours, a loss for theirs).
        for (let i = 1; i <= STEPS; i++) {
            const t = MAX_T * i / STEPS;
            if (wins(t, k) === quiet) continue;
            const added = scoreLine(lineAt(t, 0), m.scoring, p.pos) - curPts;
            if (k > 0 && added < perTouch) return row(dir === 'over' ? 'any' : 'none', 0);
            return row('line', t, roundLine(lineAt(t, k)));
        }
        return dir === 'over' ? row('none', Infinity) : row('any', Infinity);
    });
    // The row closest to his projection: what a collapsed player shows (round 4).
    // The row a collapsed player shows: his projected TDs from here, rounded (round 5: the same row in every card he's
    // in, where the closest row by distance could differ from league to league). dist: how far that row is from his
    // projection, to pick a card's most realistic swings.
    const likely = Math.max(0, Math.min(TD_ROWS.length - 1, Math.round(projTds)));
    const dist = rows[likely].dist;
    // Mid-game, what he has so far (round 6: a full-game line didn't say it was one).
    const sofar = left < 1 && Object.values(cur).some(v => num(v)) ? formatLine(roundLine(cur), p.pos) : null;
    return { swings, dir, rows, likely, dist, sofar };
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
    const yds = (n) => `${n} yd${n === 1 ? '' : 's'}`;
    const pass = `${num(l.pass_cmp)}/${num(l.pass_att)} ${yds(num(l.pass_yd))}`;
    const rush = num(l.rush_yd) || num(l.rush_att) ? `${num(l.rush_yd)} rush yd${num(l.rush_yd) === 1 ? '' : 's'}` : '';
    const rec = num(l.rec) || num(l.rec_yd) ? `${num(l.rec)} rec ${yds(num(l.rec_yd))}` : '';
    const parts = pos === 'QB' ? [pass, rush] : (pos === 'RB' ? [rush, rec] : [rec, rush]);
    return parts.filter(Boolean).join(' · ') || '0 yds';
}

const fgText = (n) => (n === 1 ? '1 FG' : `${n} FGs`);

/**
 * One player's lines in one matchup: a verb for his name line and a row per TD count from here (round 5: the TD count
 * first, as a label, where "+ 2 TDs" at the end read as part of the line). { verb: 'needs' | 'keep him under', rows:
 * [{ label: 'no TD' | '1 TD' | '2 TDs' (with "more" once he's scored), kind, value (drawn bold), note }] }. Rows past the
 * first that settles it either way are left out (more TDs can't undo it). Points: one row with no label, "5.0+ pts"
 * "(2 FGs)" / "2.3 pts" "(no FG)".
 */
export function phraseRows(sol, pos) {
    const verb = sol.dir === 'over' ? 'needs' : 'keep him under';
    if (sol.points) {
        const more = sol.started ? ' more' : '';
        const n = sol.need;
        let note = '';
        if (sol.fg) {
            if (sol.dir === 'over') note = `(${fgText(Math.max(1, Math.ceil(n / sol.fg - 1e-9)))})`;
            else {
                const most = Math.ceil(n / sol.fg - 1e-9) - 1;
                // Under a field goal: how many extra points still leave you ahead (round 6).
                const xps = Math.ceil(n / (sol.xp || 1) - 1e-9) - 1;
                // Round 8: the extra points that still fit beside those field goals too ("1 FG and 2 XPs at most").
                const after = most > 0 ? Math.ceil((n - most * sol.fg) / (sol.xp || 1) - 1e-9) - 1 : 0;
                const plus = after > 0 ? ` and ${after === 1 ? '1 XP' : `${after} XPs`}` : '';
                note = most > 0 ? `(${fgText(most)}${plus} at most)` : (xps > 0 ? `(no FG; ${xps === 1 ? '1 XP is' : `${xps} XPs are`} fine)` : '(no FG, not even an XP)');
            }
        }
        return { verb, rows: [{ label: '', kind: 'line', value: sol.dir === 'over' ? `${n.toFixed(1)}+${more} pts` : `${n.toFixed(1)}${more} pts`, note }] };
    }
    const scored = sol.rows.length && sol.rows[0].tds > 0;
    // "with 2 TDs" (round 7): a bare "2 TDs" after "keep him under" read as "fewer than 2 TDs".
    const label = (k) => (k === 0 ? (scored ? 'no more TD' : 'no TD') : `with ${k}${scored ? ' more' : ''} TD${k === 1 ? '' : 's'}`);
    const rows = [];
    for (const r of sol.rows) {
        const row = (value, note = '') => rows.push({ label: label(r.k), kind: r.kind, value, note });
        if (r.kind === 'line') { row(formatLine(r.line, pos)); continue; }
        if (sol.dir === 'over') {
            row(r.kind === 'any' ? 'any line' : 'out of reach');
            if (r.kind === 'any') break;
        } else {
            row(r.kind === 'none' ? 'you lose' : 'you win anyway');
            if (r.kind === 'none') break;
        }
    }
    return { verb, rows };
}
/** phraseRows as plain text: "needs: no TD 7 rec 65 yds · 1 TD 3 rec 25 yds". */
export const linesText = (sol, pos) => {
    const { verb, rows } = phraseRows(sol, pos);
    return `${verb}: ${rows.map(r => [r.label, r.value, r.note].filter(Boolean).join(' ')).join(' · ')}`;
};

/**
 * Every live player's lines across the window.
 * matchups: [{ key, scoring, margin, players: [{ id, name, pos, team, side: 1 | -1, mean, left, current, proj }] }]
 *   margin: yours less theirs now; mean: his points still to come at projection (S36's remainingProfiles).
 * pointsOnly: no live box score (it didn't load), so every line is in points (the section's fallback).
 * Returns { players: [{ id, name, pos, team, swings, yours, keys }] (yours first, then most swings), quiet: [{ id,
 * name, pos }] (live players who swing nothing), byMatchup: Map key -> [{ id, name, pos, side, dir, verb, rows, likely (his
 * projected TDs, rounded), dist (how far, in projections), swings, text, qb, points }] (yours first; drawn in
 * each matchup's card), projected: Map key -> the margin with everyone at projection }.
 */
export function windowStatLines(matchups, { pointsOnly = false } = {}) {
    const byPlayer = new Map();
    const byMatchup = new Map();
    const projected = new Map();
    for (const m of matchups || []) {
        const players = m.players || [];
        const atProj = num(m.margin) + players.reduce((t, p) => t + (p.side >= 0 ? 1 : -1) * num(p.mean), 0);
        projected.set(m.key, atProj);
        for (const p of players) {
            const side = p.side >= 0 ? 1 : -1;
            const base = atProj - side * num(p.mean);
            const qbP = ['WR', 'TE'].includes(p.pos) && p.team
                ? players.find(x => x !== p && x.pos === 'QB' && x.team === p.team) : null;
            const sol = solvePlayer({ ...p, side }, { scoring: m.scoring || DEFAULT_SCORING, base, qb: qbP ? { side: qbP.side } : null, points: pointsOnly });
            if (!byPlayer.has(p.id)) byPlayer.set(p.id, { id: p.id, name: p.name, pos: p.pos, team: p.team, swings: 0, yours: 0, keys: [] });
            const entry = byPlayer.get(p.id);
            if (!sol.swings) continue;
            entry.swings++;
            if (side > 0) entry.yours++;
            entry.keys.push(m.key);
            const qb = qbP && !sol.points ? qbP.name : null;
            if (!byMatchup.has(m.key)) byMatchup.set(m.key, []);
            const { verb, rows } = phraseRows(sol, p.pos);
            // His collapsed row, within the rows shown (phraseRows stops at the first that settles it).
            let likely = Math.min(sol.likely || 0, rows.length - 1);
            // A dead end there (out of reach, or you lose): the nearest row with a real line instead (round 6).
            if (rows[likely].kind === 'none') {
                const real = rows.map((r, i) => (r.kind === 'none' ? -1 : i)).filter(i => i >= 0);
                if (real.length) likely = real.reduce((a, i) => (Math.abs(i - likely) < Math.abs(a - likely) ? i : a));
            }
            byMatchup.get(m.key).push({ id: p.id, name: p.name, pos: p.pos, side, dir: sol.dir, verb, rows, likely, sofar: sol.sofar || null, dist: sol.dist, text: linesText(sol, p.pos), qb, points: !!sol.points });
        }
    }
    const all = [...byPlayer.values()];
    // Yours first (yours in at least half the matchups he swings), then the most swings, then by name.
    const mine = (e) => (e.yours * 2 >= e.swings ? 1 : 0);
    const players = all.filter(e => e.swings).sort((a, b) => mine(b) - mine(a) || b.swings - a.swings || String(a.name).localeCompare(String(b.name)));
    const quiet = all.filter(e => !e.swings).map(({ id, name, pos }) => ({ id, name, pos }));
    // In each matchup, yours first.
    // In each matchup, yours first; each with the wins his night swings (the chip beside his name).
    for (const list of byMatchup.values()) {
        list.sort((a, b) => b.side - a.side);
        for (const z of list) z.swings = byPlayer.get(z.id).swings;
    }
    return { players, quiet, byMatchup, projected };
}

/** A card's players' swing count when they all share it (the card says so once, round 5), else null (each gets a chip). */
export const sameSwings = (lines) => (lines && lines.length && lines.every(z => z.swings === lines[0].swings) ? lines[0].swings : null);
