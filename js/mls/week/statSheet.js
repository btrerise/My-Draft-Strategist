// A player's stats on his card (improvements S57, moved into the card by U3a; js/mls/playerCard.js): his points this week with
// the box score by part, then his season (U3b): the last weeks as bars, his totals and every game's line. This week's points
// are the league's own, from the matchup the Scoreboard and the Lineup tab load, else worked out from the stats in the
// league's scoring (../scoring.js), as every earlier week's are, whoever's roster he was on. This week's stats come from the
// Scoreboard's week stats (week/thisWeek.js), so the card says when they were loaded and has its own Refresh (the
// Scoreboard's, never a timer; not once his game is final). His season is one small request for him alone
// (getPlayerSeason), kept until a newer week has finished. One that doesn't load says so in its place: no toast, no error.
import { escapeHtml } from '../../shared/html.js';
import { getPlayerSeason } from '../../shared/api/sleeperStats.js';
import { getByeWeek } from '../../shared/data/byes.js';
import { cardFoldHTML, cardHeadingHTML, cardTilesHTML, updateCard } from '../../shared/ui/playerCard.js';
import { seasonAverage, seasonBarsHTML, seasonGamesHTML, seasonLog, seasonTiles, withTeamTargets } from '../../shared/ui/seasonStats.js';
import { State } from '../state.js';
import { getActiveLeague } from '../helpers.js';
import { leaguePoints, presetKey } from '../scoring.js';
import { ensureLineupProjections, getLineupProjection, hasKickedOff } from '../lineup/gameInfo.js';
import { formatStatLine, hasBoxScore } from './statLine.js';
import { REFRESH_ICON, autoSubOffer, lineupStatLine, refreshCurrentWeek, renderThisWeek, weekLoadedAt, weekStatsFor } from './thisWeek.js';
import { setAutoSub } from './autoSubs.js';
import { sayNotSaved } from '../save.js';
import { schedulePlayoffOdds } from '../sim/playoffOdds.js';
import { renderLineupUI } from '../main.js';

const parts = (line) => line.split(' · ');
const segs = (line, sep) => parts(line).map(t => `<span class="mls-stat-seg">${escapeHtml(t)}</span>`).join(sep);
const clock = (ms) => new Date(ms).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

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

