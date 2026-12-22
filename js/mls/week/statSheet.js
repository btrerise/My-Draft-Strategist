// A player's stat sheet (improvements S57, the owner's choice): tap the points on a Lineup row to see how he got there. The
// sheet (js/shared/ui/sheet.js) shows his points this week with the box score by part, then his last three games played,
// each with its line and points. Points are the league's own: this week's from the matchup the Scoreboard and the Lineup
// tab load, an earlier week's from that week's matchups (small), else Sleeper's total for the league's format from the
// stats. This week's stats come from the Scoreboard's week stats (week/thisWeek.js), so the sheet says when they were
// loaded and has its own Refresh (the Scoreboard's, never a timer; not once his game is final). The earlier weeks are Sleeper's same per-week
// endpoint, a finished week kept in IndexedDB for good (getPastWeekStats), loaded newest first as the sheet opens and
// stopping at three. A week that doesn't load leaves its games out: no toast, no error. A bye week or one he didn't play
// is skipped. Every player Sleeper knows has a sheet (F47, hasStatSheet): before his game it says when he kicks off, on a
// bye or with no team that there's no game, and with no earlier games a short line says so.
import { escapeHtml } from '../../shared/html.js';
import { getSleeperMatchups } from '../../shared/api/sleeper.js';
import { getPastWeekStats } from '../../shared/api/sleeperStats.js';
import { getByeWeek } from '../../shared/data/byes.js';
import { openSheet } from '../../shared/ui/sheet.js';
import { State } from '../state.js';
import { getActiveLeague } from '../helpers.js';
import { getLeagueScoringKey, getLineupProjection, hasKickedOff } from '../lineup/gameInfo.js';
import { LOOKBACK_WEEKS, earlierGames } from './statLine.js';
import { REFRESH_ICON, autoSubOffer, hasStatSheet, lineupStatLine, refreshThisWeek, renderThisWeek, weekLoadedAt, weekStatsFor } from './thisWeek.js';
import { setAutoSub } from './autoSubs.js';
import { schedulePlayoffOdds } from '../sim/playoffOdds.js';
import { renderLineupUI } from '../main.js';

const parts = (line) => line.split(' · ');
const segs = (line, sep) => parts(line).map(t => `<span class="mls-stat-seg">${escapeHtml(t)}</span>`).join(sep);
const clock = (ms) => new Date(ms).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

function findPlayer(id) {
    const leagueId = State.activeLeagueId;
    const all = [...(State.manualStartersMap[leagueId] || []).map(s => s.player).filter(Boolean), ...(State.manualBenchMap[leagueId] || [])];
    return all.find(p => String(p.id) === String(id)) || null;
}

const gameRow = (g) => `<li class="mls-sg"><span class="mls-sg-wk">Wk ${g.week}</span><span class="mls-sg-line">${segs(g.line, '<br>')}</span>${g.points == null ? '' : `<span class="mls-sg-pts">${g.points.toFixed(1)}<small>pts</small></span>`}</li>`;

// "Kicks off Sunday at 1:00 PM, against CHI." (against: ", at CHI", ", against CHI" or ''); '' without a kickoff time.
// Also the kickoff's line in the row's details (render/lineupDetails.js).
export function kicksOffText(team, against) {
    const when = new Date(State.gameTimesByTeam[team] || NaN);
    if (isNaN(when.getTime())) return '';
    return `Kicks off ${when.toLocaleDateString('en-US', { weekday: 'long' })} at ${when.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}${against}.`;
}
// A league's matchups in a finished week, asked for once a visit: every player's sheet reads his points from the same ones.
const pastMatchups = new Map();
function pastMatchupsOf(leagueId, week) {
    const k = `${leagueId}|${week}`;
    if (!pastMatchups.has(k)) {
        const asked = getSleeperMatchups(leagueId, week);
        pastMatchups.set(k, asked);
        asked.catch(() => pastMatchups.delete(k));
    }
    return pastMatchups.get(k);
}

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

