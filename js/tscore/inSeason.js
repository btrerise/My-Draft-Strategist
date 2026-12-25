// T-Score page: the In-Season tab (improvements T1). Rest-of-season projections for WR, RB and TE from the owner's
// sheet "T-Score In-Season (public)", one tab per position plus Model Weights, each published to the web as CSV (no
// API key; the request goes through mdsFetch for its timeout, like the preseason sheets in main.js).
//
// On page open: draw the copy saved by the last load (KEYS.tscore.inSeasonCache) at once. If it's under 12 hours old and
// has all four tabs, that's all (improvements Q2f; the owner's pick, 2026-12-24); otherwise, and always when the page is
// reloaded or Refresh is tapped, fetch the four CSVs and redraw. Offline, or when Google doesn't answer, the saved copy stays with a line saying so. A tab that loads
// but lacks a column the table needs shows a plain message (and keeps that position's last good data, if any).
// Draft Strategist never reads this data: its T-Score badges stay on the preseason model (main.js's tscore_cache).
import { escapeHtml } from '../shared/html.js';
import { KEYS } from '../shared/storage/keys.js';
import { mdsFetch } from '../shared/net.js';
import { getFreshness } from '../shared/freshness.js';
import { IN_SEASON_POSITIONS, parseInSeasonPlayers, parseInSeasonWeights, labelFor, labelCutoffs, LABEL_BANDS, DEFAULT_LINES, DEPTH_LABEL } from './inSeasonParse.js';
import { sortBy, nextSort, markSort, nameMatches, numberIn, tierOf, nameCellHTML, phoneLabelHTML } from './table.js';
import { openSheet } from '../shared/ui/sheet.js';

const SHEET = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vRr7BzWeODc_BSDvhRfj2h53ETFKgtoeQKKWSvUVrX7jPEei5ctHVKX7Coqx9apmBAhKEkzkNZpCe_M/pub';
export const IN_SEASON_URLS = {
    wr: `${SHEET}?gid=0&single=true&output=csv`,
    rb: `${SHEET}?gid=1&single=true&output=csv`,
    te: `${SHEET}?gid=2&single=true&output=csv`,
    weights: `${SHEET}?gid=3&single=true&output=csv`,
};

const KEEP_MS = 12 * 60 * 60 * 1000; // how long a saved copy does without asking the sheet again

const POS_LABEL = { wr: 'WR', rb: 'RB', te: 'TE' };

const state = {
    data: { wr: null, rb: null, te: null, weights: null, fetchedAt: null, complete: false }, // what's on screen (saved copy or fresh); complete: the last fetch read all four tabs
    errors: {},          // per position (and 'weights'): a message when the last fetch couldn't use the tab, or couldn't reach it while others loaded
    loading: false,
    offline: false,      // the last fetch reached none of the four tabs
    pos: 'wr',           // or 'all' (improvements T4)
    buySellOnly: false,
    team: '',            // '' for every team
    query: '',           // the name search, as typed
    sort: { key: 'rosPpg', dir: 'desc' }, // stays through a change of position; not saved, so each visit starts here
};

const $ = (id) => document.getElementById(id);

function readCache() {
    try {
        const saved = JSON.parse(localStorage.getItem(KEYS.tscore.inSeasonCache) || 'null');
        if (saved && typeof saved === 'object') {
            for (const k of [...IN_SEASON_POSITIONS, 'weights']) if (saved[k]) state.data[k] = saved[k];
            state.data.fetchedAt = Number(saved.fetchedAt) || null;
            state.data.complete = saved.complete === true;
        }
    } catch (e) { /* a broken copy is the same as none: the fetch replaces it */ }
}

function writeCache() {
    try { localStorage.setItem(KEYS.tscore.inSeasonCache, JSON.stringify(state.data)); } catch (e) { /* full or blocked: it just isn't saved */ }
}

// Whether the saved copy will do for this visit. A copy with a tab that failed isn't kept (it would hold last week's
// rankings under a new time), nor one from the future (the device's clock was wrong).
function savedCopyWillDo() {
    const age = Date.now() - state.data.fetchedAt;
    const reloaded = performance.getEntriesByType('navigation')[0]?.type === 'reload';
    return state.data.complete && age >= 0 && age < KEEP_MS && !reloaded;
}

async function fetchRows(url) {
    const res = await mdsFetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = await res.text();
    return Papa.parse(text.trim(), { skipEmptyLines: true }).data;
}

