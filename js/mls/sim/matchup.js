// Moved from js/mls/legacy.js (lineup/mls.js before 3A) in refactor chunk 3F: MATCHUP SIMULATOR
// (MONTE CARLO), plus lookupSimPlayer, the simulator card's player lookup. Its WAIVER INSIGHTS block
// became getWaiverInsights in scout/waiverInsights.js in 3G.
import { playerNameHTML } from '../../shared/ui/playerCard.js';
import { getNflState, getSleeperPlayerMap, getSleeperMatchups } from '../../shared/api/sleeper.js';
import { runMatchupSimulation, clearSimResults, showSimNotice } from './ui.js';
import { getPlayerWeeklyScoreHistory, getWeeklyProjections } from '../../shared/api/sleeperStats.js';
import { MIN_RELIABLE_GAMES, canSimulate, getPlayerVarianceProfile, getProbabilityBeats, playChance, scoreGap } from './stats.js';
import { escapeHtml } from '../../shared/html.js';
import { State, refreshCurrentNflWeek, refreshGameTimes } from '../state.js';
import { getByeWeek } from '../../shared/data/byes.js';
import { getShortInjuryStatus, isExcludedFromSimulation, SIM_EXCLUDE_STATUSES, getActiveLeague, isConnectionError } from '../helpers.js';
import { getCleanNameToIdIndex } from '../players.js';
import { LINEUP_STATS_TTL_MS, fantasyPosition } from '../constants.js';
import { leagueScorer } from '../scoring.js';
import { gameShareLeftFor, hasKickedOff, finalTeamsNow, isDontStart, lastGameOverFromMs } from '../lineup/gameInfo.js';
import { getWaiverInsights } from '../scout/waiverInsights.js';
import { ensureLineupForThisWeek, slotAcceptsPos } from '../render/lineup.js';
import { normalizeName } from '../../shared/names.js';
import { showToast } from '../../shared/ui/toast.js';
import { loadingShape } from '../../shared/ui/statusFeedback.js';

// --- What the page already has (improvements Q2c) ---
// The NFL week as Sleeper's state answer: the page's own while the week's last game can't be over yet, else asked for
// (the week may have moved on, or the page never got it).
function nflWeekNow() {
    if (State.currentNflWeek >= 1 && State.currentNflSeason && Date.now() < lastGameOverFromMs()) {
        return Promise.resolve({ week: State.currentNflWeek, season: State.currentNflSeason });
    }
    return getNflState();
}
// The league's matchups: the copy the Lineup tab and the Scoreboard share (State.lineupActualPoints) while it's under 2
// minutes old, as they use it. Not when:
// - a game has ended since (its last points may be missing);
// - the league was synced since (a lineup may have changed on Sleeper; sleeperLineupNow, week/thisWeek.js, does the same);
// - your lineup there isn't the one here: you may have just set it on Sleeper, and an old copy would still call it a
//   proposed lineup.
function matchupsNow(league, week) {
    const held = State.lineupActualPoints[league.leagueId];
    if (held && held.week === week && Date.now() - held.fetchedAt < LINEUP_STATS_TTL_MS
        && (league.startersAt || league.lastSyncedAt || 0) <= held.fetchedAt
        && finalTeamsNow().every(t => held.finalTeams.includes(t))) {
        const mine = held.matchups.find(m => m.roster_id === league.rosterId);
        const here = localStarterIdsOf(league);
        if (mine && (!here.length || !lineupsDiffer(here, startersOf(mine)))) return Promise.resolve(held.matchups);
    }
    return getSleeperMatchups(league.leagueId, week);
}
// The week's projections, or the page's last copy of them, however old, when Sleeper doesn't answer: closer than every
// player's average.
async function projectionsNow(season, week) {
    const held = State.lineupProjections;
    return (await getWeeklyProjections(season, week)) || (held.week === week ? held.data : null);
}
const localStarterIdsOf = (league) => (State.manualStartersMap[league.leagueId] || []).filter(s => s.player).map(s => s.player.id).filter(id => id && id !== '0');
// Sleeper pads empty slots with the literal string "0" rather than omitting them.
const startersOf = (entry) => (entry.starters || []).filter(id => id && id !== '0');
const lineupsDiffer = (a, b) => a.length !== b.length || !a.every(id => b.includes(id));

