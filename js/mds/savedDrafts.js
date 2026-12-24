// The Saved drafts list under Add / Sync Draft (improvements F59): every draft you've added, each with a Delete. Each one
// keeps its picks and its own copy of the rankings, so old drafts are what fills Draft Strategist's share of the storage.
import { State, ensureDefaultDraft, getActiveDraft, refreshDraftDropdown, saveActiveDraftState, switchDraftProfile } from './state.js';
import { draftPoolKey } from './storage.js';
import { isDraftOver } from './cardFacts.js';
import { showTab, toggleAutoSync } from './main.js';
import { setSavedDraftsAction } from './save.js';
import { KEYS } from '../shared/storage/keys.js';
import { escapeHtml } from '../shared/html.js';
import { showConfirm } from '../shared/ui/confirm.js';
import { scrollToCard } from '../shared/ui/setupChecklist.js';
import { showToast } from '../shared/ui/toast.js';

const TRASH = '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path><path d="M10 11v6M14 11v6"></path><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path></svg>';

const isSleeperDraft = (d) => !/^(manual|draft)_/.test(d.draftId);

function describe(d) {
    const picks = (d.draftedPlayers || []).length;
    const slots = (d.settings?.teams || 0) * (d.settings?.rounds || 0);
    const count = isSleeperDraft(d) && !isDraftOver(d) && picks <= slots ? `${picks} of ${slots} picks` : `${picks} ${picks === 1 ? 'pick' : 'picks'}`;
    // The season tells a renewed league's drafts apart: they have the same name.
    return [isSleeperDraft(d) ? `Sleeper${d.season ? ` ${escapeHtml(d.season)}` : ''}` : 'Manual', count, isSleeperDraft(d) && isDraftOver(d) && 'complete', d.draftId === State.activeDraftId && 'open now']
        .filter(Boolean).join(', ');
}

const hasOwnDrafts = () => State.drafts.some(d => d.draftId !== 'draft_default');

// The storage-full message's button (save.js): the list, opened.
setSavedDraftsAction(() => (hasOwnDrafts() ? { label: 'Saved drafts', onClick: openSavedDrafts } : null));
function openSavedDrafts() {
    const box = document.getElementById('savedDrafts');
    const onSetup = document.getElementById('setupTab').classList.contains('active');
    // After the tab switch has landed, or its scroll to the top would undo this one.
    (onSetup ? Promise.resolve() : showTab('setup')).then(() => {
        box.open = true;
        scrollToCard(box, box.querySelector('summary'));
    });
}

let drawn = '';
// With every redraw of the board (setupGuide.js); it touches the page only when a draft changed. Hidden until you've added one.
export function renderSavedDrafts() {
    const box = document.getElementById('savedDrafts');
    if (!box) return;
    box.hidden = !hasOwnDrafts();
    const html = State.drafts.map(d => `<li>
            <span class="saved-draft-text"><span class="saved-draft-name">${escapeHtml(d.name)}</span><span class="saved-draft-meta">${describe(d)}</span></span>
            <button type="button" class="btn-bare saved-draft-delete" data-action="deleteDraft" data-draft-id="${escapeHtml(d.draftId)}" aria-label="Delete ${escapeHtml(d.name)}">${TRASH}</button>
        </li>`).join('');
    if (html === drawn) return;
    drawn = html;
    document.getElementById('savedDraftsTitle').textContent = `Saved drafts (${State.drafts.length})`;
    document.getElementById('savedDraftsList').innerHTML = html;
}

export async function deleteDraft(draftId) {
    const draft = State.drafts.find(d => d.draftId === draftId);
    if (!draft) return;
    const back = isSleeperDraft(draft) ? 'To get the picks back, sync it from Sleeper again.' : "It isn't from Sleeper, so this can't be undone.";
    if (!await showConfirm(`This deletes ${draft.name}: its picks, its queue and its own copy of your rankings. ${back}\n\nLeagues in Lineup Strategist aren't affected.`,
        { title: 'Delete this draft?', confirmText: 'Delete Draft', danger: true })) return;

    // Live Sync may have replaced the draft's object, or you may have switched, while the question was open.
    const index = State.drafts.findIndex(d => d.draftId === draftId);
    if (index === -1) return;
    const wasOpen = State.activeDraftId === draftId;
    if (wasOpen && State.autoSyncTimer) toggleAutoSync(false); // it would bring the draft back
    // First, so there's room for what's saved next.
    localStorage.removeItem(draftPoolKey(draftId));
    // Sync and Live Sync take the draft from this field, so it would come back.
    if (localStorage.getItem(KEYS.mds.draftId) === draftId) localStorage.removeItem(KEYS.mds.draftId);
    const idField = document.getElementById('sleeperDraftId');
    if (idField && idField.value.trim().split('/').pop().split('?')[0] === draftId) idField.value = '';
    State.drafts.splice(index, 1);
    if (!State.drafts.length) {
        ensureDefaultDraft();
        // It starts from the picks saved before there were several drafts, if this browser has any: those are the ones just deleted.
        Object.assign(getActiveDraft(), { draftedPlayers: [], myTeam: [], rawDraftPicks: [], totalPicks: 0 });
    }
    if (wasOpen) switchDraftProfile(State.drafts[Math.min(index, State.drafts.length - 1)].draftId); // draws everything
    saveActiveDraftState();
    refreshDraftDropdown();
    renderSavedDrafts();

    // The button that was tapped is gone.
    const buttons = document.querySelectorAll('#savedDraftsList .saved-draft-delete');
    const next = buttons[Math.min(index, buttons.length - 1)];
    if (!document.getElementById('savedDrafts').hidden && next) next.focus({ preventScroll: true });
    else document.getElementById('newDraftName')?.focus({ preventScroll: true });
    showToast(`${draft.name} deleted`);
}
