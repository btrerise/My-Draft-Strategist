// --- THE SEASON'S AND THE PLAYOFFS' MVPs AND LVPs (improvements S47) ---
// S22's week rules (week/playerRecap.js) run once per week and added up: the Scoreboard's "Season" (week 1 to the end of
// each league's regular season) and "Playoffs" (each league's playoff weeks you were still alive in the winners' bracket).
// No app state, DOM, storage or fetches, so tests/unit/seasonRecap.test.mjs can run it under node --test.
//
// The owner's answers (S47):
// - Ownership is by week: a player counts in the leagues where he was on your roster THAT week (a player you held half the
//   season counts half the season). A bye week isn't a week he was rostered (playerRecap leaves byes out).
// - Ranked by POINTS ADDED (round 7, owner: the players who moved your results most): his points above a typical start at his
//   position (halfway between its Bust and Boom lines), summed over every league and week you started him. MVPs: positive,
//   with boom weeks in a quarter of the weeks (one in a short view). LVPs: negative, with bust weeks in a quarter. A player
//   isn't on both lists, and one who did both a lot is Boom or bust. Rock: the steady ones, positive without the boom weeks
//   to be an MVP and almost never busting.
// - Playoffs: only your games in the winners' bracket (Sleeper's winners_bracket): a week counts when your roster is in a
//   match of that round. Knocked out in round 1 = one week; a first-round bye = that round isn't a game.
// - Extras: most started (league-weeks), and benchings that cost you the game (a loss by less than what the benching gave up).

import { buildPlayerRecap, normalizeLines } from './playerRecap.js';


// Boom or bust (owner, S47 round 3): a player who both boomed and busted a lot is neither an MVP nor an LVP. Each of his boom
// weeks and bust weeks must reach a quarter of the weeks in the view (14 of a regular season: 4), and neither may be more
// than twice the other. Under MIN_WEEKS_FOR_BOOM_BUST weeks (the Playoffs) the category is off.
export const BOOM_BUST_SHARE = 0.25;
export const BOOM_BUST_RATIO = 2;
export const MIN_WEEKS_FOR_BOOM_BUST = 8;
export const boomBustMin = (weekCount) => (weekCount >= MIN_WEEKS_FOR_BOOM_BUST ? Math.ceil(weekCount * BOOM_BUST_SHARE) : null);

// A season's lists (owner, S47 rounds 4 and 5): the same quarter of the weeks that Boom or bust asks for, in boom weeks for an
// MVP and bust weeks for an LVP (one bad week in six leagues isn't a season; at two weeks the lists ran to 41 and 102 of 12
// weeks). In a short view (the Playoffs), one.
const minListed = (weekCount) => boomBustMin(weekCount) ?? 1;

// Rock (owner, S47 round 7): the steady one. Positive points added without enough boom weeks to be an MVP, started in half
// the weeks (two in a short view: a Rock is steady for long enough), and busted in no more than ROCK_BUST_SHARE of the weeks you started him.
export const ROCK_BUST_SHARE = 0.15;
export const ROCK_START_SHARE = 0.5;

const round1 = (n) => Math.round(n * 10) / 10;

// Sleeper's playoff_round_type: 0 = every round one week, 1 = the championship two weeks, 2 = every round two weeks.
// The weeks of bracket round `round` (1-based) of `rounds`.
export function roundWeeks(settings, round, rounds) {
    const start = Number(settings && settings.playoff_week_start) || 0;
    if (!(start > 0) || !(round >= 1)) return [];
    const type = Number(settings && settings.playoff_round_type) || 0;
    if (type === 2) return [start + 2 * (round - 1), start + 2 * (round - 1) + 1];
    if (type === 1 && round === rounds) return [start + round - 1, start + round];
    return [start + round - 1];
}

