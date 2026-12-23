// What a Lineup row adds to a player's card (js/mls/playerCard.js, improvements U3a): every badge on his row with what it
// means, and the Lock and Don't start buttons. On a phone the row shows only what you need at a glance (css/mls.css, PHONE
// ROWS), so this is where the rest is (S32, the owner's choices; it was a sheet of its own until U3a).
//
// Nothing is worded or drawn twice: the badges are copies of the ones on the row (made by the row's own helpers,
// js/mls/badges.js and js/mls/lineup/gameInfo.js), and each one's sentence is the badge legend's (MEANING in
// js/mls/legend.js), or, for a badge that explains itself on a tap (the IR slot, a rank change, the opponent's
// strength), the same text that tap shows.
import { escapeHtml } from '../../shared/html.js';
import { cardFoldHTML } from '../../shared/ui/playerCard.js';
import { MEANING } from '../legend.js';
import { kicksOffText } from '../week/statSheet.js';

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

// The fold for his card: "What the badges on his row mean · 3". '' when the row has none.
export function rowBadgesHTML(row, p) {
    const lines = badgeLines(row, p);
    if (!lines.length) return '';
    return cardFoldHTML('badges', 'What the badges on his row mean', String(lines.length), `<dl class="badge-legend-list mls-details-list">${lines.map(([sample, text]) => `
        <div class="badge-legend-row"><dt class="badge-legend-sample">${sample}</dt><dd class="badge-legend-text">${text}</dd></div>`).join('')}
    </dl>`);
}

// The marks his card offers, for a starter (and a bench player marked Don't start): the same states as his photo's
// padlock (.mls-lead-lock's data-state). Unlocked and locked offer both Lock/Unlock and Don't start, so any state is one
// tap away (the photo only rotates through them in order). { buttons: [{ mark, icon, label }], note }.
export function rowMarks(row) {
    const lead = row && row.querySelector('.mls-lead-lock');
    if (!lead) return { buttons: [], note: '' };
    const state = lead.dataset.state;
    if (state === 'auto') return {
        buttons: [{ mark: 'override', icon: 'unlock', label: 'Override the lock' }],
        note: 'His game has started, so the optimizer leaves him where he is. Override only if that\'s wrong.',
    };
    if (state === 'dont') return { buttons: [{ mark: 'off', icon: 'unlock', label: 'Let him start' }, { mark: 'on', icon: 'lock', label: 'Lock him in a spot' }], note: '' };
    return {
        buttons: [state === 'on' ? { mark: 'off', icon: 'unlock', label: 'Unlock' } : { mark: 'on', icon: 'lock', label: 'Lock' }, { mark: 'dont', icon: 'dont', label: 'Don\'t start' }],
        note: '',
    };
}
