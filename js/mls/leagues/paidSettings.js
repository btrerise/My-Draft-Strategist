// "$ Paid" on the Settings page (improvements S53): one switch per league (manual ones too, S60), the same setting as Edit mode's
// "$ Paid" button on the Dashboard cards (toggleLeaguePaid, render/leagueCards.js). Redrawn by renderLeagueCards.
import { escapeHtml } from '../../shared/html.js';
import { State } from '../state.js';

export function renderPaidSettings() {
    const list = document.getElementById('paidSettingsList');
    if (!list) return;
    // Manual leagues too since S60 (their entered results count in the paid / free split).
    const leagues = State.leagues || [];
    const note = document.getElementById('paidSettingsNone');
    if (note) note.hidden = leagues.length > 0;
    const focused = document.activeElement && list.contains(document.activeElement) ? document.activeElement.dataset.leagueId : null;
    list.innerHTML = leagues.map(l => {
        const id = escapeHtml(l.leagueId);
        return `<div class="toggle-row"><div class="toggle-info"><label class="toggle-title" for="paid-${id}">${escapeHtml(l.name || 'League')}</label></div>`
            + `<input type="checkbox" id="paid-${id}" class="toggle-switch" data-action="setLeaguePaid" data-league-id="${id}"${l.paid ? ' checked' : ''}></div>`;
    }).join('');
    if (focused) list.querySelector(`input[data-league-id="${CSS.escape(focused)}"]`)?.focus({ preventScroll: true });
}