// --- Auto-sub (improvements F32) ---
// For one of your Sleeper starters with an injury tag (or who's out) in a league with auto-subs: pick the auto-sub you
// set in Sleeper, and the Scoreboard counts him once the starter is out (autoSubOffer, week/thisWeek.js; the rules in
// week/autoSubs.js). One radio list: None and the bench players who fit his slot.
function autoSubHTML(p, offer) {
    if (!offer) return '';
    const byId = new Map(offer.candidates.map(c => [c.id, c]));
    const pick = offer.pick && byId.get(offer.pick);
    const others = Object.keys(offer.picks).filter(k => k !== offer.starterId);
    const full = !offer.pick && others.length >= offer.max;
    const him = escapeHtml(p.name);
    let status;
    if (offer.pick && !pick) status = 'The player you named is no longer on your bench, so nothing is counted.';
    else if (pick && pick.starting && offer.status !== 'played') status = `<strong>Not counted yet:</strong> when the app last checked Sleeper, ${escapeHtml(pick.name)} was still in your lineup there. He counts once he's on your bench and ${him} is out.`;
    else if (pick && offer.status === 'out') status = `<strong>Counted:</strong> the Scoreboard has ${escapeHtml(pick.name)}${pick.points != null ? `'s ${pick.points.toFixed(1)}` : ''} in place of ${him}.`;
    else if (pick && offer.status === 'played') status = `<strong>Not counted:</strong> ${him} played, so Sleeper keeps him in.`;
    else if (pick) status = `Counts once ${him} is ruled out, or his game ends without him. If he plays, nothing changes.`;
    else if (full) status = `Your league allows ${offer.max} auto-sub${offer.max === 1 ? '' : 's'} a week, and you've named ${others.length === 1 ? 'one' : 'them'} for another starter. Clear ${others.length === 1 ? 'it' : 'one'} there to pick one here.`;
    else status = `Sleeper swaps in the auto-sub you set there when ${him} is inactive, but the scores it shares don't show the swap. Pick the same player here and the Scoreboard counts him.`;
    const name = `mlsAutoSub-${escapeHtml(offer.starterId)}`;
    const opt = (value, label, extra, disabled) => `<label class="mls-autosub-opt${disabled ? ' is-disabled' : ''}"><input type="radio" name="${name}" value="${escapeHtml(value)}"${(offer.pick || '') === value ? ' checked' : ''}${disabled ? ' disabled' : ''}><span class="mls-autosub-name">${label}</span>${extra}</label>`;
    const rows = [opt('', 'None', '', false), ...offer.candidates.map(c => opt(c.id, escapeHtml(c.name),
        `<span class="mls-autosub-meta"><span class="mls-plain-pos pos-text-${escapeHtml(String(c.pos || '').toLowerCase())}">${escapeHtml(c.pos || '')}</span>${c.team ? ` <span class="badge">${escapeHtml(c.team)}</span>` : ''}${c.points != null && c.points !== 0 ? ` <span class="mls-autosub-pts">${c.points.toFixed(1)}</span>` : ''}</span>`, full))];
    return `<h3 class="mls-statsheet-h">Auto-sub</h3>
    <p class="mls-autosub-status">${status}</p>
    <fieldset class="mls-autosub-list"><legend class="sr-only">Your auto-sub for ${him} in Sleeper</legend>${rows.join('')}</fieldset>
    <p class="mls-autosub-note">Your opponent's auto-subs aren't counted: Sleeper doesn't share them.</p>`;
}

