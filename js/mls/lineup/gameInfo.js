// Moved from js/mls/legacy.js (lineup/mls.js before 3A) in refactor chunk 3B: the rest of the
// EARLY GAMES LOGIC section (unmarked): bye/kickoff/opponent badges, projected and final points,
// the lineup stats refresh, the next-lock countdown, the starter injury warning, and Sleeper's
// own starter list. Refactor 3D added toggleLockCountdown (the countdown card's expand toggle, which
// sat among the ranking-set code) at the end.
import { linkPlayerNames, playerNameHTML } from '../../shared/ui/playerCard.js';
import { getSleeperMatchups } from '../../shared/api/sleeper.js';
import { allowsAutoSubs, autoSubsFor } from '../week/autoSubs.js';
import { PROJECTION_TTL_MS, getLiveWeekStats, getWeeklyProjections, hasProjections, projectionsFetchedAt } from '../../shared/api/sleeperStats.js';
import { escapeHtml } from '../../shared/html.js';
import { showToast } from '../../shared/ui/toast.js';
import { turnChevronAcrossRedraw } from '../../shared/ui/chevron.js';
import { LINEUP_STATS_TTL_MS } from '../constants.js';
import { shareLeftOf } from '../sim/stats.js';
import { leaguePoints } from '../scoring.js';
import { sleeperIdOf } from '../leagues/manualMatch.js';
import { isManualLeague } from '../leagues/manualRecord.js';
import { getByeWeek } from '../../shared/data/byes.js';
import { KEYS } from '../../shared/storage/keys.js';
import { saveSetting } from '../save.js';
import { refreshGameTimes, State } from '../state.js';
import { getActiveLeague, isBestBallLeague, SIM_EXCLUDE_STATUSES } from '../helpers.js';
import { getLeagueRankings, getLeagueSeasonRankings, isAutoLockOverridden, renderLineupUI, optimizeLineup, reoptimizeProjectionlessLeagues } from '../main.js';
import { normalizeName } from '../../shared/names.js';
import { BYE_BADGE_HTML, INFO_ICON, WARNING_ICON, injuryBadgeMarkup, irSlotBadgeMarkup, kickoffBadgeMarkup } from '../badges.js';
import { rankedOpponentBadgeHTML, weeklyOpponentInfo } from '../opponent.js';
import { leagueNeeds, lineupIssueItems, lineupIssues, sleeperLineupChanges, statusPhrase } from './issues.js';
import { byeCrunch, crunchDismissHTML, crunchFoldHTML, crunchWeeks } from './byeCrunch.js';

    // Returns a "BYE" badge only when the player's team is on a bye THIS week (per the
    // currently-known NFL week) -- not just whenever they have a bye scheduled at some point
    // this season. Returns "" (no badge) if the current week isn't known yet, rather than
    // guessing. Used alongside the "(##)" bye-week text so a roster/lineup card still shows the
    // raw week number for season-long planning either way. Both come from the shared bye table
    // (js/shared/data/byes.js) for Sleeper's current season, so neither shows until it's known.
    // week: another week to ask about; the waiver lists pass the coming one once this week's games are over (R1).
    export function getByeBadgeHTML(team, week = State.currentNflWeek) {
        return week != null && getByeWeek(team, State.currentNflSeason) === week ? BYE_BADGE_HTML : "";
    }
    const isOnByeThisWeek = (team) => getByeBadgeHTML(team) !== "";

    // A player in your Sleeper IR slot (isReserve, set at sync; improvements S9): an "IR" badge styled
    // like TAXI, on Roster and Lineup rows. A small button: hovering shows what it means (title), and a
    // tap or click shows it as a toast (explainIrSlot), since phones have no hover.
    // On a starter row (opts.starting) the text says what to do: the optimizer may start a healthy
    // IR-slot player on purpose, as a prompt to activate him (owner's decision, S9 round 6).
    export function getIrSlotBadgeHTML(p, opts = {}) {
        if (!p || !p.isReserve) return "";
        const where = `In your IR slot on Sleeper${p.inj === 'IR' ? ', and on NFL injured reserve' : ''}.`;
        const tip = escapeHtml(opts.starting
            ? `${where} Move him to your active roster there to start him.`
            : `${where} A player there can't start until you move him out of it.`);
        return irSlotBadgeMarkup(tip);
    }

    // The red injury badge ("Q", "OUT", "IR"...). Left off when it would read "IR" beside the IR-slot
    // badge above: that one badge already says it.
    export function getInjuryBadgeHTML(p) {
        if (!p || !p.inj || (p.isReserve && p.inj === 'IR')) return "";
        return injuryBadgeMarkup(p.inj);
    }

    // A tap or click on an IR-slot badge: what it means, as a toast.
    export function explainIrSlot(badgeEl) {
        const text = badgeEl && badgeEl.dataset ? badgeEl.dataset.tip : '';
        if (text) showToast(text);
    }

    // Formats an ISO kickoff timestamp into a short label in the person's local timezone, e.g.
    // "Sun 1:05 PM". Returns "" for anything unparseable so callers can treat it the same as
    // "no data" rather than rendering a broken badge.
    export function formatKickoffLabel(iso) {
        if (!iso) return "";
        const d = new Date(iso);
        if (isNaN(d.getTime())) return "";
        const weekday = d.toLocaleDateString(undefined, { weekday: 'short' });
        const time = d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
        return `${weekday} ${time}`;
    }

    // Returns a kickoff-time badge for a team, or "" if we don't have a kickoff time for them
    // this week (fetch hasn't resolved, team not found in this week's schedule, bye week, etc).
    // Once kickoff has passed, shows "Started" instead of the (now-stale) clock time -- this is
    // also the visual cue that pairs with the auto-lock behavior below (see hasKickedOff and
    // optimizeLineup's autoLocked handling). Once the scores feed reports the game over it says "Final"
    // instead, matching the final score shown on the row (see getPlayerPointsHTML).
    function getKickoffBadgeHTML(team) {
        if (!team || team === "FA") return "";
        const iso = State.gameTimesByTeam[team];
        if (!iso) return "";
        const kickoffMs = new Date(iso).getTime();
        if (isNaN(kickoffMs)) return "";
        if (isGameFinal(team)) return kickoffBadgeMarkup('Final', true);
        if (Date.now() >= kickoffMs) return kickoffBadgeMarkup('Started', true);
        const label = formatKickoffLabel(iso);
        if (!label) return "";
        return kickoffBadgeMarkup(label);
    }

    // True once a player's team has kicked off this week per State.gameTimesByTeam, false if
    // that game hasn't started yet OR we simply don't have kickoff data for them (never assume
    // a game has started without evidence -- see refreshGameTimes' graceful-degradation notes).
    export function hasKickedOff(player) {
        if (!player || !player.team) return false;
        const iso = State.gameTimesByTeam[player.team];
        if (!iso) return false;
        const ms = new Date(iso).getTime();
        return !isNaN(ms) && Date.now() >= ms;
    }

    // Where a player whose game has kicked off is stuck for the rest of the week (improvements S12 round 3): 'in' if he
    // started (Sleeper's last-synced lineup; with none, this app's saved lineup, as optimizeLineup's auto-lock reads
    // it), 'out' if he didn't, null before kickoff or when you overrode his auto-lock. One rule for the optimizer (which
    // keeps an 'in' player in his slot and an 'out' one on the bench) and the waiver checks (lineupCheckDeps,
    // scout/waivers.js), and since improvements F7 the Sleeper changes (getSleeperLineupChanges: such a player is
    // never a change) and lineupBuiltBeforeKickoff. Before round 3 the Dashboard's Best Available counted every kicked-off player as locked in,
    // bench players too, so a benched Thursday player took a starting spot in the lineup it compared against.
    // Never in Best Ball (round 9): nobody sets a lineup there (Sleeper counts your best scores), so there's no "started"
    // to read. This app's own saved lineup stood in for it, and once a kicked-off player was missing from it he counted
    // as benched: the next optimize saved his slot empty, and by Sunday afternoon the owner's best-ball lineups had up to
    // nine "[ Empty Slot ]" rows, and best available offered free agents to fill them.
    export function kickoffFreeze(league, p) {
        if (!league || !p || isBestBallLeague(league) || !hasKickedOff(p) || isAutoLockOverridden(league.leagueId, p.id)) return null;
        const sleeperIds = getValidSleeperStarterIds(league);
        const started = sleeperIds.length > 0
            ? sleeperIds.includes(p.id)
            : (State.manualStartersMap[league.leagueId] || []).some(s => s && s.player && s.player.id === p.id);
        return started ? 'in' : 'out';
    }

    // Whether a league's saved lineup was built before a kickoff that now pins someone where it didn't put him
    // (improvements F7): a starter whose game started while he was on your Sleeper bench, or a bench player whose game
    // started while he was in your Sleeper lineup. Optimize All on Sunday morning saves the 1 pm player the app
    // preferred; at 1 pm Sleeper locks him on your bench. The Dashboard re-optimizes such leagues
    // (reoptimizeKickedOffLeagues, render/dashboard.js) and the Lineup tab rebuilds one when it's shown, so each names
    // the best change still allowed. A player you locked in counts too: the kickoff outranks his lock (owner's choice).
    // A lineup optimized since the last kickoff isn't redone (kickoffKey), so one that can't match the freeze
    // (someone Sleeper started who is now on your taxi squad) doesn't re-run on every render, and a swap you make after
    // a kickoff stays until the next one.
    const kickoffOptimizedAt = new Map();
    const kickoffKey = () => Object.keys(State.gameTimesByTeam).filter(team => hasKickedOff({ team })).sort().join(',');
    export function noteLineupOptimized(league) {
        if (league && league.leagueId) kickoffOptimizedAt.set(league.leagueId, kickoffKey());
    }
    // Players you marked Don't start in this league this NFL week (improvements S56). The kickoff outranks the mark, as it
    // does a lock: a player whose game started with him in your Sleeper lineup stays there (kickoffFreeze 'in').
    export const isDontStart = (leagueId, id) => !!(leagueId && (State.dontStartMap[leagueId] || []).includes(id));

    // The one cannot-start rule for every lineup the app suggests (optimizeLineup, the waiver checks and Best Available
    // through lineupCheckDeps, bestLineup's cannotStart): a bench player whose game has started, or one you marked
    // Don't start. weekOver: no kickoff holds anyone (your own marks still count). league may be null.
    export function cannotStartFor(leagueId, league, { weekOver = false } = {}) {
        return (p) => {
            const freeze = weekOver ? null : kickoffFreeze(league, p);
            return freeze === 'out' || (freeze !== 'in' && isDontStart(leagueId, p && p.id));
        };
    }

    export function lineupBuiltBeforeKickoff(league) {
        if (!league || isBestBallLeague(league)) return false;
        const starters = State.manualStartersMap[league.leagueId], bench = State.manualBenchMap[league.leagueId];
        if (!starters || !bench) return false;
        if (kickoffOptimizedAt.get(league.leagueId) === kickoffKey()) return false;
        return starters.some(s => s && s.player && kickoffFreeze(league, s.player) === 'out')
            || bench.some(p => kickoffFreeze(league, p) === 'in');
    }

    // The share of the team's game still to play once its kickoff time has passed (sim/stats.js shareLeftOf: the scores
    // feed's quarter and clock, all of it while the feed hasn't caught up with the kickoff, none after the final whistle).
    // Only read for a player with an actual score. For the Simulator's players mid-game (getPlayerVarianceProfile's shareLeft).
    export function gameShareLeftFor(team) {
        return team ? shareLeftOf(State.gamesByTeam[team], State.gameTimesByTeam[team]) : 0;
    }

    // True only when the scores feed says the team's game is over -- unlike hasKickedOff, which is just
    // "kickoff time has passed" and stays true through the whole game. Unknown is false.
    function isGameFinal(team) {
        const g = team && State.gamesByTeam[team];
        return !!g && g.state === 'post';
    }

    // True when the cached scoreboard can't be trusted to reflect current game state: some game
    // has kicked off but was last seen as not-yet-final, and the cache is older than
    // LINEUP_STATS_TTL_MS. Used by refreshGameTimes to decide whether its once-per-week cache is
    // still good -- before this, a page left open from Sunday morning would never learn that
    // any game had finished.
    export function gameStatusMayBeStale() {
        if (Date.now() - State.gameTimesFetchedAt < LINEUP_STATS_TTL_MS) return false;
        return Object.keys(State.gamesByTeam).some(team => State.gamesByTeam[team].state !== 'post' && hasKickedOff({ team }));
    }

    // The soonest the week's last game can be over, or NaN with no kickoffs in hand. Until then Sleeper's NFL week can't
    // have moved on (week/weekWatch.js, F50; the Simulator, Q2c).
    const MIN_GAME_MS = 2.5 * 60 * 60 * 1000; // no game is over sooner after its kickoff
    export function lastGameOverFromMs() {
        const kickoffs = Object.values(State.gameTimesByTeam || {}).map(iso => new Date(iso).getTime()).filter(Number.isFinite);
        return kickoffs.length ? Math.max(...kickoffs) + MIN_GAME_MS : NaN;
    }

    // True once Sleeper's weekly projections (State.lineupProjections, loaded by
    // refreshLineupStats) are in hand for the current NFL week.
    export function lineupProjectionsLoaded() {
        const proj = State.lineupProjections;
        return State.currentNflWeek != null && proj.week === State.currentNflWeek && hasProjections(proj.data);
    }

    // Whether this week's projections were asked for and aren't there (improvements F50): Sleeper didn't answer, or has
    // none yet. The Lineup tab and the Dashboard's Best Available say so, since lineups then go by rankings alone.
    export function projectionsMissing() {
        const week = State.currentNflWeek;
        if (!(week >= 1) || lineupProjectionsLoaded()) return false; // the off-season is week 0
        return State.projectionsFailedWeek === week || (State.lineupProjections.week === week && !!State.lineupProjections.data);
    }

    // This week's Sleeper projections, loaded if they aren't yet (improvements S12 round 5). They used to load only
    // with the Lineup tab (refreshLineupStats), so Optimize All or Sync All from the Dashboard right after opening the
    // app chose between positions by position rank alone, and only the active league was redone when they arrived.
    // Both now wait for this first, and so does the Dashboard's best available (round 7). Resolves true when they're
    // loaded; never throws (a failed fetch just leaves the position-rank fallback, as before). Calls made while a fetch
    // for the same week is on its way share it (the Dashboard redraws often).
    let projectionsInFlight = null;
    export function ensureLineupProjections() {
        if (lineupProjectionsLoaded()) return Promise.resolve(true);
        const week = State.currentNflWeek;
        if (!State.currentNflSeason || week == null) return Promise.resolve(false);
        // An empty answer is asked for again, but not on every redraw.
        const held = State.lineupProjections;
        if (held.week === week && held.data && Date.now() - held.fetchedAt < LINEUP_STATS_TTL_MS) return Promise.resolve(false);
        if (projectionsInFlight && projectionsInFlight.week === week) return projectionsInFlight.promise;
        const promise = (async () => {
            try {
                const data = await getWeeklyProjections(State.currentNflSeason, week);
                if (data) State.lineupProjections = { week, data, fetchedAt: projectionsFetchedAt(data) };
                else State.projectionsFailedWeek = week;
            } catch (e) {
                console.warn('Projections unavailable; FLEX picks between positions fall back to position rank.', e);
            } finally {
                if (projectionsInFlight && projectionsInFlight.promise === promise) projectionsInFlight = null;
            }
            return lineupProjectionsLoaded();
        })();
        projectionsInFlight = { week, promise };
        return promise;
    }

    // Sleeper's projected points for this player this week in the league's own scoring (../scoring.js, S49), or
    // null if projections aren't loaded yet or Sleeper doesn't project this player. A manual league's player is looked
    // up by the Sleeper id his name was matched to (leagues/manualMatch.js).
    export function getLineupProjection(playerId, league) {
        if (!lineupProjectionsLoaded() || !league) return null;
        return leaguePoints(State.lineupProjections.data[sleeperIdOf(playerId, league)], league);
    }

    // "@ PHI" / "vs KC" for a player's team this week, or "" when there's no game data for them
    // (fetch hasn't resolved, bye week, free agent). With player ({ cleanName, team, pos }) and Weekly rankings that
    // carry this week's matchups (improvements S31, js/mls/opponent.js): the colored "@ PHI 28" badge when his
    // matchup is ranked, else the plain text, from the scoreboard or, before it loads, from the file.
    function getOpponentHTML(team, player = null) {
        const info = player ? weeklyOpponentInfo({ ...player, team }) : null;
        const ranked = rankedOpponentBadgeHTML(info, player && player.pos);
        if (ranked) return ranked;
        const g = info || (team && State.gamesByTeam[team]);
        if (!g || !g.opp) return "";
        const at = g.home === true ? 'vs ' : g.home === false ? '@ ' : '';
        return `<span class="mls-opp">${at}${escapeHtml(g.opp)}</span>`;
    }

    // The kickoff badge plus the opponent, kept together as one unit on the row's badge line so
    // a wrapping line can't split "Sun 1:25 PM" from "vs MIA". Both come from the same scoreboard
    // response; before it arrives, a Weekly file's opponent can still show on its own (player given).
    export function getGameInfoHTML(team, player = null) {
        const badge = getKickoffBadgeHTML(team);
        const opp = getOpponentHTML(team, player);
        if (!badge && !opp) return "";
        return `<span class="mls-game-info">${badge}${opp}</span>`;
    }

    // A manual league has no Sleeper matchup, so a player's final points are his week's stats in the league's scoring
    // (S49). 0 when he didn't play, as in a Sleeper league; undefined for a player Sleeper doesn't know.
    function manualPoints(playerId, league, stats) {
        const sid = sleeperIdOf(playerId, league);
        return sid === playerId ? undefined : (leaguePoints(stats[sid], league) ?? 0);
    }

    // The single points figure shown at the right of a Lineup row: Sleeper's projection until the
    // player's game is final, then the real score with the projection kept alongside for
    // comparison. Deliberately no in-progress score -- see refreshLineupStats. Returns "" when
    // there's nothing meaningful to show (bye, free agent, projections not loaded yet), and a
    // dash when projections did load but Sleeper doesn't project this player.
    export function getPlayerPointsHTML(p) {
        const week = State.currentNflWeek;
        if (week == null || !p.team || p.team === "FA" || getByeWeek(p.team, State.currentNflSeason) === week) return "";

        const fmt = (n) => n.toFixed(1);
        const proj = State.lineupProjections;
        const projLoaded = proj.week === week && !!proj.data;
        const league = getActiveLeague();
        const projVal = projLoaded && league ? leaguePoints(proj.data[sleeperIdOf(p.id, league)], league) : null;

        // Only trust the cached points for a team whose game was already final when they were
        // fetched (finalTeams) -- otherwise a game that finished afterwards would show a partial
        // score as if it were the final one, until the next refetch.
        const actualEntry = State.lineupActualPoints[State.activeLeagueId];
        const actualRaw = isGameFinal(p.team) && actualEntry && actualEntry.week === week && actualEntry.finalTeams.includes(p.team)
            ? (actualEntry.stats ? manualPoints(p.id, league, actualEntry.stats) : actualEntry.points[p.id]) : undefined;

        if (typeof actualRaw === 'number') {
            const sub = projVal !== null ? `proj ${fmt(projVal)}` : 'final';
            return `<div class="mls-pts mls-pts-final" title="Final score. Sleeper's pre-game projection shown below."><span class="mls-pts-main">${fmt(actualRaw)}</span><span class="mls-pts-sub">${sub}</span></div>`;
        }
        if (projVal !== null) {
            return `<div class="mls-pts" title="Sleeper's projection for this week. The optimizer uses your rankings; this only breaks a FLEX decision when neither player has a FLEX rank."><span class="mls-pts-main">${fmt(projVal)}</span><span class="mls-pts-sub">proj</span></div>`;
        }
        if (projLoaded) {
            return `<div class="mls-pts mls-pts-none" title="Sleeper doesn't have a projection for this player."><span class="mls-pts-main">&mdash;</span><span class="mls-pts-sub">proj</span></div>`;
        }
        return "";
    }

    // State.lineupActualPoints, one entry per league: { week, matchups (Sleeper's whole response), points (your
    // roster's players_points), fetchedAt, finalTeams }. Filled by the Lineup tab below and, for every Sleeper league,
    // by the Dashboard's This week card (week/thisWeek.js, improvements S21), so a fetch by either serves both.
    // finalTeams: the teams whose games were final when it was fetched; a player's points count as his final score
    // only for those (before S21 the Lineup tab kept only its own lineup's final teams, as finalKey).
    export function finalTeamsNow() {
        return Object.keys(State.gamesByTeam).filter(t => State.gamesByTeam[t] && State.gamesByTeam[t].state === 'post').sort();
    }
    export function storeLeagueMatchups(league, week, matchups) {
        const list = Array.isArray(matchups) ? matchups : [];
        const mine = list.find(m => m.roster_id === league.rosterId);
        State.lineupActualPoints[league.leagueId] = {
            week, matchups: list, points: (mine && mine.players_points) || {}, fetchedAt: Date.now(), finalTeams: finalTeamsNow(),
        };
    }

    // Loads what the Lineup tab's projected/final points and opponent display needs, then
    // re-renders once if anything new arrived. Called at the end of every renderLineupUI; the
    // in-flight flag plus each source's own freshness check keep that from looping or hammering
    // the APIs (a re-render caused by fresh data finds everything fresh and does nothing).
    //
    // Refresh-on-render, not live: projections are refetched at most every 5 minutes and final
    // scores every 2, and only when the person is already opening or interacting with the tab.
    // This is a companion to the Sleeper app, not a scoreboard -- nothing polls on a timer, and
    // in-progress scores are intentionally never shown (only a game the scores feed reports as final).
    // Every failure path just leaves the display as it was.
    export function refreshLineupStats() {
        if (State.lineupStatsRefreshing) return;
        const league = getActiveLeague();
        const week = State.currentNflWeek;
        if (!league || !league.leagueId || week == null) return;

        // This league's lineup was optimized before projections loaded, so its FLEX picks
        // couldn't use the projection fallback (see pickFlexStarter, lineup/flexChoice.js). Now that they're
        // here, recompute once -- same full recompute a Sleeper sync does, so locks and
        // manual swaps (which lock) are preserved. optimizeLineup clears the flag and
        // re-renders, which calls back in here with nothing left to redo.
        if (State.projectionlessLineups.has(league.leagueId) && lineupProjectionsLoaded()) {
            State.projectionlessLineups.delete(league.leagueId); // cleared first so this can never loop
            optimizeLineup(true, false, { background: true });
            return;
        }

        State.lineupStatsRefreshing = true;
        const drawn = { data: State.lineupProjections.data, missing: projectionsMissing() }; // what the tab shows now
        (async () => {
            let changed = false;
            try {
                // Scoreboard first: it decides which games are final, and is what the actual-
                // points fetch below is keyed on. It re-renders the tab itself if it fetched.
                await refreshGameTimes();

                const proj = State.lineupProjections;
                if (State.currentNflSeason && (proj.week !== week || Date.now() - proj.fetchedAt > PROJECTION_TTL_MS)) {
                    const data = await getWeeklyProjections(State.currentNflSeason, week);
                    if (data) {
                        State.lineupProjections = { week, data, fetchedAt: projectionsFetchedAt(data) };
                    } else {
                        // Keep whatever we had, but stamp the attempt so a failing endpoint
                        // isn't retried on every render.
                        State.lineupProjections = { ...proj, fetchedAt: Date.now() };
                        State.projectionsFailedWeek = week;
                    }
                }

                const lineupPlayers = [
                    ...(State.manualStartersMap[league.leagueId] || []).map(s => s.player).filter(Boolean),
                    ...(State.manualBenchMap[league.leagueId] || [])
                ];
                const finalTeams = [...new Set(lineupPlayers.map(p => p.team).filter(isGameFinal))];
                const cached = State.lineupActualPoints[league.leagueId];
                const manual = isManualLeague(league);
                const actualsStale = !cached || cached.week !== week || finalTeams.some(t => !cached.finalTeams.includes(t))
                    || Date.now() - cached.fetchedAt > (manual ? PROJECTION_TTL_MS : LINEUP_STATS_TTL_MS);
                if (finalTeams.length && actualsStale && manual) {
                    const finals = finalTeamsNow(); // before asking: a game that ends meanwhile is asked for again
                    const stats = State.currentNflSeason ? await getLiveWeekStats(State.currentNflSeason, week) : null;
                    if (stats && Object.keys(stats).length) {
                        State.lineupActualPoints[league.leagueId] = { week, matchups: [], points: {}, stats, fetchedAt: Date.now(), finalTeams: finals };
                        changed = true;
                    }
                } else if (finalTeams.length && actualsStale) {
                    try {
                        const matchups = await getSleeperMatchups(league.leagueId, week);
                        const mine = matchups.find(m => m.roster_id === league.rosterId);
                        if (mine && mine.players_points) {
                            storeLeagueMatchups(league, week, matchups);
                            changed = true;
                        }
                    } catch (err) {
                        /* keep any earlier points; the next render retries */
                    }
                }
            } catch (err) {
                /* leave the display as it was; see comment above */
            } finally {
                State.lineupStatsRefreshing = false;
            }
            // Compared with what was drawn, not noted in the fetch above: the start-up's own request can bring the
            // projections, or fail, while this waits for the scoreboard (F74).
            if (State.lineupProjections.data !== drawn.data || projectionsMissing() !== drawn.missing) changed = true;

            // The other leagues optimized before projections loaded get them now too (S12 round 5).
            if (lineupProjectionsLoaded()) reoptimizeProjectionlessLeagues();

            const activeTab = document.querySelector('.tab-content.active');
            if (changed && activeTab && activeTab.id === 'lineupTab') {
                renderLineupUI(); // renders whichever league is active now, and re-checks its data
            } else if (State.activeLeagueId !== league.leagueId) {
                // Switched leagues mid-fetch: that league's own render was skipped by the
                // in-flight guard above, so give it its turn now.
                refreshLineupStats();
            }
        })();
    }

    // Finds every current starter who shares the single soonest upcoming kickoff moment
    // (not just one player), and renders a small status line for the top of the lineup card.
    // The point is specifically to catch "I switched leagues to check on something and forgot
    // I still need to set a starter here" -- so this only fires while there's a real starter
    // slot filled with a player whose game hasn't started, not for bench players or empty
    // slots. Returns "" (nothing rendered) once every starter with known kickoff data has
    // already locked -- an "all clear" state doesn't need a persistent banner competing for
    // attention.
    //
    // Grouping by the exact earliest timestamp (not just showing whoever happens to be first
    // in the starters array) matters on a slate where several starters kick off at once, e.g.
    // a full Sunday 1pm slot -- showing only one name there would wrongly imply the others
    // aren't also about to lock. With more than one name, the banner collapses to a count by
    // default (so a big slate doesn't turn this into a wall of text) and expands on tap to
    // show exactly who, without needing to scroll into the lineup below to find out.
    export function getNextLockCountdownHTML(starters) {
        let earliestMs = null;
        starters.forEach(s => {
            if (!s.player || !s.player.team || hasKickedOff(s.player)) return;
            const iso = State.gameTimesByTeam[s.player.team];
            if (!iso) return;
            const ms = new Date(iso).getTime();
            if (isNaN(ms)) return;
            if (earliestMs === null || ms < earliestMs) earliestMs = ms;
        });

        if (earliestMs === null) return "";

        const lockingPlayers = starters
            .filter(s => {
                if (!s.player || !s.player.team || hasKickedOff(s.player)) return false;
                const iso = State.gameTimesByTeam[s.player.team];
                return iso && new Date(iso).getTime() === earliestMs;
            })
            .map(s => s.player);

        const totalMinutes = Math.max(0, Math.round((earliestMs - Date.now()) / 60000));
        const hours = Math.floor(totalMinutes / 60);
        const minutes = totalMinutes % 60;
        const countdownStr = hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
        const label = formatKickoffLabel(new Date(earliestMs).toISOString());
        const clockSvg = `<svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>`;

        if (lockingPlayers.length <= 1) {
            const p = lockingPlayers[0];
            return `<div class="lineup-lock-countdown">
                ${clockSvg}
                <span>Next lock: <strong>${playerNameHTML(p)}</strong> &middot; ${label} <span class="lineup-lock-countdown-time">(in ${countdownStr})</span></span>
            </div>`;
        }

        const namesHTML = lockingPlayers.map(p => playerNameHTML(p)).join(', ');
        const chevronSvg = `<svg aria-hidden="true" class="chevron chevron-flip" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>`;
        return `<div id="lockCountdownCard" class="lineup-lock-countdown-collapsible">
            <button type="button" class="lock-countdown-header btn-bare" data-action="toggleLockCountdown" aria-expanded="false" aria-controls="lockCountdownDetail">
                ${clockSvg}
                <span>Next lock: <strong>${lockingPlayers.length} players</strong> &middot; ${label} <span class="lineup-lock-countdown-time">(in ${countdownStr})</span></span>
                ${chevronSvg}
            </button>
            <div class="lock-countdown-detail" id="lockCountdownDetail">${namesHTML}</div>
        </div>`;
    }

    // --- WHAT THIS LINEUP NEEDS FROM YOU (improvements S11) ---
    // One box above the Lineup tab's lineup, in place of three lines it replaces (owner's choice, S11 round 4):
    // the red injured-starter warning (a starter who's Doubtful, Out, IR... is worth saying so), the purple IR-slot
    // reminder (S9 round 6: the optimizer may start a healthy IR-slot player on purpose, as the prompt to activate
    // him) and the amber "Differs from Sleeper lineup" line. Its items are the Dashboard box's, from the same rule
    // (getLineupIssues / lineupIssueItems), with the same colors and buttons: "Justin Jefferson is Doubtful: start
    // Puka Nacua instead? [Swap in Puka Nacua]", "Derrick Henry is Out: no healthy RB on your bench [Find RB]",
    // "Activate Ja'Marr Chase from IR on Sleeper before kickoff". A starter you locked in shows muted. The Sleeper
    // differences fold up at the bottom.
    //
    // Unchanged from the warnings it replaces: nothing in Best Ball (no lineup to set), and nothing about a player
    // whose game has kicked off (his spot is locked; his row says Started or Final). The lineup PNG leaves the
    // whole box out (js/mls/trade/export.js): it's for you, not the league chat (S9 round 7).
    // early: the early-game swaps (lineup/earlyGames.js, earlySwapNeeds; improvements S50 round 4), or null. A suggestion:
    // its own fold, and it never counts toward "needs you" (here, the strip or the Dashboard).
    // sleeperMatch (S41 round 5): "Matches Sleeper" (or "Same starters as Sleeper") when your Sleeper lineup has these
    // starters: a check at the end of the box's title line, or a line of its own when there's no box.
    export function getLineupNeedsHTML(starters, league, bench = [], early = null, sleeperMatch = null) {
        const items = lineupIssueItems(getLineupIssues(starters, league, bench));
        const sleeper = getSleeperLineupChanges(league, starters);
        const CHECK = '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>';
        if (items.length === 0 && !sleeper && !early) {
            return sleeperMatch ? `<div class="lineup-sleeper-match">${CHECK} ${escapeHtml(sleeperMatch)}</div>` : "";
        }

        const leagueId = escapeHtml(league ? league.leagueId : '');
        const openCrunch = new Set([...document.querySelectorAll('#optimalLineupContainer .mls-crunch-fold[open]')].map(d => d.dataset.crunchKey));
        const itemHTML = items.map(i => {
            let button = '';
            if (i.swap) {
                button = ` <button type="button" class="btn btn-secondary mls-btn-sm lineup-needs-btn" data-action="swapInSuggested" data-out="${escapeHtml(i.swap.out.id)}" data-in="${escapeHtml(i.swap.in.id)}">Swap in ${escapeHtml(i.swap.in.name)}</button>`;
            } else if (i.find) {
                const label = i.find === 'ALL' ? 'Find players' : `Find ${i.find}`;
                button = ` <button type="button" class="btn btn-secondary mls-btn-sm lineup-needs-btn" data-action="findLeaguePlayers" data-league-id="${leagueId}" data-pos="${escapeHtml(i.find)}">${label}</button>`;
            }
            // Bye Crunch folds to its heading (owner's choice B, S52 round 4): it's about a coming week, so this week's
            // lineup stays near the top; a tap opens the rows, each with its Find button. Kept open across redraws.
            if (i.rows) {
                // Find carries the week (round 7): Top Available then leaves out players on bye that week.
                const findBtn = (r) => ` <button type="button" class="btn btn-secondary mls-btn-sm lineup-needs-btn" data-action="findLeaguePlayers" data-league-id="${leagueId}" data-pos="${escapeHtml(r.find)}" data-week="${escapeHtml(String(i.week))}">${r.find === 'ALL' ? 'Find players' : `Find ${escapeHtml(r.find)}`}</button>`;
                const key = `${league ? league.leagueId : ''}:${i.week}`;
                return `<li class="lineup-needs-item is-${i.kind}">${crunchFoldHTML(i, { key, open: openCrunch.has(key), chevron: FOLD_CHEVRON, button: findBtn,
                    dismiss: crunchDismissHTML(league ? league.leagueId : '', i.week, league ? league.name : undefined) })}</li>`;
            }
            return `<li class="lineup-needs-item is-${i.kind}">${linkPlayerNames(escapeHtml(i.text), league && league.roster)}${button}</li>`;
        }).join('');

        // The strip's and the cards' rule (leagueNeeds, lineup/issues.js; improvements F12): a change to set on Sleeper
        // needs you too, so this never says "Nothing needs you" above a lineup you still have to set.
        const need = leagueNeeds({ items, sleeper, bestBall: isBestBallLeague(league) });
        const counted = need.fix + (need.set ? 1 : 0);
        const onlyEarly = !!early && items.length === 0 && !sleeper;
        const title = need.fix > 0 ? 'This lineup needs you'
            : need.set ? 'This lineup needs you: set it on Sleeper'
            : onlyEarly ? early.title : 'Nothing needs you before kickoff';
        // Re-renders are frequent (every swap and lock); keep the fold as the person left it.
        const wasOpen = !!document.querySelector('#optimalLineupContainer .lineup-needs-sleeper[open]');
        const n = sleeper ? sleeper.start.length + sleeper.bench.length : 0;
        const fold = !sleeper ? '' : `
            <details class="mls-change-fold lineup-needs-sleeper"${wasOpen ? ' open' : ''}>
                <summary>${FOLD_CHEVRON}<span>Differs from your Sleeper lineup: ${n} change${n === 1 ? '' : 's'}</span></summary>
                <p class="lineup-needs-sleeper-text">${sleeperChangesHTML(sleeper)}</p>
                <p class="lineup-needs-note">As of your last sync: set it on Sleeper, then sync to clear this.</p>
            </details>`;
        // The early-game swaps: their own fold, closed until you open it; alone in the box they show under its title.
        const earlyWasOpen = !!document.querySelector('#optimalLineupContainer .lineup-needs-early[open]');
        const earlyHTML = !early ? '' : onlyEarly ? `<div class="lineup-needs-early-body">${early.body}</div>` : `
            <details class="mls-change-fold lineup-needs-sleeper lineup-needs-early"${earlyWasOpen ? ' open' : ''}>
                <summary>${FOLD_CHEVRON}<span>${escapeHtml(early.summary)}</span></summary>
                ${early.body}
            </details>`;
        // Collapsible, and remembered (owner's choice, S11 round 6): someone who won't follow a tip can fold the box
        // to its title line, which still counts what's open ("This lineup needs you · 3"), so a new problem shows.
        const collapsed = !!State.lineupNeedsCollapsed;
        const countText = counted > 0 ? ` · ${counted}` : '';
        return `<div class="lineup-needs-box${need.needs ? ' has-problems' : ''}${collapsed ? ' is-collapsed' : ''}">
            <button type="button" class="btn-bare lineup-needs-title${sleeperMatch ? ' has-match' : ''}" data-action="toggleLineupNeeds" aria-expanded="${collapsed ? 'false' : 'true'}">${need.needs ? WARNING_ICON : INFO_ICON}<span>${title}${collapsed ? countText : ''}</span>${sleeperMatch ? `<span class="lineup-needs-match">${CHECK}<span>${escapeHtml(sleeperMatch)}</span></span>` : ''}${FOLD_CHEVRON}</button>
            ${collapsed ? '' : `${items.length ? `<ul class="lineup-needs-list">${itemHTML}</ul>` : ''}${fold}${earlyHTML}`}
        </div>`;
    }

    // The box's title line: fold it to that line, or open it again. Remembered across visits (KEYS.mls.lineupNeedsCollapsed).
    export function toggleLineupNeeds() {
        State.lineupNeedsCollapsed = !State.lineupNeedsCollapsed;
        try {
            if (State.lineupNeedsCollapsed) localStorage.setItem(KEYS.mls.lineupNeedsCollapsed, '1');
            else localStorage.removeItem(KEYS.mls.lineupNeedsCollapsed);
        } catch (e) { /* storage blocked: it still folds for this visit */ }
        // The box is redrawn, so its chevron is a new element: turn it from the old one's angle (improvements F11).
        turnChevronAcrossRedraw('#optimalLineupContainer .lineup-needs-title > .chevron', renderLineupUI);
    }

    // The "What changed?" card's fold chevron (js/mls/rankings/changeSummary.js), for the Sleeper fold here and on
    // the Dashboard.
    export const FOLD_CHEVRON = `<svg class="chevron mls-change-chevron" aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>`;

    // Your lineup here against the one on Sleeper as of the last sync: { start: [names], bench: [names], benchNotes,
    // urgent }, or null when they match or there's nothing to compare (Best Ball, manual leagues, no lineup yet). A
    // benched player's note says why he can't help: his status when he's unlikely to play ("Out"), or "on bye"; shown
    // as "Derrick Henry (Out)". That's the Global Injury Auditor's "injured starter in your Sleeper lineup", which this
    // replaces (S11 round 4), and any note makes the change urgent (S12 round 6). A routine bench change gets a muted
    // reason when the rankings alone don't explain it (round 8): "Ashton Jeanty (Q · not in Wk5)". Shared with the
    // Dashboard's league cards,
    // whose Lineup chip is red exactly when this returns changes (render/leagueCards.js, improvements S12).
    export function getSleeperLineupChanges(league, starters) {
        const sleeperIds = getValidSleeperStarterIds(league);
        const optimized = (starters || []).filter(s => s && s.player);
        if (sleeperIds.length === 0 || optimized.length === 0) return null;
        const playerOf = (id) => (optimized.find(s => s.player.id === id) || {}).player || ((league && league.roster) || []).find(p => p.id === id) || null;
        // A player whose game has started stays where Sleeper had him (improvements F7): the auto-lock's rule, so a
        // lineup saved before his kickoff never asks you to move him, and a league whose only differences are locked
        // ones matches.
        const changes = sleeperLineupChanges(optimized.map(s => s.player.id), sleeperIds, id => kickoffFreeze(league, playerOf(id)) !== null);
        if (changes.start.length === 0 && changes.bench.length === 0) return null;
        const name = (id) => { const p = playerOf(id); return p ? p.name : 'Unknown player'; };
        // Why a benched player shouldn't be starting on Sleeper: his status when he's unlikely to play ("Out"), or "on
        // bye" (S12 round 6). Either makes the change urgent: you'd get zero from him.
        const note = (id) => {
            const p = playerOf(id);
            if (!p) return '';
            if (SIM_EXCLUDE_STATUSES.includes(p.inj)) return statusPhrase(p.inj).replace(/^is /, '');
            return isOnByeThisWeek(p.team) ? 'on bye' : '';
        };
        const benchNotes = changes.bench.map(note);
        // Otherwise, why the optimizer benched someone you're starting, when it isn't just a lower rank: a status that
        // still lets him play ("Q"), or his absence from the rankings it used ("not in Wk5"; Weekly, else ROS, as the
        // optimizer picks). A star benched with no reason given made you check everything else (round 8).
        const weekly = getLeagueRankings(league, 'weekly');
        const used = weekly || getLeagueSeasonRankings(league); // no Weekly: this season's (S23)
        const rankedNames = used ? new Set(used.data.map(r => r.cleanName)) : null;
        // A short name you gave the set ("Wk5"); a long one (the default "Weekly Rankings – 9/15/2026") would crowd the line.
        const setLabel = used && used.setName && used.setName.length <= 16 ? used.setName : `your ${weekly ? 'Weekly' : used && used.fromSeason ? 'In-Season' : 'ROS'} rankings`;
        const why = (id) => {
            const p = playerOf(id);
            if (!p) return '';
            const parts = [];
            if (p.inj) parts.push(p.inj);
            if (rankedNames && !rankedNames.has(p.cleanName || normalizeName(p.name))) parts.push(`not in ${setLabel}`);
            return parts.join(' · ');
        };
        const benchWhy = changes.bench.map((id, i) => (benchNotes[i] ? '' : why(id)));
        return { start: changes.start.map(name), bench: changes.bench.map(name), benchNotes, benchWhy, urgent: benchNotes.some(Boolean) };
    }

    // "Start Ja'Marr Chase · Bench Garrett Wilson, Derrick Henry (Out)", names kept whole; a routine reason is muted.
    export function sleeperChangesHTML(changes, { links = true } = {}) {
        const nb = (t) => escapeHtml(t).replace(/ /g, '&nbsp;');
        const notes = changes.benchNotes || [];
        const whys = changes.benchWhy || [];
        const noteHTML = (i) => notes[i] ? `&nbsp;<span class="mls-needs-hurt">(${nb(notes[i])})</span>`
            : whys[i] ? `&nbsp;<span class="mls-needs-why">(${nb(whys[i])})</span>` : '';
        const names = (list, withNotes) => list.map((n, i) => (links ? playerNameHTML({ name: n }, nb(n)) : nb(n)) + (withNotes ? noteHTML(i) : '')).join(', ');
        const parts = [];
        if (changes.start.length) parts.push(`Start ${names(changes.start, false)}`);
        if (changes.bench.length) parts.push(`Bench ${names(changes.bench, true)}`);
        return parts.join('<span class="mls-needs-sep"> · </span>');
    }

    // Whether you locked him in this league: a lock, or a swap (which locks). Your call, so the boxes show him muted.
    const isKeptStarter = (league, p) => !!(league && p && (State.lockedPlayersMap[league.leagueId] || []).includes(p.id));

    // What on a lineup needs you before kickoff (js/mls/lineup/issues.js, improvements S11), with the State-backed
    // parts filled in: statuses, kickoffs, this week's byes, your locks, and the league's IR rules and roster size
    // (recorded at a Sleeper sync since round 4). The Lineup tab's box above and the Dashboard's box both read it.
    export function getLineupIssues(starters, league, bench = []) {
        const issues = lineupIssues(starters, {
            bestBall: isBestBallLeague(league),
            outStatuses: SIM_EXCLUDE_STATUSES,
            kickedOff: hasKickedOff,
            onBye: p => isOnByeThisWeek(p.team),
            kickoffMs: p => {
                const iso = p && p.team ? State.gameTimesByTeam[p.team] : null;
                return iso ? new Date(iso).getTime() : NaN;
            },
            kept: p => isKeptStarter(league, p),
            // A bench player you marked Don't start is never the suggested stand-in (improvements S56).
            dontStart: p => isDontStart(league && league.leagueId, p.id),
            // A lock the kickoff outranked (improvements F7): his game started with him on your Sleeper bench.
            lockEnded: p => isKeptStarter(league, p) && kickoffFreeze(league, p) === 'out',
            projOf: p => getLineupProjection(p.id, league),
            // Auto-subs (improvements F32): a note to set one in Sleeper for a starter who may sit.
            autoSubs: allowsAutoSubs(league),
            hasAutoSub: p => !!(league && autoSubsFor(league.leagueId, State.currentNflSeason, State.currentNflWeek)[String(p.id)]),
            irRules: league ? league.irRules || null : null,
            rosterSize: league ? league.rosterSize : null,
            roster: league ? league.roster || [] : [],
            // Manual leagues' names Sync All couldn't match, still on the roster (lineup/issues.js).
            unmatched: league && league.injuryUnmatched
                ? league.injuryUnmatched.filter(n => (league.roster || []).some(p => p.name === n)) : [],
        }, bench);
        // Bye Crunch (improvements S52): the next 2 weeks' slots byes leave short. Not in Best Ball (no lineup to set,
        // and the Dashboard leaves Best Ball leagues out of the to-dos).
        if (league && !isBestBallLeague(league)) issues.crunch = getByeCrunch(league);
        return issues;
    }

    // A league's Bye Crunch (js/mls/lineup/byeCrunch.js): for each of the next 2 NFL weeks after Sleeper's current
    // one (on Tuesday, once the week's games are over, Sleeper's week is still the finished one, so the first is the
    // coming week), the starting slots nobody on the roster can fill: on bye that week, or Out or on IR now (assumed
    // still out). [] when nothing's short, or the week or season isn't known.
    export function getByeCrunch(league) {
        if (!State.byeCrunchOn || !league || State.currentNflWeek == null || State.currentNflSeason == null) return [];
        const posMap = league.globalPosMap || {};
        // Weeks you hid with Got it (round 7) aren't checked.
        const hidden = [...crunchDismissedWeeks(league.leagueId),
            ...[...crunchHiddenThisVisit].filter(k => k.startsWith(`${league.leagueId}:`)).map(k => Number(k.split(':').pop()))];
        return byeCrunch(league.reqs, league.roster || [], crunchWeeks(State.currentNflWeek).filter(w => !hidden.includes(w)), {
            byeWeek: team => getByeWeek(team, State.currentNflSeason),
            posOf: p => (p.pos && p.pos !== 'FLEX' ? p.pos : posMap[p.cleanName] || p.pos),
        });
    }

    // Bye Crunch's switch (owner's choice, S52 round 8): on by default, off for anyone who'd rather not see it. The same
    // switch is in the Lineup tab's Lineup settings and the Dashboard's Advanced Settings (Lineup), so it's found from
    // either; every copy follows the one you flip. The caller redraws.
    export function setByeCrunchOn(on) {
        State.byeCrunchOn = !!on;
        try {
            if (on) localStorage.removeItem(KEYS.mls.byeCrunch);
            else saveSetting(KEYS.mls.byeCrunch, '0');
        } catch (e) { /* storage blocked: the switch still works this visit */ }
        syncByeCrunchToggles();
    }
    // Also at start-up (init.js), since the page's switches start checked.
    export function syncByeCrunchToggles() {
        document.querySelectorAll('input[data-action="setByeCrunch"]').forEach(t => { t.checked = State.byeCrunchOn; });
    }

    // Bye Crunch's Got it (owner's request, S52 round 7): hides one league's note for one week, on its card and its
    // Lineup tab, until that week has passed (KEYS.mls.byeCrunchDismissed, { [leagueId]: [week] }).
    function readCrunchDismissed() {
        try {
            const v = JSON.parse(localStorage.getItem(KEYS.mls.byeCrunchDismissed));
            return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
        } catch (e) { return {}; }
    }
    export function crunchDismissedWeeks(leagueId) {
        const weeks = readCrunchDismissed()[leagueId];
        return Array.isArray(weeks) ? weeks.map(Number).filter(Number.isFinite) : [];
    }
    export function dismissByeCrunch(leagueId, week) {
        const w = Number(week);
        if (!leagueId || !Number.isFinite(w)) return;
        const now = Number(State.currentNflWeek);
        const all = readCrunchDismissed();
        // Weeks already reached are dropped, so the key never grows past a few entries.
        Object.keys(all).forEach(id => {
            all[id] = (Array.isArray(all[id]) ? all[id] : []).map(Number).filter(x => Number.isFinite(x) && !(Number.isFinite(now) && x <= now));
            if (!all[id].length) delete all[id];
        });
        all[leagueId] = [...new Set([...(all[leagueId] || []), w])];
        try { localStorage.setItem(KEYS.mls.byeCrunchDismissed, JSON.stringify(all)); } catch (e) { /* storage blocked: hidden for this visit only */ }
        crunchHiddenThisVisit.add(`${leagueId}:${w}`);
    }
    // Storage blocked (a private window): Got it still hides it until a reload.
    const crunchHiddenThisVisit = new Set();

    // Sleeper's own snapshot of who's actually starting, as of the last sync -- the ground
    // truth for "did this player actually get started in real life" once their game has
    // kicked off, independent of anything this app previously recommended. Shared by
    // renderLineupUI (the "matches Sleeper" banner / per-player mismatch badges) and
    // optimizeLineup (auto-lock, below) so both read the exact same filtered list.
    // Best Ball returns [] on purpose. Nobody sets a lineup in Best Ball, so the `starters`
    // array Sleeper keeps on the roster isn't a lineup decision -- and in practice it can be
    // stale or incomplete (a Best Ball DEF that played and scored still showed "Bench in
    // Sleeper" and never auto-locked). Treating it as ground truth there caused three wrong
    // things at once: the "Bench in Sleeper"/"Starting in Sleeper" badges, the "Differs from
    // Sleeper lineup" banner, and auto-lock skipping that player. With [] every consumer
    // takes its existing "no Sleeper starter data" path: no badges or banner, and auto-lock
    // falls back to this app's own previous lineup (see isSleeperStarter in optimizeLineup).
    // The Dashboard matrix already shows Best Ball as "BB" instead of a match/differs icon.
    export function getValidSleeperStarterIds(league) {
        if (isBestBallLeague(league)) return [];
        return (league && league.sleeperStarters) ? league.sleeperStarters.filter(id => id && id !== "0") : [];
    }


    export const toggleLockCountdown = function() {
        const card = document.getElementById('lockCountdownCard');
        if (!card) return;
        const nowExpanded = card.classList.toggle('expanded');
        const header = card.querySelector('.lock-countdown-header');
        if (header) header.setAttribute('aria-expanded', nowExpanded ? 'true' : 'false');
    };
