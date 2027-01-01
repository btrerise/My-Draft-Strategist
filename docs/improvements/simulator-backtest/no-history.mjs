import { load, getPlayerVarianceProfile } from './load.mjs';
import { appWorker } from './sim.mjs';
const { games } = load(process.argv[2]);
let rows = [];
for (const g of games) { if (g.sides[0].points === g.sides[1].points) continue; if (!g.sides.some(s => s.players.some(p => p.excluded === 'nohist'))) continue;
  const y = g.sides[0].points > g.sides[1].points ? 1 : 0;
  const run = inc => { const t = s => s.players.filter(p => !p.excluded || (inc && p.excluded === 'nohist')).map(p => ({ pos: p.pos, team: p.team, ...getPlayerVarianceProfile(p.scores, { pos: p.pos, projectedMean: p.proj }) })); const r = appWorker(t(g.sides[0]), t(g.sides[1]), 10000); return r.team1WinProb / 100; };
  rows.push({ y, app: run(false), fix: run(true), pts: g.sides.flatMap(s => s.players.filter(p => p.excluded === 'nohist').map(p => `${p.pos} proj ${p.proj} scored ${p.actual}`)) });
}
const b = k => rows.reduce((s, r) => s + (r[k] - r.y) ** 2, 0) / rows.length;
console.log('games with a no-history starter', rows.length, 'Brier app', b('app').toFixed(4), 'with them at projection', b('fix').toFixed(4));
rows.forEach(r => console.log(r.y, r.app.toFixed(2), r.fix.toFixed(2), r.pts.join('; ')));