/** Fetches all four tabs and redraws. Never throws; what went wrong is drawn on the tab. */
export async function refreshInSeason() {
    if (state.loading) return;
    state.loading = true;
    render();
    const keys = [...IN_SEASON_POSITIONS, 'weights'];
    const results = await Promise.allSettled(keys.map(k => fetchRows(IN_SEASON_URLS[k])));
    let reached = 0;
    let good = 0;
    results.forEach((r, i) => {
        const k = keys[i];
        if (r.status === 'rejected') return; // unreachable (offline, timeout, an HTTP error): keep what's on screen
        reached++;
        try {
            state.data[k] = k === 'weights' ? parseInSeasonWeights(r.value) : parseInSeasonPlayers(r.value, k);
            delete state.errors[k];
            good++;
        } catch (err) {
            state.errors[k] = err.message;
        }
    });
    state.offline = reached === 0;
    // One that couldn't be reached while others loaded: say so, or the new time would vouch for its old rows.
    if (reached) results.forEach((r, i) => { if (r.status === 'rejected') state.errors[keys[i]] = `The ${POS_LABEL[keys[i]] || 'Model Weights'} sheet couldn’t load.`; });
    if (good) { state.data.fetchedAt = Date.now(); state.data.complete = good === keys.length; writeCache(); }
    state.loading = false;
    render();
}

const ARROW_UP = '<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="19" x2="12" y2="5"></line><polyline points="5 12 12 5 19 12"></polyline></svg>';
const ARROW_DOWN = '<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><polyline points="19 12 12 19 5 12"></polyline></svg>';

const num = (n) => (n === null || n === undefined ? '–' : Number(n).toFixed(2));

function moveHTML(move) {
    if (move === null || move === undefined) return '<span class="tscore-move is-flat">–</span>';
    if (move > 0) return `<span class="tscore-move is-up">${ARROW_UP}<span class="sr-only">Up </span>${move}</span>`;
    if (move < 0) return `<span class="tscore-move is-down">${ARROW_DOWN}<span class="sr-only">Down </span>${-move}</span>`;
    return '<span class="tscore-move is-flat"><span class="sr-only">No change</span><span aria-hidden="true">–</span></span>';
}

function buySellHTML(bs) {
    if (bs === 'Buy') return '<span class="tscore-chip tscore-chip-buy">Buy</span>';
    if (bs === 'Sell') return '<span class="tscore-chip tscore-chip-sell">Sell</span>';
    return '';
}

// The model's Buy/Sell line for a position (Model Weights), which also sets the label cutoffs.
const lineFor = (pos) => state.data.weights?.byPos?.[pos]?.line || DEFAULT_LINES[pos];
// The position's ROS PPG cutoffs for labels (Model Weights), or undefined: then labels go by rank.
const cutoffsFor = (pos) => state.data.weights?.cutoffs?.[pos];

// FPOE/G with its sign: "+2.42", "−0.54" (a real minus), "0.00".
const signed = (n) => (n === null || n === undefined ? '–' : n > 0 ? `+${n.toFixed(2)}` : n < 0 ? `\u2212${(-n).toFixed(2)}` : '0.00');

// Whether a position's rows carry XFP/G (the sheet's optional columns; a copy saved before them has none).
const hasExpected = (players) => !!players && players.some(p => p.xfp !== null && p.xfp !== undefined);

// The Label cell is drawn twice: after Player on wide windows, at the end of the row on phones. With every position on
// screen (All) the ROS rank says whose it is: "WR1".
function rowHTML(p, pos, expected) {
    const { label, cls } = labelFor(p, { cutoffs: cutoffsFor(pos), line: lineFor(pos) });
    const labelHTML = `<span class="${cls}">${escapeHtml(label)}</span>`;
    const xCells = expected ? `<td>${num(p.xfp)}</td><td>${signed(p.fpoe)}</td>` : '';
    return `<tr><td class="tscore-wide-only">${state.pos === 'all' ? POS_LABEL[pos] : ''}${p.rank}</td>${nameCellHTML({ name: p.name, rank: p.rank, team: p.team }, POS_LABEL[pos])}<td class="tscore-wide-only">${labelHTML}</td><td class="tscore-wide-only">${escapeHtml(p.team)}</td><td>${num(p.rosPpg)}</td><td>${num(p.fpg)}</td>${xCells}<td>${escapeHtml(p.targetShare)}</td><td>${moveHTML(p.move)}</td><td>${buySellHTML(p.buySell)}</td><td class="tscore-phone-only">${phoneLabelHTML(label, cls)}</td></tr>`;
}

