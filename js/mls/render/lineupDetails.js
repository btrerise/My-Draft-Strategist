// A Lineup row's details on a phone (improvements S32, the owner's choices): a tap on a player's name (or his "+N")
// opens the shared sheet (js/shared/ui/sheet.js, M11) listing every badge on his row with what it means, and a
// labelled lock button. The phone row shows only what you need at a glance (css/mls.css, PHONE ROWS); this is where
// the rest is.
//
// Nothing is worded or drawn twice: the badges are copies of the ones on the row (made by the row's own helpers,
// js/mls/badges.js and js/mls/lineup/gameInfo.js), and each one's sentence is the badge legend's (MEANING in
// js/mls/legend.js), or, for a badge that explains itself on a tap (the IR slot, a rank change, the opponent's
// strength), the same text that tap shows.
import { escapeHtml } from '../../shared/html.js';
import { getByeWeek } from '../../shared/data/byes.js';
import { openSheet, closeSheet } from '../../shared/ui/sheet.js';
import { State } from '../state.js';
import { MEANING } from '../legend.js';
import { overrideAutoLock, setPlayerMark } from './lineup.js';
import { hasStatSheet } from '../week/thisWeek.js';
import { kicksOffText, openStatSheet, statPart } from '../week/statSheet.js';

const LOCK_ICON = '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>';
const DONT_ICON = '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"></circle><line x1="5.6" y1="5.6" x2="18.4" y2="18.4"></line></svg>';
const UNLOCK_ICON = '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 9.9-1"></path></svg>';

// Which legend sentence goes with a badge on the row, by its class (in the row's order).
const KINDS = [
    ['mls-lock-badge', 'lock'], ['mls-autolock-badge', 'lock'], ['mls-dontstart-badge', 'dontStart'], ['ir-slot-badge', 'irSlot'], ['inj-badge', 'injury'],
    ['taxi-badge', 'taxi'], ['bye-badge', 'bye'], ['early-badge', 'early'], ['kickoff-badge', 'kickoff'],
    ['opp-rank-badge', 'opponent'], ['mls-sleeper-lineup-badge', 'sleeperLineup'], ['mls-move-chip', 'moveChip'],
    ['mls-rank-badge', 'rankBadge'],
];
const kindOf = (el) => (KINDS.find(([cls]) => el.classList.contains(cls)) || [])[1];

// A copy of a row's badge for the sheet: the same classes, styles and text, but not a control (a button becomes a span),
// so the sheet's list is read as text and a tap on it does nothing.
function inertCopy(el) {
    const copy = el.tagName === 'BUTTON' ? document.createElement('span') : el.cloneNode(false);
    if (el.tagName === 'BUTTON') {
        copy.className = el.className;
        const style = el.getAttribute('style');
        if (style) copy.setAttribute('style', style);
    }
    copy.innerHTML = el.innerHTML;
    for (const node of [copy, ...copy.querySelectorAll('*')]) {
        ['data-action', 'data-tip', 'data-id', 'title', 'aria-label', 'tabindex'].forEach(a => node.removeAttribute(a));
    }
    copy.classList.remove('is-stacked');
    copy.querySelectorAll('.is-stacked').forEach(n => n.classList.remove('is-stacked'));
    return copy.outerHTML;
}

