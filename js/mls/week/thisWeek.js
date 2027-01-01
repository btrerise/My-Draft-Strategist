// --- THIS WEEK: EVERY LEAGUE'S MATCHUP, LIVE (improvements S21) ---
// From the owner's weekly recap skill, drawn in three places (owner's plan, round 6):
// - the Scoreboard tab (#thisWeekCard): "Week 7 recap" ("Week 7 matchups" before kickoff), "Record 9–6", how many
//   matchups are still in play, Provisional / Final, an info tooltip and Refresh; the record split paid / free (the
//   "$ Paid" switch in the Dashboard's Edit mode, saved on the league) and redraft / dynasty (keeper and guillotine count with redraft);
//   "Still in play": the swing matchups, most uncertain first, with both scores, the margin, your win chance from the
//   Matchup Simulator's math (sim/winChance.js) and the live players on each side; "Effectively decided" on one line;
//   then every league as a tile, closest first (a guillotine league's tile: your score against the chop line), and
//   leagues with no matchup this week, manual leagues and any league whose matchups didn't load. With manual leagues
//   alone (F37), just their results to enter, and nothing is loaded but the week's game states (is it Final yet?);
// - the Dashboard (#weekSummaryLine): that header in one line, which opens the Scoreboard;
// - the Lineup tab (#lineupMatchupStrip): the active league's matchup, which opens the Scoreboard too.
// The rules (who's live, what's a swing) are in week/scoreboard.js.
//
// Owner's choices (S21): it loads when the Scoreboard, the Dashboard or the Lineup tab opens (reusing what it loaded in
// the last 2 minutes) and with Refresh, never on a timer: run it before SNF, before MNF and after MNF. Matchups stay in
// memory.
// The week (S28, the owner's choice): arrows around the Scoreboard's title ("‹ Week 7 recap ›") step back to earlier
// weeks, each loaded with its own scoreboard and matchups (nothing else in the app changes), and kept 2 minutes like
// this week's. A past week is final. The choice is in memory and lasts while you go to the Lineup tab and back (F36, the
// owner's choice: several leagues' lineups for one week, without stepping back each time); any other tab, or a new NFL
// week, ends it. The Dashboard's line and the Lineup strip stay on this week. /lineup/?week=6 still opens it on week 6 (the tests use it),
// with a line saying so.
// An earlier season (S63, the owner's choice): a year menu under the title, once a league of yours has one on Sleeper. Its
// weeks go through the same drawing, on each league as it was then (leagues/pastSeasonData.js, its old id; currentId is the
// saved league's), read-only. weekCtx's `old` marks it, and its data is stored by slot ("2025|17"), apart from this season's.
//
// Data: one GET /v1/league/<id>/matchups/<week> per Sleeper league, five at a time, for Sleeper's current `week`.
// They go into State.lineupActualPoints, the Lineup tab's per-league, per-week cache (lineup/gameInfo.js), widened to
// hold the whole response, so each fetch serves both. Team names, the league-median flag and guillotine come from
// the league (saved at sync since S21); a league synced before then reads them from Sleeper once per visit.
import { closeCallLine } from '../../shared/ui/easterEggs.js';
import { leagueSeason } from '../../shared/titles.js';
import { octopusSVG } from '../../shared/ui/easterEggArt.js';
import { refreshManualRecord, resultFor, seasonKey } from '../leagues/manualRecord.js';
import { eachLimited } from '../../shared/eachLimited.js';
import { leagueMatchups } from '../leagues/finishedWeeks.js';
import { canAddLeft, chooseLeftLeagues } from '../leagues/leftLeagues.js';
import { lastWeekOf, loadPastSeason, lookUpPastSeasons, pastSeason, pastSeasonStale, pastYears, seasonOver, titleWeekOf } from '../leagues/pastSeasonData.js';
import { escapeHtml } from '../../shared/html.js';
import { KEYS } from '../../shared/storage/keys.js';
import { getByeWeek } from '../../shared/data/byes.js';
import { getSleeperLeague, getSleeperLeagueRosters, getSleeperLeagueUsers, getSleeperMatchups, getSleeperPlayerMap } from '../../shared/api/sleeper.js';
import { getLiveWeekStats, getPastWeekStats, getWeeklyProjections } from '../../shared/api/sleeperStats.js';
import { syncSupportAsk } from './supportAsk.js';
import { syncLineupPrevWeek } from './pastLineup.js';
import { State, refreshGameTimes } from '../state.js';
import { addLeaguesHTML } from '../setupState.js';
import { fetchSleeperScores } from '../scores.js';
import { getActiveLeague, getShortInjuryStatus, isBestBallLeague, isExcludedFromSimulation } from '../helpers.js';
import { fantasyPosition } from '../constants.js';
import { renderLineupUI } from '../main.js';
import { ensureLineupProjections, formatKickoffLabel, storeLeagueMatchups } from '../lineup/gameInfo.js';
import { announceStatuses, inTwoWeekRound, loadPlayoffBrackets, playoffStatusFor, setRoundScores, titleOf, undecidedWeeks } from './playoffBrackets.js';
import { decidesTitle, isConsolationGame, isTitleGame, playoffLabel } from './playoffStatus.js';
import { ROOT_ICONS, autoSubBadgeMarkup, playoffChipMarkup, finalChanceMarkup, paidBadgeMarkup, swingWinsMarkup, rootCountBadgeMarkup, rootOfBadgeMarkup, rootShareMarkup, weekResultMarkup, weekStatusMarkup } from '../badges.js';
import { playerHeadshotHTML } from '../lineup/headshots.js';
import { buildRootFor, kickoffOrder, sideOrder, starterIdsOf } from './rootFor.js';
import { attachPlayerAutocomplete } from '../players.js';
import { matchupWinChances, remainingProfiles } from '../sim/winChance.js';
import { playChance, shareLeftOf } from '../sim/stats.js';
import { DEFAULT_RUNS, SETTLED, finalWindow, needsLine, shareText, shortName, simulateWindow, twoPlayerTable } from './lastWindow.js';
import { leagueScorer } from '../scoring.js';
import { leagueScoring, sameSwings, windowStatLines } from './optimalLines.js';
import { RECAP_SCALES, bestBallLineup, buildPlayerRecap, ownText, pointsRange, slotLabel, startedText } from './playerRecap.js';
import { getRecapLines } from './recapLines.js';
import { SEASON_FROM, createSeasonView } from './seasonView.js';
import { allowsAutoSubs, applyAutoSubs, autoSubsFor, fitsSlot, starterStatus } from './autoSubs.js';
import { formatStatLine, hasBoxScore } from './statLine.js';
import { playerNameHTML } from '../../shared/ui/playerCard.js';
import { openPlayerCard } from '../playerCard.js';
import { scoreboardImageHTML } from './shareImage.js';
import { ensureHtml2Canvas } from '../../shared/ui/scriptLoader.js';
import { useProportionalDigits, drawImage, surfaceColor, fontsReady, shareOrSaveImage } from '../../shared/ui/exportImage.js';
import { foldWithMotion } from '../foldMotion.js';
import { showToast } from '../../shared/ui/toast.js';
import { SHARE_ICON } from '../../shared/ui/share.js';
import {
    MIN_PLAYED, classifyMatchup, guillotinePlace, isGuillotine, medianPlace, ordinal, playsMedian, recordText, resultOf,
    leagueDirection, sideSummary, stepWeek, summarize, swingOrder, teamNamesFrom, tooEarlyToCall, weekFromSearch,
} from './scoreboard.js';
import { getPowerLeagueKind } from '../power/directionLabels.js';
import { ODDS_EVENT, schedulePlayoffOdds } from '../sim/playoffOdds.js';
import { CLINCH_ICON, clinchWatchModel, finalWindowClinch } from './clinchWatch.js';
import { exportFileName } from '../../shared/exportName.js';
import { loadingShape } from '../../shared/ui/statusFeedback.js';
import { renderCommishLinks } from '../commish/page.js';

const FRESH_MS = 2 * 60 * 1000;
// How many matchups "Still in play" lists before "Show all".
const SWINGS_SHOWN = 5;
const PARALLEL = 5;
const isSleeperLeague = (l) => l && l.leagueId && !/^(manual|handoff)_/.test(l.leagueId);
// While it loads, the loading shape takes the arrow's place (improvements M3), at the arrow's size.
export const REFRESH_ICON = (spin) => spin ? loadingShape(18) : `<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.73-5.73"/></svg>`;
// Short labelled lines, not one paragraph (owner, after the Thursday-night pass: on a phone it filled the screen).
const TOOLTIP = `<span class="tt-lead">Your matchup in every Sleeper league this week, from Sleeper's live scores. Tap a league to open its lineup; tap Refresh for the latest.</span><ul>
    <li><strong>Record / median:</strong> how each head-to-head matchup stands (once at least 4 players a side have played), and your record against the league median in the leagues that play one. In playoff weeks it counts title games; consolation games have their own.</li>
    <li><strong>Still in play:</strong> the side that's behind can still turn it around; your chance to win is the Matchup Simulator's (none for Best Ball). <strong>Effectively decided:</strong> the side that's behind has nobody left, or too little.</li>
    <li><strong>Who to root for:</strong> a paid league counts 1.5 times (a consolation game half), a close matchup more than a lopsided one, and a player more the bigger his share of his side's points still to come.</li>
    <li><strong>Provisional</strong> until the week's last game is final. Best Ball is scored by the lineup Best Ball would pick from the points so far, so it can differ from the Sleeper app until Sleeper sets it.</li></ul>
    <button type="button" class="tt-more" data-action="openGuideSection" data-guide="guideScoreboard">More in the Guide</button>`;

// --- What this card last loaded (in memory) ---
// loads: per week, when it last loaded and which leagues' fetches failed then. chances: the swing matchups' win chances,
// for chancesWeek only. chosen: the week picked with the Scoreboard's arrows (S28), null for this week; chosenDuring: the
// Scoreboard's own week when it was picked (weekKey).
const view = { loads: new Map(), loading: null, chances: new Map(), chancesWeek: null, chancesKey: '', allSwingsWeek: null, chosen: null, chosenDuring: null, lastBody: null,
    season: null, oldWeek: null, oldLoading: null, // the earlier season picked in the year menu (S63), its week, and its load under way
    // S27: the win chances of the open matchups that aren't in Still in play (before kickoff, too early to call), for the
    // root-for board's weights only; and a row to focus after the next draw (Show all).
    boardChances: new Map(), boardChancesWeek: null, boardKey: '', focusNext: null,
    octopusAt: null }; // when a tap on the champion banner's trophy brought out the octopus, or null (E1)
// Where a week's data is kept in the maps below: under its number this season, under "2025|17" for an earlier one (S63).
const oldSlot = (season, week) => `${season}|${week}`;
const slotFor = (l, week) => (l && l.currentId ? oldSlot(l.season, week) : week);
const seasonOf = (l) => (l && l.currentId ? l.season : State.currentNflSeason);
const failedFor = (slot) => (view.loads.get(slot) || {}).failed || new Map();
// While the Final Window has its numbers (S36 round 7), its chance stands for those leagues everywhere: the tiles, Still in
// play and the Lineup tab's strip read the same matchup the same way. Its own runs and S21's are the same model, but
// each is 10,000 random runs, so side by side they differed by a point or two (27% beside 25%).
const finalChanceOf = (ctx, leagueId) => {
    const r = finalView.result;
    if (!r || finalView.week !== ctx.week || ctx.other || !r.chances.has(leagueId)) return undefined;
    // Unrounded: the card draws pctText(share × 100) from the same number, so a 26.49% must not become 26.5 here and
    // then "27%" on the tile beside the card's "26%".
    return r.chances.get(leagueId) * 100;
};
const chanceOf = (ctx, leagueId) => finalChanceOf(ctx, leagueId) ?? (view.chancesWeek === ctx.week ? view.chances.get(leagueId) : undefined);
// Each week's player stats from Sleeper (S22, round 8): each player's points on the MVPs & LVPs scale, loaded with the
// matchups (and again with them), in memory only.
const weekStats = new Map();
// The weeks in weekStats read once the app had moved past them, so final (F54): who played decides an auto-sub.
const weekStatsFinal = new Set();
function setWeekStats(week, data) {
    weekStats.set(week, data);
    if (data && week < State.currentNflWeek) weekStatsFinal.add(week);
}

// Players' stat lines (improvements S57): the box score under a player's points, from the same week stats, so Refresh
// updates them while games are on and they're final once the games are. Not before his game (state 'pre'); nothing when
// the stats didn't load. The same line in every league (NFL facts, not league points).
export function statLineOf(week, id, pos, state) {
    if (state === 'pre') return '';
    const stats = weekStats.get(week);
    return stats ? formatStatLine(stats[id], pos) : '';
}
// Segments never break mid-phrase: "4 rush, 18 yds" wraps whole (a QB who runs is the longest line).
const statLineHTML = (text) => (text ? `<span class="mls-stat-line">${text.split(' · ').map(t => `<span class="mls-stat-seg">${escapeHtml(t)}</span>`).join(' · ')}</span>` : '');
export const weekStatsFor = (week) => weekStats.get(week) || null;
// When the week's scores and stats were last loaded (ms), or null.
export const weekLoadedAt = (week) => Math.max((view.loads.get(week) || {}).loadedAt || 0, currentStatsAt.week === week ? currentStatsAt.at : 0) || null;
let currentStatsAt = { week: null, at: 0 }; // a player card's own Refresh (refreshCurrentWeek)
// The Lineup tab's rows (lineup/render): p = { id, pos, team }, for the app's current week. '' without a line.
export function lineupStatLine(p) {
    const week = State.currentNflWeek;
    if (week == null || !p || !p.team) return '';
    const g = State.gamesByTeam[p.team];
    return statLineOf(week, p.id, p.pos, g && g.state);
}
const TROPHY_ICON = '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6M18 9h1.5a2.5 2.5 0 0 0 0-5H18M4 22h16M18 2H6v7a6 6 0 0 0 12 0V2Z"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/></svg>';
const MORE_ICON = '<svg class="mls-pts-more" aria-hidden="true" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg>';
// Whether a Lineup row's points are a button (improvements F47): his card (js/mls/playerCard.js) has his stats. Everyone Sleeper knows does, before his game, on a bye and with no team too, for his earlier
// games. Not a player typed into a manual league (no Sleeper id to look up), nor a position without a box score.
export function hasStatSheet(p) {
    if (!p || State.currentNflWeek == null) return false;
    return (hasBoxScore(p.pos) && !String(p.id).startsWith('p_')) || !!autoSubOffer(p.id);
}
// A Lineup row's points, as the button that opens his card. A dash where the row has no number (a bye, no team, or
// projections that didn't load).
// sub: the auto-sub whose points these are (S65), or null.
export function lineupPointsHTML(p, pointsHtml, sub = null) {
    if (!hasStatSheet(p)) return pointsHtml;
    const team = (sub || p).team;
    const onBye = !!team && getByeWeek(team, State.currentNflSeason) === State.currentNflWeek;
    const inner = pointsHtml || `<div class="mls-pts mls-pts-none"><span class="mls-pts-main">&mdash;</span><span class="mls-pts-sub">${onBye ? 'bye' : 'proj'}</span></div>`;
    // The label replaces what's in the button for screen readers, so it says the number too: "22.3 proj, Stats for ...".
    const said = inner.replace(/<[^>]+>/g, ' ').replace(/&mdash;\s+proj/, 'No projection').replace('&mdash;', '').replace(/\s+/g, ' ').trim();
    const label = `${said}${sub ? ` from ${escapeHtml(sub.name)}, auto-sub` : ''}, ${autoSubOffer(p.id) ? 'Stats and auto-sub' : 'Stats'} for ${escapeHtml(p.name)}`;
    return `<button type="button" class="btn-bare mls-pts-btn" data-action="openPlayerCard" data-id="${escapeHtml(String(p.id))}" data-name="${escapeHtml(p.name)}" data-pos="${escapeHtml(p.pos)}" data-team="${escapeHtml(p.team || '')}" aria-haspopup="dialog" aria-label="${label}">${inner}${MORE_ICON}</button>`;
}
// Once ever (F32): the first time the Lineup tab shows one of your Sleeper starters the sheets can name an auto-sub for,
// with none named yet, a toast says where (his card). Called after the Lineup tab draws its rows.
export function maybeAutoSubTip() {
    // Not over a past week's read-only lineup (F36): this week's rows, which the tip is about, are hidden behind it.
    if (document.getElementById('lineupTab')?.classList.contains('is-past-week')) return;
    try { if (localStorage.getItem(KEYS.mls.autoSubTipShown) === '1') return; } catch (e) { return; }
    const btns = [...document.querySelectorAll('#lineupTab .mls-pts-btn')];
    for (const btn of btns) {
        const offer = autoSubOffer(btn.dataset.id);
        if (!offer || offer.pick || !offer.candidates.length || offer.status === 'played') continue;
        const map = cachedPlayerMap || {};
        const m = map[offer.starterId];
        const r = (offer.league.roster || []).find(x => String(x.id) === offer.starterId);
        const name = m && m.first_name ? `${m.first_name} ${m.last_name}`.trim() : (r ? r.name : 'A starter');
        const tag = offer.status === 'out' && !offer.injury ? "didn't play" : `is ${INJURY_WORDS[offer.injury] || 'injured'}`;
        const nameBtn = btn.closest('.lineup-slot')?.querySelector('.player-name-btn') || btn;
        try { localStorage.setItem(KEYS.mls.autoSubTipShown, '1'); } catch (e) { /* shown again next visit */ }
        showToast(`${name} ${tag}. If you set an auto-sub for him in Sleeper, tap his name to name it here, and the Scoreboard counts it.`,
            { action: { label: 'Name it', onClick: () => { if (nameBtn.isConnected) openPlayerCard(nameBtn, { show: 'autosub' }); } } });
        return;
    }
}
const INJURY_WORDS = { Q: 'questionable', D: 'doubtful', OUT: 'out', IR: 'on IR', PUP: 'on PUP', SUS: 'suspended', NFI: 'on NFI', DNR: 'out' };
// Stats that arrive after the Lineup tab drew (it asks for them as it opens) redraw its rows once; the same lines again
// don't.
let lineupStatsSig = '';
function redrawLineupForStats(week) {
    if (week !== State.currentNflWeek || !document.getElementById('lineupTab')?.classList.contains('active')) return;
    const id = State.activeLeagueId;
    const players = [...(State.manualStartersMap[id] || []).map(x => x.player), ...(State.manualBenchMap[id] || [])].filter(Boolean);
    const lines = players.map(p => lineupStatLine(p));
    // The stats also say who didn't play, so whose auto-sub counts (S65).
    const subs = lineupAutoSubs(getActiveLeague()).map(a => `${a.starter},${a.sub},${a.counts}`).join('~');
    const sig = lines.some(Boolean) || subs ? `${id}|${lines.join('~')}|${subs}` : '';
    if (sig === lineupStatsSig) return;
    lineupStatsSig = sig;
    renderLineupUI();
}
// Leagues synced before S21: their names, median and guillotine flags, read from Sleeper once per visit.
const metaCache = new Map();
// Weeks other than the app's current one (the recap week until Wednesday, a week chosen with the arrows, or the
// address's ?week=), each with its own scoreboard, projections and matchups once loaded. Their matchups stay out of
// State.lineupActualPoints, the Lineup tab's cache for the current week, so the two tabs don't keep replacing each
// other's; and one per week (S28), so stepping back a week doesn't drop the recap week the Dashboard shows.
const otherWeeks = new Map();
const otherWeek = (week) => {
    if (!otherWeeks.has(week)) otherWeeks.set(week, { times: {}, games: {}, projections: null, matchups: new Map() });
    return otherWeeks.get(week);
};

// The Scoreboard on an earlier season (S63). Every week of it is over: no kickoffs, game states or projections.
function oldCtx() {
    const season = view.season, last = lastWeekOf(season), week = Math.min(view.oldWeek ?? titleWeekOf(season), last);
    return { season, week, slot: oldSlot(season, week), last, old: true, past: true, other: true, chosen: true, asked: false, times: {}, games: {}, projections: null, leagues: pastSeason(season)?.leagues || [] };
}
const isLoading = (ctx) => !!(ctx.old ? view.oldLoading : view.loading);
// The week a view shows and what it reads about it. This week: the recap week (Sleeper's display_week, which stays on
// last week through Tuesday; State.recapNflWeek), or the address's week. The Scoreboard (scoreboard: true) shows the
// week chosen with its arrows instead, when there is one. When the week isn't the app's current one, it reads its own
// (otherWeeks) instead of the Lineup tab's. past: before the recap week, so final (S28). last: the latest week the
// arrows reach.
// The Scoreboard's own week: on Monday night Sleeper's `week` moves on before it does, which must not undo a step back.
const weekKey = () => `${State.currentNflSeason}|${State.recapNflWeek ?? State.currentNflWeek}`;
function weekCtx({ scoreboard = true } = {}) {
    if (scoreboard && view.season != null && onScoreboard()) return oldCtx();
    const asked = typeof location !== 'undefined' ? weekFromSearch(location.search) : null;
    const season = State.currentNflSeason;
    const live = State.currentNflWeek;
    const current = State.recapNflWeek ?? live;
    const home = asked ?? current;
    // The chosen week is the Scoreboard's alone: it can still be set while the Lineup tab shows (F36), which loads this week.
    const picked = scoreboard && onScoreboard() && view.chosenDuring === weekKey() ? view.chosen : null;
    const target = picked ?? home;
    // The latest week the arrows reach: this week's recap, or the app's own week when that's ahead of it (S28 round 3:
    // on Tuesday › shows next week's matchups, which the Lineup tab is already on), or the address's week if later.
    const last = current == null ? null : Math.max(current, live ?? 0, asked ?? 0);
    const about = { season, asked: asked != null && target === asked, past: target != null && current != null && target < current, last, chosen: target !== home };
    if (target != null && live != null && target !== live) {
        const o = otherWeeks.get(target);
        return { ...about, week: target, slot: target, times: o ? o.times : {}, games: o ? o.games : {}, projections: o ? o.projections : null, other: true };
    }
    const week = live;
    return {
        ...about, week, slot: week, times: State.gameTimesByTeam, games: State.gamesByTeam,
        projections: State.lineupProjections.week === week ? State.lineupProjections.data : null, other: false,
    };
}
const kickedOff = (ctx, team) => {
    const ms = team && ctx.times[team] ? new Date(ctx.times[team]).getTime() : NaN;
    return !isNaN(ms) && Date.now() >= ms;
};

// Another week's scores (kickoffs and game states) and Sleeper projections (the app's own are for the current week). A past week has no
// win chances, so no projections (S28).
async function loadOtherWeek(week, season, { projections }) {
    const o = otherWeek(week);
    try {
        const parsed = await fetchSleeperScores(week, season);
        if (parsed) { o.times = parsed.map; o.games = parsed.games; }
    } catch (e) { /* game states stay unknown: everyone counts as live (a past week still reads Final), and the card says so */ }
    if (!projections) return;
    try { o.projections = (await getWeeklyProjections(season, week)) || null; } catch (e) { /* no win chances */ }
}

function leagueMeta(l) {
    if (l.teamNames && typeof l.medianMatch === 'boolean') {
        return Promise.resolve({ teamNames: l.teamNames, median: l.medianMatch, guillotine: !!l.guillotine });
    }
    if (metaCache.has(l.leagueId)) return metaCache.get(l.leagueId);
    const p = Promise.all([getSleeperLeague(l.leagueId), getSleeperLeagueUsers(l.leagueId), getSleeperLeagueRosters(l.leagueId)])
        .then(([data, users, rosters]) => ({ teamNames: teamNamesFrom(users, rosters), median: playsMedian(data && data.settings), guillotine: isGuillotine(data && data.settings) }))
        .catch(() => { metaCache.delete(l.leagueId); return { teamNames: {}, median: null, guillotine: null }; });
    metaCache.set(l.leagueId, p);
    return p;
}

// --- Reading a matchup ---
const pointsOf = (e) => typeof e.custom_points === 'number' ? e.custom_points : (Number(e.points) || 0);

