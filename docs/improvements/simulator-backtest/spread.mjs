// Q4d: one player's spread, his own past games (the app until then) against the same blended with a typical spread for his projection.
// One-on-one calls ("beats") and Boom/Bust, each scored against what happened.
//   node spread.mjs leagues <data dir from fetch.mjs> [last week]   the owner's leagues: bench player against the starter he'd replace
//   node spread.mjs seasons <folder for its files> [years]          every startable player, 2023-2025 (none of it used to pick the blend)
import fs from 'node:fs';
import { getPlayerVarianceProfile, getProbabilityBeats, getBoomBustRates } from '../../../js/mls/sim/stats.js';
import { leagueScorer } from '../../../js/mls/scoring.js';
const [, , mode, dir, arg] = process.argv;
const POS = ['QB', 'RB', 'WR', 'TE', 'K', 'DEF'], MIN = { QB: 10, RB: 6, WR: 6, TE: 5, K: 4, DEF: 3 };
const J = f => JSON.parse(fs.readFileSync(`${dir}/${f}`));
const mean = a => a.reduce((s, x) => s + x, 0) / a.length;

// --- the candidates: (the app's profile, games in his sample, position) -> spread ---
const typical = m => Math.min(2.5 + 0.35 * m, 2 * m);
// How far each position sits from `typical`, from 2023 and 2024 only (the `seasons` run prints them).
const POS_FIT = JSON.parse(process.env.POS_FIT || 'null');
const blend = (k, t = typical) => (b, n, pos) => { const w = n / (n + k); return Math.sqrt(w * b.stdDev ** 2 + (1 - w) * t(b.mean, pos) ** 2); };
const RULES = { app: b => b.stdDev, 'blend n/(n+3)': blend(3), 'blend n/(n+6)': blend(6), 'blend n/(n+12)': blend(12), 'typical only': b => typical(b.mean) };
if (POS_FIT) RULES['n/(n+6), by position'] = blend(6, (m, pos) => typical(m) * POS_FIT[pos]);
// Before Q4d the app's profile is his own spread; `own` rebuilds that so this keeps working whatever the app does now.
const own = (scores, proj) => {
  const b = getPlayerVarianceProfile(scores, { projectedMean: proj }), n = scores.length, m = n ? mean(scores) : 0;
  const s = n < 2 ? 0 : Math.sqrt(scores.reduce((t, x) => t + (x - m) ** 2, 0) / (n - 1));
  return { ...b, stdDev: n < 3 ? Math.max(s, b.mean * 0.4) : s };
};
const profiles = (scores, proj, pos) => { const b = own(scores, proj); return Object.fromEntries(Object.entries(RULES).map(([k, f]) => [k, { ...b, pos, stdDev: f(b, scores.length, pos) }])); };

