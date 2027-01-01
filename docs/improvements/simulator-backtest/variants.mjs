import fs from 'node:fs';
import { load, getPlayerVarianceProfile } from './load.mjs';
import { simulate, reseed } from './sim.mjs';
const { games } = load(process.argv[2]);
const G = games.filter(g => g.sides[0].points !== g.sides[1].points);
const Y = G.map(g => g.sides[0].points > g.sides[1].points ? 1 : 0);
const cvFit = JSON.parse(fs.readFileSync(process.argv[3] + '/cvfit.json'));
const base = p => getPlayerVarianceProfile(p.scores, { pos: p.pos, projectedMean: p.proj });
const prof = {
  app: p => base(p),
  'sd x0.9': p => { const b = base(p); return { ...b, stdDev: b.stdDev * 0.9 }; },
  'sd x1.1': p => { const b = base(p); return { ...b, stdDev: b.stdDev * 1.1 }; },
  'sd x1.2': p => { const b = base(p); return { ...b, stdDev: b.stdDev * 1.2 }; },
  'sd = 40% of projection (S55 style) x1.5': p => { const b = base(p); return { ...b, stdDev: 0.6 * b.mean }; },
  'sd = position CV x projection': p => { const b = base(p); return { ...b, stdDev: (cvFit[p.pos] ?? 0.6) * b.mean }; },
  'sd = 2.5 + 0.35 x projection': p => { const b = base(p); return { ...b, stdDev: 2.5 + 0.35 * Math.max(b.mean, 0) }; },
  'sd shrunk: history + (2.5+0.35 proj), n/(n+6)': p => { const b = base(p); const n = p.scores.length, w = n / (n + 6); const pr = 2.5 + 0.35 * Math.max(b.mean, 0); return { ...b, stdDev: Math.sqrt(w * b.stdDev ** 2 + (1 - w) * pr ** 2) }; },
  'mean in league scoring (TEP etc.)': p => { const b = getPlayerVarianceProfile(p.scores, { pos: p.pos, projectedMean: p.projLeague ?? p.proj }); return b; },
};
const opts = { app: {}, 'no QB stack (rho 0)': { rho: 0 }, 'same-game factor 0.15': { game: 0.15 }, 'skewed (lognormal) draws': { lognormal: true }, 'extra team-level sd 8': { teamSd: 8 } };
const results = {};
const run = (name, pf, o) => { reseed(7); const ps = G.map(g => { const t = s => s.players.filter(p => !p.excluded).map(p => ({ pos: p.pos, team: p.team, opp: p.opp, ...pf(p) })).map(x => ({ ...x, sd: x.stdDev })); return simulate(t(g.sides[0]), t(g.sides[1]), o, 3000); }); results[name] = ps; };
for (const [k, f] of Object.entries(prof)) run(k, f, {});
for (const [k, o] of Object.entries(opts)) if (k !== 'app') run(k, prof.app, o);
const bri = ps => ps.map((p, i) => (p - Y[i]) ** 2);
const A = bri(results.app);
for (const [k, ps] of Object.entries(results)) {
  const b = bri(ps); const d = b.map((x, i) => x - A[i]); const md = d.reduce((s, x) => s + x, 0) / d.length; const se = Math.sqrt(d.reduce((s, x) => s + (x - md) ** 2, 0) / (d.length - 1) / d.length);
  const ll = -ps.reduce((s, p, i) => { const q = Math.min(Math.max(p, 1e-3), 1 - 1e-3); return s + (Y[i] ? Math.log(q) : Math.log(1 - q)); }, 0) / ps.length;
  console.log(k.padEnd(48), 'Brier', (b.reduce((s, x) => s + x, 0) / b.length).toFixed(4), 'vs app', (md >= 0 ? '+' : '') + md.toFixed(4), '±', se.toFixed(4), 'logloss', ll.toFixed(4));
}
fs.writeFileSync(process.argv[3] + '/variants.json', JSON.stringify({ Y, results }));