// The Buy/Sell header's tooltip, for the position on screen: what the sheet's Buy/Sell column is decided by (its YTD
// and ROS ranks against the position's line in Model Weights, as How it's projected says).
function buySellTip(pos) {
    if (pos === 'all') return `Buy: ranked outside his position's line so far (${linesText()}), projected inside it for the rest of the season. Sell: inside it now, projected to drop outside.`;
    const line = lineFor(pos);
    return `Buy: ranked outside the top ${line} ${POS_LABEL[pos]}s so far, projected inside them for the rest of the season. Sell: inside the top ${line} now, projected to drop outside.`;
}
const linesText = () => IN_SEASON_POSITIONS.map(p => `${POS_LABEL[p]} ${lineFor(p)}`).join(', ');

// --- HOW IT'S PROJECTED (improvements T4: a sheet, a fold above the table before) ---
// What each column means comes first: on a phone a tap on a header sorts, so this is where its explanation is.
function guideHTML() {
    const w = state.data.weights;
    const span = (from, to) => (to < from ? '–' : from === to ? `${from}` : `${from}–${to}`);
    const cuts = Object.fromEntries(IN_SEASON_POSITIONS.map(p => [p, labelCutoffs(lineFor(p))]));
    // Each label's range per position: by points (a cutoff and up) where Model Weights has cutoffs, else by rank.
    const labelRows = [...cuts.wr.map((b, i) => [b.label, b.cls, i]), [DEPTH_LABEL.label, DEPTH_LABEL.cls, -1]].map(([label, cls, i]) => {
        const cell = (p) => {
            const c = cutoffsFor(p);
            if (c) return i === -1 ? `&lt; ${c[LABEL_BANDS.at(-1).label].toFixed(1)}` : `${c[label].toFixed(1)}+`;
            if (i === -1) return `${lineFor(p) + 1}+`;
            const from = i === 0 ? 1 : cuts[p][i - 1].maxRank + 1;
            return span(from, cuts[p][i].maxRank);
        };
        return `<tr><td><span class="${cls}">${label}</span></td>${IN_SEASON_POSITIONS.map(p => `<td>${cell(p)}</td>`).join('')}</tr>`;
    }).join('');
    return `
        <h3 class="badge-legend-group-title">What the columns mean</h3>
        <ul class="tscore-inseason-terms">
            <li><strong>ROS:</strong> his rank at his position for the rest of the season, by ROS PPG. On a phone it's under his name (WR1).</li>
            <li><strong>ROS PPG:</strong> projected fantasy points per game for the rest of the season (full PPR).</li>
            <li><strong>FP/G:</strong> fantasy points per game so far this season (full PPR).</li>
            <li><strong>XFP/G:</strong> expected fantasy points per game, from the player's usage this season (targets, carries and where they happen).</li>
            <li><strong>FPOE/G:</strong> fantasy points over expected per game, how much more (or less) he scores than that usage predicts.</li>
            <li><strong>Tgt %:</strong> his share of his team's targets.</li>
            <li><strong>Move:</strong> his ROS rank against his rank so far this season (YTD). Up means projected to finish higher than he has scored.</li>
            <li><strong>Buy / Sell:</strong> Buy is outside the line by YTD rank but projected inside it by ROS rank; Sell is inside now but projected outside it. Lines: ${linesText()}.</li>
            <li><strong>Label:</strong> ${w?.cutoffs
                ? `the preseason tabs' tiers, by points: a player earns a label by projecting at least its cutoff below (ROS PPG). The cutoffs are the 95th, 90th, 80th, 65th and 50th percentiles of what this model would have projected for past seasons' players at the same week${w.cutoffsFrom ? ` (${escapeHtml(w.cutoffsFrom)})` : ''}, so how many players reach a tier changes with the season.`
                : `the preseason tabs' tiers, by ROS rank (ranges below): the top 5%, 10%, 20%, 35% and 50% of each position's fantasy-relevant pool (twice its Buy/Sell line), so Flex Play ends at the line and Depth Player starts past it.`}</li>
        </ul>
        <div class="data-table-wrapper">
            <table class="data-table tscore-labels-table">
                <thead><tr><th>Label</th><th>WR</th><th>RB</th><th>TE</th></tr></thead>
                <tbody>${labelRows}</tbody>
            </table>
        </div>
        <h3 class="badge-legend-group-title">The formula</h3>
        ${weightsHTML()}`;
}

