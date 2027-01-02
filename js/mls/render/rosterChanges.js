// The Dashboard's "3 leagues changed" line and the list it opens (improvements N9): who was added, dropped or newly Out in
// each sync of the last two weeks. Benton's choice over a notification center (N8, docs/improvements/notifications.md).
// It replaces the "Recent sync logs" fold under the league cards, which each sync overwrote, the starter alert's quiet
// one too. The rules are leagues/rosterChanges.js.
import { escapeHtml } from '../../shared/html.js';
import { closeSheet, openSheet } from '../../shared/ui/sheet.js';
import { KEYS } from '../../shared/storage/keys.js';
import { State } from '../state.js';
import { saveQuietly } from '../save.js';
import { syncTimeText } from '../leagues/lastSynced.js';
import { switchActiveLeague } from '../leagues/sync.js';
import { showTab, updateDrawerActiveState } from '../nav.js';
import { addSync, groupSync, hasChanges, recentSyncs, syncHeading } from '../leagues/rosterChanges.js';

const icon = (body, size) => `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
const HISTORY = icon('<polyline points="1 4 1 10 7 10"></polyline><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"></path><polyline points="12 7 12 12 15 14"></polyline>', 18);
const ARROW = icon('<polyline points="9 18 15 12 9 6"></polyline>', 16);

/** Adds a sync's changes, if it had any, once its rosters are saved (else the next sync finds them again): [{ leagueId, leagueName, added, dropped, newlyOut }]. */
export function recordRosterChanges(leagues) {
    if (!leagues.some(hasChanges)) return;
    State.syncLogs = addSync(State.syncLogs, leagues, Date.now());
    saveQuietly(KEYS.mls.syncLogs, JSON.stringify(State.syncLogs));
    renderRosterChanges();
}

// Leagues you've removed since are left out. One that moved to its new season keeps its old id in renewedFrom.
function syncsToShow() {
    const mine = new Set(State.leagues.flatMap(l => [l.leagueId, l.renewedFrom]));
    return recentSyncs(State.syncLogs, Date.now())
        .map(s => ({ ...s, leagues: s.leagues.filter(l => mine.has(l.leagueId)) }))
        .filter(s => s.leagues.length);
}

export function renderRosterChanges() {
    const line = document.getElementById('rosterChangesLine');
    if (!line) return;
    const [last] = syncsToShow();
    line.hidden = !last;
    line.innerHTML = !last ? '' : `${HISTORY}<span class="mls-week-summary-title">${last.leagues.length} league${last.leagues.length === 1 ? '' : 's'} changed</span>`
        + `<span class="mls-week-summary">${escapeHtml(syncTimeText(last.at, Date.now(), { dayOnly: true }))}</span>`
        + `<span class="mls-week-summary-go">See all ${ARROW}</span>`;
}

const names = (cls, label, list) => (list && list.length ? `<p class="${cls}">${label} ${list.map(escapeHtml).join(', ')}</p>` : '');

// A league's name opens it on the Roster tab.
const leagueButton = (l, mark = '') => `<button type="button" class="btn-bare mls-changes-league" data-league-id="${escapeHtml(l.leagueId)}">${escapeHtml(l.leagueName)}${mark}</button>`;

function syncHTML(s, now) {
    const { out, moves } = groupSync(s.leagues);
    return `<section class="mls-changes-sync"><h3>${escapeHtml(syncHeading(s.at, now))}</h3><ul>${
        out.map(o => `<li class="mls-changes-out"><strong>${escapeHtml(o.text)}</strong><p>${o.leagues.map(l => leagueButton(l)).join(', ')}</p></li>`).join('')}${
        moves.map(l => `<li class="mls-changes-moves">${leagueButton(l, ARROW)}${names('mls-lc-synced-add', 'Added', l.added)}${names('mls-lc-synced-drop', 'Dropped', l.dropped)}</li>`).join('')}</ul></section>`;
}

export function openRosterChanges(opener) {
    const now = Date.now();
    openSheet({ title: 'Roster changes', body: syncsToShow().map(s => syncHTML(s, now)).join(''), opener, className: 'mls-changes' });
    // The newest: one just closed is still sliding out.
    [...document.querySelectorAll('.mls-changes .sheet-body')].at(-1).addEventListener('click', async (e) => {
        const id = e.target.closest('.mls-changes-league')?.dataset.leagueId;
        const league = id && State.leagues.find(l => l.leagueId === id || l.renewedFrom === id);
        if (!league) return;
        await closeSheet({ restoreFocus: false });
        if (league.leagueId !== State.activeLeagueId) switchActiveLeague(league.leagueId);
        updateDrawerActiveState('roster');
        showTab('roster');
    });
}
