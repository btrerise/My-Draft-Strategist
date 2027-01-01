import fs from 'node:fs';
import { load, getPlayerVarianceProfile } from './load.mjs';
import { appWorker } from './sim.mjs';
const dir = process.argv[2], out = process.argv[3];
const { games } = load(dir);
const G = games.filter(g => g.sides[0].points !== g.sides[1].points);
// Sunday of each week = the most common kickoff date
const sunday = {};
for (let w = 2; w <= 12; w++) { const d = JSON.parse(fs.readFileSync(`${dir}/espn${w}.json`)).events.map(e => e.date.slice(0, 10)); const c = {}; d.forEach(x => c[x] = (c[x] || 0) + 1); sunday[w] = Date.parse(Object.entries(c).sort((a, b) => b[1] - a[1])[0][0] + 'T00:00Z'); }
const checkpoints = { 'Sunday morning (Thursday-Saturday games final)': 12, 'Sunday evening (1 pm ET games final)': 19, 'Monday (only SNF/MNF left)': 24 + 4 };
const bins = [[50,60],[60,70],[70,80],[80,90],[90,101]];
const res = {};
for (const [name, h] of Object.entries(checkpoints)) {
  const ps = [];
  for (const g of G) {
    const cut = sunday[g.w] + h * 3600e3;
    const t = s => s.players.filter(p => !p.excluded || (p.kick != null && p.kick < cut)).map(p => {
      const final = p.kick != null && p.kick < cut;
      return { pos: p.pos, team: p.team, ...getPlayerVarianceProfile(p.scores, { pos: p.pos, projectedMean: p.proj, actualScore: final ? p.actual : null }) };
    });
    const r = appWorker(t(g.sides[0]), t(g.sides[1]), 4000);
    ps.push([(r.team1WinProb + r.ties / r.iterations * 50) / 100, g.sides[0].points > g.sides[1].points ? 1 : 0]);
  }
  const brier = ps.reduce((s, [p, y]) => s + (p - y) ** 2, 0) / ps.length;
  const cal = bins.map(([lo, hi]) => { const b = ps.map(([p, y]) => p >= 0.5 ? [p, y] : [1 - p, 1 - y]).filter(([p]) => p * 100 >= lo && p * 100 < hi); return { bin: `${lo}-${Math.min(hi, 100)}`, n: b.length, said: +(100 * b.reduce((s, x) => s + x[0], 0) / (b.length || 1)).toFixed(1), won: +(100 * b.reduce((s, x) => s + x[1], 0) / (b.length || 1)).toFixed(1) }; });
  const sure = ps.filter(([p]) => p >= 0.99 || p <= 0.01); const sureWrong = sure.filter(([p, y]) => (p >= 0.5) !== (y === 1)).length;
  console.log(name, 'Brier', brier.toFixed(4), '| said 99%+:', sure.length, 'wrong', sureWrong); console.table(cal);
  res[name] = { brier, cal, sure: sure.length, sureWrong };
}
fs.writeFileSync(`${out}/live.json`, JSON.stringify(res));