// --- player-weeks and pairs ---
const rows = [], calls = [], same = []; // rows { w, pos, prof, y }; calls and same: [a, b, week, label]
if (mode === 'leagues') {
  const LAST = Number(arg) || 16, players = J('players.json'), S = {}, P = {};
  for (let w = 1; w <= 18; w++) S[`2025_${w}`] = J(`s2025_${w}.json`);
  for (let w = 1; w <= LAST; w++) { S[`2026_${w}`] = J(`s2026_${w}.json`); P[w] = J(`p2026_${w}.json`); }
  const posOf = id => { const p = players[id] || {}; return POS.includes(p.position) ? p.position : (p.fantasy_positions || []).find(x => POS.includes(x)) || ''; };
  const FLEX = { FLEX: ['RB', 'WR', 'TE'], SUPER_FLEX: ['QB', 'RB', 'WR', 'TE'], REC_FLEX: ['WR', 'TE'], WRRB_FLEX: ['RB', 'WR'] };
  const seen = new Set(), made = new Map();
  for (const l of J('leagues.json').filter(l => !l.leagueId.startsWith('manual_') && !/Best Ball/.test(l.formatBadge || ''))) {
    const L = J(`L_${l.leagueId}.json`), score = leagueScorer({ pprVal: L.scoring_settings.rec || 0, scoring: L.scoring_settings });
    const slots = L.roster_positions.filter(s => s !== 'BN');
    const player = (id, w, y) => { // as the app builds him at kickoff; null when he's left out (no projection, or never played)
      const k = `${id}|${w}|${score.id}`; if (made.has(k)) return made.get(k);
      const pos = posOf(id), proj = score(P[w][id]), h = [];
      const add = (yr, x) => { const v = score(S[`${yr}_${x}`][id]); if (v !== null) h.push(v); };
      for (let x = 1; x < w; x++) add(2026, x);
      if (h.length < 3) for (let x = 1; x <= 18; x++) add(2025, x);
      const r = pos && proj !== null && proj > 0 ? { w, id, pos, proj, n: h.length, prof: profiles(h, proj, pos), y, name: `${players[id].first_name} ${players[id].last_name}` } : null;
      made.set(k, r); return r;
    };
    for (let w = 2; w <= LAST; w++) for (const e of J(`m_${l.leagueId}_${w}.json`)) {
      if (!e.matchup_id) continue;
      const at = (id) => player(id, w, e.players_points?.[id] ?? 0);
      const starters = (e.starters || []).map((id, i) => ({ slot: slots[i], p: id && id !== '0' ? at(id) : null })).filter(s => s.p);
      for (const { p } of starters) { const k = `${p.id}|${w}|${score.id}`; if (!seen.has(k)) { seen.add(k); rows.push(p); } }
      for (const id of (e.players || []).filter(id => !(e.starters || []).includes(id))) {
        const b = at(id); if (!b) continue;
        const ok = starters.filter(s => s.slot === b.pos || FLEX[s.slot]?.includes(b.pos)); if (!ok.length) continue;
        const weakest = ok.reduce((m, s) => (s.p.proj < m.p.proj ? s : m)).p; // the Simulator's own rule
        calls.push([b, weakest, w, { league: l.name, mine: e.roster_id === l.rosterId }]);
        for (const s of starters) if (s.p.pos === b.pos) same.push([b, s.p, w]);
      }
    }
  }
} else {
  const years = (arg || '2023,2024,2025').split(',').map(Number), S = {}, P = {}, jobs = [];
  const get = async (kind, y, w) => { const f = `${kind[0]}${y}_${w}.json`; if (!fs.existsSync(`${dir}/${f}`)) { const r = await fetch(`https://api.sleeper.app/v1/${kind}/nfl/regular/${y}/${w}`); if (!r.ok) throw new Error(`${f} ${r.status}`); fs.writeFileSync(`${dir}/${f}`, await r.text()); } (kind === 'stats' ? S : P)[`${y}_${w}`] = J(f); };
  for (const y of years) for (let w = 1; w <= 18; w++) { jobs.push(['stats', y, w]); if (!years.includes(y - 1)) jobs.push(['stats', y - 1, w]); if (w > 1) jobs.push(['projections', y, w]); }
  await Promise.all([...Array(8)].map(async () => { while (jobs.length) await get(...jobs.shift()); }));
  if (!fs.existsSync(`${dir}/players.json`)) fs.writeFileSync(`${dir}/players.json`, await (await fetch('https://api.sleeper.app/v1/players/nfl')).text());
  const players = J('players.json'), ppr = r => (typeof r?.pts_ppr === 'number' ? r.pts_ppr : null);
  for (const y of years) for (let w = 2; w <= 17; w++) {
    const by = {};
    for (const id in P[`${y}_${w}`]) {
      const pos = players[id]?.position, proj = ppr(P[`${y}_${w}`][id]); if (!(proj >= MIN[pos])) continue;
      const h = []; for (let x = 1; x < w; x++) { const v = ppr(S[`${y}_${x}`][id]); if (v !== null) h.push(v); }
      if (h.length < 3) for (let x = 1; x <= 18; x++) { const v = ppr(S[`${y - 1}_${x}`][id]); if (v !== null) h.push(v); }
      const r = { w: `${y}_${w}`, year: y, pos, proj, n: h.length, prof: profiles(h, proj, pos), y: ppr(S[`${y}_${w}`][id]) ?? 0 };
      rows.push(r); (by[pos] ||= []).push(r);
    }
    for (const a of Object.values(by)) { a.sort((p, q) => q.proj - p.proj); for (const d of [1, 4, 9, 15]) for (let i = 0; i + d < a.length; i++) same.push([a[i], a[i + d], `${y}_${w}`]); }
  }
  const fit = {}; for (const pos of POS) { const r = rows.filter(x => x.pos === pos && x.year < 2025); if (r.length) fit[pos] = Number(Math.sqrt(mean(r.map(x => (x.y - x.proj) ** 2)) / mean(r.map(x => typical(x.proj) ** 2))).toFixed(2)); }
  console.log('real spread / typical, by position, 2023-2024:', JSON.stringify(fit));
}

