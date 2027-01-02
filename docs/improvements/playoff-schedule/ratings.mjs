// Our own defense ratings by position from Sleeper's stats: is any opponent adjustment better than plain points allowed? (S48 follow-up)
// node ratings.mjs <dataDir from fetch.mjs> [analyst.json: [{w, team, pos, rank}], 2026 weekly matchup ranks]
// Every rating uses only the weeks before the one it's judged on. Results in ../playoff-schedule.md.
import fs from 'node:fs';
const DIR = process.argv[2], POS = ['QB', 'RB', 'WR', 'TE'], TOP = { QB: 24, RB: 48, WR: 60, TE: 20 };
const T = t => ({ OAK: 'LV', LA: 'LAR', SD: 'LAC', STL: 'LAR', JAC: 'JAX', WSH: 'WAS' }[t] || t);
const mean = a => a.reduce((s, x) => s + x, 0) / a.length;
const corr = (a, b) => { const m = mean(a), n = mean(b); let x = 0, y = 0, z = 0; for (let i = 0; i < a.length; i++) { x += (a[i] - m) * (b[i] - n); y += (a[i] - m) ** 2; z += (b[i] - n) ** 2; } return x / Math.sqrt(y * z); };
const D = {}, years = [];
for (let y = 2010; y <= 2026; y++) {
  D[y] = []; if (y > 2010) years.push(y);
  for (let w = 1; w <= (y === 2026 ? 16 : 17); w++) for (const x of JSON.parse(fs.readFileSync(`${DIR}/${y}_${w}.json`))) {
    const p = POS.includes(x.p) ? x.p : x.pos; if (!POS.includes(p)) continue;
    // e: the same points with touchdowns replaced by what those yards usually bring (touchdowns are mostly luck)
    const e = x.v - 4 * x.pt - 6 * (x.rt + x.ct) + 4 * x.py / 155 + 6 * x.ry / 140 + 6 * x.cy / 160;
    D[y].push({ id: x.id, p, w, t: T(x.t), o: T(x.o), v: x.v, e });
  }
}
// --- ratings: { defense: points above average allowed }, from rows of one position before the week ---
const group = (rows, k) => { const g = {}; for (const r of rows) (g[k(r)] ||= []).push(r); return g; };
const unit = (rows, f) => Object.values(group(rows, r => r.w + r.t)).map(g => ({ t: g[0].t, o: g[0].o, v: g.reduce((s, r) => s + r[f], 0) }));
const plain = f => rows => { const u = unit(rows, f), m = mean(u.map(x => x.v)); return Object.fromEntries(Object.entries(group(u, x => x.o)).map(([d, g]) => [d, g.reduce((s, x) => s + x.v - m, 0) / (g.length + 3)])); };
// offense and defense effects together, each pulled toward average
const offense = f => rows => { const u = unit(rows, f), m = mean(u.map(x => x.v)); let O = {}, F = {}; for (let i = 0; i < 15; i++) { O = Object.fromEntries(Object.entries(group(u, x => x.t)).map(([t, g]) => [t, g.reduce((s, x) => s + x.v - m - (F[x.o] || 0), 0) / (g.length + 3)])); F = Object.fromEntries(Object.entries(group(u, x => x.o)).map(([t, g]) => [t, g.reduce((s, x) => s + x.v - m - (O[x.t] || 0), 0) / (g.length + 3)])); } return F; };
// each player against his own average in his other games (pulled toward 4 points), summed per game
const player = f => rows => { const S = {}; for (const r of rows) { const s = S[r.id] ||= [0, 0]; s[0] += r[f]; s[1]++; } const G = {}; for (const r of rows) { const [s, n] = S[r.id], own = (s - r[f] + 4 * 2) / (n - 1 + 2); const g = (G[r.o] ||= {}); g[r.w] = (g[r.w] || 0) + r[f] - own; } const a = Object.entries(G).map(([d, g]) => [d, Object.values(g)]), m = mean(a.flatMap(x => x[1])); return Object.fromEntries(a.map(([d, g]) => [d, g.reduce((s, x) => s + x - m, 0) / (g.length + 3)])); };
// players and defenses together: a player's average is itself corrected for the defenses he met
const both = f => rows => { let F = {}, A = {}; const P = group(rows, r => r.id), gs = Object.entries(group(rows, r => r.o)).map(([d, g]) => [d, g, new Set(g.map(r => r.w)).size]); const per = mean(gs.map(([, g, n]) => g.length / n)); for (let i = 0; i < 10; i++) { A = Object.fromEntries(Object.entries(P).map(([id, g]) => [id, (g.reduce((s, r) => s + r[f] - (F[r.o] || 0) / per, 0) + 4 * 2) / (g.length + 2)])); F = Object.fromEntries(gs.map(([d, g, n]) => [d, g.reduce((s, r) => s + r[f] - A[r.id], 0) / (n + 3)])); const m = mean(Object.values(F)); for (const d in F) F[d] -= m; } return F; };
const M = { 'plain average': plain('v'), 'adjusted for the offense': offense('v'), 'adjusted for the players': player('v'), 'players and defenses together': both('v'), 'plain, touchdowns evened out': plain('e'), 'offense, touchdowns evened out': offense('e'), 'players, touchdowns evened out': player('e') };
const names = Object.keys(M);
const avg = (...k) => 'average of ' + k.join(' + ');
const last = {}; for (const y of years) for (const p of POS) last[y + p] = Object.fromEntries(names.map(n => [n, M[n](D[y - 1].filter(r => r.p === p))]));
// --- judged on: startable players' points against their own average so far ---
const rows1 = [], rows3 = [], R = {}, cols = [...names, 'offense + last season early on'];
for (const y of years) for (const p of POS) {
  const all = D[y].filter(r => r.p === p);
  for (let w = 5; w <= (y === 2026 ? 16 : 17); w++) {
    const past = all.filter(r => r.w < w), rate = Object.fromEntries(names.map(n => [n, M[n](past)]));
    const o = rate['adjusted for the offense'], l = last[y + p]['adjusted for the offense'];
    rate[cols.at(-1)] = Object.fromEntries(Object.keys(o).map(d => [d, o[d] + (l[d] || 0) * 2 / (w + 2)]));
    const rank = {}; for (const n of cols) { rank[n] = {}; Object.entries(rate[n]).sort((a, b) => b[1] - a[1]).forEach(([d], i) => { rank[n][d] = i + 1; }); }
    if (y === 2026) R[w + p] = rank;
    const base = Object.entries(group(past, r => r.id)).filter(([, g]) => g.length >= 3).map(([id, g]) => [id, mean(g.map(r => r.v))]).sort((a, b) => b[1] - a[1]).slice(0, TOP[p]);
    const B = new Map(base);
    for (const r of all) if (r.w === w && B.has(r.id) && rate['plain average'][r.o] != null) rows1.push({ y, w, p, id: r.id, o: r.o, c: `${y}|${w}|${r.o}`, b: B.get(r.id), d: r.v - B.get(r.id), v: r.v, k: cols.map(n => rank[n][r.o]), x: cols.map(n => rate[n][r.o]) });
    // three-week stretches starting the week after next (weeks 7, 10, 13 and the playoffs, 15), known before week w
    if (![6, 9, 12, 14].includes(w)) continue;
    const ws = [w + 1, w + 2, w + 3].filter(k => k <= (y === 2026 ? 16 : 17)), sch = {}; for (const r of all) if (ws.includes(r.w)) (sch[r.t] ||= {})[r.w] = r.o;
    const pr = cols.map(n => Object.fromEntries(Object.entries(sch).map(([t, s]) => [t, mean(Object.values(s).map(d => rate[n][d] ?? 0))]).sort((a, b) => b[1] - a[1]).map(([t, v], i) => [t, [i + 1, v]])));
    for (const r of all) if (ws.includes(r.w) && B.has(r.id)) rows3.push({ y, w, p, c: `${y}|${w}|${r.t}`, d: r.v - B.get(r.id), k: pr.map(x => x[r.t][0]), x: pr.map(x => x[r.t][1]) });
  }
}
const gap = (rs, i) => { let a = 0, n = 0, b = 0, m = 0; for (const r of rs) { if (r.k[i] <= 8) { a += r.d; n++; } else if (r.k[i] > 24) { b += r.d; m++; } } return a / n - b / m; };
function table(title, rs, B = 300) {
  const C = Object.values(group(rs, r => r.c)), draws = cols.map(() => []);
  for (let b = 0; b < B; b++) { const s = []; for (let j = 0; j < C.length; j++) for (const r of C[Math.floor(Math.random() * C.length)]) s.push(r); cols.forEach((_, i) => draws[i].push(gap(s, i))); }
  const q = a => { const s = [...a].sort((x, y) => x - y); return `${s[Math.floor(B * 0.025)].toFixed(2)} to ${s[Math.floor(B * 0.975)].toFixed(2)}`; };
  console.log(`\n${title}: ${rs.length} player-games`);
  console.table(cols.map((n, i) => ({ rating: n, gap: +gap(rs, i).toFixed(2), range: q(draws[i]), 'vs plain': +(gap(rs, i) - gap(rs, 0)).toFixed(2), 'range vs plain': q(draws[i].map((x, b) => x - draws[0][b])), r: +mean(POS.map(p => { const g = rs.filter(r => r.p === p); return corr(g.map(r => r.x[i]), g.map(r => r.d)); })).toFixed(4), ...Object.fromEntries(POS.map(p => [p, +gap(rs.filter(r => r.p === p), i).toFixed(2)])) })));
}
table('One week, weeks 5 on', rows1);
table('One week, 2011-2018', rows1.filter(r => r.y <= 2018), 100); table('One week, 2019-2026', rows1.filter(r => r.y > 2018), 100);
table('One week, weeks 5-8', rows1.filter(r => r.w <= 8), 100); table('One week, weeks 11 on', rows1.filter(r => r.w > 10), 100);
table('Three weeks ahead', rows3); table('Weeks 15-17', rows3.filter(r => r.w === 14), 200);
// Two similar players (averages within 1 point, same position and week), one facing an easiest-8 defense and one a hardest-8: who scored more
for (const i of [0, 1, 2]) { let win = 0, n = 0; for (const g of Object.values(group(rows1, r => r.y + '|' + r.w + r.p))) for (const a of g) if (a.k[i] <= 8) for (const b of g) if (b.k[i] > 24 && Math.abs(a.b - b.b) <= 1 && a.v !== b.v) { n++; if (a.v > b.v) win++; } console.log(`${cols[i]}: the easier matchup outscored the harder one ${(100 * win / n).toFixed(1)}% of ${n} pairs`); }
// --- against the analyst's own weekly ranks, 2026 ---
if (process.argv[3]) {
  const an = new Map(JSON.parse(fs.readFileSync(process.argv[3])).map(a => [`${a.w}|${a.team}|${a.pos}`, a.rank]));
  const rs = rows1.filter(r => r.y === 2026 && an.has(`${r.w}|${r.o}|${r.p}`)).map(r => ({ ...r, k: [...r.k, an.get(`${r.w}|${r.o}|${r.p}`)] }));
  console.log(`\n2026, weeks with his ranks: ${rs.length} player-games`);
  console.table([...cols, 'the analyst'].map((n, i) => ({ rating: n, gap: +gap(rs, i).toFixed(2), 'ranks agree (r)': +corr(rs.map(r => r.k[i]), rs.map(r => r.k.at(-1))).toFixed(2), 'average ranks apart': +mean(rs.map(r => Math.abs(r.k[i] - r.k.at(-1)))).toFixed(1) })));
}
