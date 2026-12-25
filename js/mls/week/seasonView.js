// --- THE SCOREBOARD'S SEASON AND PLAYOFFS VIEWS (improvements S47) ---
// "Season" and "Playoffs" beside the week in the Scoreboard's header: the MVPs and LVPs of week/seasonRecap.js across your
// Sleeper leagues, for the regular season (week 1 to the week before each league's playoff_week_start) and for the playoff
// weeks you were still alive in the winners' bracket. They show from week 15 (SEASON_FROM), or as soon as week 14 is Final
// (owner, 2026-12-14: Sleeper's recap week stays on 14 until Wednesday, so they waited two days); the Playoffs fill in week by week
// and read Provisional until your last bracket match is decided.
// This module fetches (each league's settings and bracket, each league's matchups for each week, each week's stats: a few at
// a time, kept in memory for the visit; finished weeks' stats and matchups also sit in IndexedDB) and draws; the
// week/thisWeek.js `host` gives it the app's state (leagues, player map, auto-subs, games), so nothing here reaches into it.
import { playerNameHTML } from '../../shared/ui/playerCard.js';
import { getSleeperDraft, getSleeperDraftPicks, getSleeperLeague, getSleeperLeagueRosters, getSleeperWinnersBracket } from '../../shared/api/sleeper.js';
import { getLiveWeekStats, getPastWeekStats } from '../../shared/api/sleeperStats.js';
import { escapeHtml } from '../../shared/html.js';
import { eachLimited } from '../../shared/eachLimited.js';
import { leagueMatchups } from '../leagues/finishedWeeks.js';
import { RECAP_SCALES } from './playerRecap.js';
import { buildDraftValue } from './draftValue.js';
import { buildSeasonRecap, playoffWeeks, regularWeeks } from './seasonRecap.js';
import { ordinal, pictureFor, pictureHeadline, regularSeasonOf, undecidedGame } from './playoffPicture.js';
import { paidBadgeMarkup, playoffChipMarkup } from '../badges.js';

export const SEASON_FROM = 15;
const PARALLEL = 5;
const FRESH_MS = 2 * 60 * 1000;
const ROWS = 5;
const PAGE = 10;
const NAMES = 3;
const EXTRA_START = { costly: NAMES, decisive: NAMES, missed: NAMES };   // the lists under the tables start at three
export const SOON_FROM = 12;   // the weeks before SEASON_FROM that say the recaps are coming
export const FULL_FROM = 18;   // Full season (regular season plus your playoff games) shows once the championship week is behind us
const TITLES = { season: 'Regular season', playoffs: 'Playoffs', full: 'Full season' };

