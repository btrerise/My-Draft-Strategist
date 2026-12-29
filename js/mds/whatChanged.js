// "What changed", under the Dashboard's Rankings line after you replace your rankings (improvements S4; Lineup Strategist
// has its own since S3). Kept for this visit only: a reload, another list or ✕ ends it. A blend or Quick-Start shows none.
// Once a draft has picks, who's still available comes first and the drafted ones fold below (owner's choice). renderSetupSteps
// (setupSteps.js) draws it on every change, so a pick that comes in moves him to that fold.
import { State, getActiveDraft } from './state.js';
import { rankingChanges, splitDrafted } from './rankingChanges.js';
import { DEFAULT_MOVE_THRESHOLD, rankLabel } from '../shared/rankings/compare.js';
import { playerNameHTML } from '../shared/ui/playerCard.js';
import { escapeHtml } from '../shared/html.js';
import { scrollToCard } from '../shared/ui/setupChecklist.js';

const SHOWN = 5; // of each group, before its "more" fold (never for one)

const icon = (path) => `<svg aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;
const UP = icon('<path d="M12 19V5"></path><path d="M5 12l7-7 7 7"></path>');
const DOWN = icon('<path d="M12 5v14"></path><path d="M19 12l-7 7-7-7"></path>');
const PLUS = icon('<path d="M12 5v14"></path><path d="M5 12h14"></path>');
const MINUS = icon('<path d="M5 12h14"></path>');
const SWAP = icon('<path d="M17 1l4 4-4 4"></path><path d="M3 11V9a4 4 0 0 1 4-4h14"></path><path d="M7 23l-4-4 4-4"></path><path d="M21 13v2a4 4 0 0 1-4 4H3"></path>');
const CHEVRON = '<svg aria-hidden="true" class="chevron chevron-flip" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>';

const GROUPS = [['rose', 'Up'], ['fell', 'Down'], ['added', 'New'], ['dropped', 'Off your list'], ['posChanged', 'New position']];

let current = null; // { draftId, updatedAt, changes }

/** After your own list replaced another: before is the pool it replaced, after the new list. */
export function noteRankingsReplaced(before, after) {
    current = { draftId: getActiveDraft().draftId, updatedAt: State.rankingsMeta.updatedAt, changes: rankingChanges(before, after) };
}

/** Once it's drawn: the form that was open above it has folded, which can leave it off the screen. */
export function goToWhatChanged() {
    const { top, bottom } = document.getElementById('whatChanged').getBoundingClientRect();
    if (top < 80 || bottom > window.innerHeight) scrollToCard(document.getElementById('rankingsStep'));
}

/** Another list, by a blend or Quick-Start. The redraw comes with it. */
export function clearWhatChanged() { current = null; }

export function dismissWhatChanged() {
    current = null;
    renderWhatChanged();
    document.querySelector('#setupRankingsCard > summary').focus({ preventScroll: true });
}

function row(c) {
    const { player } = c;
    // Off the list, he's not in the pool his card is opened from.
    const name = c.type === 'dropped' ? escapeHtml(player.name) : playerNameHTML({ id: player.id, name: player.name });
    const ranks = (side) => escapeHtml(rankLabel(side, c.basis));
    const [cls, mark, text] = {
        moved: () => [c.delta > 0 ? 'is-up' : 'is-down', c.delta > 0 ? UP : DOWN,
            `${ranks(c.old)} → ${ranks(c.new)}</span><span class="change-delta">${c.delta > 0 ? '+' : '−'}${Math.abs(c.delta)}`],
        added: () => ['is-up', PLUS, `new, ${ranks(c.new)}`],
        dropped: () => ['is-down', MINUS, `was ${ranks(c.old)}`],
        posChanged: () => ['', SWAP, `${ranks(c.old)} → ${ranks(c.new)}`],
    }[c.type]();
    return `<li class="change-row ${cls}"><span class="change-icon">${mark}</span><span class="change-name">${name}</span><span class="change-ranks">${text}</span></li>`;
}

const list = (changes, label) => `<ul class="change-list" aria-label="${label}">${changes.map(row).join('')}</ul>`;
const fold = (key, summary, body) => `<details class="change-fold" data-fold="${key}"><summary class="chevron-summary"><span>${summary}</span>${CHEVRON}</summary>${body}</details>`;

function group([key, title], changes) {
    if (!changes.length) return '';
    const shown = changes.length === SHOWN + 1 ? changes.length : SHOWN;
    const more = changes.slice(shown);
    return `<div class="change-group"><h5 class="change-title">${title} <span class="change-count">${changes.length}</span></h5>${list(changes.slice(0, shown), title)}${
        more.length ? fold(key, `${more.length} more`, list(more, `${title}, the rest`)) : ''}</div>`;
}

function cardHTML({ available, drafted }, underWay) {
    const groups = GROUPS.map(g => group(g, available[g[0]])).join('');
    const who = underWay ? 'Players still available. ' : '';
    const none = `<p class="change-note">${underWay ? 'No one still available' : 'No one'} moved ${DEFAULT_MOVE_THRESHOLD} or more spots at their position, joined your list or left it.</p>`;
    return `<div class="change-head"><h4 id="whatChangedTitle">What changed</h4><button type="button" class="close-banner-btn close-banner-btn-sm" data-action="dismissWhatChanged" aria-label="Dismiss what changed">✕</button></div>${
        groups ? `<p class="change-note">${who}Moves of ${DEFAULT_MOVE_THRESHOLD} or more spots at their position.</p><div class="change-grid">${groups}</div>` : none}${
        drafted.length ? fold('drafted', `Already drafted <span class="change-count">${drafted.length}</span>`, list(drafted, 'Already drafted')) : ''}`;
}

let drawn = '';
export function renderWhatChanged() {
    const el = document.getElementById('whatChanged');
    const draft = getActiveDraft();
    // Its list came from another draft meanwhile (rookieRankings.js), so these changes aren't about it.
    if (current?.draftId === draft.draftId && current.updatedAt !== State.rankingsMeta?.updatedAt) current = null;
    const show = !!current && current.draftId === draft.draftId;
    const picks = draft.draftedPlayers || [];
    const html = show ? cardHTML(splitDrafted(current.changes, picks, State.players), picks.length > 0) : '';
    el.hidden = !show;
    if (html === drawn) return;
    drawn = html;
    const open = [...el.querySelectorAll('details[open]')].map(d => d.dataset.fold);
    el.innerHTML = html;
    el.querySelectorAll('details').forEach(d => { d.open = open.includes(d.dataset.fold); });
}
