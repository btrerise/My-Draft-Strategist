// --- WHAT THE REST OF THE APP SHARES WITH THE WAIVER WIRE ASSISTANT ---
// Moved out of waivers.js in improvements S20, unchanged, so that file loads only once Scout is opened (js/mls/lazy.js). The
// Dashboard's Best Available, the Roster and Lineup tabs' ranks, the rankings upload and Power Rankings use these from start-up.
import { getSleeperPlayerMap } from '../../shared/api/sleeper.js';
import { escapeHtml } from '../../shared/html.js';
import { normalizeName } from '../../shared/names.js';
import { KEYS } from '../../shared/storage/keys.js';
import { openSheet } from '../../shared/ui/sheet.js';
import { BID_DOWN_ICON, BID_UP_ICON, faabBidMarkup, waiverChipMarkup } from '../badges.js';
import { FANTASY_POSITIONS, fantasyPosition } from '../constants.js';
import { getActiveLeague, getShortInjuryStatus, isUnavailableThisWeek, lineupWeek, rankingIndex } from '../helpers.js';
import { scout } from '../lazy.js';
import { cannotStartFor, getLineupProjection, kickoffFreeze } from '../lineup/gameInfo.js';
import { isPreferredSleeperEntry } from '../players.js';
import { hasSeasonSlot, seasonSetFor } from '../rankings/season.js';
import { saveSetting } from '../save.js';
import { State } from '../state.js';
import { bidLabel, bidTitle, bidWhere } from './faab.js';
import { compareForScan, matchesPosFilter } from './waiverScanner.js';
import { waiverStatusText } from './waiverStatus.js';

// Clean name -> { id, pos, team, inj } off the full Sleeper player map, cached for the
// session. Fantasy positions only, by fantasyPosition (constants.js), so Travis Hunter (listed DB,
// scored at WR) is in as a WR. On a name collision the winner is the entry
// getCleanNameToIdIndex picks too (isPreferredSleeperEntry in players.js: an NFL team, then the
// lower search_rank, since every entry here has a fantasy position), so a retired or
// practice-squad namesake can't decide whether a free agent is reported as playing at all.
// Before refactor 9C this preferred a team only and otherwise kept the first entry, and read
// only the listed position, which left two-way players out.
let _sleeperMetaByNamePromise = null;

// The resolved index, for renders that can't wait for it (the Lineup and Roster tabs' position ranks,
// js/mls/rankings/displayRanks.js); null until getSleeperMetaByName has resolved once.
let _sleeperMetaByName = null;

export const sleeperMetaByNameIfLoaded = () => _sleeperMetaByName;

export function getSleeperMetaByName() {
    if (_sleeperMetaByNamePromise) return _sleeperMetaByNamePromise;
    _sleeperMetaByNamePromise = getSleeperPlayerMap().then(map => {
        const index = {};
        Object.entries(map).forEach(([id, p]) => {
            const pos = fantasyPosition(p);
            if (!p.first_name || !FANTASY_POSITIONS.includes(pos)) return;
            const clean = normalizeName(`${p.first_name} ${p.last_name}`);
            // age feeds the Power Rankings' future-value score (see getPowerAgeIndex);
            // birth_date is preferred there when present, since Sleeper's age field can
            // lag a birthday.
            const entry = { id, pos, team: p.team || null, inj: getShortInjuryStatus(p), age: p.age ?? null, birthDate: p.birth_date || null };
            if (!index[clean] || isPreferredSleeperEntry(p, map[index[clean].id])) index[clean] = entry;
        });
        _sleeperMetaByName = index;
        return index;
    }).catch(err => {
        _sleeperMetaByNamePromise = null;
        throw err;
    });
    return _sleeperMetaByNamePromise;
}

export const WAIVER_MODES = ['top', 'auto', 'list'];

const WAIVER_MODE_HINTS = {
    top: 'The best-ranked players nobody in this league has rostered, by your rankings.',
    auto: 'Free agents measured against your starting lineup or your whole roster.',
    list: 'Paste the players you want to check, in this league or across all your leagues.'
};

