// Builds every head-to-head game of weeks 2 to LAST from the downloaded Sleeper data, with each starter's inputs
// exactly as the Matchup Simulator gathers them (sim/matchup.js) at kickoff.
import fs from 'node:fs';
const REPO = new URL('../../..', import.meta.url).pathname.replace(/\/$/, '');
const { getPlayerVarianceProfile } = await import(`${REPO}/js/mls/sim/stats.js`);

export { getPlayerVarianceProfile };
export function load(dir, LAST = 12) {
  const J = f => JSON.parse(fs.readFileSync(`${dir}/${f}`));
  const players = J('players.json');
  const FP = ['QB','RB','WR','TE','K','DEF'];
  const posOf = id => { const p = players[id]; if (!p) return ''; if (FP.includes(p.position)) return p.position; const f = (p.fantasy_positions||[]).find(x => FP.includes(x)); return f || p.position || ''; };
  const S = {}, P = {}, T = {}, KO = {};
  for (let w = 1; w <= 18; w++) S['2025_'+w] = J(`s2025_${w}.json`);
  for (let w = 1; w <= LAST; w++) { S['2026_'+w] = J(`s2026_${w}.json`); P[w] = J(`p2026_${w}.json`); }
  for (let w = 2; w <= LAST; w++) {
    T[w] = {}; for (const e of J(`t${w}.json`)) T[w][e.player_id] = { team: e.team, opp: e.opponent };
    KO[w] = {}; for (const e of J(`espn${w}.json`).events) for (const c of e.competitions[0].competitors) { const a = c.team.abbreviation === 'WSH' ? 'WAS' : c.team.abbreviation; KO[w][a] = Date.parse(e.date); }
  }
  const histCache = {};
  const history = (id, w, key) => { // getPlayerWeeklyScoreHistory's blended, minGamesBeforeSupplementing 3
    const ck = `${id}|${w}|${key}`; if (histCache[ck]) return histCache[ck];
    const cur = []; for (let x = 1; x < w; x++) { const v = S['2026_'+x][id]?.[key]; if (typeof v === 'number') cur.push(v); }
    let out = cur;
    if (cur.length < 3) { out = [...cur]; for (let x = 1; x <= 18; x++) { const v = S['2025_'+x][id]?.[key]; if (typeof v === 'number') out.push(v); } }
    return (histCache[ck] = { blended: out, current: cur });
  };
  // The same history in a league's own scoring (the app since S49): score = its lgPts.
  const leagueHistory = (id, w, score) => {
    const add = (y, x, out) => { const st = S[`${y}_${x}`][id]; if (st && st.gp > 0) out.push(score(st)); };
    const out = []; for (let x = 1; x < w; x++) add(2026, x, out);
    if (out.length < 3) for (let x = 1; x <= 18; x++) add(2025, x, out);
    return out;
  };
  const leagues = J('leagues.json').filter(l => !l.leagueId.startsWith('manual_') && !/Best Ball/.test(l.formatBadge || ''));
  const games = [];
  for (const l of leagues) {
    const L = J(`L_${l.leagueId}.json`); const sc = L.scoring_settings; const rec = sc.rec;
    const key = rec === 1 ? 'pts_ppr' : rec === 0.5 ? 'pts_half_ppr' : 'pts_std';
    const lgPts = st => { if (!st) return null; let t = 0; for (const k in sc) if (typeof st[k] === 'number') t += st[k] * sc[k]; return t; };
    for (let w = 2; w <= LAST; w++) {
      const m = J(`m_${l.leagueId}_${w}.json`); const by = {};
      for (const e of m) if (e.matchup_id) (by[e.matchup_id] ||= []).push(e);
      for (const pair of Object.values(by)) {
        if (pair.length !== 2) continue;
        const sides = pair.map(e => {
          const out = []; let excludedOut = 0, noHist = 0;
          for (const id of (e.starters || [])) {
            if (!id || id === '0') continue;
            const pr = P[w][id]; const proj = pr && typeof pr[key] === 'number' ? pr[key] : null;
            const pos = posOf(id); const team = T[w][id]?.team || players[id]?.team || (pos === 'DEF' ? id : '');
            const h = history(id, w, key);
            const actual = e.players_points?.[id] ?? 0;
            const st = S['2026_'+w][id];
            const p = { id, pos, team, opp: T[w][id]?.opp || null, proj, projLeague: proj !== null ? lgPts(pr) : null, scores: h.blended, scoresLeague: leagueHistory(id, w, lgPts), curScores: h.current,
              actual, actualKey: typeof st?.[key] === 'number' ? st[key] : 0, played: !!(st && st.gp > 0), kick: KO[w][team] ?? null };
            // No projection at kickoff = ruled out (Sleeper drops an inactive player's projection): the app leaves out
            // Doubtful/Out/IR and byes, so these are left out too. No history: left out, as the app does.
            p.excluded = (proj === null && !p.played) ? 'out' : (h.blended.length === 0 ? 'nohist' : null);
            p.noProj = proj === null;
            out.push(p);
          }
          return { roster: e.roster_id, points: e.points, players: out, isMine: e.roster_id === l.rosterId };
        });
        games.push({ league: l.name, w, key, sides, sc });
      }
    }
  }
  return { games, players };
}