const fmt = (n) => (Number(n) || 0).toFixed(1);
const pointsOf = (e) => (typeof e.custom_points === 'number' ? e.custom_points : (Number(e.points) || 0));
// "+384" and "−360": points added, whole points.
const signed = (n) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(Math.round(n))}`;
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

// host: { leagues() (Sleeper leagues with your rosterId), playerMap(), week() (the recap week), liveWeek(), season(),
//   weekFinal() (every game of the recap week is over), isBestBall(l), isGuillotine(settings), byeWeek(team), playerInfo(id) -> { name, pos, team } or null,
//   scoreOf(l, entry) -> a finished week's score, or null,
//   autoSubbed(l, entry, week, past, games) -> entry, namesAutoSubs(l, week) (you named an auto-sub there that week), openGames(week) ({ TEAM: { state } } for a week not over),
//   over (an earlier season, S63: nobody is alive in it), ensureOpenWeek(week), lines() (getRecapLines), redraw() }
export function createSeasonView(host) {
    const st = {
        mode: 'week', loading: null, progress: null,
        info: new Map(),     // leagueId -> { settings, bracket, bracketAt, failed }
        mine: new Map(),     // `${leagueId}|${week}` -> { entry, margin, opponent, fetchedAt, over (the week's games were all Final when it was read) }
        failed: new Set(),   // `${leagueId}|${week}`
        pts: new Map(),      // week -> { playerId: { pts_half_ppr, pts_ppr, pts_std } }, null when the week's stats didn't load
        ptsOver: new Set(),  // the weeks in pts read once their games were all Final
        drafts: new Map(),   // leagueId -> { rounds, picks } for a finished snake draft of this season, null when there's none to use
        shown: { mvp: ROWS, lvp: ROWS, bb: ROWS, rock: ROWS, steal: ROWS, short: ROWS, ...EXTRA_START },   // rows showing in each table: five, then ten more at a time
        total: {},
        open: new Set(),     // player ids whose league breakdown is open
        picture: new Map(),  // leagueId -> { rosters, finals: { week: matchups }, failed } for Your playoff picture (S47b)
    };
    const key = (l, week) => `${l.leagueId}|${week}`;
    // A week still being played (or not yet): the app's live week or later. Earlier ones are over, whatever the scores feed says.
    const isOpen = (week) => week >= host.liveWeek();

    // Four views don't fit on one line with the long name.
    const modes = () => (host.week() >= FULL_FROM
        ? [['week', 'Week'], ['season', 'Reg. season'], ['playoffs', 'Playoffs'], ['full', 'Full season']]
        : [['week', 'Week'], ['season', 'Regular season'], ['playoffs', 'Playoffs']]);
    // Weeks 12 to 14, until week 14 is Final: nothing to open yet, so say when it opens (a user out of the playoffs has no other reason to come back).
    const notice = () => (host.week() != null && host.week() >= SOON_FROM && !opened() && host.leagues().length
        ? `<p class="text-helper mls-season-soon">Regular season and Playoffs recaps (MVPs, LVPs, steals of your drafts) open here after week ${SEASON_FROM - 1}'s games.</p>` : '');
    // Open from week 15, or once week 14's games are all over: the regular season is played by then.
    const opened = () => host.week() != null && (host.week() >= SEASON_FROM || (host.week() === SEASON_FROM - 1 && !!host.weekFinal?.()));
    const available = () => opened() && host.leagues().length > 0;
    const active = () => st.mode !== 'week' && available();

    // The weeks of league l that count for `kind`: [{ week, round? }], and whether the league is done (Playoffs).
    function planFor(l, kind) {
        const info = st.info.get(l.leagueId);
        if (!info || !info.settings) return { weeks: [], done: true, unknown: true };
        const cur = host.week();
        const regular = regularWeeks(info.settings, cur).map(week => ({ week }));
        if (kind === 'season') return { weeks: regular, done: true };
        let playoffs;
        if (host.isGuillotine(info.settings)) playoffs = { weeks: [], done: true };
        else if (!info.bracket) playoffs = { weeks: [], done: true, unknown: info.failed };
        else { const p = playoffWeeks({ settings: info.settings, bracket: info.bracket, rosterId: l.rosterId, through: cur }); playoffs = { weeks: p.weeks, done: p.done }; }
        // Full season: the regular season and the winners' bracket games you played. A bracket that didn't load leaves the playoff part out and the view Provisional.
        if (kind === 'full') return { weeks: [...regular, ...playoffs.weeks], done: playoffs.unknown ? false : playoffs.done, playoffCount: playoffs.weeks.length };
        return playoffs;
    }

    async function loadInfo(kind, force) {
        await eachLimited(host.leagues(), PARALLEL, async (l) => {
            const i = st.info.get(l.leagueId) || { settings: null, bracket: null, bracketAt: 0, failed: false };
            st.info.set(l.leagueId, i);
            if (!i.settings) {
                try { const d = await getSleeperLeague(l.leagueId); i.settings = (d && d.settings) || {}; i.draftId = (d && d.draft_id) || null; } catch (e) { i.failed = true; return; }
            }
            if (kind !== 'season' && !host.isGuillotine(i.settings) && (force || !i.bracket || Date.now() - i.bracketAt > FRESH_MS)) {
                try { i.bracket = await getSleeperWinnersBracket(l.leagueId); i.bracketAt = Date.now(); i.failed = false; } catch (e) { i.failed = true; }
            }
        });
    }

    // Your playoff picture (S47b, week/playoffPicture.js): each league's rosters (its records: the seeding) and the final
    // scores of any regular-season week those records don't hold yet. Rosters once a visit (Refresh asks again).
    const weekOver = (w) => w < host.liveWeek() || (w === host.week() && !!host.weekFinal?.());
    // The weeks of your next undecided bracket game (place games too) that are over, for its result before Sleeper has it (F52).
    const settledWeeks = (l) => {
        const info = st.info.get(l.leagueId);
        const u = info && info.settings && info.bracket && !host.isGuillotine(info.settings) ? undecidedGame({ settings: info.settings, winners: info.bracket, rosterId: l.rosterId }) : null;
        return u ? u.weeks.filter(weekOver) : [];
    };
    async function loadPicture(force) {
        await eachLimited(host.leagues(), PARALLEL, async (l) => {
            const info = st.info.get(l.leagueId);
            if (!info || !info.settings || host.isGuillotine(info.settings)) return;
            const p = st.picture.get(l.leagueId) || { rosters: null, finals: {}, failed: false };
            st.picture.set(l.leagueId, p);
            try {
                if (!p.rosters || force) p.rosters = await getSleeperLeagueRosters(l.leagueId);
                const rs = regularSeasonOf(info.settings, p.rosters);
                for (const w of (rs ? rs.missing : [])) {
                    if (!weekOver(w)) break;
                    if (!p.finals[w] || force) p.finals[w] = await leagueMatchups(l, w, { fresh: force });
                }
                p.failed = false;
            } catch (e) { p.failed = true; }
        });
    }

    // Each league's finished snake draft of this season (not dynasty, not an auction: its pick number isn't a price). One look per league.
    async function loadDrafts(leagues, season) {
        await eachLimited(leagues.filter(l => !st.drafts.has(l.leagueId)), PARALLEL, async (l) => {
            const i = st.info.get(l.leagueId);
            if (!i || !i.settings) return;
            if (!i.draftId || i.settings.type === 2) { st.drafts.set(l.leagueId, null); return; }
            try {
                const d = await getSleeperDraft(i.draftId);
                if (!d || d.status !== 'complete' || d.type === 'auction' || String(d.season) !== String(season)) { st.drafts.set(l.leagueId, null); return; }
                const picks = await getSleeperDraftPicks(i.draftId);
                st.drafts.set(l.leagueId, Array.isArray(picks) && picks.length ? { rounds: Number(d.settings && d.settings.rounds) || 0, picks } : null);
            } catch (e) { /* not cached: the next Refresh asks again */ }
        });
    }

    async function load(kind, force) {
        const cur = host.week(), season = host.season();
        // Which games are Final decides whether a round's scores settle your picture (F52): read the scoreboard first.
        await Promise.all([loadInfo(kind, force), kind === 'playoffs' && isOpen(cur) ? host.ensureOpenWeek(cur) : null]);
        const picture = kind === 'playoffs' ? loadPicture(force).then(() => host.redraw()) : null;
        const leagues = host.leagues();
        const tasks = [];
        const weeksFor = new Map(leagues.map(l => [l, [...new Set([...planFor(l, kind).weeks.map(w => w.week), ...(kind === 'playoffs' ? settledWeeks(l) : [])])]]));
        leagues.forEach(l => weeksFor.get(l).forEach(week => {
            const c = st.mine.get(key(l, week));
            const open = isOpen(week);
            // Read while its games were on, and they're over now: read it again for the final scores.
            // Refresh also re-reads a round Sleeper hasn't settled: its scores decide your line, and can still be corrected.
            if (!c || (!c.over && weekOver(week)) || (force && kind === 'playoffs' && settledWeeks(l).includes(week)) || (open && (force || Date.now() - c.fetchedAt > FRESH_MS)) || (force && st.failed.has(key(l, week)))) tasks.push({ l, week });
        }));
        const weeks = [...new Set(leagues.flatMap(l => weeksFor.get(l)))].sort((a, b) => a - b);
        st.progress = { done: 0, total: tasks.length };
        let lastDraw = 0;
        await Promise.all([
            eachLimited(tasks, PARALLEL, async ({ l, week }) => {
                try {
                    const over = weekOver(week);
                    const got = await leagueMatchups(l, week, { fresh: force });
                    const list = Array.isArray(got) ? got : [];
                    const me = list.find(e => e.roster_id === l.rosterId);
                    const opp = me && me.matchup_id != null ? list.find(e => e.matchup_id === me.matchup_id && e.roster_id !== me.roster_id) : null;
                    if (me) st.mine.set(key(l, week), { entry: me, margin: opp ? pointsOf(me) - pointsOf(opp) : null, opponent: opp ? { rosterId: opp.roster_id, entry: opp } : null, fetchedAt: Date.now(), over });
                    st.failed.delete(key(l, week));
                } catch (e) { st.failed.add(key(l, week)); }
                st.progress.done++;
                if (Date.now() - lastDraw > 400) { lastDraw = Date.now(); host.redraw(); }
            }),
            eachLimited(weeks.filter(w => (force && (isOpen(w) || st.pts.get(w) === null)) || !st.pts.has(w) || (!st.ptsOver.has(w) && weekOver(w))), 3, async (week) => {
                const over = weekOver(week);
                const raw = isOpen(week) ? await getLiveWeekStats(season, week) : await getPastWeekStats(season, week);
                if (!raw) { if (!st.pts.get(week)) st.pts.set(week, null); return; }
                if (over) st.ptsOver.add(week);
                if (host.keepStats) host.keepStats(week, raw);
                const out = {};
                Object.keys(raw).forEach(id => {
                    const s = raw[id];
                    if (s && typeof s === 'object') out[id] = { pts_half_ppr: s.pts_half_ppr, pts_ppr: s.pts_ppr, pts_std: s.pts_std, gp: s.gp };
                });
                st.pts.set(week, out);
            }),
            ...weeks.filter(isOpen).map(w => host.ensureOpenWeek(w)),
            kind !== 'playoffs' ? loadDrafts(leagues, season) : null,
            picture,
        ]);
    }

    function run(kind, force) {
        if (st.loading) return st.loading;
        st.loading = load(kind, force).catch(e => console.warn('Season view: did not load.', e)).finally(() => { st.loading = null; st.progress = null; host.redraw(); });
        host.redraw();
        return st.loading;
    }

    // Steals of your drafts (week/draftValue.js) from the drafts and every loaded week's stats; null with nothing to judge.
    const posCache = new Map();
    function draftModel(key2, weekSet) {
        const drafts = host.leagues().filter(l => st.drafts.get(l.leagueId)).map(l => ({ id: l.leagueId, name: l.name || 'Unnamed league', rosterId: l.rosterId, ...st.drafts.get(l.leagueId) }));
        const stats = [...st.pts].filter(([w, v]) => v && weekSet.has(w)).map(([, v]) => v);
        if (!drafts.length || !stats.length) return null;
        const info = (id) => { if (!posCache.has(id)) posCache.set(id, host.playerInfo(id)); return posCache.get(id); };
        const weeks = stats.map(w => { const o = {}; Object.keys(w).forEach(id => { if (typeof w[id][key2] === 'number') o[id] = { pts: w[id][key2], gp: w[id].gp }; }); return o; });
        return buildDraftValue({ weeks, drafts, posOf: (id) => (info(id) || {}).pos, nameOf: (id) => (info(id) || {}).name || id });
    }

    // What the view shows, from what's loaded: { recap, weeks, leagues, failed, unknown, provisional, empty }.
    function model(kind) {
        const lines = host.lines();
        const players = {};
        const leagues = [];
        const failed = [], unknown = [];
        let provisional = false, playoffGames = 0;
        host.leagues().forEach(l => {
            const plan = planFor(l, kind);
            playoffGames += plan.playoffCount || 0;
            if (plan.unknown) { unknown.push(l.name || 'Unnamed league'); return; }
            if (!plan.done) provisional = true;
            const weeks = [];
            plan.weeks.forEach(({ week }) => {
                const c = st.mine.get(key(l, week));
                if (!c) { if (st.failed.has(key(l, week))) failed.push(l.name || 'Unnamed league'); return; }
                const games = isOpen(week) ? host.openGames(week) : null;
                const entry = host.autoSubbed(l, c.entry, week, !isOpen(week), games || {});
                if (!entry) return;
                (entry.players || []).forEach(id => {
                    const p = !players[id] && host.playerInfo(id);
                    if (p) players[id] = { name: p.name, pos: p.pos, team: p.team || null, injured: false };
                });
                weeks.push({ week, entry, margin: c.margin });
            });
            if (weeks.length) leagues.push({ id: l.leagueId, name: l.name || 'Unnamed league', bestBall: host.isBestBall(l), slots: l.starterSlots || null, weeks });
        });
        const key2 = RECAP_SCALES[lines.scale].key;
        const weekInput = (week) => {
            const open = isOpen(week);
            const teams = [...new Set(Object.values(players).map(p => p.team).filter(Boolean))];
            const games = open ? host.openGames(week) : Object.fromEntries(teams.map(t => [t, { state: 'post' }]));
            const stats = st.pts.get(week);
            let verdict = null;
            if (stats) {
                const points = {};
                Object.keys(stats).forEach(id => { if (typeof stats[id][key2] === 'number') points[id] = stats[id][key2]; });
                verdict = { points };
            }
            if (open && !teams.every(t => games[t] && games[t].state === 'post')) provisional = true;
            return { games, byeTeams: teams.filter(t => host.byeWeek(t) === week), verdict };
        };
        const recap = buildSeasonRecap({ leagues, players, lines, weekInput });
        return { recap, leagues, failed: [...new Set(failed)], unknown, provisional, draft: kind !== 'playoffs' ? draftModel(key2, new Set(leagues.flatMap(l => l.weeks.map(w => w.week)))) : null, playoffGames };
    }

    // --- Drawing ---
    const modeButtons = () => `<div class="mls-week-modes"><div class="mls-segmented" role="group" aria-label="Scoreboard view">${modes().map(([m, label]) =>
        `<button type="button" class="mls-segmented-btn${st.mode === m ? ' active' : ''}" data-action="setScoreboardMode" data-mode="${m}" aria-pressed="${st.mode === m}">${m === 'week' ? `${label}${host.shownWeek() != null ? ` ${host.shownWeek()}` : ''}` : label}</button>`).join('')}</div></div>`;

    const CHEVRON = '<svg class="mls-season-chev" aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 6 15 12 9 18"/></svg>';
    const cell = (cls, html) => `<span class="mls-recap-cell mls-recap-${cls}" role="cell">${html}</span>`;
    // "3–6, 9, 12": runs of weeks folded.
    const weekText = (weeks) => {
        const out = [];
        weeks.slice().sort((a, b) => a - b).forEach(w => {
            const last = out[out.length - 1];
            if (last && w === last[1] + 1) last[1] = w; else out.push([w, w]);
        });
        return out.map(([a, b]) => (a === b ? `${a}` : b === a + 1 ? `${a}, ${b}` : `${a}–${b}`)).join(', ');
    };
    // "Boomed in 12 weeks, across 2 leagues".
    // Against the weeks you started him ("5 of 12"), so a player in many leagues isn't a bigger number for being in more.
    const saying = (r, which) => which === 'mvp'
        ? `Boomed in ${r.boomWeeks} of ${plural(r.startedWeekCount, 'started week')}, across ${plural(r.boomLeagues, 'league')}`
        : which === 'lvp' ? `Busted in ${r.bustWeeks} of ${plural(r.startedWeekCount, 'started week')}, across ${plural(r.bustLeagues, 'league')}`
            : which === 'rock' ? `${r.bustWeeks ? `Busted in ${r.bustWeeks} of` : 'Never busted in'} ${plural(r.startedWeekCount, 'started week')}, across ${plural(r.startedLeagues, 'league')}`
            : which === 'steal' || which === 'short' ? `Drafted ${r.picks.length > 1 ? `around ${r.pos}${Math.round(r.drafted)}` : `as ${r.pos}${r.drafted}`}, finished ${r.pos}${r.finish}${r.picks.length > 1 ? ` (${plural(r.picks.length, 'league')})` : ''}`
            : `Boomed in ${plural(r.boomWeeks, 'week')}, busted in ${r.bustWeeks}, across ${plural(r.leagues.filter(d => d.boomWeeks.length || d.bustWeeks.length).length, 'league')}`;
    // Where he did it: each league with the weeks, then what the rest was.
    function detail(r, which) {
        if (which === 'steal' || which === 'short') {
            const rows = r.picks.map(p => `<li><span class="mls-season-lg">${escapeHtml(p.league.name)}</span> <span class="mls-season-wks">round ${p.round}, pick ${p.pickNo} (${r.pos}${p.posRank})</span></li>`).join('');
            return `<li class="mls-recap-row mls-season-detail" role="row"><ul class="mls-season-leagues">${rows}</ul><p class="mls-season-rest">${fmt(r.ppg)} points a game over ${plural(r.games, 'game')}.</p></li>`;
        }
        const wk = (a) => `week${a.length === 1 ? '' : 's'} ${weekText(a)}`;
        const list = which === 'rock' ? r.leagues.filter(d => d.started) : r.leagues.filter(d => (which === 'lvp' ? d.bustWeeks : which === 'mvp' ? d.boomWeeks : [...d.boomWeeks, ...d.bustWeeks]).length);
        const said = (d) => (which === 'rock' ? `${fmt(d.pts / d.started)} a start, ${plural(d.started, 'week')}` : which === 'mvp' ? wk(d.boomWeeks) : which === 'lvp' ? wk(d.bustWeeks) : [d.boomWeeks.length ? `boomed ${wk(d.boomWeeks)}` : '', d.bustWeeks.length ? `busted ${wk(d.bustWeeks)}` : ''].filter(Boolean).join('; '));
        const rows = list.map(d => `<li><span class="mls-season-lg">${escapeHtml(d.name)}</span> <span class="mls-season-wks">${said(d)}</span></li>`).join('');
        const best = r.best && which !== 'lvp' ? ` Best game ${fmt(r.best.points)} in week ${r.best.week}.` : '';
        const rest = `On your roster ${plural(r.weeksRostered, 'week')} in ${plural(r.leagues.length, 'league')}; started ${plural(r.startedWeekCount, 'week')} in ${plural(r.startedLeagues, 'league')}.${best}`;
        return `<li class="mls-recap-row mls-season-detail" role="row"><ul class="mls-season-leagues">${rows}</ul><p class="mls-season-rest">${rest}</p></li>`;
    }
    function table(list, which) {
        const both = which === 'bb';
        const dv = which === 'steal' || which === 'short';
        st.total[which] = list.length;
        const shown = list.slice(0, st.shown[which]);
        const row = (r) => {
            const open = st.open.has(`${which}|${r.id}`);
            const player = `<span class="mls-season-name"><button type="button" class="btn-bare mls-season-open" data-action="toggleSeasonPlayer" data-key="${which}|${escapeHtml(r.id)}" data-focus-key="season|${which}|${escapeHtml(r.id)}" aria-expanded="${open}" aria-label="${escapeHtml(r.name)}: which leagues and weeks">${CHEVRON}</button><span class="mls-recap-name">${playerNameHTML(r)} <span class="mls-week-pos">${escapeHtml(r.pos)}</span></span></span><span class="mls-season-sub">${saying(r, which)}</span>`;
            return `<li class="mls-recap-row${open ? ' is-open' : ''}" role="row">${cell('player', player)}${both ? cell('verdict', String(r.booms)) + cell('pts', String(r.busts)) : dv ? cell('verdict', signed(r.gap)) + cell('pts', fmt(r.ppg)) : cell('verdict', signed(r.added)) + cell('pts', r.avgPts != null ? fmt(r.avgPts) : '–')}</li>${open ? detail(r, which) : ''}`;
        };
        const head = `<li class="mls-recap-row mls-recap-headrow" role="row"><span class="mls-recap-cell mls-recap-player" role="columnheader">Player</span><span class="mls-recap-cell mls-recap-verdict" role="columnheader">${both ? 'Booms' : dv ? 'Spots' : 'Pts added'}</span><span class="mls-recap-cell mls-recap-pts" role="columnheader">${both ? 'Busts' : dv ? 'Pts/g' : 'Avg pts'}</span></li>`;
        const left = list.length - st.shown[which];
        const more = list.length <= ROWS ? '' : `<button type="button" class="btn-bare mls-week-show-all" data-action="showAllSeason" data-list="${which}" data-focus-key="more|season-${which}" aria-expanded="${left <= 0}">${left > 0 ? `Show ${Math.min(PAGE, left)} more (${left} left)` : 'Show less'}</button>`;
        return `<ol class="mls-recap-table is-single is-season is-${which}" role="table" aria-label="${which === 'mvp' ? 'MVPs' : which === 'lvp' ? 'LVPs' : which === 'steal' ? 'Steals' : which === 'short' ? 'Fell short' : which === 'rock' ? 'Rock Steady' : 'Boom or bust'}">${head}${shown.map(row).join('')}</ol>${more}`;
    }
    // The top of the view: the MVP, the LVP and the most started, one line each.
    function strip(r, kind) {
        const pick = (cls, label, p, line) => `<div class="mls-season-pick ${cls}"><span class="mls-season-pick-label">${label}</span><span class="mls-season-pick-name">${playerNameHTML(p)} <span class="mls-week-pos">${escapeHtml(p.pos)}</span></span><span class="mls-season-pick-line">${line}</span></div>`;
        const picks = [];
        if (r.mvps[0]) picks.push(pick('is-mvp', `${TITLES[kind]} MVP`, r.mvps[0], `${signed(r.mvps[0].added)} points added. ${saying(r.mvps[0], 'mvp')}`));
        if (r.lvps[0]) picks.push(pick('is-lvp', `${TITLES[kind]} LVP`, r.lvps[0], `${signed(r.lvps[0].added)} points added. ${saying(r.lvps[0], 'lvp')}`));
        if (r.rocks[0]) picks.push(pick('is-rock', 'Rock Steady', r.rocks[0], saying(r.rocks[0], 'rock')));
        if (r.boomOrBust[0]) picks.push(pick('is-bb', 'Boom or bust', r.boomOrBust[0], saying(r.boomOrBust[0], 'bb')));
        if (r.biggestBoom) picks.push(pick('is-boom', 'Biggest boom', r.biggestBoom, `${fmt(r.biggestBoom.points)} points in week ${r.biggestBoom.week}`));
        return picks.length ? `<div class="mls-season-strip">${picks.join('')}</div>` : '';
    }
    function extra(title, note, items, list) {
        st.total[list] = items.length;
        const n = st.shown[list];
        const shown = items.slice(0, n).map(i => `<li>${i}</li>`).join('');
        const left = items.length - n;
        const more = items.length > NAMES ? `<li class="mls-recap-more"><button type="button" class="btn-bare mls-week-show-all" data-action="showAllSeason" data-list="${list}" data-focus-key="more|season-${list}" aria-expanded="${left <= 0}">${left > 0 ? `Show ${Math.min(PAGE, left)} more (${left} left)` : 'Show less'}</button></li>` : '';
        return `<li><strong>${title}</strong>${note ? ` <span class="mls-recap-extra-note">${note}</span>` : ''}<ul class="mls-recap-sublist">${shown}${more}</ul></li>`;
    }

    // Your final scores in the weeks settledWeeks names, your named auto-subs counted as on the Scoreboard's tiles.
    function resultsFor(l) {
        const out = {};
        settledWeeks(l).forEach(week => {
            const c = st.mine.get(key(l, week));
            if (!c || !c.over || !c.opponent) return;
            // Your named auto-subs count once the week's final stats say whether their starters played: no result until then.
            if (host.namesAutoSubs(l, week) && !st.ptsOver.has(week)) return;
            const open = isOpen(week);
            const entry = host.autoSubbed(l, c.entry, week, !open, open ? host.openGames(week) : {}) || c.entry;
            const mine = host.scoreOf(l, entry), theirs = host.scoreOf(l, c.opponent.entry);
            if (mine != null && theirs != null) out[week] = { mine, theirs, opponent: c.opponent.rosterId };
        });
        return out;
    }
    // Your playoff picture: a line a league, in order: champion, still playing, place games, out, missed; paid first in each.
    const ORDER = { champion: 0, bye: 1, title: 1, place: 2, out: 3, missed: 4 };
    function pictureModel() {
        const rows = [], waiting = [], failed = [];
        const overThrough = weekOver(host.week()) ? Math.max(host.week(), host.liveWeek() - 1) : host.liveWeek() - 1;
        host.leagues().forEach(l => {
            const info = st.info.get(l.leagueId), p = st.picture.get(l.leagueId);
            if (!info || !info.settings || !p) return;
            if (p.failed) { failed.push(l.name || 'Unnamed league'); return; }
            const rs = regularSeasonOf(info.settings, p.rosters);
            if (!rs) return;
            if (rs.missing.some(w => !weekOver(w))) { waiting.push(l); return; }
            const r = pictureFor({ settings: info.settings, rosters: p.rosters, finals: p.finals, winners: info.bracket, rosterId: l.rosterId, results: resultsFor(l), overThrough });
            if (r) rows.push({ l, r });
        });
        rows.sort((a, b) => (ORDER[a.r.kind] - ORDER[b.r.kind]) || ((b.l.paid ? 1 : 0) - (a.l.paid ? 1 : 0)) || (a.r.seed - b.r.seed));
        return { rows, waiting, failed };
    }
    // A bye is good news: green, like a title game (owner, round 2), not the Dashboard's grey Bye of a week off.
    const CHIP_KIND = { champion: 'title', bye: 'title', title: 'title', place: 'place', out: 'out', missed: 'out' };
    function pictureLine(l, r) {
        const name = (rid) => escapeHtml((l.teamNames && l.teamNames[rid]) || `Team ${rid}`);
        const wk = (ws) => (ws && ws.length ? `week${ws.length > 1 ? 's' : ''} ${ws.join(' and ')}` : '');
        const vs = (rid, seed, ws) => (rid != null ? `vs ${seed ? `#${seed} ` : ''}${name(rid)}${ws && ws.length ? `, ${wk(ws)}` : ''}` : `${ws && ws.length ? `${wk(ws)} ` : ''}opponent TBD`);
        const seed = `#${r.seed} seed`;
        // Short, so a 375px phone shows it on one line (the chip names the next round or place).
        const next = (ws) => `${wk(ws).replace(' and ', '-')} opponent TBD`;
        if (r.kind === 'missed') return `${ordinal(r.seed)} of ${r.of} · the top ${r.teams} made it`;
        if (r.kind === 'bye') return `${seed} · bye in ${wk(r.weeks)}, then the ${r.roundName}${r.nextWeeks && r.nextWeeks.length ? ` in ${wk(r.nextWeeks)}` : ''}`;
        if (r.tied) return `${seed} · tied ${vs(r.opponent, r.opponentSeed).slice(3)} in ${wk(r.weeks)}, result to be decided`;
        if (r.won) return `${seed} · won the ${r.won}; ${next(r.weeks)}`;
        if (r.kind === 'title') return `${seed} · ${vs(r.opponent, r.opponentSeed, r.weeks)}`;
        if (r.kind === 'champion') return `${seed} · won the title`;
        if (r.kind === 'out') return `${seed} · out in the ${r.roundName}`;
        if (r.weeks && r.opponent == null) return `${seed} · lost the ${r.roundName}; ${next(r.weeks)}`;
        if (r.weeks) return `${seed} · out in the ${r.roundName}; ${r.forPlace ? `for ${ordinal(r.forPlace)} ` : ''}${vs(r.opponent, r.opponentSeed, r.weeks)}`;
        return `${seed} · finished ${ordinal(r.place)}`;
    }
    function pictureHTML() {
        const { rows, waiting, failed } = pictureModel();
        if (!rows.length && !waiting.length && !failed.length) return '';
        // Missed leagues fold into one line under the cards (owner, round 2): nothing ahead in them.
        const missed = rows.filter(x => x.r.kind === 'missed');
        const items = rows.filter(x => x.r.kind !== 'missed').map(({ l, r }) => `<li class="mls-ppx-row is-${r.kind}"><span class="mls-ppx-name"><span class="mls-ppx-league">${escapeHtml(l.name || 'Unnamed league')}</span>${l.paid ? paidBadgeMarkup() : ''}</span>${playoffChipMarkup(CHIP_KIND[r.kind], r.kind === 'missed' ? 'Missed' : r.label)}<span class="mls-ppx-line">${pictureLine(l, r)}</span></li>`).join('');
        const notes = [];
        if (waiting.length) notes.push(`<li>${plural(waiting.length, 'league')} still in the regular season: ${waiting.map(l => escapeHtml(l.name || 'Unnamed league')).join(', ')}</li>`);
        if (failed.length) notes.push(`<li class="mls-week-failed">Couldn't read the standings of ${failed.map(escapeHtml).join(', ')}. Tap Refresh to try again.</li>`);
        const tip = `<span class="tooltip-container mls-week-info mls-recap-info"><span class="tooltip-icon">i</span><span class="tooltip-text">Seeded as Sleeper seeds: record, then points for (division leaders first where a league has divisions). Until Sleeper takes in the last regular-season week, that week's final scores are added here. From round 1 on, the rounds come from Sleeper's bracket, which can take a day to update: until then your result comes from the round's final scores, and your next opponent is TBD (to be decided).</span></span>`;
        return `<section class="mls-ppx" aria-label="Your playoff picture"><div class="mls-recap-subhead"><h4 class="mls-week-sub mls-recap-sub">Your playoff picture</h4>${tip}</div>${rows.length ? `<p class="mls-ppx-head">${pictureHeadline(rows.map(x => x.r), { over: !!host.over })}</p>` : ''}<ul class="mls-ppx-list">${items}</ul>${missed.length ? `<p class="mls-ppx-missed"><strong>Missed in ${missed.length}:</strong> ${missed.map(({ l, r }) => `${escapeHtml(l.name || 'Unnamed league')} (${ordinal(r.seed)} of ${r.of})`).join(', ')}</p>` : ''}${notes.length ? `<ul class="mls-week-notes">${notes.join('')}</ul>` : ''}</section>`;
    }

    function summaryOf(m) {
        const r = m.recap;
        if (!r.leagueCount) return '';
        return `${plural(r.leagueCount, 'league')} · ${plural(r.weekCount, 'week')}`;
    }

    // The body: the loading line, the empty states, or the tables.
    function bodyHTML(kind) {
        const m = model(kind);
        const r = m.recap;
        const out = [];
        const label = TITLES[kind];
        const pic = kind === 'playoffs' ? pictureHTML() : '';
        out.push(pic);
        if (st.loading && !r.leagueCount) {
            const p = st.progress;
            out.push(`<p class="text-helper mls-week-empty" role="status">Loading your ${label.toLowerCase()}${p && p.total ? `: ${p.done} of ${p.total} league-weeks` : '…'}</p>`);
            return { html: out.join(''), m };
        }
        if (!r.leagueCount) {
            out.push(`<p class="text-helper mls-week-empty">${kind === 'playoffs'
                ? (pic ? 'MVPs and LVPs from your playoff games show here once the first round is played.' : 'None of your Sleeper leagues has you in a winners\' bracket game yet. This fills in as the playoffs go.')
                : 'No regular-season matchups loaded from your Sleeper leagues. Tap Refresh to try again.'}</p>`);
        } else {
            const scopeLine = kind === 'season' ? `Regular season: week 1 to the end of each league's regular season.` : kind === 'full' ? `Full season: the regular season plus every winners' bracket game you played (out in round 1 is one week, a first-round bye isn't a game).` : `Playoffs: only the weeks you were in a winners' bracket game; out in round 1 is one week, a first-round bye isn't a game.`;
            const tip = `<span class="tt-lead"><strong>Pts added:</strong> his points above a typical start at his position (halfway between its Bust and Boom lines), added up over every league and week you started him: how much he moved your results.</span><ul>
                <li><strong>Avg pts:</strong> his points per start. Tap a player for the leagues and weeks.</li>
                <li><strong>MVPs</strong> added points and boomed in a quarter of the weeks; <strong>LVPs</strong> lost points and busted in a quarter (games final).</li>
                <li><strong>Rock Steady</strong> and <strong>Boom or bust</strong> have their own (i) when they show.</li>
                <li>A player counts in the weeks he was on your roster. Lines and scale: Advanced Settings (Best Ball: the lineup it picks).</li></ul>${scopeLine}`;
            out.push(strip(r, kind));
            out.push('<div class="mls-season-cols"><section class="mls-season-col" aria-label="MVPs">');
            out.push(`<div class="mls-recap-subhead"><h4 class="mls-week-sub mls-recap-sub">MVPs</h4><span class="tooltip-container mls-week-info mls-recap-info"><span class="tooltip-icon">i</span><span class="tooltip-text">${tip}</span></span></div>`);
            out.push(r.mvps.length ? table(r.mvps, 'mvp') : `<p class="text-helper">No MVPs${m.provisional ? ' yet' : ''}: nobody you started added points and boomed.</p>`);
            out.push('</section><section class="mls-season-col" aria-label="LVPs">');
            out.push(`<h4 class="mls-week-sub mls-recap-sub">LVPs</h4>`);
            out.push(r.lvps.length ? table(r.lvps, 'lvp') : `<p class="text-helper">No LVPs${m.provisional ? ' yet' : ''}: nobody you started lost points and busted.</p>`);
            out.push('</section></div>');
            if (r.rocks.length || r.boomOrBust.length) {
                const tipOf = (t) => `<span class="tooltip-container mls-week-info mls-recap-info"><span class="tooltip-icon">i</span><span class="tooltip-text">${t}</span></span>`;
                out.push('<div class="mls-season-cols">');
                out.push(`<section class="mls-season-col" aria-label="Rock Steady">${r.rocks.length ? `<div class="mls-recap-subhead"><h4 class="mls-week-sub mls-recap-sub">Rock Steady</h4>${tipOf(`Players who added points to your teams without enough boom weeks to be an MVP, and who busted in almost none of the weeks you started them (at most one in seven).`)}</div>${table(r.rocks, 'rock')}` : ''}</section>`);
                out.push(`<section class="mls-season-col" aria-label="Boom or bust">${r.boomOrBust.length ? `<div class="mls-recap-subhead"><h4 class="mls-week-sub mls-recap-sub">Boom or bust</h4>${tipOf(`Players who both boomed and busted in at least ${r.boomBustMin ?? 'a few'} weeks, neither more than twice the other. They're in neither list above.`)}</div>${table(r.boomOrBust, 'bb')}` : ''}</section>`);
                out.push('</div>');
            }
            const dv = m.draft;
            if (dv && (dv.steals.length || dv.fellShort.length)) {
                const tipOf = (t) => `<span class="tooltip-container mls-week-info mls-recap-info"><span class="tooltip-icon">i</span><span class="tooltip-text">${t}</span></span>`;
                out.push(`<div class="mls-season-cols"><section class="mls-season-col" aria-label="Steals of your drafts"><div class="mls-recap-subhead"><h4 class="mls-week-sub mls-recap-sub">Steals of your drafts</h4>${tipOf(`<span class="tt-lead">What a pick cost against how he finished, in his own position.</span><ul><li><strong>Cost:</strong> where he went at his position (the 3rd RB taken is RB3), averaged over your leagues.</li><li><strong>Finish:</strong> points per game among players with at least ${dv.minGames} games.</li><li><strong>Spots:</strong> cost minus finish. A steal also has to finish as a starter (top 12 QB or TE, top 24 RB, top 30 WR).</li><li>Keeper picks and auction drafts are left out.</li></ul>`)}</div>${dv.steals.length ? table(dv.steals, 'steal') : '<p class="text-helper">No steals of three spots or more.</p>'}</section>`);
                out.push(`<section class="mls-season-col" aria-label="Fell short"><div class="mls-recap-subhead"><h4 class="mls-week-sub mls-recap-sub">Fell short</h4>${tipOf(`Picks from the first half of a draft that finished three or more spots below their cost and out of the tier they were taken in (RB1 to RB12, RB13 to RB24, and so on). A later pick costs little, so it isn't listed.`)}</div>${dv.fellShort.length ? table(dv.fellShort, 'short') : '<p class="text-helper">Nobody you picked early fell short.</p>'}</section></div>`);
            }
            const ex = [];
            if (r.costly.length) ex.push(extra(kind === 'playoffs' ? 'Benchings that cost you a playoff game' : 'Benchings that cost you a game', 'a loss by less than the benching gave up',
                r.costly.map(c => `${playerNameHTML({ ...c.bench, leagueId: c.league.id })} <span class="mls-week-pos">${escapeHtml(c.bench.pos)}</span> ${fmt(c.bench.points)} over ${playerNameHTML({ ...c.starter, leagueId: c.league.id })} ${fmt(c.starter.points)}, lost by ${fmt(-c.margin)} <span class="mls-recap-league">· week ${c.week}, ${escapeHtml(c.league.name)}</span>`), 'costly'));
            if (r.decisive.length) {
                // One line per player: his biggest win, and how many he decided.
                const by = new Map();
                r.decisive.forEach(d => { const g = by.get(d.player.id) || { best: d, n: 0 }; g.n++; by.set(d.player.id, g); });
                ex.push(extra(kind === 'playoffs' ? 'Decisive starts in your playoff wins' : 'Decisive starts in your wins', 'the starter whose points above a typical start beat the winning margin',
                    [...by.values()].map(({ best: d, n }) => `${playerNameHTML({ ...d.player, leagueId: d.league.id })} <span class="mls-week-pos">${escapeHtml(d.player.pos)}</span> ${n > 1 ? `${n} wins, best ` : ''}${fmt(d.points)}, won by ${fmt(d.margin)} <span class="mls-recap-league">· week ${d.week}, ${escapeHtml(d.league.name)}</span>`), 'decisive'));
            }
            if (dv && dv.missed.length) ex.push(extra('Early picks who missed time', `under ${dv.minGames} games, so not ranked`,
                dv.missed.map(x => `${playerNameHTML(x)} <span class="mls-week-pos">${escapeHtml(x.pos)}</span> ${plural(x.games, 'game')} <span class="mls-recap-league">· ${plural(x.picks.length, 'league')}</span>`), 'missed'));
            if (!r.scale) ex.push(`<li><strong>Week stats didn't load</strong> <span class="mls-recap-extra-note">so Boom and Bust use each league's own points until the next Refresh.</span></li>`);
            if (ex.length) out.push(`<ul class="mls-recap-extra">${ex.join('')}</ul>`);
        }
        const notes = [];
        if (m.unknown.length) notes.push(`<li class="mls-week-failed">Couldn't read from Sleeper: ${m.unknown.map(escapeHtml).join(', ')}. Tap Refresh to try again.</li>`);
        if (m.failed.length) notes.push(`<li class="mls-week-failed">Some weeks didn't load in: ${m.failed.map(escapeHtml).join(', ')}. Tap Refresh to try again.</li>`);
        if (kind === 'full' && r.leagueCount && !m.provisional && !m.playoffGames) notes.push(`<li>You had no winners' bracket games, so this matches the Regular season.</li>`);
        if (kind === 'playoffs' && r.leagueCount) {
            const skipped = host.leagues().length - r.leagueCount - m.unknown.length;
            if (skipped > 0) notes.push(`<li>${plural(skipped, 'league')} with no winners' bracket game for you (out of the playoffs, or no bracket)</li>`);
        }
        if (notes.length) out.push(`<ul class="mls-week-notes">${notes.join('')}</ul>`);
        if (m.provisional && r.leagueCount) out.push(`<p class="text-helper mls-recap-foot">Provisional until your last bracket game is final.</p>`);
        return { html: out.join(''), m };
    }

    // The whole card for the Season / Playoffs view. refreshBtn and info are the Scoreboard's own markup.
    function cardHTML({ refreshBtn, info, statusMarkup, exportHTML = '', yearHTML = '' }) {
        const kind = st.mode;
        const { html, m } = bodyHTML(kind);
        const summary = summaryOf(m);
        // Still loading: the numbers so far aren't a season yet, so no Final / Provisional pill, and a line that says so.
        const loading = st.loading && m.recap.leagueCount;
        const status = m.recap.leagueCount && !loading ? statusMarkup(!m.provisional) : '';
        const p = st.progress;
        const wait = loading ? `<p class="text-helper mls-season-loading" role="status">Still loading${p && p.total ? ` (${Math.round(p.done / p.total * 100)}%)` : ''}: the numbers below are partial.</p>` : '';
        return `<header class="mls-week-head">
            <div class="mls-week-heading"><h3 class="mls-week-title">${kind === 'playoffs' ? TITLES[kind] : `${TITLES[kind]} MVPs &amp; LVPs`}</h3>${yearHTML}<span class="mls-week-summary">${summary}</span></div>
            ${info}
            <span class="mls-week-actions">${status}${refreshBtn}</span>
            ${modeButtons()}
        </header><div class="mls-week-body">${wait}${html}${m.recap.leagueCount ? exportHTML : ''}</div>`;
    }

    // The share image's data (week/shareImage.js), or null while there's nothing to share.
    function summary() {
        if (!active()) return null;
        const m = model(st.mode);
        const r = m.recap;
        if (!r.leagueCount) return null;
        const scaleLabel = r.scale ? RECAP_SCALES[r.scale].label : null;
        const one = (p) => ({ name: p.name, pos: p.pos, detail: `started in ${plural(p.startedWeekCount, 'week')}`, value: `${signed(p.added)} pts` });
        return {
            title: `${TITLES[st.mode]} Recap`, kind: st.mode, final: !m.provisional, leagueCount: r.leagueCount, weekCount: r.weekCount, scaleLabel,
            mvps: r.mvps.map(one), lvps: r.lvps.map(one),
        };
    }

    function setMode(mode) {
        if (!modes().some(([m]) => m === mode) || (mode !== 'week' && !available())) return Promise.resolve();
        st.mode = mode;
        st.shown = { mvp: ROWS, lvp: ROWS, bb: ROWS, rock: ROWS, steal: ROWS, short: ROWS, ...EXTRA_START };
        st.open.clear();
        host.redraw();
        return mode === 'week' ? Promise.resolve() : run(mode, false);
    }

    return {
        available, active, modeButtons, notice, cardHTML, summary, setMode,
        get mode() { return st.mode; },
        get title() { return TITLES[st.mode] || ''; },
        refresh: (force) => run(st.mode, !!force),
        leave() { if (st.mode !== 'week') { st.mode = 'week'; } },
        toggleOpen(key) { if (st.open.has(key)) st.open.delete(key); else st.open.add(key); host.redraw(); },
        toggleAll(list) {
            if (!(list in st.shown)) return;
            st.shown[list] = st.shown[list] >= (st.total[list] || 0) ? (EXTRA_START[list] || ROWS) : st.shown[list] + PAGE;
            host.redraw();
        },
        loading: () => !!st.loading,
    };
}