export const updateWaiverScanSetting = function(key, value) {
    State.waiverScanSettings[key] = value;
    saveSetting(KEYS.mls.waiverScanSettings, JSON.stringify(State.waiverScanSettings));
    applyWaiverScanSettingsToUI();
};

// Several at once, for a button elsewhere that opens Scout set up its own way (Find RB, View, Find his replacement). While
// Scout's code loads, an earlier tap there may be waiting to save its own choice: these are saved again after it, so the latest wins.
export function setWaiverScan(settings) {
    const save = () => Object.entries(settings).forEach(([key, value]) => updateWaiverScanSetting(key, value));
    save();
    if (!scout.loaded()) scout.run(save);
}

export function applyWaiverScanSettingsToUI() {
    const s = State.waiverScanSettings;
    const set = (id, prop, val) => { const el = document.getElementById(id); if (el) el[prop] = val; };
    // Dynasty and keeper leagues (improvements S23): the ROS slot holds the dynasty set, so its choice reads
    // "Dynasty Rank", and "In-Season Rank" shows when the league has an In-Season set. Elsewhere a saved
    // 'season' reads the league's ROS rankings, so the drop-down shows ROS.
    const league = getActiveLeague();
    const seasonOpt = document.querySelector('#waiverScanBasis option[value="season"]');
    const rosOpt = document.querySelector('#waiverScanBasis option[value="ros"]');
    const seasonHere = !!seasonSetFor(league, State.rankingSets.ros);
    if (seasonOpt) { seasonOpt.hidden = !seasonHere; seasonOpt.disabled = !seasonHere; }
    if (rosOpt) rosOpt.textContent = hasSeasonSlot(league) ? 'Dynasty rank' : 'ROS rank';
    document.getElementById('waiverScanBasisGroup')?.classList.toggle('mls-rank-by-wide', hasSeasonSlot(league));
    set('waiverScanBasis', 'value', s.basis === 'season' && !seasonHere ? 'ros' : s.basis);
    set('waiverScanLimit', 'value', String(s.limit));
    set('waiverScanStartersOnly', 'checked', !!s.startersOnly);
    const pressed = (selector, isOn) => document.querySelectorAll(selector).forEach(b => {
        const on = isOn(b);
        b.classList.toggle('active', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    // Position chips look and light up like Draft Strategist's Tracker filters (.pos-filter in
    // css/base.css): the picked one at full color, ALL lighting every chip, the rest faded.
    // aria-pressed marks only the picked chip.
    document.querySelectorAll('#waiverPosChips [data-pos]').forEach(b => {
        b.classList.toggle('active-filter', s.pos === 'ALL' || b.dataset.pos === s.pos);
        b.setAttribute('aria-pressed', b.dataset.pos === s.pos ? 'true' : 'false');
    });

    // --- MODE (Top Available | Auto-Find | Check a List), improvements S1 ---
    // One card, one results area: each block lists the modes it belongs to in
    // data-waiver-modes, and the rest are hidden.
    const mode = WAIVER_MODES.includes(s.mode) ? s.mode : 'top';
    pressed('#waiverModeToggle [data-mode]', b => b.dataset.mode === mode);
    document.querySelectorAll('[data-waiver-modes]').forEach(el => {
        el.hidden = !el.dataset.waiverModes.split(' ').includes(mode);
    });
    const modeHint = document.getElementById('waiverModeHint');
    if (modeHint) modeHint.innerText = WAIVER_MODE_HINTS[mode];
    // Check a List reads Position only for its Whole Roster verdict (pastedRosterVerdict:
    // FLEX groups RB/WR/TE, anything else compares within the player's position), so the chips
    // show there only with Whole Roster, under a label that says what they do.
    const posWrap = document.getElementById('waiverPosWrap');
    if (posWrap && mode === 'list' && s.compare !== 'roster') posWrap.hidden = true;
    set('waiverPosLabel', 'innerText', mode === 'list' ? 'Compare within' : 'Position');
    document.querySelectorAll('#waiverCompareToggle [data-compare]').forEach(b => {
        const on = b.dataset.compare === s.compare;
        b.classList.toggle('active', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    // "Only Would-Starts" filters the Starting Lineup lens; Whole Roster already filters to
    // upgrades by definition, so the toggle would do nothing there -- hide it instead.
    const wrap = document.getElementById('waiverScanStartersOnlyWrap');
    if (wrap) wrap.style.visibility = s.compare === 'roster' ? 'hidden' : 'visible';
    const hint = document.getElementById('waiverCompareHint');
    if (hint) hint.innerText = s.compare === 'roster'
        ? 'Free agents ranked ahead of who you\'d drop first at each position (the Roster tab\'s Drop 1 order; your weakest player there without rankings).'
        : 'Free agents who would crack your current starting lineup this week, and who they would replace.';

    // --- SCAN PASTED LIST: SEARCH IN (This League | All My Leagues) ---
    // Only the pasted-list half of the card reads this; Auto-Find is always single-league
    // (it's driven by one league's lineup/roster, which has no cross-league equivalent).
    const allLeagues = s.scope === 'all';
    document.querySelectorAll('#waiverScopeToggle [data-scope]').forEach(b => {
        const on = (b.dataset.scope === 'all') === allLeagues;
        b.classList.toggle('active', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    const scopeHint = document.getElementById('waiverScopeHint');
    if (scopeHint) scopeHint.innerText = allLeagues
        ? "Checks every league you've synced at once: where each player is a free agent, where you already own him, and who has him elsewhere."
        : 'Checks these players against the league you have active, using the Compare against and Rank by settings above.';
    // The button label doubles as the reminder of which mode is armed -- the results
    // below it look different enough between the two that "Scan Pasted List" alone would
    // leave someone guessing which one they just ran.
    set('waiverScanBtn', 'innerText', allLeagues ? 'Search all my leagues' : 'Scan pasted list');

    // --- LOOKING TO (Buy / Add | Sell / Drop) ---
    // Only means anything to the All My Leagues search, so it's hidden in This League mode
    // rather than left visible and inert.
    const sellIntent = s.intent === 'sell';
    const intentWrap = document.getElementById('waiverIntentWrap');
    if (intentWrap) intentWrap.style.display = allLeagues ? '' : 'none';
    document.querySelectorAll('#waiverIntentToggle [data-intent]').forEach(b => {
        const on = (b.dataset.intent === 'sell') === sellIntent;
        b.classList.toggle('active', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    const intentHint = document.getElementById('waiverIntentHint');
    if (intentHint) intentHint.innerText = sellIntent
        ? "Flags leagues where you own him and you'd still be in decent shape at his position without him - where you can afford to sell."
        : "Flags leagues where you're weak at his position (by Positional Power Rankings) and he'd move you up - where it's worth adding or trading for him.";
    const waiverInput = document.getElementById('waiverInput');
    if (waiverInput) waiverInput.placeholder = allLeagues
        ? 'Paste the players to look up… (e.g. Isiah Pacheco, Puka Nacua)'
        : 'Paste waiver targets here… (e.g. Isiah Pacheco, Puka Nacua)';
}

// Whole Roster lens benchmark: your rostered players in one position group, weakest last,
// by the same comparator that orders free agents (compareForScan), so "ranked ahead of your
// weakest" means the same thing everywhere. Raw basis ranks drive the comparison; the
// derived display ranks keep the same order within a group, so the numbers shown agree.
// Also the Dashboard's Best Available card's upgrade check (scout/bestAvailable.js).
//
// Only your active roster counts (improvements S5, round 6, owner's request): taxi-squad players
// and anyone Sleeper lists as IR, Out, PUP, NFI, suspended or did-not-report are left out and
// returned as `skipped` ({ name, why }) so the UI can say so. Before, an injured star on IR, or
// an Out player, both unranked in Weekly rankings because they aren't playing, became "your
// weakest", and every free agent beat him. Statuses are the roster's own (`inj`, `isTaxi`), set
// at the last sync, like ownership. Questionable and Doubtful players still count.
//
// `weekly` (improvements F30, optional): { rosByName, byeWeek } when the basis is Weekly. A rostered player the
// Weekly set leaves out (on bye, or just not ranked this week) is judged by his ROS rank when the league has one
// (`rankedBy: 'ROS'`, `rosRank`), not as unranked: on his bye a star isn't in the weekly rankings. `onBye` says
// why he's missing, for the row's wording; without a ROS rank he stays unranked, as before.
//
// `keepOut` (improvements S54, round 2): Out players stay in. Auto-Find passes it when the drop order picks the
// candidate, which judges an Out player by ROS, so an Out star is never the drop and an Out bench player can be.
export function rosterBenchmark(league, getPos, basisByName, filter, weekly, { keepOut = false } = {}) {
    const skipped = [];
    const mine = (league.roster || [])
        .map(p => ({ ...p, pos: getPos(p.cleanName) }))
        .filter(p => matchesPosFilter(p.pos, filter))
        .filter(p => {
            const why = notOnActiveRoster(p);
            if (why === 'OUT' && keepOut) return true;
            if (why) skipped.push({ name: p.name, why });
            return !why;
        })
        .map(p => {
            let r = basisByName[p.cleanName];
            if (r || !weekly) {
                r = r || {};
                return { ...p, rank: r.rank ?? 999, posRank: r.posRank ?? 999, flexRank: r.flexRank ?? 999 };
            }
            const onBye = weekly.byeWeek != null && isUnavailableThisWeek({ team: p.team }, weekly.byeWeek);
            const ros = weekly.rosByName && weekly.rosByName[p.cleanName];
            if (!ros) return { ...p, rank: 999, posRank: 999, flexRank: 999, onBye };
            // ROS files carry an Overall, not a FLEX list: the Overall stands in for the FLEX rank.
            return { ...p, rank: ros.rank ?? 999, posRank: ros.posRank ?? 999, flexRank: ros.flexRank ?? ros.rank ?? 999,
                rankedBy: 'ROS', rosRank: ros.rank ?? 999, onBye };
        })
        .sort((a, b) => compareForScan(a, b, filter));
    skipped.sort((a, b) => a.name.localeCompare(b.name));
    return { mine, bench: mine.length ? mine[mine.length - 1] : null, skipped };
}

const INACTIVE_STATUSES = ['IR', 'OUT', 'PUP', 'NFI', 'SUS', 'DNR'];

// Why a rostered player isn't on your active roster ('taxi', or his short injury status), or null.
function notOnActiveRoster(p) {
    if (p.isTaxi) return 'taxi';
    return INACTIVE_STATUSES.includes(p.inj) ? p.inj : null;
}

// A league's position lookup for the waiver tools: the league's own synced positions, then the
// cached Sleeper player map (meta, from getSleeperMetaByName), then market values, else 'UNK'.
// getPos is called once per free agent in a scan, so the market fallback is indexed rather than
// re-scanned each time. Shared with the Dashboard's Best Available card (scout/bestAvailable.js).
export function makeLeagueGetPos(league, meta) {
    const marketIndex = rankingIndex(State.marketRankings);
    return (clean) => {
        if (league.globalPosMap && league.globalPosMap[clean]) return league.globalPosMap[clean];
        if (meta && meta[clean]) return meta[clean].pos;
        const m = marketIndex.get(clean);
        return (m && m.pos) ? m.pos : 'UNK';
    };
}

// checkAgainstLineup's callbacks for one league: ranks from `byName` (raw posRank/flexRank, the
// same fields optimizeLineup reads; the derived display ranks keep the same order within each
// group, so verdicts and shown numbers agree), that league's locks and kickoff auto-locks, and
// this week's byes and hard-outs. Shared with the Dashboard's Best Available card.
// weekOver (improvements S34, round 4): the week's games are over, so the check is about next week and no kickoff
// holds anyone in or out (your own locks still count).
export function lineupCheckDeps(leagueId, byName, { weekOver = false } = {}) {
    const locks = State.lockedPlayersMap[leagueId] || [];
    const league = (State.leagues || []).find(l => l.leagueId === leagueId) || null;
    // Once his game has kicked off, a player stays where he is on Sleeper (kickoffFreeze, the optimizer's rule):
    // locked in if he started, unable to start if he didn't. Before S12 round 3 every kicked-off player counted as
    // locked in, bench players too, so the Dashboard's fresh best lineup put a benched Thursday player in it.
    // A lock gives way only to a kickoff that left him on your Sleeper bench, as in the optimizer (improvements F7).
    const freeze = (p) => (weekOver ? null : kickoffFreeze(league, p));
    const byeWeek = lineupWeek(weekOver);
    return {
        rankOf: (p) => byName[p.cleanName] || null,
        isLocked: (p) => (locks.includes(p.id) && freeze(p) !== 'out') || freeze(p) === 'in',
        // Byes for the week the check is about: next week's once this one's games are over (improvements S52).
        isUnavailable: (p) => isUnavailableThisWeek(p, byeWeek),
        // Plus the players you marked Don't start (improvements S56): the same rule as the optimizer's.
        cannotStart: cannotStartFor(leagueId, league, { weekOver }),
        // Sleeper's projection, the FLEX rule's tiebreak between positions, as the optimizer uses it (S12).
        projOf: (p) => getLineupProjection(p.id, league)
    };
}

// The Free agent / Waivers chip for a waiverStatus answer (improvements S34); '' when the app can't tell.
export function waiverChipHTML(st) {
    return st ? waiverChipMarkup(st.status, escapeHtml(waiverStatusText(st))) : '';
}

// A suggested FAAB bid (improvements S35, scout/faab.js): "Bid 9–14", or with long "Bid 9–14 (of your 63 left)";
// a tap opens the sheet that says what it's based on. '' when there's no suggestion (not FAAB, no history yet).
// name, league: the player and league the sheet names (round 3).
export function faabBidHTML(s, { long = false, name = '', league = '' } = {}) {
    if (!s || s.noHistory) return '';
    const data = escapeHtml(JSON.stringify({ title: bidTitle(s, name), where: bidWhere(s, league), lines: s.lines }));
    return faabBidMarkup(`${bidLabel(s)}${long ? ` (of your $${s.left} left)` : ''}`, data, { rough: s.rough });
}

// The bid's sheet (round 2, the owner's pick over a toast): its title, then one line each for what it's based on,
// what raised it (an up arrow), what lowered it (a down arrow), and the notes.
export function openFaabBidSheet(btn) {
    let data = null;
    try { data = JSON.parse(btn.dataset.bid || 'null'); } catch (e) { data = null; }
    if (!data) return;
    const icon = { up: BID_UP_ICON, down: BID_DOWN_ICON };
    const where = data.where ? `<li class="is-where"><span>${escapeHtml(data.where)}</span></li>` : '';
    const body = `<ul class="mls-faab-sheet">${where}${(data.lines || []).map(l =>
        `<li class="is-${escapeHtml(l.kind)}">${icon[l.kind] || ''}<span>${escapeHtml(l.text)}${l.sub ? ` <span class="mls-faab-sub">${escapeHtml(l.sub)}</span>` : ''}${l.items ? `<ul class="mls-faab-list">${l.items.map(x => `<li>${escapeHtml(x)}</li>`).join('')}</ul>` : ''}</span></li>`).join('')}</ul>`;
    openSheet({ title: data.title, body, opener: btn, className: 'mls-faab-sheet-host' });
}

// A ranked free agent as a lineup player, with his team and injury from the Sleeper player map.
export function freeAgentPlayer(fa, meta) {
    const m = (meta && meta[fa.cleanName]) || {};
    return { id: m.id || `fa:${fa.cleanName}`, name: fa.name, cleanName: fa.cleanName, pos: fa.pos, team: m.team || null, inj: m.inj || null };
}
