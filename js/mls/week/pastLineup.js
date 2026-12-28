// --- THE LINEUP TAB FOR A PAST WEEK (improvements S41) ---
// Since S28 the Scoreboard steps back to earlier weeks, but the Lineup tab only knew this week, so a past week's tiles
// opened nothing. Now a past week's tile opens that league's lineup as it was, and the Lineup tab has a ‹ beside its
// matchup strip (owner's choice: both ways in) that steps back a week at a time:
//     ‹  Week 6 · final  ›        Back to week 14
//     [W] vs tbuckler93   132.4–118.0   +14.4
//     Starters: each slot, the player Sleeper had there and his points (your auto-sub's, F32, when one counted)
//     Bench: everyone else on the roster that week, most points first
// Read-only (owner's choice: Sleeper's lineup only, no optimizer): no locks, swaps or Optimize, and nothing saved. The
// rest of the Lineup tab (this week) is hidden while it shows; leaving the tab or "Back to week 14" returns to this week.
// An earlier season's tile (S63) opens the same card on that season's league (leagues/pastSeasonData.js), under its year.
// Data: the matchups the Scoreboard loaded for that week, else fetched for this league (week/thisWeek.js, loadLeagueWeek).
import { playerNameHTML } from '../../shared/ui/playerCard.js';
import { escapeHtml } from '../../shared/html.js';
import { State } from '../state.js';
import { getActiveLeague } from '../helpers.js';
import { leagueIdIn } from '../leagues/pastSeasons.js';
import { lastWeekOf, pastSeason } from '../leagues/pastSeasonData.js';
import { slotDisplayName } from '../constants.js';
import { autoSubBadgeMarkup, autoSubForMarkup, weekResultMarkup } from '../badges.js';
import { playerHeadshotHTML } from '../lineup/headshots.js';
import { ordinal } from './scoreboard.js';
import { NEXT_ICON, PREV_ICON, leagueWeekLoaded, loadLeagueWeek, pastWeekModel } from './thisWeek.js';

// The week shown (null: this week) and its season (null: this season), in memory only. failed: `${leagueId}|${week}` whose matchups didn't load.
// left: a league you've left (S78), shown while the header stays on the league it was on (over).
const past = { week: null, season: null, left: null, over: null, failed: new Set() };
export const lineupPastWeek = () => past.week;

const isSleeperLeague = (l) => !!l && !!l.leagueId && !/^(manual|handoff)_/.test(l.leagueId) && l.rosterId != null;
// The weeks a league can step back to: 1 to the one before the app's current week.
const canGoBack = (l) => isSleeperLeague(l) && State.currentNflWeek != null && State.currentNflWeek > 1;

// The league whose lineup shows: the active one, or in an earlier season that league as it was then (undefined when you
// switched to one that wasn't there yet).
const shownLeague = () => {
    const l = getActiveLeague();
    if (past.left) return pastSeason(past.season)?.leagues.find(x => x.currentId === past.left);
    return past.season == null || !l ? l : pastSeason(past.season)?.leagues.find(x => x.leagueId === leagueIdIn(l, past.season));
};

// Sleeper's slot names as the Lineup tab's slot badges spell them (SLOT_POSITIONS, constants.js).
const SLOT_TYPES = { SUPER_FLEX: 'SFLEX', REC_FLEX: 'WRTE', WRRB_FLEX: 'WRRB' };
const slotTypeOf = (slot, pos) => (slot ? (SLOT_TYPES[slot] || slot) : (pos || null));
const fmt = (n) => (Number(n) || 0).toFixed(1);
const signed = (n) => n > 0 ? `+${fmt(n)}` : (n < 0 ? `−${fmt(-n)}` : '0.0');

// Choose the week (null or this week: back to this week). Anything outside 1 to last week is this week.
// season: an earlier one's week (S63). left: the id of a league you've left (S78).
export function setLineupWeek(week, season = null, left = null) {
    past.season = week != null && season && pastSeason(season) ? Number(season) : null;
    past.left = past.season != null ? left : null;
    past.over = State.activeLeagueId;
    if (past.season != null) { past.week = Math.min(Math.max(1, week), lastWeekOf(season)); renderPastLineup(); return; }
    const live = State.currentNflWeek;
    past.week = week != null && live != null && week >= 1 && week < live && canGoBack(getActiveLeague()) ? week : null;
    renderPastLineup();
}
// ‹ and › (the ‹ beside this week's strip, and both around a past week's title). › from last week returns to this week.
export function stepLineupWeek(step) {
    if (past.season != null) { setLineupWeek(past.week + step, past.season, past.left); announce(); focusStep(step); return; }
    const live = State.currentNflWeek;
    if (live == null) return;
    const next = (past.week ?? live) + step;
    if (next < 1 || next > live) return;
    setLineupWeek(next === live ? null : next);
    announce();
    focusStep(step);
}
export function lineupThisWeek() {
    setLineupWeek(null);
    announce();
    document.getElementById('lineupPrevWeek')?.focus();
}
// Another tab was shown (nav.js): the Lineup tab opens on this week next time.
export function leaveLineupWeek() {
    if (past.week == null) return;
    past.week = null;
    past.season = null;
    past.left = null;
    renderPastLineup();
}
export function retryLineupWeek() {
    const l = shownLeague();
    if (l && past.week != null) past.failed.delete(`${l.leagueId}|${past.week}`);
    renderPastLineup();
}