// The first line under a badge: what it says about this player (owner, improvements S32 round 5), before the Guide's
// sentence for that kind of badge. Only where the Guide's sentence is general: an injury status, the kickoff, LOCKED /
// AUTO-LOCKED and the Sleeper lineup. Bye, EARLY and TAXI are already about him; the IR slot, a rank change and the
// opponent's strength show their own tap text instead of the Guide's. Returns plain text, or '' for none.
const INJURY_WORDS = {
    Q: 'Questionable on Sleeper.', D: 'Doubtful on Sleeper.', OUT: 'Out on Sleeper: he won\'t play.',
    IR: 'On NFL injured reserve.', SUS: 'Suspended.', PUP: 'On the PUP list (physically unable to perform).',
    NFI: 'On the non-football injury list.',
};
function kickoffLine(p, kickoff, plainOpp) {
    const text = kickoff.textContent.trim();
    if (text === 'Final') return 'His game is over.';
    if (kickoff.classList.contains('kickoff-started')) return 'His game has started.';
    const opp = plainOpp ? plainOpp.textContent.trim() : '';
    const against = opp.startsWith('@ ') ? `, at ${opp.slice(2)}` : opp.startsWith('vs ') ? `, against ${opp.slice(3)}` : '';
    return p ? kicksOffText(p.team, against) : '';
}
function thisLine(kind, el) {
    const text = el.textContent.trim();
    if (kind === 'injury') return INJURY_WORDS[text] || `Sleeper lists him as ${text}.`;
    if (kind === 'dontStart') return 'You marked him.';
    if (kind === 'lock') return el.classList.contains('mls-autolock-badge') ? 'His game has started, so he stays in this spot.' : 'You locked him in this spot.';
    if (kind === 'sleeperLineup') return /^Starting/.test(text)
        ? 'He starts on Sleeper, and this lineup benches him.'
        : 'He\'s on your bench on Sleeper, and this lineup starts him.';
    return '';
}
const withThisLine = (line, meaning) => line ? `<span class="mls-details-this">${escapeHtml(line)}</span> ${meaning}` : meaning;

// [sample HTML, sentence] for each badge on the row, in the order the row shows them: the badge line, then the rank
// change and the rank badge from the line under it. The kickoff keeps the plain opponent beside it ("@ CLE"); a
// coloured opponent badge (S31) gets a line of its own.
function badgeLines(row, p) {
    const lines = [];
    const add = (el) => {
        const kind = kindOf(el);
        if (!kind) return;
        const tip = el.dataset && el.dataset.tip;
        lines.push([inertCopy(el), tip ? escapeHtml(tip) : withThisLine(thisLine(kind, el), MEANING[kind])]);
    };
    const badgeLine = row.querySelector('.mls-player-badges-row');
    if (badgeLine) {
        for (const el of badgeLine.children) {
            if (!el.classList.contains('mls-game-info')) { add(el); continue; }
            const kickoff = el.querySelector('.kickoff-badge');
            const plainOpp = el.querySelector('.mls-opp:not(.opp-rank-badge)');
            if (kickoff) lines.push([inertCopy(kickoff) + (plainOpp ? ' ' + inertCopy(plainOpp) : ''), withThisLine(kickoffLine(p, kickoff, plainOpp), MEANING.kickoff)]);
            const oppBadge = el.querySelector('.opp-rank-badge');
            if (oppBadge) add(oppBadge);
        }
    }
    const meta = row.querySelector('.mls-player-row-meta');
    if (meta) meta.querySelectorAll('.mls-move-chip, .mls-rank-badge').forEach(add);
    return lines;
}

function findPlayer(id) {
    const leagueId = State.activeLeagueId;
    const starters = (State.manualStartersMap[leagueId] || []).map(s => s.player).filter(Boolean);
    const bench = State.manualBenchMap[leagueId] || [];
    return [...starters, ...bench].find(p => String(p.id) === String(id)) || null;
}

