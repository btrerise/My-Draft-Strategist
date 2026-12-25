// Your team beside the Tracker (improvements M13): on windows 1200px and wider, #teamPane stays in view while the list
// scrolls. It's the Team tab made compact, drawn with every renderBoard; css/mds.css shows it only where there's room.
import { escapeHtml } from '../shared/html.js';
import { playerNameHTML } from '../shared/ui/playerCard.js';
import { POWER_POSITIONS } from '../shared/power.js';
import { pricePaid } from './auction.js';
import { THIN_TAG_HTML, slotLabelMarkup } from './badges.js';
import { lineupSlots, slotCounts } from './lineupSlots.js';
import { ordinal } from './rookieTeam.js';
import { retryHTML, rookiePicksHTML, rookieRosterHTML } from './rookieTeamView.js';

const paneEl = () => document.getElementById('teamPane');

const chip = (group) => `<span class="badge${['FLX', 'SFLX'].includes(group) ? '' : ` pos-badge ${group}`}">${group}</span>`;

function slotRow(draft, { label, color, textClass, player: p }, alone) {
    const name = slotLabelMarkup(alone ? label.replace(/\d+$/, '') : label, p ? color : 'var(--text-muted)', p ? textClass : '');
    if (!p) return `<li class="is-open">${name}<span class="team-pane-name">Empty</span></li>`;
    const price = pricePaid(draft, p); // it takes the bye's room
    const facts = [price === null ? '' : `<b>$${price}</b>`, escapeHtml(p.team), price === null && p.bye && p.bye !== '-' ? `bye ${escapeHtml(p.bye)}` : ''].filter(Boolean);
    return `<li>${name}<span class="team-pane-name">${playerNameHTML({ id: p.id, name: p.name })}</span><span class="team-pane-facts">${facts.join(' · ')}</span><button type="button" class="mds-btn-sm btn-draft" data-action="undoDraft" data-id="${p.id}" aria-label="Undo ${escapeHtml(p.name)}">Undo</button></li>`;
}

function lineupHTML(draft, playerById) {
    const { slots, bench } = lineupSlots(draft.limits || {}, draft.myTeam.map(id => playerById.get(id)).filter(Boolean));
    const counts = slotCounts(slots);
    const total = Object.fromEntries(counts.map(c => [c.group, c.total]));
    const needs = counts.map(({ group, filled, total: n }) => `<li class="${filled < n ? 'is-open' : ''}">${chip(group)}<span><b>${filled}</b>/${n}</span></li>`).join('');
    return `<ul class="team-pane-counts" aria-label="Starting spots filled">${needs}</ul>
        <ul class="team-pane-rows" aria-label="Starters">${slots.map(s => slotRow(draft, s, total[s.group] === 1)).join('')}</ul>
        ${bench.length ? `<h4>Bench</h4><ul class="team-pane-rows" aria-label="Bench">${bench.map(p => slotRow(draft, { label: 'BN', color: 'var(--text-muted)', player: p })).join('')}</ul>` : ''}`;
}

function rookieHTML(draft, team) {
    const roster = rookieRosterHTML(draft, team);
    if (team.state === 'loading') return `<p class="card-desc">Loading your team from Sleeper…</p>${roster}`;
    if (team.state === 'failed') return `<p class="card-desc">Couldn't load your team from Sleeper.</p>${retryHTML}${roster}`;
    const picks = rookiePicksHTML(draft, team);
    if (!team.source.ranked || team.positions.QB.rank == null) return picks + roster;
    const ranks = POWER_POSITIONS.map(pos => {
        const { rank, thin } = team.positions[pos];
        return `<li><button type="button" class="${thin ? 'is-open' : ''}" data-action="showRookiePosition" data-pos="${pos}">${chip(pos)}<b>${ordinal(rank)}</b>${thin ? THIN_TAG_HTML : ''}</button></li>`;
    }).join('');
    return `<ul class="team-pane-counts is-ranks" aria-label="Your ranks in this league">${ranks}</ul>${picks}${roster}`;
}

/** team: rookieTeam()'s answer. Without a draft or rankings the Tracker stays one column. */
export function drawTeamPane(draft, team, playerById) {
    const pane = paneEl();
    if (!pane) return;
    pane.hidden = !draft;
    const body = document.getElementById('teamPaneBody');
    if (!draft) { body.innerHTML = ''; delete body.dataset.drawn; return; }
    const n = draft.myTeam.length;
    document.getElementById('teamPaneCount').textContent = team ? `${n} picked` : `${n} of ${draft.limits?.TOTAL || 0} spots`;
    const html = team ? rookieHTML(draft, team) : lineupHTML(draft, playerById);
    if (body.dataset.drawn === html) return; // keeps focus and any selected text
    // A pick landing redraws it: focus goes back to the same name, button or position heading, after an Undo to the next
    // one, and to the pane when there's none left.
    const had = body.contains(document.activeElement) ? document.activeElement : null;
    const kind = !had ? '' : had.dataset.action ? `[data-action="${had.dataset.action}"]` : '.rookie-group';
    const like = () => [...body.querySelectorAll(kind)];
    const at = had ? like().indexOf(had) : -1;
    body.dataset.drawn = html;
    body.innerHTML = html;
    if (!had) return;
    const now = like();
    (now.find(el => el.dataset.id === had.dataset.id && el.dataset.pos === had.dataset.pos) || now[Math.min(at, now.length - 1)] || pane).focus({ preventScroll: true });
}

let headerWatched = false;
/** The pane sticks under the header, whose height changes with its content. */
export function watchHeaderHeight() {
    const header = document.querySelector('.header'), pane = paneEl();
    if (headerWatched || !header || !pane) return;
    headerWatched = true;
    new ResizeObserver(() => pane.style.setProperty('--mds-header-h', `${header.offsetHeight}px`)).observe(header);
}