// --- scoring: error is the Brier score; the ± is one standard error, weeks as the unit ---
const byWeek = (d, ws) => { const g = {}; d.forEach((x, i) => (g[ws[i]] ||= []).push(x)); const m = mean(d), n = d.length, v = Object.values(g); return Math.sqrt(v.reduce((s, a) => s + (a.reduce((t, x) => t + x - m, 0)) ** 2, 0) * v.length / (v.length - 1)) / n; };
function table(title, ps, y, ws) { // ps: { rule: [chance 0-1] }
  console.log(`\n${title}: ${y.length}`);
  const A = ps.app.map((p, i) => (p - y[i]) ** 2);
  for (const [k, p] of Object.entries(ps)) {
    const b = p.map((x, i) => (x - y[i]) ** 2), d = b.map((x, i) => x - A[i]);
    const ll = -mean(p.map((x, i) => Math.log(Math.min(Math.max(y[i] === 1 ? x : y[i] === 0 ? 1 - x : 0.5, 1e-3), 1))));
    const move = mean(p.map((x, i) => Math.abs(x - ps.app[i]))) * 100;
    console.log(' ', k.padEnd(22), 'error', mean(b).toFixed(4), 'vs app', (mean(d) >= 0 ? '+' : '') + mean(d).toFixed(4), '±', byWeek(d, ws).toFixed(4), ' log loss', ll.toFixed(4), ' moves', move.toFixed(1));
  }
}
const calib = (p, y, edges) => edges.slice(0, -1).map((lo, j) => { const i = p.map((x, k) => k).filter(k => p[k] >= lo && p[k] < edges[j + 1]); return i.length ? `${Math.round(lo * 100)}-${Math.round(Math.min(edges[j + 1], 1) * 100)}: said ${(100 * mean(i.map(k => p[k]))).toFixed(1)} was ${(100 * mean(i.map(k => y[k]))).toFixed(1)} (${i.length})` : ''; }).join(' | ');
function beats(title, pairs) {
  pairs = pairs.filter(([a, b]) => a.y !== b.y);
  const y = pairs.map(([a, b]) => (a.y > b.y ? 1 : 0)), ps = {};
  for (const k in RULES) ps[k] = pairs.map(([a, b]) => getProbabilityBeats(a.prof[k], b.prof[k]) / 100);
  table(title, ps, y, pairs.map(x => x[2]));
  for (const k of ['app', 'blend n/(n+6)']) { const f = ps[k].map(p => Math.max(p, 1 - p)), fy = ps[k].map((p, i) => (p >= 0.5 ? y[i] : 1 - y[i])); console.log('   favored,', k.padEnd(14), calib(f, fy, [0.5, 0.55, 0.6, 0.7, 0.8, 0.9, 1.01])); }
  return { pairs, ps, y };
}
if (mode === 'leagues') {
  const r = beats('Bench player against the starter he would replace', calls);
  const shown = r.ps.app.map((p, i) => i).filter(i => r.ps.app[i] > 0.5 || r.ps['blend n/(n+6)'][i] > 0.5);
  table('  of those, the ones either version shows (over 50%)', Object.fromEntries(Object.entries(r.ps).map(([k, p]) => [k, shown.map(i => p[i])])), shown.map(i => r.y[i]), shown.map(i => r.pairs[i][2]));
  const flips = shown.filter(i => (r.ps.app[i] > 0.5) !== (r.ps['blend n/(n+6)'][i] > 0.5));
  console.log('  only one version shows it:', flips.length, ' blend right', flips.filter(i => (r.ps['blend n/(n+6)'][i] > 0.5) === (r.y[i] === 1)).length);
  const big = r.ps.app.map((p, i) => ({ i, d: r.ps['blend n/(n+6)'][i] - p })).filter(x => r.pairs[x.i][3].mine && shown.includes(x.i) && r.pairs[x.i][2] >= 5).sort((a, b) => Math.abs(b.d) - Math.abs(a.d));
  const say = ({ i }) => { const [a, b, w, x] = r.pairs[i]; const q = p => `${p.name} ${p.pos} proj ${p.proj} spread ${p.prof.app.stdDev.toFixed(1)}>${p.prof['blend n/(n+6)'].stdDev.toFixed(1)} scored ${p.y}`; return `   wk ${w} ${x.league}: ${q(a)}  OVER  ${q(b)}: ${(100 * r.ps.app[i]).toFixed(0)}% > ${(100 * r.ps['blend n/(n+6)'][i]).toFixed(0)}%`; };
  console.log('  the owner\'s own calls,', big.length, '| biggest moves:'); big.slice(0, 12).forEach(x => console.log(say(x)));
  console.log('  typical (every', Math.max(1, Math.floor(big.length / 8)) + 'th):'); big.filter((_, i) => i % Math.max(1, Math.floor(big.length / 8)) === 0).forEach(x => console.log(say(x)));
  const mv = big.map(x => Math.abs(x.d) * 100).sort((a, b) => a - b); console.log('  his calls move: median', mv[mv.length >> 1].toFixed(1), '90th pct', mv[Math.floor(mv.length * 0.9)].toFixed(1), 'max', mv.at(-1).toFixed(1));
}
beats('Same position, one against one', same);
for (const y of mode === 'seasons' ? [...new Set(rows.map(r => r.year))] : []) beats(`  ${y}`, same.filter(([a]) => a.year === y));

