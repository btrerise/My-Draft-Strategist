// S40: do tough or easy matchups throw Sleeper's projections off, and would a matchup adjustment help?
//   node opponent.mjs <data dir from fetch.mjs, fetched to week 15> <data dir for 2023-2026 player files>
// Opponent strength is what was known before each week: points allowed to the position so far that season, adjusted
// for the offenses faced, as spreads from the average defense (+1 = one spread easier). Projections are Sleeper's.
import fs from 'node:fs';
import { load, getPlayerVarianceProfile } from './load.mjs';
import { simulate, reseed } from './sim.mjs';
const [, , gameDir, dir] = process.argv;
const POS = ['QB', 'RB', 'WR', 'TE', 'K', 'DEF'], SEASONS = [2023, 2024, 2025, 2026], lastOf = y => (y === 2026 ? 15 : 17);
const MIN = { QB: 10, RB: 6, WR: 6, TE: 5, K: 4, DEF: 3 }; // projections worth starting
const fix = t => ({ JAC: 'JAX', WSH: 'WAS', LA: 'LAR', OAK: 'LV' }[t] || t);
const q = POS.map(p => `position[]=${p}`).join('&');
const get = async (kind, f, y, w) => {
  const p = `${dir}/${f}${y}_${w}.json`;
  if (!fs.existsSync(p)) { const r = await fetch(`https://api.sleeper.com/${kind}/nfl/${y}/${w}?season_type=regular&${q}`); if (!r.ok) throw new Error(`${kind} ${y} ${w}: ${r.status}`); fs.writeFileSync(p, await r.text()); }
  return JSON.parse(fs.readFileSync(p));
};
const mean = a => a.reduce((s, x) => s + x, 0) / a.length;
const posOf = e => { const p = e.player || {}; return POS.includes(p.position) ? p.position : (p.fantasy_positions || []).find(x => POS.includes(x)); };

// --- player-weeks and each defense's strength before the week ---
const rows = [], Z = {}; // Z[y][w][pos][defense]
for (const y of SEASONS) {
  const allowed = {}; // pos -> [{ w, team, opp, pts }]
  for (let w = 1; w <= lastOf(y); w++) {
    const [stats, projs] = await Promise.all([get('stats', 't', y, w), get('projections', 'tp', y, w)]);
    const P = new Map(projs.map(e => [e.player_id, e.stats?.pts_ppr])), sum = {};
    for (const e of stats) {
      const pos = posOf(e); if (!pos || !e.opponent || !(e.stats?.gp > 0)) continue;
      const act = e.stats.pts_ppr ?? 0, team = fix(e.team), opp = fix(e.opponent), k = `${pos}|${team}|${opp}`;
      sum[k] = (sum[k] || 0) + act;
      const proj = P.get(e.player_id); if (typeof proj === 'number') rows.push({ y, w, id: e.player_id, pos, team, opp, proj, act });
    }
    for (const k in sum) { const [pos, team, opp] = k.split('|'); (allowed[pos] ||= []).push({ w, team, opp, pts: sum[k] }); }
  }
  Z[y] = {};
  for (let w = 5; w <= lastOf(y); w++) { Z[y][w] = {}; for (const pos of POS) {
    const h = allowed[pos].filter(g => g.w < w), lg = mean(h.map(g => g.pts)), off = {}, def = {};
    for (const g of h) (off[g.team] ||= []).push(g.pts);
    for (const g of h) { const o = off[g.team], own = o.length > 1 ? (o.reduce((s, x) => s + x, 0) - g.pts) / (o.length - 1) : lg; (def[g.opp] ||= []).push(g.pts - (0.6 * own + 0.4 * lg)); }
    const v = Object.entries(def).map(([t, a]) => [t, mean(a)]), m = mean(v.map(x => x[1])), sd = Math.sqrt(v.reduce((s, x) => s + (x[1] - m) ** 2, 0) / (v.length - 1));
    const order = [...v].sort((a, b) => b[1] - a[1]).map(x => x[0]);
    Z[y][w][pos] = Object.fromEntries(v.map(([t, x]) => [t, { z: (x - m) / sd, rank: order.indexOf(t) + 1 }]));
  } }
}
const S = rows.filter(r => r.w >= 5 && r.proj >= MIN[r.pos] && Z[r.y][r.w][r.pos][r.opp]).map(r => ({ ...r, ...Z[r.y][r.w][r.pos][r.opp], res: r.act - r.proj }));

// slope of y on z with a 95% range, one cluster per defense and week
const slope = (g, val) => {
  const mz = mean(g.map(r => r.z)), my = mean(g.map(val)), sxx = g.reduce((s, r) => s + (r.z - mz) ** 2, 0);
  const b = g.reduce((s, r) => s + (r.z - mz) * (val(r) - my), 0) / sxx, c = {};
  for (const r of g) { const k = `${r.y}|${r.w}|${r.opp}`; c[k] = (c[k] || 0) + (r.z - mz) * (val(r) - my - b * (r.z - mz)); }
  return { b, ci: 1.96 * Math.sqrt(Object.values(c).reduce((s, x) => s + x * x, 0)) / sxx };
};
const f = s => `${s.b >= 0 ? '+' : ''}${s.b.toFixed(2)} ± ${s.ci.toFixed(2)}`;
const now = S.filter(r => r.y === 2026), past = S.filter(r => r.y < 2026);
console.log('Scored minus projected (PPR), per one spread easier opponent');
console.table(POS.map(pos => ({ pos, n2026: now.filter(r => r.pos === pos).length, '2026': f(slope(now.filter(r => r.pos === pos), r => r.res)), n2325: past.filter(r => r.pos === pos).length, '2023-25': f(slope(past.filter(r => r.pos === pos), r => r.res)) })));
console.log('By matchup rank (1 = easiest): average projected, scored; size of the miss against 2.5 + 0.35 x projection');
for (const [name, g] of [['2026', now], ['2023-26', S]]) console.table([[1, 8], [9, 24], [25, 32]].flatMap(([lo, hi]) => [['QB/RB/WR/TE', r => r.pos !== 'K' && r.pos !== 'DEF'], ['DEF', r => r.pos === 'DEF']].map(([p, t]) => {
  const x = g.filter(r => t(r) && r.rank >= lo && r.rank <= hi); return { set: name, pos: p, ranks: `${lo}-${hi}`, n: x.length, projected: +mean(x.map(r => r.proj)).toFixed(2), scored: +mean(x.map(r => r.act)).toFixed(2), miss: +mean(x.map(r => Math.abs(r.res) / (2.5 + 0.35 * r.proj))).toFixed(3) }; })));