// The lock buttons in the sheet, for a starter (and a bench player marked Don't start): the same states as his photo's
// padlock (.mls-lead-lock's data-state). Unlocked and locked offer both Lock/Unlock and Don't start, so any state is one
// tap away (the photo only rotates through them in order).
function lockButtonHTML(row) {
    const lead = row.querySelector('.mls-lead-lock');
    if (!lead) return '';
    const state = lead.dataset.state;
    const btn = (mark, icon, label) => `<button type="button" class="mls-btn-sm btn-secondary mls-details-lock" data-mark="${mark}">${icon}<span>${label}</span></button>`;
    let buttons, note;
    if (state === 'auto') {
        buttons = btn('override', UNLOCK_ICON, 'Override the lock');
        note = 'His game has started, so the optimizer leaves him where he is. Override only if that\'s wrong.';
    } else if (state === 'dont') {
        buttons = btn('off', LOCK_ICON, 'Let him start') + btn('on', LOCK_ICON, 'Lock him in a spot');
        note = '';
    } else {
        buttons = (state === 'on' ? btn('off', UNLOCK_ICON, 'Unlock') : btn('on', LOCK_ICON, 'Lock in this spot')) + btn('dont', DONT_ICON, 'Don\'t start');
        note = (state === 'on' ? 'Locked: the optimizer keeps him in this spot. Don\'t start benches him instead.'
            : 'Lock keeps him in this spot; Don\'t start keeps him on the bench.') + ' Both last this NFL week.'
            + ' Tip: press and hold his photo to mark him without opening this (right-click his lock on a computer).';
    }
    return `<div class="mls-details-actions">
    <div class="mls-details-buttons">${buttons}</div>
    ${note ? `<p class="mls-details-note">${note}</p>` : ''}
</div>`;
}

// data-action="openStatSheet" (js/mls/main.js): a row's points. On a phone they open the same sheet as his name.
export function openPointsSheet(opener) {
    const phone = window.matchMedia('(max-width: 599.98px)').matches;
    return phone ? openLineupDetails(opener) : openStatSheet(opener);
}

// data-action="openLineupDetails" (js/mls/main.js). opener: the row's "+N" button, or its points. Resolves when the sheet has closed.
export function openLineupDetails(opener) {
    const row = opener && opener.closest('.lineup-slot');
    const p = row && findPlayer(opener.dataset.id);
    if (!row || !p) return Promise.resolve();

    const head = [row.querySelector('.mls-player-row-meta .mls-plain-pos'), row.querySelector('.mls-player-row-meta .badge:not(.mls-plain-pos):not(.mls-rank-badge):not(.mls-move-chip)')]
        .filter(Boolean).map(inertCopy).join(' ');
    const bye = getByeWeek(p.team, State.currentNflSeason);
    // The slot, unless it only repeats his position (an RB in an RB slot).
    const slotEl = row.querySelector('.slot-badge');
    const slot = slotEl && slotEl.textContent.trim() !== String(p.pos) ? slotEl : null;
    const lines = badgeLines(row, p);
    // His stats first (F47), then the lock buttons and the badges.
    const slotHTML = slot ? `${inertCopy(slot)} ` : '';
    const byeHTML = bye ? ` <span class="mls-details-bye">Bye week ${bye}</span>` : '';
    const stats = hasStatSheet(p) ? statPart(p, { before: slotHTML, after: byeHTML }) : null;
    const body = `<div class="mls-details">
    ${stats ? stats.html : `<div class="mls-details-head">${slotHTML}${head}${byeHTML}</div>`}
    ${lockButtonHTML(row)}
    ${lines.length
        ? `<dl class="badge-legend-list mls-details-list">${lines.map(([sample, text]) => `
        <div class="badge-legend-row"><dt class="badge-legend-sample">${sample}</dt><dd class="badge-legend-text">${text}</dd></div>`).join('')}
    </dl>`
        : '<p class="mls-details-empty">No badges on his row this week.</p>'}
</div>`;

    const id = String(p.id);
    const closed = openSheet({ title: p.name, body, opener, className: 'mls-details-sheet' });
    if (stats) {
        const afterSub = stats.start([...document.querySelectorAll('.mls-details-sheet .sheet-body')].pop());
        closed.then(() => afterSub(opener));
    }
    document.querySelectorAll('.mls-details-sheet .mls-details-lock').forEach(btn => {
        btn.addEventListener('click', async () => {
            const mark = btn.dataset.mark;
            await closeSheet({ restoreFocus: false });
            if (mark === 'override') await overrideAutoLock(id); else setPlayerMark(id, mark);
            // The row was drawn again: focus goes back to its details button (a benched player has none, so it may be gone).
            const again = [...document.querySelectorAll('#lineupTab [data-action="openLineupDetails"]')].find(b => b.dataset.id === id);
            if (again) again.focus({ preventScroll: true });
        });
    });
    return closed;
}
