// One list of rankings for all your rookie drafts of the same kind (improvements S74, Benton's pick): Superflex and 1QB
// leagues rank rookies differently, so a list only goes between drafts with the same quarterbacks.
//   Loading rankings with a rookie draft open offers them to your others of its kind (import.js calls offerToOtherRookieDrafts).
//   A rookie draft opened for the first time takes the list of one you have of its kind (rookieDraftsCard.js).
import { State, getActiveDraft, refreshDraftDropdown, saveAndRenderDraftState } from './state.js';
import { draftPoolKey, readDraftPlayerPool, savePlayerPool } from './storage.js';
import { movePicks, rankedOnly } from './moveRankings.js';
import { saveEntries } from './save.js';
import { KEYS } from '../shared/storage/keys.js';
import { showConfirm } from '../shared/ui/confirm.js';
import { showToast } from '../shared/ui/toast.js';

const isSuperflex = (d) => (d.limits?.SFLEX || 0) > 0 || (d.limits?.QB || 0) > 1;
const kindOf = (d) => (isSuperflex(d) ? 'Superflex' : '1QB');

// The rookie drafts on the Dashboard's card that you've opened: Sleeper says which they are.
function openedRookieDrafts() {
    const rows = readJSON(KEYS.mds.rookieDrafts, null)?.rows;
    const ids = new Set((Array.isArray(rows) ? rows : []).map(r => r.id));
    return State.drafts.filter(d => ids.has(d.draftId));
}
const namesOf = (drafts) => drafts.map(d => d.name).join('\n');

/** After rankings load. Asks first: it replaces the other drafts' lists. */
export async function offerToOtherRookieDrafts() {
    const open = getActiveDraft();
    const others = () => {
        const rookie = openedRookieDrafts();
        return rookie.some(d => d.draftId === open.draftId) ? rookie.filter(d => d.draftId !== open.draftId && isSuperflex(d) === isSuperflex(open)) : [];
    };
    const asked = others();
    if (!asked.length) return;
    const kind = kindOf(open);
    const many = asked.length > 1;
    const yes = await showConfirm(`This replaces the rankings in your other ${kind} rookie draft${many ? 's' : ''}. ${many ? 'Their' : 'Its'} picks and queue${many ? 's' : ''} stay.\n\n${namesOf(asked)}`,
        { title: `Use these rankings for ${many ? `${asked.length} other drafts` : asked[0].name} too?`, confirmText: many ? 'Use for These Too' : 'Use for It Too', cancelText: 'Only This Draft' });
    if (!yes || State.activeDraftId !== open.draftId) return;

    const ids = new Set(asked.map(d => d.draftId));
    const list = rankedOnly(State.players);
    const pools = [];
    const drafts = State.drafts.map(d => {
        if (!ids.has(d.draftId)) return d;
        const before = readDraftPlayerPool(d);
        // With no list of its own, nothing says who its picks are: the next sync fills them in again from Sleeper.
        const moved = before ? movePicks(d, before, list) : { draft: { ...d, draftedPlayers: [], myTeam: [], queue: [], rawDraftPicks: [] }, players: list };
        delete moved.draft.players;
        pools.push([draftPoolKey(d.draftId), JSON.stringify(moved.players)]);
        return moved.draft;
    });
    if (!saveEntries([...pools, [KEYS.mds.drafts, JSON.stringify(drafts)]], { lost: 'your other rookie drafts keep the rankings they had.' })) return;
    State.drafts = drafts;
    refreshDraftDropdown();
    showToast(many ? `${asked.length} other ${kind} drafts have these rankings now` : `${asked[0].name} has these rankings now`);
}

/**
 * A rookie draft just opened for the first time has a copy of whatever list was on screen. `from`: the draft that was open.
 * Takes one from a rookie draft of its kind instead; with none, says so if the list is another kind's.
 */
export function matchRookieRankings(from) {
    const draft = getActiveDraft();
    const rookie = openedRookieDrafts().filter(d => d.draftId !== draft.draftId);
    const wasOpen = rookie.find(d => d.draftId === from);
    if (wasOpen && isSuperflex(wasOpen) === isSuperflex(draft)) return; // the list on screen was already its kind's
    const donor = rookie.filter(d => isSuperflex(d) === isSuperflex(draft) && readDraftPlayerPool(d)).at(-1);
    if (donor) {
        const moved = movePicks(draft, State.players, rankedOnly(readDraftPlayerPool(donor)));
        State.drafts = State.drafts.map(d => (d === draft ? moved.draft : d));
        State.players = moved.players;
        savePlayerPool();
        saveAndRenderDraftState();
        showToast(`Using your ${kindOf(draft)} rankings from ${donor.name}`);
    } else if (wasOpen && State.players.length) {
        showToast(`${draft.name} is ${kindOf(draft)}, but these rankings are from ${wasOpen.name}, which is ${kindOf(wasOpen)}. Load ${kindOf(draft)} ones on the Dashboard.`, { duration: 9000 });
    }
}
