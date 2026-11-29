// "I'm competing this year" outside the Roster tab (improvements S53). It stays one setting, league.powerCompeting; this
// is where it's flipped from the Dashboard card's Edit mode and the Settings page, and where every place that shows it
// is redrawn (Dashboard cards, the Settings list, the Roster tab's switch and Power Rankings). The Scoreboard reads it
// whenever its tab opens.
import { escapeHtml } from '../../shared/html.js';
import { State } from '../state.js';
import { KEYS } from '../../shared/storage/keys.js';
import { getPowerLeagueKind } from './directionLabels.js';
import { refreshPowerRankings, renderLeagueCards } from '../main.js';

// Dynasty and keeper leagues only (a redraft league has no switch).
export const hasCompetingSwitch = (league) => !!league && getPowerLeagueKind(league) === 'dynasty';

export function setLeagueCompeting(leagueId, on) {
    const league = (State.leagues || []).find(l => l.leagueId === leagueId);
    if (!league || !hasCompetingSwitch(league)) return;
    league.powerCompeting = !!on;
    try { localStorage.setItem(KEYS.mls.leagues, JSON.stringify(State.leagues)); } catch (e) { /* storage full: it holds for this visit */ }
    refreshPowerRankings();
    renderLeagueCards();
    renderCompetingSettings();
}

// The Settings page's list: one switch per dynasty or keeper league, in your league order.
export function renderCompetingSettings() {
    const list = document.getElementById('competingSettingsList');
    if (!list) return;
    const leagues = (State.leagues || []).filter(hasCompetingSwitch);
    const note = document.getElementById('competingSettingsNone');
    if (note) note.hidden = leagues.length > 0;
    // Keep focus on the switch just flipped: the rows are redrawn.
    const focused = document.activeElement && list.contains(document.activeElement) ? document.activeElement.dataset.leagueId : null;
    list.innerHTML = leagues.map(l => {
        const id = escapeHtml(l.leagueId);
        return `<div class="toggle-row"><div class="toggle-info"><label class="toggle-title" for="competing-${id}">${escapeHtml(l.name || 'League')}</label>`
            + `<span class="toggle-desc">${l.powerCompeting ? 'Competing' : 'Rebuilding'}</span></div>`
            + `<input type="checkbox" id="competing-${id}" class="toggle-switch" data-action="setLeagueCompeting" data-league-id="${id}"${l.powerCompeting ? ' checked' : ''}></div>`;
    }).join('');
    if (focused) list.querySelector(`input[data-league-id="${CSS.escape(focused)}"]`)?.focus({ preventScroll: true });
}
