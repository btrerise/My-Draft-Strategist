// A page left open across the NFL week change (improvements F24). Sleeper's week moves on Wednesday; a /lineup/ opened
// before that kept last week's week, kickoffs, locks and byes until a reload. Now, when the page comes back into view
// after being hidden for an hour or more, it asks Sleeper once; only if the week (or season) has moved does it run what
// a page load runs (refreshCurrentNflWeek). No timers run while you're away, and a same-week check redraws nothing.
// If you're in the middle of something (a trade on the Scout tab, a Simulator run), the switch waits until you're done.
import { State, recapWeekOf, refreshCurrentNflWeek } from '../state.js';
import { getNflState } from '../../shared/api/sleeper.js';
import { tradeNames } from '../trade/picker.js';
import { isSimulationRunning } from '../sim/ui.js';

export const AWAY_MS = 60 * 60 * 1000;
const SIM_RETRY_MS = 1000;
const TAP_SETTLE_MS = 400;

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

export const weekSwitchPending = () => pending !== null;

function applyPending() {
    if (!pending) return;
    if (isSimulationRunning()) {
        clearTimeout(retryTimer);
        retryTimer = setTimeout(applyPending, SIM_RETRY_MS);
        return;
    }
    if (inTradeWork()) return; // retried on the next tap or return to the page
    const answer = pending;
    pending = null;
    refreshCurrentNflWeek(answer);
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
    else applyPending();
}

export function initWeekWatch() {
    document.addEventListener('visibilitychange', onVisibility);
    // A held switch is tried again after the next tap (leaving the trade, for one).
    document.addEventListener('click', () => {
        if (!pending) return;
        clearTimeout(retryTimer);
        retryTimer = setTimeout(applyPending, TAP_SETTLE_MS);
    }, { passive: true });
}
