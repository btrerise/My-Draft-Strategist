// --- RENEWED LEAGUES: ASK FIRST (improvements F35, round 3) ---
// After a sync (one league, Sync All, Import All), one window lists the leagues Sleeper says were renewed for next
// season and haven't moved yet (league.renewal, leagues/renewal.js), each checked. "Move selected" moves those to their
// new ids and syncs them; "Not now" (or Escape) leaves them, and the next sync asks again, about only the leagues still
// waiting, so a league is never let go for good by accident. Once per sync: the window doesn't open while it's open.
// The owner's choice: moving asks first. Last season's weeks stay on the Scoreboard, in its year menu (S63).
// Then, one at a time, a league saved twice, under last season's id and this one's: keep one? (S63, asked once.)
import { escapeHtml } from '../../shared/html.js';
import { KEYS } from '../../shared/storage/keys.js';
import { showConfirm } from '../../shared/ui/confirm.js';
import { showToast } from '../../shared/ui/toast.js';
import { State } from '../state.js';
import { saveLeagues, saveLineupsAnd, saveQuietly } from '../save.js';
import { checkForDraftStrategistHandoff } from './handoff.js';
import { savedTwice, takeSyncedData } from './pastSeasons.js';
import { moveLeagueId, pendingRenewals } from './renewal.js';
import { formatNameList, processSleeperData, refreshLeagueDropdown, switchActiveLeague } from './sync.js';

let _open = false;

// The window's text and rows. leagues: pendingRenewals' list.
export function renewalDialogContent(leagues) {
    const seasons = [...new Set(leagues.map(l => l.renewal.season).filter(Boolean))];
    const season = seasons.length === 1 ? seasons[0] : null;
    const one = leagues.length === 1;
    const title = one ? `League renewed${season ? ` for ${season}` : ''}` : `${leagues.length} leagues renewed${season ? ` for ${season}` : ''}`;
    const message = `${one ? 'Your commissioner renewed this league' : 'Your commissioners renewed these leagues'} on Sleeper. `
        + `Move ${one ? 'it' : 'them'} to the new season to keep rosters, trades and draft picks up to date. `
        + 'Your rankings, $\u00a0Paid and League style come along.\n\n'
        + `Last season's weeks stay on the Scoreboard${season ? `, under ${season - 1}` : ', in its year menu'}.`;
    const rows = leagues.map(l => {
        // Each row's move, "2026 to 2027", and its new name when the commissioner changed it (owner's picks, round 4).
        const to = l.renewal.season;
        const note = [to ? `${to - 1} to ${to}` : '', l.renewal.name && l.renewal.name !== l.name ? `renewed as ${l.renewal.name}` : '']
            .filter(Boolean).join(' \u00b7 ');
        const newName = note ? note.charAt(0).toUpperCase() + note.slice(1) : '';
        return `
            <label class="mls-league-picker-row">
                <input type="checkbox" value="${escapeHtml(l.leagueId)}" checked>
                <span class="mls-league-picker-text">
                    <span class="mls-league-picker-name">${escapeHtml(l.name || 'Unnamed league')}</span>
                    ${newName ? `<span class="mls-league-picker-note">${escapeHtml(newName)}</span>` : ''}
                </span>
            </label>`;
    }).join('');
    // Select all / Clear all with two or more (round 4), as the rankings league picker has.
    const head = one ? '' : `<div class="mls-league-picker-head"><span></span><button type="button" class="mls-btn-sm btn-link-inline" data-picker-all>Clear all</button></div>`;
    const bodyHTML = `<div class="mls-league-picker mls-renewal-picker">${head}<div class="mls-league-picker-list">${rows}</div></div>`;
    return { title, message, bodyHTML, confirmText: one ? 'Move league' : 'Move selected' };
}

// After a sync: the leagues waiting to move, then any saved twice. Resolves to the number moved.
export async function askAboutRenewals() {
    if (_open) return 0;
    const moved = await askToMove();
    await askAboutSavedTwice();
    return moved;
}

