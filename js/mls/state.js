// Moved from lineup/mls.js in refactor chunk 3A: STATE MANAGEMENT (State, including the
// LINEUP OPTIMIZER SETTINGS block inside it), lineup undo/redo, and the NFL week / kickoff-time
// refreshers that fill State. Refactor 3D merged in the second LINEUP OPTIMIZER SETTINGS block
// (updateLineupSetting, applyLineupSettingsToUI), right after State.
import { getNflState } from '../shared/api/sleeper.js';
// readJSON is js/boot.js's window.readJSON (boot.js is a plain script, so it can't be imported).
import { gameStatusMayBeStale } from './lineup/gameInfo.js';
import { planStarterAlerts, clearLocksForNewWeek, loadRosterTab, refreshThisWeek, renderBestAvailable, renderLeagueCards, renderLineupCheck, renderLineupUI, optimizeLineup, redrawForNewWeek, refreshLeaguePanel, updateRankingsMetaDisplay } from './main.js';
import { KEYS } from '../shared/storage/keys.js';
import { saveLineupsAnd, saveSetting } from './save.js';
import { showToast } from '../shared/ui/toast.js';
import { fetchSleeperScores } from './scores.js';
import { recentDropsFor } from './scout/recentDrops.js';
import { noteEarlyKickoffs, noteEarlyWeek } from './lineup/earlyGames.js';

    // The kickoff times saved by the last visit (improvements F29): until Sleeper's scores answer, the first render of this visit
    // (the Dashboard's to-dos, the optimizer's kickoff locks) uses them, so a starter ruled Out after his game started
    // isn't counted as a fix that Sync All then clears. Only while that week can still be on: once 4 hours have passed
    // since its last kickoff, Sleeper's week has moved on and they're last week's. refreshCurrentNflWeek drops them if
    // the week they were saved for isn't Sleeper's.
    const SAVED_KICKOFFS_FOR_MS = 4 * 60 * 60 * 1000;
    export function savedKickoffs(saved, nowMs) {
        if (!saved || typeof saved !== 'object' || !saved.times || typeof saved.times !== 'object') return null;
        const times = Object.fromEntries(Object.entries(saved.times).filter(([team, iso]) => typeof team === 'string' && typeof iso === 'string' && !isNaN(new Date(iso).getTime())));
        const last = Math.max(...Object.values(times).map(iso => new Date(iso).getTime()));
        if (!Object.keys(times).length || nowMs >= last + SAVED_KICKOFFS_FOR_MS) return null;
        return { week: saved.week ?? null, season: saved.season ?? null, times };
    }
    const savedAtLoad = savedKickoffs(readJSON(KEYS.mls.kickoffs, null), Date.now());

    // --- STATE MANAGEMENT ---
    export const State = {
        leagues: readJSON(KEYS.mls.leagues, []),
        pastLeagues: readJSON(KEYS.mls.pastLeagues, []),
        marketFormat: readJSON(KEYS.mls.marketFormat, null),
        activeLeagueId: localStorage.getItem(KEYS.mls.activeLeague) || null,
        earlyTeams: readJSON(KEYS.mls.earlyTeams, []),
        // Early Games' week and what the schedule filled in (improvements S50, lineup/earlyGames.js), and its switch.
        earlyWeek: readJSON(KEYS.mls.earlyWeek, null),
        earlyFromSchedule: localStorage.getItem(KEYS.mls.earlyFromSchedule) !== '0',
        // Bye Crunch's switch (improvements S52 round 8, lineup/gameInfo.js): on unless turned off.
        byeCrunchOn: localStorage.getItem(KEYS.mls.byeCrunch) !== '0',
        rosRankings: readJSON(KEYS.mls.ros, []),
        weeklyRankings: readJSON(KEYS.mls.weekly, []),
        rosRankingsUpdatedAt: localStorage.getItem(KEYS.mls.rosUpdated) || null,
        rankingSets: {
            ros: readJSON(KEYS.mls.rankingSetsRos, []),
            weekly: readJSON(KEYS.mls.rankingSetsWeekly, [])
        },
        weeklyRankingsUpdatedAt: localStorage.getItem(KEYS.mls.weeklyUpdated) || null,
        marketRankings: readJSON(KEYS.mls.market, []),
        // When marketRankings was last pulled or uploaded (ms epoch). Null for market data saved
        // before this was tracked -- updateMarketMetaDisplay shows no age rather than guess one.
        marketUpdatedAt: localStorage.getItem(KEYS.mls.marketUpdated) || null,
        // Every fetched set by its format (improvements S38, scout/marketSets.js); marketRankings is the one in use.
        marketSets: readJSON(KEYS.mls.marketSets, {}),
        marketSnapshots: readJSON(KEYS.mls.marketSnapshots, {}), // improvements S25, scout/marketSince.js
        // FantasyCalc is the only source since refactor 7A (LeagueLogs retired its API), so a
        // saved 'leaguelogs' -- or anything else -- reads as 'fantasycalc'. Same key.
        marketSettings: Object.assign({ source: 'fantasycalc', type: 'redraft', qbs: '1', ppr: '1', tep: false }, readJSON(KEYS.mls.marketSettings, {}), { source: 'fantasycalc' }),
        tradeSettings: readJSON(KEYS.mls.tradeSettings, { waiverAdjustment: true, waiverAdjustmentValue: 500 }),
        simSettings: readJSON(KEYS.mls.simSettings, { waiverInsights: false }),
        // Positional Power Rankings (Roster tab). source: 'custom' (the league's own rankings) |
        // 'market' (Market Consensus). See refreshPowerRankings.
        powerSettings: Object.assign({ source: 'custom' }, readJSON(KEYS.mls.powerSettings, {})),
        // Waiver Wire Assistant Auto-Find controls (Scout tab). compare: 'lineup' (would he
        // start?) | 'roster' (drop-candidate upgrade); basis: 'weekly' | 'ros' (scan order); pos:
        // a position, 'FLEX', or 'ALL' (grouped by position); limit: rows per group.
        // scope ('league' | 'all') belongs to the Scan Pasted List half of the tool, not
        // Auto-Find -- it rides in this same object purely so it persists under the one
        // localStorage key the rest of the Waiver Wire Assistant's settings already use.
        // intent ('buy' | 'sell') rides along for the same reason: it only steers the All My
        // Leagues search's Positional Power Rank recommendations (see runAllLeaguesSearch).
        waiverScanSettings: Object.assign({ compare: 'lineup', basis: 'weekly', pos: 'ALL', limit: 10, startersOnly: false, scope: 'league', intent: 'buy', mode: 'top' }, readJSON(KEYS.mls.waiverScanSettings, {})),
        // --- LINEUP OPTIMIZER SETTINGS (FLEX Kickoff Optimization) ---
        // flexKickoffOptimization gates optimizeFlexKickoffOrder() (js/mls/lineup/kickoffOrder.js):
        // when on, the optimizer reassigns which starters sit in strict QB/RB/WR/TE slots vs the
        // SFLEX, FLEX, W/T and W/R slots so SFLEX, then FLEX, hold the latest kickoff(s),
        // maximizing late-swap flexibility. Defaults to true -- this is a strict improvement for anyone using their
        // platform's real-time swap window, but some people prefer their FLEX slot to just
        // reflect rank order without the extra slot-shuffling, hence the escape valve. This is
        // separate from kickoff-based auto-lock (see hasKickedOff/isSleeperStarter in
        // optimizeLineup), which always stays on -- that one is about not silently benching an
        // already-started player, not a strategy preference, and already has its own override
        // mechanism (per-player overrideAutoLock + Unlock All).
        lineupSettings: readJSON(KEYS.mls.lineupSettings, { flexKickoffOptimization: true }),
        syncLogs: readJSON(KEYS.mls.syncLogs, []),
        sosMap: readJSON(KEYS.mls.sos, {}),
        // When SoS was last uploaded or saved (improvements S7), and whether your SoS files rank
        // 1 = hardest, so imports are flipped to the app's 1 = easiest (js/mls/sosScale.js).
        sosUpdatedAt: localStorage.getItem(KEYS.mls.sosUpdated) || null,
        sosReversed: localStorage.getItem(KEYS.mls.sosReversed) === '1',
        // Weekly matchup ranks' own "1 = hardest" switch (improvements S31, split from SoS's in round 8). Until it's first
        // set, it follows the SoS switch, so anyone who had that on keeps their matchup ranks read the same way.
        matchupReversed: (() => { const v = localStorage.getItem(KEYS.mls.matchupReversed); return v === null ? localStorage.getItem(KEYS.mls.sosReversed) === '1' : v === '1'; })(),
        sosSource: readJSON(KEYS.mls.sosSource, null),
        lockedPlayersMap: readJSON(KEYS.mls.locksMap, {}),
        // Players marked Don't start, per league, for this NFL week (improvements S56; cleared with the locks).
        dontStartMap: readJSON(KEYS.mls.dontStartMap, {}),
        // Per-league, per-week list of player ids the person has explicitly told the auto-lock
        // feature (see optimizeLineup) to back off of -- the failsafe for when gameTimesByTeam
        // or Sleeper's synced starters turn out to be wrong about a specific player. Deliberately
        // NOT part of lockedPlayersMap: that list is a user-curated set of "start this player"
        // decisions (cleared each NFL week since improvements S11), while this is a narrow correction for one
        // player's auto-detected state. Shape: { [leagueId]: { week: N, ids: [...] } } -- the
        // week is stored alongside the ids so a stale override from a prior week (which would no
        // longer make sense once gameTimesByTeam has moved on) is ignored rather than silently
        // carried forward; see isAutoLockOverridden below.
        autoLockOverridesMap: readJSON(KEYS.mls.autolockOverridesMap, {}),
        manualStartersMap: readJSON(KEYS.mls.manualStarters, {}),
        manualBenchMap: readJSON(KEYS.mls.manualBench, {}),
        // leagueId -> which rankings that league's saved lineup was built from (see
        // getLeagueRankingsStamp). Each saved player carries the posRank/flexRank it was
        // optimized with, so a lineup saved before new rankings were assigned kept showing
        // "Unranked" in every league except the one the upload happened in. optimizeLineup
        // compares against this and recomputes a stale lineup instead of just re-showing it.
        lineupRankingsStamps: readJSON(KEYS.mls.lineupRankingsStamps, {}),
        swapSourceId: null,
        touchStartX: 0,
        touchEndX: 0,
        // Not persisted -- refreshed once per page load from Sleeper's state endpoint (see
        // refreshCurrentNflWeek() below). Starts null and stays null if that fetch fails or
        // hasn't resolved yet; every consumer below treats null as "unknown" and simply skips
        // bye-week detection rather than guessing, so a slow/failed fetch degrades to the old
        // (bye-unaware) behavior instead of showing wrong information.
        currentNflWeek: null,
        // The week whose results the Week Recap shows (the Scoreboard tab, the Dashboard's line, the Lineup strip):
        // Sleeper's display_week, which stays on last week until Wednesday, when waivers run (owner: a recap should
        // last through Tuesday). currentNflWeek moves on as soon as Monday night's game ends. Everything else (lineups,
        // projections, kickoffs) follows currentNflWeek. Falls back to currentNflWeek.
        recapNflWeek: null,
        // Not persisted -- team -> ISO kickoff timestamp for the current week, refreshed from
        // Sleeper's scores endpoint (see refreshGameTimes() below) once currentNflWeek is
        // known. Starts empty and stays empty if the fetch fails; every consumer treats a
        // missing entry as "unknown kickoff" and skips FLEX-kickoff reordering / the kickoff
        // badge for that player rather than guessing.
        gameTimesByTeam: savedAtLoad ? savedAtLoad.times : {},
        // The week the saved times above are for (F29), or null once the live ones have replaced them (or none were saved).
        savedKickoffsWeek: savedAtLoad ? savedAtLoad.week : null,
        // Which week gameTimesByTeam was last successfully fetched for, so a stale cache from
        // an earlier week doesn't silently get reused if currentNflWeek changes mid-session.
        gameTimesFetchedForWeek: null,
        // Not persisted -- team -> { opp, home, state } for the current week, from the same scores
        // response as gameTimesByTeam. state is 'pre' | 'in' | 'post'; 'post'
        // is the only thing that counts as a finished game (kickoff having passed doesn't). Empty
        // whenever gameTimesByTeam is; consumers treat a missing entry as unknown.
        gamesByTeam: {},
        // Epoch ms of the last scoreboard fetch attempt (success or not), so a game-in-progress
        // refresh (see gameStatusMayBeStale) can't fire on every single re-render.
        gameTimesFetchedAt: 0,
        // Not persisted -- the season Sleeper's state endpoint reported alongside currentNflWeek.
        // Needed to build the projections URL; null until refreshCurrentNflWeek resolves.
        currentNflSeason: null,
        currentSeasonType: null, // Sleeper's season_type: 'pre' | 'regular' | 'post' | 'off'
        // Not persisted -- Sleeper's weekly projections for the Lineup tab's per-player display.
        // data is { playerId: { pts_ppr, ... } } or null if never fetched; week guards against a
        // stale week's numbers being shown after currentNflWeek moves on.
        lineupProjections: { week: null, data: null, fetchedAt: 0 },
        // Not persisted -- the week whose projections last failed to load (projectionsMissing, lineup/gameInfo.js; F50).
        projectionsFailedWeek: null,
        // Not persisted -- leagueIds whose lineup optimizeLineup computed this session before
        // lineupProjections had loaded, i.e. without the FLEX projection fallback (see
        // pickFlexStarter). refreshLineupStats re-optimizes such a league once projections
        // arrive, so a lineup built from a sync that beat the projections fetch doesn't keep a
        // posRank-only FLEX pick. Starts empty on page load: a saved lineup from an earlier
        // visit is left as-is, same as any other saved lineup.
        projectionlessLineups: new Set(),
        // Not persisted -- the Dashboard's "lineups need you" box after its ✕ (render/dashboard.js,
        // improvements S11): the leagues it listed then, as a Set of keys. It stays hidden for the session
        // until a league it didn't list needs you; null (shown) after Optimize All or Sync All.
        lineupNeedsDismissed: null,
        // Whether the Lineup tab's "This lineup needs you" box is folded to its title line (lineup/gameInfo.js,
        // improvements S11 round 6). Remembered, like the Best Available card's.
        lineupNeedsCollapsed: localStorage.getItem(KEYS.mls.lineupNeedsCollapsed) === '1',
        // Not persisted -- leagueId ->{ week, matchups, points, fetchedAt, finalTeams }: Sleeper's matchups
        // response for the week and this roster's players_points from it. finalTeams records which teams' games
        // were final when it was fetched, so a game finishing afterwards forces a refetch. Shared by the Lineup
        // tab and the Dashboard's This week card since improvements S21 (storeLeagueMatchups, lineup/gameInfo.js).
        lineupActualPoints: {},
        lineupStatsRefreshing: false,
        // Not persisted -- undo/redo history for lineup edits (swaps, lock toggles, and
        // optimizer re-runs), per league. Deliberately session-only rather than saved to
        // localStorage: this is "undo my last few clicks," not part of the lineup itself,
        // and most users' mental model of undo (browser, text editors, etc.) is that it
        // doesn't survive closing the tab. Capped at MAX_UNDO_STACK_SIZE entries per league
        // (see pushLineupUndoSnapshot) since a long session could otherwise accumulate an
        // unbounded number of small snapshots.
        lineupUndoStackMap: {},
        lineupRedoStackMap: {}
    };

