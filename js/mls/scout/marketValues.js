// --- THE MARKET VALUES IN USE ---
// Which FantasyCalc set each league uses, and what the page says about it. Every league switch needs these; the Trade Finder,
// which fetches the values and compares them with your rankings, is marketDisconnect.js and loads with Scout (js/mls/lazy.js).
// Moved from there in improvements S20, unchanged.
import { fcTeamSize } from '../../shared/api/market.js';
import { getFreshness } from '../../shared/freshness.js';
import { escapeHtml } from '../../shared/html.js';
import { KEYS } from '../../shared/storage/keys.js';
import { getActiveLeague } from '../helpers.js';
import { isManualLeague } from '../leagues/manualRecord.js';
import { getPowerLeagueKind } from '../power/directionLabels.js';
import { saveEntries, saveQuietly } from '../save.js';
import { manualScoring, receptionPoints } from '../scoring.js';
import { State } from '../state.js';
import { marketFormatKey, marketFormatOf, putMarketSet } from './marketSets.js';

// --- ONE SET PER FORMAT (improvements S38; the rules are in ./marketSets.js) ---
// The format the active league's market values are fetched for: the Market Consensus settings, which follow the
// league on every switch (leagues/sync.js), and the league's size.
export function wantedMarketFormat() {
    return marketFormatOf(State.marketSettings, getActiveLeague()?.teamCount);
}

export const MARKET_LOST = "these market values weren't saved and will be gone when you reload.";

// Makes a set the one in use (State.marketRankings and its three keys, so a reload starts with it).
export function useMarketSet(rows, format, updatedAt, { silent = false } = {}) {
    State.marketRankings = rows;
    State.marketUpdatedAt = updatedAt;
    State.marketFormat = format;
    // State.marketRankings is read back from these on load. auto: a trade fetches values by itself too.
    saveEntries([[KEYS.mls.market, JSON.stringify(rows)], [KEYS.mls.marketUpdated, String(updatedAt)], [KEYS.mls.marketFormat, JSON.stringify(format)]],
        { lost: MARKET_LOST, auto: true, silent });
    updateMarketMetaDisplay();
}

// A dynasty market fetched for the Mkt chips (improvements S25, ./marketSince.js): kept for the Trade Analyzer too, and
// in use at once when an older copy of the same format is. Quietly: nobody asked for it.
export function keepMarketSet(format, rows, updatedAt) {
    State.marketSets = putMarketSet(State.marketSets, format, rows, updatedAt);
    saveQuietly(KEYS.mls.marketSets, JSON.stringify(State.marketSets));
    if (State.marketRankings.length > 0 && State.marketFormat && marketFormatKey(State.marketFormat) === marketFormatKey(format)) {
        useMarketSet(rows, format, updatedAt, { silent: true });
    }
}

// The active league's stored set, put in use when another format's is loaded: on a league switch and when a
// Market Consensus setting changes. An uploaded file stays (it has no format). Nothing stored: what's loaded stays,
// with its "Fetched for …" warning, until Analyze Trade or Fetch Market Value brings this league's.
export function useLeagueMarketSet() {
    const active = { rows: State.marketRankings, format: State.marketFormat, updatedAt: State.marketUpdatedAt };
    if (active.rows.length > 0 && !active.format) return false;
    const key = marketFormatKey(wantedMarketFormat());
    const stored = key && State.marketSets ? State.marketSets[key] : null;
    if (!stored || !stored.rows || !stored.rows.length) return false;
    if (active.rows.length > 0 && marketFormatKey(active.format) === key) return false;
    useMarketSet(stored.rows, stored.format, stored.updatedAt);
    return true;
}

// The market format a league plays: only what the league knows (a manual league's type counts
// once it's been chosen). leagues/sync.js points the Market Consensus controls at it on every league switch.
export function leagueMarketFormat(league) {
    const f = {};
    if (!league) return f;
    const badge = league.formatBadge || '';
    if (league.leagueType || badge) f.type = getPowerLeagueKind(league); // 'dynasty' (incl. keeper) or 'redraft'
    if (league.reqs) f.qbs = ((league.reqs.SFLEX || 0) > 0 || (league.reqs.QB || 0) >= 2) ? '2' : '1';
    // FantasyCalc only offers 1 / 0.5 / 0, so an unusual value (e.g. 0.25 PPR) rounds to the nearest.
    const manual = isManualLeague(league); // its scoring is the one chosen on the Dashboard (S49)
    const rec = manual ? receptionPoints(league) : league.pprVal;
    if (typeof rec === 'number') f.ppr = rec >= 0.75 ? '1' : (rec >= 0.25 ? '0.5' : '0');
    if (manual) f.tep = manualScoring(league).tep > 0;
    else if (badge) f.tep = /\bTEP\b/.test(badge);
    return f;
}