// --- MATCHUP SIMULATOR (MONTE CARLO) ---
// Bound to #run-sim-btn through its data-action="runMatchupSim" (the click table in
// js/mls/main.js; an inline onclick handler until refactor chunk 5C) -- runMatchupSimulation
// itself (from sim/ui.js) stays a pure hand-off to the Worker with no knowledge of State, matching
// how js/shared/api/sleeper.js, api/market.js and rankings/parse.js are kept free of State access too.
export const runMatchupSim = async function() {
    const btn = document.getElementById('run-sim-btn');
    const league = getActiveLeague();

    // Nothing else ever clears #monte-carlo-results, so without this every path that returns
    // below leaves the PREVIOUS run's card on screen -- a win probability for a different
    // week, lineup or league, sitting there looking like the answer to what was just asked.
    // Each of those paths now writes its reason into that same container: a toast that
    // vanishes after six seconds isn't enough on its own when the thing it's explaining is a
    // stale card that stays.
    clearSimResults();

    if (!league || league.leagueId.startsWith('manual_')) {
        const msg = "Sync a Sleeper league on the Dashboard first.";
        showSimNotice(msg);
        showToast(msg, { isError: true });
        return;
    }
    if (!league.rosterId) {
        const msg = "Re-sync this league from the Dashboard to enable simulations.";
        showSimNotice(msg);
        showToast(msg, { isError: true });
        return;
    }

    const origText = btn ? btn.innerHTML : "";
    if (btn) {
        btn.disabled = true;
        btn.innerHTML = `<span style="display: flex; align-items: center; justify-content: center; gap: 6px;">${loadingShape(20)} Simulating…</span>`;
    }

    try {
        const nflState = await nflWeekNow();
        // nflWeekNow returns null only when Sleeper answered with an error status (a network
        // failure throws instead, and lands in the connection branch of the catch below). This
        // used to throw a generic Error here, which the catch had no way to tell apart from a
        // bug -- so it's reported in place, like the other early exits in this function.
        if (!nflState || typeof nflState.week !== 'number') {
            const msg = "Sleeper didn't return the current NFL week, so the simulation didn't run. Sleeper may be having problems - try Run matchup simulations again in a few minutes.";
            showSimNotice(msg, { isError: true });
            showToast(msg, { isError: true });
            return;
        }
        const currentWeek = nflState.week;
        // An answer with no season: the league's own (improvements F63). With neither, there's nothing right to ask for.
        const season = nflState.league_season || nflState.season || league.season;
        if (!season) {
            const msg = "Sleeper didn't say which NFL season it is, so the simulation didn't run. Sleeper may be having problems - try Run matchup simulations again in a few minutes.";
            showSimNotice(msg, { isError: true });
            showToast(msg, { isError: true });
            return;
        }
        const rosterMap = league.globalRosterMap || {}; // needed by Waiver Insights below, to exclude anyone already rostered in this league

        if (currentWeek < 2) {
            const msg = "Not enough completed weeks yet to estimate variance.";
            showSimNotice(msg);
            showToast(msg, { isError: true });
            return;
        }

        // Needed for the actual-score check below (hasKickedOff) to be trustworthy for THIS
        // specific week -- State.currentNflWeek could still be null (first load) or stale
        // (background refresh hasn't caught up) at the moment this runs, and hasKickedOff
        // silently returns false for a team it has no data for, which would just make every
        // player fall back to their projection rather than error -- safe, but defeats the
        // point of checking at all. Syncing here and awaiting the fetch (see refreshGameTimes'
        // own comment on why it's awaitable) means this Run always uses kickoff data for the
        // actual week it's simulating, not whatever the last background refresh happened to be.
        // A week the app didn't know had moved goes through the week change (improvements F50: locks cleared, kickoffs dropped).
        if (State.currentNflWeek != null && State.currentNflWeek !== currentWeek) await refreshCurrentNflWeek(nflState);
        State.currentNflWeek = currentWeek;
        await refreshGameTimes();
        await ensureLineupForThisWeek();

        const matchups = await matchupsNow(league, currentWeek);
        const myEntry = matchups.find(m => m.roster_id === league.rosterId);
        if (!myEntry || !myEntry.matchup_id) {
            const msg = `No matchup found for Week ${currentWeek} (bye week?).`;
            showSimNotice(msg);
            showToast(msg, { isError: true });
            return;
        }
        const oppEntry = matchups.find(m => m.matchup_id === myEntry.matchup_id && m.roster_id !== league.rosterId);
        if (!oppEntry) {
            const msg = "Couldn't find an opponent for this week's matchup.";
            showSimNotice(msg);
            showToast(msg, { isError: true });
            return;
        }

        const sleeperMyStarters = startersOf(myEntry);
        const oppStarters = startersOf(oppEntry);

        // Simulate the lineup the person is actually looking at in this tool, not necessarily
        // what's live on Sleeper -- State.manualStartersMap is the same in-app editable lineup
        // the optimizer/swap UI already reads and writes (see renderLineupUI), so a swap made
        // here but not yet pushed to Sleeper is reflected immediately. Only the opponent's side
        // has to come from Sleeper, since there's no in-app editing of their roster.
        // Read after the wait above, with the bench below, so a swap made meanwhile is in both.
        const localStarters = State.manualStartersMap[league.leagueId] || [];
        const localStarterIds = localStarterIdsOf(league);
        const usingLocalLineup = localStarterIds.length > 0;
        const myStarters = usingLocalLineup ? localStarterIds : sleeperMyStarters;

        const lineupDiffersFromSleeper = usingLocalLineup && lineupsDiffer(myStarters, sleeperMyStarters);

        // Bench comparisons only make sense against the in-app lineup -- there's no bench
        // context at all for Sleeper's raw current-week starters (myEntry.starters is just a
        // flat list of IDs with no slot assignment), and manualBenchMap is itself an in-app-only
        // concept. localStarters carries each player's slot (e.g. "RB1", "FLEX2"), needed below
        // to figure out which bench players are even eligible to replace which starter.
        // Taxi players live in manualBenchMap alongside real bench depth (see optimizeLineup),
        // but Lineup Insights' entire output is "swap this bench player in for that starter" --
        // a move the platform won't allow for someone on taxi. Filtered here rather than in
        // isExcludedFromSimulation, which answers a different question ("is this player likely
        // to take the field"): a healthy taxi rookie would pass that check and still be an
        // illegal suggestion.
        //
        // Bench players whose game has already kicked off are dropped for the same reason:
        // Sleeper won't let you move them into the lineup anymore, so "Player Y outscored
        // Player Z" after TNF (or the early Sunday slate) is a suggestion you can't act on.
        // A player you marked Don't start isn't offered either (improvements S56).
        // refreshGameTimes was awaited above, so hasKickedOff is current for this week.
        const benchPool = usingLocalLineup
            ? (State.manualBenchMap[league.leagueId] || []).filter(p => !p.isTaxi && !hasKickedOff(p) && !isDontStart(league.leagueId, p.id))
            : [];
        const benchIds = benchPool.map(p => p.id).filter(id => id && id !== '0');

        const score = leagueScorer(league); // the league's own scoring (S49)
        const { blended: history, currentSeasonOnly } = await getPlayerWeeklyScoreHistory(
            [...myStarters, ...oppStarters, ...benchIds], season, currentWeek, score,
            { minGamesBeforeSupplementing: MIN_RELIABLE_GAMES }
        );

        // Needed to show names/positions next to each player's projected range in the
        // results panel -- the pipeline up to this point only deals in Sleeper player IDs.
        const playerMap = await getSleeperPlayerMap();

        // Sleeper's own weekly projection factors in this week's specific matchup, injury
        // designation, byes, etc. -- a better center-of-distribution estimate for THIS week
        // than a flat trailing average across every week played so far. A missing/failed
        // fetch (or a player Sleeper simply doesn't bother projecting -- common for deep
        // bench/waiver-tier guys) just means projectedMean stays null and that player falls
        // back to their historical average, exactly as before.
        const projections = await projectionsNow(season, currentWeek);
        const getProjectedMean = (id) => {
            return score(projections && projections[id]);
        };

        const toPlayerObj = (id, matchupEntry) => {
            const p = playerMap[id] || {};
            const name = p.first_name ? `${p.first_name} ${p.last_name}` : (p.last_name || id);
            // years_exp is Sleeper's own experience counter (0 for a player's rookie season) --
            // more reliable than inferring "rookie" from a lack of game history, which would
            // also catch a 2nd-year player coming back from an injury-lost season.
            //
            // actualScore: this week's real, already-recorded score, once this player's game
            // has actually started -- most relevant for Thursday Night, but just as real for
            // the Sunday early slate once it's wrapped up, or checking win odds ahead of
            // Sunday/Monday night with the early games already final.
            //
            // Whether a game has started is checked directly via hasKickedOff (the same
            // kickoff-time data already powering the lineup tab's kickoff badges and FLEX
            // auto-lock), NOT by looking at whether players_points is a positive number.
            // Points alone can't tell "hasn't played" apart from "played and scored": Sleeper
            // pre-populates players_points with 0 for every starter before kickoff, but a
            // real, already-played result can ALSO legitimately be 0 or negative (e.g. DJ
            // Moore's -0.1 in a real game he exited early from injury) -- so a value-based
            // check would either treat every pre-game player as final, or wrongly discard a
            // genuine low/negative result depending on which way it's biased. Kickoff time is
            // the actual fact being asked about ("has this game happened yet"); points were
            // never the right signal for that question, just a proxy that broke on both ends.
            const actualPts = matchupEntry && matchupEntry.players_points ? matchupEntry.players_points[id] : undefined;
            const playerTeam = p.team || '';
            // The one exception (F46): points that aren't 0 mean he has played, even when the player list's team for
            // him hasn't kicked off (a team change it hasn't caught up with). His game's state is unknown then, so he
            // counts as done (shareLeft 0 below).
            const kickedOff = hasKickedOff({ team: playerTeam });
            const actualScore = (typeof actualPts === 'number' && (kickedOff || actualPts !== 0)) ? actualPts : null;
            return {
                id, name, pos: fantasyPosition(p) || '', team: playerTeam, weeklyScores: history[id] || [], currentSeasonScores: currentSeasonOnly[id] || [],
                isRookie: p.years_exp === 0, projectedMean: getProjectedMean(id),
                actualScore,
                // Questionable / Doubtful until settled: his chance to play (Q4b, sim/stats.js playChance), with the
                // status the results name him by. 1 for everyone else.
                playP: playChance(getShortInjuryStatus(p), { projected: getProjectedMean(id), kickedOff: hasKickedOff({ team: playerTeam }) }),
                injStatus: getShortInjuryStatus(p),
                // His game still under way: his points so far plus the rest of it (sim/stats.js).
                shareLeft: actualScore !== null && kickedOff ? gameShareLeftFor(playerTeam) : 0,
            };
        };

        // Players with zero completed games AND no projection get excluded rather than contributing a
        // phantom mean-0 score (with a projection they count at it, with the fallback spread: canSimulate) to their team's total -- see getPlayerWeeklyScoreHistory's
        // contract for why a missing week isn't the same as a 0. Doubtful/Out/IR players are
        // excluded the same way and for a related reason: every profile this pipeline builds
        // implicitly assumes its subject is taking the field, and that's exactly what those
        // three statuses mean isn't a safe assumption right now (see isExcludedFromSimulation's
        // own comment on why this list is stricter than the lineup optimizer's). Applied here,
        // in the one place all three roster arrays (team1, team2, and the bench pool used for
        // Lineup Insights) are built, rather than only on team1/team2, so a Doubtful/Out/IR
        // bench player can't be suggested as a "swap in" pick either.
        let excludedCount = 0;
        let injuryExcludedCount = 0;
        // A player on a bye is left out too (improvements S21, Sunday live check): Sleeper gives him no projection, so
        // he fell back to his season average and counted for points he can't score (Josh Allen, 27.5 on BUF's bye).
        let byeExcludedCount = 0;
        const toPlayerObjs = (ids, matchupEntry, { starters = true } = {}) => ids.reduce((arr, id) => {
            const rawPlayer = playerMap[id] || {};
            // Doubtful with a projection and a game still to play counts at his small chance instead (Q4b, playChance).
            // Bench and waiver comparisons keep leaving a Doubtful player out: they weigh one player against another, not a lineup's chance.
            const partial = starters && playChance(getShortInjuryStatus(rawPlayer), { projected: getProjectedMean(id), kickedOff: hasKickedOff({ team: rawPlayer.team || '' }) }) < 1;
            const playerObj = toPlayerObj(id, matchupEntry);
            // A player with points on Sleeper counts at them, whatever Sleeper's player list still says about him (F46:
            // Mike Evans listed Out after scoring 15.6 was left off the opponent's side). Still 0 after kickoff, an Out
            // player stays out: he may not be playing, and counting him would add the rest of a game he isn't in.
            const played = playerObj.actualScore !== null && playerObj.actualScore !== 0;
            if (!played && isExcludedFromSimulation(rawPlayer) && !partial) { injuryExcludedCount++; return arr; }
            const byeTeam = rawPlayer.team || (fantasyPosition(rawPlayer) === 'DEF' ? id : null);
            if (!played && byeTeam && getByeWeek(byeTeam, season) === currentWeek) { byeExcludedCount++; return arr; }
            if (canSimulate(playerObj.weeklyScores, playerObj)) arr.push(playerObj); else excludedCount++;
            return arr;
        }, []);

        const team1Players = toPlayerObjs(myStarters, myEntry);
        const team2Players = toPlayerObjs(oppStarters, oppEntry);

        // Each side's points so far against Sleeper's own for the same starters: a starter left out, or one whose
        // game the player list puts on the wrong team, shows up here as a gap (sim/stats.js scoreGap). Your side only
        // when the Simulator runs Sleeper's lineup.
        const nameOf = (id) => { const p = playerMap[id] || {}; return p.first_name ? `${p.first_name} ${p.last_name}` : (p.last_name || id); };
        const scoreChecks = [
            ...(lineupDiffersFromSleeper ? [] : [{ side: 'Your team', gap: scoreGap(team1Players, myEntry, myStarters) }]),
            { side: 'Opponent', gap: scoreGap(team2Players, oppEntry, oppStarters) },
        ].filter(c => c.gap).map(c => ({ side: c.side, sim: c.gap.sim, sleeper: c.gap.sleeper, missing: c.gap.missing.map(m => ({ name: nameOf(m.id), points: m.points })) }));

        const exclusionNotes = [];
        if (excludedCount > 0) exclusionNotes.push(`${excludedCount} with no game history or projection`);
        if (injuryExcludedCount > 0) exclusionNotes.push(`${injuryExcludedCount} listed as Doubtful, Out, or IR`);
        if (byeExcludedCount > 0) exclusionNotes.push(`${byeExcludedCount} on a bye`);
        if (exclusionNotes.length > 0) {
            showToast(`${exclusionNotes.join(' and ')} excluded from the simulation.`);
        }

        // "Bench Player Y outscored Starting Player Z X% of the time" -- for each bench
        // player with enough history, find the starters slotAcceptsPos actually allows them
        // to replace (same eligibility the swap UI itself enforces, see slotAcceptsPos's own
        // comment), then compare against the weakest of those -- the one an actual lineup
        // swap would target -- rather than every eligible starter, which would just restate
        // the obvious for anyone but the weakest link. starterSlotTypes/team1ProfilesById are
        // computed once here (rather than nested inside the bench-only block below) since
        // Waiver Insights, right after, needs the exact same "which starter would this
        // replace" eligibility and profile lookup, just sourced from a different candidate
        // pool.
        const starterSlotTypes = localStarters
            .filter(s => s.player)
            .map(s => ({ id: s.player.id, slotType: s.slot.replace(/[0-9]/g, '') }));

        const team1ProfilesById = {};
        team1Players.forEach(p => { team1ProfilesById[p.id] = { ...getPlayerVarianceProfile(p.weeklyScores, { pos: p.pos, projectedMean: p.projectedMean, actualScore: p.actualScore, shareLeft: p.shareLeft }), playP: p.playP }; });

        // Given a candidate's own variance profile and position, finds the weakest eligible
        // starter they could replace and returns the win probability against that starter --
        // shared by both Lineup Insights (bench) and Waiver Insights (free agents) below,
        // since the eligibility rule and "compare against the weakest link" logic is identical
        // either way; only where the candidate came from differs.
        //
        // Starters whose game has already kicked off are never the target, for the mirror-
        // image reason bench players who already played are left out of benchPool above:
        // their slot is locked in Sleeper, so they can't be swapped out. Without this, a TNF
        // starter's final (a fixed, zero-variance number) could be flagged as the weakest link
        // and "lose" to a bench player you have no way to put in his place.
        const lockedStarterIds = new Set(team1Players.filter(p => hasKickedOff({ team: p.team })).map(p => p.id));
        // What a starter is worth in expectation: a Questionable / Doubtful one counts at his chance to play (Q4b).
        const expected = (prof) => prof.mean * (prof.playP > 0 && prof.playP < 1 ? prof.playP : 1);
        const compareAgainstWeakestStarter = (candidateProfile, candidatePos) => {
            const eligibleStarterIds = starterSlotTypes
                .filter(s => slotAcceptsPos(s.slotType, candidatePos))
                .map(s => s.id)
                .filter(id => !lockedStarterIds.has(id))
                .filter(id => team1ProfilesById[id]); // must have a valid profile too
            if (eligibleStarterIds.length === 0) return null;

            const weakestStarterId = eligibleStarterIds.reduce((weakestId, id) =>
                expected(team1ProfilesById[id]) < expected(team1ProfilesById[weakestId]) ? id : weakestId
            );
            const weakestStarter = team1Players.find(p => p.id === weakestStarterId);
            const winPct = getProbabilityBeats(candidateProfile, team1ProfilesById[weakestStarterId]);
            return { weakestStarter, winPct };
        };

        const benchInsights = [];
        if (benchPool.length > 0) {
            const benchObjs = toPlayerObjs(benchIds, myEntry, { starters: false });

            benchObjs.forEach(benchPlayer => {
                const benchProfile = { ...getPlayerVarianceProfile(benchPlayer.weeklyScores, { pos: benchPlayer.pos, projectedMean: benchPlayer.projectedMean, actualScore: benchPlayer.actualScore, shareLeft: benchPlayer.shareLeft }), playP: benchPlayer.playP };
                const result = compareAgainstWeakestStarter(benchProfile, benchPlayer.pos);
                if (!result) return;

                // Only worth flagging if the bench player is actually favored -- anything at
                // or below 50% just confirms the current starter is the right call, which
                // isn't an actionable "you should consider this swap" insight.
                if (result.winPct <= 50) return;

                benchInsights.push({
                    benchName: benchPlayer.name, benchPos: benchPlayer.pos, benchIsRookie: benchPlayer.isRookie,
                    starterName: result.weakestStarter.name, starterPos: result.weakestStarter.pos, starterIsRookie: result.weakestStarter.isRookie,
                    benchWinPct: result.winPct
                });
            });

            benchInsights.sort((a, b) => b.benchWinPct - a.benchWinPct);
            benchInsights.splice(5); // top 5 by margin -- the rest would just be noise
        }

        // Waiver Insights: the same comparison against available free agents (scout/waiverInsights.js).
        const { waiverInsights, waiverInsightsStatus } = await getWaiverInsights({ team1Players, lockedStarterIds, rosterMap, playerMap, season, currentWeek, score, getProjectedMean, compareAgainstWeakestStarter });

        runMatchupSimulation(team1Players, team2Players, { lineupDiffersFromSleeper, scoreChecks, benchInsights, waiverInsights, waiverInsightsStatus, currentWeek });
    } catch (err) {
        console.error('Matchup simulation failed:', err);
        // A three-way split (the Global Injury Auditor, removed in improvements S11, used the same one):
        //   * Connection -- any of the Sleeper calls above (matchups, weekly stats, the ~5MB
        //     player map) failed or timed out. Retrying is the fix.
        //   * SyntaxError / isSleeperResponseError -- a Sleeper outage or rate-limit page:
        //     getSleeperPlayerMap throws the latter for a non-ok or malformed response (refactor
        //     2C follow-up); other calls fail in res.json(). Sleeper's side, not the connection.
        //   * Anything else -- most likely the saved lineup/roster for this league isn't in
        //     the shape this function expects (a non-ok matchups response lands here too,
        //     which in practice means the stored league ID is stale). Re-syncing rewrites both.
        // Worker failures never reach this catch -- runMatchupSimulation reports those itself.
        // Escaped because both showSimNotice and showToast write their message as HTML.
        const leagueName = escapeHtml(league.name || 'this league');
        let msg;
        if (isConnectionError(err)) {
            msg = `Couldn't reach Sleeper, so the simulation for ${leagueName} didn't run. Check your connection and tap Run matchup simulations again.`;
        } else if (err && (err.name === 'SyntaxError' || err.isSleeperResponseError)) {
            msg = `Sleeper sent back an unexpected response, so the simulation for ${leagueName} didn't run. Sleeper may be having problems - try again in a few minutes.`;
        } else {
            msg = `Couldn't run the simulation for ${leagueName} - its saved lineup or roster data may be out of date. Tap Sync and optimize on the Dashboard, then run it again.`;
        }
        showSimNotice(msg, { isError: true });
        showToast(msg, { isError: true });
    } finally {
        if (btn) { btn.disabled = false; btn.innerHTML = origText; }
    }
};

