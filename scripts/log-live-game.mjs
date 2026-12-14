#!/usr/bin/env node
// Card Q1d: records what Sleeper's /scores and ESPN's scoreboard say while NFL games are live, so the two can be compared
// (in-play strings, clock format, lag). Research tool: nothing in the site uses it. Needs Node 18+, no packages.
//
//   node scripts/log-live-game.mjs [--season 2026] [--week 14] [--every 10] [--hours 4] [--out live-log.jsonl] [--team BAL]
//
// Every --every seconds it fetches both feeds and appends one JSON line per game per feed to --out (only when something
// about that game changed, plus a heartbeat each minute). It prints a line whenever a status, quarter or clock string
// is seen for the first time, so the exact strings at kickoff, each quarter end, halftime and the final show up.
// Stop it with Ctrl-C. --team limits it to games with that team (e.g. BAL).
import { appendFileSync } from 'node:fs';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, all) => (v.startsWith('--') ? [...a, [v.slice(2), all[i + 1] && !all[i + 1].startsWith('--') ? all[i + 1] : true]] : a), []));
const season = Number(args.season) || new Date().getFullYear();
const every = (Number(args.every) || 10) * 1000;
const until = Date.now() + (Number(args.hours) || 4) * 3600e3;
const out = args.out || 'live-log.jsonl';
const team = args.team && String(args.team).toUpperCase();
let week = Number(args.week) || null;
const ESPN_ALIAS = { WSH: 'WAS', LA: 'LAR' };

async function getJson(url) {
    const t0 = Date.now();
    try {
        const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
        return { ms: Date.now() - t0, status: res.status, data: res.ok ? await res.json() : null };
    } catch (e) { return { ms: Date.now() - t0, status: 0, data: null, error: String(e) }; }
}

async function currentWeek() {
    const r = await getJson('https://api.sleeper.app/v1/state/nfl');
    return r.data && r.data.week;
}

function sleeperGames(data) {
    return (Array.isArray(data) ? data : []).map(g => ({
        key: `${g.metadata.away_team}@${g.metadata.home_team}`,
        status: g.status, quarter: g.metadata.quarter, quarterNum: g.metadata.quarter_num,
        clock: g.metadata.time_remaining, inProgress: g.metadata.is_in_progress, over: g.metadata.is_over,
        started: [1, 2, 3, 4].map(n => g.metadata[`has${n}${['st', 'nd', 'rd', 'th'][n - 1]}_quarter_started`]).join(''),
        ot: g.metadata.is_overtime, startMs: g.start_time, updatedAt: g.updated_at || g.last_updated,
        score: `${g.metadata.away_score ?? ''}-${g.metadata.home_score ?? ''}`
    }));
}

function espnGames(data) {
    return ((data && data.events) || []).map(e => {
        const c = e.competitions[0];
        const ab = c.competitors.map(x => ESPN_ALIAS[x.team.abbreviation] || x.team.abbreviation);
        const away = c.competitors.findIndex(x => x.homeAway === 'away');
        const st = e.status || c.status;
        return {
            key: `${ab[away]}@${ab[1 - away]}`, status: st.type.name, state: st.type.state, quarter: st.period,
            clock: st.displayClock, clockSeconds: st.clock, startMs: Date.parse(e.date),
            score: `${c.competitors[away].score ?? ''}-${c.competitors[1 - away].score ?? ''}`
        };
    });
}

const last = new Map(), seen = new Set();
let lastBeat = 0;

function record(feed, games, ms) {
    const now = Date.now();
    for (const g of games) {
        if (team && !g.key.split('@').includes(team)) continue;
        const sig = JSON.stringify(g);
        const k = `${feed}:${g.key}`;
        const changed = last.get(k) !== sig;
        if (changed || now - lastBeat > 60e3) {
            appendFileSync(out, JSON.stringify({ t: new Date(now).toISOString(), feed, fetchMs: ms, ...g }) + '\n');
        }
        last.set(k, sig);
        for (const field of ['status', 'state', 'quarter', 'quarterNum']) {
            if (g[field] === undefined) continue;
            const token = `${feed}|${field}|${JSON.stringify(g[field])}`;
            if (!seen.has(token)) { seen.add(token); console.log(`${new Date(now).toISOString()} ${feed} ${g.key} ${field}=${JSON.stringify(g[field])} clock=${JSON.stringify(g.clock)}`); }
        }
        const clockShape = `${feed}|clock|${String(g.clock).replace(/\d/g, '9')}`;
        if (!seen.has(clockShape)) { seen.add(clockShape); console.log(`${new Date(now).toISOString()} ${feed} ${g.key} clock format "${g.clock}"`); }
    }
}

console.log(`Logging to ${out} every ${every / 1000}s until ${new Date(until).toISOString()}${team ? ` (team ${team})` : ''}`);
while (Date.now() < until) {
    if (!week) week = await currentWeek();
    const [s, e] = await Promise.all([
        getJson(`https://api.sleeper.com/scores/nfl/regular/${season}/${week}`),
        getJson(`https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?week=${week}&seasontype=2`)
    ]);
    if (!s.data) console.log(`sleeper failed: ${s.status} ${s.error || ''}`);
    if (!e.data) console.log(`espn failed: ${e.status} ${e.error || ''}`);
    record('sleeper', sleeperGames(s.data), s.ms);
    record('espn', espnGames(e.data), e.ms);
    if (Date.now() - lastBeat > 60e3) lastBeat = Date.now();
    await new Promise(r => setTimeout(r, every));
}
