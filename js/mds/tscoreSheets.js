// The owner's preseason T-Score sheets, one for WR and one for RB, each published to the web as CSV (improvements F15).
// Draft Strategist reads them the first time it shows a T-Score (getEffectiveTScoreData, tracker.js), so an edit to a
// sheet reaches the draft cards without a release. Until T3 the T-Score page's Sync button did this; the page itself still
// doesn't ask, but draws the copy saved here (tscore_page_cache), so the two agree in one browser.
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
// The T-Score tables' stat columns: stat1, stat2, stat3 in the saved copy (TSCORE_STAT_COLUMNS, js/tscore/main.js).
const STATS = { wr: ['Yds/Gm', '1st D/Gm', 'RZ Tgts'], rb: ['Scrimmage Yds/Gm', 'HVT/Gm'] };

const norm = (h) => String(h ?? '').trim().replace(/\s+/g, ' ').toLowerCase();

/** One sheet's rows (arrays of cells, the header first) as the players tscore_page_cache holds. Throws if it isn't usable. */
export function parsePreseasonSheet(rows, pos) {
    const header = (rows[0] || []).map(norm);
    const col = (name) => header.indexOf(norm(name));
    const at = { rank: col('Rank'), name: col('Player'), score: col('T-Score (A)'), label: col('Label'), classification: col('Classification') };
    if (at.score === -1) at.score = col('T-Score');
    const missing = Object.keys(at).filter(k => at[k] === -1);
    if (missing.length) throw new Error(`The ${pos.toUpperCase()} sheet has no column for: ${missing.join(', ')}`);

    const cell = (row, i) => (i === -1 ? '' : String(row[i] ?? '').trim());
    const players = [];
    rows.slice(1).forEach(row => {
        const name = cell(row, at.name);
        const score = parseFloat(cell(row, at.score));
        if (!name || !Number.isFinite(score)) return; // blank lines and notes
        const label = cell(row, at.label);
        const player = {
            rank: parseInt(cell(row, at.rank), 10) || 0, name, cleanName: normalizeName(name), score, label,
            cssClass: LABEL_CLASS[label] || 'label-depth',
            adp: cell(row, col('ADP')), expScore: cell(row, col('Exp T-Score')), diff: cell(row, col('T-Score Diff')),
            classification: cell(row, at.classification),
        };
        STATS[pos].forEach((name, i) => { player[`stat${i + 1}`] = cell(row, col(name)); });
        players.push(player);
    });
    if (players.length < MIN_PLAYERS) throw new Error(`The ${pos.toUpperCase()} sheet has only ${players.length} players`);
    return players;
}

/** Whether the saved copy will do. One from before F15 has no time, so it's replaced; one from the future had a wrong clock. */
export function savedCopyWillDo(saved, now, reloaded) {
    const age = now - Number(saved?.fetchedAt);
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
        const saved = JSON.parse(localStorage.getItem(KEYS.tscore.pageCache) || 'null');
        const reloaded = performance.getEntriesByType('navigation')[0]?.type === 'reload';
        if (savedCopyWillDo(saved, Date.now(), reloaded)) return null;
    } catch (e) { /* a broken copy is the same as none */ }
    try {
        // Both or neither, so the two positions are never from different days.
        const [wr, rb] = await Promise.all([fetchSheet('wr'), fetchSheet('rb')]);
        const scores = Object.fromEntries([...wr, ...rb].map(p => [p.cleanName, { s: p.score, l: p.label, c: p.cssClass }]));
        try {
            // The one with the time goes last: if this browser's storage is full, it's fetched again next time.
            localStorage.setItem(KEYS.tscore.cache, JSON.stringify(scores));
            localStorage.setItem(KEYS.tscore.pageCache, JSON.stringify({ wr, rb, fetchedAt: Date.now() }));
        } catch (e) { /* full or blocked: used for this visit */ }
        return scores;
    } catch (e) {
        return null;
    }
}
