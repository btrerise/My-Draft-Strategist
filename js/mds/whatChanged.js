// "What changed", under the Dashboard's Rankings line after you replace your rankings (improvements S4; Lineup Strategist
// has its own since S3). Kept for this visit only: a reload, another list or ✕ ends it. A blend or Quick-Start shows none.
// Once a draft has picks, who's still available comes first and the drafted ones fold below (owner's choice). renderSetupSteps
// (setupSteps.js) draws it on every change, so a pick that comes in moves him to that fold.
import { State, getActiveDraft } from './state.js';
import { moveBadgeMarkup } from './badges.js';
import { rankingChanges, splitDrafted } from './rankingChanges.js';
import { DEFAULT_MOVE_THRESHOLD, rankLabel } from '../shared/rankings/compare.js';
import { playerNameHTML } from '../shared/ui/playerCard.js';
import { escapeHtml } from '../shared/html.js';
import { scrollToCard } from '../shared/ui/setupChecklist.js';

// How many of each group show before its "more" fold (never for one): fewer on a phone, where the groups stack.
const phone = matchMedia('(max-width: 599.98px)');
phone.addEventListener('change', () => renderWhatChanged());
const shownOf = () => (phone.matches ? 3 : 5);

const icon = (path) => `<svg aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;
const UP = icon('<path d="M12 19V5"></path><path d="M5 12l7-7 7 7"></path>');
const DOWN = icon('<path d="M12 5v14"></path><path d="M19 12l-7 7-7-7"></path>');
const PLUS = icon('<path d="M12 5v14"></path><path d="M5 12h14"></path>');
const MINUS = icon('<path d="M5 12h14"></path>');
const SWAP = icon('<path d="M17 1l4 4-4 4"></path><path d="M3 11V9a4 4 0 0 1 4-4h14"></path><path d="M7 23l-4-4 4-4"></path><path d="M21 13v2a4 4 0 0 1-4 4H3"></path>');
const CHEVRON = '<svg aria-hidden="true" class="chevron chevron-flip" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>';

const GROUPS = [['rose', 'Up'], ['fell', 'Down'], ['added', 'New'], ['dropped', 'Off your list'], ['posChanged', 'New position']];

let current = null; // { draftId, updatedAt, changes, ignored, overQuickStart, dismissed }

/** After your own list replaced another: before is the pool it replaced (overQuickStart: Quick-Start's), after the new list. */
export function noteRankingsReplaced(before, after, { overQuickStart = false } = {}) {
    current = { draftId: getActiveDraft().draftId, updatedAt: State.rankingsMeta.updatedAt, ...rankingChanges(before, after), overQuickStart };
}

/**
 * The Tracker's chips by player id, for as long as the open draft has that list: ✕ closes the card and leaves them. None
 * over Quick-Start's list, where nearly everyone would have one.
 */
export function moveChips() {
    const chips = new Map();
    if (!current || current.overQuickStart || current.draftId !== getActiveDraft().draftId) return chips;
    const { rose, fell, added } = current.changes;
    for (const c of [...rose, ...fell]) chips.set(c.player.id, moveBadgeMarkup(c.delta, `${rankLabel(c.old, c.basis)} → ${rankLabel(c.new, c.basis)}`));
    for (const c of added) chips.set(c.player.id, moveBadgeMarkup(null));
    return chips;
}

/** Once it's drawn: the form that was open above it has folded, which can leave it off the screen. */
export function goToWhatChanged() {
    const { top, bottom } = document.getElementById('whatChanged').getBoundingClientRect();
    if (top < 80 || bottom > window.innerHeight) scrollToCard(document.getElementById('rankingsStep'));
}

/** Another list, by a blend or Quick-Start. The redraw comes with it. */
export function clearWhatChanged() { current = null; }

export function dismissWhatChanged() {
    current.dismissed = true;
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
    const limit = shownOf();
    const shown = changes.length === limit + 1 ? changes.length : limit;
    const more = changes.slice(shown);
    return `<div class="change-group"><h5 class="change-title">${title} <span class="change-count">${changes.length}</span></h5>${list(changes.slice(0, shown), title)}${
        more.length ? fold(key, `${more.length} more`, list(more, `${title}, the rest`)) : ''}</div>`;
}

function cardHTML({ available, drafted }, underWay, { overQuickStart, ignored }) {
    const groups = GROUPS.map(g => group(g, available[g[0]])).join('');
    const who = `${overQuickStart ? "Compared with Quick-Start's list. " : ''}${underWay ? 'Players still available. ' : ''}`;
    // compareRankings leaves out changes outside the top 24 QB or TE, 48 RB or WR, 16 K or DEF.
    const deeper = ignored ? `<p class="change-note change-deeper">${ignored} change${ignored === 1 ? '' : 's'} further down your list ${ignored === 1 ? "isn't" : "aren't"} shown.</p>` : '';
    const none = `<p class="change-note">${overQuickStart ? "Compared with Quick-Start's list. " : ''}${underWay ? 'No one still available' : 'No one'} ${ignored ? 'near the top of a position ' : ''}moved ${DEFAULT_MOVE_THRESHOLD} or more spots, joined your list or left it.</p>`;
    return `<div class="change-head"><h4 id="whatChangedTitle">What changed</h4><button type="button" class="close-banner-btn close-banner-btn-sm" data-action="dismissWhatChanged" aria-label="Dismiss what changed">✕</button></div>${
        groups ? `<p class="change-note">${who}Moves of ${DEFAULT_MOVE_THRESHOLD} or more spots at their position.</p><div class="change-grid">${groups}</div>` : none}${deeper}${
        drafted.length ? fold('drafted', `Already drafted <span class="change-count">${drafted.length}</span>`, list(drafted, 'Already drafted')) : ''}`;
}

let drawn = '';
export function renderWhatChanged() {
    const el = document.getElementById('whatChanged');
    const draft = getActiveDraft();
    // Its list came from another draft meanwhile (rookieRankings.js), so these changes aren't about it.
    if (current?.draftId === draft.draftId && current.updatedAt !== State.rankingsMeta?.updatedAt) current = null;
    const show = !!current && !current.dismissed && current.draftId === draft.draftId;
    const picks = draft.draftedPlayers || [];
    const html = show ? cardHTML(splitDrafted(current.changes, picks, State.players), picks.length > 0, current) : '';
    el.hidden = !show;
    if (html === drawn) return;
    drawn = html;
    const open = [...el.querySelectorAll('details[open]')].map(d => d.dataset.fold);
    el.innerHTML = html;
    el.querySelectorAll('details').forEach(d => { d.open = open.includes(d.dataset.fold); });
}
