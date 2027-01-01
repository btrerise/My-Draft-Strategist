// Q4a: the shape of one player's score. Normal, lognormal and ex-Gaussian (argv[3]: skew shares, default 0.5-0.8) on
// each player's own score (tails, log score, Boom/Bust lines, same-position "A beats B") and on matchups at kickoff,
// Sunday morning/evening and Monday. node shapes.mjs <data dir> [0.7] (~1 min a shape)
import fs from 'node:fs';
const { load, getPlayerVarianceProfile } = await import('./load.mjs');
const S = await import('../../../js/mls/sim/stats.js');
const dir = process.argv[2]; const { games } = load(dir); const Phi = S.standardNormalCDF;
let seed = 5; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return (seed + 0.5) / 4294967296; };
const N = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd());
// ex-Gaussian, standardized: X = a Z + b (E - 1), a^2 + b^2 = 1; CDF of Y = aZ + bE at y: Phi(y/a) - exp(-y/b + a^2/(2 b^2)) Phi(y/a - a/b)
const exg = b => { const a = Math.sqrt(1 - b * b);
  const cdfStd = q => { const y = q + b; const t = -y / b + a * a / (2 * b * b); return Phi(y / a) - (t > 700 ? 0 : Math.exp(t) * Phi(y / a - a / b)); };
  return { draw: (p, z) => Math.max(p.floorAt ?? 0, p.mean + p.stdDev * (a * z + b * (-Math.log(rnd()) - 1))), cdf: (p, x) => x < 0 ? 0 : cdfStd((x - p.mean) / p.stdDev) }; };
const models = { normal: { draw: (p, z) => Math.max(p.floorAt ?? 0, p.mean + p.stdDev * z), cdf: (p, x) => x < 0 ? 0 : Phi((x - p.mean) / p.stdDev) },
  lognormal: { draw: (p, z) => S.drawScore(S.scoreShape(p), z), cdf: (p, x) => S.scoreCDF(S.scoreShape(p), x) } };
for (const b of (process.argv[3] || '0.5,0.6,0.7,0.8').split(',').map(Number)) models['exG' + b] = exg(b);
const seen = new Set(), rows = [];
for (const g of games) for (const s of g.sides) { s.L = []; for (const p of s.players) { if (p.excluded || p.noProj) continue; const pr = getPlayerVarianceProfile(p.scores, { pos: p.pos, projectedMean: p.proj }); if (!(pr.stdDev > 0) || !(pr.mean > 0)) continue;
  const r = { pos: p.pos, pr, y: p.actualKey }; s.L.push(r); const k = p.id + '|' + g.w + '|' + g.key; if (!seen.has(k)) { seen.add(k); rows.push(r); } } }
const BB = { QB: [24, 12], RB: [20, 7], WR: [20, 7.5], TE: [15, 5.5] };
const pairs = []; for (const g of games) for (const s of g.sides) for (let i = 0; i < s.L.length; i++) for (let j = i + 1; j < s.L.length; j++) if (s.L[i].pos === s.L[j].pos && s.L[i].y !== s.L[j].y) pairs.push([s.L[i], s.L[j]]);
const beats = (cdf, a, b) => { let p = 0; const hi = Math.max(a.pr.mean, b.pr.mean) + 10 * Math.max(a.pr.stdDev, b.pr.stdDev); const n = 500; let prev = cdf(a.pr, 0); p += prev * cdf(b.pr, 0) * 0.5;
  for (let i = 1; i <= n; i++) { const x = hi * i / n; const c = cdf(a.pr, x); p += (c - prev) * cdf(b.pr, x - hi / n / 2); prev = c; } return p; };
const sc = ps => { const sure = ps.filter(([p]) => p >= 0.99 || p <= 0.01); const wrong = sure.filter(([p, y]) => (p >= .5) !== (y === 1)).length;
  return `Brier ${(ps.reduce((s, [p, y]) => s + (p - y) ** 2, 0) / ps.length).toFixed(4)} logloss ${(-ps.reduce((s, [p, y]) => { const q = Math.min(Math.max(p, 1e-3), 1 - 1e-3); return s + (y ? Math.log(q) : Math.log(1 - q)); }, 0) / ps.length).toFixed(4)} 99%: ${sure.length} wrong ${wrong}`; };
