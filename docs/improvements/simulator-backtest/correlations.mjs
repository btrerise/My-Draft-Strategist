import fs from 'node:fs';
import { load } from './load.mjs';
const dir = process.argv[2];
const { games } = load(dir);
const J = f => JSON.parse(fs.readFileSync(`${dir}/${f}`));
// 1) league scoring check: sum(stats x scoring) vs Sleeper's players_points
let n = 0, off = 0, sumAbs = 0; const ex = [];
const S = {}; for (let w = 2; w <= 12; w++) S[w] = J(`s2026_${w}.json`);
for (const g of games.slice(0, 400)) for (const s of g.sides) for (const p of s.players) {
  const st = S[g.w][p.id]; if (!st || !p.played) continue; let t = 0; for (const k in g.sc) if (typeof st[k] === 'number') t += st[k] * g.sc[k];
  n++; const d = Math.abs(t - p.actual); sumAbs += d; if (d > 0.5) { off++; if (ex.length < 5) ex.push([p.pos, p.actual, +t.toFixed(2)]); }
}
console.log('league scoring check', { n, off, meanAbs: (sumAbs / n).toFixed(3), ex });
// 2) residual correlations from all players with week-accurate team/opponent (Sleeper projections, PPR)
const P = {}; for (let w = 2; w <= 12; w++) P[w] = J(`p2026_${w}.json`);
const T = {}; for (let w = 2; w <= 12; w++) T[w] = J(`t${w}.json`);
const pairs = {}; const add = (k, a, b) => (pairs[k] ||= []).push([a, b]);
for (let w = 2; w <= 12; w++) {
  const rows = []; for (const e of T[w]) { const pr = P[w][e.player_id]; const st = e.stats || {}; if (!pr || !(pr.pts_ppr >= 4) || !(st.gp > 0)) continue; const pos = e.player?.position; if (!['QB','RB','WR','TE','K','DEF'].includes(pos)) continue; rows.push({ pos, team: e.team, opp: e.opponent, r: (st.pts_ppr ?? 0) - pr.pts_ppr, proj: pr.pts_ppr }); }
  // top players only: QB1, RB1-2, WR1-3, TE1, K, DEF per team by projection
  const byTeam = {}; for (const r of rows) (byTeam[r.team] ||= []).push(r);
  const top = {}; for (const [t, a] of Object.entries(byTeam)) { a.sort((x, y) => y.proj - x.proj); const lim = { QB: 1, RB: 2, WR: 3, TE: 1, K: 1, DEF: 1 }; const c = {}; top[t] = a.filter(r => (c[r.pos] = (c[r.pos] || 0) + 1) <= lim[r.pos]); }
  for (const [t, a] of Object.entries(top)) {
    const qb = a.find(r => r.pos === 'QB'); const opp = top[a[0].opp] || [];
    const oqb = opp.find(r => r.pos === 'QB'); const odef = opp.find(r => r.pos === 'DEF');
    for (const r of a) {
      if (qb && r !== qb) add(`QB - own ${r.pos}`, qb.r, r.r);
      if (oqb && r.pos !== 'DEF' && r.pos !== 'K' && t < a[0].opp) add(`${r.pos} - opposing QB`, r.r, oqb.r);
      if (odef && r.pos === 'QB') add('QB - opposing DEF', r.r, odef.r);
    }
    const wrs = a.filter(r => r.pos === 'WR'); for (let i = 0; i < wrs.length; i++) for (let j = i + 1; j < wrs.length; j++) add('WR - own WR', wrs[i].r, wrs[j].r);
    const rbs = a.filter(r => r.pos === 'RB'); if (rbs.length > 1) add('RB - own RB', rbs[0].r, rbs[1].r);
  }
}
const corr = a => { const n = a.length, mx = a.reduce((s, x) => s + x[0], 0) / n, my = a.reduce((s, x) => s + x[1], 0) / n; let sxy = 0, sx = 0, sy = 0; for (const [x, y] of a) { sxy += (x - mx) * (y - my); sx += (x - mx) ** 2; sy += (y - my) ** 2; } return sxy / Math.sqrt(sx * sy); };
for (const [k, a] of Object.entries(pairs).sort()) { const r = corr(a); console.log(k.padEnd(22), 'n', String(a.length).padEnd(5), 'r', r.toFixed(2), '±', (1.96 * (1 - r * r) / Math.sqrt(a.length - 1)).toFixed(2)); }
