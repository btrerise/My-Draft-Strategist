// A player's stat sheet (improvements S57, the owner's choice): tap the points on a Lineup row to see how he got there. The
// sheet (js/shared/ui/sheet.js) lists this week's box score by part, then his last three games played, each with its line
// and points on this league's scoring. This week's comes from the Scoreboard's week stats (week/thisWeek.js, so it is as
// fresh as its last load); the earlier weeks from Sleeper's same per-week endpoint, a finished week kept in IndexedDB for
// good (getPastWeekStats), loaded newest first as the sheet opens and stopping at three. A week that doesn't load leaves
// its games out: no toast, no error. A bye week or one he didn't play is skipped.
import { escapeHtml } from '../../shared/html.js';
import { getPastWeekStats } from '../../shared/api/sleeperStats.js';
import { getByeWeek } from '../../shared/data/byes.js';
import { openSheet } from '../../shared/ui/sheet.js';
import { State } from '../state.js';
import { getActiveLeague } from '../helpers.js';
import { getLeagueScoringKey } from '../lineup/gameInfo.js';
import { earlierGames } from './statLine.js';
import { lineupStatLine } from './thisWeek.js';

const parts = (line) => line.split(' · ');
const segs = (line, sep) => parts(line).map(t => `<span class="mls-stat-seg">${escapeHtml(t)}</span>`).join(sep);

function findPlayer(id) {
    const leagueId = State.activeLeagueId;
    const all = [...(State.manualStartersMap[leagueId] || []).map(s => s.player).filter(Boolean), ...(State.manualBenchMap[leagueId] || [])];
    return all.find(p => String(p.id) === String(id)) || null;
}

const gameRow = (g) => `<li class="mls-sg"><span class="mls-sg-wk">Wk ${g.week}</span><span class="mls-sg-line">${segs(g.line, ' · ')}</span>${g.points == null ? '' : `<span class="mls-sg-pts">${g.points.toFixed(1)}<small>pts</small></span>`}</li>`;

// data-action="openStatSheet" (js/mls/main.js), on the points button of a Lineup row.
export function openStatSheet(opener) {
    const p = opener && findPlayer(opener.dataset.id);
    const line = p ? lineupStatLine(p) : '';
    if (!p || !line) return Promise.resolve();
    const week = State.currentNflWeek, season = State.currentNflSeason;
    const g = State.gamesByTeam[p.team] || {};
    const state = g.state === 'in' ? 'Live' : g.state === 'post' ? 'Final' : '';
    const listId = `mlsStatGames-${p.id}`;
    const body = `<div class="mls-statsheet">
    <div class="mls-details-head"><span class="mls-plain-pos pos-text-${escapeHtml(String(p.pos).toLowerCase())}">${escapeHtml(p.pos)}</span> <span class="badge">${escapeHtml(p.team)}</span>${state ? ` <span class="mls-details-bye">${state}${g.opp ? ` · ${g.home ? 'vs' : '@'} ${escapeHtml(g.opp)}` : ''}</span>` : ''}</div>
    <h3 class="mls-statsheet-h">This week</h3>
    <p class="mls-statsheet-now">${parts(line).map(t => `<span class="mls-stat-seg">${escapeHtml(t)}</span>`).join('<br>')}</p>
    <h3 class="mls-statsheet-h" id="${listId}-h" hidden>Earlier games</h3>
    <ul class="mls-statsheet-games" id="${listId}" hidden></ul>
</div>`;
    const closed = openSheet({ title: p.name, body, opener, className: 'mls-details-sheet mls-statsheet-sheet' });
    const league = getActiveLeague();
    const live = () => document.getElementById(listId);
    earlierGames(p, { season, week, key: league ? getLeagueScoringKey(league) : 'pts_half_ppr', load: getPastWeekStats, byeWeek: getByeWeek(p.team, season), isOpen: () => !!live() })
        .then(games => {
            const list = live();
            if (!list || !games.length) return;
            list.innerHTML = games.map(gameRow).join('');
            list.hidden = false;
            document.getElementById(`${listId}-h`).hidden = false;
        })
        .catch(() => { /* leave the earlier games out */ });
    return closed;
}
