import fs from 'node:fs'; import vm from 'node:vm';
// The app's own worker, run as-is in a sandbox.
const src = fs.readFileSync(new URL('../../../js/mls/sim/worker.js', import.meta.url), 'utf8');
const ctx = { self: {}, Math, Object, Array, Number }; // the worker draws with Math.random
vm.createContext(ctx); vm.runInContext(src, ctx);
export function appWorker(team1, team2, iterations = 10000) {
  let out; ctx.self.postMessage = d => { out = d; }; ctx.self.onmessage({ data: { team1, team2, iterations } }); return out;
}
// Seeded RNG for the variants (same draws across models: fair comparisons).
let seed = 1; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return (seed + 0.5) / 4294967296; };
export const reseed = s => { seed = s; };
const { SKEW_SHARE: EX_B } = await import('../../../js/mls/sim/stats.js');
const N = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd());
// Generic simulation: players {mean, sd, pos, team, opp, floorAt?}; o.rho stack corr (the app's own model until Q4e; the app now links each QB to his receivers, sim/stats.js qbLinks), o.game: same-game factor loading,
// o.teamSd: one extra team-level normal per side; o.lognormal: skewed draws (same mean and sd); o.exgauss: the app's
// shape since Q4a (sim/stats.js scoreShape: normal plus an exponential, skew share SKEW_SHARE).
export function simulate(t1, t2, o = {}, it = 4000) {
  const rho = o.rho ?? 0.35, g = o.game ?? 0; let w = 0, tie = 0;
  const teams = new Set([...t1, ...t2].map(p => p.team).filter(Boolean));
  for (let i = 0; i < it; i++) {
    const teamZ = {}; for (const t of teams) teamZ[t] = N();
    const gameZ = {}; // a game factor shared by both teams' players (game key: sorted pair)
    const tot = side => { let s = 0; const stackZ = {};
      for (const p of side) {
        if (p.sd === 0) { s += p.mean; continue; }
        let z;
        const stackable = o.stack ? o.stack(p, side) : (p.team && ['QB','WR','TE'].includes(p.pos) && side.some(q => q !== p && q.team === p.team && (p.pos === 'QB' ? ['WR','TE'].includes(q.pos) : q.pos === 'QB')));
        if (stackable && rho > 0) { stackZ[p.team] ??= N(); z = Math.sqrt(rho) * stackZ[p.team] + Math.sqrt(1 - rho) * N(); }
        else z = N();
        if (g > 0 && p.team && p.opp && p.pos !== 'DEF' && p.pos !== 'K') { const k = [p.team, p.opp].sort().join(); gameZ[k] ??= N(); z = Math.sqrt(g) * gameZ[k] + Math.sqrt(1 - g) * z; }
        let x;
        if (o.lognormal && p.mean > 0) { const cv2 = (p.sd / p.mean) ** 2; const s2 = Math.log(1 + cv2); x = p.mean * Math.exp(Math.sqrt(s2) * z - s2 / 2); }
        else if (o.exgauss && p.mean > (p.floorAt ?? 0)) x = p.mean + p.sd * (Math.sqrt(1 - EX_B * EX_B) * z + EX_B * (-Math.log(rnd()) - 1));
        else x = p.mean + p.sd * z;
        s += Math.max(p.floorAt ?? 0, x);
      }
      if (o.teamSd) s += o.teamSd * N();
      return s; };
    const a = tot(t1), b = tot(t2); if (a > b) w++; else if (a === b) tie++;
  }
  return (w + tie / 2) / it;
}