// A league saved for two seasons (S63): keep the older copy, with your settings on it, moved to the newer season.
async function askAboutSavedTwice() {
    if (_open) return;
    _open = true;
    try {
        for (const { old, copy } of savedTwice(State.leagues)) {
            if (!State.leagues.includes(old) || !State.leagues.includes(copy)) continue;
            const name = copy.name || 'This league';
            const seasons = old.season && copy.season ? { from: ` once for ${old.season} and once for ${copy.season}`, to: ` on the ${copy.season} season,` } : { from: ' twice, for two seasons', to: ' on the new season,' };
            const keep = await showConfirm(`${name} is saved${seasons.from}. Keep one,${seasons.to} with your ${old.season || 'older'} copy's rankings, $\u00a0Paid and League style? Its past seasons stay on the Scoreboard.`,
                { title: `Saved twice: ${name}`, confirmText: 'Keep one', cancelText: 'Not now' });
            if (!keep) { copy.keptTwice = true; saveLeagues(); continue; }
            takeSyncedData(old, copy);
            State.leagues = State.leagues.filter(l => l !== copy);
            await moveLeagues([old], { id: copy.leagueId, toast: `${name} is saved once now, on the ${copy.season || 'new'} season.` });
        }
    } finally { _open = false; }
}

async function askToMove() {
    const waiting = pendingRenewals(State.leagues);
    if (!waiting.length) return 0;
    _open = true;
    try {
        const content = renewalDialogContent(waiting);
        const answer = showConfirm(content.message, { title: content.title, confirmText: content.confirmText, cancelText: 'Not now', bodyHTML: content.bodyHTML });
        const body = document.getElementById('mds-confirm-body');
        const ok = document.querySelector('#mds-confirm-overlay [data-confirm-action="ok"]');
        const boxes = () => [...(body ? body.querySelectorAll('.mls-renewal-picker input[type="checkbox"]') : [])];
        const allBtn = body ? body.querySelector('[data-picker-all]') : null;
        const refresh = () => {
            if (ok) ok.disabled = !boxes().some(b => b.checked);
            if (allBtn) allBtn.textContent = boxes().every(b => b.checked) ? 'Clear all' : 'Select all';
        };
        if (body) {
            body.onchange = refresh;
            body.onclick = (e) => {
                if (!e.target.closest('[data-picker-all]')) return;
                const turnOn = !boxes().every(b => b.checked);
                boxes().forEach(b => { b.checked = turnOn; });
                refresh();
            };
        }
        if (!await answer) return 0;
        const chosen = new Set(boxes().filter(b => b.checked).map(b => b.value));
        return await moveLeagues(waiting.filter(l => chosen.has(l.leagueId)));
    } finally {
        // The dialog is shared: its next use mustn't run these.
        const body = document.getElementById('mds-confirm-body');
        if (body) { body.onchange = null; body.onclick = null; }
        _open = false;
    }
}

// Moves each league to its renewed id and syncs it there, then saves once and puts you back on your league.
// id, toast: a league saved twice, moved to its own copy's id.
async function moveLeagues(leagues, { id = null, toast = null } = {}) {
    if (!leagues.length) return 0;
    const activeBefore = State.activeLeagueId;
    const moved = [], failed = [];
    // A full browser doesn't stop the move: the save after the loop says so (improvements F40).
    const storage = { getItem: (k) => localStorage.getItem(k), setItem: saveQuietly };
    for (const l of leagues) {
        const oldId = l.leagueId, newId = id || l.renewal.id, name = l.name;
        if (!moveLeagueId(State, oldId, newId, { storage, keys: KEYS.mls })) continue;
        const ok = await processSleeperData(l.username, newId, null, true, {}, true, false, true);
        (ok ? moved : failed).push(name || newId);
    }
    saveLeagues();
    saveLineupsAnd(['locksMap', 'dontStartMap', 'autolockOverridesMap']);
    refreshLeagueDropdown();
    checkForDraftStrategistHandoff(); // a waiting hand-off of a moved league now opens it (F21)
    const back = State.leagues.find(x => x.leagueId === activeBefore || x.renewedFrom === activeBefore);
    if (back) switchActiveLeague(back.leagueId);
    const total = moved.length + failed.length;
    if (failed.length) {
        showToast(`Moved ${total} to the new season. Couldn't sync ${formatNameList(failed)} yet: the next sync will try again.`, { isError: true, duration: 9000 });
    } else {
        showToast(toast || (total === 1 ? `Moved ${moved[0]} to the new season.` : `Moved ${total} leagues to the new season.`));
    }
    return total;
}