// --- Your auto-subs (improvements F32, week/autoSubs.js) ---
// A player's fantasy position from the player map, else from the league's synced roster.
function positionOf(l, id, playerMap) {
    const p = playerMap && playerMap[id];
    const pos = p ? (fantasyPosition(p) || p.position || null) : null;
    if (pos) return pos;
    const r = (l && l.roster || []).find(x => String(x.id) === String(id));
    return r ? r.pos : null;
}
// Whether a starter's auto-sub counts yet: starterStatus from his injury (this week only: the player map's is today's),
// his game and the week's stats. A past week's games are over.
function autoSubStatusOf(id, { slot, games = {}, past = false, playerMap = {} }) {
    const p = playerMap[id] || {};
    const g = p.team && games[p.team];
    const stats = weekStats.get(slot);
    return starterStatus({ injury: past ? null : getShortInjuryStatus(p), gameState: past ? 'post' : (g ? g.state : null), stats: stats ? stats[id] : undefined, statsLoaded: !!stats });
}
// Your entry in league l with the auto-subs you named that count (applyAutoSubs). Unchanged outside a league with
// auto-subs, in Best Ball, or with none named.
function autoSubbedEntry(l, entry, { week, season, games, past, playerMap = {} }) {
    const none = { entry, applied: [], pending: [] };
    if (!entry || !allowsAutoSubs(l) || isBestBallLeague(l) || week == null) return none;
    const picks = autoSubsFor(l.leagueId, season, week);
    if (!Object.keys(picks).length) return none;
    return applyAutoSubs(entry, picks, {
        slots: l.starterSlots, max: Number(l.maxSubs),
        posOf: (id) => positionOf(l, id, playerMap),
        statusOf: (id) => autoSubStatusOf(id, { slot: slotFor(l, week), games, past, playerMap }),
    });
}
// Your auto-subs in league l this week, for the Lineup tab's rows (improvements S65), from the matchup the Scoreboard counts
// them in, else your lineup as last synced (early in the week the matchup hasn't loaded): [{ starter, sub, counts }] (ids),
// counts false while the starter may still play.
export function lineupAutoSubs(l) {
    if (!allowsAutoSubs(l) || l.rosterId == null || State.currentNflWeek == null) return [];
    const { entry, starters, players } = sleeperLineupNow(l, State.currentNflWeek);
    const mine = entry || { starters, players };
    const { applied, pending } = myAutoSubs(l, mine);
    return [...applied.map(a => ({ ...a, counts: true })), ...pending.map(a => ({ ...a, counts: false }))]
        .map(a => ({ starter: String(a.starter), sub: String(a.sub), counts: a.counts }));
}
const myAutoSubs = (l, mine) => autoSubbedEntry(l, mine, { week: State.currentNflWeek, season: State.currentNflSeason, games: State.gamesByTeam || {}, playerMap: cachedPlayerMap || {} });
// This week's matchups for league l with your entry's auto-subs counted, for the playoff chances (sim/playoffOdds.js).
export function withMyAutoSubs(l, matchups) {
    const mine = l && Array.isArray(matchups) ? matchups.find(e => e.roster_id === l.rosterId) : null;
    const sub = myAutoSubs(l, mine);
    return sub.applied.length ? matchups.map(e => (e === mine ? sub.entry : e)) : matchups;
}
// What the app last loaded about your Sleeper lineup, for the auto-sub list (improvements F48): { entry (this week's
// matchup entry, or null), starters, players (ids), at (when) }. From this week's matchup or the last sync, whichever is
// newer: a sync used to be ignored once the matchup had loaded, so a starter benched in between still counted as starting.
function sleeperLineupNow(l, week) {
    const cached = cachedFor(l, week);
    const entry = (cached && cached.matchups.find(e => e.roster_id === l.rosterId)) || null;
    const synced = l.startersAt || l.lastSyncedAt || 0;
    const useSync = !entry || (synced > cached.fetchedAt && (l.sleeperStarters || []).length === (entry.starters || []).length);
    return {
        entry, at: useSync ? synced : cached.fetchedAt,
        starters: ((useSync ? l.sleeperStarters : entry.starters) || []).map(String),
        players: ((useSync ? (l.roster || []).map(p => p.id) : entry.players) || []).map(String),
    };
}
// For the Lineup tab's player sheet (week/statSheet.js): what it can offer for one of your starters in the active league
// this week, or null. Offered in a league with auto-subs (not Best Ball) for a starter in Sleeper's lineup with an injury
// designation (Questionable and up), or one who's out, or one you already named a sub for. starters and the team come from
// this week's matchup or the last sync, whichever is newer (F48). The bench is Sleeper's as last loaded, plus anyone this
// lineup benches whom Sleeper still started then, before his game: you may have benched him there since, or be about to
// (the owner's Apex: Brenton Strange for T.J. Hockenson). A bench player whose game has started is listed too: Sleeper
// won't let you set him now, but you may have set him before it, and are naming him here.
// Returns { league, season, week, starterId, slot, status, pick, picks, max, candidates: [{ id, name, pos, team,
// points, starting }] } (candidates: the bench players who fit his slot, not on IR or taxi; starting: he's still in the
// lineup the Scoreboard counts, so it can't count him as a sub yet).
export function autoSubOffer(id) {
    const l = getActiveLeague();
    const week = State.currentNflWeek, season = State.currentNflSeason;
    if (!l || !allowsAutoSubs(l) || isBestBallLeague(l) || week == null || l.rosterId == null) return null;
    const { entry, starters, players, at } = sleeperLineupNow(l, week);
    const sid = String(id);
    const i = starters.indexOf(sid);
    if (i < 0) return null;
    const playerMap = cachedPlayerMap || {};
    const roster = new Map((l.roster || []).map(p => [String(p.id), p]));
    const picks = autoSubsFor(l.leagueId, season, week);
    const pick = picks[sid] || null;
    const injury = getShortInjuryStatus(playerMap[sid]) || (roster.get(sid) && roster.get(sid).inj) || null;
    const status = autoSubStatusOf(sid, { slot: week, games: State.gamesByTeam || {}, playerMap });
    if (!injury && status !== 'out' && !pick) return null;
    const slots = Array.isArray(l.starterSlots) && l.starterSlots.length === starters.length ? l.starterSlots : null;
    const slot = slots ? slots[i] : null;
    const pts = (entry && entry.players_points) || {};
    const benchedHere = new Set((State.manualBenchMap[l.leagueId] || []).map(p => String(p.id)));
    const lockedIn = (x) => { // still starting in Sleeper when his game began, so he can't be anyone's sub
        const kickoff = Date.parse(State.gameTimesByTeam[(playerMap[x] || roster.get(x) || {}).team]);
        return kickoff <= at;
    };
    const onBench = (x) => !starters.includes(x) || (x !== sid && benchedHere.has(x) && !lockedIn(x));
    const offBench = (x) => { const r = roster.get(x); return !!r && (r.isReserve || r.isTaxi); };
    const candidates = players.filter(x => x && x !== '0' && onBench(x) && !offBench(x)).map(x => {
        const m = playerMap[x], r = roster.get(x);
        const name = m && m.first_name ? `${m.first_name} ${m.last_name}`.trim() : (r ? r.name : (m && m.full_name) || x);
        return { id: x, name, pos: positionOf(l, x, playerMap), team: (m && m.team) || (r && r.team) || '', points: typeof pts[x] === 'number' ? pts[x] : null, starting: ((entry && entry.starters) || starters).map(String).includes(x) };
    }).filter(c => !slot || fitsSlot(slot, c.pos));
    if (!candidates.length && !pick) return null;
    return { league: l, season, week, starterId: sid, slot, status, injury, pick, picks, max: Number(l.maxSubs), candidates };
}

function playerInfo(id, entry, ctx) {
    const p = ctx.playerMap[id] || {};
    const pos = fantasyPosition(p) || p.position || '';
    const team = p.team || (pos === 'DEF' ? id : null);
    const name = p.first_name ? `${p.first_name} ${p.last_name}`.trim() : (p.last_name || p.full_name || (pos === 'DEF' ? `${id} DEF` : id));
    const pts = entry.players_points ? entry.players_points[id] : undefined;
    const proj = ctx.projections && ctx.score ? ctx.score(ctx.projections[id]) : null;
    return {
        id, name, pos, team,
        points: typeof pts === 'number' ? pts : 0,
        gameState: team && ctx.games[team] ? ctx.games[team].state : null,
        onBye: !!team && !ctx.old && ctx.week != null && getByeWeek(team, ctx.season) === ctx.week,
        out: isExcludedFromSimulation(p),
        // Questionable / Doubtful until settled (improvements Q4b): his chance to play, 1 when it doesn't apply.
        playP: playChance(getShortInjuryStatus(p), { projected: typeof proj === 'number' ? proj : null, kickedOff: !!team && kickedOff(ctx, team) }),
        // For the win chance, the Simulator's rule: his points so far once his game has kicked off, plus the rest of
        // his game while it's still being played (shareLeft, sim/stats.js).
        actual: typeof pts === 'number' && kickedOff(ctx, team) ? pts : null,
        shareLeft: team ? shareLeftOf(ctx.games[team], ctx.times[team]) : 0,
        projected: typeof proj === 'number' ? proj : null,
    };
}

// How league l's teams score a week: lineupOf(entry), its Best Ball lineup (null: Sleeper's starters), and scoreOf(entry).
// Best Ball (S22 round 5): Sleeper sets its lineup after the games, so until then a team's `points` are the lineup as it
// was left (the owner's Legacy Best Ball read −73.8 with a 17.6 TE on the bench behind a 0.0). With the league's slot order
// (saved at sync since S22), each team's lineup and score are the ones Best Ball would pick from the points so far, as
// Sleeper will once the games are over. Without it, Sleeper's as they stand.
function teamScorer(l, playerMap = {}) {
    const slots = isBestBallLeague(l) && Array.isArray(l.starterSlots) && l.starterSlots.length ? l.starterSlots : null;
    const posOf = (id) => { const p = playerMap[id]; return p ? (fantasyPosition(p) || p.position || null) : (/^[A-Z]{2,3}$/.test(id) ? 'DEF' : null); };
    const ptsOf = (e, id) => { const v = (e.players_points || {})[id]; return typeof v === 'number' ? v : 0; };
    const lineupOf = (e) => slots && (e.starters || []).length === slots.length
        ? starterIdsOf(e, { bestBall: true, slots, posOf })
        : null;
    const scoreOf = (e) => { const lu = lineupOf(e); return lu ? Math.round(lu.reduce((t, id) => t + ptsOf(e, id), 0) * 100) / 100 : pointsOf(e); };
    return { lineupOf, scoreOf };
}
// A finished week's score for one team, or null while a Best Ball lineup can't be picked (the player map isn't in).
const finalScoreOf = (l, entry) => (isBestBallLeague(l) && !cachedPlayerMap ? null : teamScorer(l, cachedPlayerMap || {}).scoreOf(entry));

// One league's line. Kinds: 'h2h', 'guillotine', 'nomatch' (no opponent this week), 'missing' (your team isn't in it).
function leagueResult(l, matchups, meta, base) {
    const mine = matchups.find(m => m.roster_id === l.rosterId);
    if (!mine) return { kind: 'missing' };
    const ctx = { ...base, score: leagueScorer(l) };
    const bestBall = isBestBallLeague(l);
    const { lineupOf, scoreOf } = teamScorer(l, ctx.playerMap);
    const side = (e) => {
        const starters = lineupOf(e) || starterIdsOf(e);
        return sideSummary({
            points: scoreOf(e), bestBall,
            starters: starters.map(id => playerInfo(id, e, ctx)),
            bench: bestBall ? (e.players || []).filter(id => !starters.includes(id)).map(id => playerInfo(id, e, ctx)) : [],
        });
    };
    const guillotine = meta.guillotine != null ? meta.guillotine
        : (matchups.length > 2 && new Set(matchups.map(m => m.matchup_id)).size === matchups.length);
    if (guillotine) {
        const me = side(mine);
        const alive = (e) => (e.players || []).length > 0;
        // Ranked by the same score for every team, yours against the others only (F28): me.points is rounded to one decimal.
        return { kind: 'guillotine', me, place: guillotinePlace(scoreOf(mine), matchups.filter(e => e !== mine).map(e => ({ points: scoreOf(e), alive: alive(e) })), alive(mine)) };
    }
    const opp = mine.matchup_id == null ? null : matchups.find(e => e.matchup_id === mine.matchup_id && e.roster_id !== mine.roster_id);
    // No opponent this week (a median-only league): your side still counts on the root-for board (S27).
    if (!opp) return { kind: 'nomatch', me: side(mine) };
    const me = side(mine), them = side(opp);
    const m = classifyMatchup(me, them);
    return {
        kind: 'h2h', me, them, ...m, result: resultOf(m), early: tooEarlyToCall(me, them, m.status), bestBall, score: ctx.score,
        oppName: (meta.teamNames && meta.teamNames[opp.roster_id]) || 'Opponent',
        median: meta.median ? medianPlace(scoreOf(mine), matchups.filter(e => e !== mine).map(scoreOf)) : null,
    };
}

// --- Loading ---
// A league's cached matchups for a week: the Lineup tab's cache for the current week, this card's own for any other.
const cachedFor = (l, week) => {
    const c = week === State.currentNflWeek && !l.currentId ? State.lineupActualPoints[l.leagueId] : (otherWeeks.get(slotFor(l, week))?.matchups.get(l.leagueId));
    return c && c.week === week && Array.isArray(c.matchups) ? c : null;
};
const hasWeek = (l, week) => !!cachedFor(l, week);

// Called when the Dashboard is shown (render/leagueCards.js) and by Refresh (force). Draws at once from what's
// loaded, fetches what's older than FRESH_MS (everything, with force), draws again, then adds the win chances.
// A player card's (week/statSheet.js): always the app's own week, though the Scoreboard behind it may show another week or
// a season view. league: the one whose points the card shows.
export async function refreshCurrentWeek(league, { force = false } = {}) {
    // With only manual leagues the Scoreboard loads nothing, so his stats are asked for here (S49).
    if (!weekCtx().other && !(shownSeason().active() && onScoreboard()) && (State.leagues || []).some(isSleeperLeague)) return refreshThisWeek({ force });
    const week = State.currentNflWeek, season = State.currentNflSeason;
    if (week == null) return;
    if (force) State.gameTimesFetchedAt = 0;
    await Promise.all([
        refreshGameTimes(), ensureLineupProjections(),
        getLiveWeekStats(season, week).then(data => { if (data) { setWeekStats(week, data); currentStatsAt = { week, at: Date.now() }; } }),
        league && isSleeperLeague(league) ? getSleeperMatchups(league.leagueId, week).then(got => storeLeagueMatchups(league, week, got)).catch(() => {}) : null,
    ]);
}

export function refreshThisWeek({ force = false } = {}) {
    if (onScoreboard()) lookUpPastSeasons().then(changed => { if (changed && onScoreboard()) { if (view.season != null) refreshOldSeason(); else renderThisWeek(); } });
    if (view.season != null && onScoreboard()) return refreshOldSeason({ force });
    if (seasonView.active() && onScoreboard()) return seasonView.refresh(force);
    if (onDashboard()) renderCommishLinks(); // S71: its line waits for the playoffs, so for the week
    const leagues = (State.leagues || []).filter(isSleeperLeague);
    const { week, season, other: isOther, past } = weekCtx();
    // Only manual leagues (F37): the Scoreboard and the Dashboard's line need to know when the week is Final, for the
    // results you enter; nothing else here has anything to show.
    const manualOnly = !leagues.length;
    if ((manualOnly && !((State.leagues || []).length && (onScoreboard() || onDashboard()))) || week == null || (manualOnly && outOfSeason())) { renderThisWeek(); return Promise.resolve(); }
    // Opening the Scoreboard while a load is under way draws it from what's loaded (it isn't drawn while hidden, F22).
    if (view.loading) { if (onScoreboard()) renderThisWeek(); return view.loading; }
    // Loaded in the last 2 minutes, and every league has the week's matchups (or failed then): just redraw. A league
    // added since is fetched. Each week keeps its own 2 minutes (S28), so stepping back and forth doesn't fetch again.
    const load = view.loads.get(week);
    const allIn = leagues.every(l => hasWeek(l, week) || failedFor(week).has(l.leagueId));
    if (!force && allIn && load && Date.now() - load.loadedAt < FRESH_MS) {
        renderThisWeek();
        if (onScoreboard()) { queued(addBoardChances); queued(addFinalWindow); } // opening the Scoreboard on matchups the Dashboard loaded (S27, S36)
        return Promise.resolve();
    }

    view.loading = (async () => {
        await null; // view.loading is set before the first draw below, which shows the spinner
        try {
            // A scoreboard that has a game under way and is a minute old is fetched again (gameStatusMayBeStale).
            if (force) { State.gameTimesFetchedAt = 0; finalView.key = ''; }
            if (manualOnly) {
                if (!isOther) await refreshGameTimes();
                else if (!past) await loadOtherWeek(week, season, { projections: false }); // a past week is final anyway
            } else await Promise.all([
                isOther ? loadOtherWeek(week, season, { projections: !past }) : Promise.all([refreshGameTimes(), ensureLineupProjections()]),
                getSleeperPlayerMap().catch(() => null),
                getLiveWeekStats(season, week).then(data => { setWeekStats(week, data); }),
            ]);
            const failed = new Map();
            await eachLimited(leagues, PARALLEL, async (l) => {
                const cached = cachedFor(l, week);
                const fresh = cached && cached.matchups.length && Date.now() - cached.fetchedAt < FRESH_MS;
                if (force || !fresh) {
                    try {
                        const got = await leagueMatchups(l, week, { fresh: force });
                        if (isOther) otherWeek(week).matchups.set(l.leagueId, { week, matchups: Array.isArray(got) ? got : [], fetchedAt: Date.now() });
                        else storeLeagueMatchups(l, week, got);
                    } catch (e) {
                        failed.set(l.leagueId, true);
                    }
                }
                // Playoff weeks (S62): the brackets, to tell a title game from a consolation game, a bye from a season over.
                await loadPlayoffBrackets(l, week, { force });
                await loadUndecidedRound(l, { force, shown: week });
            });
            if (!manualOnly) await resolveForDraw();
            // New scores: the Final Window's numbers (which the tiles also show, above) wait for its next run.
            finalView.result = null; finalView.key = '';
            view.loads.set(week, { loadedAt: Date.now(), failed });
            // New scores: the playoff chances re-run for leagues whose week is under way (improvements S55, round 4).
            if (week === State.currentNflWeek) schedulePlayoffOdds();
        } finally {
            view.loading = null;
        }
        renderThisWeek();
        redrawLineupForStats(week);
        announceStatuses(leagues, State.currentNflWeek);
        // A league added while this was loading, or another week chosen meanwhile, gets its turn now.
        const now = weekCtx().week;
        if (now !== week || (State.leagues || []).filter(isSleeperLeague).some(l => !hasWeek(l, week) && !failedFor(week).has(l.leagueId))) refreshThisWeek();
        if (now === week) { await queued(addWinChances); await queued(addBoardChances); await queued(addFinalWindow); }
    })().catch(err => { console.warn('This week: matchups did not load.', err); view.loading = null; renderThisWeek(); });
    renderThisWeek();
    return view.loading;
}

// An earlier season's week (S63): the leagues as they were, then their matchups and brackets, and the week's stats. Loaded
// once a visit (it's all final); Refresh asks again, and so does coming back to a week that partly failed.
function refreshOldSeason({ force = false } = {}) {
    const { season, week, slot } = weekCtx();
    if (view.oldLoading) { renderThisWeek(); return view.oldLoading; }
    const sv = shownSeason();
    const load = view.loads.get(slot);
    const ready = pastSeason(season) && !pastSeason(season).failed.length && !pastSeasonStale(season)
        && pastSeason(season).leagues.every(l => hasWeek(l, week));
    if (!force && load && ready && !load.failed.size) {
        renderThisWeek();
        return sv.active() ? sv.refresh(false) : Promise.resolve();
    }
    view.oldLoading = (async () => {
        await null;
        const failed = new Map();
        try {
            const [{ leagues }] = await Promise.all([
                loadPastSeason(season),
                getSleeperPlayerMap().then(map => { cachedPlayerMap = map; }).catch(() => null),
                Promise.resolve(getPastWeekStats(season, week)).then(d => { if (d) weekStats.set(slot, d); }).catch(() => null),
            ]);
            await eachLimited(leagues, PARALLEL, async (l) => {
                try {
                    if (force || !hasWeek(l, week)) await loadOldWeek(l, week, force);
                } catch (e) { failed.set(l.leagueId, true); }
                await loadPlayoffBrackets(l, week, { force });
            });
        } finally {
            view.loads.set(slot, { loadedAt: Date.now(), failed });
            view.oldLoading = null;
        }
        renderThisWeek();
        // Another week or season was chosen meanwhile, or more of its leagues were found: its turn. Else the season view, which needed the leagues.
        const now = weekCtx();
        if (now.old && (now.slot !== slot || pastSeasonStale(season))) return refreshOldSeason();
        if (now.old && sv.active()) return sv.refresh(force);
    })().catch(err => { console.warn('Earlier season: did not load.', err); renderThisWeek(); });
    renderThisWeek();
    return view.oldLoading;
}
async function loadOldWeek(l, week, fresh = false) {
    const got = await leagueMatchups(l, week, { fresh });
    if (!Array.isArray(got)) throw new Error('No matchups');
    otherWeek(slotFor(l, week)).matchups.set(l.leagueId, { week, matchups: got, fetchedAt: Date.now() });
}

// --- Your last playoff round, until Sleeper names its winner (improvements F54) ---
// Hours pass between a round's last game and Sleeper's bracket, and by then the app is on the next week: that week's
// round chip comes from your final scores (week/playoffStatus.js). They're usually loaded already (the recap week);
// a week that isn't is asked for once.
const namesAutoSubs = (l, week) => allowsAutoSubs(l) && !isBestBallLeague(l) && Object.keys(autoSubsFor(l.leagueId, seasonOf(l), week)).length > 0;
const finalStatsLoads = new Map();   // week -> the request under way, shared by the leagues that need it
function loadFinalStats(week) {
    if (weekStatsFinal.has(week)) return null;
    if (!finalStatsLoads.has(week)) {
        finalStatsLoads.set(week, Promise.resolve(getLiveWeekStats(State.currentNflSeason, week)).then(d => { if (d) setWeekStats(week, d); }).finally(() => finalStatsLoads.delete(week)));
    }
    return finalStatsLoads.get(week);
}
// force: Refresh, which reads those scores again (they can still be corrected). shown: the week this refresh just loaded.
async function loadUndecidedRound(l, { force, shown }) {
    for (const w of undecidedWeeks(l, State.currentNflWeek)) {
        try {
            const cached = cachedFor(l, w);
            if (w !== shown && (force || !cached || !cached.matchups.length)) {
                const got = await leagueMatchups(l, w, { fresh: force });
                otherWeek(w).matchups.set(l.leagueId, { week: w, matchups: Array.isArray(got) ? got : [], fetchedAt: Date.now() });
            }
            // Whether your named auto-subs count needs that week's final stats too.
            if (namesAutoSubs(l, w)) await loadFinalStats(w);
        } catch (e) { /* no chip until the next refresh */ }
    }
}
setRoundScores((l, weeks) => {
    const out = {};
    if (l.currentId) return out; // an earlier season's brackets have their winners
    weeks.forEach(week => {
        if (!(week < State.currentNflWeek)) return;   // still being played
        const list = cachedFor(l, week)?.matchups || [];
        const mine = list.find(e => e.roster_id === l.rosterId);
        const opp = mine && mine.matchup_id != null ? list.find(e => e.matchup_id === mine.matchup_id && e !== mine) : null;
        if (!opp || (namesAutoSubs(l, week) && !(weekStatsFinal.has(week) && cachedPlayerMap))) return;
        const { entry } = autoSubbedEntry(l, mine, { week, season: State.currentNflSeason, past: true, playerMap: cachedPlayerMap || {} });
        const me = finalScoreOf(l, entry), them = finalScoreOf(l, opp);
        if (me != null && them != null) out[week] = { mine: me, theirs: them, opponent: opp.roster_id };
    });
    return out;
});

// --- The Lineup tab's past week (improvements S41, week/pastLineup.js) ---
// One league's matchups for a week before the app's current one: the ones the Scoreboard loaded (otherWeeks) when it has
// them, else fetched here, with that week's stats (whether a starter you named an auto-sub for played) and the player
// map. Resolves to the cached matchups; rejects when Sleeper's matchups didn't load. In memory only, like the Scoreboard's.
const pastLoads = new Map();
export function loadLeagueWeek(l, week) {
    const season = seasonOf(l), slot = slotFor(l, week);
    if (cachedFor(l, week) && weekStats.has(slot) && cachedPlayerMap) return Promise.resolve(cachedFor(l, week));
    const key = `${l.leagueId}|${week}`;
    if (!pastLoads.has(key)) {
        pastLoads.set(key, (async () => {
            await Promise.all([
                weekStats.has(slot) ? null
                    : l.currentId ? Promise.resolve(getPastWeekStats(season, week)).then(d => { if (d) weekStats.set(slot, d); }).catch(() => null)
                        : Promise.resolve(getLiveWeekStats(season, week)).then(d => { if (d) setWeekStats(week, d); }).catch(() => null),
                resolveForDraw(),
            ]);
            if (!cachedFor(l, week) && l.currentId) await loadOldWeek(l, week);
            else if (!cachedFor(l, week)) {
                const got = await leagueMatchups(l, week);
                otherWeek(week).matchups.set(l.leagueId, { week, matchups: Array.isArray(got) ? got : [], fetchedAt: Date.now() });
            }
            return cachedFor(l, week);
        })().finally(() => pastLoads.delete(key)));
    }
    return pastLoads.get(key);
}
export const leagueWeekLoaded = (l, week) => hasWeek(l, week);
// What the Lineup tab shows for league l in a past week, from those matchups: null until loaded; { kind: 'empty' }
// (Sleeper's [] for a week the league had no games), { kind: 'missing' } (your team isn't in it); otherwise
// { kind: 'h2h' | 'guillotine' | 'nomatch', points, oppName, oppPoints, margin, result, median, place, bestBall,
//   starters: [{ slot, player, sub }], bench: [player], autoSubs } where a player is { id, name, pos, team, points,
//   statLine, subFor } and sub is the auto-sub you named who counts in that slot (F32: his points count, as on the
//   Scoreboard). Points are Sleeper's players_points; a Best Ball league's starters are the ones Best Ball picks.
export function pastWeekModel(l, week) {
    const cached = cachedFor(l, week);
    if (!cached) return null;
    const matchups = cached.matchups;
    if (!matchups.length) return { kind: 'empty' };
    const mine = l.rosterId != null ? matchups.find(e => e.roster_id === l.rosterId) : null;
    if (!mine) return { kind: 'missing' };
    const slot = slotFor(l, week), old = !!l.currentId;
    const o = otherWeeks.get(slot);
    const base = { week, old, season: seasonOf(l), playerMap: cachedPlayerMap || {}, projections: null, games: (o && o.games) || {}, times: (o && o.times) || {} };
    const subbed = autoSubbedEntry(l, mine, { ...base, past: true });
    const meta = resolvedMeta.get(l.leagueId) || (l.teamNames ? { teamNames: l.teamNames, median: l.medianMatch ?? null, guillotine: l.guillotine ?? null } : { teamNames: {}, median: null, guillotine: null });
    const res = withPlayoff(leagueResult(l, subbed.applied.length ? matchups.map(e => (e === mine ? subbed.entry : e)) : matchups, meta, base), playoffStatusFor(l, week), inPlayoffs(l, week));
    const pts = mine.players_points || {};
    const player = (id) => {
        const p = playerInfo(id, mine, base);
        // An earlier season: Sleeper only knows his team today.
        return { id, name: p.name, pos: p.pos, team: old && p.pos !== 'DEF' ? null : p.team, points: typeof pts[id] === 'number' ? pts[id] : 0, statLine: statLineOf(slot, id, p.pos, 'post'), subFor: null };
    };
    const bestBall = isBestBallLeague(l);
    const raw = (mine.starters || []).map(String);
    const slots = Array.isArray(l.starterSlots) && l.starterSlots.length === raw.length ? l.starterSlots : null;
    const subOf = new Map(subbed.applied.map(a => [String(a.starter), String(a.sub)]));
    let starters;
    if (bestBall && slots) {
        // Best Ball: the lineup it picks from the week's points (as leagueResult scores it), each in the first slot it fits.
        const ids = starterIdsOf(mine, { bestBall: true, slots, posOf: (id) => positionOf(l, id, base.playerMap) }).map(String);
        const left = [...ids];
        starters = slots.map(slot => {
            const i = left.findIndex(id => fitsSlot(slot, positionOf(l, id, base.playerMap)));
            return { slot, player: i < 0 ? null : player(left.splice(i, 1)[0]), sub: null };
        });
    } else {
        starters = raw.map((id, i) => ({ slot: slots ? slots[i] : null, player: id && id !== '0' ? player(id) : null, sub: subOf.has(id) ? player(subOf.get(id)) : null }));
    }
    const shown = new Set(starters.filter(s => s.player).map(s => s.player.id));
    const bench = (mine.players || []).map(String).filter(id => id && id !== '0' && !shown.has(id)).map(player);
    starters.forEach(s => { if (s.sub) { const b = bench.find(p => p.id === s.sub.id); if (b) b.subFor = s.player ? s.player.name : null; } });
    bench.sort((a, b) => b.points - a.points);
    const out = { kind: res.kind, bestBall, starters, bench, autoSubs: subbed.applied.length, points: res.me ? res.me.points : pointsOf(subbed.entry) };
    // Best possible (S41 round 4, owner's pick): the most your roster could have scored that week in the league's slots,
    // from the same points (Best Ball's lineup, without the taxi squad or IR as they stand now: the matchup doesn't say
    // who was where). Not for Best Ball (Sleeper already picks it) or without the league's slots.
    if (!bestBall && slots) {
        const away = new Set((l.roster || []).filter(p => p.isTaxi || p.isReserve).map(p => String(p.id)));
        const pool = (mine.players || []).map(String).filter(id => !away.has(id) || raw.includes(id) || subOf.has(id));
        const best = [...bestBallLineup(slots, pool, (id) => (typeof pts[id] === 'number' ? pts[id] : 0), (id) => positionOf(l, id, base.playerMap))];
        const total = Math.round(best.reduce((t, id) => t + (typeof pts[id] === 'number' ? pts[id] : 0), 0) * 10) / 10;
        out.best = { points: total, left: Math.max(0, Math.round((total - out.points) * 10) / 10) };
    }
    if (res.kind === 'h2h') {
        Object.assign(out, { oppName: res.oppName, oppPoints: res.them.points, margin: res.margin, result: res.margin > 0 ? 'W' : (res.margin < 0 ? 'L' : 'T'), median: res.median });
    } else if (res.kind === 'guillotine') out.place = res.place;
    return out;
}

// One side's players as the Simulator takes them. On a bye: left out like Out (no projection, so he'd count at his season
// average; Sunday live check).
const simPlayers = (side) => side.starters.map(p => ({ id: p.id, pos: p.pos, team: p.team, actual: p.actual, shareLeft: p.shareLeft, projected: p.projected, playP: p.playP, excluded: (p.out && !(p.playP < 1)) || p.onBye }));
// The win-chance runs share one worker (sim/winChance.js), so they take turns.
let simQueue = Promise.resolve();
const queued = (fn) => (simQueue = simQueue.then(fn, fn));