// Boom/Bust from the model (a player with a projection), at the app's lines.
const bb = {}; for (const k in RULES) bb[k] = rows.map(r => getBoomBustRates({ ...r.prof[k], usingProjection: true }, []));
for (const [name, rate, line, hit] of [['Boom', 'boomRate', 'boomThreshold', (y, l) => y >= l], ['Bust', 'bustRate', 'bustThreshold', (y, l) => y <= l]]) {
  const y = rows.map((r, i) => (hit(r.y, bb.app[i][line]) ? 1 : 0)), ps = Object.fromEntries(Object.keys(RULES).map(k => [k, bb[k].map(x => x[rate] / 100)]));
  table(name, ps, y, rows.map(r => r.w));
  for (const k of ['app', 'blend n/(n+6)']) console.log('  ', k.padEnd(14), calib(ps[k], y, [0, 0.05, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 1.01]));
  for (const pos of POS) { const i = rows.map((r, j) => j).filter(j => rows[j].pos === pos); if (i.length) console.log('    ', pos.padEnd(4), String(i.length).padEnd(6), 'happened', (100 * mean(i.map(j => y[j]))).toFixed(1).padEnd(6), Object.keys(RULES).map(k => `${k}: said ${(100 * mean(i.map(j => ps[k][j]))).toFixed(1)} err ${mean(i.map(j => (ps[k][j] - y[j]) ** 2)).toFixed(4)}`).join(' | ')); }
}
// Is a spread right for the player it's given to? By how his own compares with the typical one.
console.log('\nReal miss against the spread given (1.00 = right), by his own spread / the typical one:');
for (const [lo, hi] of [[0, .5], [.5, .75], [.75, 1], [1, 1.25], [1.25, 1.5], [1.5, 9]]) { const r = rows.filter(x => { const q = x.prof.app.stdDev / typical(x.proj); return q >= lo && q < hi; }); if (r.length > 20) console.log(`  ${lo}-${hi}: ${r.length}`, Object.keys(RULES).map(k => `${k} ${Math.sqrt(mean(r.map(x => (x.y - x.proj) ** 2)) / mean(r.map(x => x.prof[k].stdDev ** 2))).toFixed(2)}`).join(' | ')); }
if (mode === 'leagues' && process.env.NAMES) for (const r of rows.filter(r => process.env.NAMES.split(',').includes(r.name) && r.w === 16)) console.log(r.name, r.proj, r.n, r.prof.app.stdDev.toFixed(1), r.prof['blend n/(n+6)'].stdDev.toFixed(1));