// The Auto-sub part for a sheet: '' when there's nothing to offer. In this sheet (every width) and the row's details
// sheet (phones: the button after his name, render/lineupDetails.js), both through statPart.
function autoSubPartHTML(p) {
    const offer = autoSubOffer(p.id);
    return offer ? `<div class="mls-autosub" data-autosub>${autoSubHTML(p, offer)}</div>` : '';
}
// Picking an auto-sub in the sheet whose body is `body`: saved for this league and week, then the Scoreboard (and the
// Lineup tab's strip) and the part drawn again, with focus back on the same choice.
// Returns a function for when the sheet has closed: a change redraws the Lineup tab (its "needs you" note for him goes)
// and focus goes back to the redrawn opener.
function wireAutoSub(body, p) {
    let changed = false;
    const afterClose = (opener) => {
        if (!changed || !document.getElementById('lineupTab')?.classList.contains('active')) return;
        const action = opener && opener.dataset.action;
        const focused = document.activeElement === opener;
        renderLineupUI();
        const again = [...document.querySelectorAll(`#lineupTab [data-action="${action}"]`)].find(b => b.dataset.id === String(p.id));
        if (again && focused) again.focus({ preventScroll: true });
    };
    if (!body) return afterClose;
    const part = () => body.querySelector('[data-autosub]');
    body.addEventListener('change', (e) => {
        const input = e.target.closest('input[name^="mlsAutoSub-"]');
        const offer = input && autoSubOffer(p.id);
        if (!offer) return;
        setAutoSub(offer.league.leagueId, offer.season, offer.week, offer.starterId, input.value || null);
        renderThisWeek();
        // The playoff chances count it too (F32).
        schedulePlayoffOdds();
        changed = true;
        if (part()) part().innerHTML = autoSubHTML(p, autoSubOffer(p.id));
        const again = part() && [...part().querySelectorAll('input[name^="mlsAutoSub-"]')].find(x => x.value === input.value);
        if (again) again.focus({ preventScroll: true });
    });
    return afterClose;
}
const redrawAutoSub = (body, p) => { const el = body && body.querySelector('[data-autosub]'); if (el) el.innerHTML = autoSubHTML(p, autoSubOffer(p.id)); };

