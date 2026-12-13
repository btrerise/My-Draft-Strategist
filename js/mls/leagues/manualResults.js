// A manual league's results (improvements S60): saving them, and the Setup tab's Results grid (18 weeks, six a row; a
// tap cycles blank, W, L, T, blank; playoff weeks dashed and not counted). The rules are in manualRecord.js.
import { KEYS } from '../../shared/storage/keys.js';
import { State } from '../state.js';
import { applyResult, GRID_WEEKS, isManualLeague, playoffStartOf, refreshManualRecord, resultFor, RESULTS, seasonKey, seasonResults, DEFAULT_PLAYOFF_START } from './manualRecord.js';

export const currentSeason = () => seasonKey(State.currentNflSeason);
export const refreshRecord = (league) => refreshManualRecord(league, currentSeason());
export const resultNow = (league, week) => resultFor(league, week, currentSeason());

function save() {
    try { localStorage.setItem(KEYS.mls.leagues, JSON.stringify(State.leagues)); } catch (e) { /* storage full: it holds for this visit */ }
}

export function setManualResult(league, week, result) {
    if (!applyResult(league, week, result, currentSeason())) return false;
    save();
    return true;
}

// Week 19 means no playoffs (every week counts).
export function setManualPlayoffStart(league, week) {
    const wk = Number(week);
    if (!isManualLeague(league) || !(wk >= 2 && wk <= GRID_WEEKS + 1)) return false;
    if (wk === DEFAULT_PLAYOFF_START) delete league.playoffWeekStart; else league.playoffWeekStart = wk;
    refreshRecord(league);
    save();
    return true;
}

const WORD = { W: 'Won', L: 'Lost', T: 'Tied' };
export function renderManualResults(league) {
    const wrap = document.getElementById('manualResultsWrap');
    if (!wrap) return;
    wrap.hidden = !isManualLeague(league);
    if (wrap.hidden) return;
    refreshRecord(league);
    const results = seasonResults(league, currentSeason());
    const start = playoffStartOf(league);
    const rec = league.record;
    const recEl = document.getElementById('manualResultsRecord');
    if (recEl) recEl.textContent = rec ? `${rec.wins}\u2013${rec.losses}${rec.ties ? `\u2013${rec.ties}` : ''}` : '';
    const sel = document.getElementById('manualPlayoffStart');
    if (sel) sel.value = String(start);
    const grid = document.getElementById('manualResultsGrid');
    if (!grid) return;
    const focused = document.activeElement && grid.contains(document.activeElement) ? document.activeElement.dataset.week : null;
    grid.innerHTML = Array.from({ length: GRID_WEEKS }, (_, i) => {
        const wk = i + 1, r = RESULTS.includes(results[String(wk)]) ? results[String(wk)] : '';
        const po = wk >= start;
        // Weeks after this one are dimmed (still tappable), so the past ones stand out (S60 round 2).
        const later = Number(State.currentNflWeek) > 0 && wk > Number(State.currentNflWeek);
        const label = `Week ${wk}: ${r ? WORD[r] : 'no result'}${po ? ' (playoffs)' : ''}. Tap to change.`;
        return `<button type="button" class="mls-results-cell${r ? ` is-${r.toLowerCase()}` : ''}${po ? ' is-playoff' : ''}${later ? ' is-later' : ''}" data-action="cycleManualResult" data-week="${wk}" aria-label="${label}">`
            + `<span class="mls-results-wk" aria-hidden="true">Wk ${wk}</span><span class="mls-results-r" aria-hidden="true">${r || '\u2013'}</span></button>`;
    }).join('');
    if (focused) grid.querySelector(`[data-week="${focused}"]`)?.focus({ preventScroll: true });
}
