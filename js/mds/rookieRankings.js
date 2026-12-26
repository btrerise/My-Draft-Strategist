// One list of rankings for all your rookie drafts of the same kind (improvements S74, Benton's pick): Superflex and 1QB
// leagues rank rookies differently, so a list only goes between drafts with the same quarterbacks.
//   Loading rankings with a rookie draft open offers them to your others of its kind (import.js calls offerToOtherRookieDrafts).
//   A rookie draft opened for the first time takes the list of one you have of its kind (draftsCard.js).
import { State, getActiveDraft, listMeta, listMetaEntries, refreshDraftDropdown, saveActiveDraftState, saveAndRenderDraftState } from './state.js';
import { draftPoolKey, readDraftPlayerPool, savePlayerPool } from './storage.js';
import { movePicks, rankedOnly } from './moveRankings.js';
import { saveEntries } from './save.js';
import { KEYS } from '../shared/storage/keys.js';
import { showConfirm } from '../shared/ui/confirm.js';
import { showToast } from '../shared/ui/toast.js';

const isSuperflex = (d) => (d.limits?.SFLEX || 0) > 0 || (d.limits?.QB || 0) > 1;
const kindOf = (d) => (isSuperflex(d) ? 'Superflex' : '1QB');

// The rookie drafts in the Dashboard's list that you've opened: Sleeper says which they are. (A list saved before S42 only
// had rookie drafts, and doesn't say so.)
function openedRookieDrafts() {
    const rows = readJSON(KEYS.mds.rookieDrafts, null)?.rows;
    const ids = new Set((Array.isArray(rows) ? rows : []).filter(r => r.rookie !== false).map(r => r.id));
    return State.drafts.filter(d => ids.has(d.draftId));
}
const namesOf = (drafts) => drafts.map(d => d.name).join('\n');

const hasPicks = (d) => [d.draftedPlayers, d.myTeam, d.queue].some(ids => ids?.length);

/** After rankings load. Asks first: it replaces the other drafts' lists. */
export async function offerToOtherRookieDrafts() {
    const open = getActiveDraft();
    const rookie = openedRookieDrafts();
    // What this list is for: `rankedFor` is 'Superflex' or '1QB' only on a rookie draft whose list was loaded for it, or came
    // from one that was. A draft opened with some other list on screen has a copy of that, which says nothing about its kind.
    const kind = rookie.includes(open) ? kindOf(open) : undefined;
    if (open.rankedFor !== kind) {
        open.rankedFor = kind;
        saveActiveDraftState();
    }
    if (!kind) return;
    // A draft with picks but no list of its own (added by its ID) is left out: nothing says who its picks and queue are.
    const asked = rookie.filter(d => d !== open && kindOf(d) === kind && (readDraftPlayerPool(d) || !hasPicks(d)));
    if (!asked.length) return;
    const many = asked.length > 1;
    const yes = await showConfirm(`This replaces the rankings in your other ${kind} rookie draft${many ? 's' : ''}. ${many ? 'Their' : 'Its'} picks and queue${many ? 's' : ''} stay.\n\n${namesOf(asked)}`,
        { title: `Use these rankings for ${many ? `${asked.length} other drafts` : asked[0].name} too?`, confirmText: many ? 'Use for These Too' : 'Use for It Too', cancelText: 'Only This Draft' });
    if (!yes || State.activeDraftId !== open.draftId) return;

    const ids = new Set(asked.map(d => d.draftId));
    const list = rankedOnly(State.players);
    const pools = [];
    const drafts = State.drafts.map(d => {
        if (!ids.has(d.draftId)) return d;
        const moved = movePicks(d, readDraftPlayerPool(d) || [], list);
        delete moved.draft.players;
        pools.push([draftPoolKey(d.draftId), JSON.stringify(moved.players)]);
        return { ...moved.draft, ...listMeta(), rankedFor: kind };
    });
    if (!saveEntries([...pools, [KEYS.mds.drafts, JSON.stringify(drafts)]], { lost: 'your other rookie drafts keep the rankings they had.' })) return;
    State.drafts = drafts;
    refreshDraftDropdown();
    showToast(many ? `${asked.length} other ${kind} drafts have these rankings now` : `${asked[0].name} has these rankings now`);
}

/**
 * A rookie draft just opened for the first time has a copy of whatever list was on screen. `from`: the draft that was open.
 * Takes the list of a rookie draft of its kind instead; with none, says so if the one on screen looks like another kind's.
 */
export function matchRookieRankings(from) {
    const draft = getActiveDraft();
    const kind = kindOf(draft);
    const rookie = openedRookieDrafts().filter(d => d.draftId !== draft.draftId);
    const wasOpen = rookie.find(d => d.draftId === from);
    const listOf = (d) => rankedOnly(readDraftPlayerPool(d) || []);
    // The one that was open first: its list is already on screen.
    const donor = [...rookie, wasOpen].filter(d => d?.rankedFor === kind && listOf(d).length).at(-1);
    if (donor) {
        const moved = movePicks(draft, State.players, listOf(donor));
        State.rankingsMeta = donor.rankingsMeta ?? null;
        State.adpMeta = donor.adpMeta ?? null;
        State.drafts = State.drafts.map(d => (d === draft ? { ...moved.draft, ...listMeta(), rankedFor: kind } : d));
        State.players = moved.players;
        savePlayerPool({ also: listMetaEntries() });
        saveAndRenderDraftState();
        if (donor !== wasOpen) showToast(`Using your ${kind} rankings from ${donor.name}`);
        return;
    }
    if (!wasOpen || !rankedOnly(State.players).length) return;
    draft.rankedFor = wasOpen.rankedFor; // the same list
    saveActiveDraftState();
    if (wasOpen.rankedFor) {
        showToast(`${draft.name} is ${kind}, but these are your ${wasOpen.rankedFor} rankings. Load ${kind} ones on the Dashboard.`, { duration: 9000 });
    } else if (kindOf(wasOpen) !== kind) {
        showToast(`${draft.name} is ${kind} and ${wasOpen.name} is ${kindOf(wasOpen)}. Check that these rankings fit, or load others on the Dashboard.`, { duration: 9000 });
    }
}

/** Another kind of draft, just opened for the first time from a rookie draft: it got a copy of a list of rookies. */
export function warnIfRookieRankings(from) {
    const draft = getActiveDraft();
    const wasOpen = openedRookieDrafts().find(d => d.draftId === from);
    if (!wasOpen || !rankedOnly(State.players).length) return;
    showToast(`${draft.name} isn't a rookie draft, but these are the rankings from ${wasOpen.name}. Load its own on the Dashboard.`, { duration: 9000 });
}
