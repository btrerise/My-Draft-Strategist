import fs from 'node:fs';
import { load, getPlayerVarianceProfile } from './load.mjs';
import { simulate, reseed } from './sim.mjs';
const dir = process.argv[2]; const { games } = load(dir);
// tail frequency per player-week (unique)
const seen = new Set(); let n = 0; const c = { up2: 0, up3: 0, dn2: 0 };
for (const g of games) for (const s of g.sides) for (const p of s.players) { if (p.excluded || p.noProj) continue; const k = p.id + '|' + g.w + '|' + g.key; if (seen.has(k)) continue; seen.add(k);
  const pr = getPlayerVarianceProfile(p.scores, { pos: p.pos, projectedMean: p.proj }); if (!(pr.stdDev > 0)) continue; n++; const z = (p.actualKey - pr.mean) / pr.stdDev; if (z > 2) c.up2++; if (z > 3) c.up3++; if (z < -2) c.dn2++; }
console.log('player-weeks', n, 'z>2', (100 * c.up2 / n).toFixed(2) + '% (normal 2.28%)', 'z>3', (100 * c.up3 / n).toFixed(2) + '% (normal 0.13%)', 'z<-2', (100 * c.dn2 / n).toFixed(2) + '%');
// Sunday evening and Monday checkpoints: normal, lognormal and the app's ex-Gaussian draws
const sunday = {};
for (let w = 2; w <= 12; w++) { const d = JSON.parse(fs.readFileSync(`${dir}/espn${w}.json`)).events.map(e => e.date.slice(0, 10)); const cc = {}; d.forEach(x => cc[x] = (cc[x] || 0) + 1); sunday[w] = Date.parse(Object.entries(cc).sort((a, b) => b[1] - a[1])[0][0] + 'T00:00Z'); }
for (const [name, o] of [['normal', {}], ['lognormal', { lognormal: true }], ['ex-Gaussian (Q4a)', { exgauss: true }]]) for (const h of [19, 28]) {
  reseed(3); const ps = [];
  for (const g of games) { if (g.sides[0].points === g.sides[1].points) continue; const cut = sunday[g.w] + h * 3600e3;
    const t = s => s.players.filter(p => !p.excluded || (p.kick != null && p.kick < cut)).map(p => { const pr = getPlayerVarianceProfile(p.scores, { pos: p.pos, projectedMean: p.proj, actualScore: (p.kick != null && p.kick < cut) ? p.actual : null }); return { pos: p.pos, team: p.team, ...pr, sd: pr.stdDev }; });
    ps.push([simulate(t(g.sides[0]), t(g.sides[1]), o, 4000), g.sides[0].points > g.sides[1].points ? 1 : 0]); }
  const sure = ps.filter(([p]) => p >= 0.99 || p <= 0.01); const wrong = sure.filter(([p, y]) => (p >= .5) !== (y === 1)).length;
  const ll = -ps.reduce((s, [p, y]) => { const q = Math.min(Math.max(p, 1e-3), 1 - 1e-3); return s + (y ? Math.log(q) : Math.log(1 - q)); }, 0) / ps.length;
  console.log(name, h === 19 ? 'Sun evening' : 'Monday', 'Brier', (ps.reduce((s, [p, y]) => s + (p - y) ** 2, 0) / ps.length).toFixed(4), 'logloss', ll.toFixed(4), '99%+ calls', sure.length, 'wrong', wrong);
}