// --- LINEUP OPTIMIZER SETTINGS (FLEX Kickoff Optimization) ---
// Re-runs the optimizer (non-manual, so it won't push an undo snapshot or show a toast) so
// toggling this reflects immediately in whatever lineup is currently on screen, rather than
// waiting for the next sync or manual "Optimize" click.
export const updateLineupSetting = function(key, value) {
    State.lineupSettings[key] = value;
    saveSetting(KEYS.mls.lineupSettings, JSON.stringify(State.lineupSettings));
    applyLineupSettingsToUI();
    if (State.manualStartersMap[State.activeLeagueId]) {
        optimizeLineup(false);
    }
};

export function applyLineupSettingsToUI() {
    const toggleEl = document.getElementById('flexKickoffOptimizationToggle');
    if (toggleEl) toggleEl.checked = !!State.lineupSettings.flexKickoffOptimization;
}

    const MAX_UNDO_STACK_SIZE = 20;

    // Deep-copies the current lineup-relevant state for one league (starters, bench, and the
    // manual lock list) into a plain snapshot object, suitable for pushing onto the undo/redo
    // stacks below. JSON round-trip is fine here -- everything in these three structures is
    // plain data (no functions, dates, etc), and the arrays involved are small (one roster's
    // worth of players), so the cost of this is negligible even called on every lineup edit.
    function snapshotLineupState(leagueId) {
        return {
            starters: JSON.parse(JSON.stringify(State.manualStartersMap[leagueId] || [])),
            bench: JSON.parse(JSON.stringify(State.manualBenchMap[leagueId] || [])),
            locks: JSON.parse(JSON.stringify(State.lockedPlayersMap[leagueId] || [])),
            dontStart: JSON.parse(JSON.stringify(State.dontStartMap[leagueId] || []))
        };
    }

    function restoreLineupState(leagueId, snapshot) {
        State.manualStartersMap[leagueId] = snapshot.starters;
        State.manualBenchMap[leagueId] = snapshot.bench;
        State.lockedPlayersMap[leagueId] = snapshot.locks;
        State.dontStartMap[leagueId] = snapshot.dontStart || [];
        saveLineupsAnd(['locksMap', 'dontStartMap']);
    }

    // Called at the start of every lineup-mutating action (swap, lock toggle, unlock-all,
    // optimizer re-run) with a snapshot of the state as it was JUST BEFORE that action, so
    // Ctrl+Z has something to restore. Making a new edit always clears the redo stack -- the
    // same convention as every other undo/redo system: redo only makes sense for undos you
    // haven't since invalidated by doing something new.
    export function pushLineupUndoSnapshot(leagueId) {
        if (!leagueId) return;
        if (!State.lineupUndoStackMap[leagueId]) State.lineupUndoStackMap[leagueId] = [];
        State.lineupUndoStackMap[leagueId].push(snapshotLineupState(leagueId));
        if (State.lineupUndoStackMap[leagueId].length > MAX_UNDO_STACK_SIZE) {
            State.lineupUndoStackMap[leagueId].shift();
        }
        State.lineupRedoStackMap[leagueId] = [];
    }

    export const undoLineupChange = function() {
        const leagueId = State.activeLeagueId;
        const undoStack = State.lineupUndoStackMap[leagueId];
        if (!leagueId || !undoStack || undoStack.length === 0) return;

        if (!State.lineupRedoStackMap[leagueId]) State.lineupRedoStackMap[leagueId] = [];
        State.lineupRedoStackMap[leagueId].push(snapshotLineupState(leagueId));

        restoreLineupState(leagueId, undoStack.pop());
        renderLineupUI();
        showToast("Undid last lineup change");
    };

    export const redoLineupChange = function() {
        const leagueId = State.activeLeagueId;
        const redoStack = State.lineupRedoStackMap[leagueId];
        if (!leagueId || !redoStack || redoStack.length === 0) return;

        if (!State.lineupUndoStackMap[leagueId]) State.lineupUndoStackMap[leagueId] = [];
        State.lineupUndoStackMap[leagueId].push(snapshotLineupState(leagueId));

        restoreLineupState(leagueId, redoStack.pop());
        renderLineupUI();
        showToast("Redid lineup change");
    };

    // Refreshes State.currentNflWeek from Sleeper's public NFL state endpoint. Fire-and-forget:
    // called once at start-up, after the page's first paint (init.js, improvements S17), with no loading indicator and no retry, since this only
    // upgrades the lineup optimizer's bye-week awareness -- if it's slow or fails, the app works
    // exactly as it did before this existed.
    // The week the recap shows from a state answer: Sleeper's display_week while it's a real week no later than `week`
    // (it stays on last week through Tuesday), else `week`. weekWatch.js compares it, so a page left open sees it move.
    export const recapWeekOf = (data) => {
        const shown = data.display_week;
        return typeof shown === 'number' && shown >= 1 && shown <= data.week ? shown : data.week;
    };

    // `answer`: a state answer the caller already has (weekWatch.js, F24), so Sleeper isn't asked twice.
    export function refreshCurrentNflWeek(answer = null) {
        return (answer && typeof answer.week === 'number' ? Promise.resolve(answer) : getNflState())
            .then(data => {
                if (data && typeof data.week === 'number') {
                    const newWeek = State.currentNflWeek !== data.week, hadWeek = State.currentNflWeek != null;
                    State.currentNflWeek = data.week;
                    // Whether the Lineup tab's Weekly rankings are this week's goes by the week's number (improvements S80).
                    if (newWeek) updateRankingsMetaDisplay();
                    State.recapNflWeek = recapWeekOf(data);
                    State.currentNflSeason = data.league_season || data.season || null;
                    State.currentSeasonType = data.season_type || null;
                    // Last week's kickoffs and results would hold everyone in place when lineups are rebuilt for the new
                    // week (F50); this week's come from refreshGameTimes below.
                    // (Saved ones from the last visit too, F29.)
                    const oldSaved = State.savedKickoffsWeek != null && State.savedKickoffsWeek !== State.currentNflWeek;
                    if (oldSaved || (State.gameTimesFetchedForWeek != null && State.gameTimesFetchedForWeek !== State.currentNflWeek)) {
                        State.gameTimesByTeam = {};
                        State.gamesByTeam = {};
                    }
                    // A new NFL week clears last week's manual locks (improvements S11, round 5).
                    clearLocksForNewWeek(State.currentNflSeason, State.currentNflWeek);
                    // The Roster or Lineup tab may already be showing (opened from the URL hash, or
                    // synced before this answered), drawn without bye weeks: redraw it the way
                    // showTab does, so its BYE badges, "(##)" byes and the optimizer's bye
                    // avoidance appear now rather than on the next tab switch (7C follow-up).
                    const activeTab = document.querySelector('.tab-content.active');
                    if (activeTab && activeTab.id === 'lineupTab') optimizeLineup(false);
                    if (activeTab && activeTab.id === 'rosterTab') loadRosterTab();
                    // The Dashboard's Best Available card clears last week's dismissed players
                    // (improvements S5), so it redraws once the week is known.
                    if (activeTab && activeTab.id === 'setupTab') renderBestAvailable();
                    // The Week Recap (the Dashboard's line, the Scoreboard tab) loads for Sleeper's current week, so it
                    // waits for it (improvements S21). The Lineup tab's strip loads with the lineup's redraw above.
                    if (activeTab && (activeTab.id === 'setupTab' || activeTab.id === 'scoreboardTab')) refreshThisWeek();
                    // The Commissioner page's lineup check follows the week too (improvements S70); opened before the week was known, it
                    // draws itself once it is.
                    if (newWeek && hadWeek && activeTab && activeTab.id === 'commishTab') renderLineupCheck();
                    // Each Sleeper league's recent drops (improvements S34, round 5), read now rather than when the
                    // Dashboard draws, so Best available's Free agent / Waivers chips are usually there with its first
                    // lines (with 20 leagues they arrived 1 to 3 s after them). Cached for the visit; errors stay quiet.
                    recentDropsFor(State.leagues, State.currentNflWeek);
                    // Kickoff times saved for another week were dropped above: the cards drawn from them are drawn again.
                    if (oldSaved) {
                        State.savedKickoffsWeek = null;
                        if (activeTab && activeTab.id === 'setupTab') renderLeagueCards();
                    }
                    // Kickoff times are keyed by week, so we can't fetch them until we know
                    // which week we're on -- chain it here rather than firing both requests
                    // independently at page load.
                    refreshGameTimes();
                    // The Dashboard's cards read the saved lineups: rebuilt for the new week once its projections are in (F50).
                    if (activeTab && activeTab.id === 'setupTab') redrawForNewWeek();
                    // Early Games follows the NFL week: last week's teams clear (improvements S50).
                    noteEarlyWeek();
                }
            })
            .catch(() => { /* leave State.currentNflWeek as null; see comment above */ });
    }

    // Refreshes State.gameTimesByTeam (team -> ISO kickoff timestamp) for the current NFL week
    // from Sleeper's scores (js/mls/scores.js; the scores feed was dropped in improvements Q1). Like refreshCurrentNflWeek above, this is
    // fire-and-forget with no loading indicator and no retry: it only powers the FLEX-kickoff
    // optimizer and the kickoff badge, both of which degrade gracefully (no reordering, no
    // badge) if this never resolves. Both are unofficial/undocumented endpoints --
    // like the Sleeper endpoints elsewhere in this app, it could change shape or start
    // rate-limiting without notice, which is exactly why every consumer treats a missing team
    // entry as "unknown" instead of assuming success.
    // Returns the underlying fetch promise (rather than truly firing-and-forgetting) so a
    // caller that specifically needs kickoff data to be current -- like runMatchupSim's
    // actual-score check below -- can await it; existing fire-and-forget callers are
    // unaffected since they simply don't await the return value.
    // Calls made while a fetch for the same week is on its way share it (Optimize All, Sync All and the Dashboard's
    // best available all wait for it now; S12).
    let gameTimesInFlight = null;

    export function refreshGameTimes() {
        const week = State.currentNflWeek;
        if (week == null) return Promise.resolve();
        if (State.gameTimesFetchedForWeek === week && Object.keys(State.gameTimesByTeam).length > 0 && !gameStatusMayBeStale()) return Promise.resolve();
        if (gameTimesInFlight && gameTimesInFlight.week === week) return gameTimesInFlight.promise;

        State.gameTimesFetchedAt = Date.now();
        // mdsFetch rather than a bare fetch: a stalled request would otherwise leave this
        // promise pending forever, which matters beyond the fire-and-forget callers -- runMatchupSim
        // awaits this one before deciding whether to use a player's live score, so a hang here
        // would stall the whole simulation rather than just skip a kickoff badge.
        const promise = fetchSleeperScores(week, State.currentNflSeason)
            .then(parsed => {
                if (!parsed) return;
                const { map, games } = parsed;
                const weekMoved = State.gameTimesFetchedForWeek != null && State.gameTimesFetchedForWeek !== week;
                State.gameTimesByTeam = map;
                State.gamesByTeam = games;
                State.gameTimesFetchedForWeek = week;
                State.savedKickoffsWeek = null;
                // Saved for the next visit's first render (F29).
                try { localStorage.setItem(KEYS.mls.kickoffs, JSON.stringify({ season: State.currentNflSeason, week, times: map })); } catch (e) { /* storage blocked */ }
                // Early Games fills in from these kickoffs (improvements S50).
                noteEarlyKickoffs();
                // A page left open across the week change (F24): the starter alert was waiting on last week's games, so it plans
                // from this week's kickoffs now (not on a first load or a same-week refresh, which would re-run a due check).
                if (weekMoved) planStarterAlerts();

                // If the person is already looking at the lineup tab, refresh it so kickoff
                // badges and FLEX ordering reflect the newly-arrived data without requiring a
                // manual re-optimize.
                const activeTab = document.querySelector('.tab-content.active');
                if (activeTab && activeTab.id === 'lineupTab') {
                    optimizeLineup(false);
                }
                if (activeTab && activeTab.id === 'commishTab') renderLineupCheck(); // these say whether the week is over (S70)
                // The Dashboard's to-dos and its "N lineups need you" leave out players whose game has started (F29):
                // drawn before these arrived, they're drawn again.
                if (activeTab && activeTab.id === 'setupTab') renderLeagueCards();
                else refreshLeaguePanel();
            })
            .catch(() => { /* leave State.gameTimesByTeam as {}; see comment above */ })
            .finally(() => { if (gameTimesInFlight && gameTimesInFlight.promise === promise) gameTimesInFlight = null; });
        gameTimesInFlight = { week, promise };
        return promise;
    }
