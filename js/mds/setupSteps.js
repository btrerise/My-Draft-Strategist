// The Dashboard's setup (improvements S42): a line per step that says what the open draft has and how old it is, and opens
// that step's form in place. Which step opens by itself: the next one to do, when the page loads and as each gets done.
import { State, getActiveDraft } from './state.js';
import { hasDraftsToList } from './draftsCard.js';
import { fetchMarketValue } from './market.js';
import { rankedOnly } from './moveRankings.js';
import { isDraftOver, isSleeperDraft } from './cardFacts.js';
import { isLinearDraft } from '../shared/draftOrder.js';
import { escapeHtml } from '../shared/html.js';
import { KEYS } from '../shared/storage/keys.js';
import { getFreshness } from '../shared/freshness.js';
import { renderWhatChanged } from './whatChanged.js';
import { scrollToCard } from '../shared/ui/setupChecklist.js';
import { isShown } from '../shared/ui/hiddenTabs.js';

const RANKINGS_STALE_AFTER_DAYS = 14;
const ADP_STALE_AFTER_DAYS = 3;

/** "Rankings and ADP are old" for the open draft, or '': on phones its row in the list says so (draftsCard.js). */
export function oldListsText() {
    const draft = getActiveDraft();
    if (isSleeperDraft(draft) && isDraftOver(draft)) return '';
    const rankings = State.players.length && getFreshness(State.rankingsMeta?.updatedAt, RANKINGS_STALE_AFTER_DAYS)?.isStale;
    const adp = State.players.some(p => p.adpFrom) && getFreshness(State.adpMeta?.updatedAt, ADP_STALE_AFTER_DAYS)?.isStale;
    return rankings && adp ? 'Rankings and ADP are old' : rankings ? 'Rankings are old' : adp ? 'ADP is old' : '';
}
/** That note's tap: the setup's lines, at the one that's old. */
export function goToOldLists() {
    const old = document.querySelector('#setupSteps .freshness-stale')?.closest('details');
    scrollToCard(el('setupSteps'), old?.querySelector('summary'));
}

const el = (id) => document.getElementById(id);
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// "Updated 16 days ago", amber once it's old; a draft that's over needs nothing newer. HTML.
function ageHTML(meta, days, verb, over) {
    const fresh = getFreshness(meta?.updatedAt, days, verb);
    if (fresh) return ` <span class="${fresh.isStale && !over ? 'freshness-stale' : 'freshness-ok'}" title="${fresh.title}">${fresh.label}</span>`;
    return meta?.date ? ` ${verb} ${escapeHtml(meta.date)}` : ''; // saved before ages were (refactor 8B)
}

const SLOTS = [['QB', 'QB'], ['RB', 'RB'], ['WR', 'WR'], ['TE', 'TE'], ['WT', 'W/T'], ['WRRB', 'W/R'], ['FLEX', 'FLEX'], ['SFLEX', 'SFLEX'], ['K', 'K'], ['DEF', 'DEF'], ['BENCH', 'bench']];
function rosterLine(draft) {
    const slots = SLOTS.filter(([key]) => draft.limits?.[key] > 0).map(([key, label]) => `${draft.limits[key]} ${label}`).join(', ');
    const { teams = 12, rounds = 15, type, is3RR } = draft.settings || {};
    const order = type === 'auction' ? 'auction' : isLinearDraft(draft) ? 'same order every round' : is3RR ? 'snake with 3rd round reversal' : 'snake';
    return `${slots ? `${slots}. ` : ''}${teams} teams, ${rounds} rounds, ${order}.${isSleeperDraft(draft) ? ' From Sleeper.' : ''}`;
}

// What's saved, which the Tracker goes by, not what's typed.
const namesIn = (key) => (localStorage.getItem(key) || '').split(/[\n,]+/).filter(n => n.trim()).length;
function calloutsLine() {
    const parts = [[namesIn(KEYS.mds.targets), 'target'], [namesIn(KEYS.mds.avoids), 'avoid'], [namesIn(KEYS.mds.darts), 'dart throw']].filter(([n]) => n).map(([n, word]) => plural(n, word));
    return { done: parts.length > 0, text: `${parts.join(', ') || 'Players to target or avoid'}. The same in every draft.` };
}

const setHTML = (node, html) => { if (node.innerHTML !== html) node.innerHTML = html; };
const setText = (node, text) => { if (node.textContent !== text) node.textContent = text; };