// The swing matchups' win chances, once per set of scores (a redraw with the same scores keeps them).
async function addWinChances() {
    const ctx = weekCtx();
    if (ctx.past) return; // a past week is final: nothing left to win (S28)
    const built = buildRows(ctx);
    if (!weekStarted(built.rows, ctx)) return;
    // Not for a matchup too early to call: a chance from one or two players' games says little (and saves the work).
    // Nor for Best Ball (round 12 replay): the Simulator plays the lineup Sleeper shows now, but in Best Ball anyone on
    // the bench with a game left can still replace a starter's score, so its number could be far off (49% here beside
    // 79.5% on the Lineup tab's card, for the same matchup). Those are ordered by the gap left instead (swingOrder).
    const swings = built.rows.filter(r => r.res.kind === 'h2h' && r.res.status === 'swing' && !r.res.early && !r.res.bestBall);
    const key = `${ctx.week}|` + swings.map(r => `${r.league.leagueId}:${r.res.me.points}:${r.res.them.points}:${r.res.me.live.length}:${r.res.them.live.length}`).join('|');
    if (!swings.length || key === view.chancesKey) return;
    view.chancesKey = key;
    view.chances = new Map(); // last scores' percents don't stay up beside new scores
    view.chancesWeek = ctx.week;
    try {
        view.chances = await matchupWinChances(swings.map(r => ({ key: r.league.leagueId, score: r.res.score, mine: simPlayers(r.res.me), theirs: simPlayers(r.res.them) })),
            { season: ctx.season, week: ctx.week });
    } catch (e) {
        view.chances = new Map();
    }
    renderThisWeek();
}

// The root-for board's stakes (S27, owner's choice) need a win chance for every open matchup, not just those in Still in
// play: before kickoff and while too early to call too, on the same Simulator runs Refresh already makes. Kept apart from view.chances, so the tiles and Still in play show
// exactly what they did before. Not Best Ball (the Simulator can't play its bench; S21) and not a past week.
// Only while the Scoreboard is open (where the board is): the Dashboard and the Lineup tab load the same matchups, and
// shouldn't start Simulator runs (and their score-history requests) for a board nobody is looking at.
const onDashboard = () => !!document.getElementById('setupTab')?.classList.contains('active');
const onScoreboard = () => !!document.getElementById('scoreboardTab')?.classList.contains('active');
async function addBoardChances() {
    const ctx = weekCtx();
    if (ctx.past || !onScoreboard()) return;
    const open = buildRows(ctx).rows.filter(r => r.res.kind === 'h2h' && r.res.status === 'swing' && !r.res.bestBall && chanceOf(ctx, r.league.leagueId) == null);
    const key = `${ctx.week}|` + open.map(r => `${r.league.leagueId}:${r.res.me.points}:${r.res.them.points}:${r.res.me.live.length}:${r.res.them.live.length}`).join('|');
    if (!open.length || key === view.boardKey) return;
    view.boardKey = key;
    let got;
    try {
        got = await matchupWinChances(open.map(r => ({ key: r.league.leagueId, score: r.res.score, mine: simPlayers(r.res.me), theirs: simPlayers(r.res.them) })),
            { season: ctx.season, week: ctx.week });
    } catch (e) {
        got = new Map();
    }
    view.boardChances = got;
    view.boardChancesWeek = ctx.week;
    if (got.size) renderThisWeek();
}
const boardChanceOf = (ctx, leagueId) => chanceOf(ctx, leagueId) ?? (view.boardChancesWeek === ctx.week ? view.boardChances.get(leagueId) : undefined);

// Every Sleeper league's result from the cache, in your league order.
function buildRows(ctx) {
    const week = ctx.week;
    const base = { week, old: ctx.old, season: ctx.season, playerMap: cachedPlayerMap || {}, projections: ctx.projections, games: ctx.games, times: ctx.times };
    const rows = [];
    (ctx.leagues || State.leagues || []).filter(isSleeperLeague).forEach(l => {
        const cached = cachedFor(l, week);
        const matchups = cached ? cached.matchups : null;
        // A league whose last fetch failed keeps any scores it had (the note under the list names it).
        if (failedFor(ctx.slot).get(l.leagueId) && !matchups) { rows.push({ league: l, res: { kind: 'failed' } }); return; }
        if (!matchups) { rows.push({ league: l, res: { kind: 'pending' } }); return; }
        // Sleeper answers [] for a week the league had no games (S28: a week before the league started, say).
        if (!matchups.length) { rows.push({ league: l, res: { kind: 'empty' } }); return; }
        if (!l.rosterId) { rows.push({ league: l, res: { kind: 'missing' } }); return; }
        const meta = resolvedMeta.get(l.leagueId) || (l.teamNames ? { teamNames: l.teamNames, median: l.medianMatch ?? null, guillotine: l.guillotine ?? null } : { teamNames: {}, median: null, guillotine: null });
        // Your auto-subs (F32): your entry with the subs you named that count, as Sleeper's app scores it.
        const mine = matchups.find(e => e.roster_id === l.rosterId);
        const subbed = autoSubbedEntry(l, mine, { ...base, past: !!ctx.past });
        const res = leagueResult(l, subbed.applied.length ? matchups.map(e => (e === mine ? subbed.entry : e)) : matchups, meta, base);
        if (subbed.applied.length) res.autoSubs = subbed.applied.map(a => ({ ...a, starterName: shortName(playerInfo(a.starter, mine, base).name), subName: shortName(playerInfo(a.sub, mine, base).name) }));
        rows.push({ league: l, res: withPlayoff(res, playoffStatusFor(l, week), inPlayoffs(l, week)) });
    });
    return { rows };
}

// A playoff week (S62): the league's bracket status on its result (res.po), and no median line (Sleeper plays no median
// game in the playoffs). A game Sleeper pairs you in while the brackets say you're out or on a bye (a league that
// matches its other teams up anyway) is a consolation game: it can't win the title.
const inPlayoffs = (l, week) => Number(l.playoffStart) > 0 && week >= l.playoffStart;
function withPlayoff(res, po, playoffWeek) {
    // A playoff week with no status yet (brackets not loaded, or last round's winners not in, F52): still no median game.
    if (!po && playoffWeek && res.kind === 'h2h') return { ...res, median: null };
    if (!po || res.kind === 'guillotine') return res;
    let status = po;
    if (res.kind === 'h2h' && (po.kind === 'bye' || po.kind === 'out')) status = { ...po, kind: 'consolation' };
    // The brackets name a game Sleeper hasn't paired yet: as before, "No matchup this week".
    if (res.kind === 'nomatch' && (isTitleGame(po) || isConsolationGame(po))) return res;
    return { ...res, po: status, ...(res.kind === 'h2h' ? { median: null } : {}) };
}

// The player map and each league's names, resolved after each load for the draws (which are synchronous).
let cachedPlayerMap = null;
// The Season and Playoffs views (S47, week/seasonView.js): it fetches and draws; this is what it reads of the app.
const playerInfoOf = (id) => {
    const p = (cachedPlayerMap || {})[id];
    return p ? { name: p.first_name ? `${p.first_name} ${p.last_name}`.trim() : (p.full_name || p.last_name || id), pos: fantasyPosition(p) || p.position || '', team: p.team || null } : null;
};
const seasonView = createSeasonView({
    leagues: () => (State.leagues || []).filter(l => isSleeperLeague(l) && l.rosterId),
    week: () => State.recapNflWeek ?? State.currentNflWeek,
    shownWeek: () => weekCtx().week, // the week its own button opens: the one chosen with the arrows, if any (F36)
    liveWeek: () => State.currentNflWeek ?? 0,
    // The recap week is over: a week Sleeper has moved on from, or the live week with every game Final.
    weekFinal: () => {
        const live = State.currentNflWeek, recap = State.recapNflWeek ?? live;
        return live != null && recap != null && (recap < live || weekFinal({ games: State.gamesByTeam || {} }));
    },
    season: () => State.currentNflSeason,
    isBestBall: isBestBallLeague,
    isGuillotine,
    byeWeek: (team) => getByeWeek(team, State.currentNflSeason),
    playerInfo: playerInfoOf,
    autoSubbed: (l, entry, week, past, games) => autoSubbedEntry(l, entry, { week, season: State.currentNflSeason, games, past, playerMap: cachedPlayerMap || {} }).entry,
    namesAutoSubs,
    scoreOf: finalScoreOf, // a finished week's score; Best Ball's own lineup, as on the tiles (F54)
    // A week's stats are kept (for the auto-subs' status) only where you named auto-subs that week.
    keepStats: (week, raw) => {
        if ((State.leagues || []).some(l => isSleeperLeague(l) && Object.keys(autoSubsFor(l.leagueId, State.currentNflSeason, week)).length)) setWeekStats(week, raw);
    },
    openGames: (week) => (week === State.currentNflWeek ? (State.gamesByTeam || {}) : {}),
    ensureOpenWeek: () => Promise.resolve(refreshGameTimes()).catch(() => null),
    lines: getRecapLines,
    redraw: () => renderThisWeek(),
});
// An earlier season's (S63): the same views on that season's leagues, every week of it over. One a season, for the visit.
const oldSeasonViews = new Map();
function oldSeasonView(season) {
    if (!oldSeasonViews.has(season)) oldSeasonViews.set(season, createSeasonView({
        leagues: () => pastSeason(season)?.leagues || [],
        week: () => (seasonOver(season) ? 18 : lastWeekOf(season)), // 18: past the last of its weeks, so Full season is there too
        shownWeek: () => weekCtx().week,
        liveWeek: () => (seasonOver(season) ? 19 : lastWeekOf(season) + 1),
        weekFinal: () => true,
        over: true,
        season: () => season,
        isBestBall: isBestBallLeague,
        isGuillotine,
        // Sleeper only knows a player's team today, so no byes; and one with no team now still counts.
        byeWeek: () => null,
        playerInfo: (id) => { const p = playerInfoOf(id); return p && { ...p, team: p.team || NO_TEAM }; },
        autoSubbed: (l, entry, week) => autoSubbedEntry(l, entry, { week, season, games: {}, past: true, playerMap: cachedPlayerMap || {} }).entry,
        namesAutoSubs,
        scoreOf: finalScoreOf,
        keepStats: (week, raw) => { if ((pastSeason(season)?.leagues || []).some(l => namesAutoSubs(l, week))) weekStats.set(oldSlot(season, week), raw); },
        openGames: () => ({}),
        ensureOpenWeek: () => Promise.resolve(),
        lines: getRecapLines,
        redraw: () => renderThisWeek(),
    }));
    return oldSeasonViews.get(season);
}
const NO_TEAM = 'FA';
// The Season and Playoffs views the Scoreboard shows: this season's, or the one picked in the year menu's.
const shownSeason = () => (view.season != null ? oldSeasonView(view.season) : seasonView);
export const setScoreboardMode = (mode) => {
    const done = shownSeason().setMode(mode);
    document.querySelector('#thisWeekCard .segmented-btn[aria-pressed="true"]')?.focus();
    announceMode();
    return done;
};
export const showAllSeason = (list) => shownSeason().toggleAll(list);
export const toggleSeasonPlayer = (key) => { shownSeason().toggleOpen(key); const f = [...document.querySelectorAll('#thisWeekCard [data-key]')].find(b => b.dataset.key === key); f?.focus(); };
function announceMode() {
    const el = document.getElementById('scoreboardWeekAnnouncer');
    const sv = shownSeason(), year = view.season != null ? `${view.season} ` : '';
    if (el && sv.mode !== 'week') el.textContent = year + (sv.mode === 'playoffs' ? 'Playoffs: your playoff picture, MVPs and LVPs' : `${sv.title} MVPs and LVPs`);
    else if (el) announceWeek();
}
const resolvedMeta = new Map();
const maxSubsAsked = new Map(); // leagueId -> Promise of its max_subs (undefined when the fetch failed)
async function resolveForDraw() {
    try { cachedPlayerMap = await getSleeperPlayerMap(); } catch (e) { /* names fall back to ids */ }
    // A league synced before F32 hasn't saved its auto-subs setting: read once per visit, kept on the league in memory
    // (the next sync saves it).
    await Promise.all((State.leagues || []).filter(l => isSleeperLeague(l) && l.maxSubs === undefined && !isBestBallLeague(l)).map(async l => {
        if (!maxSubsAsked.has(l.leagueId)) maxSubsAsked.set(l.leagueId, getSleeperLeague(l.leagueId).then(d => Number(d && d.settings && d.settings.max_subs) || 0).catch(() => undefined));
        const n = await maxSubsAsked.get(l.leagueId);
        if (n !== undefined && l.maxSubs === undefined) l.maxSubs = n;
    }));
    await Promise.all((State.leagues || []).filter(isSleeperLeague).map(async l => {
        if (l.teamNames && typeof l.medianMatch === 'boolean') { resolvedMeta.delete(l.leagueId); return; }
        resolvedMeta.set(l.leagueId, await leagueMeta(l));
    }));
}

// The "mark the leagues you pay for" hint, until you dismiss it (owner, round 5) or mark one.
function paidHintDismissed() {
    try { return localStorage.getItem(KEYS.mls.paidHintDismissed) === '1'; } catch (e) { return false; }
}
// "Show all N" under the in-play list: every swing, until the week changes; then "Show less" folds it back (S27 round 2,
// owner: every Show all on the Scoreboard gets a way back). The button keeps focus across the redraw.
export function showAllSwings() {
    const week = weekCtx().week;
    view.allSwingsWeek = view.allSwingsWeek === week ? null : week;
    renderThisWeek();
}
// The button under a capped list: "Show all N" while capped, "Show less" once opened.
const moreButton = (action, list, total, cap, open) => total <= cap ? '' :
    `<button type="button" class="btn-bare mls-week-show-all" data-action="${action}"${list ? ` data-list="${escapeHtml(list)}"` : ''} data-focus-key="more|${escapeHtml(list || action)}" aria-expanded="${open}">${open ? 'Show less' : `Show all ${total}`}</button>`;
export function dismissPaidHint() {
    try { localStorage.setItem(KEYS.mls.paidHintDismissed, '1'); } catch (e) { /* hidden for this visit only */ }
    renderThisWeek();
}

// --- Drawing ---
// AUTO-SUB after a league's name (F32): its score counts an auto-sub you named. Its title names who.
const autoSubChip = (res) => (res && res.autoSubs && res.autoSubs.length
    ? ' ' + autoSubBadgeMarkup({ text: `Counts your auto-sub${res.autoSubs.length > 1 ? 's' : ''}: ${res.autoSubs.map(a => `${a.subName} for ${a.starterName}`).join(', ')}` }) : '');
const fmt = (n) => (Number(n) || 0).toFixed(1);
const signed = (n) => n > 0 ? `+${fmt(n)}` : (n < 0 ? `−${fmt(-n)}` : '0.0');
const leagueName = (l) => escapeHtml(l.name || 'Unnamed league');
const playerList = (players) => players.length
    ? players.map(p => `${playerNameHTML(p)} <span class="mls-week-pos">${escapeHtml(p.pos)}</span>`).join(', ')
    : 'nobody left';
const liveOf = (side) => [...side.live, ...side.liveBench];
// What the side behind can still add (both sides' when level), for ordering a matchup with no win chance (swingOrder).
const trailReachOf = (res) => res.margin < 0 ? res.me.reach : (res.margin > 0 ? res.them.reach : Math.max(res.me.reach, res.them.reach));
// "54%", or "<1%" / ">99%" for a chance that rounds to 0 or 100 while it's still in play (someone mid-game: round 12).
const pctText = (c) => c < 0.5 ? '<1%' : (c > 99.5 ? '>99%' : `${Math.round(c)}%`);
// Who's favored, for the percent's color (S36 round 5, owner's choice B): green at 50% or more, red under, on the tiles,
// Still in play, the Lineup tab's strip and the Final Window. Before, every percent was green, so "3% to win" on a losing
// matchup read like good news. c in percent (0-100).
const chanceTone = (c) => c >= 50 ? 'is-fav' : 'is-dog';
// Who's left, by name only when it's a few (owner, after the Thursday-night pass: every name on both sides, early in the
// week, made the Scoreboard a wall of text). More than this many: just how many.
const NAMES_UP_TO = 4;
const liveText = (players) => players.length > NAMES_UP_TO ? `${players.length} to play` : playerList(players);
// "Median: L (4th of 6)": the median game's result as it stands, and your place among every team's score (owner,
// round 9). Before kickoff, just that the league plays it.
const medianText = (med, started) => started ? `Median: ${med.above ? 'W' : 'L'} (${ordinal(med.rank)} of ${med.of})` : 'Plays the median';
export const PREV_ICON = `<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"></polyline></svg>`;
export const NEXT_ICON = `<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg>`;
const TILE_ARROW = `<svg class="mls-week-tile-go" aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg>`;

// An earlier season with nothing to show (S63): Sleeper didn't answer, or you weren't in any of these leagues then.
function oldEmptyHTML(ctx) {
    const failed = pastSeason(ctx.season)?.failed || [];
    if (!pastSeason(ctx.season) || failed.length) {
        return `<div class="mls-week-empty" role="status"><p class="text-helper">The ${ctx.season} season didn't load from Sleeper. Check your connection and try again.</p>
            <button type="button" class="btn btn-secondary mls-btn-sm" data-action="refreshThisWeek">Try again</button></div>`;
    }
    return `<p class="text-helper mls-week-empty">${pastSeason(ctx.season).leagues.length ? `No matchups in week ${ctx.week}.` : `You weren't in any of these leagues in ${ctx.season}.`}</p>`;
}

// Outside the regular season Sleeper's week is 0 or counts preseason or playoff weeks, so with manual leagues alone (F37)
// there's no week to enter a result for.
const outOfSeason = () => !(State.currentNflWeek >= 1) || (!!State.currentSeasonType && State.currentSeasonType !== 'regular');
function weekStarted(rows, ctx) {
    if (Object.keys(ctx.times).some(team => kickedOff(ctx, team))) return true;
    return rows.some(r => (r.res.kind === 'h2h' && (r.res.me.points !== 0 || r.res.them.points !== 0)) || (r.res.kind === 'guillotine' && r.res.me.points !== 0));
}
function weekFinal(ctx) {
    const teams = Object.keys(ctx.games);
    return teams.length > 0 && teams.every(t => ctx.games[t].state === 'post');
}
function firstKickoffLabel(ctx) {
    const times = Object.values(ctx.times).map(iso => new Date(iso).getTime()).filter(ms => !isNaN(ms)).sort((a, b) => a - b);
    return times.length ? formatKickoffLabel(new Date(times[0]).toISOString()) : '';
}

// Competing or rebuilding (S28). Your switch says what a league is doing now, so an earlier season's has none.
const directionOf = (l) => (l.currentId ? null : leagueDirection(getPowerLeagueKind(l), !!l.powerCompeting));

// Everything the three views draw from: the Scoreboard tab, the Dashboard's line and the Lineup tab's strip.
function buildModel(ctx = weekCtx()) {
    const sleeperLeagues = (ctx.leagues || State.leagues || []).filter(isSleeperLeague);
    // An earlier season's manual leagues: the ones with a result entered that week, only to read.
    const manualLeagues = (State.leagues || []).filter(l => !isSleeperLeague(l) && (!ctx.old || resultFor(l, ctx.week, seasonKey(ctx.season))));
    const manualOnly = !ctx.old && !sleeperLeagues.length && manualLeagues.length > 0;
    if (!ctx.old && ((!sleeperLeagues.length && !manualOnly) || ctx.week == null)) return { ctx, sleeperLeagues, manualLeagues, manualOnly, rows: [] };
    if (manualOnly && outOfSeason()) return { ctx, sleeperLeagues, manualLeagues, manualOnly, rows: [], outOfSeason: true };
    const { rows } = buildRows(ctx);
    // A swing by the rule of thumb that the Simulator calls settled (under 0.5% or over 99.5%: it rounds to 0% or 100%)
    // counts as effectively decided (owner, round 5): "0% to win" under "Still in play" contradicted itself. Not while
    // anyone on either side is mid-game (round 12): a live game can still swing more than any model of it allows.
    const midGame = (side) => side.starters.some(p => p.gameState === 'in');
    rows.forEach(r => {
        if (r.res.kind !== 'h2h') return;
        // A past week is final (S28): every matchup done, called, whatever the game states say (they're unknown when
        // that week's scoreboard didn't load, which would leave everyone live).
        if (ctx.past) { r.res = { ...r.res, status: 'done', early: false }; return; }
        if (r.res.status !== 'swing') return;
        if (midGame(r.res.me) || midGame(r.res.them)) return;
        const c = chanceOf(ctx, r.league.leagueId);
        if (c != null && (c < 0.5 || c > 99.5)) r.res = { ...r.res, status: 'decided', early: false, settledBySim: true };
    });
    // A playoff week (S62): the record and its splits, Biggest win and Still in play count the games that can still
    // win something (the regular season's, the title run's); consolation and place games have their own record.
    const h2h = rows.filter(r => r.res.kind === 'h2h' && !isConsolationGame(r.res.po));
    // Consolation (the losers' bracket) and place games (3rd, 5th: owner, S62 round 2) each have their own group and record.
    const consolation = rows.filter(r => r.res.kind === 'h2h' && r.res.po && r.res.po.kind === 'consolation');
    const place = rows.filter(r => r.res.kind === 'h2h' && r.res.po && r.res.po.kind === 'place');
    const listed = rows.filter(r => r.res.kind === 'h2h' || r.res.kind === 'guillotine');
    // With manual leagues alone, a recap week is over once Sleeper is on the next one, even if its games didn't load.
    const over = ctx.past || (manualOnly && ctx.week < State.currentNflWeek);
    const started = over || weekStarted(rows, ctx);
    const final = over || (started && weekFinal(ctx));
    // Manual leagues (improvements S60): once the week is Final, a Won / Lost / Tied tile each; the results you entered
    // count in the record and its splits like a decided matchup.
    const manual = final ? manualLeagues
        .map(l => { if (!ctx.old) refreshManualRecord(l, seasonKey(State.currentNflSeason)); return { league: l, result: resultFor(l, ctx.week, seasonKey(ctx.season)) }; }) : [];
    const entered = manual.filter(r => r.result);
    const sumRow = (league, result, status, early) => ({
        result, paid: !!league.paid, group: league.leagueType === 'dynasty' ? 'dynasty' : 'redraft', keeper: league.leagueType === 'keeper',
        direction: directionOf(league), status, early,
    });
    const sum = summarize([...h2h.map(r => sumRow(r.league, r.res.result, r.res.status, r.res.early)),
        ...entered.map(r => sumRow(r.league, r.result, 'done', false))]);
    const consSum = summarize(consolation.map(r => sumRow(r.league, r.res.result, r.res.status, r.res.early)));
    const placeSum = summarize(place.map(r => sumRow(r.league, r.res.result, r.res.status, r.res.early)));
    // "Playoffs 1–0" once every game it counts is a title game, else "Record".
    const playoffsOnly = h2h.length > 0 && h2h.every(r => isTitleGame(r.res.po)) && !entered.length;
    const pending = rows.some(r => r.res.kind === 'pending') || (!!ctx.old && !pastSeason(ctx.season));
    return { ctx, sleeperLeagues, manualLeagues, manualOnly, rows, h2h, consolation, consSum, place, placeSum, playoffsOnly, listed, started, final, sum, pending, manual, entered };
}

// "Week 7 recap" once a game has kicked off, "Week 7 matchups" before.
const titleText = (m) => `Week ${m.ctx.week} ${m.started ? 'recap' : 'matchups'}`;
function summaryText(m) {
    if (m.manualOnly && !m.final && !Object.keys(m.ctx.games).length) return view.loading ? 'Loading…' : '';
    if (m.pending && !m.listed.length) return isLoading(m.ctx) ? 'Loading matchups…' : (m.ctx.old ? '' : 'Open to load your matchups');
    if (!m.started) return `starts ${firstKickoffLabel(m.ctx) || 'soon'}`;
    const counted = m.h2h.length - m.sum.tooEarly + (m.entered ? m.entered.length : 0);
    // The consolation and place records are chips in the splits row; the header names them only when nothing else
    // counts (round 2: three lines on a phone).
    const cons = counted ? 0 : (m.consolation || []).length - (m.consSum ? m.consSum.tooEarly : 0);
    const place = counted ? 0 : (m.place || []).length - (m.placeSum ? m.placeSum.tooEarly : 0);
    return [
        counted || (m.manualOnly && m.final) ? `${m.playoffsOnly ? 'Playoffs' : 'Record'} ${recordText(m.sum.all)}` : '',
        cons ? `Consolation ${recordText(m.consSum.all)}` : '',
        place ? `Place games ${recordText(m.placeSum.all)}` : '',
        m.sum.stillLive ? `${m.sum.stillLive} still live` : '',
        m.sum.tooEarly ? `${m.sum.tooEarly} too early to call` : '',
        m.manualOnly && m.final && m.manual.length > m.entered.length ? `${m.manual.length - m.entered.length} to enter` : '',
    ].filter(Boolean).join(' · ');
}

