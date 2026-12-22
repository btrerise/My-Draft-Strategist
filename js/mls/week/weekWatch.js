// A page left open across the NFL week change (improvements F24). Sleeper's week moves on Wednesday; a /lineup/ opened
// before that kept last week's week, kickoffs, locks and byes until a reload. Now, when the page comes back into view
// after being hidden for an hour or more, it asks Sleeper once; only if the week (or season) has moved does it run what
// a page load runs (refreshCurrentNflWeek). No timers run while you're away, and a same-week check redraws nothing.
// And on Monday night (improvements F50): once every game of the week is Final, a page you're still using asks at your
// next tap or return, so lineups stop being planned with the finished week's projections. Sleeper's `week` moves soon
// after the last game; until it does, it's asked again at most every few minutes.
// If you're in the middle of something (a trade on the Scout tab, a Simulator run), the switch waits until you're done.
import { State, recapWeekOf, refreshCurrentNflWeek, refreshGameTimes } from '../state.js';
import { getNflState } from '../../shared/api/sleeper.js';
import { tradeNames } from '../trade/picker.js';
import { isSimulationRunning } from '../sim/ui.js';
import { LINEUP_STATS_TTL_MS } from '../constants.js';
import { gameStatusMayBeStale } from '../lineup/gameInfo.js';
import { showToast, toastsAreSuppressed } from '../../shared/ui/toast.js';

export const AWAY_MS = 60 * 60 * 1000;
const SIM_RETRY_MS = 1000;
const TAP_SETTLE_MS = 400;
const MIN_GAME_MS = 2.5 * 60 * 60 * 1000; // no game is over sooner after its kickoff
const OVER_RETRY_MS = 3 * 60 * 1000;      // between looks while Sleeper hasn't moved on; doubles, up to:
const OVER_RETRY_MAX_MS = 30 * 60 * 1000;

let hiddenAt = null;
let checking = false;
let pending = null; // the state answer that shows a new week, waiting for you to finish
let retryTimer = null;

const inTradeWork = () => {
    const tab = document.querySelector('.tab-content.active');
    if (!tab || tab.id !== 'scoutTab') return false;
    const t = tradeNames();
    return t.get.length > 0 || t.give.length > 0;
};

const inSwap = () => State.swapSourceId != null && !!document.querySelector('#lineupTab.active');

export const weekSwitchPending = () => pending !== null;

function applyPending() {
    if (!pending) return;
    // A Simulator run, or Sync All / Optimize All (they hold toasts back, and are partway through the leagues).
    if (isSimulationRunning() || toastsAreSuppressed()) {
        clearTimeout(retryTimer);
        retryTimer = setTimeout(applyPending, SIM_RETRY_MS);
        return;
    }
    if (inTradeWork() || inSwap()) return; // a trade, or the first half of a swap: retried on the next tap or return to the page
    const answer = pending;
    pending = null;
    const from = State.currentNflWeek;
    const inUse = usedThroughLastGame;
    usedThroughLastGame = false;
    // The week changed on a page you were using: say so. Before the switch, so the cleared-locks toast, if any, wins.
    if (inUse && from != null && answer.week > from) showToast(`Week ${from} is over. Your lineups now plan week ${answer.week}.`);
    refreshCurrentNflWeek(answer);
}

// Every game of the app's week is Final (Sleeper's scores, not the clock: a game in overtime isn't over).
function weekGamesFinal() {
    const games = Object.values(State.gamesByTeam || {});
    return State.currentNflWeek != null && State.gameTimesFetchedForWeek === State.currentNflWeek
        && games.length > 0 && games.every(g => g.state === 'post');
}
let usedThroughLastGame = false; // the pending switch came from the check below
let overLook = { week: null, at: 0, wait: OVER_RETRY_MS };
async function checkAfterLastGame() {
    const week = State.currentNflWeek;
    if (!(week >= 1) || pending || checking) return;
    const kickoffs = Object.values(State.gameTimesByTeam || {}).map(iso => new Date(iso).getTime()).filter(Number.isFinite);
    if (!kickoffs.length || Date.now() < Math.max(...kickoffs) + MIN_GAME_MS) return;
    // The scores on hand may be from before the final whistle (read again at most every 2 minutes).
    const missing = State.gameTimesFetchedForWeek !== week && Date.now() - State.gameTimesFetchedAt > LINEUP_STATS_TTL_MS;
    if (missing || gameStatusMayBeStale()) await refreshGameTimes();
    if (pending || checking || State.currentNflWeek !== week || !weekGamesFinal()) return;
    if (overLook.week !== week) overLook = { week, at: 0, wait: OVER_RETRY_MS };
    else if (Date.now() - overLook.at < overLook.wait) return;
    else overLook.wait = Math.min(overLook.wait * 2, OVER_RETRY_MAX_MS);
    overLook.at = Date.now();
    usedThroughLastGame = true;
    await checkWeek();
    if (!pending) usedThroughLastGame = false;
}

async function checkWeek() {
    if (checking) return;
    checking = true;
    try {
        const data = await getNflState();
        if (data && typeof data.week === 'number') {
            const season = data.league_season || data.season || null;
            // The week, the season, or the recap week: Sleeper's display_week moves on Wednesday, after `week` (Tuesday), so a
            // page that switched on Tuesday still needs the second move.
            if (data.week !== State.currentNflWeek || season !== State.currentNflSeason || recapWeekOf(data) !== State.recapNflWeek) pending = data;
        }
    } catch { /* offline or Sleeper down: the next return checks again */ }
    checking = false;
    applyPending();
}

function onVisibility() {
    if (document.visibilityState === 'hidden') {
        if (hiddenAt === null) hiddenAt = Date.now();
        return;
    }
    const away = hiddenAt === null ? 0 : Date.now() - hiddenAt;
    hiddenAt = null;
    if (away >= AWAY_MS) checkWeek();
    else { applyPending(); checkAfterLastGame(); }
}

export function initWeekWatch() {
    document.addEventListener('visibilitychange', onVisibility);
    // A held switch is tried again after the next tap (leaving the trade, for one).
    document.addEventListener('click', (e) => {
        // Not on a tap that changes the lineup (a lock, a swap): the switch would undo it right under your finger.
        if (!pending && e.target.closest?.('#lineupTab .lineup-slot, dialog')) return;
        clearTimeout(retryTimer);
        retryTimer = setTimeout(pending ? applyPending : checkAfterLastGame, TAP_SETTLE_MS);
    }, { passive: true });
}
