// Q4a: S55's week being played. Its old team normal (summed projections, 40% spreads x1.5, lasting miss) against
// each starter drawn as the Simulator draws him, with and without the lasting miss, and the app's cap (3 drawn). node s55-live.mjs <data dir>
import fs from 'node:fs';
const { load, getPlayerVarianceProfile } = await import('./load.mjs');
const S = await import('../../../js/mls/sim/stats.js');
const dir = process.argv[2]; const { games } = load(dir); const Phi = S.standardNormalCDF;
let seed = 7; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return (seed + 0.5) / 4294967296; };
const N = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd());
const sunday = {}; for (let w = 2; w <= 12; w++) { const d = JSON.parse(fs.readFileSync(`${dir}/espn${w}.json`)).events.map(e => e.date.slice(0, 10)); const c = {}; d.forEach(x => c[x] = (c[x] || 0) + 1); sunday[w] = Date.parse(Object.entries(c).sort((a, b) => b[1] - a[1])[0][0] + 'T00:00Z'); }
const sc = ps => { const sure = ps.filter(([p]) => p >= 0.99 || p <= 0.01); const wrong = sure.filter(([p, y]) => (p >= .5) !== (y === 1)).length;
  return `Brier ${(ps.reduce((s, [p, y]) => s + (p - y) ** 2, 0) / ps.length).toFixed(4)} logloss ${(-ps.reduce((s, [p, y]) => { const q = Math.min(Math.max(p, 1e-3), 1 - 1e-3); return s + (y ? Math.log(q) : Math.log(1 - q)); }, 0) / ps.length).toFixed(4)} 99%: ${sure.length} wrong ${wrong}`; };
const G = games.filter(g => g.sides[0].points !== g.sides[1].points);
for (const [label, h] of [['kickoff', null], ['Sun morning', 12], ['Sun eve', 19], ['Monday', 28]]) {
  const res = { 'S55 today': [], 'B: per player + lasting': [], 'B capped (3 drawn, rest normal)': [], 'B without lasting (Simulator)': [] };
  for (const g of G) { const cut = h == null ? -Infinity : sunday[g.w] + h * 3600e3; const y = g.sides[0].points > g.sides[1].points ? 1 : 0;
    const side = s => { let fixed = 0, planned = 0, left = 0; const rest = [], restProj = [];
      for (const p of s.players) { const ko = p.kick != null && p.kick < cut; const proj = p.proj > 0 ? p.proj : null;
        // S55 today
        if (!(!ko && (p.excluded || proj === null))) { planned += proj ?? 0; if (ko) fixed += p.actual; else { left += proj; restProj.push(proj); } }
        // Simulator profiles
        if (!ko && p.excluded) continue;
        const pr = getPlayerVarianceProfile(p.scores, { projectedMean: p.proj, actualScore: ko ? p.actual : null });
        if (pr.stdDev > 0) rest.push({ ...pr, pos: p.pos, team: p.team }); }
      return { fixed, rest, restProj, share: planned > 0 ? left / planned : 0, fixedSim: s.players.filter(p => p.kick != null && p.kick < cut).reduce((a, p) => a + p.actual, 0) }; };
    const [a, b] = g.sides.map(side);
    const T = t => [t.fixed + t.restProj.reduce((x, v) => x + v, 0), 1.5 * Math.sqrt(t.restProj.reduce((x, v) => x + (0.4 * v) ** 2, 0)), 8.6 * t.share];
    const A = T(a), B = T(b); const sd = Math.sqrt(A[1] ** 2 + B[1] ** 2 + A[2] ** 2 + B[2] ** 2);
    res['S55 today'].push([sd > 0 ? Phi((A[0] - B[0]) / sd) : (A[0] > B[0] ? 1 : 0), y]);
    const shapes = t => t.rest.map(p => ({ shape: S.scoreShape(p), stack: p.team && ['QB', 'WR', 'TE'].includes(p.pos) && t.rest.some(q => q !== p && q.team === p.team && (p.pos === 'QB' ? ['WR', 'TE'].includes(q.pos) : q.pos === 'QB')) ? p.team : null }));
    const sa = shapes(a), sb = shapes(b);
    const draw = (t, sh, lasting) => { let s = t.fixedSim; const st = {}; for (const x of sh) { let z; if (x.stack) { st[x.stack] ??= N(); z = Math.sqrt(.35) * st[x.stack] + Math.sqrt(.65) * N(); } else z = N(); s += S.drawScore(x.shape, z, -Math.log(rnd())); } return s + (lasting ? 8.6 * t.share * N() : 0); };
    // The app's cap (playoffs.js LIVE_DRAWN): the 3 widest spreads drawn, the rest one normal (stack links within it kept).
    const cap = (sh) => { const o = [...sh].sort((x, y) => (y.shape.stdDev || 0) - (x.shape.stdDev || 0)); const top = o.slice(0, 3), rest = o.slice(3);
      let m = 0, v = 0; rest.forEach((x, k) => { m += x.shape.mean; v += x.shape.stdDev ** 2; for (let j = k + 1; j < rest.length; j++) if (x.stack && rest[j].stack === x.stack) v += 2 * .35 * x.shape.stdDev * rest[j].shape.stdDev; }); return { top, m, sd: Math.sqrt(v) }; };
    const ca = cap(sa), cb = cap(sb);
    { let w = 0; const it = 3000; for (let i = 0; i < it; i++) if (draw(a, ca.top, true) + ca.m + ca.sd * N() > draw(b, cb.top, true) + cb.m + cb.sd * N()) w++; res['B capped (3 drawn, rest normal)'].push([w / it, y]); }
    for (const [name, lasting] of [['B: per player + lasting', true], ['B without lasting (Simulator)', false]]) { let w = 0; const it = 3000; for (let i = 0; i < it; i++) if (draw(a, sa, lasting) > draw(b, sb, lasting)) w++; res[name].push([w / it, y]); }
  }
  for (const [n, ps] of Object.entries(res)) console.log(label.padEnd(12), n.padEnd(30), sc(ps));
}
