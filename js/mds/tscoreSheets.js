// The owner's preseason T-Score sheets, one for WR and one for RB, each published to the web as CSV (improvements F15).
// Draft Strategist reads them the first time it shows a T-Score (getEffectiveTScoreData, tracker.js), so an edit to a
// sheet reaches the draft cards without a release. Until T3 the T-Score page's Sync button did this. That page's own tables
// aren't touched: their headings name the season, so they change with a release.
//
// A saved copy under 12 hours old is enough, unless the page was reloaded: the In-Season tab's rule (Q2f,
// js/tscore/inSeason.js). Offline, or with a sheet that can't be read, everything stays as it was, and nothing is said.
import { KEYS } from '../shared/storage/keys.js';
import { mdsFetch } from '../shared/net.js';
import { normalizeName } from '../shared/names.js';

const PUBLISHED = 'https://docs.google.com/spreadsheets/d/e/';
const URLS = {
    wr: `${PUBLISHED}2PACX-1vT9ckcq-TOC3soaHNBwbZEGBzd8goU4j10x8UJ4qjIH79_f_oSsf7rZUghstUQ24DYbBTvXr5hAConB/pub?output=csv`,
    rb: `${PUBLISHED}2PACX-1vQD7lelXI38YKAJhzszarIhjKlbjG5pYv5o2KTc79k1ibWUU1HhO4QcDOMbmnQnXt-O6tqlZSr6oC5s/pub?output=csv`,
};
const KEEP_MS = 12 * 60 * 60 * 1000;
const MIN_PLAYERS = 20; // fewer and the sheet is being edited, or isn't the sheet: keep the last good numbers

const LABEL_CLASS = {
    'Elite': 'label-elite',
    'High-End Starter': 'label-high',
    'Strong Starter': 'label-strong',
    'Quality Contributor': 'label-quality',
    'Boom/Bust': 'label-boom',
    'Depth Player': 'label-depth',
};
const norm = (h) => String(h ?? '').trim().replace(/\s+/g, ' ').toLowerCase();

/** One sheet's rows (arrays of cells, the header first) as [clean name, { s, l, c }] pairs. Throws if it isn't usable. */
export function parsePreseasonSheet(rows, pos) {
    const header = (rows[0] || []).map(norm);
    const col = (name) => header.indexOf(norm(name));
    const at = { name: col('Player'), score: col('T-Score (A)'), label: col('Label') };
    if (at.score === -1) at.score = col('T-Score');
    const missing = Object.keys(at).filter(k => at[k] === -1);
    if (missing.length) throw new Error(`The ${pos.toUpperCase()} sheet has no column for: ${missing.join(', ')}`);

    const cell = (row, i) => String(row[i] ?? '').trim();
    const players = [];
    rows.slice(1).forEach(row => {
        const name = cell(row, at.name);
        const s = parseFloat(cell(row, at.score));
        const l = cell(row, at.label);
        // Blank lines, notes, and a label that's empty or a formula's error ("#REF!")
        if (!name || !Number.isFinite(s) || !Object.hasOwn(LABEL_CLASS, l)) return;
        players.push([normalizeName(name), { s, l, c: LABEL_CLASS[l] }]);
    });
    if (players.length < MIN_PLAYERS) throw new Error(`The ${pos.toUpperCase()} sheet has only ${players.length} usable players`);
    return players;
}

/** Whether the saved copy will do. One from before F15 has no time (0), so it's replaced; one from the future had a wrong clock. */
export function savedCopyWillDo(fetchedAt, now, reloaded) {
    const age = now - fetchedAt;
    return !reloaded && age >= 0 && age < KEEP_MS;
}

async function fetchSheet(pos) {
    const res = await mdsFetch(URLS[pos]);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return parsePreseasonSheet(Papa.parse((await res.text()).trim(), { skipEmptyLines: true }).data, pos);
}

/** The latest numbers by clean name ({ s, l, c }, as js/shared/data/tscore.js has them), saved for next time; null when what's shown will do. */
export async function fetchTScores() {
    try {
        const fetchedAt = localStorage.getItem(KEYS.tscore.cache) ? Number(localStorage.getItem(KEYS.tscore.cacheFetchedAt)) : 0;
        const reloaded = performance.getEntriesByType('navigation')[0]?.type === 'reload';
        if (savedCopyWillDo(fetchedAt, Date.now(), reloaded)) return null;
        // Both or neither, so the two positions are never from different days.
        const [wr, rb] = await Promise.all([fetchSheet('wr'), fetchSheet('rb')]);
        const scores = Object.fromEntries([...wr, ...rb]);
        try {
            // The time goes last: if this browser's storage is full, the sheets are asked again next time.
            localStorage.setItem(KEYS.tscore.cache, JSON.stringify(scores));
            localStorage.setItem(KEYS.tscore.cacheFetchedAt, String(Date.now()));
        } catch (e) { /* full or blocked: used for this visit */ }
        return scores;
    } catch (e) {
        return null;
    }
}
