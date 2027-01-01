// Q4d, Q4g: do the blended spreads change whole-matchup chances? The app's worker, same draws for every rule.
//   node spread-matchups.mjs <data dir from fetch.mjs> [last week] [kickoff|evening|monday]
import fs from 'node:fs';
import { load, getPlayerVarianceProfile } from './load.mjs';
import { appWorker } from './sim.mjs';
const [, , dir, last, at = 'kickoff'] = process.argv, LAST = Number(last) || 16, HOURS = { kickoff: null, evening: 19, monday: 28 }[at];
const G = load(dir, LAST).games.filter(g => g.sides[0].points !== g.sides[1].points), mean = a => a.reduce((s, x) => s + x, 0) / a.length;
const sunday = w => { const c = {}; for (const e of JSON.parse(fs.readFileSync(`${dir}/espn${w}.json`)).events) c[e.date.slice(0, 10)] = (c[e.date.slice(0, 10)] || 0) + 1; return Date.parse(Object.entries(c).sort((a, b) => b[1] - a[1])[0][0] + 'T00:00Z'); };
const cut = {}; for (let w = 2; w <= LAST; w++) cut[w] = HOURS === null ? -Infinity : sunday(w) + HOURS * 3600e3;
let seed; Math.random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return (seed + 0.5) / 4294967296; };
// His own spread, as the app had it before Q4d, whatever it does now.
const own = (s, m) => { const a = s.length ? mean(s) : 0, sd = s.length < 2 ? 0 : Math.sqrt(s.reduce((t, x) => t + (x - a) ** 2, 0) / (s.length - 1)); return s.length < 3 ? Math.max(sd, m * 0.4) : sd; };
const blend = (k, wide = 1) => (s, m, pos) => { if (!(m > 0)) return own(s, m); const w = s.length / (s.length + k); return Math.sqrt(w * own(s, m) ** 2 + (1 - w) * Math.min((pos === 'WR' || pos === 'TE' ? wide : 1) * (2.5 + 0.35 * m), 2 * m) ** 2); };
// Against each other: `app` is Q4d's n/(n+6); the last is Q4g's (section 8).
const RULES = { app: blend(6), 'own only': own, 'n/(n+12)': blend(12), 'n/(n+12), WR and TE x1.3': blend(12, 1.3) };
const res = {}, y = G.map(g => (g.sides[0].points > g.sides[1].points ? 1 : 0));
for (const k in RULES) res[k] = G.map((g, i) => {
  const t = s => s.players.filter(p => !p.excluded || (p.kick != null && p.kick < cut[g.w])).map(p => {
    const b = getPlayerVarianceProfile(p.scores, { projectedMean: p.proj, actualScore: p.kick != null && p.kick < cut[g.w] ? p.actual : null });
    return { pos: p.pos, team: p.team, ...b, stdDev: b.isActual ? 0 : RULES[k](p.scores, b.mean, p.pos) }; });
  seed = i + 1; const r = appWorker(t(g.sides[0]), t(g.sides[1]), 1200); return (r.team1WinProb + r.ties / r.iterations * 50) / 100;
});
for (const [k, p] of Object.entries(res)) {
  const d = p.map((x, i) => (x - y[i]) ** 2 - (res.app[i] - y[i]) ** 2), m = mean(d), sure = p.map((x, i) => i).filter(i => p[i] >= .99 || p[i] <= .01);
  console.log(at, G.length, k.padEnd(25), 'Brier', mean(p.map((x, i) => (x - y[i]) ** 2)).toFixed(4), 'vs app', m.toFixed(4), '±', Math.sqrt(d.reduce((s, x) => s + (x - m) ** 2, 0) / (d.length - 1) / d.length).toFixed(4),
    'log loss', (-mean(p.map((x, i) => Math.log(Math.max(y[i] ? x : 1 - x, 1e-3))))).toFixed(4), 'moves', (100 * mean(p.map((x, i) => Math.abs(x - res.app[i])))).toFixed(1), '99% calls', sure.length, 'wrong', sure.filter(i => (p[i] >= .5) !== (y[i] === 1)).length);
}