// One league's tile in the Scoreboard's grid (owner's pick, round 6: tiles, closest games first). Tapping it opens that
// league's Lineup tab, whose strip has the matchup's detail. The same shape at every width (round 9):
//     League name (whole) $                         115.7
//     vs tbuckler93                                  97.6
//     [W] +18.1 · Median: W (4th of 12)                 >
// The name always starts at the tile's edge: the W/L sits with the margin at the foot (the edge's color says it too)
// and the "$" after the name (owner, round 9: badges in front of the names made the tiles look uneven).
// Which lineup a tile opens: the league, and a past week's week (S41) and season (S63).
const lineupAttrs = (l, ctx) => `data-league-id="${escapeHtml(l.currentId || l.leagueId)}"${ctx.past ? ` data-week="${ctx.week}"` : ''}${ctx.old ? ` data-season="${ctx.season}"` : ''}`;
function tileHTML(r, started, ctx, final) {
    const l = r.league, res = r.res;
    // The foot's two lines (round 12: one wrapping line left a "·" dangling at the end of it): the result and how it
    // stands now (chip, margin, then the win chance or who's left), and under it the league's context (the median,
    // a guillotine place).
    const status = [], context = [];
    let closeCall = '', tone = 'pre', chip = '', youPts = '', oppLabel, oppPts = '', margin = null;
    if (res.kind === 'guillotine') {
        const g = res.place;
        tone = 'guillotine';
        // Before kickoff every team is on 0, so a place ("1st of 10") would mean nothing: just how many are alive.
        context.push(!g ? 'Guillotine' : (started ? `Guillotine: ${ordinal(g.rank)} of ${g.of} alive` : `Guillotine: ${g.of} alive`));
        if (g && started && res.me.live.length) status.push(`${res.me.live.length} still to play`);
        oppLabel = !g ? 'Your team has been chopped' : (!started ? 'Lowest score is chopped' : (g.rank === g.of ? 'Next team up' : 'Chop line'));
        if (g && started) { youPts = fmt(res.me.points); oppPts = fmt(g.against); margin = g.cushion; }
    } else {
        // Best Ball on the opponent's line, not in the foot, where it wrapped onto a line of its own (owner, round 11).
        // The opponent's name gives way (ellipsis) before it does.
        oppLabel = `<span class="mls-week-tile-opp">vs ${escapeHtml(res.oppName)}</span>${res.bestBall ? '<span class="mls-week-tile-fmt">· Best Ball</span>' : ''}`;
        if (started && res.early) {
            // Scores, but no W/L or margin yet (owner: a W or L before 4 players a side have played is a guess).
            youPts = fmt(res.me.points); oppPts = fmt(res.them.points);
            status.push('Too early to call');
            if (res.median) context.push(medianText(res.median, false));
        } else if (started) {
            if (res.median) context.push(medianText(res.median, started));
            tone = res.result === 'W' ? 'win' : (res.result === 'L' ? 'loss' : 'tie');
            chip = weekResultMarkup(res.result);
            youPts = fmt(res.me.points); oppPts = fmt(res.them.points); margin = res.margin;
            // Final and within a point: a line of its own (an easter egg, improvements E1). Half of a two-week round isn't won or lost.
            if (final && !inTwoWeekRound(l, ctx.week)) closeCall = closeCallLine(margin);
            // A matchup still in play: its win chance beside the margin (owner, round 12, with the shorter list).
            const chance = res.status === 'swing' ? chanceOf(ctx, l.leagueId) : null;
            if (chance != null) status.push(`<span class="mls-week-tile-chance ${chanceTone(chance)}">${pctText(chance)} to win</span>`);
        } else if (res.median) context.push(medianText(res.median, started));
    }
    const marginHTML = margin != null ? `<span class="mls-week-tile-margin${margin < 0 ? ' is-behind' : ''}">${signed(margin)}</span>` : '';
    const lead = [chip, marginHTML].filter(Boolean).join(' ');
    const sep = '<span class="mls-week-tile-sep"> · </span>';
    const line = (items) => items.length ? `<span class="mls-week-tile-line">${items.join(sep)}</span>` : '';
    const foot = line([lead, ...status].filter(Boolean)) + line(context)
        + (closeCall ? `<span class="mls-week-tile-line egg-line">${closeCall}</span>` : '');
    const inner = `<span class="mls-week-tile-top"><span class="mls-week-name">${leagueName(l)}</span>${l.paid ? ' ' + paidBadgeMarkup() : ''}${autoSubChip(res)}</span>
            <span class="mls-week-tile-pts is-you">${youPts}</span>
            <span class="mls-week-tile-who">${oppLabel}${res.po ? ' ' + playoffChipMarkup(res.po.kind, playoffLabel(res.po)) : ''}</span><span class="mls-week-tile-pts">${oppPts}</span>
            <span class="mls-week-tile-foot"><span class="mls-week-tile-notes">${foot}</span>${TILE_ARROW}</span>`;
    // A past week's tile (S28 round 3 showed the result only, since the Lineup tab knew only this week) opens that week's
    // lineup, read-only (S41).
    // A game that can't win the title is dimmed (S62 round 2), so the title games stand out.
    return `<li class="mls-week-tile is-${tone}${isConsolationGame(res.po) ? ' is-cons' : ''}">
        <button type="button" class="mls-week-tile-btn" data-action="openLeagueLineup" ${lineupAttrs(l, ctx)} aria-label="${leagueName(l)}: open its ${ctx.past ? `week ${ctx.week} ` : ''}lineup">
            ${inner}
        </button>
    </li>`;
}

// A manual league's tile (improvements S60): no matchup to show, so Won / Lost / Tied for the week, once it's Final.
// Tapping the one that's on clears it. Past weeks too; any week can also be fixed in the Setup tab's Results.
const RESULT_WORDS = { W: 'Won', L: 'Lost', T: 'Tied' };
function manualTileHTML(r, ctx) {
    const l = r.league, id = escapeHtml(l.leagueId), name = leagueName(l);
    const tone = r.result === 'W' ? 'win' : r.result === 'L' ? 'loss' : r.result === 'T' ? 'tie' : 'pre';
    const rec = l.record ? `${l.record.wins}\u2013${l.record.losses}${l.record.ties ? `\u2013${l.record.ties}` : ''}` : '';
    const note = r.result ? (rec ? `Season ${rec}` : 'Playoff week') : `How did week ${ctx.week} go?`;
    // An earlier season's result (S63) is only to read: the Results grid is this season's.
    if (ctx.old) {
        return `<li class="mls-week-tile mls-week-manual is-${tone}"><div class="mls-week-manual-box">
            <span class="mls-week-tile-top"><span class="mls-week-name">${name}</span>${l.paid ? ' ' + paidBadgeMarkup() : ''}</span>
            <span class="mls-week-tile-who">Manual league</span><span class="mls-week-tile-line">${weekResultMarkup(r.result)}</span></div></li>`;
    }
    const btn = (res) => `<button type="button" class="segmented-btn${r.result === res ? ' active' : ''}" data-action="setManualResult" data-league-id="${id}" data-week="${ctx.week}" data-result="${res}" aria-pressed="${r.result === res ? 'true' : 'false'}">${RESULT_WORDS[res]}</button>`;
    return `<li class="mls-week-tile mls-week-manual is-${tone}">
        <div class="mls-week-manual-box">
            <span class="mls-week-tile-top"><span class="mls-week-name">${name}</span>${l.paid ? ' ' + paidBadgeMarkup() : ''}</span>
            <span class="mls-week-manual-row"><span class="mls-week-tile-who">${note}</span><button type="button" class="btn-bare mls-week-manual-past" data-action="goToManualResults" data-league-id="${id}" aria-label="Past weeks: ${name}'s results">Past weeks<svg class="mls-week-manual-go" aria-hidden="true" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg></button></span>
            <div class="segmented mls-week-manual-seg" role="group" aria-label="Week ${ctx.week} result, ${name}">${['W', 'L', 'T'].map(btn).join('')}</div>
        </div>
    </li>`;
}

// The record's split groups, for the Scoreboard and the image: Paid | Free once a league is marked paid, Redraft |
// Dynasty, and Median where it's played. A part with no league of that kind is left out (S22 round 10: "Dynasty 0–0" for
// someone with no dynasty league), and a group with no parts. A kind you have but that's too early to call keeps its 0–0.
function splitGroups(m) {
    const { sum } = m;
    const callable = m.h2h.filter(r => !r.res.early);
    // A manual league's entered result (S60) counts as a decided matchup here.
    const h2h = [...m.h2h, ...(m.entered || []).map(r => ({ league: r.league, res: { early: false } }))];
    const isDynasty = (r) => r.league.leagueType === 'dynasty';
    const direction = (r) => directionOf(r.league);
    const has = {
        Paid: h2h.some(r => r.league.paid), Free: h2h.some(r => !r.league.paid), Redraft: h2h.some(r => !isDynasty(r)), Dynasty: h2h.some(isDynasty),
        // Both halves once any dynasty or keeper league is in it, 0–0 included (owner, S28 round 2: "Rebuilding 1–0" on
        // its own read as a fourth kind of league, not a split of your dynasty leagues).
        Competing: h2h.some(r => direction(r) != null), Rebuilding: h2h.some(r => direction(r) != null),
    };
    const medians = callable.filter(r => r.res.median);
    const medRec = { W: medians.filter(r => r.res.median.above).length, L: medians.filter(r => !r.res.median.above).length, T: 0 };
    const anyPaid = h2h.some(r => r.league.paid);
    return [
        ...(anyPaid ? [{ label: 'By stakes', parts: [['Paid', sum.paid], ['Free', sum.free]] }] : []),
        { label: 'By format', parts: [['Redraft', sum.redraft], ['Dynasty', sum.dynasty]] },
        // Dynasty and keeper leagues only (S28), beside the format.
        { label: 'Dynasty and keeper, by direction', parts: [['Competing', sum.competing], ['Rebuilding', sum.rebuilding]] },
        ...(medians.length ? [{ label: 'Against the median', parts: [['Median', medRec]] }] : []),
        // Playoff weeks (S62): consolation and place games, apart from the record.
        ...((m.consolation || []).some(r => !r.res.early) ? [{ label: 'Consolation games', parts: [['Consolation', m.consSum.all]] }] : []),
        ...((m.place || []).some(r => !r.res.early) ? [{ label: 'Place games', parts: [['Place games', m.placeSum.all]] }] : []),
    ].map(g => ({ ...g, parts: g.parts.filter(([name]) => !(name in has) || has[name]) })).filter(g => g.parts.length);
}

// The week's biggest win and worst loss among head-to-head matchups already settled (every one once the week is final):
// a matchup still in play could still flip. Each opens that league's lineup, like its tile. '' when there's neither.
export function weekExtremes(callable, final) {
    const settled = callable.filter(r => final || r.res.status !== 'swing');
    const pick = (result, better) => settled.filter(r => r.res.result === result).reduce((a, r) => (!a || better(r.res.margin, a.res.margin) ? r : a), null);
    return { win: pick('W', (a, b) => a > b), loss: pick('L', (a, b) => a < b) };
}
function extremesHTML(callable, final, ctx) {
    const { win, loss } = weekExtremes(callable, final);
    const item = (r, label, tone) => `<button type="button" class="btn-bare mls-week-extreme is-${tone}" data-action="openLeagueLineup" ${lineupAttrs(r.league, ctx)} aria-label="${label}: ${leagueName(r.league)}, ${signed(r.res.margin)}. Open its ${ctx.past ? `week ${ctx.week} ` : ''}lineup">
        <span class="mls-week-extreme-label">${label}</span><span class="mls-week-name">${leagueName(r.league)}</span><span class="mls-week-tile-margin${r.res.margin < 0 ? ' is-behind' : ''}">${signed(r.res.margin)}</span>
    </button>`;
    const items = [win && item(win, 'Biggest win', 'win'), loss && item(loss, 'Worst loss', 'loss')].filter(Boolean);
    return items.length ? `<div class="mls-week-extremes">${items.join('')}</div>` : '';
}

function swingHTML(r, ctx) {
    const l = r.league, res = r.res;
    const chance = chanceOf(ctx, l.leagueId);
    return `<li class="mls-week-swing" data-league-id="${escapeHtml(l.leagueId)}">
        <div class="mls-week-swing-head">
            <span class="mls-week-line-name">${l.paid ? paidBadgeMarkup() + ' ' : ''}<span class="mls-week-name">${leagueName(l)}</span></span>
            <span class="mls-week-margin${res.margin < 0 ? ' is-behind' : ''}">${signed(res.margin)}</span>
        </div>
        <div class="mls-week-swing-score">You ${fmt(res.me.points)} &middot; ${escapeHtml(res.oppName)} ${fmt(res.them.points)}${chance != null ? ` <span class="mls-week-chance ${chanceTone(chance)}">${pctText(chance)} to win</span>` : ''}</div>
        <div class="mls-week-swing-live"><span class="mls-week-side">You:</span> ${liveText(liveOf(res.me))}</div>
        <div class="mls-week-swing-live"><span class="mls-week-side">Them:</span> ${liveText(liveOf(res.them))}</div>
    </li>`;
}

// The order of the tiles: the matchups still in play first (most uncertain first), then the rest by how close they are.
// Before kickoff, and once every game is final, your league order, as on the Dashboard (owner, round 9).
function tileOrder(rows, started, final, ctx) {
    if (!started || final) return rows;
    const gap = (r) => r.res.kind === 'guillotine' ? (r.res.place ? Math.abs(r.res.place.cushion) : Infinity) : Math.abs(r.res.margin);
    const swing = (r) => r.res.kind === 'h2h' && r.res.status === 'swing';
    const withChance = (r) => ({ ...r, margin: r.res.margin, winChance: chanceOf(ctx, r.league.leagueId) ?? null, trailReach: trailReachOf(r.res) });
    const early = (r) => r.res.kind === 'h2h' && r.res.early;
    const swings = rows.filter(r => swing(r) && !early(r)).map(withChance).sort(swingOrder);
    const rest = rows.filter(r => !swing(r)).sort((a, b) => gap(a) - gap(b));
    // Too early to call: last, in your league order.
    return [...swings, ...rest, ...rows.filter(early)];
}

// The Scoreboard draws the week chosen with its arrows; the Dashboard's line and the Lineup strip stay on this week
// (S28, the owner's choice), so they get their own model when the two differ.
// The Scoreboard itself is drawn only while it shows (improvements F22): showing it draws it (showTab's refreshThisWeek),
// and redrawing it hidden, about 2,000 elements, was most of what a Lineup render or a league switch rewrote.
export function renderThisWeek() {
    const m = buildModel();
    if (onScoreboard()) {
        renderScoreboard(m);
        syncSupportAsk(m);
    }
    const home = m.ctx.chosen ? buildModel(weekCtx({ scoreboard: false })) : m;
    renderSummaryLine(home);
    renderMatchupStrip(home);
}

// --- The Scoreboard's week (S28) ---
// ‹ and ›: a step to an earlier or later week, between week 1 and this week's recap. In memory; opening
// any tab but Lineup (nav.js) goes back to this week. The step's button keeps focus (the other one if it's now at the end), and the
// announcer below the card (lineup/index.html) reads out the week for screen readers.
export function stepScoreboardWeek(step) {
    const ctx = weekCtx();
    const next = stepWeek(ctx.week, step, ctx.last);
    if (next == null) return Promise.resolve();
    if (ctx.old) view.oldWeek = next;
    else {
        view.chosen = next === weekCtx({ scoreboard: false }).week ? null : next;
        view.chosenDuring = weekKey();
    }
    renderThisWeek(); // at once, from what's loaded (a load already under way for another week doesn't draw)
    focusStep(step);
    const done = refreshThisWeek();
    announceWeek();
    return done;
}
function focusStep(step) {
    const btn = (dir) => document.querySelector(`#thisWeekCard .mls-week-step[data-step="${dir}"]`);
    const keep = btn(step);
    const target = keep && !keep.disabled ? keep : btn(-step);
    if (target) target.focus();
}
// "Back to week 9" beside a past week's title (S28 round 2): one tap rather than one per week.
export function scoreboardThisWeek() {
    if (view.chosen == null) return Promise.resolve();
    view.chosen = null;
    renderThisWeek();
    const done = refreshThisWeek();
    announceWeek();
    document.querySelector('#thisWeekCard .mls-week-step[data-step="-1"]')?.focus();
    return done;
}
// The year menu (S63): an earlier season opens on its title week, in the view (Week, Regular season...) you were on; this
// season comes back to the week it was on.
export function setScoreboardSeason(season) {
    const y = Number(season) || null;
    const next = y && pastYears().some(p => p.season === y) && y !== homeYear() ? y : null;
    if (next === view.season) return Promise.resolve();
    const mode = shownSeason().mode;
    shownSeason().leave();
    view.season = next;
    view.oldWeek = null;
    const done = refreshThisWeek();
    // An earlier season's views open once its leagues are in.
    return Promise.resolve(done).then(() => {
        if (view.season !== next) return;
        if (mode !== 'week') { const d = shownSeason().setMode(mode); announceMode(); return d; }
        announceWeek();
    });
}
// "Add leagues you've left", last in the year menu and at the foot of an earlier season (S78): an open season loads again
// with them. Unchecking the last league of the year you're on leaves the menu without it: back to this season.
// from: the menu or the button it was picked from, which says it's looking and gets the focus back.
const ADD_LEFT = 'add';
export async function addLeftLeagues(from) {
    const menu = from.matches('select');
    const says = menu ? from.nextElementSibling : from;
    const before = says.innerHTML;
    if (menu) from.value = view.season ?? '';
    from.disabled = true;
    says.textContent = 'Finding your leagues…';
    const changed = await chooseLeftLeagues(onScoreboard);
    from.disabled = false;
    says.innerHTML = before;
    if (changed && view.season != null && !pastYears().some(p => p.season === view.season)) { await scoreboardThisSeason(); return; }
    if (changed && view.season != null) await refreshOldSeason();
    else if (changed) renderThisWeek();
    if (onScoreboard()) document.querySelector(`#thisWeekCard ${menu ? '.mls-year-select' : '[data-action="addLeftLeagues"]'}`)?.focus({ preventScroll: true });
}
// The year menu's choice: a season, or the last line.
export function pickYear(select) {
    return select.value === ADD_LEFT ? addLeftLeagues(select) : setScoreboardSeason(select.value);
}
export function scoreboardThisSeason() {
    const done = setScoreboardSeason(null);
    document.querySelector('#thisWeekCard .mls-year-select')?.focus();
    return done;
}
// The menu's own year for this season. While Sleeper is still on 2026 and a league has moved to 2027, 2026's weeks are in
// the menu under their old ids, so this one says Now.
const homeYear = () => (pastYears().some(p => p.season === Number(State.currentNflSeason)) ? null : Number(State.currentNflSeason));
const YEAR_ARROW = '<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>';
function yearHTML() {
    const years = pastYears(), canAdd = canAddLeft();
    if (!years.length && !canAdd) return '';
    const home = homeYear();
    const count = (n) => `${n} league${n === 1 ? '' : 's'}`;
    const options = [`<option value=""${view.season == null ? ' selected' : ''}>${home ?? 'Now'}</option>`,
        ...years.map(({ season, count: n }) => `<option value="${season}"${view.season === season ? ' selected' : ''}>${season} (${count(n)})</option>`),
        ...(canAdd ? [`<option value="${ADD_LEFT}">Add leagues you've left…</option>`] : [])];
    return `<span class="mls-year${view.season != null ? ' is-old' : ''}"><select class="mls-year-select" data-action="setScoreboardSeason" aria-label="Season">${options.join('')}</select><span class="mls-year-face" aria-hidden="true">${view.season ?? home ?? 'Now'}${YEAR_ARROW}</span></span>`
        + (view.season != null ? `<button type="button" class="btn-bare mls-week-back" data-action="scoreboardThisSeason">Back to ${home ?? 'now'}</button>` : '');
}
// Another tab was shown (nav.js). keepWeek: the Lineup tab, so coming back finds the same week (F36).
export function leaveScoreboardWeek({ keepWeek = false } = {}) {
    if (view.octopusAt != null) { view.octopusAt = null; renderThisWeek(); }
    const sv = shownSeason();
    if (sv.mode !== 'week') { sv.leave(); if (keepWeek || (view.chosen == null && view.season == null)) renderThisWeek(); }
    if (keepWeek || (view.chosen == null && view.season == null)) return;
    view.chosen = null;
    view.season = null;
    renderThisWeek();
}
function announceWeek() {
    const el = document.getElementById('scoreboardWeekAnnouncer');
    const m = buildModel();
    if (el && m.ctx.week != null) el.textContent = `${m.ctx.old ? `${m.ctx.season} ` : ''}${titleText(m)}${m.ctx.past ? ', final' : ''}`;
}

// --- The champion banner (improvements E1) ---
// Over the recap once a league's title game is final and you won it, and on the season's later weeks. By Sleeper's bracket
// or your final scores; before the NFL week moves on, by the matchup itself once the week is Final (a one-week final).
// A tap on its trophy brings out the champion octopus (an easter egg); another tap, or leaving the tab, sends him off.
function titlesWon({ ctx, rows, final }) {
    return rows.filter(({ league, res }) => {
        // Last season's league, still saved: its title is old news.
        if (ctx.season && leagueSeason(league) !== Number(ctx.season)) return false;
        const t = titleOf(league, ctx.week);
        if (!t || t.won != null) return !!t && t.won;
        return final && t.week === ctx.week && t.weeks === 1 && isTitleGame(res.po) && res.po.round === res.po.rounds && res.result === 'W';
    }).map(r => r.league);
}
function championHTML(m) {
    const won = titlesWon(m).map(l => `<strong>${leagueName(l)}</strong>`);
    if (!won.length) return '';
    const names = won.length < 3 ? won.join(' and ') : `${won.slice(0, -1).join(', ')} and ${won.at(-1)}`;
    const out = view.octopusAt != null;
    // He rises, lights up and waves once; a redraw a few seconds on finds him already there.
    const fresh = out && Date.now() - view.octopusAt < 4000;
    return `<section class="mls-champion" aria-label="League champion"><div class="mls-champion-row">
            <button type="button" class="btn-bare mls-champion-trophy" data-action="tapTrophy" data-focus-key="champion" aria-label="Trophy" aria-expanded="${out}">${TROPHY_ICON}</button>
            <p class="mls-champion-says"><span class="mls-champion-title">Champion</span> You won ${won.length === 1 ? 'the title in' : `${won.length} titles:`} ${names}.</p></div>
        ${out ? `<div class="egg-octopus is-champion${fresh ? ' is-ready' : ''}">${octopusSVG('champion')}</div>` : ''}</section>`;
}
export function tapTrophy() {
    view.octopusAt = view.octopusAt == null ? Date.now() : null;
    renderThisWeek();
}

// Only manual leagues (F37), before the week is Final: when their results can be entered, or that the app can't tell.
function manualWaitHTML({ ctx, manualLeagues }) {
    const one = manualLeagues.length === 1;
    if (!Object.keys(ctx.games).length) {
        if (view.loading || !view.loads.has(ctx.week)) return '';
        return `<p class="text-helper mls-week-failed">Couldn't load this week's games, so the app can't tell when week ${ctx.week} is over. Tap Refresh to try again, or enter ${one ? 'the result' : 'results'} on the Dashboard: tap the record on ${one ? "your league's" : "a league's"} card.</p>`;
    }
    return `<p class="text-helper">Once week ${ctx.week}'s last game is final, say here how ${one ? `<strong>${leagueName(manualLeagues[0])}</strong>` : `your ${manualLeagues.length} manual leagues`} went.${ctx.week > 1 ? ' For an earlier week, tap the arrow before the title.' : ''}</p>`;
}

