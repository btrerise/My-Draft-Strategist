// Q4e: how strongly two players in one game move together: scored minus projected (PPR) for each NFL team's top QB,
// 2 RBs, 3 WRs, TE, K and DEF by projection, over several seasons (correlations.mjs is Q4's own table, 2026 weeks 2-12).
// "own" pairs share an NFL team, "opp" pairs face each other. The WR and TE figures are the app's QB_LINK (js/mls/sim/stats.js).
// node links.mjs <folder for its files> [last finished week of 2026]   # ~100 files the first time, about 30 s
import fs from 'node:fs';
const dir = process.argv[2], LAST = Number(process.argv[3]) || 16;
const SETS = { 2026: [2, LAST], 2025: [1, 17], 2024: [1, 17] }; // season: first and last week
const O = ['QB', 'RB', 'WR', 'TE', 'K', 'DEF'], TOP = { QB: 1, RB: 2, WR: 3, TE: 1, K: 1, DEF: 1 };
const url = (kind, y, w) => `https://api.sleeper.com/${kind}/nfl/${y}/${w}?season_type=regular&${O.map(p => `position[]=${p}`).join('&')}`;
const file = (kind, y, w) => `${dir}/${kind}_${y}_${w}.json`;
const jobs = Object.entries(SETS).flatMap(([y, [a, b]]) => Array.from({ length: b - a + 1 }, (_, i) => ['stats', 'projections'].map(k => [k, y, a + i])).flat());
const queue = jobs.filter(j => !fs.existsSync(file(...j)));
await Promise.all([1, 2, 3, 4].map(async () => {
  for (let j; (j = queue.pop());) {
    const r = await fetch(url(...j)); if (!r.ok) throw new Error(`${r.status} ${j}`);
    fs.writeFileSync(file(...j), JSON.stringify((await r.json()).map(e => [e.player_id, e.player?.position, e.team, e.opponent, e.stats?.pts_ppr ?? null, e.stats?.gp ?? 0])));
  }
}));
const J = f => JSON.parse(fs.readFileSync(f));
const corr = a => { const n = a.length, mx = a.reduce((s, x) => s + x[0], 0) / n, my = a.reduce((s, x) => s + x[1], 0) / n; let c = 0, sx = 0, sy = 0; for (const [x, y] of a) { c += (x - mx) * (y - my); sx += (x - mx) ** 2; sy += (y - my) ** 2; } return c / Math.sqrt(sx * sy); };
const table = {};
for (const [label, years] of [['2026', [2026]], ['2024-25', [2024, 2025]], ['all', [2024, 2025, 2026]]]) {
  const pairs = {};
  const add = (side, a, b) => { const [p, q] = O.indexOf(a.pos) <= O.indexOf(b.pos) ? [a, b] : [b, a]; (pairs[`${side} ${p.pos}-${q.pos}`] ||= []).push([p.r, q.r]); };
  for (const y of years) for (let w = SETS[y][0]; w <= SETS[y][1]; w++) {
    const proj = Object.fromEntries(J(file('projections', y, w)).map(e => [e[0], e[4]])), T = {};
    for (const [id, pos, team, opp, pts, gp] of J(file('stats', y, w))) if (proj[id] >= 4 && gp > 0 && team && opp) (T[team] ||= []).push({ pos, team, opp, r: (pts ?? 0) - proj[id], proj: proj[id] });
    for (const t in T) { const c = {}; T[t] = T[t].sort((a, b) => b.proj - a.proj).filter(r => (c[r.pos] = (c[r.pos] || 0) + 1) <= TOP[r.pos]); }
    for (const t in T) {
      const a = T[t], opp = a[0]?.opp;
      a.forEach((x, i) => a.slice(i + 1).forEach(z => add('own', x, z)));
      if (t < opp) for (const x of a) for (const z of T[opp] || []) add('opp', x, z);
    }
  }
  for (const k in pairs) { const r = corr(pairs[k]), n = pairs[k].length; (table[k] ||= {})[label] = `${r.toFixed(2)} ± ${(1.96 * (1 - r * r) / Math.sqrt(n - 1)).toFixed(2)} (${n})`; }
}
console.table(Object.fromEntries(Object.entries(table).sort()));