function weightsHTML() {
    const w = state.data.weights;
    if (!w) {
        return `<p class="tscore-inseason-note">${escapeHtml(state.errors.weights || (state.loading ? 'Loading the model’s weights…' : 'The model’s weights couldn’t load.'))}</p>`;
    }
    const positions = IN_SEASON_POSITIONS.filter(p => w.byPos[p]);
    // A column per position, as the labels table above it: seven terms side by side ran off the sheet.
    const rows = [
        ['Intercept', x => num4(x.intercept)], ['XFP/G', x => num4(x.xfp)], ['FPOE/G', x => num4(x.fpoe)],
        ['Last-season PPG', x => num4(x.lastSeason)], ['No-prior adj.', x => num4(x.noPrior)],
        ['R²', x => (x.r2 === null ? '–' : x.r2.toFixed(2))], ['Buy/Sell line', x => x.line ?? '–'],
    ].map(([term, cell]) => `<tr><td>${term}</td>${positions.map(p => `<td>${cell(w.byPos[p])}</td>`).join('')}</tr>`).join('');
    return `
        <p class="tscore-inseason-note">ROS PPG = Intercept + XFP/G × weight + FPOE/G × weight + Last-season PPG × weight. Last-season PPG is his full-PPR points per game last season. A player with no qualifying last season (a rookie, or under 4 games) gets the no-prior adjustment in place of that term.${w.fitWeek ? ` The weights were fit after week ${w.fitWeek}.` : ''}</p>
        ${state.errors.weights ? `<p class="tscore-inseason-note">${escapeHtml(state.errors.weights)} These are the last weights that loaded.</p>` : ''}
        <div class="data-table-wrapper">
            <table class="data-table tscore-weights-table">
                <thead><tr><th>Weight</th>${positions.map(p => `<th>${POS_LABEL[p]}</th>`).join('')}</tr></thead>
                <tbody>${rows}</tbody>
            </table>
        </div>`;
}

/** Opens "How it's projected" over the table. render() keeps it current if the sheet's answer arrives meanwhile. */
export function openInSeasonGuide(opener) {
    return openSheet({ title: 'How it’s projected', body: `<div class="tscore-guide">${guideHTML()}</div>`, opener, expanded: true });
}

const num4 = (n) => (n === null || n === undefined ? '–' : Number(n).toFixed(4));

function statusText() {
    if (state.loading) return state.data.fetchedAt ? 'Checking for newer rankings…' : 'Loading the latest rankings…';
    const fresh = getFreshness(state.data.fetchedAt, Infinity);
    if (state.offline) {
        return fresh ? `Couldn’t reach the sheet, so these are the last rankings that loaded (${fresh.detail}).` : '';
    }
    return fresh ? fresh.detail : '';
}

// Sets an element's HTML only when it differs from what this last drew there. A visit renders up to three times (the saved
// copy, "Checking for newer rankings…", the sheet's answer), mostly with the same rows, and laying out the table is the
// page's longest task on a phone (improvements T2).
const drawn = new WeakMap();
function setHTML(el, html) {
    if (drawn.get(el) === html) return;
    drawn.set(el, html);
    el.innerHTML = html;
}

// The positions on screen: one, or all three (improvements T4).
const shownPositions = () => (state.pos === 'all' ? IN_SEASON_POSITIONS : [state.pos]);
const filtering = () => !!(state.buySellOnly || state.team || state.query.trim());
const passes = (p) => (!state.buySellOnly || p.buySell) && (!state.team || p.team === state.team) && nameMatches(p.name, state.query);

// What a player sorts by, per column (the header buttons' data-sort). The rest are the parsed fields as they are.
const SORT_VALUE = {
    label: ({ p, pos }) => tierOf(labelFor(p, { cutoffs: cutoffsFor(pos), line: lineFor(pos) }).cls),
    targetShare: ({ p }) => numberIn(p.targetShare),
};

// Why a position has no table, or an old one: '' when there's nothing to say.
function messageFor(pos) {
    const err = state.errors[pos];
    if (err) return state.data[pos] ? `${err} Showing the last ${POS_LABEL[pos]} rankings that loaded.` : err;
    if (state.data[pos] || state.loading) return '';
    return state.offline ? 'The in-season rankings couldn’t load. Check your connection, then reload the page.' : `No ${POS_LABEL[pos]} rankings yet.`;
}

// The table's one row when the filters leave nobody. A name typed under the wrong position is one tap from being found.
function emptyRowHTML(columns) {
    const onlyBuySell = state.buySellOnly && !state.team && !state.query.trim();
    const words = onlyBuySell ? `No Buy or Sell calls${state.pos === 'all' ? '' : ` at ${POS_LABEL[state.pos]}`} right now.`
        : `No ${state.pos === 'all' ? 'players' : `${POS_LABEL[state.pos]}s`} match.`;
    const elsewhere = state.pos !== 'all' && IN_SEASON_POSITIONS.some(p => state.data[p]?.some(passes));
    const button = (action, label, extra = '') => `<button type="button" class="btn-bare tscore-info-link" data-action="${action}"${extra}>${label}</button>`;
    return `<tr><td colspan="${columns}" class="tscore-inseason-empty"><div><span>${words}</span>${elsewhere ? button('switchInSeasonPos', 'Look in all positions', ' data-pos="all"') : ''}${button('clearInSeasonFilters', 'Clear filters')}</div></td></tr>`;
}

