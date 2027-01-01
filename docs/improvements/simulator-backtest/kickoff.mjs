import fs from 'node:fs';
import { load, getPlayerVarianceProfile } from './load.mjs';
import { appWorker, simulate, reseed } from './sim.mjs';
const { games } = load(process.argv[2]);
const outDir = process.argv[3];
// --- inputs as the app builds them ---
const appProfile = p => ({ pos: p.pos, team: p.team, opp: p.opp, ...getPlayerVarianceProfile(p.scores, { pos: p.pos, projectedMean: p.proj }) });
const rows = [];
for (const g of games) {
  const [A, B] = g.sides; if (A.points === B.points) continue;
  const t = s => s.players.filter(p => !p.excluded);
  const t1 = t(A).map(appProfile), t2 = t(B).map(appProfile);
  const r = appWorker(t1.map(x => ({ ...x })), t2.map(x => ({ ...x })), 10000);
  const pApp = (r.team1WinProb + (r.ties / r.iterations * 50)) / 100;
  rows.push({ g, A, B, t1, t2, y: A.points > B.points ? 1 : 0, pApp });
}
fs.writeFileSync(`${outDir}/rows.json`, JSON.stringify(rows.map(r => ({ w: r.g.w, league: r.g.league, mine: r.A.isMine || r.B.isMine, y: r.y, pApp: r.pApp }))));
// --- scores ---
const brier = (ps) => ps.reduce((s, [p, y]) => s + (p - y) ** 2, 0) / ps.length;
const logloss = (ps) => -ps.reduce((s, [p, y]) => { const q = Math.min(Math.max(p, 1e-3), 1 - 1e-3); return s + (y ? Math.log(q) : Math.log(1 - q)); }, 0) / ps.length;
const report = (name, ps) => console.log(name.padEnd(46), 'Brier', brier(ps).toFixed(4), 'logloss', logloss(ps).toFixed(4), 'n', ps.length);
report('coin flip', rows.map(r => [0.5, r.y]));
report('APP (real worker.js, 10k runs)', rows.map(r => [r.pApp, r.y]));
// calibration bins by favourite
const bins = [[50,60],[60,70],[70,80],[80,90],[90,101]];
const calib = (name, get) => { const out = bins.map(([lo,hi]) => { const b = rows.map(r => { const p = get(r); const fav = p >= 0.5; return { pf: fav ? p : 1 - p, won: fav ? r.y : 1 - r.y }; }).filter(x => x.pf*100 >= lo && x.pf*100 < hi);
  return { bin: `${lo}-${Math.min(hi,100)}`, n: b.length, said: b.length ? +(100*b.reduce((s,x)=>s+x.pf,0)/b.length).toFixed(1) : null, won: b.length ? +(100*b.reduce((s,x)=>s+x.won,0)/b.length).toFixed(1) : null }; }); console.log(name); console.table(out); return out; };
const calApp = calib('APP calibration (favourite)', r => r.pApp);
fs.writeFileSync(`${outDir}/calib_app.json`, JSON.stringify(calApp));