// A losers' game in the winners' bracket that Sleeper doesn't mark with a place (F52): with seven playoff teams, two of round
// 1's losers play in round 2 for a spot in the 5th-place game, and only `p` tells place games from title games. So a
// game of yours after a title loss is one, whatever Sleeper leaves out. null for a title game or a marked place game, else
// { place }: the place its winner goes on to play for, or null when the bracket has no link to it.
export function losersGame(bracket, game, rosterId) {
    if (!game || Number(game.p) >= 1) return null;
    const list = Array.isArray(bracket) ? bracket.filter(Boolean) : [];
    if (!list.some(g => !(Number(g.p) > 1) && Number(g.r) < Number(game.r) && g.l != null && g.l === rosterId)) return null;
    return { place: placeAhead(list, game) };
}
// The place an unmarked losers' game leads to: the place game Sleeper links to its winner, or, in a bracket without links, next
// round's 5th-place game.
export function placeAhead(list, game) {
    const linked = list.find(g => Number(g.p) > 1 && [g.t1_from, g.t2_from].some(f => f && f.w === game.m));
    if (linked) return Number(linked.p);
    return list.some(g => Number(g.p) === 5 && Number(g.r) === Number(game.r) + 1 && !g.t1_from && !g.t2_from) ? 5 : null;
}

// The weeks of the regular season: 1 to the week before playoff_week_start (`through` caps it at the latest week to count;
// a league with no playoff_week_start has no playoffs, so every week up to 17).
export function regularWeeks(settings, through = 18) {
    const start = Number(settings && settings.playoff_week_start) || 0;
    const last = Math.min(through, start > 0 ? start - 1 : 17);
    return Array.from({ length: Math.max(0, last) }, (_, i) => i + 1);
}

// The playoff weeks you were in a winners' bracket title match for (place games left out): [{ week, round, result: 'W' | 'L' | null }], earliest first.
// bracket: Sleeper's list [{ r, m, t1, t2, w, l }] (roster ids; w / l null until played). Weeks past `through` aren't
// counted (not played yet). done: your last match is decided (you won the final, or lost out).
export function playoffWeeks({ settings, bracket, rosterId, through = 18 }) {
    const list = Array.isArray(bracket) ? bracket.filter(x => x && Number(x.r) >= 1) : [];
    const rounds = list.reduce((m, x) => Math.max(m, Number(x.r)), 0);
    // A 3rd- or 5th-place game (p: 3 / p: 5) can't win the title, so it isn't a playoff week here (S64, the owner's
    // choice): a team that lost its semifinal is done then, as on the Scoreboard.
    const mine = list.filter(x => (x.t1 === rosterId || x.t2 === rosterId) && !(Number(x.p) > 1) && !losersGame(list, x, rosterId)).sort((a, b) => a.r - b.r);
    const weeks = [];
    mine.forEach(x => {
        const result = x.w == null ? null : (x.w === rosterId ? 'W' : 'L');
        roundWeeks(settings, Number(x.r), rounds).forEach(week => { if (week <= through) weeks.push({ week, round: Number(x.r), result }); });
    });
    const last = mine[mine.length - 1];
    return { weeks, rounds, done: !mine.length || (!!last && last.w != null && (last.w !== rosterId || Number(last.r) === rounds)) };
}