function focusStep(step) {
    const btn = (dir) => document.querySelector(`#lineupPastWeek .mls-week-step[data-step="${dir}"]`);
    if (past.week == null) { document.getElementById('lineupPrevWeek')?.focus(); return; }
    const keep = btn(step);
    (keep && !keep.disabled ? keep : btn(-step))?.focus();
}
function announce() {
    const el = document.getElementById('lineupWeekAnnouncer');
    if (el) el.textContent = past.week != null ? `${past.season != null ? `${past.season} week` : 'Week'} ${past.week} lineup, final` : `Week ${State.currentNflWeek} lineup`;
}

// "‹ Last week's lineup" under this week's strip (round 4; a bare ‹ beside it before): shown in a Sleeper league once Sleeper's week is known (past week 1); CSS hides it with
// the strip. Also called whenever the strip is drawn (week/thisWeek.js), which is after Sleeper's week arrives: the
// Lineup tab's own draw can come before it (owner's report, S41 round 2: the ‹ only appeared after a Scoreboard tile).
export function syncLineupPrevWeek() {
    const prev = document.getElementById('lineupPrevWeek');
    if (!prev) return;
    const on = canGoBack(getActiveLeague());
    prev.hidden = !on;
    // The strip keeps room for it at the end of its last line (round 6).
    prev.parentElement?.classList.toggle('has-prev', on);
    if (on) prev.setAttribute('aria-label', `Last week's lineup (week ${State.currentNflWeek - 1})`);
}

// Draws the Lineup tab's week: the ‹ beside this week's strip, or the past week's card in place of the tab's sections.
// Called by renderLineupUI (so a league switch redraws it) and whenever the week changes.
export function renderPastLineup() {
    const tab = document.getElementById('lineupTab');
    const card = document.getElementById('lineupPastWeek');
    if (!tab || !card) return;
    if (past.season == null && !canGoBack(getActiveLeague())) past.week = null;
    if (past.over !== State.activeLeagueId) past.left = null; // another league picked in the header
    const l = shownLeague(), season = past.season;
    syncLineupPrevWeek();
    const week = past.week;
    tab.classList.toggle('is-past-week', week != null);
    card.hidden = week == null;
    if (week == null) { card.innerHTML = ''; return; }

    const key = l && `${l.leagueId}|${week}`;
    let body;
    if (!l) {
        body = `<p class="mls-past-note">You weren't in this league in ${season}. Pick another league, or go back to this week.</p>`;
    } else if (past.failed.has(key)) {
        body = `<p class="mls-past-note">Week ${week}'s lineup didn't load from Sleeper.</p>
            <button type="button" class="btn btn-secondary mls-btn-sm" data-action="retryLineupWeek">Try again</button>`;
    } else if (!leagueWeekLoaded(l, week)) {
        body = `<p class="mls-past-note" role="status">Loading week ${week}&hellip;</p>`;
        loadLeagueWeek(l, week).catch(() => { past.failed.add(key); }).then(() => {
            const now = shownLeague();
            if (past.week === week && now && now.leagueId === l.leagueId) renderPastLineup();
        });
    } else {
        body = pastBodyHTML(pastWeekModel(l, week), week, season);
    }
    const step = (dir, label, icon) => {
        const off = dir < 0 ? week <= 1 : season != null && week >= lastWeekOf(season);
        return `<button type="button" class="btn-bare mls-week-step" data-action="stepLineupWeek" data-step="${dir}" aria-label="${label}"${off ? ' disabled' : ''}>${icon}</button>`;
    };
    // A redraw (the week arriving, a league switch) keeps focus on the arrow or link that had it.
    const had = document.activeElement && card.contains(document.activeElement) ? document.activeElement : null;
    const refocus = had ? (had.dataset.step ? `.mls-week-step[data-step="${had.dataset.step}"]` : had.dataset.action ? `[data-action="${had.dataset.action}"]` : null) : null;
    card.innerHTML = `<header class="mls-past-head">
            <span class="mls-week-nav">${step(-1, 'Previous week', PREV_ICON)}<h3 class="mls-week-title">${season != null ? `${season} ` : ''}Week ${week} · final</h3>${step(1, 'Next week', NEXT_ICON)}</span>
            <button type="button" class="btn-bare mls-week-back" data-action="lineupThisWeek">${season != null || State.currentNflWeek == null ? 'Back to this week' : `Back to week ${State.currentNflWeek}`}</button>
        </header>
        <div class="mls-past-body">${past.left && l ? `<p class="mls-past-league">${escapeHtml(l.name)}</p>` : ''}${body}</div>`;
    if (refocus) { const el = card.querySelector(refocus); if (el && !el.disabled) el.focus(); }
}

