// Q4g: are Boom/Bust chances, and the whole curve, true position by position? The app as it was against wider spreads for WRs and TEs,
// n/(n+12), and a more skewed curve, each with its difference from the app ± one standard error (weeks as the unit).
//   node bust.mjs leagues <data dir from fetch.mjs>      the owner's leagues, weeks 2-16 of 2026, each league's scoring
//   node bust.mjs seasons <folder spread.mjs filled>     every startable player, 2023-24 (the fix was chosen on these) and 2025 (checked on it), PPR
import fs from 'node:fs';
import { leagueScorer } from '../../../js/mls/scoring.js';
const [, , mode, dir] = process.argv, cache = {}, J = f => (cache[f] ??= JSON.parse(fs.readFileSync(`${dir}/${f}`)));
const MIN = { QB: 10, RB: 6, WR: 6, TE: 5 }, LINES = { QB: [12, 24], RB: [7, 20], WR: [7.5, 20], TE: [5.5, 15] }, players = J('players.json');
const mean = a => a.reduce((s, x) => s + x, 0) / a.length;
const ownSpread = (h, m) => { const a = h.length ? mean(h) : 0, s = h.length < 2 ? 0 : Math.sqrt(h.reduce((t, x) => t + (x - a) ** 2, 0) / (h.length - 1)); return h.length < 3 ? Math.max(s, m * 0.4) : s; };

// --- player-weeks: { set, week, pos, m (projected), n and own (his games and their spread), y (scored) } ---
const rows = [], row = (set, week, pos, m, h, y) => rows.push({ set, week, pos, m, n: h.length, own: ownSpread(h, m), y });
const past = (year, w, of) => { const h = [], add = (y, x) => { const v = of(y, x); if (typeof v === 'number') h.push(v); }; for (let x = 1; x < w; x++) add(year, x); if (h.length < 3) for (let x = 1; x <= 18; x++) add(year - 1, x); return h; };
if (mode === 'seasons') {
  for (const year of [2023, 2024, 2025]) for (let w = 2; w <= 17; w++) { const P = J(`p${year}_${w}.json`), S = J(`s${year}_${w}.json`);
    for (const id in P) { const pos = players[id]?.position, m = P[id].pts_ppr; if (!(m >= MIN[pos]) || !(S[id]?.gp > 0)) continue;
      row(year < 2025 ? '2023-24' : '2025', `${year}_${w}`, pos, m, past(year, w, (y, x) => J(`s${y}_${x}.json`)[id]?.pts_ppr), S[id].pts_ppr ?? 0); } }
} else {
  const seen = new Set();
  for (const l of J('leagues.json').filter(l => !l.leagueId.startsWith('manual_') && !/Best Ball/.test(l.formatBadge || ''))) {
    const L = J(`L_${l.leagueId}.json`), score = leagueScorer({ pprVal: L.scoring_settings.rec || 0, scoring: L.scoring_settings });
    for (let w = 2; w <= 16; w++) for (const e of J(`m_${l.leagueId}_${w}.json`)) for (const id of (e.matchup_id && e.starters) || []) {
      const pos = players[id]?.position, k = `${id}|${w}|${score.id}`; if (!LINES[pos] || seen.has(k)) continue; seen.add(k);
      const m = score(J(`p2026_${w}.json`)[id]); if (m > 0) row('leagues 2026', w, pos, m, past(2026, w, (y, x) => score(J(`s${y}_${x}.json`)[id])), e.players_points?.[id] ?? 0);
    }
  }
}

