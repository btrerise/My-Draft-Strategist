// Moved from js/mls/legacy.js in refactor chunk 3E: the Lineup tab part of RENDERERS. Locks, swaps, the
// optimizer (optimizeLineup) and the lineup renderer (renderLineupUI).
import { playerNameHTML } from '../../shared/ui/playerCard.js';
import { inHiddenTab, isShown } from '../../shared/ui/hiddenTabs.js';
import { placeTips } from '../tips.js';
import { escapeHtml } from '../../shared/html.js';
import { seasonSetFor } from '../rankings/season.js';
import { SLOT_POSITIONS, slotDisplayName, tierTag } from '../constants.js';
import { getByeWeek } from '../../shared/data/byes.js';
import { pushLineupUndoSnapshot, refreshGameTimes, State, undoLineupChange } from '../state.js';
import { isUnavailableThisWeek, rankingIndex, renderHTMLInto, getActiveLeague } from '../helpers.js';
import { saveEntries, saveLineups, saveLineupsAnd, saveParts, saveQuietly } from '../save.js';
import { ensureHeadshotNameIndex, playerHeadshotHTML } from '../lineup/headshots.js';
import { earlySwapNeeds, isEarlyPlayer } from '../lineup/earlyGames.js';
import { optimizeFlexKickoffOrder } from '../lineup/kickoffOrder.js';
import { pickForSlot } from '../lineup/flexChoice.js';
import { lineupAutoSubs, lineupPointsHTML, lineupRestKind, maybeAutoSubTip } from '../week/thisWeek.js';
import { renderPastLineup } from '../week/pastLineup.js';
import { getByeBadgeHTML, getGameInfoHTML, getInjuryBadgeHTML, getIrSlotBadgeHTML, getLineupNeedsHTML, getLineupProjection, getNextLockCountdownHTML, getPlayerPointsHTML, getValidSleeperStarterIds, projectionsMissing, cannotStartFor, hasKickedOff, isDontStart, kickoffFreeze, ensureLineupProjections, lineupBuiltBeforeKickoff, lineupProjectionsLoaded, noteLineupOptimized, refreshLineupStats } from '../lineup/gameInfo.js';
import { activeSeasonRankings, getLeagueRankingsStamp, renderLeagueManager, syncActiveLeague } from '../leagues/sync.js';
import { newSeasonAnswer, pendingRenewals } from '../leagues/renewal.js';
import { isSleeperLeague } from '../leagues/lastSynced.js';
import { leagueSeason } from '../../shared/titles.js';
import { rankMoveChip } from '../rankings/moveChips.js';
import { autoSubBadgeMarkup, autoSubForMarkup, DONT_START_PATH, leadLockMarkup, rankBadgeParts, rowMoreMarkup, sleeperLineupBadgeMarkup } from '../badges.js';
import { displayRanksFor, leagueRankDisplayIndex } from '../rankings/displayRanks.js';
import { KEYS } from '../../shared/storage/keys.js';
import { showToast } from '../../shared/ui/toast.js';
import { setupState, welcomeListHTML } from '../setupState.js';
import { isManualLeague } from '../leagues/manualInjuries.js';
import { showConfirm } from '../../shared/ui/confirm.js';
import { refreshLeaguePanel, refreshThisWeek } from '../main.js';


    // Core lock/unlock mechanics shared by toggleLock (the manual lock icon) and the
    // keep-swaps-sticky logic in initiateSwap below. Updates both the lock list (this NFL week's; see
    // clearLocksForNewWeek)
    // AND each player object's isLocked flag directly in the starters/bench arrays, since
    // renderLineupUI reads that flag off the object rather than re-checking the list. Returns
    // the player's name (for callers that want to reference it, e.g. in a toast).
    function setPlayerLockState(playerId, isLocked) {
        if (!State.activeLeagueId) return null;
        // One state per player: locking him ends a Don't start mark (the newer choice wins; improvements S56).
        if (isLocked && isDontStart(State.activeLeagueId, playerId)) writeDontStart(playerId, false);
        let locks = State.lockedPlayersMap[State.activeLeagueId] || [];
        let idx = locks.indexOf(playerId);
        if (isLocked && idx === -1) locks.push(playerId);
        else if (!isLocked && idx !== -1) locks.splice(idx, 1);
        State.lockedPlayersMap[State.activeLeagueId] = locks;
        // The first lock in a browser records this NFL week, so a new week clears it (clearLocksForNewWeek).
        const stamp = locksWeekStamp(State.currentNflSeason, State.currentNflWeek);
        if (isLocked && stamp) {
            try { if (localStorage.getItem(KEYS.mls.locksWeek) === null) localStorage.setItem(KEYS.mls.locksWeek, stamp); } catch (e) { /* storage blocked: the lock still works this visit */ }
        }

        let starters = State.manualStartersMap[State.activeLeagueId] || [];
        let bench = State.manualBenchMap[State.activeLeagueId] || [];
        let playerName = null;
        starters.forEach(s => {
            if (s.player && s.player.id === playerId) { s.player.isLocked = isLocked; playerName = s.player.name; }
        });
        bench.forEach(p => {
            if (p.id === playerId) { p.isLocked = isLocked; playerName = p.name; }
        });
        State.manualStartersMap[State.activeLeagueId] = starters;
        State.manualBenchMap[State.activeLeagueId] = bench;
        // Saved with the lock list, so a reload shows the padlock and LOCKED badge as you left them (it used to
        // save the list only: after a reload the row read unlocked until the next recompute, while the "lineups need
        // you" boxes, which read the list, said "you locked him in"; improvements S11 round 6).
        saveLineupsAnd(['locksMap']);
        return playerName;
    }

    // Don't start (improvements S56): a player you keep on the bench, this NFL week, without locking everyone who'd start
    // in his place. Stored per league (KEYS.mls.dontStartMap), cleared with the locks (clearLocksForNewWeek). Writes the
    // list and the flag on his saved row; the lineup is rebuilt by setPlayerMark.
    function writeDontStart(playerId, on) {
        const leagueId = State.activeLeagueId;
        if (!leagueId) return;
        const list = (State.dontStartMap[leagueId] || []).filter(id => id !== playerId);
        if (on) list.push(playerId);
        State.dontStartMap[leagueId] = list;
        // The first mark in a browser records this NFL week, as the first lock does.
        const stamp = locksWeekStamp(State.currentNflSeason, State.currentNflWeek);
        if (on && stamp) {
            try { if (localStorage.getItem(KEYS.mls.locksWeek) === null) localStorage.setItem(KEYS.mls.locksWeek, stamp); } catch (e) { /* storage blocked: the mark still works this visit */ }
        }
        (State.manualStartersMap[leagueId] || []).forEach(s => { if (s.player && s.player.id === playerId) s.player.dontStart = on; });
        (State.manualBenchMap[leagueId] || []).forEach(p => { if (p.id === playerId) p.dontStart = on; });
        saveLineupsAnd(['dontStartMap']);
    }

    // A player on the saved lineup, starter or bench.
    function savedPlayer(playerId) {
        const leagueId = State.activeLeagueId;
        const s = (State.manualStartersMap[leagueId] || []).find(x => x.player && x.player.id === playerId);
        return s ? s.player : (State.manualBenchMap[leagueId] || []).find(p => p.id === playerId) || null;
    }

    // A player you marked Don't start but who's no longer on the roster (dropped, traded, a sync) loses the mark.
    function pruneDontStart(league) {
        const list = State.dontStartMap[league.leagueId];
        if (!list || list.length === 0) return;
        const ids = new Set((league.roster || []).map(p => p.id));
        const kept = list.filter(id => ids.has(id));
        if (kept.length === list.length) return;
        State.dontStartMap[league.leagueId] = kept;
        saveParts(['dontStartMap'], { auto: true });
    }

    // The three states a player can be in, one at a time (improvements S56): 'off', 'on' (locked) or 'dont' (Don't start).
    export const markOf = (leagueId, playerId) => isDontStart(leagueId, playerId) ? 'dont'
        : (State.lockedPlayersMap[leagueId] || []).includes(playerId) ? 'on' : 'off';

    // Puts a player in one of them, with one Undo step. Don't start (and letting a benched one start again) rebuilds the
    // lineup, since his slot goes to the next best (or he comes back); a lock or unlock only redraws.
    export const setPlayerMark = function(playerId, mark) {
        const leagueId = State.activeLeagueId;
        if (!leagueId) return;
        const before = markOf(leagueId, playerId);
        if (before === mark) return;
        const name = (savedPlayer(playerId) || {}).name || 'Player';
        pushLineupUndoSnapshot(leagueId);
        if (mark === 'dont') {
            const startedBefore = new Set((State.manualStartersMap[leagueId] || []).filter(s => s.player).map(s => s.player.id));
            const slotBefore = ((State.manualStartersMap[leagueId] || []).find(s => s.player && s.player.id === playerId) || {}).slot;
            setPlayerLockState(playerId, false);
            writeDontStart(playerId, true);
            optimizeLineup(true);
            // Says who took his place, so there's no scrolling up to check. Undo right where you are: only while nothing
            // else has changed the lineup since (the stack's depth is the same).
            const depth = (State.lineupUndoStackMap[leagueId] || []).length;
            const showSlot = (slot) => slotDisplayName(String(slot).replace(/[0-9]/g, ''));
            const moved = (State.manualStartersMap[leagueId] || []).filter(s => s.player && !startedBefore.has(s.player.id));
            const who = moved.length === 1 ? ` · ${moved[0].player.name} takes ${showSlot(moved[0].slot)}`
                : moved.length > 1 ? ` · ${moved.map(s => s.player.name).join(' and ')} start instead`
                : slotBefore ? ` · nobody left to fill ${showSlot(slotBefore)}` : '';
            showToast(`${name} won't start this week${who}`, { action: { label: 'Undo', onClick: () => {
                if (State.activeLeagueId === leagueId && (State.lineupUndoStackMap[leagueId] || []).length === depth) undoLineupChange();
            } } });
            return;
        } else if (mark === 'on') {
            setPlayerLockState(playerId, true); // also ends a mark
            showToast(`${name} is locked${dontStartTip()}`);
        } else {
            if (before === 'dont') writeDontStart(playerId, false); else setPlayerLockState(playerId, false);
            showToast(before === 'dont' ? `${name} can start again` : `${name} is unlocked`);
        }
        if (before === 'dont') optimizeLineup(true); else renderLineupUI();
    };

    // Manual locks last one NFL week (owner's decision, improvements S11 round 5). A lock (or a swap, which
    // locks) says "start him this week": the "lineups need you" boxes show an injured starter you locked as
    // your call, muted, and a lock left over from August would hide a star who's Out now. So when Sleeper's
    // NFL state reports a week other than the one recorded (KEYS.mls.locksWeek), every league's manual locks
    // are cleared, the saved lineups' lock flags with them (game-time auto-locks are separate and stay), and a
    // toast says so. The first time (no week recorded yet) only records it: the app can't know when the locks
    // it finds were set, and clearing ones you set this morning would be worse than keeping old ones a few days.
    //
    // The week is recorded only once there's a lock to track (here, or when you set one: setPlayerLockState), so
    // a browser with no locks never gets the key.
    const locksWeekStamp = (season, week) => (week == null ? null : `${season || ''}-${week}`);
    // The NFL week a saved lineup was built for (improvements F50), kept at the end of its rankings stamp
    // (State.lineupRankingsStamps): "<rankings>#2026-16". Once Sleeper's week moves, last week's lineup is rebuilt, as after
    // a rankings upload. Unknown until Sleeper answers: then only the rankings part is compared.
    const withLineupWeek = (stamp) => {
        const week = locksWeekStamp(State.currentNflSeason, State.currentNflWeek);
        return week ? `${stamp}#${week}` : stamp;
    };
    const savedStampMatches = (saved, stamp) => typeof saved === 'string'
        && (State.currentNflWeek == null ? saved.replace(/#[^#|]*$/, '') === stamp : saved === withLineupWeek(stamp));
    // For the Dashboard (reoptimizeKickedOffLeagues): a league whose saved lineup is for another week.
    export const lineupFromAnotherWeek = (league) => {
        const saved = league && State.lineupRankingsStamps[league.leagueId];
        const week = locksWeekStamp(State.currentNflSeason, State.currentNflWeek);
        return !!(league && week && State.manualStartersMap[league.leagueId] && !(saved && saved.endsWith(`#${week}`)));
    };
    // For the tools that read the saved lineup without showing it (the Simulator, Auto-Find): the active league's, rebuilt
    // first if it's for another week.
    export async function ensureLineupForThisWeek() {
        if (!lineupFromAnotherWeek(getActiveLeague())) return;
        await Promise.all([ensureLineupProjections(), refreshGameTimes()]);
        if (lineupFromAnotherWeek(getActiveLeague())) optimizeLineup(false);
    }
    const countIn = (map) => Object.values(map || {}).reduce((n, ids) => n + (ids || []).length, 0);
    const lockCount = () => countIn(State.lockedPlayersMap);
    const dontStartCount = () => countIn(State.dontStartMap);

    export function clearLocksForNewWeek(season, week) {
        const stamp = locksWeekStamp(season, week);
        if (!stamp) return 0;
        let previous = null;
        try { previous = localStorage.getItem(KEYS.mls.locksWeek); } catch (e) { return 0; }
        if (previous === stamp) return 0;
        const locks = lockCount(), marks = dontStartCount();
        const cleared = locks + marks;
        if (previous === null) {
            if (cleared > 0) saveQuietly(KEYS.mls.locksWeek, stamp);
            return 0;
        }
        if (cleared === 0) { saveQuietly(KEYS.mls.locksWeek, stamp); return 0; }
        State.lockedPlayersMap = {};
        // Don't start marks last the same week. A league that had one is rebuilt when next shown: his slot may be his again.
        if (marks > 0) {
            Object.keys(State.dontStartMap).filter(id => (State.dontStartMap[id] || []).length > 0).forEach(id => { delete State.lineupRankingsStamps[id]; });
            State.dontStartMap = {};
        }
        const unflag = (p) => { if (p && p.isLocked && !p.autoLocked) p.isLocked = false; if (p && p.dontStart) p.dontStart = false; };
        Object.values(State.manualStartersMap || {}).forEach(starters => (starters || []).forEach(s => unflag(s && s.player)));
        Object.values(State.manualBenchMap || {}).forEach(bench => (bench || []).forEach(unflag));
        // The week is recorded with the cleared lists, never before them: old locks would then stay all week. The lineups
        // are saved apart, since they're the part that may not fit.
        saveEntries([[KEYS.mls.locksMap, JSON.stringify(State.lockedPlayersMap)], [KEYS.mls.dontStartMap, JSON.stringify(State.dontStartMap)], [KEYS.mls.locksWeek, stamp]], { auto: true });
        saveLineups({ auto: true });
        const said = [locks > 0 ? `${locks} lock${locks === 1 ? '' : 's'}` : '', marks > 0 ? `${marks} Don't start mark${marks === 1 ? '' : 's'}` : ''].filter(Boolean).join(' and ');
        showToast(`New NFL week: cleared ${said} from last week.`);
        return cleared;
    }

    // The first lock in a browser adds a line to its toast on how to mark Don't start, once (improvements S56): nothing on a
    // starter's row says it's there. The key is only the "shown" flag; a blocked storage shows it each visit.
    function dontStartTip() {
        try {
            if (localStorage.getItem(KEYS.mls.dontStartHint) === '1') return '';
            localStorage.setItem(KEYS.mls.dontStartHint, '1');
        } catch (e) { /* storage blocked */ }
        return window.matchMedia && window.matchMedia('(pointer: coarse)').matches
            ? "\nTip: press and hold a player's photo to mark Don't start."
            : "\nTip: right-click a lock to mark Don't start.";
    }

    // The lead icon's tap: lock or unlock him, as it always was; on a Don't start player, let him start (improvements
    // S56). Don't start itself is a press and hold (touch) or a right-click / menu key (dontStartGesture, below), or a
    // button in his card: a tap that moves a player out of the lineup was too easy to do by accident (owner).
    export const toggleLock = function(playerId) {
        if (!State.activeLeagueId) return;
        if (Date.now() < longPressedAt + 700) return; // the click that ends a press and hold
        setPlayerMark(playerId, markOf(State.activeLeagueId, playerId) === 'off' ? 'on' : 'off');
    };

    // Press and hold (touch, pen; 500 ms) or right-click / menu key on a lock control marks Don't start. Wired in main.js,
    // one table per event type on the page's container (delegate), all for data-action="toggleLock".
    let longPressedAt = 0;
    let pressTimer = null;
    const endPress = () => { if (pressTimer) { clearTimeout(pressTimer); pressTimer = null; } };
    export const dontStartGesture = {
        press(e, el) {
            endPress();
            if (e.pointerType === 'mouse') return; // a mouse right-clicks instead
            const id = el.dataset.id;
            pressTimer = setTimeout(() => { pressTimer = null; longPressedAt = Date.now(); setPlayerMark(id, 'dont'); }, 500);
        },
        release: endPress,
        menu(e, el) {
            e.preventDefault(); // no browser menu over a lock control
            endPress();
            setPlayerMark(el.dataset.id, 'dont');
        },
    };

    // True if the person has explicitly overridden auto-lock for this player this week (see
    // window.overrideAutoLock below). Scoped to the current week -- an override from a prior
    // week is stale (that week's kickoff data no longer applies) and is ignored here rather than
    // needing to be manually cleaned up.
    export function isAutoLockOverridden(leagueId, playerId) {
        let entry = State.autoLockOverridesMap[leagueId];
        if (!entry || entry.week !== State.currentNflWeek) return false;
        return entry.ids.includes(playerId);
    }

    // The failsafe for auto-lock (see optimizeLineup): if gameTimesByTeam or Sleeper's synced
    // starters ever get a specific player wrong -- a postponed/rescheduled game, a stale sync,
    // etc -- this lets the person pull that ONE player back into normal (unlocked) territory so
    // the optimizer will freely reconsider them again, without touching anything else about the
    // lineup or affecting the season-long manual lock list.
    export const overrideAutoLock = async function(playerId) {
        if (!State.activeLeagueId) return;
        let starters = State.manualStartersMap[State.activeLeagueId] || [];
        let bench = State.manualBenchMap[State.activeLeagueId] || [];
        let found = starters.find(s => s.player && s.player.id === playerId);
        let playerName = found ? found.player.name : (bench.find(p => p.id === playerId) || {}).name || 'this player';

        if (!await showConfirm("Their game shows as already started. Only override this if that's wrong; doing so lets the optimizer freely move or bench them again.", { title: `Override the auto-lock on ${playerName}?`, confirmText: 'Override lock' })) return;

        pushLineupUndoSnapshot(State.activeLeagueId);
        let entry = State.autoLockOverridesMap[State.activeLeagueId];
        if (!entry || entry.week !== State.currentNflWeek) entry = { week: State.currentNflWeek, ids: [] };
        if (!entry.ids.includes(playerId)) entry.ids.push(playerId);
        State.autoLockOverridesMap[State.activeLeagueId] = entry;
        saveParts(['autolockOverridesMap']);

        showToast("Auto-lock removed - re-optimizing");
        optimizeLineup(true);
    };

    // Bulk-clears the season-long MANUAL lock list for the active league only -- deliberately
    // does not touch auto-locks (see optimizeLineup/overrideAutoLock above): a player whose game
    // has genuinely already kicked off should stay pinned even after this, since un-pinning them
    // would let the optimizer bench or reshuffle someone who's already locked into that outcome
    // in real life. This is for clearing out manual picks made earlier in the season/week, not
    // for correcting auto-lock mistakes -- overrideAutoLock (the per-player control on an
    // auto-locked row) is the right tool for that instead.
    export const unlockAllPlayers = async function() {
        if (!State.activeLeagueId) return;
        let locks = State.lockedPlayersMap[State.activeLeagueId] || [];
        if (locks.length === 0) return;
        if (!await showConfirm(`This clears all ${locks.length} manual lock${locks.length === 1 ? '' : 's'} in this league. Players auto-locked because their game already started stay locked.`, { title: 'Unlock all locked players?', confirmText: 'Unlock all' })) return;

        pushLineupUndoSnapshot(State.activeLeagueId);
        State.lockedPlayersMap[State.activeLeagueId] = [];
        saveParts(['locksMap']);

        showToast("All manual locks cleared - re-optimizing");
        optimizeLineup(true);
    };

    // True if `pos` is allowed to occupy a slot of type `slotType` (a key of SLOT_POSITIONS in
    // constants.js -- i.e. a starter slot label with its trailing number stripped, same convention
    // used everywhere else in this file). The same eligibility fillSlot()/the SFLEX loop use when
    // building the lineup in the first place, so a manual swap can never produce a slot/position
    // combination the optimizer itself would never have created.
    export function slotAcceptsPos(slotType, pos) {
        return !!(SLOT_POSITIONS[slotType] && SLOT_POSITIONS[slotType].includes(pos));
    }

    // The bench in the order fantasy apps show it: real bench depth, then players in your Sleeper IR
    // slot (isReserve, improvements S9), then the taxi squad. A stable partition, so each group keeps
    // its own order (best-ranked first after an optimize). Applied by optimizeLineup and after every
    // swap: a swap drops the outgoing player into the other's bench spot, which could otherwise leave
    // a healthy player inside the IR group.
    const benchGroup = p => (p.isTaxi ? 2 : p.isReserve ? 1 : 0);
    export function groupBench(bench) {
        return (bench || []).slice().sort((a, b) => benchGroup(a) - benchGroup(b));
    }

    export const initiateSwap = function(playerId) { // true once two players have traded places
        let done = false;
        if (State.swapSourceId === null) { State.swapSourceId = playerId; } 
        else if (State.swapSourceId === playerId) { State.swapSourceId = null; } 
        else {
            let starters = State.manualStartersMap[State.activeLeagueId] || [];
            let bench = State.manualBenchMap[State.activeLeagueId] || [];
            let p1StarterIdx = starters.findIndex(s => s.player && s.player.id === State.swapSourceId);
            let p1BenchIdx = bench.findIndex(p => p.id === State.swapSourceId);
            let p2StarterIdx = starters.findIndex(s => s.player && s.player.id === playerId);
            let p2BenchIdx = bench.findIndex(p => p.id === playerId);

            let p1Obj = (p1StarterIdx !== -1) ? starters[p1StarterIdx].player : bench[p1BenchIdx];
            let p2Obj = (p2StarterIdx !== -1) ? starters[p2StarterIdx].player : bench[p2BenchIdx];

            // Reject the swap up front if either player would land in a starter slot their
            // position doesn't fit (e.g. a bench DEF swapped into a QB slot). Bench slots have
            // no position identity of their own, so a player moving TO the bench never fails
            // this check -- only a move INTO a starter slot is constrained.
            let p1TargetSlotType = p2StarterIdx !== -1 ? starters[p2StarterIdx].slot.replace(/[0-9]/g, '') : null;
            let p2TargetSlotType = p1StarterIdx !== -1 ? starters[p1StarterIdx].slot.replace(/[0-9]/g, '') : null;
            let p1Fits = !p1TargetSlotType || slotAcceptsPos(p1TargetSlotType, p1Obj.pos);
            let p2Fits = !p2TargetSlotType || slotAcceptsPos(p2TargetSlotType, p2Obj.pos);

            if (!p1Fits || !p2Fits) {
                showToast(`Can't swap ${p1Obj.name} (${p1Obj.pos}) with ${p2Obj.name} (${p2Obj.pos}); that position doesn't fit that slot.`, { isError: true });
                State.swapSourceId = null;
                renderLineupUI();
                return false;
            }

            pushLineupUndoSnapshot(State.activeLeagueId);

            if (p1StarterIdx !== -1 && p2StarterIdx !== -1) { starters[p1StarterIdx].player = p2Obj; starters[p2StarterIdx].player = p1Obj; } 
            else if (p1StarterIdx !== -1 && p2BenchIdx !== -1) { starters[p1StarterIdx].player = p2Obj; bench[p2BenchIdx] = p1Obj; }
            else if (p1BenchIdx !== -1 && p2StarterIdx !== -1) { starters[p2StarterIdx].player = p1Obj; bench[p1BenchIdx] = p2Obj; }
            else if (p1BenchIdx !== -1 && p2BenchIdx !== -1) { bench[p1BenchIdx] = p2Obj; bench[p2BenchIdx] = p1Obj; }
            bench = groupBench(bench);

            State.manualStartersMap[State.activeLeagueId] = starters;
            State.manualBenchMap[State.activeLeagueId] = bench;
            saveLineups();

            // Keep this swap "sticky" across the next sync. optimizeLineup's full recompute
            // (forced on every Sleeper sync) only protects locked players -- without this, a
            // manual swap into (or within) the starting lineup would silently get reverted
            // back to whatever the rankings alone would have picked. Whoever ends up starting
            // gets locked; whoever ends up on the bench gets unlocked, in case they carried a
            // lock over from before this swap (otherwise their old lock would just force them
            // straight back into a starting slot on the next recompute, undoing the swap).
            let newStarterIds = new Set(starters.filter(s => s.player).map(s => s.player.id));
            [p1Obj, p2Obj].forEach(p => {
                if (p) setPlayerLockState(p.id, newStarterIds.has(p.id));
            });

            State.swapSourceId = null;
            done = true;
        }
        renderLineupUI();
        return done;
    };

    // "Swap in CeeDee Lamb" in the injured-starter warning (gameInfo.js, improvements S11): the ordinary
    // two-tap swap in one go, so it locks him in and can be undone like any swap.
    export function swapInSuggested(outId, inId) {
        State.swapSourceId = null;
        initiateSwap(inId);
        initiateSwap(outId);
    }

    // opts.batch marks a call made as one iteration of a multi-league run (optimizeAllLineups).
    // In batch mode this function computes and stores the lineup in State exactly as normal,
    // but performs neither of its two localStorage writes nor its render -- the batch caller
    // writes once and renders once after the whole loop. Each of those writes serializes the
    // ENTIRE per-league map (every league's starters, every league's bench), so doing them
    // per-iteration meant N leagues cost N full serializations of all N leagues' lineups, and
    // N full renders to display only the last one.
    // opts.background marks a forced rebuild nobody asked for (projections arrived), so a full browser is mentioned once
    // a visit rather than each time (js/mls/save.js).
    export const optimizeLineup = function(forceReset = true, isManualAction = false, opts = {}) {
        const batch = !!opts.batch;
        if (!batch) lineupRestKind(); // gray or green for the league you're on now, before its strip draws (F79)
        let league = getActiveLeague();
        const container = document.getElementById('optimalLineupContainer');
        const benchContainer = document.getElementById('benchContainer');

        if (!league || !league.roster || league.roster.length === 0) {
            // A batch iteration must not paint this empty state: State.activeLeagueId is
            // pointing at some other league mid-loop, so an empty-rostered league partway
            // through the batch would stamp "Welcome to the Lineup Optimizer" over whatever
            // the Lineup tab was legitimately showing for the league the person is actually
            // on. Nothing to compute for this league either way, so just leave.
            if (batch) return;
            // The Optimize button used to do nothing here, and say nothing (improvements F42).
            if (isManualAction) {
                const noPlayers = `This league has no players yet. ${isManualLeague(league) ? 'Add them' : 'Sync it'} on the Dashboard.`;
                showToast(league ? noPlayers : 'Please add or select a league first.', { isError: true });
            }
            if (container) {
                const setup = setupState();
                container.innerHTML = welcomeListHTML('Welcome to the Lineup Optimizer', [
                    { text: 'Sync or create a league (Dashboard)', done: setup.leagues },
                    { text: 'Upload Weekly rankings (Above, optional)', done: setup.weekly },
                    { text: "Click 'Optimize lineup'", done: false },
                ]);
            }
            if (benchContainer) benchContainer.innerHTML = `<div style="text-align:center; color: var(--text-muted); padding: 1rem; font-size: var(--type-body-m); font-style:italic;">No bench data yet.</div>`; 
            return;
        }

        // A saved lineup is only re-shown as-is if it was built from the rankings this league
        // uses now. Otherwise (a set was just assigned to this league from another league's
        // upload, the set was re-uploaded, or the lineup predates stamps) it's recomputed, the
        // same full recompute a sync does: locks and manual swaps (which lock) carry over.
        const rankingsStamp = getLeagueRankingsStamp(league);
        const savedLineupCurrent = savedStampMatches(State.lineupRankingsStamps[State.activeLeagueId], rankingsStamp);
        // A saved lineup with an empty slot is rebuilt too, in case someone can fill it now (improvements S12 round 9: a
        // bug in Best Ball saved empty slots, and Optimize All skips Best Ball, so they'd have stayed until a sync).
        const savedHasHole = (State.manualStartersMap[State.activeLeagueId] || []).some(s => s && !s.player);
        // And one saved before a kickoff that now pins someone elsewhere (improvements F7: started at 1 pm on your
        // Sleeper bench), so the lineup and its Sleeper changes name the best change still allowed.
        const savedBeforeKickoff = lineupBuiltBeforeKickoff(league);
        if (!forceReset && savedLineupCurrent && !savedHasHole && !savedBeforeKickoff && State.manualStartersMap[State.activeLeagueId] && State.manualBenchMap[State.activeLeagueId]) {
            renderLineupUI(); 
            return;
        }

        // Only the literal "Optimize Lineup" button click gets its own undo checkpoint here.
        // unlockAllPlayers/overrideAutoLock also trigger a forceReset recompute, but they push
        // their own snapshot before their own mutation, so their whole compound action undoes
        // in one step -- pushing here too would double up and only undo half of it. Sync-
        // triggered recomputes (processSleeperData's unconditional optimizeLineup(true)) are
        // deliberately excluded from undo entirely: the roster/player pool itself just changed,
        // so restoring an older lineup snapshot could silently reintroduce a player who was
        // just dropped -- that's a correctness risk undo shouldn't create.
        if (isManualAction && forceReset && State.manualStartersMap[State.activeLeagueId]) {
            pushLineupUndoSnapshot(State.activeLeagueId);
        }

        // No Weekly set: this season's rankings (a dynasty league's In-Season set, else its ROS; improvements S23).
        let activeDataSet = State.weeklyRankings.length > 0 ? State.weeklyRankings : activeSeasonRankings();
        pruneDontStart(league);
        let locks = State.lockedPlayersMap[State.activeLeagueId] || [];
        let reqs = league.reqs || { QB: 1, RB: 2, WR: 2, TE: 1, FLEX: 2, SFLEX: 0, K: 1, DEF: 1 };

        // Auto-lock: once a player's game has kicked off, their roster spot is frozen in real
        // life whether or not the person ever touches this tool again this week -- re-running
        // the optimizer (say, after a late rankings update) shouldn't be able to bench them or
        // have optimizeFlexKickoffOrder shuffle their slot. This never overrides a starter's
        // status *before* kickoff -- it only pins players who (a) have already kicked off AND
        // (b) were already established as a starter, checked against two sources: Sleeper's own
        // last-synced starting lineup (the ground truth for what actually happened in real
        // life, and the only signal available the very first time this is run in a given week)
        // and this app's own previous optimizer output (a fallback for when Sleeper starter
        // data is missing entirely). Sleeper's synced starting lineup is the ground truth for "did
        // this player actually start in real life"; the app's own prior pick only steps in when
        // there's no Sleeper starter data at all -- it must NOT be OR'd in alongside real Sleeper
        // data, or a player this app recommended starting (but who Sleeper shows on the bench)
        // gets wrongly auto-locked into the lineup the moment their game kicks off. That rule is
        // kickoffFreeze (lineup/gameInfo.js), shared with the waiver checks since improvements S12.
        // A bench player whose game has already passed is NOT auto-locked, and since S12 round 3
        // he's held out of the starter pool too: Sleeper won't let you start him now, so the
        // optimizer mustn't (before, a well-ranked one could be "started" after his game).
        // Indexed once per run rather than scanned per roster player. Matters most under
        // Optimize All, which runs this whole function once per league.
        const rankIdx = rankingIndex(activeDataSet);
        // locks is a small array (manually locked players in this league), but it's checked
        // once per roster player, so a Set costs nothing and keeps the loop body uniform.
        const lockSet = new Set(locks);

        // Bench players whose game has kicked off (kickoffFreeze 'out') and players you marked Don't start: kept out of the
        // starter pool below, by the same cannot-start rule the waiver checks use (cannotStartFor).
        const cannotStart = cannotStartFor(league.leagueId, league);
        const benchedAtKickoff = new Set();
        let scoredRoster = league.roster.map(p => {
            let rObj = rankIdx.get(p.cleanName);
            // A lock gives way to a kickoff that left him on your Sleeper bench (improvements F7, owner's choice): Sleeper
            // won't let him in now, so the lineup mustn't start him. The lock itself stays, and the lineup's box says so
            // (lockEnded in lineup/issues.js).
            const freeze = kickoffFreeze(league, p);
            // A lock and a mark never coexist (setPlayerMark), but if storage ever holds both, the mark wins.
            const held = cannotStart(p);
            const marked = isDontStart(league.leagueId, p.id) && freeze !== 'in';
            let manualLocked = lockSet.has(p.id) && freeze !== 'out' && !held;
            let autoLocked = !manualLocked && freeze === 'in';
            if (held) benchedAtKickoff.add(p.id);
            return { ...p, dontStart: marked, posRank: rObj ? rObj.posRank : 999, flexRank: rObj ? rObj.flexRank : 999, posTier: rObj ? (rObj.posTier ?? rObj.tier ?? null) : null, flexTier: rObj ? (rObj.flexTier ?? rObj.tier ?? null) : null, isLocked: manualLocked || autoLocked, autoLocked };
        });

        // Sleeper projections for the FLEX rule's cross-position step (pickFlexStarter). Kept in a local
        // Map rather than spread onto each player object, because those objects are what gets
        // saved as the lineup -- a projection baked in there would go stale while the saved
        // lineup lives on.
        const projectionsReady = lineupProjectionsLoaded();
        const projById = new Map();
        if (projectionsReady) scoredRoster.forEach(p => projById.set(p.id, getLineupProjection(p.id, league)));
        if (projectionsReady) State.projectionlessLineups.delete(State.activeLeagueId);
        else State.projectionlessLineups.add(State.activeLeagueId);

        // Who starts in a FLEX-type slot (RB/WR/TE competing across positions): pickFlexStarter
        // (lineup/flexChoice.js, improvements S12): FLEX rank first; then a ranked player over an unranked one, and
        // at one position the better position rank; projections only between positions (a TE24 isn't better than a
        // WR45, it's just a shallower list) or between unranked players.
        const projOf = (p) => (projById.has(p.id) ? projById.get(p.id) : null);

        // Taxi-squad players are held out of the starter pool entirely rather than merely
        // deprioritized the way isUnavailableThisWeek handles byes and hard-out statuses.
        // That mechanism has a deliberate last-resort fallback that will start an unavailable
        // player rather than leave a slot empty -- correct for an Out RB (you get his zero
        // either way), wrong for a taxi player, whom the platform will not let you start at
        // all. A healthy, well-ranked rookie sitting on taxi is exactly the case that fallback
        // would otherwise promote into the lineup. They rejoin the bench pool after slotting.
        let taxiPlayers = scoredRoster.filter(p => p.isTaxi);
        const playedOnBench = scoredRoster.filter(p => !p.isTaxi && benchedAtKickoff.has(p.id));
        let pool = scoredRoster.filter(p => !p.isTaxi && !benchedAtKickoff.has(p.id));
        let starters = [];

        // Who fills each slot: pickForSlot (lineup/flexChoice.js), the rule the waiver checks and the "start X
        // instead?" suggestions share (improvements S12). Strict slots by position rank, then projection with nobody ranked (F49); W/R, W/T and FLEX by
        // pickFlexStarter; SFLEX a ranked QB, else a ranked RB/WR/TE, else anyone by projection (it used to stay
        // empty when nobody left was ranked). Prefers players who are actually available this week per
        // isUnavailableThisWeek(); only falls back to an unavailable player if NO eligible one exists at all, so a
        // slot is never silently left empty just because the best option happens to be on bye -- they'll show up
        // with a clear BYE or injury badge instead of just vanishing from the lineup. (Before round 3, SFLEX's QB
        // step ran that fallback on its own, so an Out QB beat a healthy ranked WR there.)
        const fillSlot = (slotLabel, slotType) => {
            const takes = SLOT_POSITIONS[slotType] || [slotType];
            const isFlexType = takes.length > 1;
            let lockedIndex = pool.findIndex(p => p.isLocked && takes.includes(p.pos));
            if (lockedIndex !== -1) {
                const lockedPlayer = pool.splice(lockedIndex, 1)[0];
                starters.push({ slot: slotLabel, player: lockedPlayer, usedFlex: slotType === 'SFLEX' ? lockedPlayer.pos !== 'QB' : isFlexType });
                return;
            }
            let candidates = pool.filter(p => takes.includes(p.pos) && !isUnavailableThisWeek(p));
            let best = pickForSlot(slotType, candidates, projOf);
            if (!best) best = pickForSlot(slotType, pool, projOf);
            if (!best) { starters.push({ slot: slotLabel, player: null, usedFlex: isFlexType && slotType !== 'SFLEX' }); return; }
            pool.splice(pool.indexOf(best), 1);
            starters.push({ slot: slotLabel, player: best, usedFlex: slotType === 'SFLEX' ? best.pos !== 'QB' && best.flexRank !== 999 : isFlexType });
        };

        // Sleeper's restricted flex slots (W/R, W/T) before FLEX: most restrictive first, so FLEX
        // gets the best player the narrower slots couldn't take (a W/T can't use a spare RB).
        ['QB', 'RB', 'WR', 'TE', 'WRRB', 'WRTE', 'FLEX', 'SFLEX', 'K', 'DEF'].forEach(slotType => {
            for (let i = 0; i < (reqs[slotType] || 0); i++) fillSlot(`${slotType}${i+1}`, slotType);
        });

        const benchOrder = (a, b) => {
            if (a.flexRank !== 999 && b.flexRank !== 999) return a.flexRank - b.flexRank;
            if (a.flexRank !== 999 && b.flexRank === 999) return -1;
            if (a.flexRank === 999 && b.flexRank !== 999) return 1;
            return a.posRank - b.posRank;
        };
        // Bench players whose game has passed rejoin the bench, ordered with it.
        pool.push(...playedOnBench);
        pool.sort(benchOrder);

        // Taxi players land beneath the entire real bench regardless of how well they're
        // ranked -- "Bench Priorities" is a list of who you'd turn to this week, and a taxi
        // player isn't an option at any rank. Sorted among themselves by the same comparator
        // so the group still reads best-to-worst internally. Appended after the sort rather
        // than folded into the comparator so this ordering can't be undone by a future change
        // to how the bench itself is ranked.
        taxiPlayers.sort(benchOrder);
        pool.push(...taxiPlayers);
        // Players in your IR slot who didn't start sit between the bench and the taxi squad, as in
        // Sleeper (improvements S9). Who starts is unchanged: this only orders what's left.
        pool = groupBench(pool);

        // Reassign which starters sit in the strict QB/RB/WR/TE slots vs SFLEX, FLEX, W/T and W/R,
        // purely by kickoff time -- who actually starts is already decided above by rank; this
        // only relabels slots so SFLEX, then FLEX, hold the latest games. See
        // optimizeFlexKickoffOrder (js/mls/lineup/kickoffOrder.js) for why this is safe (it never
        // changes the set of starters, only slot labels). Gated by the user-facing toggle
        // (State.lineupSettings.flexKickoffOptimization, default on) -- when off, slots are left
        // exactly as fillSlot()/the SFLEX loop above assigned them.
        // Players you locked join the relabel while their game is still to come (improvements F13): a lock
        // means "start him", not "keep this slot". Whose game has started stays put: kickoffFreeze's rule, so an
        // auto-lock you overrode moves again, and Best Ball (no freeze) holds nobody.
        if (State.lineupSettings.flexKickoffOptimization) {
            optimizeFlexKickoffOrder(starters, p => {
                const iso = p.team ? State.gameTimesByTeam[p.team] : null;
                return iso ? new Date(iso).getTime() : NaN;
            }, p => kickoffFreeze(league, p) !== null);
        }

        State.manualStartersMap[State.activeLeagueId] = starters;
        State.manualBenchMap[State.activeLeagueId] = pool;
        noteLineupOptimized(league);
        State.lineupRankingsStamps[State.activeLeagueId] = withLineupWeek(rankingsStamp);

        // Batch runs defer the write (the lineups and their stamps, together) to the caller --
        // see the note on this function's signature. State above is updated either way, so a batch that somehow failed to
        // flush would lose the run, not corrupt it.
        if (!batch) {
            saveLineups({ auto: !forceReset || !!opts.background });
        }

        if (isManualAction) {
            let hasOptimizedBefore = localStorage.getItem(KEYS.mls.hasOptimized);
            if (!hasOptimizedBefore) {
                showToast("Lineup optimized! You've successfully completed the setup flow.", { duration: 6000 });
                saveQuietly(KEYS.mls.hasOptimized, 'true');
            } else {
                showToast("Optimal lineup set");
            }
        }

        // A batch iteration renders nothing: State.activeLeagueId is pointing at a league the
        // person isn't looking at, and the next iteration is about to move it again. The batch
        // caller restores the real active league and renders once at the end.
        if (!batch) renderLineupUI();
    };

    // Saved in an earlier season and not synced since this one began (F79). Before the regular season a league may not
    // be renewed yet, so a sync would find nothing newer.
    const savedLastSeason = (l) => isSleeperLeague(l) && State.currentSeasonType === 'regular'
        && leagueSeason(l) < Number(State.currentNflSeason);

    // The Sync in Optimize's messages. A renewed league asks about moving (leagues/renewalPrompt.js), and roster changes
    // and errors have their own messages; otherwise this says what the sync found.
    async function syncForNewSeason({ leagueId, name }) {
        // That league, also when you've switched to another while the message was up.
        const league = State.leagues.find(l => l.leagueId === leagueId);
        if (!league) return;
        showToast(`Syncing ${name}\u2026`);
        const result = await syncActiveLeague(league);
        if (!result || result.added?.length || result.dropped?.length || result.newlyOut?.length) return;
        if (pendingRenewals(State.leagues).some(l => l.leagueId === leagueId)) return;
        const found = newSeasonAnswer(leagueId);
        showToast(found === 'none' ? `${name} is synced. Sleeper has no new season for it yet.`
            : found === 'saved' ? `${name} is synced. Its new season is already in your leagues.`
            : `${name} is synced, but Sleeper didn\u2019t say if it has a new season. Try again in a minute.`);
    }

    // The Optimize button (F79). Gray, in a league with no game for you this week, it only says why. With last season's
    // roster it works, and says so: such a league is only gray in its old playoff weeks, where a bye would be last season's.
    export function tapOptimize() {
        const league = getActiveLeague();
        const kind = lineupRestKind();
        const old = savedLastSeason(league);
        const action = isSleeperLeague(league) ? { label: 'Sync', onClick: () => syncForNewSeason(league) } : undefined;
        if (kind === 'bye' && !old) {
            showToast('You\u2019re on a playoff bye, so there\u2019s nothing to optimize. Back next week.');
        } else if (kind) {
            showToast('Your season in this league is over. If a new one has started, sync to catch up.', { action });
        } else {
            optimizeLineup(true, true);
            if (old && league.roster?.length) showToast('This lineup uses last season\u2019s roster. Sync to catch up.', { action });
        }
    }

    // Note on the renderLeagueManager() call at the tail of optimizeLineup: it rebuilds a row
    // for EVERY league in the app, which is correct after a single interactive lineup edit (a
    // swap or a lock toggle genuinely changes that league's "matches Sleeper" status), but is
    // pure waste when many lineups are computed in a row. Batch callers (optimizeAllLineups)
    // therefore don't call this function at all per league -- see optimizeLineup's `batch`
    // option -- rather than calling it and suppressing half its work.
    // "Pos: #40 | Flex: #66" badge on each Lineup tab player. The second number depends on
    // which rankings the optimizer ran on (see optimizeLineup's activeDataSet: Weekly when
    // loaded, otherwise ROS):
    //   Weekly -- FLEX rank, RB/WR/TE only. Weekly exports carry a FLEX list.
    //   ROS    -- Overall rank, any position. ROS exports carry Overall + Positional and no
    //             FLEX list; the parser stores Overall in flexRank for those files, so the
    //             number is right but "Flex" was the wrong name for it. Same wording as the
    //             waiver cards ("ROS overall").
    //
    // Position and FLEX numbers come from `display` (js/mls/rankings/displayRanks.js, improvements F6): with
    // a single file they're re-derived per group as the Waiver Wire shows them, where the player object
    // holds the overall rank in both. The player object's own posRank / flexRank are the optimizer's inputs
    // and stay as they are. ROS's second number is the Overall rank, so it stays the raw one.
    function lineupRankBadge(p, rankedByRos, display) {
        const shown = displayRanksFor(display, p.cleanName, p);
        const cross = rankedByRos ? { rank: p.flexRank, tier: p.flexTier } : { rank: shown.flexRank, tier: shown.flexTier };
        const hasPos = shown.posRank !== 999;
        const hasCross = cross.rank !== 999;
        if (!hasPos && !hasCross) return "Unranked";
        const posStr = hasPos ? `#${shown.posRank}${tierTag(shown.posTier)}` : "-";
        const crossStr = hasCross ? `#${cross.rank}${tierTag(cross.tier)}` : "-";
        if (rankedByRos) return hasCross ? rankBadgeParts(`Pos: ${posStr}`, `Overall: ${crossStr}`) : `Pos: ${posStr}`;
        return (['QB', 'K', 'DEF'].includes(p.pos) || !hasCross) ? `Pos: ${posStr}` : rankBadgeParts(`Pos: ${posStr}`, `Flex: ${crossStr}`);
    }

    // What a phone row adds (improvements S32, owner's choices): the "+N" (or three dots) after the name that opens the
    // row's details, counting the badges a phone hides (css/mls.css, PHONE ROWS), and a class on the badge line when a
    // phone hides everything on it, so no empty line is left. Tablets and computers hide both and show every badge.
    function phoneRowParts(p, phoneHidden, phoneShown) {
        const n = phoneHidden.filter(Boolean).length;
        return {
            more: rowMoreMarkup(n),
            badgesClass: phoneShown.some(Boolean) ? '' : ' is-phone-empty',
        };
    }

    // The two halves of a two-number badge, each kept whole, so on a phone the badge splits onto two lines at the
    // "|" instead of the row cutting it off (owner's choice in improvements F6). The bar is real text, so the
    // badge still reads "Pos: #5 (T3) | Flex: #13 (T3)"; .mls-rank-parts in css/mls.css hides it at a line's start.
    // rankBadgeParts is in js/mls/badges.js since improvements S10, shared with the Guide's badge legend.

    // A split badge's box would stay as wide as the row allows (CSS can't shrink a wrapped box to its lines),
    // leaving an empty block beside the text. This marks each badge whose halves landed on two lines
    // `.is-stacked` (css/mls.css: one column, so the box fits its text). Every mark is cleared before any is
    // measured, so a badge that has room again goes back on one line. Run after each render, and when the
    // containers' width changes (rotation, a resize). Not in a hidden tab: showing it draws it again.
    export function fitRankBadges(roots) {
        const wrappers = roots.flatMap(root => (root && !inHiddenTab(root) ? [...root.querySelectorAll('.mls-rank-parts')] : []));
        wrappers.forEach(w => w.classList.remove('is-stacked'));
        wrappers.filter(w => {
            const [first, second] = w.children;
            return first && second && second.offsetTop > first.offsetTop;
        }).forEach(w => w.classList.add('is-stacked'));
    }

    // One observer for the page's lifetime; the two containers are fixed elements in lineup/index.html.
    // Height changes (stacking itself, new rows) are ignored, and the refit waits a frame so it never resizes
    // what the observer is reporting on while it reports.
    let _rankBadgeObserver = null;
    function watchRankBadgeWidths(roots) {
        if (_rankBadgeObserver || typeof ResizeObserver === 'undefined') return;
        const widths = new Map();
        _rankBadgeObserver = new ResizeObserver(entries => {
            const changed = entries.filter(e => widths.get(e.target) !== e.contentRect.width);
            changed.forEach(e => widths.set(e.target, e.contentRect.width));
            if (changed.length) requestAnimationFrame(() => fitRankBadges(roots));
        });
        roots.forEach(root => _rankBadgeObserver.observe(root));
    }

    // Keeps what you're looking at still when the lineup is drawn again (owner, improvements S32 round 2). A lock or a swap
    // adds or removes lines above the rows ("Unlock All (1)", the swap hint, a "needs you" item), and the whole lineup is
    // replaced, so the browser's own scroll anchoring has nothing to hold on to (and Safari has none): the screen jumped
    // by a line under your finger. The first row's distance from the top of the screen is kept, so every row below the
    // changed lines stays where it was. Only when that row is above the bottom of the screen (a change below what you
    // see moves nothing you see), and not while the tab is hidden.
    function lineupAnchorTop(container) {
        const first = container.querySelector('.lineup-slot');
        if (!isShown(first)) return null;
        const top = first.getBoundingClientRect().top;
        return top < window.innerHeight ? top : null;
    }
    function keepLineupAnchor(container, before) {
        if (before == null) return;
        const first = container.querySelector('.lineup-slot');
        if (!isShown(first)) return;
        const shift = first.getBoundingClientRect().top - before;
        if (Math.abs(shift) >= 1) window.scrollBy(0, shift);
    }

    // While you swap, the swap button shows an ✕ on a phone, at the ⇄'s size so the points above it don't move, and the word
    // "Cancel" on wider screens, as before (css/mls.css hides one of them). Its name stays "Cancel swap of …".
    const SWAP_CANCEL_HTML = '<span class="mls-swap-cancel-word">Cancel</span><svg class="mls-swap-cancel-x" aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>';

    // The swap snackbar (#swapSnackbar in lineup/index.html, Material 3's snackbar: a line and one action; improvements
    // S32 round 3). Shown while a swap is pending (name: the player you're swapping), hidden otherwise. Outside the
    // lineup, so Export Lineup never draws it; only while the Lineup tab shows (css/mls.css).
    function showSwapSnackbar(name) {
        const bar = document.getElementById('swapSnackbar');
        if (!bar) return;
        if (name) bar.querySelector('.mls-swap-snackbar-text').textContent = `Tap another player's \u21c4 to swap with ${name}.`;
        bar.hidden = !name;
        // For css/mls.css (room under the Lineup tab, toasts above the bar): a class, not `body:has(.mls-swap-snackbar…)`,
        // which re-checked the whole page after every change anywhere in it (improvements F25).
        document.body.classList.toggle('mls-swap-pending', !!name);
    }

    // The snackbar's Cancel (data-action="cancelSwap"): the same as tapping the ✕, and focus goes to that player's swap button.
    export function cancelSwap() {
        const id = State.swapSourceId;
        if (id === null || id === undefined) return;
        const fromBar = document.getElementById('swapSnackbar')?.contains(document.activeElement);
        initiateSwap(id);
        if (fromBar) {
            const btn = [...document.querySelectorAll('#lineupTab .swap-btn')].find(b => String(b.dataset.id) === String(id));
            if (btn) btn.focus({ preventScroll: true });
        }
    }

    // Keeps keyboard focus where you were when the lineup is drawn again (owner, improvements S32 round 6). A lock or a
    // swap replaces every row, so the button you pressed is gone and focus fell to the page: Tab started again from the
    // top. The same kind of control in the same row takes it back: your lock after locking, the ✕ / Cancel after starting a
    // swap, and after finishing one the ⇄ in the row you pressed (which now holds the other player). The visible one of
    // the row's locks (the photo's on a phone, the row's on wider screens). No scrolling.
    const FOCUS_KINDS = {
        initiateSwap: '.swap-btn',
        toggleLock: '[data-action="toggleLock"], [data-action="overrideAutoLock"]',
        overrideAutoLock: '[data-action="toggleLock"], [data-action="overrideAutoLock"]',
        openPlayerCard: '.player-name-btn',
    };
    function lineupFocusSpot(roots) {
        const el = document.activeElement;
        const kind = el && el.dataset ? FOCUS_KINDS[el.dataset.action] : null;
        const rowEl = kind && el.closest('.lineup-slot');
        const root = rowEl && roots.find(r => r && r.contains(rowEl));
        if (!root) return null;
        return { root, index: [...root.querySelectorAll('.lineup-slot')].indexOf(rowEl), kind };
    }
    function restoreLineupFocus(spot) {
        if (!spot || (document.activeElement && document.activeElement !== document.body)) return;
        const rowEl = spot.root.querySelectorAll('.lineup-slot')[spot.index];
        const target = rowEl && [...rowEl.querySelectorAll(spot.kind)].find(isShown);
        if (target) target.focus({ preventScroll: true });
    }

    // Lineup settings (S41 round 5): the gear by "Optimal Lineup" opens and closes them, under the buttons. They were a
    // folded bar of their own above the lineup, which pushed the first row down on a phone.
    export function toggleLineupSettings() {
        const d = document.getElementById('lineupSettings');
        const btn = document.getElementById('lineupSettingsBtn');
        if (!d) return;
        d.open = !d.open;
        if (btn) btn.setAttribute('aria-expanded', d.open ? 'true' : 'false');
        if (d.open) d.querySelector('input, select, button')?.focus({ preventScroll: true });
    }

    export function renderLineupUI() {
        const container = document.getElementById('optimalLineupContainer');
        const benchContainer = document.getElementById('benchContainer');
        if (!container || !benchContainer) return;

        let league = getActiveLeague();
        let starters = State.manualStartersMap[State.activeLeagueId] || [];
        let benchPool = State.manualBenchMap[State.activeLeagueId] || [];
        let validSleeperStarters = getValidSleeperStarterIds(league);
        let optimizedStarterIds = starters.filter(s => s.player).map(s => s.player.id);
        // The season-long manual lock list -- used only to distinguish "manually locked" from
        // "auto-locked because the game already started" so the right lock control renders (see
        // lockControl below). Written via setPlayerLockState, by toggleLock (the lock icon) and
        // by initiateSwap (keeping a manual swap sticky across the next full recompute).
        let locksList = State.lockedPlayersMap[State.activeLeagueId] || [];
        // Mirrors optimizeLineup's activeDataSet choice, so the badges name the numbers the
        // lineup was actually built from.
        const seasonRankings = activeSeasonRankings();
        const rankedByRos = State.weeklyRankings.length === 0 && seasonRankings.length > 0;
        // Display position / FLEX ranks for those same rankings, built once per render (improvements F6).
        const rankDisplay = leagueRankDisplayIndex(league, rankedByRos ? seasonRankings : State.weeklyRankings, renderLineupUI);

        // The week this lineup is for: on recap days the matchup strip above still shows the week that ended (F50).
        const weekEl = document.getElementById('lineupWeekLabel');
        if (weekEl) weekEl.textContent = State.currentNflWeek >= 1 ? ` \u00b7 Week ${State.currentNflWeek}` : '';

        let html = "";
        // A dynasty league with an In-Season set and no Weekly set (improvements S23, round 6): the ranks below are
        // the In-Season set's, while the Roster tab's rows show the dynasty set's, so say which. Left out of the PNG.
        const lineupSeasonSet = rankedByRos ? seasonSetFor(league, State.rankingSets.ros) : null;
        if (lineupSeasonSet) {
            html += `<div class="mls-lineup-source">Ranked by your <span class="mls-nowrap">In-Season</span> rankings (<strong>${escapeHtml(lineupSeasonSet.name)}</strong>) until you upload Weekly rankings.</div>`;
        }

        if (projectionsMissing()) {
            html += `<div class="mls-lineup-source mls-projections-note">Week ${escapeHtml(String(State.currentNflWeek))} projections aren't in from Sleeper yet. Until they are, lineups go by your rankings.</div>`;
        }

        ensureHeadshotNameIndex(league && league.roster, renderLineupUI);

        html += getNextLockCountdownHTML(starters);
        // What this lineup needs from you, in one box: injured, bye and IR-slot starters, empty slots, IR moves,
        // and the differences from your Sleeper lineup (improvements S11, round 4; it replaces the red and purple
        // warnings and the amber "Differs from Sleeper lineup" line), and a match with Sleeper in its title line.
        // Early-game swaps (improvements S50, round 4: in this box, not a banner of their own).
        const earlyNeeds = earlySwapNeeds(league);
        // Your Sleeper lineup has the same starters (S41 round 5: a check in the box's title line, not a line of its own
        // under it). With an early-game swap still to make there, it doesn't match yet (S50 round 5).
        let sleeperMatch = null;
        if (validSleeperStarters.length > 0) {
            let sleeperSet = new Set(validSleeperStarters);
            let optSet = new Set(optimizedStarterIds);
            let isMatch = sleeperSet.size === optSet.size && [...sleeperSet].every(id => optSet.has(id));
            if (isMatch) sleeperMatch = earlyNeeds && earlyNeeds.onSleeper ? 'Same starters as Sleeper' : 'Matches Sleeper';
        }
        html += getLineupNeedsHTML(starters, league, benchPool, earlyNeeds, sleeperMatch);

        // Only shown when there's actually something to clear -- avoids a dead/no-op button
        // taking up space on the common case where nobody has manually locked anyone.
        if (locksList.length > 0) {
            html += `<div class="mb-3 text-center"><button class="mls-btn-sm btn-secondary" style="font-size: var(--type-body-s); padding: 4px 10px;" data-action="unlockAllPlayers" title="Clears your manual locks in this league only - does not affect players auto-locked because their game already started. Locks also clear on their own when a new NFL week starts.">Unlock all (${locksList.length})</button></div>`;
        }

        // While a swap is pending, the source player's row gets an amber highlight and a snackbar at the bottom of the
        // screen says what to do next (improvements S32 round 3; it was a line above the rows, which pushed them down and
        // was off the screen when you swapped from the bench).
        let swapSourceName = null;
        if (State.swapSourceId) {
            let swapSourcePlayer = (starters.find(s => s.player && s.player.id === State.swapSourceId) || {}).player
                || benchPool.find(p => p.id === State.swapSourceId);
            swapSourceName = swapSourcePlayer ? swapSourcePlayer.name : 'this player';
        }
        showSwapSnackbar(swapSourceName);

        // A starter whose auto-sub counts (improvements S65) keeps his slot, with the sub's name and points, as a past week
        // shows it. Before that, a line names the sub and nothing else changes. Not when this lineup already starts the sub in
        // a slot of his own.
        const subOf = new Map(), subFor = new Map(), subIfSits = new Map();
        lineupAutoSubs(league).forEach(a => {
            const starter = (starters.find(s => s.player && String(s.player.id) === a.starter) || {}).player;
            const sub = benchPool.find(p => String(p.id) === a.sub);
            if (!starter || !sub) return;
            if (a.counts) { subOf.set(starter.id, sub); subFor.set(sub.id, starter); } else subIfSits.set(starter.id, sub);
        });

        starters.forEach(s => {
            let slotType = s.slot.replace(/[0-9]/g, '');

            if (s.player) {
                let p = s.player;
                const sub = subOf.get(p.id) || null;
                let lockIcon = p.isLocked 
                    ? `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="color: var(--primary-green);"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>` 
                    : `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="color: var(--text-muted); opacity: 0.6;"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 9.9-1"></path></svg>`;
                let lockClass = p.isLocked ? "locked" : "";
                if (State.swapSourceId === p.id) lockClass += " swapping";

                // Auto-locked (game already started -- see hasKickedOff/optimizeLineup) gets a
                // distinct control instead of the normal toggle button: clicking the normal
                // button would call toggleLock(), which -- since this player was never added to
                // the season-long lock list -- would actually CREATE a manual lock rather than
                // clear anything, the opposite of what tapping a "locked" icon implies. Instead
                // this calls overrideAutoLock(), the failsafe for when the underlying kickoff/
                // Sleeper data turns out to be wrong about this specific player.
                // Computed once so the control and the text badge below can never disagree --
                // a player can carry a stale autoLocked flag after the keep-swaps-sticky path
                // adds them to locksList, and in that case both should treat it as a manual lock.
                let isAutoLock = p.autoLocked && !locksList.includes(p.id);
                // Blue edge for a lock his kickoff set, like its padlock; green for one you set (improvements S32 round 3).
                if (p.isLocked && isAutoLock) lockClass += " autolocked";
                let lockControl = isAutoLock
                    ? `<button class="mls-btn-sm mls-row-lock mls-autolock-btn" title="Game in progress - tap to override if this is wrong" aria-label="${escapeHtml(p.name)}'s game has started. Override lock" data-action="overrideAutoLock" data-id="${p.id}"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="color: rgb(var(--c-blue-text));"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg></button>`
                    : `<button class="mls-btn-sm lock-btn mls-row-lock" style="background:none; cursor:pointer; padding:0 4px;" data-action="toggleLock" data-id="${p.id}" aria-label="Lock ${escapeHtml(p.name)}" aria-pressed="${p.isLocked ? 'true' : 'false'}" title="Right-click for Don't start">${lockIcon}</button>`;

                let rankBadge = lineupRankBadge(p, rankedByRos, rankDisplay);

                // EARLY until his game starts (improvements S50, round 2), as on the Dashboard's league cards.
                let earlyTag = isEarlyPlayer(p.team) && !hasKickedOff(p) ? `<span class="badge early-badge">EARLY</span>` : "";
                const byeWeek = getByeWeek(p.team, State.currentNflSeason);
                let byeStr = byeWeek ? ` (${byeWeek})` : "";
                let byeBadge = getByeBadgeHTML(p.team);
                // IR-slot badge before the injury badge, as on the Roster tab (improvements S9).
                let irSlotBadge = getIrSlotBadgeHTML(p, { starting: true });
                let injBadge = getInjuryBadgeHTML(p);
                let kickoffBadge = getGameInfoHTML(p.team, p);

                let sleeperWarn = "";
                if (validSleeperStarters.length > 0 && !validSleeperStarters.includes(p.id)) {
                    sleeperWarn = sleeperLineupBadgeMarkup(false);
                }
                // Text version of the padlock's state. Without it, manual vs auto lock differ
                // only by icon tint (green vs blue) plus a title= tooltip that never shows on a
                // phone. Worded AUTO-LOCKED rather than naming the reason, because the kickoff
                // badge on this same row already says "Started"/"Final" -- this adds the part
                // that badge can't say (a started bench player shows "Started" too).
                let lockBadge = !p.isLocked ? ""
                    : isAutoLock ? `<span class="badge mls-autolock-badge">AUTO-LOCKED</span>`
                    : `<span class="badge mls-lock-badge">LOCKED</span>`;
                let badgesRow = [lockBadge, irSlotBadge, injBadge, byeBadge, earlyTag, kickoffBadge, sleeperWarn].filter(Boolean).join(' ');
                const moveChip = rankMoveChip(rankedByRos ? 'season' : 'weekly', p.cleanName);
                // On a phone (improvements S32) the LOCKED text and the rank-change chip wait behind a tap on the name (the
                // row's edge and the photo's padlock still say locked; EARLY stays on the row since round 3, as it says to set
                // him first); the photo and slot badge lock him.
                const phone = phoneRowParts(p, [lockBadge, moveChip], [irSlotBadge, injBadge, byeBadge, earlyTag, kickoffBadge, sleeperWarn]);
                const leadLock = leadLockMarkup(isAutoLock ? 'auto' : p.isLocked ? 'on' : 'off', p.id,
                    isAutoLock ? `${escapeHtml(p.name)}'s game has started. Override lock` : `Lock ${escapeHtml(p.name)}`);

                // The slot badge below already spells out the position for strict slots (RB1
                // always holds an RB, etc), so a second colored position pill there is pure
                // duplication. It's only ambiguous for FLEX/SFLEX (could be RB/WR/TE) -- so the
                // player's real position gets shown as plain text, and only in those cases.
                // Now shown on every row regardless of slot type (previously only FLEX/SFLEX/
                // bench, where the slot badge alone doesn't reveal it) -- for consistency, per
                // Benton, and so every row's meta line starts with the same kind of element
                // instead of some starting with plain text and others starting with the team badge.
                let plainPos = `<span class="mls-plain-pos pos-text-${escapeHtml(String(p.pos).toLowerCase())}">${escapeHtml(p.pos)}</span>`;

                html += `
                <div class="lineup-slot ${lockClass}">
                    <div class="mls-player-row-info">
                        <span class="mls-row-lead"><span class="slot-badge slot-${slotType}">${slotDisplayName(slotType)}</span>
                        ${playerHeadshotHTML(p)}${leadLock}</span>
                        <div class="mls-player-row-text">
                            <div class="mls-row-name-line"><div class="player-name-wrap">${playerNameHTML(p)}${byeStr}</div>${phone.more}</div>
                            ${badgesRow ? `<div class="mls-player-badges-row${phone.badgesClass}">${badgesRow}</div>` : ''}
                            <div class="mls-player-row-meta">
                                ${plainPos}
                                <span class="badge">${escapeHtml(p.team)}</span>${moveChip}
                                <span class="badge mls-rank-badge">${rankBadge}</span>
                            </div>
                            ${sub ? `<div class="mls-past-sub">${autoSubBadgeMarkup({ sample: true })} ${escapeHtml(sub.name)}</div>` : subIfSits.has(p.id) ? `<div class="mls-past-sub">Auto-sub: ${escapeHtml(subIfSits.get(p.id).name)}, if he sits</div>` : ''}
                        </div>
                    </div>
                    <div class="mls-row-actions">
                        ${lineupPointsHTML(p, getPlayerPointsHTML(sub || p), sub)}
                        <button class="mls-btn-sm btn-secondary swap-btn" data-action="initiateSwap" data-id="${p.id}" aria-label="${State.swapSourceId === p.id ? `Cancel swap of ${escapeHtml(p.name)}` : `Swap ${escapeHtml(p.name)}`}">${State.swapSourceId === p.id ? SWAP_CANCEL_HTML : '⇄'}</button>
                        ${lockControl}
                    </div>
                </div>`;
            } else {
                html += `
                <div class="lineup-slot empty">
                    <span class="mls-row-lead"><span class="slot-badge slot-${slotType}">${slotDisplayName(slotType)}</span></span>
                    <div style="color:var(--text-muted); font-style:italic;">[ Empty slot ]</div>
                </div>`;
            }
        });
        const anchorTop = lineupAnchorTop(container);
        const focusSpot = lineupFocusSpot([container, benchContainer]);
        renderHTMLInto(container, html);

        let benchHTML = "";
        if (benchPool.length > 0) {
            benchContainer.classList.remove('bench-empty-state');
            // optimizeLineup guarantees every taxi player sits at the tail of benchPool, so the
            // divider only ever needs to be emitted once, at the first one encountered. Driven
            // off the data rather than a precomputed count so a bench with no taxi players
            // renders byte-for-byte as it did before this existed.
            let taxiDividerShown = false;
            let irDividerShown = false;
            benchPool.forEach(p => {
                // Same for the IR group above it (groupBench puts IR-slot players there).
                if (p.isReserve && !p.isTaxi && !irDividerShown) {
                    irDividerShown = true;
                    benchHTML += `<div class="bench-taxi-divider bench-ir-divider"><span>Injured reserve</span></div>`;
                }
                if (p.isTaxi && !taxiDividerShown) {
                    taxiDividerShown = true;
                    benchHTML += `<div class="bench-taxi-divider"><span>Taxi squad</span></div>`;
                }
                let lockClass = State.swapSourceId === p.id ? "swapping" : "";
                // Don't start (improvements S56): a muted row, a badge, and the lead icon (phone) / button (desktop) that undoes it.
                const isDont = !!p.dontStart && !p.isTaxi;
                if (isDont) lockClass += " dont-start";
                let rankBadge = lineupRankBadge(p, rankedByRos, rankDisplay);

                // EARLY until his game starts (improvements S50, round 2), as on the Dashboard's league cards.
                let earlyTag = isEarlyPlayer(p.team) && !hasKickedOff(p) ? `<span class="badge early-badge">EARLY</span>` : "";
                const byeWeek = getByeWeek(p.team, State.currentNflSeason);
                let byeStr = byeWeek ? ` (${byeWeek})` : "";
                let byeBadge = getByeBadgeHTML(p.team);
                // IR-slot badge before the injury badge, as on the Roster tab (improvements S9).
                let irSlotBadge = getIrSlotBadgeHTML(p);
                let injBadge = getInjuryBadgeHTML(p);
                let kickoffBadge = getGameInfoHTML(p.team, p);
                // Kept even though the divider above already labels the group: the divider
                // scrolls off, and these rows get screenshotted and pasted into league chats.
                let taxiBadge = p.isTaxi ? `<span class="badge taxi-badge">TAXI</span>` : "";

                let sleeperWarn = "";
                if (validSleeperStarters.length > 0 && validSleeperStarters.includes(p.id)) {
                    sleeperWarn = sleeperLineupBadgeMarkup(true);
                }
                const dontBadge = isDont ? `<span class="badge mls-dontstart-badge">DON'T START</span>` : "";
                let badgesRow = [dontBadge, irSlotBadge, injBadge, taxiBadge, byeBadge, earlyTag, kickoffBadge, sleeperWarn].filter(Boolean).join(' ');
                const moveChip = rankMoveChip(rankedByRos ? 'season' : 'weekly', p.cleanName);
                // Phone rows (improvements S32): TAXI (the TX slot says it) and the rank-change chip behind a tap.
                // A bench IR-slot badge stays: it says why he can't start.
                const phone = phoneRowParts(p, [dontBadge, taxiBadge, moveChip], [irSlotBadge, injBadge, byeBadge, earlyTag, kickoffBadge, sleeperWarn]);
                // Bench ("BN") never reveals real position the way a strict slot badge does, so
                // always show it as plain text here -- same reasoning as the starters block above.
                let plainPos = `<span class="mls-plain-pos pos-text-${escapeHtml(String(p.pos).toLowerCase())}">${escapeHtml(p.pos)}</span>`;

                // "TX" rather than "BN" in the slot column, so the distinction survives even
                // where the badges row is dense -- same fixed 46px slot badge, no layout shift.
                // "IR" for a player in your Sleeper IR slot, for the same reason (improvements S9).
                const slotCode = p.isTaxi ? 'TX' : p.isReserve ? 'IR' : 'BN';

                // No swap control on a taxi row. The whole point of the flag is that this
                // player can't be started, so offering the button would be an invitation to
                // build a lineup Sleeper will reject -- and since swapping is the only way a
                // bench player reaches the starters here, withholding it is also what actually
                // enforces the exclusion in the UI, not just in the optimizer's own slotting.
                const dontLabel = `${escapeHtml(p.name)} won't start this week. Let him start`;
                const dontControl = isDont
                    ? `<button class="mls-btn-sm lock-btn mls-row-lock" style="background:none; cursor:pointer; padding:0 4px;" data-action="toggleLock" data-id="${p.id}" aria-label="${dontLabel}" title="Don't start this week: tap to let him start"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="color: var(--avoid-border);">${DONT_START_PATH}</svg></button>`
                    : '';
                const rowActions = p.isTaxi
                    ? lineupPointsHTML(p, getPlayerPointsHTML(p))
                    : `${lineupPointsHTML(p, getPlayerPointsHTML(p))}
                        <button class="mls-btn-sm btn-secondary swap-btn" data-action="initiateSwap" data-id="${p.id}" aria-label="${State.swapSourceId === p.id ? `Cancel swap of ${escapeHtml(p.name)}` : `Swap ${escapeHtml(p.name)}`}">${State.swapSourceId === p.id ? SWAP_CANCEL_HTML : '⇄'}</button>${dontControl}`;
                const benchLead = isDont ? leadLockMarkup('dont', p.id, dontLabel) : '';

                benchHTML += `
                <div class="lineup-slot ${lockClass} ${p.isTaxi ? 'taxi-row' : ''}${subFor.has(p.id) ? ' is-subbed-in' : ''}">
                    <div class="mls-player-row-info">
                        <span class="mls-row-lead"><span class="slot-badge slot-${slotCode}">${slotCode}</span>
                        ${playerHeadshotHTML(p)}${benchLead}</span>
                        <div class="mls-player-row-text">
                            <div class="mls-row-name-line"><div class="player-name-wrap">${playerNameHTML(p)}${byeStr}</div>${phone.more}</div>
                            ${badgesRow ? `<div class="mls-player-badges-row${phone.badgesClass}">${badgesRow}</div>` : ''}
                            <div class="mls-player-row-meta">
                                ${plainPos}
                                <span class="badge">${escapeHtml(p.team)}</span>${moveChip}
                                <span class="badge mls-rank-badge">${rankBadge}</span>
                            </div>
                            ${subFor.has(p.id) ? autoSubForMarkup(subFor.get(p.id).name) : ''}
                        </div>
                    </div>
                    <div class="mls-row-actions">
                        ${rowActions}
                    </div>
                </div>`;
            });
        } else { 
            benchContainer.classList.add('bench-empty-state');
            benchHTML = `
                <div style="display:flex; justify-content:center; align-items:center; height: 60px; color:var(--text-muted); font-style:italic; font-size: var(--type-body-m);">
                    [ No bench players available ]
                </div>`; 
        }
        renderHTMLInto(benchContainer, benchHTML);
        fitRankBadges([container, benchContainer]);
        watchRankBadgeWidths([container, benchContainer]);
        placeTips();
        keepLineupAnchor(container, anchorTop);
        restoreLineupFocus(focusSpot);
        // The week: the ‹ beside the strip, or a past week's lineup in place of this one (improvements S41).
        renderPastLineup();
        // Once ever: where to name an auto-sub (improvements F32), when the Lineup tab is what's showing.
        if (document.getElementById('lineupTab')?.classList.contains('active')) maybeAutoSubTip();

        // Keeps the Dashboard's league cards (this league's status and to-dos) in step with the lineup, while the
        // Dashboard is showing. When it's hidden the redraw waits: showing the Dashboard redraws the cards anyway
        // (showTab's refreshLeagueDropdown), and redrawing 21 hidden cards on every Lineup render cost a switch to
        // the Lineup tab about 20 ms on a slow phone (improvements S17).
        if (typeof renderLeagueManager === 'function' && document.getElementById('setupTab')?.classList.contains('active')) renderLeagueManager();
        else refreshLeaguePanel(); // the header's All leagues count and the panel (improvements M20)

        // Fills in projections/final scores/opponents if they're missing or stale; a no-op
        // (and no re-render) when everything's already fresh. See refreshLineupStats.
        refreshLineupStats();
        // The matchup strip above the lineup (improvements S21): this week's matchups, loaded at most every 2 minutes,
        // and redrawn for the league now showing.
        if (document.getElementById('lineupTab')?.classList.contains('active')) refreshThisWeek();
    }