// The values in use can still be another format's (S23 follow-up): a league whose own set hasn't been fetched yet
// (improvements S38 keeps one per format and Analyze Trade fetches it), or the switch off. When the active league plays a different format than
// the loaded values were fetched for, one line saying both, e.g. "Fetched for redraft, 1QB; this league is
// dynasty, Superflex." '' when they match, when there are no values, or after a file upload (format unknown).
export function marketFormatWarning() {
    const got = State.marketFormat;
    if (!got || State.marketRankings.length === 0) return '';
    const league = getActiveLeague();
    const want = leagueMarketFormat(league);
    // Its size too, once a sync has said (improvements F71). Told apart as FantasyCalc does, so 16 teams match its 14.
    if (league && league.teamCount && got.teams !== fcTeamSize(league.teamCount)) want.teams = league.teamCount;
    const label = {
        teams: (v) => `${v} teams`,
        type: (v) => v,
        qbs: (v) => (String(v) === '2' ? 'Superflex' : '1QB'),
        ppr: (v) => ({ '1': 'PPR', '0.5': 'half PPR', '0': 'no PPR' }[String(v)] || `${v} PPR`),
        tep: (v) => (v ? 'TE premium' : 'no TE premium'),
    };
    const diff = Object.keys(label).filter(k => k in want && got[k] !== undefined && String(got[k]) !== String(want[k]));
    if (diff.length === 0) return '';
    const list = (f) => diff.map(k => label[k](f[k])).join(', ');
    return `Fetched for ${list(got)}; this league is ${list(want)}.`;
}

export function updateMarketMetaDisplay() {
    const metaEl = document.getElementById('marketMetaDisplay');
    if (metaEl) {
        if (State.marketRankings.length > 0) {
            metaEl.style.display = 'block';
            const countText = `Market consensus loaded: ${State.marketRankings.length} players`;
            // In-season market values shift within days (injuries, depth-chart news), so the
            // stale line sits much tighter than ROS (14) or Weekly (6).
            const fresh = getFreshness(State.marketUpdatedAt, 3);
            if (fresh) {
                metaEl.innerHTML = `${countText} <span class="${fresh.isStale ? 'freshness-stale' : 'freshness-ok'}">• ${fresh.detail}${fresh.isStale ? ' — pull fresh values before trading' : ''}</span>`;
            } else {
                metaEl.innerText = countText;
            }
            const warning = marketFormatWarning();
            if (warning) metaEl.insertAdjacentHTML('beforeend', `<div class="mls-market-format-warning">${escapeHtml(warning)} Fetch again for this league's values.</div>`);
        } else {
            metaEl.style.display = 'none';
        }
    }
}

// --- THE TRADE FINDER'S THRESHOLD ---
// Here, not with the rest of the Trade Finder, so the two menus reset it when they change, not once its code has loaded (S20).
// Shared by both the Filter Mode and Rank Basis dropdowns below, since the right threshold
// label/default depends on BOTH of them together (e.g. "Minimum Rank Gap" needs a much
// smaller default under Positional Rank than under Overall Rank, but "Min Percentage
// Shift" doesn't change with rank basis at all -- a percentage shift means the same thing
// regardless of how big the underlying pool is). Previously this label swap silently
// no-op'd on every call: it looked up a #thresholdLabel element that didn't exist in the
// markup, and the early-return guard for a missing label meant the threshold VALUE reset
// never ran either. Fixed by adding that id to the label in the markup.
function updateDisconnectThresholdUI() {
    const mode = document.getElementById('disconnectMode')?.value;
    const isPositional = document.getElementById('disconnectRankBasis')?.value === 'positional';
    const label = document.getElementById('thresholdLabel');
    const input = document.getElementById('disconnectThreshold');
    const hint = document.getElementById('disconnectGapHint');
    if (!label || !input) return;

    if (hint) hint.style.display = isPositional ? 'block' : 'none';

    if (mode === 'percent') {
        label.innerText = "Min percentage shift (%)";
        input.value = "20";
    } else {
        label.innerText = isPositional ? "Minimum rank gap (within position)" : "Minimum rank gap";
        input.value = isPositional ? "3" : "10";
    }
}

export const toggleDisconnectMode = function() {
    updateDisconnectThresholdUI();
};

export const toggleDisconnectRankBasis = function() {
    updateDisconnectThresholdUI();
};
