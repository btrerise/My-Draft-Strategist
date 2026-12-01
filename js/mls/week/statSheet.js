// A player's stat sheet (improvements S57, the owner's choice): tap the points on a Lineup row to see how he got there. The
// sheet (js/shared/ui/sheet.js) shows his points this week with the box score by part, then his last three games played,
// each with its line and points. Points are the league's own: this week's from the matchup the Scoreboard and the Lineup
// tab load, an earlier week's from that week's matchups (small), else Sleeper's total for the league's format from the
// stats. This week's stats come from the Scoreboard's week stats (week/thisWeek.js), so the sheet says when they were
// loaded and has its own Refresh (the Scoreboard's, never a timer; not once his game is final). The earlier weeks are Sleeper's same per-week
// endpoint, a finished week kept in IndexedDB for good (getPastWeekStats), loaded newest first as the sheet opens and
// stopping at three. A week that doesn't load leaves its games out: no toast, no error. A bye week or one he didn't play
// is skipped.
import { escapeHtml } from '../../shared/html.js';
import { getSleeperMatchups } from '../../shared/api/sleeper.js';
import { getPastWeekStats } from '../../shared/api/sleeperStats.js';
import { getByeWeek } from '../../shared/data/byes.js';
import { openSheet } from '../../shared/ui/sheet.js';
import { State } from '../state.js';
import { getActiveLeague } from '../helpers.js';
import { getLeagueScoringKey } from '../lineup/gameInfo.js';
import { earlierGames } from './statLine.js';
import { REFRESH_ICON, lineupStatLine, refreshThisWeek, weekLoadedAt, weekStatsFor } from './thisWeek.js';

const parts = (line) => line.split(' · ');
const segs = (line, sep) => parts(line).map(t => `<span class="mls-stat-seg">${escapeHtml(t)}</span>`).join(sep);
const clock = (ms) => new Date(ms).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

function findPlayer(id) {
    const leagueId = State.activeLeagueId;
    const all = [...(State.manualStartersMap[leagueId] || []).map(s => s.player).filter(Boolean), ...(State.manualBenchMap[leagueId] || [])];
    return all.find(p => String(p.id) === String(id)) || null;
}

const gameRow = (g) => `<li class="mls-sg"><span class="mls-sg-wk">Wk ${g.week}</span><span class="mls-sg-line">${segs(g.line, '<br>')}</span>${g.points == null ? '' : `<span class="mls-sg-pts">${g.points.toFixed(1)}<small>pts</small></span>`}</li>`;

// His points this week on this league's scoring: the league's own when this week's matchup is loaded, else Sleeper's total
// for its format from the stats; null without either.
function pointsNow(p, league, week) {
    const key = league ? getLeagueScoringKey(league) : 'pts_half_ppr';
    const actual = league && State.lineupActualPoints[league.leagueId];
    const own = actual && actual.week === week && actual.points ? actual.points[p.id] : undefined;
    if (typeof own === 'number') return own;
    const mine = (weekStatsFor(week) || {})[p.id];
    return mine && typeof mine[key] === 'number' ? mine[key] : null;
}

// data-action="openStatSheet" (js/mls/main.js), on the points button of a Lineup row.
export function openStatSheet(opener) {
    const p = opener && findPlayer(opener.dataset.id);
    if (!p || !lineupStatLine(p)) return Promise.resolve();
    const week = State.currentNflWeek, season = State.currentNflSeason;
    const league = getActiveLeague();
    const key = league ? getLeagueScoringKey(league) : 'pts_half_ppr';
    const listId = `mlsStatGames-${p.id}`;
    let earlier = []; // the earlier games once loaded, kept across a Refresh's redraw

    // This week's part: the box score with his points beside it (one row, like an earlier game's), and when it was loaded.
    const nowHTML = () => {
        const line = lineupStatLine(p);
        const g = State.gamesByTeam[p.team] || {};
        const state = g.state === 'in' ? 'Live' : g.state === 'post' ? 'Final' : '';
        const pts = pointsNow(p, league, week);
        const at = weekLoadedAt(week);
        return `<div class="mls-details-head"><span class="mls-plain-pos pos-text-${escapeHtml(String(p.pos).toLowerCase())}">${escapeHtml(p.pos)}</span> <span class="badge">${escapeHtml(p.team)}</span>${state ? ` <span class="mls-details-bye">${state}${g.opp ? ` · ${g.home ? 'vs' : '@'} ${escapeHtml(g.opp)}` : ''}</span>` : ''}</div>
    <div class="mls-statsheet-hrow"><h3 class="mls-statsheet-h">This week</h3>
        <span class="mls-statsheet-fresh">${at ? `<span class="mls-statsheet-asof">as of ${escapeHtml(clock(at))}</span>` : ''}${state === 'Final' ? '' : `<button type="button" class="btn-bare mls-statsheet-refresh" data-refresh aria-label="Refresh this week's stats">${REFRESH_ICON(false)}<span>Refresh</span></button>`}</span></div>
    <div class="mls-statsheet-now"><span class="mls-statsheet-lines">${line ? segs(line, '<br>') : '<span class="mls-statsheet-none">No stats yet.</span>'}</span>${pts == null ? '' : `<span class="mls-statsheet-pts">${pts.toFixed(1)}<small>${state === 'Live' ? 'so far' : 'pts'}</small></span>`}</div>`;
    };
    const earlierHTML = () => (earlier.length
        ? `<h3 class="mls-statsheet-h">Earlier games</h3><ul class="mls-statsheet-games">${earlier.map(gameRow).join('')}</ul>` : '');
    const body = `<div class="mls-statsheet"><div data-now aria-live="polite">${nowHTML()}</div><div id="${listId}" data-earlier></div></div>`;
    const closed = openSheet({ title: p.name, body, opener, className: 'mls-details-sheet mls-statsheet-sheet' });

    const live = () => document.getElementById(listId);
    const root = () => (live() ? live().parentElement : null);
    const redrawNow = () => { const r = root(); if (r) r.querySelector('[data-now]').innerHTML = nowHTML(); };
    // Refresh: the Scoreboard's own, forced (matchups and week stats together), then this week's part is drawn again.
    document.querySelector('.mls-statsheet-sheet .sheet-body')?.addEventListener('click', async (e) => {
        const btn = e.target.closest('[data-refresh]');
        if (!btn || btn.disabled) return;
        btn.disabled = true;
        btn.setAttribute('aria-busy', 'true');
        btn.querySelector('svg').classList.add('sync-spinner');
        try { await refreshThisWeek({ force: true }); } catch (err) { /* the stats stay as they were */ }
        redrawNow();
        // The block was drawn again, so the button is a new one: focus goes back to it (none once his game is final).
        const again = root() && root().querySelector('[data-refresh]');
        if (again) again.focus({ preventScroll: true });
    });

    // An earlier week's points in this league's own scoring: its matchups that week (small), your roster's entry.
    const pointsFor = async (w) => {
        if (!league || !league.leagueId || league.rosterId == null) return null;
        try {
            const mine = (await getSleeperMatchups(league.leagueId, w)).find(m => m.roster_id === league.rosterId);
            const v = mine && mine.players_points ? mine.players_points[p.id] : undefined;
            return typeof v === 'number' ? v : null;
        } catch (e) { return null; }
    };
    earlierGames(p, { season, week, key, pointsFor, load: getPastWeekStats, byeWeek: getByeWeek(p.team, season), isOpen: () => !!live() })
        .then(games => {
            if (!live() || !games.length) return;
            earlier = games;
            live().innerHTML = earlierHTML();
        })
        .catch(() => { /* leave the earlier games out */ });
    return closed;
}