const f = (b, fn) => (100 * b.reduce((a, r) => a + fn(r), 0) / b.length).toFixed(2);
console.log('observed: <25% of mean', f(rows, r => r.y < .25 * r.pr.mean), '>mean+2sd', f(rows, r => r.y > r.pr.mean + 2 * r.pr.stdDev), '>mean+3sd', f(rows, r => r.y > r.pr.mean + 3 * r.pr.stdDev));
const sunday = {}; for (let w = 2; w <= 12; w++) { const d = JSON.parse(fs.readFileSync(`${dir}/espn${w}.json`)).events.map(e => e.date.slice(0, 10)); const c = {}; d.forEach(x => c[x] = (c[x] || 0) + 1); sunday[w] = Date.parse(Object.entries(c).sort((a, b) => b[1] - a[1])[0][0] + 'T00:00Z'); }
function sim(t1, t2, draw, it = 3000) { let win = 0; const tot = side => { let s = 0; const st = {}; for (const p of side) { if (p.stdDev === 0) { s += p.mean; continue; }
    const stack = p.team && ['QB', 'WR', 'TE'].includes(p.pos) && side.some(q => q !== p && q.team === p.team && q.stdDev > 0 && (p.pos === 'QB' ? ['WR', 'TE'].includes(q.pos) : q.pos === 'QB'));
    let z; if (stack) { st[p.team] ??= N(); z = Math.sqrt(.35) * st[p.team] + Math.sqrt(.65) * N(); } else z = N(); s += draw(p, z); } return s; };
  for (let i = 0; i < it; i++) { const a = tot(t1), b = tot(t2); if (a > b) win++; else if (a === b) win += .5; } return win / it; }
const G = games.filter(g => g.sides[0].points !== g.sides[1].points);
for (const [name, m] of Object.entries(models)) {
  const ll = (-rows.reduce((a, r) => a + Math.log(Math.max(1e-6, m.cdf(r.pr, r.y + 0.5) - m.cdf(r.pr, r.y - 0.5))), 0) / rows.length).toFixed(3);
  const bb = ['QB', 'RB', 'WR', 'TE'].reduce((acc, pos) => { const b = rows.filter(r => r.pos === pos); const [boom, bust] = BB[pos]; return acc + b.reduce((a, r) => a + (m.cdf(r.pr, bust) - (r.y <= bust)) ** 2 + (1 - m.cdf(r.pr, boom) - (r.y >= boom)) ** 2, 0) / b.length; }, 0);
  const pp = sc(pairs.map(([a, b]) => [beats(m.cdf, a, b), a.y > b.y ? 1 : 0])).replace(/ 99%.*/, '');
  console.log(`\n${name}: <25%: ${f(rows, r => m.cdf(r.pr, .25 * r.pr.mean))} >2sd: ${f(rows, r => 1 - m.cdf(r.pr, r.pr.mean + 2 * r.pr.stdDev))} >3sd: ${f(rows, r => 1 - m.cdf(r.pr, r.pr.mean + 3 * r.pr.stdDev))} | player log score ${ll} | Boom+Bust Brier (sum of 8) ${bb.toFixed(4)} | pairs ${pp}`);
  const out = []; for (const [label, h] of [['kickoff', null], ['Sun eve', 19], ['Monday', 28]]) { seed = 9; const ps = [];
    for (const g of G) { const cut = h == null ? -Infinity : sunday[g.w] + h * 3600e3;
      const t = s => s.players.filter(p => !p.excluded || (p.kick != null && p.kick < cut)).map(p => ({ pos: p.pos, team: p.team, ...getPlayerVarianceProfile(p.scores, { pos: p.pos, projectedMean: p.proj, actualScore: (p.kick != null && p.kick < cut) ? p.actual : null }) }));
      ps.push([sim(t(g.sides[0]), t(g.sides[1]), m.draw), g.sides[0].points > g.sides[1].points ? 1 : 0]); }
    out.push(`${label}: ${sc(ps)}`); }
  console.log('   ' + out.join(' || '));
}