// His points this week on this league's scoring: the league's own when this week's matchup is loaded, else worked
// out from the stats; null without either.
const HALF_PPR = { pprVal: 0.5 }; // with no league open
function pointsNow(p, league, week) {
    const actual = league && State.lineupActualPoints[league.leagueId];
    const held = actual && actual.week === week ? actual : null;
    const his = held && (held.matchups || []).find(m => m.players_points && typeof m.players_points[p.id] === 'number'); // another team's player
    const own = held && held.points && typeof held.points[p.id] === 'number' ? held.points[p.id] : his ? his.players_points[p.id] : undefined;
    if (typeof own === 'number') return own;
    const mine = (weekStatsFor(week) || {})[p.id];
    return leaguePoints(mine, league || HALF_PPR);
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
        const err = setAutoSub(offer.league.leagueId, offer.season, offer.week, offer.starterId, input.value || null);
        if (err) sayNotSaved(err, { lost: "your auto-sub wasn't saved." });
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

const BAR_WEEKS = 8;
const PRESET_NAMES = { pts_ppr: 'PPR', pts_half_ppr: 'half PPR', pts_std: 'standard' };
// " · WR3 in half PPR": Sleeper's own season rank in the preset nearest the league's scoring, since a rank in the league's
// own would need every player's season. Catches don't change a kicker's or a defense's.
function seasonRank(total, pos, preset) {
    const rank = total && total[preset.replace('pts', 'pos_rank')];
    if (!(rank > 0 && rank < 999)) return '';
    return pos === 'DEF' || pos === 'K' ? ` · ${pos === 'DEF' ? 'D/ST' : 'K'}${rank}` : ` · ${escapeHtml(pos)}${rank} in ${PRESET_NAMES[preset]}`;
}
// The last finished week of the season: none in the preseason (Sleeper counts its weeks too), all of them once it's over
// ('off' has its own week numbers; once Sleeper is on the new season he has no games in it, so nothing shows).
function finishedWeeks() {
    if (State.currentNflWeek == null || State.currentSeasonType === 'pre') return 0;
    return State.currentSeasonType === 'post' || State.currentSeasonType === 'off' ? 18 : Math.min(18, State.currentNflWeek - 1);
}

// The stats on a player's card: this week, his season and the Auto-sub part, as three pieces of HTML, and start(),
// which loads his season and wires Refresh and the auto-sub once the card is open. start returns wireAutoSub's
// function for when it has closed. league: the one whose points count. matchup: HTML for the line under his opponent before
// his game, or ''.
export function statPart(p, { league = getActiveLeague(), matchup = '' } = {}) {
    const week = State.currentNflWeek, season = State.currentNflSeason;
    const hasGames = hasBoxScore(p.pos) && /^(\d+|[A-Z]{2,3})$/.test(String(p.id || ''));
    let seasonHTML = null; // his season once loaded (null until then), kept across a Refresh's redraw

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
    // His last weeks as bars, his totals and every game, up to the last finished week. Left out when he has no games yet;
    // a season that didn't load says so, or he'd look like he hadn't played.
    const through = finishedWeeks();
    const loadsSeason = hasGames && through >= 1;
    const gamesHTML = () => (!loadsSeason ? '' : seasonHTML != null ? seasonHTML : `${cardHeadingHTML('Last games')}<p class="mls-statsheet-none mls-statsheet-note">Loading…</p>`);
    const drawSeason = (got, log) => {
        const played = log.filter(w => w.kind === 'played').length;
        const bars = seasonBarsHTML(log, { count: BAR_WEEKS, average: seasonAverage(log) });
        const place = seasonRank(got.total, p.pos, presetKey(league || HALF_PPR));
        const fold = root()?.querySelector('[data-fold="allgames"]');
        const open = !!fold?.open, focused = !!fold?.contains(document.activeElement);
        // Sleeper didn't answer, and the copy kept from an earlier visit ends before the newest weeks.
        const missing = got.through >= through ? '' : `<p class="mls-statsheet-none mls-statsheet-note">${through - got.through === 1 ? `Week ${through}` : `Weeks ${got.through + 1} to ${through}`} didn't load.</p>`;
        seasonHTML = !played ? missing && cardHeadingHTML('Last games') + missing : (bars && cardHeadingHTML('Last games', "Points in this league's scoring") + bars) + missing
            + cardHeadingHTML('Season', `${played} game${played === 1 ? '' : 's'}${place}`) + cardTilesHTML(seasonTiles(log, p.pos))
            + cardFoldHTML('allgames', 'All games', `${played} played`, seasonGamesHTML(log, (row) => parts(formatStatLine(row, p.pos)).filter(Boolean)), open);
        updateCard(root(), 'games', seasonHTML);
        if (focused) root()?.querySelector('[data-fold="allgames"] > summary')?.focus({ preventScroll: true });
    };
    // His team's targets, for his share of them: { CIN: weeks } for each team he played for. One that doesn't load is left out.
    const teamSeason = (team) => getPlayerSeason(`TEAM_${team}`, season, { through, totals: false });
    const teamTargets = async (log) => {
        const teams = [...new Set(log.filter(w => w.kind === 'played').map(w => w.game.team))].filter(Boolean);
        return Object.fromEntries(await Promise.all(teams.map(async t => [t, ((await teamSeason(t)) || {}).weeks || []])));
    };
    const loadSeason = async () => {
        const shares = p.pos === 'RB' || p.pos === 'WR' || p.pos === 'TE';
        if (shares && p.team && p.team !== 'FA') teamSeason(p.team); // asked beside his own, and shared with teamTargets below
        const got = await getPlayerSeason(p.id, season, { through });
        if (!got) {
            seasonHTML = `${cardHeadingHTML('Last games')}<p class="mls-statsheet-none mls-statsheet-note">His games didn't load.</p>`;
            updateCard(root(), 'games', seasonHTML);
            return;
        }
        const log = seasonLog(got.weeks, { through: got.through, season, team: p.team, score: (row) => leaguePoints(row, league || HALF_PPR) });
        const wait = shares ? teamTargets(log) : Promise.resolve({});
        // A slow answer for the team doesn't hold his games up: they show, then again with his share.
        const soon = await Promise.race([wait, new Promise(r => setTimeout(r, 1000))]);
        drawSeason(got, soon ? withTeamTargets(log, soon) : log);
        if (!soon) drawSeason(got, withTeamTargets(log, await wait));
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
        if (loadsSeason) loadSeason();
        return wireAutoSub(card, p);
    };
    return { now: nowHTML(), games: gamesHTML(), autoSub: autoSubPartHTML(p), start, redrawNow };
}