let nextWas;          // the step that was next at the last look; undefined before the first
let seen = {};        // the draft and its lists at the last look

/** s: getSetupState's answer. autoOpen: false while the start card has the next step itself. */
export function renderSetupSteps(s, { autoOpen = true } = {}) {
    if (!el('setupSteps')) return;
    const draft = getActiveDraft();
    const over = isSleeperDraft(draft) && isDraftOver(draft);
    const inList = hasDraftsToList();
    const callouts = calloutsLine();
    const fetched = s.adp && !!State.adpMeta && State.players.some(p => p.adpFrom);
    const steps = [
        ['rankingsStep', s.rankings, s.rankings ? `${plural(rankedOnly(State.players).length, 'player')}.${ageHTML(State.rankingsMeta, RANKINGS_STALE_AFTER_DAYS, 'Updated', over)}` : 'Quick-Start, or upload your own.'],
        ['draftStep', s.draft, 'Type your Sleeper username and pick from your drafts.'],
        ['adpStep', s.adp, fetched ? `${escapeHtml(State.adpMeta.format)}.${ageHTML(State.adpMeta, ADP_STALE_AFTER_DAYS, 'Fetched', over)}`
            : s.adp ? 'From your rankings.' : s.rankings ? 'See where players go in real drafts.' : 'Comes with Quick-Start, or fetch it after your rankings.'],
        ['rosterStep', isSleeperDraft(draft), escapeHtml(rosterLine(draft)), 'optional'],
        ['calloutsStep', callouts.done, callouts.text, 'optional'],
    ];
    el('draftStep').hidden = inList;
    const next = !s.rankings ? 'rankingsStep' : !inList && !s.draft ? 'draftStep' : null;
    let number = 0;
    for (const [id, done, status, optional] of steps) {
        const step = el(id);
        if (!step.hidden && !optional) setText(step.querySelector('.dash-step-num'), String(++number));
        step.classList.toggle('is-done', done);
        step.classList.toggle('is-next', id === next);
        setText(step.querySelector('.dash-step-done'), done ? ', done' : '');
        setHTML(step.querySelector('.dash-step-status'), status);
    }
    const first = !s.draft && !inList;
    setText(el('setupStepsTitle'), s.draft ? `Set up ${s.draftName}` : 'Set up your draft');
    setText(el('setupStepsCount'), first ? `${[s.rankings, s.draft, s.adp].filter(Boolean).length} of 3 done` : '');
    el('rankingsStep').querySelector('.dash-step-side').hidden = !s.rankings;
    el('fetchAgainBtn').hidden = !fetched;
    el('liveSyncRow').hidden = !isSleeperDraft(draft) || over;
    el('skipToTracker').hidden = !s.rankings || !first;

    renderWhatChanged();

    const now = { draftId: draft.draftId, rankingsMeta: State.rankingsMeta, adpMeta: State.adpMeta };
    const sameDraft = seen.draftId === now.draftId;
    // The format this draft's market values came in, ready to fetch again.
    if (!sameDraft && now.adpMeta?.value) el('adpFormatSelect').value = now.adpMeta.value;
    // A form that has just done its job folds.
    if (sameDraft && now.rankingsMeta !== seen.rankingsMeta && s.rankings) fold('setupRankingsCard');
    if (sameDraft && now.adpMeta !== seen.adpMeta && fetched) fold('setupAdpCard');
    seen = now;
    if (next !== nextWas && next && autoOpen) el(next).querySelector('details').open = true;
    nextWas = autoOpen ? next : undefined;
}

function fold(id) {
    const card = el(id);
    if (!card.open) return;
    const hadFocus = card.contains(document.activeElement);
    card.open = false;
    if (hadFocus) card.querySelector('summary').focus({ preventScroll: true });
    // The form was longer than the screen: the step you were in stays in view.
    // Only while you're still on this tab: the list can arrive after you've gone to another (improvements S43).
    if (isShown(card) && card.getBoundingClientRect().top < 0) card.scrollIntoView({ block: 'center' });
}

/** "Fetch again" on the market value's line: from where it came last time, or the form when that isn't known. */
export function fetchAgain(btn) {
    const value = State.adpMeta?.value;
    if (!value) { el('setupAdpCard').open = true; el('adpFormatSelect').focus(); return; }
    el('adpFormatSelect').value = value;
    fetchMarketValue(btn);
}
