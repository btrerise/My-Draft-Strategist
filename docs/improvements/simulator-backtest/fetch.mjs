// Downloads what the backtest needs into a data folder: node fetch.mjs <dataDir> <MLS backup .json> [last week]
import fs from 'node:fs';
const dir = process.argv[2];
const B = 'https://api.sleeper.app/v1';
const get = async (u, f) => { const p = `${dir}/${f}`; if (fs.existsSync(p)) return; for (let i=0;i<4;i++){ try { const r = await fetch(u); if (!r.ok) throw new Error(r.status); fs.writeFileSync(p, await r.text()); return; } catch(e){ await new Promise(r=>setTimeout(r,1000*(i+1))); } } console.log('FAIL', u); };
// leagues.json: [{ leagueId, name, formatBadge, rosterId }], from an MLS backup's mls_leagues (argv[3]) the first time.
if (process.argv[3] && !fs.existsSync(`${dir}/leagues.json`)) {
  const all = JSON.parse(JSON.parse(fs.readFileSync(process.argv[3])).data.mls_leagues);
  fs.writeFileSync(`${dir}/leagues.json`, JSON.stringify(all.map(l => ({ leagueId: l.leagueId, name: l.name, formatBadge: l.formatBadge, rosterId: l.rosterId }))));
}
const leagues = JSON.parse(fs.readFileSync(`${dir}/leagues.json`)).filter(l => !l.leagueId.startsWith('manual_'));
const SEASON = '2026', LAST = Number(process.argv[4]) || 12; // the season and the last finished week (S40 used 15)
await get(`${B}/players/nfl`, 'players.json');
for (let w=1; w<=18; w++) await get(`${B}/stats/nfl/regular/2025/${w}`, `s2025_${w}.json`);
for (let w=1; w<=LAST; w++) { await get(`${B}/stats/nfl/regular/${SEASON}/${w}`, `s2026_${w}.json`); await get(`${B}/projections/nfl/regular/${SEASON}/${w}`, `p2026_${w}.json`); }
// Week-accurate team and opponent (api.sleeper.com) and kickoff times (ESPN's scoreboard), weeks 2 on.
const POS = ['QB','RB','WR','TE','K','DEF'].map(p => `position[]=${p}`).join('&');
for (let w=2; w<=LAST; w++) { await get(`https://api.sleeper.com/stats/nfl/${SEASON}/${w}?season_type=regular&${POS}`, `t${w}.json`); await get(`https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?dates=${SEASON}&seasontype=2&week=${w}`, `espn${w}.json`); }
for (const l of leagues) { await get(`${B}/league/${l.leagueId}`, `L_${l.leagueId}.json`); for (let w=1; w<=LAST; w++) await get(`${B}/league/${l.leagueId}/matchups/${w}`, `m_${l.leagueId}_${w}.json`); }
console.log('done');