function pastBodyHTML(m, week, season) {
    if (!m) return '';
    if (m.kind === 'empty') return `<p class="mls-past-note">No matchups in week ${week}${season != null ? '.' : ": the league hadn't started yet."}</p>`;
    if (m.kind === 'missing') return `<p class="mls-past-note">Your team wasn't found in week ${week}'s matchups.</p>`;
    let line;
    if (m.kind === 'h2h') {
        line = `${weekResultMarkup(m.result)}<span class="mls-strip-opp">vs ${escapeHtml(m.oppName)}</span>`
            + `<span class="mls-strip-score"><strong>${fmt(m.points)}</strong>&ndash;${fmt(m.oppPoints)}</span>`
            + `<span class="mls-week-margin${m.margin < 0 ? ' is-behind' : ''}">${signed(m.margin)}</span>`
            + (m.median ? `<span class="mls-strip-status">Median: ${m.median.above ? 'W' : 'L'} (${ordinal(m.median.rank)} of ${m.median.of})</span>` : '');
    } else if (m.kind === 'guillotine') {
        const g = m.place;
        line = `<span class="mls-strip-opp">Guillotine</span><span class="mls-strip-score"><strong>${fmt(m.points)}</strong>${g ? ` · ${ordinal(g.rank)} of ${g.of} alive` : ''}</span>`
            + (g ? `<span class="mls-week-margin${g.cushion < 0 ? ' is-behind' : ''}">${signed(g.cushion)}</span>` : '');
    } else {
        line = `<span class="mls-strip-opp">No opponent this week</span><span class="mls-strip-score"><strong>${fmt(m.points)}</strong></span>`;
    }
    if (m.bestBall) line += `<span class="mls-strip-status">Best Ball</span>`;
    if (m.autoSubs) line += ` ${autoSubBadgeMarkup({ text: 'Counts your auto-sub' })}`;
    const rows = (list) => list.join('');
    const starters = m.starters.map(s => (s.player ? rowHTML(s.player, slotTypeOf(s.slot, s.player.pos), s.sub) : emptyRowHTML(slotTypeOf(s.slot, null))));
    const bench = m.bench.map(p => rowHTML(p, 'BN', null));
    // "Best possible: 131.2 · 13.2 left on the bench", or that you started it (round 4).
    const best = m.best ? (m.best.left >= 0.1
        ? `<p class="mls-past-best">Best possible: <strong>${fmt(m.best.points)}</strong> · ${fmt(m.best.left)} left on the bench</p>`
        : `<p class="mls-past-best">You started your best possible lineup.</p>`) : '';
    return `<p class="mls-past-line">${line}</p>${best}
        <p class="mls-past-note">As Sleeper had it · read-only</p>
        <div class="mls-past-cols">
            <div><h4 class="mls-past-group">Starters</h4><ul class="mls-past-rows" aria-label="Starters">${rows(starters)}</ul></div>
            ${bench.length ? `<div><h4 class="mls-past-group">Bench</h4><ul class="mls-past-rows" aria-label="Bench">${rows(bench)}</ul></div>` : ''}
        </div>`;
}

function rowHTML(p, slotType, sub) {
    const pos = String(p.pos || '').toLowerCase();
    // A starter you named an auto-sub for (F32): his slot counts the sub's points, as Sleeper's app scores it.
    const subLine = sub ? `<div class="mls-past-sub">${autoSubBadgeMarkup({ text: `${sub.name} for ${p.name}` })} ${escapeHtml(sub.name)} played for him: ${fmt(sub.points)}</div>` : '';
    const forLine = p.subFor ? autoSubForMarkup(p.subFor) : '';
    const points = sub ? sub.points : p.points;
    return `<li class="lineup-slot mls-past-row${p.subFor ? ' is-subbed-in' : ''}">
        <div class="mls-player-row-info">
            <span class="mls-row-lead"><span class="slot-badge slot-${escapeHtml(slotType)}">${escapeHtml(slotDisplayName(slotType))}</span>${playerHeadshotHTML(p)}</span>
            <div class="mls-player-row-text">
                <div class="mls-row-name-line"><div class="player-name-wrap">${playerNameHTML(p)}</div></div>
                <div class="mls-player-row-meta"><span class="mls-plain-pos pos-text-${escapeHtml(pos)}">${escapeHtml(p.pos || '')}</span>${p.team ? ` <span class="badge">${escapeHtml(p.team)}</span>` : ''}</div>
                ${subLine}${forLine}
            </div>
        </div>
        <div class="mls-past-pts"><span class="mls-past-pts-main">${fmt(points)}</span>${p.statLine && !sub ? `<span class="mls-stat-line">${escapeHtml(p.statLine)}</span>` : ''}</div>
    </li>`;
}
// An empty slot: its slot, or "—" when the league's saved slots don't match that week (its settings changed since).
const emptyRowHTML = (slotType) => `<li class="lineup-slot empty mls-past-row">
        <span class="mls-row-lead">${slotType ? `<span class="slot-badge slot-${escapeHtml(slotType)}">${escapeHtml(slotDisplayName(slotType))}</span>` : '<span class="slot-badge" aria-label="Unknown slot">&mdash;</span>'}</span>
        <div style="color:var(--text-muted); font-style:italic;">[ Empty slot ]</div>
    </li>`;
