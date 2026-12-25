// Draft Strategist's one-time tips (improvements U3c, U2c): which, where, and when. How they work: js/shared/ui/tips.js.
import { NAME_TIP, createTips } from '../shared/ui/tips.js';
import { KEYS } from '../shared/storage/keys.js';
import { State, getActiveDraft } from './state.js';
import { isDraftOver, isSleeperDraft } from './cardFacts.js';

export const tips = createTips(KEYS.mds.tipsSeen, {
    pick: '**Pick** puts a player on your team. **Taken** crosses off someone another team drafted.',
    autosync: "Turn on **Auto-Sync** and your Sleeper draft's picks fill in by themselves.",
});

const spots = {
    tracker() {
        const first = document.querySelector('#playerPool .player-card');
        return first ? [
            { id: 'pick', at: first, inside: true, point: first.querySelector('.btn-mine') },
            { id: NAME_TIP, at: first.querySelector('.card-top-row'), point: first.querySelector('.player-name-btn') },
        ] : [];
    },
    // Only for a Sleeper draft that's still on: without one, Auto-Sync has nothing to follow.
    board() {
        const draft = getActiveDraft();
        if (!draft || !draft.username || draft.username === 'Manual' || !draft.draftId || !isSleeperDraft(draft) || isDraftOver(draft)) return [];
        if (!document.querySelector('#draftMatrixContainer .draft-cell, #draftMatrixContainer table')) return [];
        return [{ id: 'autosync', at: document.querySelector('#boardTab .board-header-group'), point: document.getElementById('boardSyncToggle') }];
    },
};

/** After each drawing (renderBoard) and tab change: the open tab's tip, but none while Live Sync moves the list. */
export function placeTips() {
    const tab = document.querySelector('.tab-content.active')?.id.replace(/Tab$/, '');
    tips.place(!State.autoSyncTimer && spots[tab] ? spots[tab]() : []);
}