// The Scoreboard tab.
function renderScoreboard(m) {
    const el = document.getElementById('thisWeekCard');
    if (!el) return;
    const { ctx, sleeperLeagues, manualLeagues, manualOnly, rows, h2h, listed, started, final, sum } = m;
    if (!sleeperLeagues.length && !manualOnly && !ctx.old) {
        el.innerHTML = `<div class="mls-week-head"><h3 class="mls-week-title">Scoreboard</h3></div>${addLeaguesHTML('Add your leagues to see every matchup here, live.')}`;
        return;
    }
    const sv = shownSeason();
    const loading = isLoading(ctx) || (sv.active() && sv.loading());
    const refreshBtn = `<button type="button" class="btn-bare mls-week-refresh" data-action="refreshThisWeek"${loading ? ' disabled aria-busy="true"' : ''} aria-label="${ctx.old ? `Refresh ${ctx.season}'s scores` : "Refresh this week's scores"}">${REFRESH_ICON(loading)}<span class="mls-week-refresh-label">Refresh</span></button>`;
    // The tip is all about Sleeper's matchups, so not with manual leagues alone.
    const info = manualOnly || ctx.old ? '' : `<span class="tooltip-container mls-week-info"><span class="tooltip-icon">i</span><span class="tooltip-text">${TOOLTIP}</span></span>`;
    if (ctx.week == null) {
        el.innerHTML = `<div class="mls-week-head"><h3 class="mls-week-title">Scoreboard</h3><span class="mls-week-summary">Waiting for Sleeper's NFL week…</span></div>`;
        return;
    }

    if (m.outOfSeason) {
        el.innerHTML = `<div class="mls-week-head"><h3 class="mls-week-title">Scoreboard</h3>${yearHTML()}</div><p class="text-helper">The regular season isn't on. Any week's result can be entered on the Dashboard: tap the record on ${manualLeagues.length === 1 ? "your league's" : "a league's"} card.</p>`;
        return;
    }

    // Season / Playoffs (S47): their own card body under the same header controls.
    // A redraw keeps focus on the view button it was on (the card's HTML is replaced, buttons and all).
    const modeFocus = (() => { const a = document.activeElement; return a && el.contains(a) && a.classList.contains('segmented-btn') ? a.dataset.mode : null; })();
    const yearFocus = !!document.activeElement?.closest?.('#thisWeekCard .mls-year');
    const restoreMode = () => { if (yearFocus) el.querySelector('.mls-year-select')?.focus(); if (modeFocus) el.querySelector(`.segmented-btn[data-mode="${modeFocus}"]`)?.focus(); };
    if (sv.active()) {
        el.innerHTML = sv.cardHTML({ refreshBtn, info: '', yearHTML: yearHTML(), statusMarkup: weekStatusMarkup,
            exportHTML: `<div class="mls-week-export"><button type="button" id="exportScoreboardBtn" class="btn btn-purple" data-action="exportScoreboard" data-umami-event="Tool" data-umami-event-tool="export-recap" title="Share this view's MVPs and LVPs as an image">${SHARE_ICON}<span class="mls-week-export-label">Share recap</span></button></div>` });
        restoreMode();
        return;
    }
    // ‹ Week 7 recap › (S28): real buttons, disabled at week 1 and at this week.
    const step = (dir, label, icon) => {
        const off = stepWeek(ctx.week, dir, ctx.last) == null;
        return `<button type="button" class="btn-bare mls-week-step" data-action="stepScoreboardWeek" data-step="${dir}" aria-label="${label}"${off ? ' disabled' : ''}>${icon}</button>`;
    };
    const home = ctx.chosen && !ctx.old ? weekCtx({ scoreboard: false }).week : null;
    const backHTML = home != null ? `<button type="button" class="btn-bare mls-week-back" data-action="scoreboardThisWeek">Back to week ${home}</button>` : '';
    const head = `<header class="mls-week-head">
        <div class="mls-week-heading"><span class="mls-week-nav">${step(-1, 'Previous week', PREV_ICON)}<h3 class="mls-week-title">${titleText(m)}</h3>${step(1, 'Next week', NEXT_ICON)}</span>${yearHTML()}${backHTML}<span class="mls-week-summary">${summaryText(m)}</span></div>
        ${info}
        <span class="mls-week-actions">${started && (listed.length || (manualOnly && final) || (ctx.old && (m.entered || []).length)) ? weekStatusMarkup(final) : ''}${refreshBtn}</span>
        ${sv.available() ? sv.modeButtons() : sv.notice()}
    </header>`;

    // S27 (owner's choice): the card's body is two folding halves under the header, League Scoreboard (everything about
    // the matchups, as before) and Player Scoreboard (Who to root for, then MVPs & LVPs); Export Recap stays below both.
    const top = [], parts = [];
    if (ctx.asked) top.push(`<p class="mls-week-override">Showing week ${ctx.week} because the address has <code>?week=${ctx.week}</code>. Remove it to go back to this week (${State.recapNflWeek ?? State.currentNflWeek}).</p>`);
    const callable = h2h.filter(r => !r.res.early);
    const entered = m.entered || [];
    // With manual leagues alone the splits first appear when you enter a result, so they go under the tiles: above them,
    // they'd push the tiles down between one league's tap and the next.
    const splitParts = manualOnly ? [] : parts;
    if (started && (callable.length || entered.length || [...(m.consolation || []), ...(m.place || [])].some(r => !r.res.early))) {
        // The splits as one row of small stat chips (owner, round 9: the stacked lines looked plain), plus the median
        // games' own record in the leagues that play it (Sleeper's record counts them; the headline is head-to-head).
        const anyPaid = (State.leagues || []).some(l => l.paid);
        const medians = callable.filter(r => r.res.median);
        // Grouped (owner, round 10: five loose chips read as five kinds of league): each group is one segmented pill whose
        // parts add up to every league (Paid + Free, Redraft + Dynasty); Median stands apart, with how many leagues play it.
        const split = (label, rec) => `<span class="mls-week-split"><span class="mls-week-split-label">${label}</span> ${recordText(rec)}</span>`;
        const group = (name, chips, extra = '') => `<span class="mls-week-split-group" role="group" aria-label="${name}">${chips.join('')}${extra ? ' ' + extra : ''}</span>`;
        const groups = splitGroups(m).map(g => group(g.label, g.parts.map(([name, rec]) => split(name, rec)),
            g.label === 'Against the median' ? `<span class="mls-week-split-of">${medians.length} of ${h2h.length} league${h2h.length === 1 ? '' : 's'}</span>` : ''));
        splitParts.push(`<div class="mls-week-splits-row">${groups.join('')}</div>`);
        // What the groups mean (keeper with redraft, Median only where it's played) is in the header's info tip
        // (owner, round 11: four lines of helper text on a phone before the first tile).
        if (!anyPaid && !ctx.old && !paidHintDismissed()) splitParts.push(`<p class="mls-week-splits mls-week-hint"><span class="text-helper">Mark the leagues you pay for (Dashboard, Edit, then <span class="mls-nowrap">$ Paid</span>) to split paid and free.</span><button type="button" class="btn-bare mls-week-hint-close" data-action="dismissPaidHint" aria-label="Dismiss this hint">✕</button></p>`);
        // Biggest win and worst loss (owner, S22 round 4): under the record, where the week's headline is, rather than
        // below the tiles (19 of them run about 1,700px on a phone). Among matchups already settled (all, once final).
        // Only with two or more to compare (S22 round 10): with one league, it repeated the only tile.
        if (callable.length >= 2) parts.push(extremesHTML(callable, final, ctx));
        const swings = callable.filter(r => r.res.status === 'swing').map(r => ({ ...r, margin: r.res.margin, winChance: chanceOf(ctx, r.league.leagueId) ?? null, trailReach: trailReachOf(r.res) }))
            .sort(swingOrder);
        // While the Final Window is open and shows every one of them, a pointer instead of the same list again (owner's
        // review, S36). Folded, the list is back.
        const fwKeys = new Set((foldOpen('final') && finalModel(m)?.rows || []).map(r => r.league.leagueId));
        if (swings.length && swings.every(r => fwKeys.has(r.league.leagueId))) {
            parts.push(`<p class="mls-week-decided mls-fw-pointer"><strong>Still in play:</strong> ${swings.length}, in the Final Window above</p>`);
        } else if (swings.length) {
            // The most uncertain few, with "Show all" for the rest (owner, round 12: on a busy Sunday 14 of 20 were in
            // play, and the list repeated most of the tiles below it; the tiles carry each one's win chance too).
            const shown = view.allSwingsWeek === ctx.week ? swings : swings.slice(0, SWINGS_SHOWN);
            // Folds to its heading (owner, S22 round 3), remembered, with the chevron turning as on the Dashboard.
            const body = [`<ul class="mls-week-swings">${shown.map(r => swingHTML(r, ctx)).join('')}</ul>`];
            body.push(moreButton('showAllSwings', null, swings.length, SWINGS_SHOWN, view.allSwingsWeek === ctx.week));
            // Once for the list, not under every Best Ball league (owner, after the Thursday-night pass).
            if (shown.some(r => r.res.bestBall)) body.push('<p class="mls-week-swing-note">Best Ball: anyone on the roster with a game left can still count.</p>');
            parts.push(foldSection('swings', `<span class="mls-week-sub">Still in play</span><span class="mls-week-summary">${swings.length}</span>`, body.join(''), 'Still in play'));
        }
        const decided = callable.filter(r => r.res.status !== 'swing');
        // Only beside matchups still in play or too early: alone, it repeats the record (owner: round 9 for "Done",
        // round 12 for this).
        if (decided.length && !final && (swings.length || sum.tooEarly)) {
            const w = decided.filter(r => r.res.result === 'W').length, ls = decided.filter(r => r.res.result === 'L').length;
            parts.push(`<p class="mls-week-decided"><strong>Effectively decided:</strong> ${decided.length} (${w} W, ${ls} L${decided.length - w - ls ? `, ${decided.length - w - ls} T` : ''})</p>`);
        }
    } else if (!started && listed.length) {
        parts.push(`<p class="text-helper mls-week-splits">No games have kicked off yet. The scores fill in once they do.</p>`);
    }
    if (started && sum.tooEarly) {
        parts.push(`<p class="mls-week-decided"><strong>Too early to call:</strong> ${sum.tooEarly} (fewer than ${MIN_PLAYED} players a side have played, so they're not in the Record yet)</p>`);
    }
    // A week with no matchups in any of your leagues (S28: Sleeper answers [] for a week before a league's season).
    const empty = rows.filter(r => r.res.kind === 'empty');
    if (!listed.length && empty.length && !rows.some(r => r.res.kind === 'pending')) {
        parts.push(`<p class="text-helper mls-week-empty">No matchups in week ${ctx.week} in your Sleeper leagues.</p>`);
    }
    if (ctx.old && !isLoading(ctx) && !rows.length && !entered.length) parts.push(oldEmptyHTML(ctx));
    const manualTiles = (m.manual || []).map(r => manualTileHTML(r, ctx)).join('');
    // A playoff week (S62): the consolation and place games in a group of their own under the rest.
    const cons = new Set(m.consolation || []), places = new Set(m.place || []);
    const main = listed.filter(r => !cons.has(r) && !places.has(r)), below = listed.filter(r => cons.has(r)), placeRows = listed.filter(r => places.has(r));
    const tilesHTML = (list) => tileOrder(list, started, final, ctx).map(r => tileHTML(r, started, ctx, final)).join('');
    if (main.length || manualTiles) {
        const anyTitle = main.some(r => isTitleGame(r.res.po));
        const heading = anyTitle && main.every(r => isTitleGame(r.res.po)) && !manualTiles ? (!started || final ? 'Playoffs' : 'Playoffs, closest first')
            : (!started ? 'Your matchups' : (final ? 'Every league' : 'Every league, closest first'));
        parts.push(`<h4 class="mls-week-sub">${heading}</h4><ul class="mls-week-tiles">${tilesHTML(main)}${manualTiles}</ul>`);
    }
    if (manualOnly) parts.push(...splitParts);
    if (placeRows.length) parts.push(`<h4 class="mls-week-sub">Place games</h4><ul class="mls-week-tiles mls-week-tiles-cons">${tilesHTML(placeRows)}</ul>`);
    if (below.length) parts.push(`<h4 class="mls-week-sub">Consolation</h4><ul class="mls-week-tiles mls-week-tiles-cons">${tilesHTML(below)}</ul>`);

    // Leagues without a matchup to show, and any that didn't load.
    const notes = [];
    // A playoff week (S62): a bye and a season that's over, each on its own line.
    const poKind = (r) => (r.res.kind === 'nomatch' && r.res.po ? r.res.po.kind : null);
    const byes = rows.filter(r => poKind(r) === 'bye'), over = rows.filter(r => poKind(r) === 'out');
    const nomatch = rows.filter(r => (r.res.kind === 'nomatch' && !byes.includes(r) && !over.includes(r)) || (listed.length && r.res.kind === 'empty'));
    if (byes.length) notes.push(`<li>Playoff bye this week: ${byes.map(r => leagueName(r.league)).join(', ')}</li>`);
    if (over.length) notes.push(`<li>Season over: ${over.map(r => leagueName(r.league)).join(', ')}</li>`);
    if (nomatch.length) notes.push(`<li>No matchup this week: ${nomatch.map(r => leagueName(r.league)).join(', ')}</li>`);
    const missing = rows.filter(r => r.res.kind === 'missing');
    if (missing.length) notes.push(`<li>Your team wasn't found (sync the league again): ${missing.map(r => leagueName(r.league)).join(', ')}</li>`);
    const offSleeper = manualLeagues.length;
    // Until the week is Final; then each has a tile to enter its result (S60).
    if (manualOnly && !final) parts.push(manualWaitHTML(m));
    else if (offSleeper && !final) notes.push(`<li>${offSleeper} manual league${offSleeper === 1 ? '' : 's'}: enter ${offSleeper === 1 ? 'its result' : 'their results'} here once the week is Final</li>`);
    const failed = [...sleeperLeagues.filter(l => failedFor(ctx.slot).get(l.leagueId)).map(leagueName),
        ...(ctx.old && rows.length ? (pastSeason(ctx.season)?.failed || []).map(escapeHtml) : [])];
    if (failed.length) notes.push(`<li class="mls-week-failed">Couldn't load from Sleeper: ${failed.join(', ')}. Tap Refresh to try again.</li>`);
    if (notes.length) parts.push(`<ul class="mls-week-notes">${notes.join('')}</ul>`);
    if (ctx.old && !isLoading(ctx) && canAddLeft()) parts.push(`<p class="mls-week-left"><button type="button" class="btn-bare mls-week-back" data-action="addLeftLeagues">Add leagues you've left</button></p>`);
    // A past week: nothing at the foot (round 2: "Week 1 is over" repeated the Final pill, and stat corrections are long done).
    if (!ctx.past && started && listed.length && !Object.keys(ctx.games).length) parts.push(`<p class="text-helper mls-week-foot">Game status didn't load, so everyone still counts as live.</p>`);
    else if (!ctx.past && final && !manualOnly) parts.push(`<p class="text-helper mls-week-foot">Every game is final. Sleeper can still correct stats in the next few days.</p>`);
    // Export Recap (S22, rounds 2-3): a summary image for a group chat, once there are scores to sum up. The same
    // purple Share button at the bottom of its card as Export Trade.
    const exportHTML = !hasRecap(m) ? '' : (`<div class="mls-week-export"><button type="button" id="exportScoreboardBtn" class="btn btn-purple" data-action="exportScoreboard" data-umami-event="Tool" data-umami-event-tool="export-recap" title="Share a summary of your week (record, MVPs and LVPs) as an image">${SHARE_ICON}<span class="mls-week-export-label">Share recap</span></button></div>`);

    // A redraw keeps focus on the week's arrow it was on (S28): the card's HTML is replaced, buttons and all.
    const active = document.activeElement;
    const focused = active && el.contains(active) && active.classList.contains('mls-week-step') ? Number(active.dataset.step) : null;
    // And on a root-for row or window it was on (S27).
    const focusKey = active && el.contains(active) ? active.dataset.focusKey || null : null;
    // And in the find field (S33), whose node is moved into the new HTML.
    const inFind = !!(active && el.contains(active) && active.classList.contains('mls-root-find-input'));
    // While another week loads, the last week drawn stays up, dimmed and inert, under the new week's title (round 2: the
    // card shrank to "Loading matchups…" and grew back on each step). Only for a week change; a first load draws as before.
    const waiting = m.pending && !listed.length && (!ctx.old || isLoading(ctx));
    let body = top.join('') + parts.join('');
    if (!waiting) {
        // Nothing left to root for in an earlier season (S63): the Player Scoreboard is its MVPs & LVPs, with no heading over them.
        const root = ctx.old ? { rf: { players: [], root: [], against: [], both: [] } } : rootHTML(m);
        const rf = root.rf;
        const anyGroup = rf.root.length || rf.against.length || rf.both.length;
        // The groups' counts as shown: still to play while games are left (round 4).
        const spot = root.spot || rf;
        const groupsText = anyGroup ? `Root for ${spot.root.length} · Against ${spot.against.length} · Both ${spot.both.length}` : `${rf.players.length} starter${rf.players.length === 1 ? '' : 's'}`;
        const rootFold = ctx.old ? '' : foldSection('root', `<span class="mls-week-sub">Who to root for</span><span class="mls-week-summary">${rf.players.length} starter${rf.players.length === 1 ? '' : 's'} in your matchups</span>`, root.html, 'Who to root for', 'mls-root');
        // MVPs & LVPs once a game has kicked off (S22).
        const playerBody = rootFold + (started && listed.length ? recapHTML(m) : '');
        const swingCount = callable.filter(r => r.res.status === 'swing').length;
        const leagueText = listed.length
            ? [`${listed.length} ${started ? 'league' : 'matchup'}${listed.length === 1 ? '' : 's'}`, started && swingCount ? `${swingCount} still in play` : ''].filter(Boolean).join(' · ')
            : (manualOnly ? leaguesText(manualLeagues.length) : '');
        const sectionHead = (title, summary) => `<span class="mls-week-section-title">${title}</span>${summary ? `<span class="mls-week-summary">${summary}</span>` : ''}`;
        const fm = finalModel(m);
        setFocus(fm);
        // Clinch Watch (S59): this week only, under the Final Window.
        const cw = clinchModel(m);
        body = top.join('') + championHTML(m)
            + (fm ? foldSection('final', sectionHead(`${FINAL_ICON}Final Window`, finalSummary(fm)), finalHTML(fm, m.ctx), 'Final Window', 'mls-week-section mls-fw') : '')
            + (cw ? foldSection('clinch', sectionHead(`${CLINCH_ICON}Clinch Watch`, cw.summary), cw.body, 'Clinch Watch', 'mls-week-section mls-cw') : '')
            + foldSection('league', sectionHead('League Scoreboard', leagueText), parts.join(''), 'League Scoreboard', 'mls-week-section')
            + (manualOnly ? '' : ctx.old ? playerBody : foldSection('player', sectionHead('Player Scoreboard', rf.players.length ? groupsText : ''), playerBody, 'Player Scoreboard', 'mls-week-section'))
            + exportHTML;
    }
    if (waiting && view.lastBody && view.lastBody.slot !== ctx.slot) {
        body = view.lastBody.html;
        el.innerHTML = `${head}<div class="mls-week-body is-stale" inert aria-hidden="true">${body}</div>`;
    } else {
        if (!waiting) view.lastBody = { slot: ctx.slot, html: body };
        el.innerHTML = `${head}<div class="mls-week-body">${body}</div>`;
    }
    mountRootFind(el, inFind);
    if (focused) focusStep(focused);
    restoreFocus(el, focusKey);
    restoreMode();
}
// --- CLINCH WATCH (improvements S59, week/clinchWatch.js) ---
// The section's parts, or null (no race open in any league). On this week's matchups, and on the Scoreboard's own week
// while it's still last week's recap (through Tuesday): that's when people plan the week ahead. Not on a week you
// stepped to or asked for. Always about the week being played (the recap's title says which).
function clinchModel(m) {
    const { ctx } = m;
    const live = State.currentNflWeek;
    if (!ctx || ctx.old || live == null || !(ctx.week === live || (!ctx.chosen && !ctx.asked && ctx.week === live - 1))) return null;
    const cw = clinchWatchModel(m.sleeperLeagues || [], { matchupsOf: (l) => cachedFor(l, live)?.matchups || null, started: ctx.week === live && !!m.started });
    if (cw && ctx.week !== live) cw.summary = `Week ${live} · ${cw.summary}`;
    return cw;
}
// The Dashboard card's Clinch Watch line opens the Scoreboard there, with the section open.
export function openClinchWatch() {
    setFoldOpen('clinch', true);
    renderThisWeek();
    const sec = document.querySelector('#thisWeekCard .mls-week-fold[data-fold="clinch"]');
    if (!sec) return;
    const still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    sec.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' });
    sec.querySelector('.mls-week-fold-toggle')?.focus({ preventScroll: true });
}
// New playoff numbers (S55's runs, re-run as scores come in): the Scoreboard redraws for Clinch Watch and the Final
// Window's chips; elsewhere, only the Dashboard's line (its own count of playoff spots at stake).
if (typeof document !== 'undefined') {
    document.addEventListener(ODDS_EVENT, () => { if (onScoreboard()) renderThisWeek(); else renderSummaryLine(buildModel(weekCtx({ scoreboard: false }))); });
}

// --- THE FINAL WINDOW (improvements S36) ---
// When every live player in your matchups is in one night window (Sunday night, or Monday's one or two games), a section
// above League Scoreboard: what's at stake, expected wins, the best case and a sweep, from one simulation across every
// live matchup (lastWindow.js), then what each matchup needs. The owner's name for it; the idea is FF Historian's
// "Monday Night Miracle", credited in the Guide and under the card. Only on the Scoreboard, for this week.
const FINAL_ICON = `<svg class="mls-fw-icon" aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`;
const finalView = { key: '', week: null, result: null, failed: false };
const FINAL_SHOWN = 5;
// Each card's "What if…" table (round 5, owner's choice 2a): open on the first card, folded on the rest, so six cards
// that hinge on the same two players don't repeat six tables. A tap is remembered for the visit (by league), in memory.
const finalWhatIf = new Map();
// The Final Window's stat lines (S37 round 4): a player's other TD rows opened ("leagueId|playerId" -> true), and a card's
// players past the three closest to their projections shown (leagueId -> true). Kept across redraws, like finalWhatIf.
const finalLinesOpen = new Map();
const finalAllPlayers = new Map();
const FINAL_PLAYERS_SHOWN = 3;
export function toggleFinalWhatIf(leagueId) {
    const btn = [...document.querySelectorAll('#thisWeekCard .mls-fw-whatif-toggle')].find(b => b.dataset.leagueId === leagueId);
    if (!btn) return;
    const open = btn.getAttribute('aria-expanded') !== 'true';
    finalWhatIf.set(leagueId, open);
    btn.setAttribute('aria-expanded', String(open));
    const body = document.getElementById(btn.getAttribute('aria-controls'));
    if (body) body.hidden = !open;
}
export function toggleFinalLines(key) {
    const btn = [...document.querySelectorAll('#thisWeekCard .mls-fw-sl-more')].find(b => b.dataset.key === key);
    if (!btn) return;
    const open = btn.getAttribute('aria-expanded') !== 'true';
    finalLinesOpen.set(key, open);
    btn.setAttribute('aria-expanded', String(open));
    document.getElementById(btn.getAttribute('aria-controls'))?.querySelectorAll('li.is-more').forEach(li => { li.hidden = !open; });
}
export function toggleFinalPlayers(leagueId) {
    const btn = [...document.querySelectorAll('#thisWeekCard .mls-fw-sl-all')].find(b => b.dataset.leagueId === leagueId);
    if (!btn) return;
    const open = btn.getAttribute('aria-expanded') !== 'true';
    finalAllPlayers.set(leagueId, open);
    btn.setAttribute('aria-expanded', String(open));
    btn.textContent = open ? 'Show fewer players' : btn.dataset.more;
    document.getElementById(btn.getAttribute('aria-controls'))?.querySelectorAll('.mls-fw-sl-line.is-extra').forEach(el => { el.hidden = !open; });
}
export function showAllFinal() {
    const week = weekCtx().week;
    view.allFinalWeek = view.allFinalWeek === week ? null : week;
    renderThisWeek();
}
// His game has kicked off and isn't over, also when the scores feed hasn't said so or didn't load (R1).
const underWay = (p) => p.gameState === 'in' || (p.gameState !== 'post' && p.actual !== null);
const liveSide = (side) => side.live.map(p => ({ id: p.id, name: p.name, pos: p.pos, team: p.team, actual: p.actual, shareLeft: p.shareLeft, projected: p.projected }));

// The window and the matchups it decides, or null. Best Ball's live players (bench too) and a league with no opponent
// count toward "is the week down to one window", but aren't simulated: they're named in a note instead.
function finalModel(m) {
    const { ctx, rows, started } = m;
    if (!ctx || ctx.past || ctx.other || !started || !rows || !rows.length) return null;
    const liveOf2 = (side) => side ? [...side.live, ...(side.liveBench || [])] : [];
    const h2h = rows.filter(r => r.res.kind === 'h2h' && liveOf2(r.res.me).length + liveOf2(r.res.them).length > 0);
    // Only games that can still win something (S62 round 2): not a playoff week's consolation or place games.
    const counted = h2h.filter(r => !r.res.bestBall && !isConsolationGame(r.res.po));
    if (!counted.length) return null;
    const noOpp = rows.filter(r => (r.res.kind === 'guillotine' || r.res.kind === 'nomatch') && liveOf2(r.res.me).length);
    // Only the counted matchups decide the window (S37 round 2): a Best Ball bench player or a league with no opponent
    // playing Monday no longer keeps it off on Sunday night. They're still named in the notes.
    const teams = counted.flatMap(r => [...r.res.me.live, ...r.res.them.live]).map(p => p.team);
    const win = finalWindow({ liveTeams: teams, times: ctx.times, games: ctx.games });
    if (!win) return null;
    const key = `${ctx.week}|` + counted.map(r => `${r.league.leagueId}:${r.res.me.points}:${r.res.them.points}:${r.res.me.live.map(p => p.id)}:${r.res.them.live.map(p => p.id)}`).join('|')
        + '|' + win.games.map(g => `${g.away}${g.state}`).join(',');
    return { win, rows: counted, bestBall: h2h.filter(r => r.res.bestBall), noOpp, key, week: ctx.week };
}
const finalResultFor = (fm) => finalView.week === fm.week && finalView.key === fm.key ? finalView.result : null;

// The simulation in its own module worker (lastWindowWorker.js; resolved against /lineup/, like sim/winChance.js's),
// or here if a worker can't start.
let finalWorker = null;
function runFinalSim(matchups) {
    return new Promise((resolve) => {
        const here = () => { try { const r = simulateWindow(matchups); resolve({ chances: r.chances, tiles: r.tiles }); } catch (e) { resolve(null); } };
        let w;
        try { w = finalWorker || (finalWorker = new Worker('../js/mls/week/lastWindowWorker.js', { type: 'module' })); } catch (e) { here(); return; }
        const done = () => { clearTimeout(timer); w.onmessage = null; w.onerror = null; };
        const timer = setTimeout(() => { done(); finalWorker = null; try { w.terminate(); } catch (e) { /* gone */ } here(); }, 10000);
        w.onmessage = (e) => { done(); const d = e.data || {}; if (d.error || !d.tiles) { here(); return; } resolve({ chances: new Map(d.chances), tiles: d.tiles }); };
        w.onerror = (e) => { if (e && e.preventDefault) e.preventDefault(); done(); finalWorker = null; here(); };
        w.postMessage({ id: 1, matchups });
    });
}

async function addFinalWindow() {
    if (!onScoreboard()) return;
    const fm = finalModel(buildModel());
    if (!fm || (finalView.week === fm.week && finalView.key === fm.key)) return;
    finalView.week = fm.week; finalView.key = fm.key; finalView.result = null; finalView.failed = false;
    const ctx = weekCtx();
    let result = null;
    try {
        const input = fm.rows.map(r => ({ key: r.league.leagueId, score: r.res.score, mine: liveSide(r.res.me), theirs: liveSide(r.res.them) }));
        const profiles = await remainingProfiles(input, { season: ctx.season, week: ctx.week });
        const named = (list, profs) => list.map((p, i) => ({ ...profs[i], name: p.name }));
        const matchups = input.map(m => {
            const pr = profiles.get(m.key) || { mine: [], theirs: [] };
            const r = fm.rows.find(x => x.league.leagueId === m.key);
            return { key: m.key, margin: r.res.me.points - r.res.them.points, mine: named(m.mine, pr.mine), theirs: named(m.theirs, pr.theirs) };
        });
        const sim = await runFinalSim(matchups);
        if (sim) result = { ...sim, matchups: new Map(matchups.map(x => [x.key, x])) };
    } catch (e) { result = null; }
    if (finalView.key !== fm.key) return; // newer scores came in meanwhile
    finalView.result = result;
    finalView.failed = !result;
    renderThisWeek();
}

// The title line counts what's at stake once the runs are in (round 3: "3 matchups ride on them" beside "2 W at stake"
// and the header's "2 still live" were three numbers for one idea), and the settled ones apart.
function finalSummary(fm) {
    // Once a game has started, each game says "live" or its own kickoff (round 4: the window's first kickoff time stayed
    // up through the 3rd quarter).
    const started = (g) => g.state === 'in' || Date.now() >= g.kickoff;
    const name = (g) => `${escapeHtml(g.away || '?')} @ ${escapeHtml(g.home || '?')}`;
    const when = fm.win.games.some(started)
        ? fm.win.games.map(g => `${name(g)} ${started(g) ? 'live' : escapeHtml(formatKickoffLabel(new Date(g.kickoff).toISOString()))}`).join(', ')
        : `${fm.win.games.map(name).join(', ')} · ${escapeHtml(formatKickoffLabel(new Date(fm.win.kickoff).toISOString()))}`;
    const n = fm.rows.length;
    const t = finalResultFor(fm)?.tiles;
    const on = fm.win.games.length === 1 ? 'it' : 'them';
    const stakes = !t ? `${n} live matchup${n === 1 ? '' : 's'}`
        : (t.atStake ? `${t.atStake} ${stakesTitles(fm, t) ? 'title' : 'matchup'}${t.atStake === 1 ? ' rides' : 's ride'} on ${on}` : `nothing rides on ${on}`) + (n - t.atStake ? ` · ${n - t.atStake} settled` : '');
    return `${when} · ${stakes}`;
}
// What the matchups at stake are called (improvements R1, Benton's choice): titles when every one of them is a final that
// ends this week, else matchups and wins. t: the runs' tiles.
function stakesTitles(fm, t) {
    const at = new Set(t ? t.stake : []);
    return at.size > 0 && fm.rows.filter(r => at.has(r.league.leagueId))
        .every(({ league: l, res }) => decidesTitle(res.po, { start: l.playoffStart, roundType: l.playoffRoundType, week: fm.week }));
}
const finalTile = (label, value, sub) => `<div class="mls-fw-tile"><span class="mls-fw-tile-label">${label}</span><b class="mls-fw-tile-value">${value}</b><span class="mls-fw-tile-sub">${sub}</span></div>`;
const posBadge = (pos) => `<span class="badge pos-badge ${escapeHtml(pos)} mls-root-pos">${escapeHtml(pos === 'DEF' ? 'D/ST' : pos)}</span>`;
// A name in a matchup's line, with his position badge (owner's review: a separate "You: … Them: …" line repeated the names).
const fwName = (p) => `<span class="mls-fw-name">${posBadge(p.pos)} <strong>${playerNameHTML(p)}</strong></span>`;

// How many of the matchups at stake you win, as bars (S36 round 7, owner's choice after a mock-up): one per number of
// wins, its height the share of runs that ended that way, the last one a clean sweep. It replaced Most likely, Best case
// and Clean sweep, which, when one player decides several matchups, couldn't show that the runs pile up at both ends
// (Expected 2.0 with "most likely 0" beside it). Labels: every bar up to 10 at stake; past that, only bars of 5% or more.
function finalBars(t, titles) {
    const dist = t.dist || [];
    const max = Math.max(...dist, 0) || 1;
    const many = dist.length > 11;
    const label = (p) => p === 0 ? '0%' : (p < 0.005 ? '<1%' : `${Math.round(p * 100)}%`);
    const cols = dist.map((p, w) => {
        const h = p ? Math.max(2, Math.round(p / max * 72)) : 0; // px; the tallest bar 72px
        const show = !many || p >= 0.05;
        return `<div class="mls-fw-bars-col"><span class="mls-fw-bars-pct">${show ? label(p) : ''}</span><span class="mls-fw-bars-bar" style="height:${h}px"></span><span class="mls-fw-bars-w">${w}</span></div>`;
    }).join('');
    const said = dist.map((p, w) => `${w}${titles ? '' : ' W'} ${label(p)}`).join(', ');
    return `<div class="mls-fw-bars"><div class="mls-fw-bars-head">How many of the ${t.atStake}${titles ? ' titles' : ''} you win <span>(share of ${DEFAULT_RUNS.toLocaleString('en-US')} runs)</span></div>`
        + `<div class="mls-fw-bars-cols" role="img" aria-label="How many of the ${t.atStake}${titles ? ' titles' : ''} at stake you win: ${said}" style="grid-template-columns:repeat(${dist.length},minmax(0,1fr))">${cols}</div>`
        + `<div class="mls-fw-bars-axis" aria-hidden="true">${titles ? 'titles' : 'wins'}</div></div>`;
}