// Standalone "look up any player" search -- separate from the team-vs-team matchup
// simulation above it, by design (Benton's own call: simpler to reason about, and this is
// meant for evaluating someone you DON'T own yet -- "a podcaster mentioned this guy as a
// sleeper" -- not for slotting them into your current lineup). Reuses the app's one existing
// player autocomplete (attachPlayerAutocomplete) so this didn't need its own search UI, and
// the same getPlayerVarianceProfile everything else in the simulator is built on, just fed a
// single player's own history instead of a whole roster's.
//
// Scope note: unlike runMatchupSim, this does NOT check for an already-played actual score --
// that would need a live per-week stat lookup independent of any specific roster's matchup
// entry (Sleeper's matchup data is scoped per fantasy roster, and this player isn't
// necessarily on one), which isn't wired up anywhere in this app yet. For "should I add this
// person" -- the actual use case here -- a projection/history-based range is the right level
// of fidelity anyway; a live in-game update matters far less than it does for "will I win
// this specific matchup right now."
export const lookupSimPlayer = async function(p) {
    const resultEl = document.getElementById('simPlayerLookupResult');
    if (!resultEl) return;
    resultEl.style.display = 'block';
    resultEl.innerHTML = `<p class="text-helper">Looking up ${escapeHtml(p.name)}…</p>`;

    try {
        const nflState = await nflWeekNow();
        if (!nflState) {
            resultEl.innerHTML = `<p class="text-helper">Couldn't reach Sleeper right now - try again in a moment.</p>`;
            return;
        }
        const currentWeek = nflState.week;
        const season = nflState.league_season || nflState.season;
        if (!season) {
            resultEl.innerHTML = `<p class="text-helper">Sleeper didn't say which NFL season it is - try again in a moment.</p>`;
            return;
        }

        const nameToId = await getCleanNameToIdIndex();
        const id = nameToId[normalizeName(p.name)];
        if (!id) {
            resultEl.innerHTML = `<p class="text-helper">Couldn't find a Sleeper record for ${escapeHtml(p.name)}.</p>`;
            return;
        }

        const playerMap = await getSleeperPlayerMap();
        const rawPlayer = playerMap[id] || {};

        // This lookup isn't tied to any one league (that's the point -- checking out someone
        // you don't own yet), so there's no single "the" league scoring format to read.
        // Full PPR is the most common default across mainstream platforms and matches this
        // app's own fallback elsewhere.
        const scoringKey = 'pts_ppr';

        const { blended } = await getPlayerWeeklyScoreHistory([id], season, currentWeek, scoringKey, { minGamesBeforeSupplementing: MIN_RELIABLE_GAMES });
        const weeklyScores = blended[id] || [];

        if (weeklyScores.length === 0) {
            resultEl.innerHTML = `<p class="text-helper">${escapeHtml(p.name)} doesn't have enough game history yet to estimate a range (rookie, recent signing, or long-term injury).</p>`;
            return;
        }

        const projections = await projectionsNow(season, currentWeek);
        const proj = projections && projections[id];
        const projectedMean = (proj && typeof proj[scoringKey] === 'number') ? proj[scoringKey] : null;

        const profile = getPlayerVarianceProfile(weeklyScores, { pos: fantasyPosition(rawPlayer), projectedMean });
        const shortInj = getShortInjuryStatus(rawPlayer);
        const isExcluded = shortInj !== null && SIM_EXCLUDE_STATUSES.includes(shortInj);

        const injuryHTML = shortInj
            ? `<div class="sim-lookup-injury-flag${isExcluded ? ' is-excluded' : ''}">Status: ${escapeHtml(shortInj)}${isExcluded ? ' - unlikely to play this week' : ''}</div>`
            : '';

        resultEl.innerHTML = `
            <div class="sim-lookup-card">
                <div class="sim-lookup-header">
                    ${fantasyPosition(rawPlayer) ? `<span class="pos-badge ${escapeHtml(fantasyPosition(rawPlayer))}">${escapeHtml(fantasyPosition(rawPlayer))}</span>` : ''}
                    <strong>${playerNameHTML({ id, name: p.name, team: rawPlayer.team })}</strong>
                    <span class="text-helper">${escapeHtml(rawPlayer.team || 'FA')}</span>
                </div>
                ${injuryHTML}
                <div class="sim-lookup-range">${profile.usedFallback ? '~' : ''}${profile.floor}&ndash;${profile.ceiling} pts <span class="text-helper">(${profile.mean} ${projectedMean !== null ? 'proj' : 'avg'})</span></div>
                <p class="text-helper mt-1">Standalone estimate - not run against any specific matchup or lineup.</p>
            </div>`;
    } catch (err) {
        console.error(err);
        resultEl.innerHTML = `<p class="text-helper">Something went wrong looking that player up.</p>`;
    }
};
