// WEEKLY RANKINGS ON THE DASHBOARD (improvements S80). Most people use one Weekly set in every league, so the upload they
// redo each week shouldn't need a trip to one league's Lineup tab. Two parts:
//   * the row under Sync All / Optimize All: one line per Weekly set your leagues use (its name, how many leagues, its age,
//     Upload), or "None yet". Naming, deleting and uploading a file per position stay on the Lineup tab;
//   * the upload preview's "Save as" for an upload from there: update a set, or save a new one that its leagues move to.
//     Nothing here depends on which league is active, unlike the Lineup tab's upload (resolveRankingsTarget, sets.js).
import { escapeHtml } from '../../shared/html.js';
import { getFreshness } from '../../shared/freshness.js';
import { State } from '../state.js';
import { RANKING_SET_NAME_MAX, leagueCountText, readLeaguePicker, renderLeaguePicker } from './sets.js';
import { enableFileDrop } from '../../shared/ui/fileDrop.js';
import { showToast, toastsAreSuppressed } from '../../shared/ui/toast.js';
import { LEGACY, isThisWeeks, newSetName, suggestNewSet, weeklyGroups } from './weeklySets.js';
import { previewDashboardWeekly } from './uploadPreview.js';

const svg = (d) => `<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const LIST_ICON = svg('<line x1="10" y1="6" x2="21" y2="6"/><line x1="10" y1="12" x2="21" y2="12"/><line x1="10" y1="18" x2="21" y2="18"/><path d="M4 6h1v4"/><path d="M4 10h2"/><path d="M6 18H4c0-1 2-2 2-3s-1-1.5-2-1"/>');
const UPLOAD_ICON = svg('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>');

// --- THE ROW ---
const withRankings = (name) => (/ranking/i.test(name) ? name : `${name} rankings`);

const lineHTML = ({ id, title, meta, primary, label }) => `<li class="mls-weekly-row">
        <span class="mls-weekly-icon">${LIST_ICON}</span>
        <span class="mls-weekly-text"><span class="mls-weekly-name">${escapeHtml(title)}</span><span class="mls-weekly-meta">${meta}</span></span>
        <button type="button" class="btn ${primary ? 'btn-primary' : 'btn-secondary'} mls-weekly-upload" data-action="uploadDashboardWeekly" data-set-id="${escapeHtml(id)}" title="Choose a file, or drop one on this line" aria-label="${escapeHtml(label)}">${UPLOAD_ICON}Upload</button>
    </li>`;

export function renderDashWeekly() {
    const el = document.getElementById('dashWeekly');
    if (!el) return;
    const groups = weeklyGroups(State.leagues, State.rankingSets.weekly);
    const html = groups.length
        ? groups.map(g => {
            const fresh = getFreshness(g.updatedAt, 6);
            const n = g.leagueIds.length, all = State.leagues.length;
            // "17 of 19 leagues" with one set, so leagues without rankings aren't overlooked.
            const count = groups.length === 1 && n < all ? `${n} of ${all} leagues` : leagueCountText(n);
            const title = withRankings(g.name);
            const age = fresh ? ` · <span class="${isThisWeeks(g, State.currentNflWeek) ? '' : 'freshness-stale'}" title="${escapeHtml(fresh.title)}">${fresh.label.replace('Updated ', '<span class="mls-weekly-verb">Updated </span>')}</span>` : '';
            return lineHTML({ id: g.id, title, meta: count + age, label: `Upload ${title}` });
        }).join('')
        : lineHTML({ id: '', title: 'Weekly rankings', meta: '<span class="freshness-stale">None yet.</span> They set your lineups.', primary: true, label: 'Upload Weekly rankings' });
    if (el.innerHTML !== html) {
        const focused = el.contains(document.activeElement);
        el.innerHTML = html;
        if (focused) el.querySelector('button')?.focus();
    }
    el.hidden = State.leagues.length === 0;
}

let sourceId = '';
export function uploadDashboardWeekly(setId) {
    const input = document.getElementById('dashWeeklyFileInput');
    if (!input || input.disabled) return;
    sourceId = setId || '';
    input.click();
}
const fileInput = document.getElementById('dashWeeklyFileInput');
if (fileInput) fileInput.addEventListener('change', () => {
    if (!fileInput.files[0]) return;
    fileInput.disabled = true; // one upload at a time
    previewDashboardWeekly(fileInput.files[0], sourceId).finally(() => { fileInput.disabled = false; });
});

// A file dropped on a line (a computer), as on the Lineup tab's card. With several sets, the line says which one it's for.
enableFileDrop(document.getElementById('dashWeekly'), {
    pickInput: (e) => {
        const buttons = [...document.querySelectorAll('#dashWeekly .mls-weekly-upload')];
        const row = e.target instanceof Element ? e.target.closest('.mls-weekly-row') : null;
        const btn = row ? row.querySelector('.mls-weekly-upload') : buttons.length === 1 ? buttons[0] : null;
        if (!btn) return null;
        sourceId = btn.dataset.setId || '';
        return fileInput;
    },
    refuseMessage: () => "Drop the file on the line of the set it's for.",
});

// While Sync All or Optimize All runs, a save would miss the leagues it has already done, and say nothing (toasts are held).
// So the save waits for it: returns true, locks the choices, and calls `then` once it's over, unless the preview was closed.
export function waitForBatch(then, stillOpen) {
    const busy = () => toastsAreSuppressed() || ['syncAllBtn', 'optimizeAllBtn'].some(id => document.getElementById(id)?.disabled);
    if (!busy()) return false;
    const btn = document.getElementById('rankingsPreviewConfirmBtn');
    btn.disabled = true;
    btn.textContent = 'Waiting for your leagues…';
    document.getElementById('rankingsPreviewDash').inert = true;
    const timer = setInterval(() => {
        if (!stillOpen()) clearInterval(timer);
        else if (!busy()) { clearInterval(timer); then(); }
    }, 200);
    return true;
}

// After a save: the lineups still follow the old rankings, so the next step is in the message (owner's pick). Sync All
// redoes every lineup; with only manual leagues there's nothing to sync, so it's Optimize All.
export function dashSavedToast(set) {
    const used = State.leagues.filter(l => l.weeklyRankingSetId === set.id);
    const sync = State.leagues.some(l => !/^(manual|handoff)_/.test(l.leagueId));
    showToast(`"${set.name}" saved for ${leagueCountText(used.length)}. Next, update ${used.length === 1 ? 'its lineup' : 'their lineups'}.`, {
        action: { label: sync ? 'Sync and optimize' : 'Optimize only', onClick: () => document.getElementById(sync ? 'syncAllBtn' : 'optimizeAllBtn').click() },
    });
}

// --- THE PREVIEW'S "SAVE AS" ---
// The upload preview's choice while one from the Dashboard is open: { mode: 'replace' | 'new', setId, name, add }.
let choice = null;
export const dashChoice = () => choice && {
    mode: choice.setId ? 'replace' : 'new', setId: choice.setId,
    name: (document.getElementById('dashNewSetName')?.value || '').trim(),
    add: readLeaguePicker(document.getElementById('dashSaveLeagues')).add,
};

export function hideDashSaveAs() {
    choice = null;
    const el = document.getElementById('rankingsPreviewDash');
    if (el) { el.hidden = true; el.innerHTML = ''; }
}

export function showDashSaveAs(source) {
    const el = document.getElementById('rankingsPreviewDash');
    if (!el) return;
    const groups = weeklyGroups(State.leagues, State.rankingSets.weekly);
    const from = groups.find(g => g.id === source) || null;
    const real = groups.filter(g => g.id !== LEGACY).sort((a, b) => (b.id === source) - (a.id === source));
    const startNew = !from || from.id === LEGACY || suggestNewSet(from, State.currentNflWeek);
    choice = { setId: startNew ? null : from.id };

    const nameField = (label) => `<input type="text" id="dashNewSetName" class="form-input" maxlength="${RANKING_SET_NAME_MAX}" value="${escapeHtml(from ? newSetName(from, State.currentNflWeek) : '')}" placeholder="e.g. Week 5" aria-label="${label}">`;
    const option = (value, title, note, extra = '') => `<div class="mls-save-as">
            <label><input type="radio" name="dashSaveAs" value="${escapeHtml(value)}"${(choice.setId || '') === value ? ' checked' : ''}><span class="mls-save-as-title">${escapeHtml(title)}</span><span class="mls-save-as-note">${escapeHtml(note)}</span></label>${extra}
        </div>`;
    const updated = (g) => (getFreshness(g.updatedAt, 6)?.label || '').replace('Updated', 'updated');
    const newNote = from ? `${from.leagueIds.length === 1 ? '1 league moves' : `${from.leagueIds.length} leagues move`} to it${from.id === LEGACY ? '' : `, and "${from.name}" is kept`}.` : 'Choose its leagues below.';
    el.innerHTML = (real.length
        ? `<fieldset class="mls-save-as-list"><legend>Save as</legend>${real.map(g => option(g.id, `Update "${g.name}"`,
            `Used by ${leagueCountText(g.leagueIds.length)}, ${updated(g)}. Replacing it can't be undone.`)).join('')}${option('', 'Save as a new set', newNote, nameField('New set name'))}</fieldset>`
        : `<div class="input-group mb-3"><label for="dashNewSetName">Set name (optional)</label>${nameField('Set name')}</div>`)
        + `<details class="mls-save-leagues"><summary class="chevron-summary"><span>Leagues</span><span id="dashLeagueCount" class="mls-save-leagues-count"></span><svg class="chevron" aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg></summary><div id="dashSaveLeagues" class="mls-league-picker"></div></details>`;
    el.hidden = false;
    el.inert = false;

    const picker = document.getElementById('dashSaveLeagues');
    const confirmBtn = document.getElementById('rankingsPreviewConfirmBtn');
    const edits = new Map(); // leagueId -> checked, for the leagues you changed
    const boxes = () => [...picker.querySelectorAll('input:not(:disabled)')];
    const count = () => {
        const n = picker.querySelectorAll('input:checked').length, all = State.leagues.length;
        document.getElementById('dashLeagueCount').textContent = n === all ? (all === 1 ? '1 league' : `all ${all}`) : `${n} of ${all}`;
        confirmBtn.disabled = n === 0; // a set no league uses would do nothing here
    };
    const apply = () => {
        // A new set goes to the leagues on the set you tapped; with none yet, to every league.
        const pick = new Set(choice.setId ? [] : from ? from.leagueIds : State.leagues.map(l => l.leagueId));
        renderLeaguePicker(picker, 'weekly', { setId: choice.setId, pick, heading: 'Use this set in' });
        // Your own checks survive switching between Update and a new set (leagues already on the set stay locked on).
        boxes().forEach(b => { if (edits.has(b.value)) b.checked = edits.get(b.value); });
        const name = document.getElementById('dashNewSetName');
        if (real.length) name.hidden = !!choice.setId;
        confirmBtn.className = choice.setId ? 'btn btn-danger' : 'btn btn-primary';
        confirmBtn.textContent = choice.setId ? 'Replace set' : 'Save set';
        count();
    };
    el.onchange = (e) => {
        if (e.target.name === 'dashSaveAs') { choice.setId = e.target.value || null; apply(); return; }
        if (picker.contains(e.target)) edits.set(e.target.value, e.target.checked);
        count();
    };
    el.onclick = (e) => {
        if (!e.target.closest('[data-picker-all]')) return;
        boxes().forEach(b => edits.set(b.value, b.checked));
        count();
    };
    apply();
}
