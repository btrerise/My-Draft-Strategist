// The player card's shared shell (improvements U3a): tap a player's name for his card, in the shared sheet
// (js/shared/ui/sheet.js). Each app builds its own sections (js/mls/playerCard.js, js/mds/playerCard.js) and passes them in;
// this file has what every card shares: the name as a button, the header, the injury line, the tiles, the folds and the
// credit line. Styles: css/base.css, PLAYER CARD.
//
// A section is { key, html }. One with no html is left out (nothing was loaded for it), and updateCard(card, key, html)
// draws one again, or adds one that was left out, when its data arrives.
import { escapeHtml } from '../html.js';
import { delegate } from './delegate.js';
import { openSheet } from './sheet.js';

const CHEVRON = '<svg class="pcard-chev" aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>';

/**
 * A player's name as the button that opens his card. p: { id?, name, pos?, team?, leagueId? } (leagueId: a line about one
 * league that isn't the active one); what isn't known is looked up by
 * name. label: the HTML to show, when it's more than his name. A span, not a <button>: a button is always its own box,
 * so a long name couldn't wrap or be cut with "…" along with the text around it. Enter and Space work as on a button
 * (wirePlayerNames).
 */
export function playerNameHTML(p, label = null) {
    if (!p || !p.name) return label || '';
    const attr = (key, v) => (v ? ` data-${key}="${escapeHtml(String(v))}"` : '');
    return `<span class="player-name-btn" role="button" tabindex="0" aria-haspopup="dialog" data-action="openPlayerCard"${attr('id', p.id)}${attr('name', p.name)}${attr('pos', p.pos)}${attr('team', p.team)}${attr('league-id', p.leagueId)}>${label || escapeHtml(p.name)}</span>`;
}

// The names of `players` found in a sentence that's already escaped, each as its button. Names there use no-break spaces.
export function linkPlayerNames(html, players) {
    let out = html;
    for (const p of players || []) {
        const name = p && p.name ? escapeHtml(String(p.name).replace(/ /g, '\u00a0')) : '';
        if (name && out.includes(name)) out = out.split(name).join(playerNameHTML(p, name));
    }
    return out;
}

/**
 * Taps and keys on every name on the page, sheets included: open(nameElement). delegate() captures, so a name inside a
 * row that is a control of its own opens the card and leaves the row alone.
 */
export function wirePlayerNames(open) {
    delegate(document.body, 'click', {
        openPlayerCard(e) { e.stopPropagation(); open(this); },
    });
    delegate(document.body, 'keydown', {
        openPlayerCard(e) {
            if ((e.key !== 'Enter' && e.key !== ' ') || this.tagName === 'BUTTON') return; // a real button makes its own click
            e.preventDefault();
            e.stopPropagation();
            if (!e.repeat) open(this);
        },
    });
}

/** The top of the card. photo: HTML; line and sub: HTML, either may be ''. */
export function cardHeadHTML({ photo = '', line = '', sub = '' }) {
    return `<div class="pcard-head">${photo ? `<div class="pcard-photo">${photo}</div>` : ''}<div><p class="pcard-line">${line}</p>${sub ? `<p class="pcard-sub">${sub}</p>` : ''}</div></div>`;
}

export const ordinal = (n) => { const t = n % 100; return `${n}${(t > 10 && t < 14) ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th')}`; };
export const INJURY_STATUS = { Q: 'Questionable', D: 'Doubtful', O: 'Out', OUT: 'Out', IR: 'Injured reserve', PUP: 'PUP list', SUS: 'Suspended', SUSP: 'Suspended', NFI: 'Non-football injury list', DNR: 'Did not report' };
// Sleeper's words in lower case, keeping its abbreviations ("ACL", "AC Joint" -> "AC joint").
export const injuryWords = (s) => String(s || '').split(' ').map(w => (/^[A-Z]{2,4}$/.test(w) ? w : w.toLowerCase())).join(' ');

/** The injury line: badge (HTML), then "Questionable: knee (soreness)". '' for a healthy player. */
export function cardInjuryHTML({ badge = '', status = '', part = '', note = '' }) {
    if (!status) return '';
    return `<p class="pcard-note-line">${badge}<span>${escapeHtml(status)}${part ? `: ${escapeHtml(part)}` : ''}${note ? ` (${escapeHtml(note)})` : ''}</span></p>`;
}

/** A section's heading, with a muted note or control (HTML) at its right. */
export const cardHeadingHTML = (title, right = '') => `<div class="pcard-hrow"><h3 class="pcard-h">${title}</h3>${right ? `<span class="pcard-hnote">${right}</span>` : ''}</div>`;

/** Number tiles in a row: [{ value, label, note? }], plain text. */
export const cardTilesHTML = (tiles) => `<ul class="pcard-tiles">${tiles.map(t => `<li class="pcard-tile"><b>${escapeHtml(t.value)}</b><span>${escapeHtml(t.label)}</span>${t.note ? `<small>${escapeHtml(t.note)}</small>` : ''}</li>`).join('')}</ul>`;

/** One line that opens in place. note: what it says while closed. */
export const cardFoldHTML = (key, title, note, body, open = false) =>
    `<details class="pcard-fold" data-fold="${key}"${open ? ' open' : ''}><summary><span class="pcard-fold-title">${title}</span><span class="pcard-fold-note">${note}</span>${CHEVRON}</summary><div class="pcard-fold-body">${body}</div></details>`;

const slot = (s) => `<section class="pcard-section" data-section="${s.key}"${s.html ? '' : ' hidden'}>${s.html || ''}</section>`;

/**
 * Opens the card. sections: [{ key, html }] in order. credit: plain text for the last line. scrollTo: as openSheet's.
 * Returns { root, closed }: the card's element, and a promise that resolves once the sheet has closed.
 */
export function openCard({ name, sections, credit = '', opener = null, scrollTo = null }) {
    const closed = openSheet({
        title: name, opener, scrollTo, className: 'pcard-sheet',
        body: `<div class="pcard">${sections.map(slot).join('')}${credit ? `<p class="pcard-credit">${escapeHtml(credit)}</p>` : ''}</div>`,
    });
    return { root: [...document.querySelectorAll('.pcard-sheet .pcard')].pop(), closed };
}

/** Draws one section again ('' hides it). Does nothing once the card has closed. */
export function updateCard(root, key, html) {
    const el = root && root.isConnected && root.querySelector(`[data-section="${key}"]`);
    if (!el) return;
    el.innerHTML = html || '';
    el.hidden = !html;
}

/** Draws the whole card again in a new element, and returns it: what still updates the old one then does nothing. */
export function redrawCard(root, sections) {
    const next = root.cloneNode(false);
    next.innerHTML = sections.map(slot).join('');
    const credit = root.querySelector('.pcard-credit');
    if (credit) next.append(credit);
    const focused = root.contains(document.activeElement);
    root.replaceWith(next);
    if (focused) next.closest('.pcard-sheet')?.querySelector('.sheet-title')?.focus({ preventScroll: true });
    return next;
}