function finalHTML(fm, ctx) {
    const res = finalResultFor(fm);
    const failed = finalView.week === fm.week && finalView.key === fm.key && finalView.failed;
    const t = res && res.tiles;
    const titles = stakesTitles(fm, t), won = titles ? 'titles' : 'W'; // tiles show from two at stake
    const dash = failed ? '–' : '…';
    const n = fm.rows.length;
    const tiles = t ? [
        finalTile('At stake', `${t.atStake} ${won}`, `of ${n} live matchup${n === 1 ? '' : 's'}`),
        finalTile('Expected', `${t.expected.toFixed(1)} ${won}`, 'on average'),
    ] : ['At stake', 'Expected'].map((l, i) => finalTile(l, i === 0 ? `${n} live` : dash, i === 0 ? `matchup${n === 1 ? '' : 's'}` : (failed ? "couldn't run" : 'working it out')));
    const parts = [];
    const chance = (r) => res ? res.chances.get(r.league.leagueId) : null;
    const settled = (c) => c == null || c < SETTLED || c > 1 - SETTLED;
    // The tiles only from two at stake (round 3): with one, Expected, Most likely and Clean sweep all restate its bar,
    // so one line names it; with none, one line says so instead of four empty tiles.
    if (!t || t.atStake >= 2) {
        // The two tiles and the bars: stacked on phones, side by side from 900px (the tiles in a column at the left).
        parts.push(`<div class="mls-fw-top${t ? '' : ' is-waiting'}"><div class="mls-fw-tiles"${t ? '' : ' aria-busy="true"'}>${tiles.join('')}</div>${t ? finalBars(t, titles) : ''}</div>`);
    }
    else if (t.atStake === 1) {
        const r = fm.rows.find(x => !settled(chance(x)));
        parts.push(`<p class="mls-fw-oneline"><strong>One ${titles ? 'title' : 'matchup'} at stake:</strong> ${r ? `${leagueName(r.league)}, ${pctText(chance(r) * 100)} to win` : ''}</p>`);
    } else {
        const w = fm.rows.filter(r => chance(r) > 0.5).length;
        parts.push(`<p class="mls-fw-oneline"><strong>Nothing rides on tonight:</strong> all ${n} live matchup${n === 1 ? ' is' : 's are'} settled (${w} W, ${n - w} L).</p>`);
    }
    if (failed) parts.push(`<p class="text-helper mls-fw-note">The simulation didn't run. Tap Refresh to try again.</p>`);

    const order = [...fm.rows].sort((a, b) => {
        const ca = chance(a), cb = chance(b);
        const sa = settled(ca), sb = settled(cb);
        if (sa !== sb) return sa ? 1 : -1;
        if (ca != null && cb != null && ca !== cb) return Math.abs(ca - 0.5) - Math.abs(cb - 0.5);
        return Math.abs(a.res.margin) - Math.abs(b.res.margin);
    });
    // Settled ones (certain, or under 0.5% / over 99.5% in the runs) go on one line under the cards, not a card each.
    const open = res ? order.filter(r => !settled(chance(r))) : order;
    const done = res ? order.filter(r => settled(chance(r))) : [];
    // Five cards, then "Show all N" (round 4: with 11 at stake, a phone scrolled four or five screens), as Still in play.
    const allShown = view.allFinalWeek === fm.week;
    const sl = res && open.length ? statLinesFor(open, res, ctx, fm.week) : null;
    // Round 7: when every card's players swing the same number of matchups, one line under the sub-heading, not one a card.
    const everyAll = sl && !sl.pointsOnly && open.length > 1 ? sameAcrossCards(open.map(r => sl.byMatchup.get(r.league.leagueId) || [])) : null;
    const anyLines = sl && !sl.pointsOnly && open.some(r => (sl.byMatchup.get(r.league.leagueId) || []).length);
    const items = (allShown ? open : open.slice(0, FINAL_SHOWN)).map((r, index) => {
        const l = r.league, x = r.res, c = chance(r);
        // Clinch Watch (S59): the race this matchup decides, as a chip and one line.
        const cl = finalWindowClinch(l);
        const sim = res && res.matchups.get(l.leagueId);
        const mine = liveSide(x.me), theirs = liveSide(x.them);
        const edge = c == null ? '' : (c > 0.5 ? ' is-ahead' : (c < 0.5 ? ' is-behind' : ''));
        const bar = c == null ? '' : finalChanceMarkup(c, `${pctText(c * 100)} to win`);
        let table = '';
        // The stat lines (S37 round 2): in the card, in place of the points What if… table when any is in football terms
        // (the table said the same in points); in points (a kicker, the stats fallback) only when there's no table.
        const lines = (sl && sl.byMatchup.get(l.leagueId)) || [];
        const statMode = lines.some(z => !z.points);
        // Not for a settled matchup: "if he goes quiet, the other must score under 42.2" says nothing new.
        const two = !statMode && sim && !settled(c) && twoPlayerTable(sim);
        const linesHtml = lines.length && (statMode || !two) ? cardLinesHTML(l.leagueId, lines) : '';
        if (two) {
            // A player mid-game: the numbers are what he adds from here (round 4), so the words say so.
            const playing = (who) => [...mine, ...theirs].some(p => p.id === who.id && typeof p.actual === 'number');
            const verb = (who, base) => playing(who) ? base.replace('score', 'add').replace('scores', 'adds') : base;
            const label = (row) => row.label === 'Projection' && playing(two.first) ? 'Projected from here' : row.label;
            const id = `mlsFwWhatIf-${escapeHtml(l.leagueId)}`;
            const shown = finalWhatIf.get(l.leagueId) ?? index === 0;
            table = `<button type="button" class="btn-bare mls-fw-whatif-toggle" data-action="toggleFinalWhatIf" data-league-id="${escapeHtml(l.leagueId)}" aria-expanded="${shown}" aria-controls="${id}">${CHEVRON}What if…</button><div id="${id}" class="mls-fw-whatif"${shown ? '' : ' hidden'}><table class="mls-fw-table"><thead><tr><th scope="col">If ${escapeHtml(shortName(two.first.name))} ${playing(two.first) ? 'adds' : 'scores'}</th><th scope="col">${escapeHtml(shortName(two.second.name))} ${verb(two.second, 'must score')}</th></tr></thead><tbody>${
                two.rows.map(row => `<tr><td>${label(row)}: ${fmt(row.value)}</td><td>${row.text}</td></tr>`).join('')}</tbody></table></div>`;
        }
        return `<li class="mls-fw-match${edge}" data-league-id="${escapeHtml(l.leagueId)}">
            <button type="button" class="btn-bare mls-fw-match-open" data-action="openLeagueLineup" data-league-id="${escapeHtml(l.leagueId)}" aria-label="${leagueName(l)}: open its lineup">
                <span class="mls-fw-match-head"><span class="mls-week-line-name">${l.paid ? paidBadgeMarkup() + ' ' : ''}<span class="mls-week-name">${leagueName(l)}</span></span>${cl ? cl.chip : ''}${x.po ? playoffChipMarkup(x.po.kind, playoffLabel(x.po)) : ''}<span class="mls-week-margin${x.margin < 0 ? ' is-behind' : ''}">${signed(x.margin)}</span>${TILE_ARROW}</span>
                <span class="mls-fw-score">You ${fmt(x.me.points)} &middot; ${escapeHtml(x.oppName)} ${fmt(x.them.points)}</span>
            </button>
            ${bar}
            <p class="mls-fw-need">${linesHtml && statMode
                // The lines say who needs what (round 4: the points sentence ran to four lines with seven players).
                ? `${nowAndProjected(x.margin, sl.projected.get(l.leagueId))} &middot; ${mine.length + theirs.length} to play`
                : needsLine({ margin: x.margin, mine, theirs }, escapeHtml, fwName)}</p>${cl ? `<p class="mls-fw-clinch">${cl.line}</p>` : ''}${linesHtml && !everyAll ? everyLineHTML(lines, open.length) : ''}
            ${linesHtml}${table}
        </li>`;
    });
    const how = `<span class="tooltip-container mls-week-info"><span class="tooltip-icon">i</span><span class="tooltip-text"><span class="tt-lead">One simulation of ${DEFAULT_RUNS.toLocaleString('en-US')} runs across all your live matchups.</span><ul><li>Each run draws every live player once and scores him in every league he's in, with that league's scoring, so one big night moves all his matchups together.</li>${sl ? STAT_LINES_HOW : ''}</ul><button type="button" class="tt-more" data-action="openGuideSection" data-guide="guideScoreboard">More in the Guide</button></span></span>`;
    // How fresh the scores are (round 3): there's no timer, so during the game this says when they were loaded.
    const loadedAt = (view.loads.get(fm.week) || {}).loadedAt;
    // The time only (round 4: a second Refresh beside the header's was one too many).
    const asOf = loadedAt ? `<span class="mls-fw-asof">as of ${escapeHtml(new Date(loadedAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }))}</span>` : '';
    if (items.length) {
        parts.push(`<div class="mls-fw-sub-row"><h4 class="mls-week-sub">What each matchup needs</h4>${how}${asOf}</div>`);
        // Round 6: up here, before the cards it explains, not under the last one.
        if (sl && sl.pointsOnly) parts.push(`<p class="text-helper mls-fw-sl-note mls-fw-sl-fallback">Live stats didn't load, so it's in points for now. Tap Refresh to try again.</p>`);
        // Round 8: what every line assumes, said once where the cards start (it was only in the (i)).
        if (anyLines) parts.push(`<p class="mls-fw-sl-every mls-fw-sl-intro">${everyAll ? `Every player tonight swings ${ofLive(everyAll, open.length)} of your live matchups. ` : ''}Each line has everyone else at his projection.</p>`);
        parts.push(`<ul class="mls-fw-list">${items.join('')}</ul>`);
        parts.push(moreButton('showAllFinal', null, open.length, FINAL_SHOWN, allShown));
    } else if (asOf) parts.push(`<div class="mls-fw-sub-row">${asOf}</div>`);
    if (sl) parts.push(statLinesNotes(sl));
    const notes = [];
    if (done.length) notes.push(`<strong>Settled:</strong> ${done.map(r => `${leagueName(r.league)} (${chance(r) > 0.5 ? 'W' : 'L'}, ${signed(r.res.margin)})`).join(', ')}.`);
    if (fm.bestBall.length) notes.push(`Not counted, Best Ball (anyone on the roster can still count, which the simulation can't play yet): ${fm.bestBall.map(r => leagueName(r.league)).join(', ')}.`);
    if (fm.noOpp.length) notes.push(`No opponent to beat: ${fm.noOpp.map(r => leagueName(r.league)).join(', ')}.`);
    parts.push(notes.map(t2 => `<p class="text-helper mls-fw-note">${t2}</p>`).join(''));
    return parts.join('');
}

// --- Optimal stat lines (improvements S37, week/optimalLines.js) ---
// Each live player's full-game line that flips each open matchup, in that league's scoring, with everyone else at his
// projection (S36's points still to come). From Sleeper's week stats (loaded with the scores, so no fetch of its own: a
// timer never asks, Refresh does) and its projected stats. Without the stats, the lines are in points, and a note says so.
let statLinesMemo = { res: null, stats: undefined, proj: undefined, keys: '', value: null };
function statLinesFor(open, res, ctx, week) {
    const stats = weekStats.get(week) || null;
    const keys = open.map(r => r.league.leagueId).join(',');
    const memo = statLinesMemo;
    if (memo.res === res && memo.stats === stats && memo.proj === ctx.projections && memo.keys === keys) return memo.value;
    const own = (o) => { const out = {}; for (const [k, v] of Object.entries(o || {})) if (typeof v === 'number') out[k] = v; return out; };
    const matchups = open.map(r => {
        const sim = res.matchups.get(r.league.leagueId) || { mine: [], theirs: [] };
        const meanOf = (list, id) => (list.find(p => p.id === id) || {}).mean || 0;
        const player = (p, side, list) => ({
            id: p.id, name: p.name, pos: p.pos, team: p.team, side, mean: meanOf(list, p.id),
            // In his game: the share of it left (half when the clock isn't known); before it, all of it.
            left: underWay(p) ? (p.shareLeft > 0 ? p.shareLeft : 0.5) : 1,
            current: underWay(p) && stats ? own(stats[p.id]) : {},
            proj: ctx.projections ? ctx.projections[p.id] || null : null,
        });
        return {
            key: r.league.leagueId, scoring: leagueScoring(r.league), margin: r.res.margin,
            players: [...r.res.me.live.map(p => player(p, 1, sim.mine)), ...r.res.them.live.map(p => player(p, -1, sim.theirs))],
        };
    });
    const value = { ...windowStatLines(matchups, { pointsOnly: !stats }), pointsOnly: !stats };
    statLinesMemo = { res, stats, proj: ctx.projections, keys, value };
    return value;
}
const STAT_LINES_HOW = "<li>Under each matchup, the full-game line that flips it for each player, in that league's own scoring, with everyone else at his projection.</li>";

// When every player in a card swings the same number of your matchups, one line says so under the score (round 5,
// owner's choice) instead of the same chip on each; with one (this matchup only), nothing.
// The same number in every card (each with two or more players' worth of lines): that number, else null.
function sameAcrossCards(cards) {
    const ns = cards.map(ls => (ls.some(z => !z.points) ? sameSwings(ls) : null));
    return ns.length && ns.every(n => n && n >= 2 && n === ns[0]) ? ns[0] : null;
}
// "Down 6.0" / "up 4.1" / "Tied" (round 7: the margin at projection beside the one now, so a green bar under
// "Down 37.5" makes sense).
function upDown(margin, cap) {
    const m = Math.round(Number(margin) * 10) / 10 || 0;
    const word = m < 0 ? 'down' : (m > 0 ? 'up' : (cap ? 'tied' : 'even'));
    const text = m ? `${word} ${fmt(Math.abs(m))}` : word;
    return cap ? text[0].toUpperCase() + text.slice(1) : text;
}
// "both" / "all 3" / "2" (of your live matchups; round 8: "all 2" read oddly).
function ofLive(n, live) {
    return n === live ? (n === 2 ? 'both' : `all ${n}`) : String(n);
}
// "Down 37.5 now · up 3.0 at projection"; the same number twice (before kickoff, when the projections cancel) as
// "Down 2.0 now and at projection" (round 8).
function nowAndProjected(now, projected) {
    const r = (m) => Math.round(Number(m) * 10) / 10 || 0;
    return r(now) === r(projected) ? `${upDown(now, true)} now and at projection` : `${upDown(now, true)} now &middot; ${upDown(projected, false)} at projection`;
}
function everyLineHTML(lines, live) {
    const n = sameSwings(lines);
    if (!n || n < 2) return '';
    const who = lines.length === 1 ? 'His night swings' : 'Every player here swings';
    return `<p class="mls-fw-sl-every">${who} ${ofLive(n, live)} of your live matchups</p>`;
}

// A matchup's stat lines (S37): yours first; three players (stat lines first, then closest to their projections), the
// rest behind "Show all" (round 4). Each player's name line says what he must do ("needs", "keep him under") and, with
// more than one row, opens and closes his rows (round 5: the chevron at the right, where "2 more" took a line); the row
// shown closed is his projected TDs. Rows: the TD count as a label, then the line.
function cardLinesHTML(leagueId, lines) {
    const capped = lines.length > FINAL_PLAYERS_SHOWN;
    // Players with a stat line first (a kicker's points sit near his projection so easily that he crowded out the QBs),
    // then the closest to their projections.
    const shownIds = new Set([...lines].sort((a, b) => (a.points - b.points) || ((a.dist ?? 0) - (b.dist ?? 0))).slice(0, FINAL_PLAYERS_SHOWN).map(z => z.id));
    const chips = sameSwings(lines) == null;
    const allOpen = !!finalAllPlayers.get(leagueId);
    const listId = `mlsFwLines-${escapeHtml(leagueId)}`;
    const blocks = lines.map(z => {
        const key = `${leagueId}|${z.id}`;
        const open = !!finalLinesOpen.get(key);
        const rowsId = `mlsFwRows-${escapeHtml(leagueId)}-${escapeHtml(z.id)}`;
        const rows = z.rows.map((r, i) => {
            const more = i !== z.likely;
            // Mid-game (round 6): the lines are full-game totals, said once on the row that's always shown.
            const full = z.sofar && !more && r.kind === 'line' ? ' <span class="mls-fw-sl-full">full game</span>' : '';
            return `<li${more ? ` class="is-more"${open ? '' : ' hidden'}` : ''}>${r.label ? `<span class="mls-fw-sl-td">${escapeHtml(r.label)}</span>` : ''}<span class="mls-fw-sl-val"><b>${escapeHtml(r.value)}</b>${r.note ? ` ${escapeHtml(r.note)}` : ''}${full}</span></li>`;
        }).join('');
        const sofar = z.sofar ? ` <span class="mls-fw-sl-sofar">${escapeHtml(z.sofar)} so far ·</span>` : '';
        const head = `${fwName(z)}${sofar} <span class="mls-fw-sl-verb">${escapeHtml(z.verb)}</span>${chips ? swingWinsMarkup(z.swings) : ''}`;
        const who = z.rows.length > 1
            ? `<button type="button" class="btn-bare mls-fw-sl-who mls-fw-sl-more" data-action="toggleFinalLines" data-key="${escapeHtml(key)}" aria-expanded="${open}" aria-controls="${rowsId}">${head}${CHEVRON_FLIP}</button>`
            : `<div class="mls-fw-sl-who">${head}</div>`;
        const qb = z.qb ? `<p class="mls-fw-sl-qb">His yards and TDs count for ${escapeHtml(z.qb)} too.</p>` : '';
        const extra = capped && !shownIds.has(z.id);
        return `<div class="mls-fw-sl-line${extra ? ' is-extra' : ''}${z.rows.some(r => r.label) ? '' : ' is-points'}"${extra && !allOpen ? ' hidden' : ''}>${who}<ul class="mls-fw-sl-rows" id="${rowsId}">${rows}</ul>${qb}</div>`;
    }).join('');
    const moreAll = `Show all ${lines.length} players`;
    const all = capped ? `<button type="button" class="btn-bare mls-fw-sl-all" data-action="toggleFinalPlayers" data-league-id="${escapeHtml(leagueId)}" data-more="${moreAll}" aria-expanded="${allOpen}" aria-controls="${listId}">${allOpen ? 'Show fewer players' : moreAll}</button>` : '';
    return `<div class="mls-fw-lines" id="${listId}">${blocks}</div>${all}`;
}
// Under the cards (round 4 dropped the summary list): who swings nothing.
function statLinesNotes(sl) {
    const out = [];
    if (sl.quiet.length) out.push(`<p class="text-helper mls-fw-sl-note mls-fw-sl-quiet">Doesn't swing anything if everyone else hits projection: ${sl.quiet.map(q => playerNameHTML(q)).join(', ')}.</p>`);
    return out.join('');
}

// After a redraw: the first row Show all added (S27), or the root-for control focus was on.
function restoreFocus(el, focusKey) {
    const next = view.focusNext;
    view.focusNext = null;
    const byKey = (k) => [...el.querySelectorAll('[data-focus-key]')].find(b => b.dataset.focusKey === k);
    if (next) {
        const rows = [...el.querySelectorAll('.mls-root-player')].filter(b => b.dataset.key.startsWith(`${next.list}|`));
        const target = rows[next.index] || rows[rows.length - 1];
        if (target) { target.focus(); return; }
    }
    if (focusKey) byKey(focusKey)?.focus();
}

const SCOREBOARD_ICON = `<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="12" rx="2"></rect><path d="M6.5 6.5h2.5v5H6.5z"></path><path d="M15 6.5h2.5v5H15z"></path><line x1="12" y1="8" x2="12" y2="8.01"></line><line x1="12" y1="10" x2="12" y2="10.01"></line><line x1="8" y1="15" x2="8" y2="21"></line><line x1="16" y1="15" x2="16" y2="21"></line></svg>`;
const ARROW_ICON = `<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg>`;

// --- THE SHARE IMAGE (improvements S22, round 2) ---
// Export saves a summary of the week as a PNG (owner: a "TL;DR", not every league's tile). The HTML is
// week/shareImage.js's; it's drawn from html2canvas's clone of #thisWeekCard, whose content is swapped for the image's,
// so the page doesn't change (as Export Trade does with #tradeOutput). Nothing that names your leagues (owner, round 3:
// in a Discord server nobody has context for them): the record, the splits and the MVPs and LVPs.

// Scores or entered results to sum up: whether there's an Export Recap.
const hasRecap = (m) => !!(m.started && (m.listed.length || m.entered.length));
// What the image shows, from the same model and recap the tab draws. null before kickoff.
export function scoreboardSummary() {
    const sv = shownSeason();
    const year = view.season ?? null; // an earlier season's image says which (S63)
    if (sv.active()) { const d = sv.summary(); return d && { ...d, year, title: year ? `${year} ${d.title}` : d.title, statusHTML: weekStatusMarkup(d.final) }; }
    const m = buildModel();
    if (!m.ctx || !m.listed || !hasRecap(m)) return null;
    const callable = [...m.h2h.filter(r => !r.res.early), ...(m.entered || [])];
    const splits = splitGroups(m).map(g => ({ label: g.label, groups: g.parts }));
    const rc = buildPlayerRecap(recapInput(m.ctx));
    return {
        week: m.ctx.week, year, title: year ? `${year} Week ${m.ctx.week} recap` : undefined, final: m.final, statusHTML: weekStatusMarkup(m.final),
        record: callable.length ? m.sum.all : null, recordLabel: m.playoffsOnly ? 'Playoffs' : 'Record', stillLive: m.sum.stillLive, tooEarly: m.sum.tooEarly,
        splits: callable.length || [...(m.consolation || []), ...(m.place || [])].some(r => !r.res.early) ? splits : [],
        mvps: rc.mvps.map(r => ({ name: r.name, pos: r.pos, started: r.started, own: r.own, value: rc.scale ? fmt(r.ref) : pointsRange(r) })),
        lvps: rc.lvps.map(r => ({ name: r.name, pos: r.pos, started: r.started, own: r.own, value: rc.scale ? fmt(r.ref) : pointsRange(r) })),
        scaleLabel: rc.scale && rc.leagueCount ? RECAP_SCALES[rc.scale].label : null,
        single: rc.leagueCount === 1,
        leagueCount: m.listed.length,
        // Results you entered for manual leagues (F37): counted above, and on their own, still without naming a league.
        manual: m.entered.length ? { count: m.entered.length, record: summarize(m.entered.map(r => ({ result: r.result, status: 'done' }))).all } : null,
    };
}

export async function exportScoreboard() {
    const card = document.getElementById('thisWeekCard');
    const btn = document.getElementById('exportScoreboardBtn');
    const data = scoreboardSummary();
    if (!card || !data) return;
    if (!(await ensureHtml2Canvas())) {
        showToast("Couldn't load the screenshot library. Check your connection and try again.", { isError: true });
        return;
    }
    if (btn && btn.disabled) return; // a second tap while the first one's image is being made (F60)
    const imageHTML = scoreboardImageHTML(data);
    const label = btn && btn.querySelector('.mls-week-export-label');
    if (btn) btn.disabled = true;
    if (label) label.textContent = 'Capturing…';
    try {
        const canvas = await drawImage(card, {
            backgroundColor: surfaceColor('surface-main'),
            swapped: true,
            onclone: async (clonedDoc) => {
                const clone = clonedDoc.getElementById('thisWeekCard');
                if (!clone) return;
                clone.innerHTML = imageHTML;
                clone.className = 'mls-share-image';
                useProportionalDigits(clone); // no gaps after numbers in the image (S19, round 12)
                await fontsReady(clonedDoc);
            }
        });
        shareOrSaveImage(canvas, exportFileName({ name: data.kind ? '' : data.year, week: data.kind ? '' : data.week, thing: data.kind ? `${data.title.replace(/ recap$/, '')}_Recap` : 'Recap', app: 'MLS' }));
    } catch (err) {
        console.error('Export failed:', err);
        showToast('Export failed. Please try again.', { isError: true });
    } finally {
        const b = document.getElementById('exportScoreboardBtn');
        if (b) b.disabled = false;
        const l = b && b.querySelector('.mls-week-export-label');
        if (l) l.textContent = 'Share recap';
    }
}

// --- MVPs & LVPs (improvements S22) ---
// A folded section under the tiles (owner's choice): which of your players won and lost the week across your Sleeper
// leagues, from the same matchups (no second fetch). The rules are in week/playerRecap.js; the lines in Advanced Settings
// (week/recapLines.js). Five rows a table, then "Show all" (owner), in memory until the week changes.
const RECAP_ROWS = 5;
// Names under each extra line before "and N more" (owner, round 3: a bullet per player, three of them).
const RECAP_NAMES = 3;
const recapView = { allWeek: { mvp: null, lvp: null } };

// --- The Scoreboard's folds (S22, round 3): MVPs & LVPs (folded until you open it) and Still in play (open until you
// fold it), both remembered. They fold in place, as a Dashboard league card does (render/leagueCards.js): the same
// element stays, its chevron turns with CSS, and a "cards" view transition grows or shrinks the card and moves what's
// below, so the chevron and the box animate together.
// S27 (owner's choice): the tab's two halves, League Scoreboard and Player Scoreboard, and Who to root for fold too, all
// open by default, remembered together in one key (mls_scoreboard_folds), which holds only what differs from the default.
const FOLDS = {
    recap: { key: KEYS.mls.playerRecapOpen, byDefault: false },
    swings: { key: KEYS.mls.stillInPlayFolded, byDefault: true },
    league: { group: true, byDefault: true },
    player: { group: true, byDefault: true },
    root: { group: true, byDefault: true },
    final: { group: true, byDefault: true },
    clinch: { group: true, byDefault: true },
};
function foldGroup() {
    try {
        const o = JSON.parse(localStorage.getItem(KEYS.mls.scoreboardFolds) || '{}');
        return o && typeof o === 'object' && !Array.isArray(o) ? o : {};
    } catch (e) { return {}; }
}
// Each of the first two keys holds '1' for the state that isn't the default: open for MVPs & LVPs, folded for Still in play.
// Focus while the Final Window is open (S36 round 8, owner's choice A): League Scoreboard and Player Scoreboard start
// folded, to their one-line summaries, so a phone isn't five screens on Monday night with most of it repeating the
// window. Your remembered folds are untouched: a tap during the window opens a section for that window only (in
// memory, by week and games), and once the window is gone, or folded, each section is as you left it.
const focus = { key: null, active: false, open: {} };
const FOCUS_FOLDS = ['league', 'player'];
function setFocus(fm) {
    const key = fm ? `${fm.week}|${fm.win.games.map(g => `${g.away}@${g.home}`).join(',')}` : null;
    if (key !== focus.key) { focus.key = key; focus.open = {}; }
    focus.active = !!key && foldOpen('final');
}
function foldOpen(which) {
    if (focus.active && FOCUS_FOLDS.includes(which)) return focus.open[which] ?? false;
    const f = FOLDS[which];
    if (f.group) { const v = foldGroup()[which]; return typeof v === 'boolean' ? v : f.byDefault; }
    try { return localStorage.getItem(f.key) === '1' ? !f.byDefault : f.byDefault; } catch (e) { return f.byDefault; }
}
function setFoldOpen(which, open) {
    const f = FOLDS[which];
    try {
        if (f.group) {
            const o = foldGroup();
            if (open === f.byDefault) delete o[which]; else o[which] = open;
            if (Object.keys(o).length) localStorage.setItem(KEYS.mls.scoreboardFolds, JSON.stringify(o)); else localStorage.removeItem(KEYS.mls.scoreboardFolds);
            return;
        }
        if (open !== f.byDefault) localStorage.setItem(f.key, '1'); else localStorage.removeItem(f.key);
    } catch (e) { /* this visit only */ }
}
const CHEVRON = `<svg class="chevron mls-week-chevron" aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>`;
// Down when closed, up when open (round 7): a player's rows open in place, and the right-pointing arrow beside the
// card's name goes to the lineup.
const CHEVRON_FLIP = CHEVRON.replace('class="chevron ', 'class="chevron chevron-flip ');
// Umami counts a tap on these four folds (improvements A2): the attributes only, no code. A tap also counts when it closes.
const FOLD_UMAMI = { player: 'player-scoreboard', root: 'root-for', recap: 'mvps', swings: 'still-in-play' };
function sectionAttrs(which) {
    return FOLD_UMAMI[which] ? ` data-umami-event="Section" data-umami-event-section="${FOLD_UMAMI[which]}"` : '';
}
function foldSection(which, headHTML, bodyHTML, label, extraClass = '') {
    const open = foldOpen(which);
    const id = `mlsWeekFold-${which}`;
    return `<section class="mls-week-fold${extraClass ? ' ' + extraClass : ''}${open ? ' is-open' : ''}" data-fold="${which}" aria-label="${label}">
        <button type="button" class="btn-bare mls-week-fold-toggle" data-action="toggleWeekFold" data-fold="${which}" aria-expanded="${open}" aria-controls="${id}"${sectionAttrs(which)}>${CHEVRON}${headHTML}</button>
        <div id="${id}" class="mls-week-fold-body"${open ? '' : ' hidden'}>${bodyHTML}</div>
    </section>`;
}
export function toggleWeekFold(which) {
    const find = () => document.querySelector(`#thisWeekCard .mls-week-fold[data-fold="${which}"]`);
    const section = find();
    if (!section || !FOLDS[which]) return Promise.resolve();
    const update = () => {
        const sec = find();
        if (!sec) return;
        const open = !sec.classList.contains('is-open');
        if (focus.active && FOCUS_FOLDS.includes(which)) focus.open[which] = open; else setFoldOpen(which, open);
        sec.classList.toggle('is-open', open);
        sec.querySelector('.mls-week-fold-toggle').setAttribute('aria-expanded', String(open));
        sec.querySelector('.mls-week-fold-body').hidden = !open;
        // The Final Window's fold decides whether Still in play is a pointer or its list (S36): redraw for that.
        if (which === 'final') renderThisWeek();
    };
    return foldWithMotion(section, document.getElementById('thisWeekCard'), update);
}

