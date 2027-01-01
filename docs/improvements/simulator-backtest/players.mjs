import fs from 'node:fs';
import { load, getPlayerVarianceProfile } from './load.mjs';
import { simulate, reseed } from './sim.mjs';
const { games } = load(process.argv[2]);
const G = games.filter(g => g.sides[0].points !== g.sides[1].points);
const y = g => g.sides[0].points > g.sides[1].points ? 1 : 0;
// ---------- player-level diagnostics ----------
const seen = new Set(); const byPos = {};
for (const g of G) for (const s of g.sides) for (const p of s.players) {
  if (p.excluded || p.noProj) continue; const k = `${p.id}|${g.w}|${g.key}`; if (seen.has(k)) continue; seen.add(k);
  const prof = getPlayerVarianceProfile(p.scores, { pos: p.pos, projectedMean: p.proj });
  (byPos[p.pos] ||= []).push({ proj: p.proj, act: p.actualKey, sd: prof.stdDev, played: p.played, n: p.scores.length });
}
const sd = a => { const m = a.reduce((s, x) => s + x, 0) / a.length; return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)); };
const mean = a => a.reduce((s, x) => s + x, 0) / a.length;
console.log('pos  n  meanProj  meanActual  residSD  appSD(rms)  residSD/proj  z-SD(resid/appSD)  didntPlay%');
const cvFit = {};
for (const [pos, a] of Object.entries(byPos)) {
  const r = a.map(x => x.act - x.proj); const z = a.filter(x => x.sd > 0).map(x => (x.act - x.proj) / x.sd);
  const rms = Math.sqrt(mean(a.map(x => x.sd ** 2)));
  cvFit[pos] = sd(r) / mean(a.map(x => x.proj));
  console.log(pos.padEnd(4), String(a.length).padEnd(5), mean(a.map(x=>x.proj)).toFixed(1).padEnd(9), mean(a.map(x=>x.act)).toFixed(1).padEnd(11), sd(r).toFixed(2).padEnd(8), rms.toFixed(2).padEnd(11), cvFit[pos].toFixed(2).padEnd(13), sd(z).toFixed(2).padEnd(10), (100*a.filter(x=>!x.played).length/a.length).toFixed(1));
}
// residual SD by projection band (does spread grow with the projection?)
const all = Object.values(byPos).flat().filter(x => x.played);
for (const [lo, hi] of [[0,5],[5,10],[10,15],[15,20],[20,40]]) { const b = all.filter(x => x.proj >= lo && x.proj < hi); console.log(`proj ${lo}-${hi}: n ${b.length} residSD ${sd(b.map(x=>x.act-x.proj)).toFixed(2)} appSD(rms) ${Math.sqrt(mean(b.map(x=>x.sd**2))).toFixed(2)}`); }
// ---------- team-level ----------
const teamRes = [], teamZ = [];
for (const g of G) for (const s of g.sides) { const ps = s.players.filter(p => !p.excluded); const proj = ps.reduce((t, p) => t + (p.proj ?? mean(p.scores)), 0); teamRes.push(s.points - proj); }
console.log('team: mean(actual - projected, league scoring vs preset projections)', mean(teamRes).toFixed(2), 'SD', sd(teamRes).toFixed(2));
fs.writeFileSync(process.argv[3] + '/cvfit.json', JSON.stringify(cvFit));