// The stats for a sheet: this week, the earlier games and the Auto-sub part. In this sheet and, on phones, at the top of
// the sheet his name opens (render/lineupDetails.js, F47). head: more for the line under his name, before and after his
// position and team. Returns { html, start(body) }: start loads the earlier games and wires Refresh and the auto-sub once
// the sheet is open, and returns wireAutoSub's function for when it has closed.
export function statPart(p, { before = '', after = '' } = {}) {
    const week = State.currentNflWeek, season = State.currentNflSeason;
    const league = getActiveLeague();
    const key = league ? getLeagueScoringKey(league) : 'pts_half_ppr';
    const listId = `mlsStatGames-${p.id}`;
    let earlier = null; // the earlier games once loaded (null until then), kept across a Refresh's redraw
    let missed = false; // an earlier week didn't load

    // This week's part: before his game, when it kicks off and his projection; once it's on, the box score with his points
    // beside it (one row, like an earlier game's), and when it was loaded.
    const nowHTML = () => {
        const line = lineupStatLine(p);
        const g = State.gamesByTeam[p.team] || {};
        // Started: kicked off by the clock, though the scores don't say it's on (from before the kickoff, not loaded, or
        // the game was postponed). Not called Live, since it may be over.
        const noTeam = !p.team || p.team === 'FA';
        const playing = g.state === 'in';
        const on = playing || (g.state !== 'post' && !noTeam && (!!line || hasKickedOff(p)));
        const final = g.state === 'post';
        const against = g.opp ? (g.home ? `, against ${g.opp}` : `, at ${g.opp}`) : '';
        let text = '', pts = null, unit = 'pts';
        if (on || final) {
            text = !weekStatsFor(week) ? "This week's stats haven't loaded." : final ? 'No stats this week.' : 'No stats yet.';
            pts = pointsNow(p, league, week);
            if (playing) unit = 'so far';
        } else if (noTeam) {
            text = "No game: he isn't on a team.";
            if (line) pts = pointsNow(p, league, week); // cut since his game
        }
        else if (getByeWeek(p.team, season) === week) text = 'On bye this week.';
        else {
            text = kicksOffText(p.team, against) || 'No kickoff time yet.';
            pts = getLineupProjection(p.id, league);
            unit = 'proj';
        }
        const at = on || final ? weekLoadedAt(week) : null;
        const state = playing ? 'Live' : on ? 'Started' : final ? 'Final' : '';
        return `<div class="mls-details-head">${before}<span class="mls-plain-pos pos-text-${escapeHtml(String(p.pos).toLowerCase())}">${escapeHtml(p.pos)}</span> <span class="badge">${escapeHtml(p.team || 'FA')}</span>${state ? ` <span class="mls-details-bye">${state}${g.opp ? ` · ${g.home ? 'vs' : '@'} ${escapeHtml(g.opp)}` : ''}</span>` : ''}${after}</div>
    <div class="mls-statsheet-hrow"><h3 class="mls-statsheet-h">This week</h3>
        <span class="mls-statsheet-fresh">${at ? `<span class="mls-statsheet-asof">as of ${escapeHtml(clock(at))}</span>` : ''}${on ? `<button type="button" class="btn-bare mls-statsheet-refresh" data-refresh aria-label="Refresh this week's stats">${REFRESH_ICON(false)}<span>Refresh</span></button>` : ''}</span></div>
    <div class="mls-statsheet-now"><span class="mls-statsheet-lines">${line ? segs(line, '<br>') : `<span class="mls-statsheet-none">${escapeHtml(text)}</span>`}</span>${pts == null ? '' : `<span class="mls-statsheet-pts">${pts.toFixed(1)}<small>${unit}</small></span>`}</div>`;
    };
    const earlierHTML = () => {
        const note = !earlier ? 'Loading…'
            : missed ? "Earlier games didn't load."
                : week - 1 > LOOKBACK_WEEKS ? `No games in the last ${LOOKBACK_WEEKS} weeks.` : 'No earlier games this season.';
        return `<h3 class="mls-statsheet-h">Earlier games</h3>${earlier && earlier.length
            ? `<ul class="mls-statsheet-games">${earlier.map(gameRow).join('')}</ul>` : `<p class="mls-statsheet-none mls-statsheet-note">${note}</p>`}`;
    };
    const html = `<div class="mls-statsheet"><div data-now aria-live="polite">${nowHTML()}</div><div id="${listId}" data-earlier>${earlierHTML()}</div>${autoSubPartHTML(p)}</div>`;

    const live = () => document.getElementById(listId);
    const root = () => (live() ? live().parentElement : null);
    const redrawNow = () => { const r = root(); if (r) { r.querySelector('[data-now]').innerHTML = nowHTML(); redrawAutoSub(r, p); } };
    // Refresh: the Scoreboard's own, forced (matchups and week stats together), then this week's part is drawn again.
    const onRefresh = async (e) => {
        const btn = e.target.closest('[data-refresh]');
        if (!btn || btn.disabled) return;
        btn.disabled = true;
        btn.setAttribute('aria-busy', 'true');
        btn.querySelector('svg')?.replaceWith(document.createRange().createContextualFragment(REFRESH_ICON(true)));
        try { await refreshThisWeek({ force: true }); } catch (err) { /* the stats stay as they were */ }
        redrawNow();
        // The block was drawn again, so the button is a new one: focus goes back to it (none once his game is final).
        const again = root() && root().querySelector('[data-refresh]');
        if (again) again.focus({ preventScroll: true });
    };

    // An earlier week's points in this league's own scoring: its matchups that week (small), your roster's entry.
    const pointsFor = async (w) => {
        if (!league || !league.leagueId || league.rosterId == null) return null;
        try {
            const mine = (await pastMatchupsOf(league.leagueId, w)).find(m => m.roster_id === league.rosterId);
            const v = mine && mine.players_points ? mine.players_points[p.id] : undefined;
            return typeof v === 'number' ? v : null;
        } catch (e) { return null; }
    };
    const load = async (s, w) => {
        const stats = await getPastWeekStats(s, w);
        if (!stats) missed = true;
        return stats;
    };
    const start = (sheetBody) => {
        sheetBody?.addEventListener('click', onRefresh);
        loadEarlier();
        return wireAutoSub(sheetBody, p);
    };
    const loadEarlier = () => earlierGames(p, { season, week, key, pointsFor, load, byeWeek: getByeWeek(p.team, season), isOpen: () => !!live() })
        .catch(() => { missed = true; return []; })
        .then(games => {
            if (!live()) return;
            earlier = games;
            live().innerHTML = earlierHTML();
        });
    return { html, start };
}

// data-action="openStatSheet" (js/mls/main.js), on the points button of a Lineup row.
export function openStatSheet(opener) {
    const p = opener && findPlayer(opener.dataset.id);
    if (!hasStatSheet(p)) return Promise.resolve();
    const part = statPart(p);
    const closed = openSheet({ title: p.name, body: part.html, opener, className: 'mls-details-sheet mls-statsheet-sheet' });
    const afterSub = part.start([...document.querySelectorAll('.mls-statsheet-sheet .sheet-body')].pop());
    closed.then(() => afterSub(opener));
    return closed;
}
