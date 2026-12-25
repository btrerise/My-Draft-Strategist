// T-Score page: what its player tables share (improvements T4). Sorting by any column (the header buttons in
// t-score/index.html, data-action="sortTable"), the name search, the Player cell and the "What the columns mean" list.
// The In-Season tab sorts its data and redraws (inSeason.js); the preseason tables, whose rows ship in the page, move
// their rows (sortTableRows). No DOM at load, so tests/unit/tscoreTable.test.mjs loads it in Node.
//
// A header is <th aria-sort?><button data-action="sortTable" data-sort="fpoe" data-first?>, with its tooltip beside the
// button. The first tap on a column puts the highest (or best) first, unless data-first="asc" says low or A first; the
// next one reverses it. aria-sort on the th says which column sorts and which way, and css/tscore.css draws the arrow
// from it. A player with nothing in that column goes last either way.
import { escapeHtml } from '../shared/html.js';
import { shortName } from './inSeasonParse.js';

/** Sorts a copy of `list` by valueOf(item): numbers or text, 'asc' or 'desc', null and '' always last, ties as they came. */
export function sortBy(list, valueOf, dir) {
    const sign = dir === 'asc' ? 1 : -1;
    const blank = (v) => v === null || v === undefined || v === '';
    return list.map(item => ({ item, v: valueOf(item) })).sort((a, b) => {
        if (blank(a.v) || blank(b.v)) return blank(a.v) - blank(b.v);
        return sign * (typeof a.v === 'string' ? a.v.localeCompare(b.v, 'en', { sensitivity: 'base' }) : a.v - b.v);
    }).map(x => x.item);
}

/** The sort after a tap on a header: the other way round if it already sorts, else that column's own first direction. */
export function nextSort(current, key, first = 'desc') {
    if (current && current.key === key) return { key, dir: current.dir === 'asc' ? 'desc' : 'asc' };
    return { key, dir: first };
}

// Labels sort by tier, not by name: Elite is the highest.
const TIERS = ['label-depth', 'label-boom', 'label-quality', 'label-strong', 'label-high', 'label-elite'];
/** A label's place among the tiers, from its badge's class. */
export const tierOf = (cls) => { const i = TIERS.indexOf(cls); return i === -1 ? null : i; };

/** The number a cell's text starts with ("+14.74", "36.1%"), or null ("n/a", ""). */
export const numberIn = (text) => { const n = parseFloat(String(text ?? '').replace(/\u2212/g, '-').replace(/,/g, '')); return Number.isFinite(n) ? n : null; };

const letters = (s) => String(s).normalize('NFD').replace(/[^a-zA-Z0-9\s]/g, '').toLowerCase();
/** Does a name hold every word typed? Capitals, accents and punctuation don't matter ("aj brown", "st brown"). */
export function nameMatches(name, query) {
    const plain = letters(name).replace(/\s/g, '');
    return letters(query).split(/\s+/).every(word => plain.includes(word));
}

/** Says on a table's headers which column sorts it. Label's header is there twice (wide windows, phones). */
export function markSort(table, { key, dir }) {
    table.querySelectorAll('th').forEach(th => {
        const btn = th.querySelector('[data-sort]');
        if (btn && btn.dataset.sort === key) th.setAttribute('aria-sort', dir === 'asc' ? 'ascending' : 'descending');
        else th.removeAttribute('aria-sort');
    });
}

/** A tap on a preseason table's header: moves its rows. The current sort is what the headers say. */
export function sortTableRows(btn) {
    const table = btn.closest('table');
    const { sort: key, first } = btn.dataset;
    const on = table.querySelector('th[aria-sort] [data-sort]');
    const sort = nextSort(on && { key: on.dataset.sort, dir: on.closest('th').getAttribute('aria-sort') === 'ascending' ? 'asc' : 'desc' }, key, first);
    const at = btn.closest('th').cellIndex;
    const valueOf = (row) => {
        const cell = row.cells[at];
        if (key === 'name') return cell.querySelector('.tscore-name-full').textContent;
        if (key === 'label') return tierOf(cell.firstElementChild.className);
        return numberIn(cell.textContent);
    };
    const body = table.tBodies[0];
    // Ties go by rank, whichever sort came before.
    body.append(...sortBy(sortBy([...body.rows], r => numberIn(r.cells[0].textContent), 'asc'), valueOf, sort.dir));
    markSort(table, sort);
}

/**
 * The Player cell. Wide windows show the full name; phones (css/tscore.css, improvements T3 and T4) show the short name
 * with the position rank, and the team when there is one, under it ("WR1 · LA"), in place of the rank and Team columns,
 * and keep the full name for screen readers. A preseason row's label goes there too ("WR7 · High-End"), so its table has no
 * Label column on phones; it sorts as T-Score does.
 */
export function nameCellHTML({ name, rank, team, label, cls }, posLabel) {
    return `<td><strong class="tscore-name-full">${escapeHtml(name)}</strong><strong class="tscore-name-short" aria-hidden="true">${escapeHtml(shortName(name))}</strong><span class="tscore-name-sub">${posLabel}${rank}${team ? ` · ${escapeHtml(team)}` : ''}${label ? ` · ${phoneLabelHTML(label, cls)}` : ''}</span></td>`;
}

/**
 * A label as phones show it: its first word ("High-End"), the rest, which ran off the screen, staying for screen readers.
 * A label of the sheet's own that isn't one of the tiers shows whole.
 */
export function phoneLabelHTML(label, cls) {
    const [, short, rest] = /^(High-End|Strong|Quality|Flex|Depth) (Starter|Contributor|Play|Player)$/.exec(label) || [];
    return `<span class="${cls}">${short ? `${short} <span class="sr-only">${rest}</span>` : escapeHtml(label)}</span>`;
}

/** "What the columns mean" for a preseason table: each header's name and its tooltip's words, as a list. */
export function columnMeaningsHTML(table) {
    return `<ul class="tscore-inseason-terms">${[...table.querySelectorAll('.table-header-tooltip')].map(h =>
        `<li><strong>${escapeHtml(h.querySelector('[data-sort]').textContent.trim())}:</strong> ${escapeHtml(h.querySelector('.tooltip-text').textContent.trim())}</li>`).join('')}</ul>`;
}