// --- the adjustment, learned on 2023-25 and tried on 2026 ---
const learned = Object.fromEntries(POS.map(p => [p, slope(past.filter(r => r.pos === p), r => r.res).b]));
const spreadLearned = Object.fromEntries(POS.map(p => { const g = past.filter(r => r.pos === p), size = r => Math.abs(r.res) / (2.5 + 0.35 * r.proj); return [p, slope(g, size).b / mean(g.map(size))]; }));
console.log('learned on 2023-25: points per spread', learned, 'relative spread', spreadLearned);
const mse = (g, adj) => mean(g.map(r => (r.act - r.proj - adj(r)) ** 2));
console.log('2026 players, average squared miss: as is', mse(now, () => 0).toFixed(3), 'shifted', mse(now, r => learned[r.pos] * r.z).toFixed(3));

const G = load(gameDir, 15).games.filter(g => g.w >= 5 && g.sides[0].points !== g.sides[1].points);
const Y = G.map(g => (g.sides[0].points > g.sides[1].points ? 1 : 0));
const zOf = (p, w) => Z[2026][w][p.pos]?.[fix(p.opp)]?.z ?? 0;
const base = p => getPlayerVarianceProfile(p.scoresLeague, { pos: p.pos, projectedMean: p.projLeague });
const bump = (m, s) => (p, w) => { const b = base(p), z = zOf(p, w); return { ...b, mean: Math.max(b.mean + m(p) * z, 0), stdDev: b.stdDev * Math.max(1 + s(p) * z, 0.3) }; };
const no = () => 0;
const variants = {
  'the app': bump(no, no),
  'mean moved by what 2023-25 showed': bump(p => learned[p.pos] ?? 0, no),
  'same, defenses (DEF) only': bump(p => (p.pos === 'DEF' ? learned.DEF : 0), no),
  'mean moved 5% of the projection per spread': (p, w) => { const b = base(p); return { ...b, mean: b.mean * Math.max(1 + 0.05 * zOf(p, w), 0) }; },
  'mean moved 10% per spread': (p, w) => { const b = base(p); return { ...b, mean: b.mean * Math.max(1 + 0.1 * zOf(p, w), 0) }; },
  'spread moved by what 2023-25 showed': bump(no, p => spreadLearned[p.pos] ?? 0),
  'tough matchups 10% wider per spread': bump(no, () => -0.1),
  'tough matchups 10% narrower per spread': bump(no, () => 0.1),
};
const res = {};
for (const [name, prof] of Object.entries(variants)) {
  reseed(7);
  res[name] = G.map(g => { const side = s => s.players.filter(p => p.excluded !== 'out' && (p.scoresLeague.length || p.projLeague !== null)).map(p => { const b = prof(p, g.w); return { pos: p.pos, team: p.team, opp: p.opp, ...b, sd: b.stdDev }; }); return simulate(side(g.sides[0]), side(g.sides[1]), { exgauss: true }, 3000); });
}
const A = res['the app'];
console.log(`${G.length} games, weeks 5-15`);
console.table(Object.entries(res).map(([name, ps]) => {
  const d = ps.map((p, i) => (p - Y[i]) ** 2 - (A[i] - Y[i]) ** 2), md = mean(d), se = Math.sqrt(mean(d.map(x => (x - md) ** 2)) / d.length);
  return { model: name, Brier: +mean(ps.map((p, i) => (p - Y[i]) ** 2)).toFixed(4), 'vs app': `${md >= 0 ? '+' : ''}${md.toFixed(4)} ± ${se.toFixed(4)}`, 'average change in chance': `${(100 * mean(ps.map((p, i) => Math.abs(p - A[i])))).toFixed(1)} pts`, 'biggest': `${(100 * Math.max(...ps.map((p, i) => Math.abs(p - A[i])))).toFixed(0)} pts` };
}));
// Calibration by how one-sided the two lineups' matchups are
const edge = G.map(g => { const s = x => x.players.filter(p => !p.excluded).reduce((t, p) => t + zOf(p, g.w), 0); return s(g.sides[0]) - s(g.sides[1]); });
const k = G.map((_, i) => ({ p: edge[i] >= 0 ? A[i] : 1 - A[i], y: edge[i] >= 0 ? Y[i] : 1 - Y[i], e: Math.abs(edge[i]) })).sort((a, b) => b.e - a.e);
for (const [n, g] of [['the most lopsided third of matchups', k.slice(0, Math.round(k.length / 3))], ['all', k]]) console.log(`side with the easier matchups, ${n}: said ${(100 * mean(g.map(x => x.p))).toFixed(1)}%, won ${(100 * mean(g.map(x => x.y))).toFixed(1)}%, n ${g.length}`);