export function showAllRecap(list) {
    const week = weekCtx().week;
    if (list === 'mvp' || list === 'lvp') recapView.allWeek[list] = recapView.allWeek[list] === week ? null : week;
    renderThisWeek();
}

// Your entry in every Sleeper league whose matchups are loaded, for buildPlayerRecap.
function recapInput(ctx) {
    const map = cachedPlayerMap || {};
    const players = {};
    const leagues = [];
    const stats = weekStats.get(ctx.slot);
    const starting = new Set();
    (ctx.leagues || State.leagues || []).filter(isSleeperLeague).forEach(l => {
        const cached = cachedFor(l, ctx.week);
        if (!l.rosterId || !cached) return;
        const entry = autoSubbedEntry(l, cached.matchups.find(e => e.roster_id === l.rosterId),
            { week: ctx.week, season: ctx.season, games: ctx.games, past: !!ctx.past, playerMap: map }).entry;
        if (!entry) return;
        (entry.players || []).forEach(id => {
            const p = map[id];
            if (!p || players[id]) return;
            players[id] = { name: p.first_name ? `${p.first_name} ${p.last_name}`.trim() : (p.full_name || p.last_name || id), pos: fantasyPosition(p) || p.position || '', team: p.team || null,
                // Any injury designation (IR, Out, Questionable...): not dead weight (owner, round 3).
                injured: !!p.injury_status || /reserve/i.test(p.status || '') };
        });
        (entry.starters || []).forEach(id => starting.add(id));
        leagues.push({ id: l.leagueId, name: l.name || 'Unnamed league', bestBall: isBestBallLeague(l), slots: l.starterSlots || null, entry });
    });
    // An earlier season (S63): Sleeper only knows a player's team today, so his bye isn't known. One on the bench with no
    // stats that week didn't play, so he's left out as on a bye; one with no team now still counts.
    if (ctx.old) Object.entries(players).forEach(([id, p]) => { p.team = stats && !(stats[id]?.gp > 0) && !starting.has(id) ? null : (p.team || NO_TEAM); });
    const byeTeams = ctx.old ? [] : Object.values(players).map(p => p.team).filter(t => t && ctx.week != null && getByeWeek(t, ctx.season) === ctx.week);
    // One verdict per player on the chosen scale (round 8), from this week's stats; without them, each league's points.
    const lines = getRecapLines();
    let verdict = null;
    if (stats) {
        const key = RECAP_SCALES[lines.scale].key, points = {};
        Object.keys(players).forEach(id => { const s = stats[id]; if (s && typeof s[key] === 'number') points[id] = s[key]; });
        verdict = { points };
    }
    // A past week is over (S28 round 2): every game counts as final, even if that week's scores feed didn't load, so
    // the LVPs (who need "game over") match the Final pill.
    const games = ctx.past ? { ...Object.fromEntries(Object.values(players).filter(p => p.team).map(p => [p.team, { state: 'post' }])), ...ctx.games } : ctx.games;
    return { leagues, players, games, byeTeams, lines, verdict };
}

const recapName = (r) => `<span class="mls-recap-name">${playerNameHTML(r)} <span class="mls-week-pos">${escapeHtml(r.pos)}</span></span>`;
// One extra line (owner, round 3): its heading and note, then a bullet per item, RECAP_NAMES of them and "and N more".
function extraItem(title, note, items) {
    const shown = items.slice(0, RECAP_NAMES).map(i => `<li>${i}</li>`).join('');
    const more = items.length > RECAP_NAMES ? `<li class="mls-recap-more">and ${items.length - RECAP_NAMES} more</li>` : '';
    return `<li><strong>${title}</strong>${note ? ` <span class="mls-recap-extra-note">${note}</span>` : ''}<ul class="mls-recap-sublist">${shown}${more}</ul></li>`;
}
const playerItem = (r, detail) => `${playerNameHTML(r)} <span class="mls-week-pos">${escapeHtml(r.pos)}</span>${detail ? ` · ${detail}` : ''}`;
const leaguesText = (k) => `${k} league${k === 1 ? '' : 's'}`;

function recapTable(kind, rows, week, scale, single = false) {
    // The third column (round 8): each player's points on the verdict's scale ("Half PPR"), the one number that made him
    // an MVP or LVP; without a verdict, how many of his leagues he boomed or busted in where you started him.
    const third = scale ? RECAP_SCALES[scale].label : (kind === 'mvp' ? 'Boomed' : 'Busted');
    const thirdValue = (r) => scale ? fmt(r.ref) : `${kind === 'mvp' ? r.startedBoomed : r.startedBusted} of ${r.own}`;
    // With one league counted, Own and Started would read "100% (1)" on every row (round 10): left out.
    const keep = (cls) => !single || (cls !== 'own' && cls !== 'started');
    const cols = [['player', 'Player'], ['own', 'Own'], ['verdict', third], ['pts', 'Pts'], ['started', 'Started']].filter(([cls]) => keep(cls));
    const all = recapView.allWeek[kind] === week;
    const shown = all ? rows : rows.slice(0, RECAP_ROWS);
    const cell = (cls, label, html) => `<span class="mls-recap-cell mls-recap-${cls}" role="cell"><span class="mls-recap-cell-label">${label} </span>${html}</span>`;
    const row = (r) => `<li class="mls-recap-row${r.partial ? ' is-partial' : ''}" role="row">${[
        ['player', () => cell('player', '', recapName(r))], ['own', () => cell('own', 'Own', ownText(r))],
        ['verdict', () => cell('verdict', third, thirdValue(r))], ['pts', () => cell('pts', 'Pts', pointsRange(r))],
        ['started', () => cell('started', 'Started', startedText(r))],
    ].filter(([cls]) => keep(cls)).map(([, draw]) => draw()).join('')}</li>`;
    const head = `<li class="mls-recap-row mls-recap-headrow" role="row">${cols.map(([cls, label]) => `<span class="mls-recap-cell mls-recap-${cls}" role="columnheader">${label}</span>`).join('')}</li>`;
    const more = moreButton('showAllRecap', kind, rows.length, RECAP_ROWS, all);
    return `<ol class="mls-recap-table is-${kind}${single ? ' is-single' : ''}" role="table" aria-label="${kind === 'mvp' ? 'MVPs' : 'LVPs'}">${head}${shown.map(row).join('')}</ol>${more}`;
}

function recapHTML(m) {
    const ctx = m.ctx;
    const rc = buildPlayerRecap(recapInput(ctx));
    if (!rc.leagueCount) return '';
    const summary = `${rc.mvps.length} MVP${rc.mvps.length === 1 ? '' : 's'} · ${rc.lvps.length} LVP${rc.lvps.length === 1 ? '' : 's'}`;
    // No Provisional / Final pill of its own (S28 round 2): the card's header has it, a line above.
    const head = `<span class="mls-recap-title">MVPs &amp; LVPs</span><span class="mls-week-summary">${summary}</span>`;

    const lines = getRecapLines();
    const offSleeper = (State.leagues || []).filter(l => !isSleeperLeague(l)).length;
    const parts = [];
    // What the columns mean, in an (i) beside MVPs (owner, round 5: as a paragraph it took five lines on a phone before
    // the table; the Scoreboard's own helper text moved into its header's tip in S21 round 11).
    const scaleLabel = rc.scale ? RECAP_SCALES[rc.scale].label : null;
    // Three short lines (round 10: five paragraphs filled a phone screen).
    const single = rc.leagueCount === 1;
    const lead = scaleLabel
        ? `<strong>${scaleLabel}:</strong> his points this week from Sleeper's stats, the one number Boom and bust are judged on, the same in every league.`
        : `<strong>Boomed / Busted:</strong> Sleeper's week stats didn't load, so ${single ? 'your league\'s' : 'each league\'s'} own points are judged.`;
    const items = [
        scaleLabel ? `<strong>Pts:</strong> what he scored in ${single ? 'your league' : 'your leagues, each in its own scoring'}.` : `<strong>Pts:</strong> what he scored.`,
        ...(single ? [] : [
            `<strong>Own:</strong> of your ${leaguesText(rc.leagueCount)} on Sleeper${offSleeper ? ' (manual ones aren\'t counted)' : ''}, those with him on your roster.`,
            `<strong>Started:</strong> of those, where you started him (Best Ball: the lineup it would pick so far).`]),
        `<strong>MVPs</strong> reached their Boom line, <strong>LVPs</strong> finished under Bust (games over), started either way. Lines${scaleLabel ? ` (${scaleLabel})` : ''}: ${['QB', 'RB', 'WR', 'TE'].map(p => `${p} ${lines[p].boom} / ${lines[p].bust}`).join(', ')}; change them in Advanced settings. No K or DEF.`,
    ];
    const tip = `<span class="tt-lead">${lead}</span><ul>${items.map(t => `<li>${t}</li>`).join('')}</ul>`;
    parts.push(`<div class="mls-recap-subhead"><h4 class="mls-week-sub mls-recap-sub">MVPs</h4><span class="tooltip-container mls-week-info mls-recap-info"><span class="tooltip-icon">i</span><span class="tooltip-text">${tip}</span></span></div>`);
    parts.push(rc.mvps.length ? recapTable('mvp', rc.mvps, ctx.week, rc.scale, rc.leagueCount === 1) : `<p class="text-helper">No MVPs${m.final ? '' : ' yet'}: nobody you started has reached his Boom line.</p>`);
    if (rc.partial.length) {
        parts.push(`<p class="mls-recap-note"><strong>Partial boom:</strong> ${rc.partial.slice(0, RECAP_NAMES).map(r => `${playerNameHTML(r)} <span class="mls-week-pos">${escapeHtml(r.pos)}</span> boomed in ${r.boomed} of ${r.own} (${pointsRange(r)}), likely that league's scoring`).join('; ')}.</p>`);
    }
    parts.push(`<h4 class="mls-week-sub mls-recap-sub">LVPs</h4>`);
    parts.push(rc.lvps.length ? recapTable('lvp', rc.lvps, ctx.week, rc.scale, rc.leagueCount === 1) : `<p class="text-helper">No LVPs${m.final ? '' : ' yet'}: nobody you started, whose game is final, is under his Bust line.</p>`);

    const extra = [];
    // Benched booms (round 10): one list. A benching that cost you, with the starter he could have replaced (round 7's
    // short form: the league last, muted); then a boom on your bench with no such cost.
    // One line per player (round 12): each league's benching after his name, "; " between them.
    const costPart = (c) => `${fmt(c.points)} over ${playerNameHTML({ ...c.starter, leagueId: c.league.id })} <span class="mls-week-pos">${escapeHtml(c.starter.pos)}</span>${c.starter.slot && c.starter.slot !== c.starter.pos ? ` in ${escapeHtml(slotLabel(c.starter.slot))}` : ''} ${fmt(c.starter.points)} (${signed(-c.gap)}) <span class="mls-recap-league">· ${escapeHtml(c.league.name)}</span>`;
    const costItem = (b) => `${playerNameHTML({ ...b.bench, leagueId: b.costs[0].league.id })} <span class="mls-week-pos">${escapeHtml(b.bench.pos)}</span> ${b.costs.map(costPart).join('; ')}`;
    const boomItem = (r) => playerItem(r, rc.scale ? `${fmt(r.ref)} ${RECAP_SCALES[rc.scale].label} · benched in ${leaguesText(r.own)}` : `${pointsRange(r)} in ${leaguesText(r.boomed)}`);
    if (rc.benchedBooms.length) extra.push(extraItem('Benched booms', 'Booms you left on the bench; where a starter he could have replaced scored far less, by how much.', rc.benchedBooms.map(b => b.kind === 'cost' ? costItem(b) : boomItem(b.row))));
    if (rc.startedZeros.length) extra.push(extraItem('Started zeros', '0.0 usually means he didn\'t play; the app can\'t check that.', rc.startedZeros.map(r => playerItem(r, leaguesText(r.zeroIn)))));
    if (rc.deadWeight.length) extra.push(extraItem('Dead weight', '', rc.deadWeight.map(r => playerItem(r, `on ${r.own} benches, 0.0`))));
    if (rc.stillOpen.length) extra.push(extraItem('Still open', 'Their games aren\'t final, so they could land on either list.', rc.stillOpen.map(r => playerItem(r, leaguesText(r.own)))));
    if (rc.unresolved.length) {
        const big = rc.unresolved.filter(u => u.boomLevel);
        extra.push(`<li><strong>Not in Sleeper's player map:</strong> ${rc.unresolved.length} player${rc.unresolved.length === 1 ? '' : 's'}, left out${big.length ? `; ${big.map(u => `id ${escapeHtml(u.id)} scored ${fmt(u.max)} (a Boom-level number) in ${u.leagues.filter(x => x.points === u.max).map(x => escapeHtml(x.name)).slice(0, 1).join('')}`).join('; ')}` : ''}.</li>`);
    }
    // Best Ball (round 3): Started there is the lineup it would pick from the points so far (said in the tip since round
    // 5), from the league's slot order; a league synced before the slot order was saved reads Sleeper's lineup until its
    // next sync.
    if (!rc.scale) extra.push(`<li><strong>Week stats didn't load</strong> <span class="mls-recap-extra-note">so Boom and bust use each league's own points until the next Refresh.</span></li>`);
    if (rc.bestBallUnslotted.length) extra.push(`<li><strong>Sync again</strong> <span class="mls-recap-extra-note">to work out Best Ball's lineup in ${rc.bestBallUnslotted.map(escapeHtml).join(', ')}; until then, Sleeper's lineup as it stands.</span></li>`);
    if (extra.length) parts.push(`<ul class="mls-recap-extra">${extra.join('')}</ul>`);
    if (!m.final) parts.push(`<p class="text-helper mls-recap-foot">Provisional until the week's last game is final.</p>`);
    return foldSection('recap', head, parts.join(''), 'MVPs and LVPs', 'mls-recap');
}

// --- WHO TO ROOT FOR (improvements S27) ---
// The Player Scoreboard's first section: every starter in this week's matchups, yours and your opponents', from the same
// matchups the tiles use (no fetch of its own). The rule and weights are week/rootFor.js's. On top, the players in 2 or
// more of your matchups in three groups (Root for, Against you, Both sides, with the share score); under them, every
// starter by kickoff window, your side and theirs; games already over fold into one line. A row opens (tap or Enter) to
// the leagues on each side. Show all, the windows' folds and the open rows are in memory, for the week shown.
const ROOT_SPOT_ROWS = 5;
const ROOT_WINDOW_ROWS = 5;
// fin: the boxes whose "N finished" line is open; found: the player the find field picked; findText: its text (S33).
const rootView = { week: null, all: new Set(), open: new Set(), toggled: new Set(), fin: new Set(), found: null, findText: '' };
function rootState(week) {
    if (rootView.week !== week) Object.assign(rootView, { week, all: new Set(), open: new Set(), toggled: new Set(), fin: new Set(), found: null, findText: '' });
    return rootView;
}

// What one starter is still expected to add: his projection before kickoff, the part of it still to play mid-game, 0 once
// his game is over; null without a projection (rootFor.js gives him an average share).
function remainingOf(p, ctx) {
    if (ctx.past || p.gameState === 'post') return 0;
    if (typeof p.projected !== 'number') return null;
    return underWay(p) ? p.projected * (p.shareLeft || 0) : p.projected;
}

// The board's model from the Scoreboard's rows: { rf (buildRootFor), info: Map id -> the player's name, team, game and
// each league's points, pending (leagues still loading) }.
function rootModel(m) {
    const ctx = m.ctx;
    const info = new Map();
    const leagues = [];
    const remember = (p, l) => {
        if (!info.has(p.id)) info.set(p.id, { id: p.id, name: p.name, pos: p.pos, team: p.team, gameState: ctx.past ? 'post' : p.gameState, points: {} });
        info.get(p.id).points[l.leagueId] = p.points;
    };
    // Players who can't score this week (Out, IR, on a bye) aren't anyone's to root for: the Lineup tab's warnings and the
    // Dashboard's "lineups need you" box already flag them (S11).
    const side = (s, l) => s.starters.filter(p => !p.out && !p.onBye).map(p => {
        remember(p, l);
        return { id: p.id, remaining: remainingOf(p, ctx), over: ctx.past || p.state !== 'live' };
    });
    m.rows.forEach(r => {
        const res = r.res, l = r.league;
        if (!res.me || !['h2h', 'guillotine', 'nomatch'].includes(res.kind)) return;
        // A chopped guillotine team has no players: nothing to count.
        if (res.kind === 'guillotine' && !res.me.starters.length) return;
        // A playoff week (S62): on a bye or out, nothing rides on your starters there; a consolation game counts less.
        if (res.kind === 'nomatch' && res.po && (res.po.kind === 'bye' || res.po.kind === 'out')) return;
        const noOpponent = res.kind !== 'h2h';
        leagues.push({
            id: l.leagueId, name: l.name || 'Unnamed league', paid: !!l.paid, noOpponent, consolation: isConsolationGame(res.po),
            // A league with no opponent is open while one of your starters there still has a game to play (round 7: it
            // was always open, so in a past week everyone else read "decided").
            status: noOpponent ? (!ctx.past && res.me.starters.some(p => p.state === 'live') ? 'none' : 'done') : res.status, chance: noOpponent ? null : (boardChanceOf(ctx, l.leagueId) ?? null),
            mine: side(res.me, l), theirs: noOpponent ? [] : side(res.them, l),
        });
    });
    return { rf: buildRootFor({ leagues }), info, pending: m.rows.filter(r => r.res.kind === 'pending').length };
}

// His points this week: Sleeper's own stats on the MVPs & LVPs scale (one number, as there), else the most he scored in
// any of your leagues. Before his game, a dash.
function rootPoints(pl, ctx, started) {
    // Before his game; or, without game states (the scores feed didn't load), before the week's first kickoff.
    if (pl.gameState === 'pre' || (!pl.gameState && !started)) return '–';
    const stats = weekStats.get(ctx.week);
    const key = RECAP_SCALES[getRecapLines().scale].key;
    const s = stats && stats[pl.id];
    if (s && typeof s[key] === 'number') return fmt(s[key]);
    const vals = Object.values(pl.points).filter(v => typeof v === 'number');
    return fmt(vals.length ? Math.max(...vals) : 0);
}
// noTime (S33): under a kickoff divider, which already says the time and Live.
function rootMeta(pl, ctx, { noTime = false } = {}) {
    const g = pl.team ? ctx.games[pl.team] : null;
    const opp = g && g.opp ? `${g.home ? 'vs' : '@'} ${escapeHtml(g.opp)}` : '';
    let state = '';
    if (noTime) state = '';
    else if (pl.gameState === 'in') state = '<span class="mls-root-live">Live</span>';
    else if (pl.gameState === 'post') state = 'Final';
    else if (pl.team && ctx.times[pl.team]) state = escapeHtml(formatKickoffLabel(ctx.times[pl.team]));
    return [[escapeHtml(pl.team || ''), opp].filter(Boolean).join(' '), state].filter(Boolean).join(' · ');
}
// One league in a row's detail: its name ($ if paid), his points there, then how open it is and how much of what his
// side has left rides on him.
function rootPart(x, pl, side = 'yours') {
    const bits = [`${fmt(pl.points[x.leagueId])} pts`];
    if (x.status === 'none') bits.push('no opponent');
    else if (x.status === 'decided') bits.push('effectively decided');
    else if (x.status === 'done') bits.push('matchup over');
    else if (pl.gameState === 'post') bits.push('final');
    else if (typeof x.chance === 'number') bits.push(`${pctText(x.chance)} to win`);
    const off = x.status === 'decided' || x.status === 'done';
    // His share of what that side is still projected to score (round 7: "of what's left" read as the whole matchup).
    if (x.impact > 0 && !off) bits.push(`${Math.round(x.impact * 100)}% of ${side === 'against' ? 'their' : 'your'} points still to come`);
    // A decided or finished matchup doesn't count on the board (round 5): dimmed here.
    return `<li${off ? ' class="mls-root-part-off"' : ''}><span class="mls-week-name">${escapeHtml(x.name)}</span>${x.paid ? ' ' + paidBadgeMarkup() : ''} <span class="mls-root-part">· ${bits.join(' · ')}</span></li>`;
}
let rootRowSeq = 0;
// A player's row: his name opens his card (U3a), and the rest of the row is a button (tap or Enter) that opens the leagues on each side. compact (the window lists): no count chip
// or share bar, and "in N" for that side under the points.
function rootRow(r, pl, list, ctx, { compact = false, side = null, noTime = false } = {}) {
    const st = rootState(ctx.week);
    const key = `${list}|${r.id}`;
    const open = st.open.has(key);
    const id = `mlsRootDetail-${++rootRowSeq}`;
    const kind = r.group || (side === 'against' ? 'against' : 'root');
    const n = side ? r[side].length : r.count;
    // Both sides: "3 of 4 yours" in the chip (round 3, owner's choice), the weighted stake only in the detail (round 2).
    // A player who leans one way sits in Root for / Against you with the same counts, in that group's color (round 4).
    const split = r.yours.length > 0 && r.against.length > 0;
    const chip = compact ? '' : ' ' + (split ? rootOfBadgeMarkup(r.yours.length, r.count, r.group) : rootCountBadgeMarkup(kind, n));
    // The window lists (round 4): "in 3" after the name, muted, and always "pts" under the points.
    const inText = compact && n > 1 ? ` <span class="mls-root-in">in ${n}</span>` : '';
    const detail = [
        split && r.share != null ? `<div class="mls-root-stake">${rootShareMarkup(r.share)} <span class="mls-root-stake-note">How much of his weight is in your leagues. The (i) beside Both sides says how each league is weighed.</span></div>` : '',
        // Every league, decided ones too (marked so); the counts above take only the open ones (round 5).
        (r.allYours || r.yours).length ? `<div class="mls-root-detail-side"><span class="mls-root-detail-label is-root">Yours in</span><ul>${(r.allYours || r.yours).map(x => rootPart(x, pl)).join('')}</ul></div>` : '',
        (r.allAgainst || r.against).length ? `<div class="mls-root-detail-side"><span class="mls-root-detail-label is-against">Against you in</span><ul>${(r.allAgainst || r.against).map(x => rootPart(x, pl, 'against')).join('')}</ul></div>` : '',
    ].join('');
    const pos = pl.pos || '';
    // Every matchup he's in is decided or over (round 6): still listed, dimmed, last, and said so.
    return `<li class="mls-root-row${compact ? ' is-compact' : ''}${r.settled ? ' is-settled' : ''}">
        <div class="mls-root-line">
            <button type="button" class="btn-bare mls-root-player" data-action="toggleRootPlayer" data-key="${escapeHtml(key)}" data-focus-key="${escapeHtml(key)}" aria-expanded="${open}" aria-controls="${id}" aria-label="${escapeHtml(pl.name)}: which matchups"></button>
            ${playerHeadshotHTML({ id: pl.id, name: pl.name, pos, team: pl.team })}<span class="badge pos-badge ${escapeHtml(pos)} mls-root-pos">${escapeHtml(pos === 'DEF' ? 'D/ST' : pos)}</span>
            <span class="mls-root-who"><span class="mls-root-name">${playerNameHTML(pl)}${chip}${inText}</span><span class="mls-root-meta">${rootMeta(pl, ctx, { noTime })}${r.settled ? ' · <span class="mls-root-settled">decided</span>' : ''}</span>${statLineHTML(statLineOf(ctx.week, pl.id, pos, pl.gameState))}</span>
            <span class="mls-root-pts">${rootPoints(pl, ctx, rootStarted)}<small>pts</small></span>
        </div>
        <div id="${id}" class="mls-root-detail"${open ? '' : ' hidden'}>${detail}</div>
    </li>`;
}
// A list with its first few rows and "Show all N".
function rootList(rows, list, ctx, cap, opts) {
    const st = rootState(ctx.week);
    const shown = st.all.has(list) ? rows : rows.slice(0, cap);
    const more = moreButton('showAllRoot', list, rows.length, cap, st.all.has(list));
    // dividers (S33, owner's choice): a small kickoff label where the window changes ("Thu 8:15 PM · Live"), so the rows
    // under it don't repeat the time.
    let last = null;
    // No divider when no kickoff is known at all (the scores feed's schedule didn't load): one "Kickoff time unknown" over the
    // whole box said nothing (round 5).
    const dividers = !!(opts && opts.dividers) && rows.some(r => kickoffKey(rootModelInfo.get(r.id), ctx) !== 'unknown');
    const items = shown.map(r => {
        const pl = rootModelInfo.get(r.id) || { id: r.id, name: r.id, points: {} };
        let div = '';
        const k = kickoffKey(pl, ctx);
        if (dividers && k !== last) {
            last = k;
            const live = rows.some(x => { const o = rootModelInfo.get(x.id); return o && kickoffKey(o, ctx) === k && o.gameState === 'in'; });
            div = `<li class="mls-root-kick"><span>${k === 'unknown' ? 'Kickoff time unknown' : escapeHtml(formatKickoffLabel(k))}${live ? ' · <span class="mls-root-live">Live</span>' : ''}</span></li>`;
        }
        return div + rootRow(r, pl, list, ctx, opts);
    });
    return `<ul class="mls-root-list">${items.join('')}</ul>${more}`;
}
const kickoffKey = (pl, ctx) => (pl && pl.team && ctx.times[pl.team]) || 'unknown';
let rootModelInfo = new Map();
// Every row on the board by player id, for the find field (S33).
let rootRows = new Map();
let rootStarted = false;
const ROOT_GROUPS = [
    ['root', 'Root for', 'Nobody starts for you in 2 or more matchups without also starting against you.'],
    ['against', 'Against you', 'Nobody starts against you in 2 or more matchups without also starting for you.'],
    ['both', 'Both sides', 'Nobody starts on both sides of your matchups.'],
];
// The games in a window: "KC vs DEN" (away @ home as the scores feed lists them) for one or two, else how many.
function windowGames(rows, ctx) {
    const seen = new Map();
    rows.forEach(r => {
        const pl = rootModelInfo.get(r.id), g = pl && pl.team ? ctx.games[pl.team] : null;
        if (!g || !g.opp) return;
        const [away, home] = g.home ? [g.opp, pl.team] : [pl.team, g.opp];
        seen.set(`${away}@${home}`, `${escapeHtml(away)} @ ${escapeHtml(home)}`);
    });
    const games = [...seen.values()];
    if (!games.length) return '';
    return games.length <= 2 ? games.join(', ') : `${games.length} games`;
}
function rootWindow(key, title, sub, rows, ctx, byDefault, { counts: countsText = null } = {}) {
    const st = rootState(ctx.week);
    const open = st.toggled.has(key) ? !byDefault : byDefault;
    const yours = sideOrder(rows, 'yours'), against = sideOrder(rows, 'against');
    const id = `mlsRootWin-${++rootRowSeq}`;
    const counts = countsText ?? `${yours.length} yours · ${against.length} against`;
    const side = (label, list, which) => `<div class="mls-root-side"><h6 class="mls-root-side-title">${label} <span class="mls-root-side-n">${list.length}</span></h6>${list.length
        ? rootList(list, `${key}:${which}`, ctx, ROOT_WINDOW_ROWS, { compact: true, side: which })
        : '<p class="mls-root-none">Nobody</p>'}</div>`;
    return `<section class="mls-root-window${open ? ' is-open' : ''}">
        <button type="button" class="btn-bare mls-root-window-head" data-action="toggleRootWindow" data-window="${escapeHtml(key)}" data-default="${byDefault ? 'open' : 'folded'}" data-focus-key="win|${escapeHtml(key)}" aria-expanded="${open}" aria-controls="${id}">${CHEVRON.replace('mls-week-chevron', 'mls-week-chevron mls-root-chevron')}<span class="mls-root-window-title">${title}</span><span class="mls-root-window-sub">${[sub, counts].filter(Boolean).join(' · ')}</span></button>
        <div id="${id}" class="mls-root-window-body"${open ? '' : ' hidden'}><div class="mls-root-sides">${side('Your starters', yours, 'yours')}${side('Against you', against, 'against')}</div></div>
    </section>`;
}

function rootHTML(m) {
    const ctx = m.ctx;
    rootRowSeq = 0;
    const { rf, info, pending } = rootModel(m);
    rootModelInfo = info;
    rootRows = new Map(rf.players.map(r => [r.id, r]));
    const st = rootState(ctx.week);
    rootStarted = !!m.started;
    const parts = [];
    if (!rf.players.length) {
        let msg;
        if (pending) msg = 'Loading your matchups…';
        else if (m.rows.length && m.rows.every(r => ['nomatch', 'empty'].includes(r.res.kind) && !(r.res.me && r.res.me.starters.length))) msg = `No matchups in week ${ctx.week} in your Sleeper leagues, so there's nobody to root for.`;
        else msg = 'No starters to show this week.';
        return { html: `<p class="text-helper mls-root-empty">${msg}</p>`, rf };
    }
    // One line (the weights are in the header's (i) and the Guide: S21 round 11, long helper text filled a phone screen).
    const toCome = rf.players.some(r => !r.over);
    // Find a player (S33): the field (a node kept across redraws, mountRootFind) and, under it, the player it picked.
    parts.push('<div class="mls-root-find-slot"></div>');
    const found = st.found != null ? rootRows.get(st.found) : null;
    if (st.found != null && !found) st.found = null;
    if (found) parts.push(foundHTML(found, ctx));
    if (rf.root.length || rf.against.length || rf.both.length) parts.push(`<p class="mls-root-intro">Players in 2 or more of your matchups${toCome ? ' still to play, by kickoff.' : ', those that matter most first.'} Tap one for the leagues.</p>`);
    if (pending) parts.push(`<p class="text-helper mls-root-pending">Still loading ${pending} league${pending === 1 ? '' : 's'}; ${pending === 1 ? 'it joins' : 'they join'} the board when ${pending === 1 ? 'it arrives' : 'they arrive'}.</p>`);
    // While any game is still to come, the groups hold only players still to play (round 4, owner: on Monday night every
    // Root for and Against you player was Final); the rest are in the games final line. Once every game is over (a past
    // week), everyone.
    // S33 (owner's choices): while games are left, each box lists its players by kickoff, the earliest unfinished game
    // first (kickoffOrder), with a divider per kickoff window, and its finished players fold into "N finished" at the
    // bottom. Once every game is over, the board's own order (by weight), as before.
    const byKickoff = kickoffOrder(r => {
        const pl = info.get(r.id);
        return { kickoff: pl && pl.team ? ctx.times[pl.team] : null, finished: r.over || (pl && pl.gameState === 'post') };
    });
    const spot = Object.fromEntries(ROOT_GROUPS.map(([kind]) => [kind, toCome ? rf[kind].filter(r => !r.over).sort(byKickoff) : rf[kind]]));
    const group = ([kind, title, none]) => {
        const rows = spot[kind];
        const finished = toCome ? rf[kind].filter(r => r.over) : [];
        const done = finished.length;
        if (!rows.length && done) none = `${done === 1 ? 'The one player here has' : `All ${done} have`} finished.`;
        const finOpen = st.fin.has(kind);
        const finId = `mlsRootFin-${kind}`;
        const finHTML = !done ? '' : `<div class="mls-root-finished">
            <button type="button" class="btn-bare mls-root-fin-toggle" data-action="toggleRootFinished" data-kind="${kind}" data-focus-key="fin|${kind}" aria-expanded="${finOpen}" aria-controls="${finId}">${CHEVRON.replace('mls-week-chevron', 'mls-week-chevron mls-root-chevron')}<span>${done} finished</span></button>
            <div id="${finId}" class="mls-root-fin-body"${finOpen ? '' : ' hidden'}>${rootList(finished, `fin:${kind}`, ctx, ROOT_SPOT_ROWS, {})}</div>
        </div>`;
        // Both sides explains its chip and the stake (round 2, owner: "at bare minimum, a tooltip").
        const tip = kind === 'both' ? `<span class="tooltip-container mls-week-info mls-root-info"><span class="tooltip-icon">i</span><span class="tooltip-text"><span class="tt-lead"><strong>3 of 4 yours:</strong> for you in 3 of his matchups, against you in 1.</span><ul><li>Mostly yours (75%+) puts him in Root for; mostly theirs (25% or less) in Against you.</li><li><strong>Order:</strong> by kickoff while games are left, then paid, close and high-scoring matchups first.</li><li>Tap a player for his stake. "Decided" means none of his matchups can change.</li></ul></span></span>` : '';
        return `<div class="mls-root-group is-${kind}"><h5 class="mls-root-group-title">${ROOT_ICONS[kind]}${title} <span class="mls-root-group-n">${rows.length}</span>${tip}</h5>${rows.length
            ? rootList(rows, `spot:${kind}`, ctx, ROOT_SPOT_ROWS, { dividers: toCome, noTime: toCome })
            : `<p class="mls-root-none">${none}</p>`}${finHTML}</div>`;
    };
    // Nobody in 2 or more (one league, say): one line rather than three empty boxes.
    if (rf.root.length || rf.against.length || rf.both.length) parts.push(`<div class="mls-root-spot">${ROOT_GROUPS.map(group).join('')}</div>`);
    else parts.push(`<p class="mls-root-none mls-root-none-all">Nobody starts in 2 or more of your matchups this week.</p>`);
    // By kickoff window, games under way and still to come; finished games in one folded line at the end.
    const windows = new Map(), over = [];
    rf.players.forEach(r => {
        const pl = info.get(r.id);
        if (r.over) { over.push(r); return; }
        const iso = pl && pl.team ? ctx.times[pl.team] : null;
        const k = iso || 'unknown';
        if (!windows.has(k)) windows.set(k, []);
        windows.get(k).push(r);
    });
    const keys = [...windows.keys()].sort((a, b) => (a === 'unknown') - (b === 'unknown') || new Date(a) - new Date(b));
    keys.forEach(k => {
        const rows = windows.get(k);
        const live = rows.some(r => (info.get(r.id) || {}).gameState === 'in');
        const title = k === 'unknown' ? 'Kickoff time unknown' : escapeHtml(formatKickoffLabel(k));
        parts.push(rootWindow(k, title, [windowGames(rows, ctx), live ? 'under way' : ''].filter(Boolean).join(' · '), rows, ctx, true));
    });
    if (over.length) {
        const n = (side) => over.filter(r => r[side].length).length;
        const games = new Set(over.map(r => (info.get(r.id) || {}).team).filter(Boolean).map(t => [t, (ctx.games[t] || {}).opp].sort().join('@')));
        const title = !keys.length ? 'Every game is final' : (games.size ? `${games.size} game${games.size === 1 ? '' : 's'} final` : 'Games final');
        // Folded, always (round 8, owner: in a past week it repeated the groups' players).
        parts.push(rootWindow('final', title, '', over, ctx, false, { counts: `${n('yours')} of your starters, ${n('against')} against you` }));
    }
    if (rf.noOpponent.length) parts.push(`<p class="text-helper mls-root-note">${rf.noOpponent.map(escapeHtml).join(', ')} ${rf.noOpponent.length === 1 ? 'has' : 'have'} no opponent this week (guillotine or median only), so ${rf.noOpponent.length === 1 ? 'its' : 'their'} starters count for you only.</p>`);
    return { html: parts.join(''), rf, spot };
}

// --- FIND A PLAYER (improvements S33, owner's choices) ---
// A search field above the three boxes: the site's player autocomplete (players.js), limited to this week's starters in
// your matchups, each suggestion saying where he stands. Picking one (a tap, or Enter) shows his row with his leagues
// open right under the field, in his box's color, and moves focus to it; the boxes don't move. Escape, or the field's
// clear button, clears. The field is one node kept across the card's redraws (the HTML has a slot for it), so typing
// survives a refresh. In memory, for the week shown.
const FIND_ICON = `<svg class="mls-root-find-icon" aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>`;
const ROOT_TITLES = { root: 'Root for', against: 'Against you', both: 'Both sides' };
// Where a player stands, in words: "Both sides, 2 of 3 yours", "Root for, in 4", "Yours in 1".
function standingText(r) {
    if (r.yours.length && r.against.length) return `${ROOT_TITLES[r.group]}, ${r.yours.length} of ${r.count} yours`;
    if (r.group) return `${ROOT_TITLES[r.group]}, in ${r.count}`;
    return r.yours.length ? `Yours in ${r.yours.length}` : `Against you in ${r.against.length}`;
}
const findPool = () => [...rootRows.values()].map(r => {
    const pl = rootModelInfo.get(r.id) || { name: String(r.id) };
    return { id: r.id, name: pl.name, pos: pl.pos === 'DEF' ? 'D/ST' : (pl.pos || ''), team: pl.team || '', searchKey: String(pl.name).toLowerCase() };
});
function foundHTML(r, ctx) {
    const pl = rootModelInfo.get(r.id) || { id: r.id, name: r.id, points: {} };
    const mine = r.yours.length > 0;
    const kind = r.group || (mine ? 'root' : 'against');
    // A player in one matchup is in none of the three boxes; say whose he is.
    const title = r.group ? ROOT_TITLES[r.group] : (mine ? 'Your starter, in one matchup' : 'Against you, in one matchup');
    return `<div class="mls-root-found is-${kind}" role="group" aria-label="${escapeHtml(pl.name)}: ${escapeHtml(standingText(r))}"><h5 class="mls-root-group-title">${ROOT_ICONS[kind]}${title}</h5><ul class="mls-root-list">${rootRow(r, pl, 'find', ctx, { side: r.group ? null : (mine ? 'yours' : 'against') })}</ul></div>`;
}
let findUi = null;
function rootFindUi() {
    if (findUi) return findUi;
    const node = document.createElement('div');
    node.className = 'mls-root-find';
    node.innerHTML = `<div class="mls-root-find-field">${FIND_ICON}<input type="text" class="form-input mls-root-find-input" placeholder="Find a player in this week's matchups" autocomplete="off" aria-label="Find a player in this week's matchups"><button type="button" class="btn-bare mls-root-find-clear" data-action="clearRootFind" aria-label="Clear the search" hidden>✕</button></div><p class="mls-root-none mls-root-find-none" role="status" hidden></p>`;
    const input = node.querySelector('input');
    findUi = { node, input, clear: node.querySelector('.mls-root-find-clear'), none: node.querySelector('.mls-root-find-none') };
    // Escape (round 4): with the suggestions open, the first Escape only closes them (the autocomplete's own handler,
    // which runs after this one); with them closed, it clears the field and the result. Registered before the
    // autocomplete so it can still see whether the list is open.
    let ac = null;
    input.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape' || (ac && ac.isOpen())) return;
        if (input.value || rootState(weekCtx().week).found != null) { e.preventDefault(); clearRootFind(); }
    });
    // The pool is in the board's order (those that matter most first), and Enter takes the top suggestion (round 4).
    ac = attachPlayerAutocomplete(input, (p) => pickRootFind(p.id), {
        pool: (q) => (q ? findPool() : []),
        tag: (p) => (rootRows.has(p.id) ? standingText(rootRows.get(p.id)) : ''),
        enterPicksFirst: true,
        // Round 5 (the owner's 19 leagues, 114 starters): "ja" matched more than the default 8, and a finished player
        // fell off the end. The list scrolls.
        limit: 20,
    });
    input.addEventListener('input', () => { rootState(weekCtx().week).findText = input.value; syncRootFind(); });
    // A second lookup (review as a user): while the field still holds the picked player's name, focusing or tapping it
    // selects the name, so typing replaces it (before, typing appended: "Ja'Marr Chaselamar"). A mouse click places
    // the caret after focus, so the first click selects again.
    const holdsPick = () => {
        const st = rootState(weekCtx().week);
        return st.found != null && input.value !== '' && input.value === ((rootModelInfo.get(st.found) || {}).name || '');
    };
    let justFocused = false;
    input.addEventListener('focus', () => { if (holdsPick()) { input.select(); justFocused = true; } });
    input.addEventListener('click', () => {
        if (justFocused && holdsPick()) {
            input.select();
            // Safari places the caret after the click too, which drops the selection (improvements W7).
            setTimeout(() => { if (document.activeElement === input && holdsPick()) input.select(); }, 0);
        }
        justFocused = false;
    });
    input.addEventListener('blur', () => { justFocused = false; });
    // Escape on the found row clears too, and goes back to the field.
    document.getElementById('thisWeekCard')?.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && e.target.closest && e.target.closest('.mls-root-found')) { e.preventDefault(); clearRootFind(); }
    });
    return findUi;
}
// The clear button, and the line for a name nobody matches.
function syncRootFind() {
    const { input, clear, none } = findUi;
    const st = rootState(weekCtx().week);
    clear.hidden = !input.value && st.found == null;
    const q = input.value.trim().toLowerCase();
    const miss = q.length >= 2 && !findPool().some(p => p.searchKey.includes(q));
    none.hidden = !miss;
    none.textContent = miss ? `No starter in this week's matchups matches "${input.value.trim()}".` : '';
}
// After the card's HTML is drawn: the field into its slot, with its text for the week shown.
function mountRootFind(el, refocus) {
    const slot = el.querySelector('.mls-week-body:not(.is-stale) .mls-root-find-slot');
    if (!slot) return;
    const ui = rootFindUi();
    slot.replaceWith(ui.node);
    const st = rootState(weekCtx().week);
    if (ui.input.value !== st.findText) ui.input.value = st.findText;
    syncRootFind();
    if (refocus) ui.input.focus();
}
function pickRootFind(id) {
    if (!rootRows.has(id)) return;
    const st = rootState(weekCtx().week);
    if (st.found != null) st.open.delete(`find|${st.found}`);
    st.found = id;
    st.open.add(`find|${id}`);
    st.findText = (rootModelInfo.get(id) || {}).name || '';
    view.focusNext = { list: 'find', index: 0 };
    renderThisWeek();
}
export function clearRootFind() {
    const st = rootState(weekCtx().week);
    if (st.found != null) st.open.delete(`find|${st.found}`);
    st.found = null;
    st.findText = '';
    if (findUi) findUi.input.value = '';
    renderThisWeek();
    if (findUi && findUi.node.isConnected) findUi.input.focus();
}
// A box's "N finished" line (S33), opened and folded in place.
export function toggleRootFinished(kind) {
    const btn = [...document.querySelectorAll('#thisWeekCard .mls-root-fin-toggle')].find(b => b.dataset.kind === kind);
    if (!btn) return;
    const st = rootState(weekCtx().week);
    const open = btn.getAttribute('aria-expanded') !== 'true';
    if (open) st.fin.add(kind); else st.fin.delete(kind);
    btn.setAttribute('aria-expanded', String(open));
    const body = document.getElementById(btn.getAttribute('aria-controls'));
    if (body) body.hidden = !open;
}

