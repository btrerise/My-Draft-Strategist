// Moved from js/mls/legacy.js (lineup/mls.js before 3A) in refactor chunk 3B: the code under the
// INDEXEDDB CACHE FOR THE SLEEPER PLAYER MAP marker -- the player-map indexes (autocomplete search
// index, clean name -> Sleeper id), the autocomplete dropdown, and the "did you mean" matcher.
import { getSleeperPlayerMap } from '../shared/api/sleeper.js';
import { escapeHtml } from '../shared/html.js';
import { State } from './state.js';
import { normalizeName } from '../shared/names.js';
import { FANTASY_POSITIONS, fantasyPosition } from './constants.js';
import { showToast } from '../shared/ui/toast.js';
import { playerHeadshotHTML, runScout } from './main.js';

// --- INDEXEDDB CACHE FOR THE SLEEPER PLAYER MAP ---
// Moved to js/shared/api/sleeper.js -- getSleeperPlayerMap is now imported at the top of this file.

// Autocomplete Search Index
let _playerSearchIndexPromise = null;
// Shown at most once per outage -- getPlayerSearchIndex() is called on every autocomplete
// keystroke, so without this a network failure would toast repeatedly as the user kept
// typing. Resets to false on the next successful fetch, so a later, separate outage still
// gets its own toast rather than being silenced forever by this one.
let _playerSearchIndexErrorShown = false;
function getPlayerSearchIndex() {
    if (_playerSearchIndexPromise) return _playerSearchIndexPromise;
    _playerSearchIndexPromise = getSleeperPlayerMap().then(map => {
        _playerSearchIndexErrorShown = false;
        const index = [];
        Object.entries(map).forEach(([id, p]) => {
            // fantasyPosition (constants.js): Travis Hunter is listed DB but scored at WR (9C).
            const pos = fantasyPosition(p);
            if (!p.first_name || !FANTASY_POSITIONS.includes(pos)) return;
            const name = `${p.first_name} ${p.last_name}`.trim();
            index.push({ id, name, pos, team: p.team || 'FA', searchKey: name.toLowerCase() });
        });
        return index;
    }).catch(err => {
        // Clear the cached promise so the next attempt (next keystroke, or after
        // reconnecting) actually retries instead of replaying this same rejected promise
        // forever -- unlike a successful result, a rejection here was never being retried.
        _playerSearchIndexPromise = null;
        if (!_playerSearchIndexErrorShown) {
            _playerSearchIndexErrorShown = true;
            showToast("Couldn't load player data for search. Check your connection and try again.", { isError: true });
        }
        throw err;
    });
    return _playerSearchIndexPromise;
}

// Reverse index (normalized clean name -> Sleeper player id), built lazily off the same full
// player map getPlayerSearchIndex draws from -- but keyed the other direction, since anywhere
// this app only has a player by NAME (a rankings file, market data, the autocomplete result
// above) needs their Sleeper id to pull real weekly score history from. Waiver Insights'
// free-agent candidates and the standalone player-lookup search both go through this.
//
// Which entry wins when several share a clean name (refactor 9C). Sleeper's ids are numeric
// strings, so the map's order is oldest first, and keeping the first entry is how "Josh Allen" used
// to find a retired guard instead of the Bills QB. Every name this app looks up comes from a fantasy
// context (rankings files, the fantasy-only autocomplete), so an entry beats the kept one if it's
// strictly better on, in order: a fantasy position (fantasyPosition in constants.js is
// QB/RB/WR/TE/K/DEF: `position` is one, or `fantasy_positions` holds one); an NFL team; a lower
// search_rank. A full tie keeps the first entry.
// getCleanNameToIdIndex, sleeperPosByName below and getSleeperMetaByName (scout/waiverShared.js) all use
// this, so for any name they agree on one player.
function sleeperEntryRank(p) {
    const fantasy = FANTASY_POSITIONS.includes(fantasyPosition(p));
    const searchRank = Number.isFinite(p.search_rank) ? p.search_rank : Infinity;
    return [fantasy ? 0 : 1, p.team ? 0 : 1, searchRank];
}
export function isPreferredSleeperEntry(candidate, kept) {
    const a = sleeperEntryRank(candidate);
    const b = sleeperEntryRank(kept);
    for (let i = 0; i < a.length; i++) {
        if (a[i] !== b[i]) return a[i] < b[i];
    }
    return false;
}

