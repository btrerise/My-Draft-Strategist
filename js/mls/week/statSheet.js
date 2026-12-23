// A player's stats on his card (improvements S57, moved into the card by U3a; js/mls/playerCard.js): his points this week with
// the box score by part, then his last three games played, each with its line and points. Points are the league's own:
// this week's from the matchup the Scoreboard and the Lineup tab load, an earlier week's from that week's matchups (small),
// else Sleeper's total for the league's format from the stats. This week's stats come from the Scoreboard's week stats
// (week/thisWeek.js), so the card says when they were loaded and has its own Refresh (the Scoreboard's, never a timer; not
// once his game is final). The earlier weeks are Sleeper's same per-week endpoint, a finished week kept in IndexedDB for
// good (getPastWeekStats), loaded newest first as the card opens and stopping at three. A week that doesn't load leaves its
// games out: no toast, no error. A bye week or one he didn't play is skipped.
import { escapeHtml } from '../../shared/html.js';
import { getSleeperMatchups } from '../../shared/api/sleeper.js';
import { getPastWeekStats } from '../../shared/api/sleeperStats.js';
import { getByeWeek } from '../../shared/data/byes.js';
import { cardFoldHTML, cardHeadingHTML, updateCard } from '../../shared/ui/playerCard.js';
import { State } from '../state.js';
import { getActiveLeague } from '../helpers.js';
import { ensureLineupProjections, getLeagueScoringKey, getLineupProjection, hasKickedOff } from '../lineup/gameInfo.js';
import { earlierGames, hasBoxScore } from './statLine.js';
import { REFRESH_ICON, autoSubOffer, lineupStatLine, refreshCurrentWeek, renderThisWeek, weekLoadedAt, weekStatsFor } from './thisWeek.js';
import { setAutoSub } from './autoSubs.js';
import { schedulePlayoffOdds } from '../sim/playoffOdds.js';
import { renderLineupUI } from '../main.js';

const parts = (line) => line.split(' · ');
const segs = (line, sep) => parts(line).map(t => `<span class="mls-stat-seg">${escapeHtml(t)}</span>`).join(sep);
const clock = (ms) => new Date(ms).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

const gameRow = (g) => `<li class="mls-sg"><span class="mls-sg-wk">Wk ${g.week}</span><span class="mls-sg-line">${segs(g.line, '<br>')}</span>${g.points == null ? '' : `<span class="mls-sg-pts">${g.points.toFixed(1)}<small>pts</small></span>`}</li>`;

// "Kicks off Sunday at 1:00 PM, against CHI." (against: ", at CHI", ", against CHI" or ''); '' without a kickoff time.
// The kickoff's line under "What the badges on his row mean" (render/lineupDetails.js).
export function kicksOffText(team, against) {
    const when = new Date(State.gameTimesByTeam[team] || NaN);
    if (isNaN(when.getTime())) return '';
    return `Kicks off ${when.toLocaleDateString('en-US', { weekday: 'long' })} at ${when.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}${against}.`;
}
// "Sat 6:00 PM", in your time zone; '' without a kickoff time.
function kickoffWhen(team) {
    const when = new Date(State.gameTimesByTeam[team] || NaN);
    return isNaN(when.getTime()) ? '' : escapeHtml(when.toLocaleString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit' }));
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
    const held = actual && actual.week === week ? actual : null;
    const his = held && (held.matchups || []).find(m => m.players_points && typeof m.players_points[p.id] === 'number'); // another team's player
    const own = held && held.points && typeof held.points[p.id] === 'number' ? held.points[p.id] : his ? his.players_points[p.id] : undefined;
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
    return `<p class="mls-autosub-status">${status}</p>
    <fieldset class="mls-autosub-list"><legend class="sr-only">Your auto-sub for ${him} in Sleeper</legend>${rows.join('')}</fieldset>
    <p class="mls-autosub-note">Your opponent's auto-subs aren't counted: Sleeper doesn't share them.</p>`;
}

// The Auto-sub part of the card, folded to one line: '' when there's nothing to offer.
const autoSubNote = (offer) => { const c = offer.pick && offer.candidates.find(x => x.id === offer.pick); return c ? escapeHtml(c.name) : offer.pick ? 'Not on your bench' : 'None named'; };
function autoSubPartHTML(p) {
    const offer = autoSubOffer(p.id);
    return offer ? cardFoldHTML('autosub', 'Auto-sub', `<span data-autosub-note>${autoSubNote(offer)}</span>`, `<div class="mls-autosub" data-autosub>${autoSubHTML(p, offer)}</div>`) : '';
}
// Picking an auto-sub in the sheet whose body is `body`: saved for this league and week, then the Scoreboard (and the
// Lineup tab's strip) and the part drawn again, with focus back on the same choice.
// Returns a function for when the sheet has closed: a change redraws the Lineup tab (its "needs you" note for him goes)
// and focus goes back to the redrawn opener.
function wireAutoSub(body, p) {
    let changed = false;
    const afterClose = (opener) => {
        if (!changed || !document.getElementById('lineupTab')?.classList.contains('active')) return;
        const kind = opener && opener.classList.contains('mls-pts-btn') ? '.mls-pts-btn' : '.player-name-btn';
        const focused = document.activeElement === opener;
        renderLineupUI();
        const again = [...document.querySelectorAll(`#lineupTab .lineup-slot ${kind}`)].find(b => b.dataset.id === String(p.id));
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
        redrawAutoSub(body, p);
        const again = part() && [...part().querySelectorAll('input[name^="mlsAutoSub-"]')].find(x => x.value === input.value);
        if (again) again.focus({ preventScroll: true });
    });
    return afterClose;
}
function redrawAutoSub(body, p) {
    const el = body && body.querySelector('[data-autosub]');
    const offer = el && autoSubOffer(p.id);
    if (!el) return;
    el.innerHTML = autoSubHTML(p, offer);
    if (offer) body.querySelector('[data-autosub-note]').innerHTML = autoSubNote(offer);
}