// --- the Simulator's curve (sim/stats.js scoreCDF) with any skew share b ---
const lnPhi = w => { const z = Math.abs(w) / Math.SQRT2, t = 1 / (1 + 0.5 * z), l = Math.log(t) - z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))); return w <= 0 ? Math.log(0.5) + l : Math.log1p(-0.5 * Math.exp(l)); };
const cdf = (m, sd, x, b) => { const a = Math.sqrt(1 - b * b), y = (x - m) / sd + b; return Math.min(1, Math.max(0, Math.exp(lnPhi(y / a)) - Math.exp(-y / b + a * a / (2 * b * b) + lnPhi(y / a - a / b)))); };
// k: how many games his own spread is weighed against; wide: the typical spread, times this; all: his own spread too, times this.
const spread = (r, { k = 6, wide = 1, all = 1 }) => { const t = Math.min(wide * (2.5 + 0.35 * r.m), 2 * r.m), w = r.n / (r.n + k); return all * Math.sqrt(w * r.own ** 2 + (1 - w) * t * t); };
const RULES = { 'the app, n/(n+6)': {}, 'n/(n+12)': { k: 12 }, 'typical x1.2, n/(n+12)': { k: 12, wide: 1.2 }, 'typical x1.3, n/(n+12)': { k: 12, wide: 1.3 }, 'all x1.2, n/(n+12)': { k: 12, all: 1.2 }, 'skew 0.8 alone': { b: 0.8 }, 'skew 0.9 alone': { b: 0.9 }, 'typical x1.3, n/(n+12), skew 0.8': { k: 12, wide: 1.3, b: 0.8 } };
const pct = x => (100 * x).toFixed(1).padStart(4);
for (const pos of ['WR', 'TE', 'RB', 'QB']) for (const set of [...new Set(rows.map(r => r.set))]) {
  const R = rows.filter(r => r.pos === pos && r.set === set), [lo, hi] = LINES[pos]; let app;
  console.log(`\n${pos}, ${set}: ${R.length} weeks, projected ${mean(R.map(r => r.m)).toFixed(1)}, scored ${mean(R.map(r => r.y)).toFixed(1)}, bust happened ${pct(mean(R.map(r => +(r.y <= lo))))}, boom happened ${pct(mean(R.map(r => +(r.y >= hi))))}`);
  const s = [...R].sort((a, b) => a.m - b.m); // thirds, by projection
  for (let j = 0; j < 3; j++) { const t = s.slice(j * s.length / 3 | 0, (j + 1) * s.length / 3 | 0); console.log(`   projected ${t[0].m.toFixed(0)}-${t.at(-1).m.toFixed(0)}: ${mean(t.map(r => r.m)).toFixed(1)}, scored ${mean(t.map(r => r.y)).toFixed(1)}, real miss / the app's spread ${Math.sqrt(mean(t.map(r => (r.y - r.m) ** 2)) / mean(t.map(r => spread(r, {}) ** 2))).toFixed(2)}, bust said ${pct(mean(t.map(r => cdf(r.m, spread(r, {}), lo, 0.7))))} was ${pct(mean(t.map(r => +(r.y <= lo))))}`); }
  for (const [name, c] of Object.entries(RULES)) {
    const q = R.map(r => { const sd = spread(r, c), F = x => cdf(r.m, sd, x, c.b || 0.7); let whole = 0; for (let x = 1; x < 46; x += 2) whole += 2 * (F(x) - (r.y <= x ? 1 : 0)) ** 2; const bust = F(lo), boom = 1 - F(hi); return [whole, (bust - (r.y <= lo ? 1 : 0)) ** 2, (boom - (r.y >= hi ? 1 : 0)) ** 2, bust, boom]; });
    app ??= q;
    const diff = i => { const g = {}; R.forEach((r, j) => (g[r.week] ||= []).push(q[j][i] - app[j][i])); const a = Object.values(g), m = mean(a.flat()); return `${m.toFixed(4)} ± ${Math.sqrt(a.reduce((t, x) => t + x.reduce((u, z) => u + z - m, 0) ** 2, 0) * a.length / (a.length - 1) / R.length ** 2).toFixed(4)}`; };
    console.log(`  ${name.padEnd(34)} bust said ${pct(mean(q.map(x => x[3])))} (${diff(1)})  boom said ${pct(mean(q.map(x => x[4])))} (${diff(2)})  whole score ${diff(0)}`);
  }
}