let _cleanNameToIdPromise = null;
export function getCleanNameToIdIndex() {
    if (_cleanNameToIdPromise) return _cleanNameToIdPromise;
    _cleanNameToIdPromise = getSleeperPlayerMap().then(map => {
        const index = {};
        Object.entries(map).forEach(([id, p]) => {
            if (!p.first_name) return;
            const clean = normalizeName(`${p.first_name} ${p.last_name}`);
            if (!index[clean] || isPreferredSleeperEntry(p, map[index[clean]])) index[clean] = id;
        });
        return index;
    }).catch(err => {
        _cleanNameToIdPromise = null;
        throw err;
    });
    return _cleanNameToIdPromise;
}

// Clean name -> Sleeper position, kept in sleeperPosByName for the page's lifetime (a live export;
// window.sleeperPosByName until refactor 5D). Rankings
// files carry no positions, so the Scout tab's card badges (runScout) and Waiver Insights' free-agent
// picks (getTopWaiverCandidatesByPosition) look positions up here, with loaded Market data as their
// fallback. Moved out of runScout in refactor 3G so Waiver Insights builds it too: before, it existed
// only once a Scout action had run in the page. If the player map can't load, it stays unset (the
// callers fall back to Market data) and the next call tries again.
export let sleeperPosByName;
export async function ensureSleeperPosByName() {
    if (sleeperPosByName) return;
    try {
        let map = await getSleeperPlayerMap();
        // The same entry getCleanNameToIdIndex picks for each name (since 9C; before, the last
        // entry in the map won, so the two could name different players).
        const kept = {};
        Object.values(map).forEach(p => {
            if (!p.first_name) return;
            const clean = normalizeName(`${p.first_name} ${p.last_name}`);
            if (!kept[clean] || isPreferredSleeperEntry(p, kept[clean])) kept[clean] = p;
        });
        sleeperPosByName = {};
        // The fantasy position (constants.js), so Travis Hunter reads as WR, not DB (9C).
        Object.entries(kept).forEach(([clean, p]) => { sleeperPosByName[clean] = fantasyPosition(p) || "UNK"; });
    } catch (e) {
        console.warn("Could not fetch Sleeper player map for player positions.");
    }
}