// The stats on a player's card: this week, the earlier games and the Auto-sub part, as three pieces of HTML, and start(),
// which loads the earlier games and wires Refresh and the auto-sub once the card is open. start returns wireAutoSub's
// function for when it has closed. league: the one whose points count. matchup: HTML for the line under his opponent before
// his game, or ''.
export function statPart(p, { league = getActiveLeague(), matchup = '' } = {}) {
    const week = State.currentNflWeek, season = State.currentNflSeason;
    const key = league ? getLeagueScoringKey(league) : 'pts_half_ppr';
    const hasGames = hasBoxScore(p.pos) && /^(\d+|[A-Z]{2,3})$/.test(String(p.id || ''));
    let earlier = null; // the earlier games once loaded (null until then), kept across a Refresh's redraw
    let missed = false; // an earlier week didn't load

    // Started: kicked off by the clock, though the scores don't say it's on (from before the kickoff, not loaded, or
    // the game was postponed). Not called Live, since it may be over.
    const gameNow = () => {
        const g = State.gamesByTeam[p.team] || {};
        const noTeam = !p.team || p.team === 'FA';
        const line = lineupStatLine(p);
        const final = g.state === 'post', playing = g.state === 'in';
        return { g, noTeam, line, final, playing, on: playing || (!final && !noTeam && (!!line || hasKickedOff(p))) };
    };
    // This week's part: before his game, when it kicks off and his projection; once it's on, the box score with his points
    // beside it (one row, like an earlier game's), and when it was loaded.
    const nowHTML = () => {
        if (week == null) return '';
        const { g, noTeam, line, final, playing, on } = gameNow();
        const opp = g.opp ? `${g.home ? 'vs' : '@'} ${g.opp}` : '';
        let top = '', text = '', pts = null, unit = 'pts';
        if (on || final) {
            top = `<strong>${final ? 'Final' : playing ? 'Live' : 'Started'}</strong>${opp ? ` · ${escapeHtml(opp)}` : ''}`;
            text = !weekStatsFor(week) ? "This week's stats haven't loaded." : final ? 'No stats this week.' : 'No stats yet.';
            pts = pointsNow(p, league, week);
            if (playing) unit = 'so far';
        } else if (noTeam) {
            text = "No game: he isn't on a team.";
            if (line) pts = pointsNow(p, league, week); // cut since his game
        } else if (getByeWeek(p.team, season) === week) text = 'On bye this week.';
        else {
            const when = kickoffWhen(p.team);
            top = [opp ? `<strong>${escapeHtml(opp)}</strong>` : '', when].filter(Boolean).join(' · ');
            if (!top) text = 'No kickoff time yet.';
            pts = getLineupProjection(p.id, league);
            unit = 'proj';
        }
        const at = on || final ? weekLoadedAt(week) : null;
        const right = `<span>Week ${escapeHtml(String(week))}</span>${at ? `<span class="mls-statsheet-asof">as of ${escapeHtml(clock(at))}</span>` : ''}${on ? `<button type="button" class="btn-bare mls-statsheet-refresh" data-refresh aria-label="Refresh this week's stats">${REFRESH_ICON(false)}<span>Refresh</span></button>` : ''}`;
        const lines = line ? segs(line, '<br>') : text ? `<span class="mls-statsheet-none">${escapeHtml(text)}</span>` : '';
        const before = !on && !final && !noTeam && matchup && top ? `<div class="mls-statsheet-matchup">${matchup}</div>` : '';
        return `${cardHeadingHTML('This week', right)}
    <div class="mls-statsheet-now"><div class="mls-statsheet-text">${top ? `<div class="mls-statsheet-top">${top}</div>` : ''}${lines ? `<div class="mls-statsheet-lines">${lines}</div>` : ''}${before}</div>${pts == null ? '' : `<span class="mls-statsheet-pts">${pts.toFixed(1)}<small>${unit}</small></span>`}</div>`;
    };
    // Left out when there are none; a week that didn't load says so, or he'd look like he hadn't played.
    const earlierHTML = () => {
        if (!hasGames || week == null || (earlier && !earlier.length && !missed)) return '';
        return `${cardHeadingHTML('Earlier games')}${earlier && earlier.length
            ? `<ul class="mls-statsheet-games">${earlier.map(gameRow).join('')}</ul>`
            : `<p class="mls-statsheet-none mls-statsheet-note">${earlier ? "Earlier games didn't load." : 'Loading…'}</p>`}`;
    };
    let card = null; // the card's element, once open
    const root = () => (card && card.isConnected ? card : null);
    const redrawNow = () => { updateCard(root(), 'week', nowHTML()); redrawAutoSub(root(), p); };
    // Refresh: this week's matchups and stats, forced (the Scoreboard's own when it shows this week), then this week's part is drawn again.
    const onRefresh = async (e) => {
        const btn = e.target.closest('[data-refresh]');
        if (!btn || btn.disabled) return;
        btn.disabled = true;
        btn.setAttribute('aria-busy', 'true');
        btn.querySelector('svg')?.replaceWith(document.createRange().createContextualFragment(REFRESH_ICON(true)));
        try { await refreshCurrentWeek(league, { force: true }); } catch (err) { /* the stats stay as they were */ }
        redrawNow();
        // The block was drawn again, so the button is a new one: focus goes back to it (none once his game is final).
        const again = root() && root().querySelector('[data-refresh]');
        if (again) again.focus({ preventScroll: true });
    };

    // An earlier week's points in this league's own scoring: its matchups that week (small), whichever roster had him.
    const pointsFor = async (w) => {
        if (!league || !league.leagueId || league.rosterId == null) return null;
        try {
            const has = (m) => !!m && !!m.players_points && typeof m.players_points[p.id] === 'number';
            const list = await pastMatchupsOf(league.leagueId, w);
            const his = list.find(m => m.roster_id === league.rosterId && has(m)) || list.find(has);
            return his ? his.players_points[p.id] : null;
        } catch (e) { return null; }
    };
    const load = async (s, w) => {
        const stats = await getPastWeekStats(s, w);
        if (!stats) missed = true;
        return stats;
    };
    const loadEarlier = () => earlierGames(p, { season, week, key, pointsFor, load, byeWeek: getByeWeek(p.team, season), isOpen: () => !!root() })
        .catch(() => { missed = true; return []; })
        .then(games => { earlier = games; updateCard(root(), 'games', earlierHTML()); });
    // Opened from a tab that hasn't loaded them: the week's projections, or his stats once his game is on.
    const loadNow = async () => {
        const { on, final } = gameNow();
        try {
            if (on || final) { if (!weekStatsFor(week)) await refreshCurrentWeek(league); else return; }
            else if (getLineupProjection(p.id, league) == null) await ensureLineupProjections();
            else return;
        } catch (e) { return; /* what's there stays */ }
        redrawNow();
    };
    const start = (cardEl) => {
        card = cardEl;
        card.addEventListener('click', onRefresh);
        if (week != null) loadNow();
        if (hasGames && week != null) loadEarlier();
        return wireAutoSub(card, p);
    };
    return { now: nowHTML(), games: earlierHTML(), autoSub: autoSubPartHTML(p), start, redrawNow };
}