// The Team menu: every team in the three tabs. A team picked before that no longer has anyone goes back to All teams.
function drawTeams() {
    const teams = [...new Set(IN_SEASON_POSITIONS.flatMap(pos => (state.data[pos] || []).map(p => p.team)))].filter(Boolean).sort();
    if (state.team && !teams.includes(state.team)) state.team = '';
    const select = $('inSeasonTeam');
    setHTML(select, `<option value="">All teams</option>${teams.map(t => `<option>${escapeHtml(t)}</option>`).join('')}`);
    select.value = state.team;
}

function render() {
    const body = $('inSeasonBody');
    if (!body) return;
    drawTeams();
    const have = shownPositions().filter(pos => state.data[pos]);
    const players = have.flatMap(pos => state.data[pos].map(p => ({ p, pos })));

    $('inSeasonStatus').textContent = statusText();
    $('inSeasonRefresh').setAttribute('aria-disabled', state.loading ? 'true' : 'false'); // not `disabled`: it would lose the focus
    const week = state.data.weights?.fitWeek;
    $('inSeasonWeek').textContent = week ? `Projected after week ${week}.` : '';

    const message = [...new Set(shownPositions().map(messageFor))].filter(Boolean).join(' ');
    const msgEl = $('inSeasonMessage');
    msgEl.textContent = message;
    msgEl.hidden = !message;

    $('inSeasonTableWrap').hidden = !have.length;
    const expected = hasExpected(players.map(x => x.p));
    for (const id of ['inSeasonXfpTh', 'inSeasonFpoeTh']) { const th = $(id); if (th) th.hidden = !expected; }
    const { key, dir } = state.sort;
    // The sheet's order (ROS rank) settles ties, and across positions the better projection does.
    let shown = players.filter(({ p }) => passes(p));
    if (state.pos === 'all') shown = sortBy(shown, ({ p }) => p.rosPpg, 'desc');
    shown = sortBy(shown, SORT_VALUE[key] || (({ p }) => p[key]), dir);
    setHTML(body, shown.length || !have.length
        ? shown.map(({ p, pos }) => rowHTML(p, pos, expected)).join('')
        : emptyRowHTML(expected ? 12 : 10));
    markSort(body.closest('table'), state.sort);
    $('inSeasonCount').textContent = filtering() && have.length ? `${shown.length} of ${players.length} players` : '';

    const tip = $('inSeasonBuySellTip');
    if (tip) tip.textContent = buySellTip(state.pos);

    // Only while its sheet is open: two for a moment, when it's reopened as it slides out.
    document.querySelectorAll('.tscore-guide').forEach(guide => setHTML(guide, guideHTML()));
}

export function switchInSeasonPos(pos) {
    if (pos !== 'all' && !IN_SEASON_POSITIONS.includes(pos)) return;
    state.pos = pos;
    document.querySelectorAll('#inSeasonTab .pos-toggle-wrapper .pos-toggle-btn').forEach(btn => {
        const on = btn.dataset.pos === pos;
        btn.classList.toggle('active', on);
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    render();
}

function setBuySellOnly(on) {
    state.buySellOnly = on;
    const btn = $('inSeasonBuySell');
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    btn.classList.toggle('active', on);
}

export function toggleBuySellOnly() { setBuySellOnly(!state.buySellOnly); render(); }
export function searchInSeason(query) { state.query = query; render(); }
export function pickInSeasonTeam(team) { state.team = team; render(); }
export function sortInSeason(key, first) { state.sort = nextSort(state.sort, key, first); render(); }

/** "Clear filters" on an empty table: the search, the team and Buy & Sell only. The position and the sort stay. */
export function clearInSeasonFilters() {
    setBuySellOnly(false);
    state.team = '';
    state.query = $('inSeasonSearch').value = '';
    render();
    $('inSeasonSearch').focus({ preventScroll: true }); // the button that had it is gone
}

/** Draws the saved copy, then fetches the latest unless that copy will do. Called once, on DOMContentLoaded. */
export function initInSeason() {
    if (!$('inSeasonBody')) return;
    readCache();
    render();
    if (!savedCopyWillDo()) refreshInSeason();
}