// Autocomplete Dropdown Logic
// opts (all optional; the Trade Analyzer's picker uses them, improvements S14 round 6):
//   pool(q, index) -> the players to search instead of the whole player index, or null for the whole index.
//                     With q '' (the field focused while empty) a returned list is shown as it is, so a
//                     side can offer "your roster" or one team's roster before anything is typed.
//   tag(p) -> a short label after the position and team ("Yours", a manager's name, "Free agent").
//   limit -> how many to show (8 by default).
//   enterPicksFirst -> the first suggestion starts highlighted, so Enter takes it (improvements S33, the Scoreboard's
//                     find field: a small pool in the board's order, and a pick only shows something). The other
//                     fields keep "Enter picks only an arrowed-to row or the only row": their list is the whole
//                     player index in Sleeper's order, and a pick there adds to a roster or a trade, or runs a lookup.
//   searchBar -> the field looks like a search (improvements M5): a magnifier in front, a button to clear it at the end.
// Each row: photo (or initials), name, team and tag, position badge.
const SEARCH_ICON = '<svg aria-hidden="true" class="search-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>';
const CLEAR_ICON = '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>';
export function attachPlayerAutocomplete(inputEl, onSelect, opts = {}) {
    if (!inputEl || inputEl.dataset.autocompleteAttached) return;
    inputEl.dataset.autocompleteAttached = '1';

    const wrap = document.createElement('div');
    wrap.className = 'autocomplete-wrap';
    inputEl.parentNode.insertBefore(wrap, inputEl);
    wrap.appendChild(inputEl);
    if (opts.searchBar) {
        wrap.classList.add('search-wrapper');
        inputEl.classList.add('search-input');
        inputEl.insertAdjacentHTML('beforebegin', SEARCH_ICON);
        const clear = document.createElement('button');
        clear.type = 'button';
        clear.className = 'btn-bare search-clear'; // hidden while the field is empty (css/base.css)
        clear.setAttribute('aria-label', 'Clear the search');
        clear.innerHTML = CLEAR_ICON;
        clear.addEventListener('click', () => {
            inputEl.value = '';
            inputEl.dispatchEvent(new Event('input', { bubbles: true }));
            inputEl.focus();
        });
        wrap.appendChild(clear);
    }

    const dropdown = document.createElement('div');
    dropdown.className = 'autocomplete-dropdown';
    dropdown.setAttribute('role', 'listbox');
    dropdown.style.display = 'none';
    wrap.appendChild(dropdown);

    let matches = [];
    let highlightedIdx = -1;
    // True between a keystroke and its search results landing. Callers that add their own
    // Enter behavior (the manual-add form) check this so an Enter pressed before the dropdown
    // has caught up isn't mistaken for "nothing matched".
    let pending = false;

    function render() {
        if (matches.length === 0) { dropdown.style.display = 'none'; dropdown.innerHTML = ''; return; }
        dropdown.innerHTML = matches.map((p, i) => {
            const pos = p.pos === 'D/ST' ? 'DEF' : p.pos;
            const meta = [p.team, opts.tag && opts.tag(p)].filter(Boolean).join(' · ');
            return `
            <div class="autocomplete-item" role="option" data-idx="${i}">
                ${playerHeadshotHTML({ ...p, pos })}
                <span class="autocomplete-text">
                    <span class="autocomplete-name">${escapeHtml(p.name)}</span>
                    <span class="autocomplete-meta">${escapeHtml(meta)}</span>
                </span>
                ${pos ? `<span class="badge pos-badge ${escapeHtml(pos)}">${escapeHtml(p.pos)}</span>` : ''}
            </div>`;
        }).join('');
        dropdown.style.display = 'block';
        dropdown.scrollTop = 0;
        highlight(highlightedIdx);
    }

    // Marks a row and keeps it in view, without redrawing the list: that put it back at the top, and asked for the photos again.
    function highlight(idx) {
        highlightedIdx = idx;
        [...dropdown.children].forEach((row, i) => {
            row.classList.toggle('highlighted', i === idx);
            row.setAttribute('aria-selected', String(i === idx));
        });
        const row = dropdown.children[idx];
        if (!row) return;
        if (row.offsetTop < dropdown.scrollTop) dropdown.scrollTop = row.offsetTop;
        else if (row.offsetTop + row.offsetHeight > dropdown.scrollTop + dropdown.clientHeight) dropdown.scrollTop = row.offsetTop + row.offsetHeight - dropdown.clientHeight;
    }

    function close() {
        matches = [];
        highlightedIdx = -1;
        dropdown.style.display = 'none';
        dropdown.innerHTML = '';
    }

    function select(p) {
        inputEl.value = p.name;
        close();
        if (typeof onSelect === 'function') onSelect(p);
    }

    const limit = opts.limit || 8;
    function search() {
        const q = inputEl.value.trim().toLowerCase();
        highlightedIdx = -1;
        // An empty field shows a list only when the caller's pool offers one for it.
        if (q.length < 2 && !(q === '' && opts.pool)) { pending = false; close(); return; }
        pending = true;
        getPlayerSearchIndex().then(index => {
            if (inputEl.value.trim().toLowerCase() !== q) return;
            pending = false;
            const pool = opts.pool ? opts.pool(q, index) : null;
            if (q === '') { matches = (pool || []).slice(0, limit); render(); return; }
            if (q.length < 2) { close(); return; }
            const starts = [], contains = [];
            for (const p of (pool || index)) {
                if (p.searchKey.startsWith(q)) { starts.push(p); if (starts.length >= limit) break; }
                else if (contains.length < limit && p.searchKey.includes(q)) contains.push(p);
            }
            matches = starts.concat(contains).slice(0, limit);
            if (opts.enterPicksFirst && matches.length) highlightedIdx = 0;
            render();
        }).catch(() => { pending = false; });
    }
    inputEl.addEventListener('input', search);
    if (opts.pool) {
        // Tapping the empty field (focused or not) shows the pool's list.
        const showList = () => { if (!inputEl.value.trim()) search(); };
        inputEl.addEventListener('focus', showList);
        inputEl.addEventListener('click', showList);
    }

    dropdown.addEventListener('mousedown', (e) => {
        const item = e.target.closest('.autocomplete-item');
        if (!item) return;
        e.preventDefault();
        select(matches[parseInt(item.dataset.idx, 10)]);
    });

    inputEl.addEventListener('keydown', (e) => {
        if (matches.length === 0) return;
        if (e.key === 'ArrowDown') { e.preventDefault(); highlight(Math.min(highlightedIdx + 1, matches.length - 1)); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); highlight(Math.max(highlightedIdx - 1, 0)); }
        else if (e.key === 'Enter') {
            // Enter takes the arrowed-to row, or the only row when the search has narrowed to
            // one -- so "type a name, Enter" works without reaching for the arrow keys. With
            // several rows and none highlighted it stays a no-op rather than guessing.
            const pick = highlightedIdx !== -1 ? matches[highlightedIdx] : (matches.length === 1 ? matches[0] : null);
            // preventDefault doubles as the "handled" signal: any Enter listener added after
            // this one (the manual-add form's save-on-Enter) checks e.defaultPrevented, so the
            // same keypress can't both pick a player and save them.
            if (pick) { e.preventDefault(); select(pick); }
        }
        else if (e.key === 'Escape') { close(); }
    });

    // Closes a moment after the field loses focus (so a tap on a suggestion lands first), unless it has focus
    // again by then: refocusing within that moment used to close the new list as it opened.
    inputEl.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== inputEl) close(); }, 150));

    return {
        isOpen: () => matches.length > 0,
        isPending: () => pending,
        // Re-run the search for what's in the field now (the trade picker, after its team changes).
        refresh: search
    };
}