// A row's leagues, opened and closed in place (no redraw, so focus stays on it).
export function toggleRootPlayer(key) {
    const btn = [...document.querySelectorAll('#thisWeekCard .mls-root-player')].find(b => b.dataset.key === key);
    if (!btn) return;
    const st = rootState(weekCtx().week);
    const open = btn.getAttribute('aria-expanded') !== 'true';
    if (open) st.open.add(key); else st.open.delete(key);
    btn.setAttribute('aria-expanded', String(open));
    const detail = document.getElementById(btn.getAttribute('aria-controls'));
    if (detail) detail.hidden = !open;
}
// A kickoff window (or the finished games' line), folded and opened in place.
export function toggleRootWindow(key) {
    const btn = [...document.querySelectorAll('#thisWeekCard .mls-root-window-head')].find(b => b.dataset.window === key);
    if (!btn) return;
    const st = rootState(weekCtx().week);
    const open = btn.getAttribute('aria-expanded') !== 'true';
    const byDefault = btn.dataset.default === 'open';
    if (open === byDefault) st.toggled.delete(key); else st.toggled.add(key);
    btn.setAttribute('aria-expanded', String(open));
    btn.closest('.mls-root-window').classList.toggle('is-open', open);
    const body = document.getElementById(btn.getAttribute('aria-controls'));
    if (body) body.hidden = !open;
}
// Every row of a list, focus on the first row it adds; or back to the first few ("Show less"), focus on the button.
export function showAllRoot(list) {
    const st = rootState(weekCtx().week);
    if (st.all.has(list)) {
        st.all.delete(list);
    } else {
        st.all.add(list);
        view.focusNext = { list, index: list.startsWith('spot:') ? ROOT_SPOT_ROWS : ROOT_WINDOW_ROWS };
    }
    renderThisWeek();
}

// The Dashboard's one line: "Week 7 recap · Record 9–6 · 4 still live", opening the Scoreboard.
function renderSummaryLine(m) {
    const el = document.getElementById('weekSummaryLine');
    if (!el) return;
    if ((!m.sleeperLeagues.length && !m.manualOnly) || m.ctx.week == null || m.outOfSeason) { el.hidden = true; el.innerHTML = ''; return; }
    el.hidden = false;
    // While the Final Window is open (S36 round 4), the line says so, so it's found from the Dashboard on Monday night.
    const fm = finalModel(m);
    const fmTiles = fm && finalResultFor(fm)?.tiles;
    const stake = fm ? (fmTiles ? fmTiles.atStake : fm.rows.filter(r => r.res.status === 'swing').length) : 0;
    // And how many of them decide a playoff spot or a bye (S59).
    const races = fm ? fm.rows.filter(r => finalWindowClinch(r.league)).length : 0;
    const fwText = stake ? ` · Final Window: ${stake} at stake${races ? ` · ${races} playoff race${races === 1 ? '' : 's'}` : ''}` : '';
    // Your playoff picture (S47b, owner's idea): from week 14 Final to the first playoff kickoff, a tag on the line, which
    // then opens the Scoreboard on the Playoffs view.
    const recapWeek = State.recapNflWeek ?? State.currentNflWeek;
    const picture = seasonView.available() && (recapWeek === SEASON_FROM - 1 || (recapWeek === SEASON_FROM && m.ctx.week === SEASON_FROM && !m.started));
    // With manual leagues alone (F37), while games are on: when there's something to do.
    const summary = summaryText(m) || (m.manualOnly && m.started && Object.keys(m.ctx.games).length ? 'enter results once it\'s Final' : '');
    el.dataset.action = picture ? 'openPlayoffPicture' : 'showTab';
    el.innerHTML = `${SCOREBOARD_ICON}<span class="mls-week-summary-title">${titleText(m)}</span><span class="mls-week-summary">${summary}${fwText}</span>`
        + `${m.started && (m.listed.length || (m.manualOnly && m.final)) ? weekStatusMarkup(m.final) : ''}${picture ? playoffChipMarkup('title', 'Playoff picture') : ''}<span class="mls-week-summary-go">Scoreboard ${ARROW_ICON}</span>`;
    el.setAttribute('aria-label', `${titleText(m)}${summary || fwText ? `: ${summary}${fwText}` : ''}. ${picture ? 'Open your playoff picture on the Scoreboard' : 'Open the Scoreboard'}`);
}

// A league where your lineup doesn't count this week (S64 fix 1, owner's pick): the Lineup tab drops what asks you to
// work on it (Setup Progress's weekly step, Weekly Matchup Rankings, Next lock, This lineup needs you; CSS on
// #lineupTab.is-resting) and says why in one line. Optimize stays, gray, and a tap says why (F79, tapOptimize in
// render/lineup.js): without it the row looked broken. kind: 'bye' | 'out' | false.
let rest = { leagueId: null, kind: false };
// After a league switch the strip may not redraw at once (an empty roster, a load under way), so the tab and Optimize would
// still go by the league you left: worked out again from the bracket until it does.
export function lineupRestKind() {
    if (rest.leagueId !== State.activeLeagueId) {
        const l = (State.leagues || []).find(x => x.leagueId === State.activeLeagueId);
        restLineupTab(outOfSeason() ? false : liveRestKind(l));
    }
    return rest.kind;
}
function restLineupTab(kind) {
    const tab = document.getElementById('lineupTab');
    const note = document.getElementById('lineupRestNote');
    if (!tab || !note) return;
    rest = { leagueId: State.activeLeagueId, kind: kind || false };
    tab.classList.toggle('is-resting', !!kind);
    // Not `disabled`: a tap, or Enter, still has to say why.
    tab.querySelector('[data-action="optimizeLineup"]')?.setAttribute('aria-disabled', kind ? 'true' : 'false');
    note.hidden = !kind;
    note.textContent = kind ? `Your lineup doesn\u2019t count this week (${kind === 'bye' ? 'playoff bye' : 'season over'}).${kind === 'bye' ? ' Rankings and Optimize are back next week.' : ''}` : '';
}

// Through Tuesday the strip shows the recap week while the Lineup tab sets this week's lineup (Sleeper's week), so
// whether that lineup counts follows this week's bracket: a bye or out, unless Sleeper pairs you anyway (a consolation
// game, as withPlayoff counts it). This week's matchups may not be loaded yet; the bracket alone decides then.
function liveRestKind(l) {
    const week = State.currentNflWeek;
    const po = l && week != null ? playoffStatusFor(l, week) : null;
    if (!po || (po.kind !== 'bye' && po.kind !== 'out')) return false;
    const mine = cachedFor(l, week)?.matchups.find(e => e.roster_id === l.rosterId);
    return mine && mine.matchup_id != null ? false : po.kind;
}

// The Lineup tab's strip: this league's matchup.
function renderMatchupStrip(m) {
    const el = document.getElementById('lineupMatchupStrip');
    if (!el) return;
    syncLineupPrevWeek(); // the ‹ beside it (S41), which hides with it
    const r = (m.rows || []).find(x => x.league.leagueId === State.activeLeagueId);
    // A playoff bye or a season that's over (S64): the Scoreboard's chip and words, in place of no strip at all.
    const resting = r && r.res.kind === 'nomatch' && r.res.po && (r.res.po.kind === 'bye' || r.res.po.kind === 'out');
    restLineupTab(m.ctx.week === State.currentNflWeek ? resting && r.res.po.kind : liveRestKind(r && r.league));
    if (!r || (r.res.kind !== 'h2h' && r.res.kind !== 'guillotine' && !resting)) { el.hidden = true; el.innerHTML = ''; return; }
    const res = r.res;
    const week = `<span class="mls-strip-week">Week ${m.ctx.week}</span>`;
    // In a playoff week, the game's round, Consolation or a place, as its Scoreboard tile shows it (S62's chip).
    const opp = () => `<span class="mls-strip-opp">vs ${escapeHtml(res.oppName)}</span>${res.po ? playoffChipMarkup(res.po.kind, playoffLabel(res.po)) : ''}`;
    let main, meta = '', sub = '';
    if (resting) {
        main = `${week}${playoffChipMarkup(res.po.kind, playoffLabel(res.po))}<span class="mls-strip-opp">${res.po.kind === 'bye' ? 'Playoff bye this week' : 'No more games in this league'}</span>`;
    } else if (res.kind === 'guillotine') {
        const g = res.place;
        main = `${week}<span class="mls-strip-opp">Guillotine</span>${g && m.started ? `<span class="mls-strip-score"><strong>${fmt(res.me.points)}</strong> · ${ordinal(g.rank)} of ${g.of} alive</span><span class="mls-week-margin${g.cushion < 0 ? ' is-behind' : ''}">${signed(g.cushion)}</span>` : ''}`;
        if (!g) sub = 'Your team has been chopped.';
        else if (m.started && res.me.live.length) sub = `<span class="mls-week-side">Still to play:</span> ${liveText(res.me.live)}`;
    } else if (!m.started) {
        main = `${week}${opp()}<span class="mls-strip-score text-helper">starts ${firstKickoffLabel(m.ctx) || 'soon'}</span>`;
    } else if (res.early) {
        main = `${week}${opp()}`
            + `<span class="mls-strip-score"><strong>${fmt(res.me.points)}</strong>&ndash;${fmt(res.them.points)}</span>`;
        meta = `<span class="mls-strip-status">Too early to call</span>` + autoSubChip(res);
    } else {
        const chance = chanceOf(m.ctx, r.league.leagueId);
        // The status, win chance and median: beside the score on wider screens, a line of their own on phones (the
        // owner, round 10: inline, they wrapped unevenly). A swing's live players get the line after.
        const status = res.status === 'swing'
            ? (chance != null ? `<span class="mls-week-chance ${chanceTone(chance)}">${pctText(chance)} to win</span>` : '')
            : `<span class="mls-strip-status">${m.final ? 'Final' : 'Effectively decided'}</span>`;
        main = `${weekResultMarkup(res.result)}${week}${opp()}`
            + `<span class="mls-strip-score"><strong>${fmt(res.me.points)}</strong>&ndash;${fmt(res.them.points)}</span>`
            + `<span class="mls-week-margin${res.margin < 0 ? ' is-behind' : ''}">${signed(res.margin)}</span>`;
        meta = status + (res.median ? `<span class="mls-strip-status">${medianText(res.median, true)}</span>` : '') + autoSubChip(res);
        if (res.status === 'swing') sub = `<span class="mls-strip-side"><span class="mls-week-side">You:</span> ${liveText(liveOf(res.me))}</span> <span class="mls-strip-side"><span class="mls-week-side">Them:</span> ${liveText(liveOf(res.them))}</span>`;
    }
    el.hidden = false;
    el.innerHTML = `<span class="mls-strip-main">${main}</span>${meta ? ` <span class="mls-strip-meta">${meta}</span>` : ''}${ARROW_ICON}`
        + (sub ? `<span class="mls-strip-sub">${sub}</span>` : '')
        // Room at the end of its last line for "‹ Last week", drawn over it (week/pastLineup.js, S41 round 6).
        + '<span class="mls-strip-room" aria-hidden="true"></span>';
    el.setAttribute('aria-label', `${el.textContent.replace(/\s+/g, ' ').trim()}. Open the Scoreboard`);
}
