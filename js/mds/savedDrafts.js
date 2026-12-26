// The drafts saved on this device, for the Dashboard's list (draftsCard.js), and deleting one (improvements F59, S42). Each
// one keeps its picks and its own copy of the rankings, so old drafts are what fills Draft Strategist's share of the storage.
import { State, ensureDefaultDraft, getActiveDraft, refreshDraftDropdown, saveActiveDraftState, switchDraftProfile } from './state.js';
import { draftPoolKey } from './storage.js';
import { isDraftOver, isSleeperDraft } from './cardFacts.js';
import { drawDrafts, focusAfterDelete, showDeleteDrafts } from './draftsCard.js';
import { showTab, toggleAutoSync } from './main.js';
import { setSavedDraftsAction } from './save.js';
import { KEYS } from '../shared/storage/keys.js';
import { showConfirm } from '../shared/ui/confirm.js';
import { showToast } from '../shared/ui/toast.js';

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const picksIn = (d) => (d.draftedPlayers || []).length;
const slotsIn = (d) => (d.settings?.teams || 0) * (d.settings?.rounds || 0);

/** Not the "Main Draft" every browser starts with. */
export const isOwnDraft = (d) => d.draftId !== 'draft_default';
export const hasOwnDrafts = () => State.drafts.some(isOwnDraft);

/** Sleeper says it's over, or every pick is marked in one you track by hand. */
export const isFinished = (d) => (isSleeperDraft(d) ? isDraftOver(d) : slotsIn(d) > 0 && picksIn(d) >= slotsIn(d));

/** A saved draft's line: "31 of 180 picks made, 3 on your team". */
export function savedLine(d) {
    const picks = picksIn(d), slots = slotsIn(d), mine = (d.myTeam || []).length;
    if (!isFinished(d)) return `${picks <= slots ? `${picks} of ${plural(slots, 'pick')}` : plural(picks, 'pick')} made${mine ? `, ${mine} on your team` : ''}`;
    // The season tells a renewed league's drafts apart: they have the same name.
    return [isSleeperDraft(d) ? `Sleeper${d.season ? ` ${d.season}` : ''}` : 'By hand',
        d.finishedAt && `finished ${new Date(d.finishedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`,
        plural(picks, 'pick')].filter(Boolean).join(', ');
}

// The storage-full message's button (save.js): the list, ready to delete from.
setSavedDraftsAction(() => (hasOwnDrafts() ? {
    label: 'Delete drafts',
    onClick() {
        const onSetup = document.getElementById('setupTab').classList.contains('active');
        // After the tab switch has landed, or its scroll to the top would undo this one.
        (onSetup ? Promise.resolve() : showTab('setup')).then(showDeleteDrafts);
    },
} : null));

export async function deleteDraft(draftId) {
    const draft = State.drafts.find(d => d.draftId === draftId);
    if (!draft) return;
    const back = isSleeperDraft(draft) ? 'To get the picks back, sync it from Sleeper again.' : "It isn't from Sleeper, so this can't be undone.";
    if (!await showConfirm(`This deletes ${draft.name}: its picks, its queue and its own copy of your rankings. ${back}\n\nLeagues in Lineup Strategist aren't affected.`,
        { title: 'Delete this draft?', confirmText: 'Delete Draft', danger: true })) return;

    // Live Sync may have replaced the draft's object, or you may have switched, while the question was open.
    const index = State.drafts.findIndex(d => d.draftId === draftId);
    if (index === -1) return;
    const buttons = [...document.querySelectorAll('.your-drafts .draft-row-delete')];
    const row = buttons.findIndex(b => b.dataset.draftId === draftId);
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
    drawDrafts();
    focusAfterDelete(row); // the button that was tapped is gone
    showToast(`${draft.name} deleted`);
}