// Levenshtein (edit) distance math
function levenshtein(a, b) {
    const m = a.length, n = b.length;
    if (m === 0) return n;
    if (n === 0) return m;
    let prev = Array.from({ length: n + 1 }, (_, i) => i);
    for (let i = 1; i <= m; i++) {
        let curr = [i];
        for (let j = 1; j <= n; j++) {
            const cost = a[i - 1] === b[j - 1] ? 0 : 1;
            curr.push(Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost));
        }
        prev = curr;
    }
    return prev[n];
}

// "Did you mean" Matcher
export function findClosestRankedName(inputName) {
    const candidates = new Map();
    (State.rosRankings || []).forEach(r => candidates.set(r.cleanName, r.name));
    (State.weeklyRankings || []).forEach(r => candidates.set(r.cleanName, r.name));

    const target = normalizeName(inputName);
    if (!target) return null;

    let best = null, bestDist = Infinity;
    candidates.forEach((displayName, cleanName) => {
        const dist = levenshtein(target, cleanName);
        if (dist < bestDist) { bestDist = dist; best = displayName; }
    });

    const threshold = Math.max(2, Math.floor(target.length * 0.25));
    return (best && bestDist > 0 && bestDist <= threshold) ? best : null;
}

export function attachScoutSuggestionHandler(outputElId) {
    const el = document.getElementById(outputElId);
    if (!el) return;
    el.addEventListener('click', (e) => {
        const link = e.target.closest('.scout-suggest-link');
        if (!link) return;
        e.preventDefault();
        const inputEl = document.getElementById(link.dataset.inputId);
        if (!inputEl) return;
        const original = link.dataset.original;
        const idx = inputEl.value.indexOf(original);
        if (idx !== -1) {
            inputEl.value = inputEl.value.slice(0, idx) + link.dataset.suggested + inputEl.value.slice(idx + original.length);
            // The Trade Analyzer's picker redraws its tokens from the textarea (trade/picker.js).
            inputEl.dispatchEvent(new Event('input'));
        }
        runScout(link.dataset.scoutType);
    });
}