// leagues: [{ id, name, bestBall, slots, weeks: [{ week, entry (your matchup entry, auto-subs counted), margin (your
//   points minus the opponent's, or null) }] }] -- only the weeks that count for the view.
// players: { id: { name, pos, team, injured } } (every id in the entries).
// weekInput(week): { games ({ TEAM: { state } }), byeTeams, verdict ({ points }) or null } for that week.
// Returns { leagueCount, weekCount, mvps, lvps, boomOrBust (boomed and busted in at least boomBustMin weeks each, within 2:1), mostStarted, costly, scale, final }: each player row is { id, name, pos,
// team, booms, boomWeeks, boomLeagues, busts, bustWeeks, bustLeagues, leagues (per league: boomWeeks, bustWeeks lists), own (league-weeks rostered), weeksRostered, started (league-weeks), pts (his points where
// you started him) }; costly: [{ week, league, bench, starter, gap, margin }].
export function buildSeasonRecap({ leagues = [], players = {}, lines, weekInput = () => ({}) } = {}) {
    const weeks = [...new Set(leagues.flatMap(l => (l.weeks || []).filter(w => w && w.entry).map(w => w.week)))].sort((a, b) => a - b);
    const byId = new Map();
    const costly = [];
    const decisive = [];
    const lineSet = normalizeLines(lines);
    let verdicts = 0;
    weeks.forEach(week => {
        const input = weekInput(week) || {};
        const wl = leagues.map(l => {
            const w = (l.weeks || []).find(x => x && x.week === week && x.entry);
            return w ? { id: l.id, name: l.name, bestBall: !!l.bestBall, slots: l.slots || null, entry: w.entry, margin: w.margin } : null;
        }).filter(Boolean);
        const rc = buildPlayerRecap({ leagues: wl, players, games: input.games || {}, byeTeams: input.byeTeams || [], lines, verdict: input.verdict || null });
        if (rc.scale) verdicts++;
        rc.rows.forEach(r => {
            const g = byId.get(r.id) || { id: r.id, name: r.name, pos: r.pos, team: r.team, booms: 0, boomWeeks: 0, busts: 0, own: 0, started: 0, pts: 0, added: 0, best: null, weeks: new Set(), startedWeeks: new Set(), bustWeekList: [], byLeague: new Map() };
            g.own += r.own;
            g.started += r.started;
            g.weeks.add(week);
            if (r.started) g.startedWeeks.add(week);
            g.pts += r.leagues.filter(x => x.started).reduce((s, x) => s + x.points, 0);
            // His best game in a lineup of yours: the verdict's points, else his best league score where you started him.
            if (r.started) {
                const top = r.ref != null ? r.ref : Math.max(...r.leagues.filter(x => x.started).map(x => x.points));
                if (!g.best || top > g.best.points) g.best = { points: round1(top), week };
            }
            // Points added: his points above a typical start for his position (halfway between its Bust and Boom lines), for
            // every league where you started him: what he did to your teams, up or down.
            if (r.started) {
                const mid = (lineSet[r.pos].boom + lineSet[r.pos].bust) / 2;
                const value = r.ref != null ? r.ref : r.leagues.filter(x => x.started).reduce((t, x) => t + x.points, 0) / r.started;
                g.added += (value - mid) * r.started;
            }
            g.booms += r.startedBoomed;
            if (r.startedBoomed) g.boomWeeks++;
            if (r.state === 'post') g.busts += r.startedBusted;
            // Per league (the drill-down): which weeks he boomed and busted there while you started him.
            const line = lineSet[r.pos];
            r.leagues.forEach(x => {
                const d = g.byLeague.get(x.id) || { id: x.id, name: x.name, own: 0, started: 0, boomWeeks: [], bustWeeks: [], pts: 0 };
                d.own++;
                if (x.started) {
                    d.started++;
                    d.pts += x.points;
                    if (r.ref != null ? r.ref >= line.boom : x.points >= line.boom) d.boomWeeks.push(week);
                    else if (r.state === 'post' && (r.ref != null ? r.ref < line.bust : x.points < line.bust)) d.bustWeeks.push(week);
                }
                g.byLeague.set(x.id, d);
            });
            if (r.state === 'post' && r.startedBusted) g.bustWeekList.push(week);
            byId.set(r.id, g);
        });
        // Decisive starts: in a game you won, the starter whose points above a typical start (his position's midpoint) beat
        // the winning margin: without that edge the game was lost. One per win, the biggest edge.
        wl.forEach(l => {
            if (typeof l.margin !== 'number' || l.margin <= 0) return;
            let top = null;
            rc.rows.forEach(r => {
                const x = r.leagues.find(y => y.id === l.id && y.started);
                if (!x) return;
                const edge = x.points - (lineSet[r.pos].boom + lineSet[r.pos].bust) / 2;
                if (!top || edge > top.edge) top = { edge, r, x };
            });
            if (top && top.edge > l.margin) decisive.push({ week, league: { id: l.id, name: l.name }, player: { id: top.r.id, name: top.r.name, pos: top.r.pos }, points: round1(top.x.points), edge: round1(top.edge), margin: round1(l.margin) });
        });
        rc.worstBenchings.forEach(b => {
            const l = wl.find(x => x.id === b.league.id);
            if (l && typeof l.margin === 'number' && l.margin < 0 && b.gap > -l.margin) costly.push({ week, league: b.league, bench: b.bench, starter: b.starter, gap: b.gap, margin: round1(l.margin) });
        });
    });
    const rows = [...byId.values()].map(g => {
        const leagues = [...g.byLeague.values()].map(d => ({ ...d, pts: round1(d.pts) }));
        return {
            ...g, pts: round1(g.pts), avgPts: g.started ? round1(g.pts / g.started) : null, added: round1(g.added), weeksRostered: g.weeks.size, weeks: undefined, startedWeeks: undefined, startedWeekCount: g.startedWeeks.size, startedLeagues: leagues.filter(d => d.started).length, byLeague: undefined, bustWeekList: undefined,
            bustWeeks: g.bustWeekList.length, leagues: leagues.sort((a, b) => b.boomWeeks.length - a.boomWeeks.length || b.bustWeeks.length - a.bustWeeks.length || b.started - a.started || a.name.localeCompare(b.name)),
            boomLeagues: leagues.filter(d => d.boomWeeks.length).length, bustLeagues: leagues.filter(d => d.bustWeeks.length).length,
        };
    });
    const min = boomBustMin(weeks.length);
    const isBoomBust = (r) => min != null && r.boomWeeks >= min && r.bustWeeks >= min && Math.max(r.boomWeeks, r.bustWeeks) <= BOOM_BUST_RATIO * Math.min(r.boomWeeks, r.bustWeeks);
    const boomOrBust = rows.filter(isBoomBust)
        .sort((a, b) => (b.booms + b.busts) - (a.booms + a.busts) || (b.boomWeeks + b.bustWeeks) - (a.boomWeeks + a.bustWeeks) || a.name.localeCompare(b.name));
    const listed = minListed(weeks.length);
    // Ranked by points added (round 7, owner: the players who moved YOUR results most, in your lineups and leagues).
    const byAdded = (a, b) => b.added - a.added || b.boomWeeks - a.boomWeeks || a.name.localeCompare(b.name);
    const mvps = rows.filter(r => r.added > 0 && r.boomWeeks >= listed && !isBoomBust(r)).sort(byAdded);
    const lvps = rows.filter(r => r.added < 0 && r.bustWeeks >= listed && !isBoomBust(r))
        .sort((a, b) => a.added - b.added || b.bustWeeks - a.bustWeeks || a.name.localeCompare(b.name));
    const rockMin = min == null ? 2 : Math.ceil(weeks.length * ROCK_START_SHARE);
    const rocks = rows.filter(r => r.added > 0 && r.boomWeeks < listed && !isBoomBust(r) && r.startedWeekCount >= rockMin
        && r.bustWeeks <= Math.floor(ROCK_BUST_SHARE * r.startedWeekCount)).sort(byAdded);
    const mostStarted = rows.filter(r => r.started > 0)
        .sort((a, b) => b.started - a.started || b.pts - a.pts || a.name.localeCompare(b.name));
    // The biggest boom: the best single game by a player who boomed (his points, and the week).
    const biggestBoom = rows.filter(r => r.booms > 0 && r.best).sort((a, b) => b.best.points - a.best.points || a.best.week - b.best.week)[0] || null;
    costly.sort((a, b) => b.gap - a.gap || a.week - b.week);
    decisive.sort((a, b) => b.edge - a.edge || a.week - b.week);
    return {
        leagueCount: leagues.filter(l => (l.weeks || []).some(w => w && w.entry)).length, weekCount: weeks.length,
        mvps, lvps, rocks, boomOrBust, boomBustMin: min, mostStarted, costly, decisive,
        biggestBoom: biggestBoom && { id: biggestBoom.id, name: biggestBoom.name, pos: biggestBoom.pos, points: biggestBoom.best.points, week: biggestBoom.best.week },
        scale: verdicts ? normalizeLines(lines).scale : null,
    };
}
