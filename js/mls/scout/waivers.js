// Moved from js/mls/legacy.js (lineup/mls.js before 3A) in refactor chunk 3C: WAIVER WIRE ASSISTANT:
// AUTO-FIND, incl. the Scan Pasted List controls, and autoFindWaiverUpgrades (which sat after
// ALL-LEAGUES PLAYER SEARCH).
import { playerNameHTML } from '../../shared/ui/playerCard.js';
import { getSleeperPlayerMap } from '../../shared/api/sleeper.js';
import { buildRankDisplayIndex, checkAgainstLineup, compareForScan, findFreeAgents, FLEX_POSITIONS, matchesPosFilter, upgradeGap } from './waiverScanner.js';
import { escapeHtml } from '../../shared/html.js';
import { FANTASY_POSITIONS, RANKING_TYPE_CONFIG, fantasyPosition, slotDisplayName, tierTag } from '../constants.js';
import { State } from '../state.js';
import { getActiveLeague, getShortInjuryStatus, isConnectionError, isUnavailableThisWeek, lineupWeek, rankingIndex } from '../helpers.js';
import { cannotStartFor, getByeBadgeHTML, getGameInfoHTML, getLineupProjection, hasKickedOff, kickoffFreeze } from '../lineup/gameInfo.js';
import { getSoSBadgeHTML } from '../sos.js';
import { rankedOpponentBadgeHTML, weeklyOpponentInfo } from '../opponent.js';
import { runScout } from './engine.js';
import { isFullyMappedLeague } from './allLeaguesSearch.js';
import { activeSeasonRankings, ensureLineupForThisWeek, optimizeLineup } from '../main.js';
import { isDraftPickName } from '../trade/valueCurve.js';
import { KEYS } from '../../shared/storage/keys.js';
import { saveSetting } from '../save.js';
import { normalizeName } from '../../shared/names.js';
import { isPreferredSleeperEntry } from '../players.js';
import { formatUnmatchedNames } from '../../shared/rankings/uploadPreview.js';
import { BID_DOWN_ICON, BID_UP_ICON, faabBidMarkup, scoutPillMarkup, tierGapMarkup, waiverChipMarkup } from '../badges.js';
import { bidLabel, bidTitle, bidWhere } from './faab.js';
import { openSheet } from '../../shared/ui/sheet.js';
import { isWeekOver, shortWhen, waiverStatus, waiverStatusText } from './waiverStatus.js';
import { recentDropsFor } from './recentDrops.js';
import { faabBidsFor, isFaabLeague, suggestBidFor } from './faabHistory.js';
import { maybeShowFaabHint } from './faabSettings.js';
import { hasSeasonSlot, seasonSetFor } from '../rankings/season.js';
import { dropPicksFor } from './dropPicks.js';
import { protectedText } from './droppable.js';

    // --- WAIVER WIRE ASSISTANT: AUTO-FIND ---
    // One scanner, two lenses, picked with the "Compare Against" toggle:
    //   Starting Lineup -- which available players would crack your lineup THIS week, and who
    //                      they'd replace. Adds each free agent to your current starters and
    //                      re-runs the optimizer's own slotting (see checkAgainstLineup in
    //                      scout/waiverScanner.js), so a WR pickup that bumps your FLEX RB says so.
    //   Whole Roster    -- which available players rank ahead of your weakest rostered player
    //                      at the position (the drop candidate). This is the original Auto-Find
    //                      Upgrades behavior, now run against one chosen rankings set.
    // Scan order is the person's choice (Weekly or ROS rank). The lineup check itself always
    // uses the same rankings the optimizer does (Weekly when loaded, else ROS) so the two can
    // never disagree. Every card carries the "Would Start" pill regardless of lens, and the
    // same context also powers the Scan Pasted List path (see runScout's waiver branch).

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

    const WAIVER_SCAN_POSITIONS = ['QB', 'RB', 'WR', 'TE', 'K', 'DEF'];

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

    // The Waiver Wire Assistant's "Rank By" choice, resolved against what's actually loaded:
    // the person's pick, or the other set (with a note saying so) when the picked one hasn't
    // been uploaded. Returns null only when neither set exists. Shared by Auto-Find and Scan
    // Pasted List so the two can't drift apart on which rankings a card is built from -- the
    // pasted list used to ignore Rank By entirely and always show Weekly-led cards.
    //
    // In-Season Rank (improvements S23): this season's rankings (rankings/season.js), a dynasty league's
    // In-Season set. It's ROS-shaped (an Overall, no FLEX list), so basis stays 'ros' and `season` marks it;
    // a league without an In-Season set reads its ROS rankings for it, and says ROS.
    // The ROS-shaped choice's name: "In-Season", "Dynasty" (a dynasty or keeper league's ROS slot), or "ROS".
    function rosName(season) {
        if (season) return 'In-Season';
        return hasSeasonSlot(getActiveLeague()) ? 'Dynasty' : 'ROS';
    }

    export function resolveWaiverBasis() {
        const picked = State.waiverScanSettings.basis;
        const wanted = picked === 'ros' || picked === 'season' ? 'ros' : 'weekly';
        const seasonSet = picked === 'season' ? seasonSetFor(getActiveLeague(), State.rankingSets.ros) : null;
        const setFor = (b) => (b === 'ros' ? (seasonSet ? seasonSet.data : State.rosRankings) : State.weeklyRankings);
        let basis = wanted, rankings = setFor(wanted), note = '';
        if (rankings.length === 0) {
            const other = wanted === 'ros' ? 'weekly' : 'ros';
            if (setFor(other).length === 0) return null;
            note = wanted === 'ros'
                ? `No ${rosName(!!seasonSet)} rankings loaded for this league - using Weekly rank instead.`
                : `No Weekly rankings loaded for this league - using ${rosName(!!seasonSet)} rank instead.`;
            basis = other;
            rankings = setFor(other);
        }
        const season = basis === 'ros' && !!seasonSet;
        const byName = {};
        rankings.forEach(r => { byName[r.cleanName] = r; });
        const name = basis === 'ros' ? rosName(season) : 'Weekly';
        return {
            basis, rankings, byName, note, season,
            label: basis === 'ros' ? name : 'Wk',
            name
        };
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

    // rosterBenchmark's `weekly` argument: only when the scan reads Weekly rankings (a ROS scan already is the ROS rank).
    function weeklyFallback(ctx) {
        return ctx.scan && ctx.scan.basis === 'weekly' ? { rosByName: ctx.rosByName, byeWeek: ctx.byeWeek } : null;
    }

    // Why a benchmark player's rank reads as it does, when he isn't in the Weekly set: "On bye: ranked by ROS".
    function missingFromWeeklyNote(p) {
        if (p.rankedBy === 'ROS') return p.onBye ? 'On bye: ranked by ROS' : 'Not ranked this week: ranked by ROS';
        return p.onBye ? 'On bye: not in this week\'s rankings' : '';
    }

    const INACTIVE_STATUSES = ['IR', 'OUT', 'PUP', 'NFI', 'SUS', 'DNR'];
    // Why a rostered player isn't on your active roster ('taxi', or his short injury status), or null.
    function notOnActiveRoster(p) {
        if (p.isTaxi) return 'taxi';
        return INACTIVE_STATUSES.includes(p.inj) ? p.inj : null;
    }

    // "A.J. Brown (taxi), Garrett Wilson (OUT)" for rosterBenchmark's skipped list.
    export function skippedPlayersText(skipped) {
        return (skipped || []).map(s => `${playerNameHTML(s)} (${escapeHtml(s.why)})`).join(', ');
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

    // A league's saved starting lineup (State.manualStartersMap, written by the optimizer and by
    // swaps) as checkAgainstLineup's [{ slotType, player }]; [] when it has none yet.
    function savedStarters(leagueId) {
        return (State.manualStartersMap[leagueId] || [])
            .map(st => ({ slotType: st.slot.replace(/[0-9]/g, ''), player: st.player }));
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

    // A ranked free agent as a lineup player, with his team and injury from the Sleeper player map.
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

    // The one-time "Turn on" toast for suggested FAAB bids (S35, round 6), after Auto-Find or Check a List: in a synced FAAB
    // league, when the results show a player on waivers. rerun: the scan again, so the bids appear once they're on.
    export function offerFaabHint(league, outputEl, rerun) {
        lastWaiverScan = { outputEl, rerun, marker: outputEl ? outputEl.firstElementChild : null };
        if (!isFullyMappedLeague(league)) return;
        maybeShowFaabHint({ faabLeague: isFaabLeague(league), anyWaivers: !!(outputEl && outputEl.querySelector('.mls-wv-chip.is-w')), onEnable: rerun });
    }

    // The last Auto-Find or Check a List (S35, round 8), so turning bids on or off, or changing their style, redraws
    // results already on screen (the Dashboard redraws at once; these used to wait for the next scan).
    let lastWaiverScan = null;
    export function rerunWaiverScanForFaab() {
        const last = lastWaiverScan;
        if (!last || !last.outputEl || !last.outputEl.isConnected) return;
        // Only while that scan's results are still the ones shown (another mode can write to the same box).
        if (!last.marker || !last.outputEl.contains(last.marker)) return;
        last.rerun();
    }

    // The bid's own line under a card's verdict (S35).
    export const wrapBid = (html) => (html ? `<div class="mls-scan-bid">${html}</div>` : '');

    export function freeAgentPlayer(fa, meta) {
        const m = (meta && meta[fa.cleanName]) || {};
        return { id: m.id || `fa:${fa.cleanName}`, name: fa.name, cleanName: fa.cleanName, pos: fa.pos, team: m.team || null, inj: m.inj || null };
    }

    // Everything a waiver card needs, built once per scan: positions/teams/injuries from Sleeper,
    // display ranks for both rankings sets, your current starters, and an evaluate(fa) that runs
    // the lineup check. lineupReady is false when no starting lineup could be built -- callers
    // still render ranks, just without a verdict. `scan` is the resolved Rank By basis (see
    // resolveWaiverBasis), which decides which rankings lead each card's rank line.
    export async function buildWaiverContext(league) {
        let meta = {};
        // This league's recent drops, for Free agent or Waivers (improvements S34); {} for a league without them.
        // And a FAAB league's bid history (improvements S35), for the suggested bid; a failure only leaves the bid out.
        const mapped = isFullyMappedLeague(league) ? [league] : [];
        await ensureLineupForThisWeek();
        const [metaResult, dropsResult] = await Promise.allSettled([getSleeperMetaByName(), recentDropsFor(mapped, State.currentNflWeek), faabBidsFor(mapped, State.currentNflWeek)]);
        if (metaResult.status === 'fulfilled') meta = metaResult.value;
        else console.warn('Waiver scan: Sleeper player map unavailable, falling back to league/market positions.', metaResult.reason);
        const drops = dropsResult.status === 'fulfilled' ? dropsResult.value[league.leagueId] || null : null;
        // Free agent or waivers for an unrostered player: null when the app can't tell (no chip then).
        const waiverStatusOf = (cleanName) => {
            const m = meta[cleanName];
            const kickoffs = State.gameTimesFetchedForWeek === State.currentNflWeek ? State.gameTimesByTeam : null;
            return isFullyMappedLeague(league) ? waiverStatus({ cleanName, team: m ? m.team : null }, league.waivers, drops, kickoffs, Date.now()) : null;
        };

        const getPos = makeLeagueGetPos(league, meta);

        const checkIsWeekly = State.weeklyRankings.length > 0;
        // The optimizer's own choice: Weekly, else this season's rankings (improvements S23).
        const seasonRankings = activeSeasonRankings();
        const checkRankings = checkIsWeekly ? State.weeklyRankings : seasonRankings;
        const checkByName = {};
        checkRankings.forEach(r => { checkByName[r.cleanName] = r; });
        const rosByName = {};
        State.rosRankings.forEach(r => { rosByName[r.cleanName] = r; });
        const wkDisplay = buildRankDisplayIndex(State.weeklyRankings, getPos);
        const rosDisplay = buildRankDisplayIndex(State.rosRankings, getPos);
        const seasonDisplay = seasonRankings === State.rosRankings ? rosDisplay : buildRankDisplayIndex(seasonRankings, getPos);

        if (!State.manualStartersMap[State.activeLeagueId]) optimizeLineup(false);
        const currentStarters = savedStarters(State.activeLeagueId);
        const lineupReady = currentStarters.length > 0 && checkRankings.length > 0;
        // Tuesday (round 4): once the week's games are over, Would Start is about next week, so kickoffs don't count.
        const kickoffsNow = State.gameTimesFetchedForWeek === State.currentNflWeek ? State.gameTimesByTeam : null;
        const weekOver = isWeekOver(kickoffsNow, Date.now());
        const deps = lineupCheckDeps(State.activeLeagueId, checkByName, { weekOver });

        // Cheap "his game already kicked off" test -- no lineup simulation needed, so the scan
        // can filter these out before applying the Show Top limit rather than after.
        const hasPlayed = (fa) => {
            const m = meta[fa.cleanName];
            return !weekOver && !!(m && m.team && hasKickedOff({ team: m.team }));
        };

        const evaluate = (fa) => {
            const player = freeAgentPlayer(fa, meta);
            let verdict = null;
            if (!player.team && meta[fa.cleanName]) verdict = { status: 'noTeam' };
            else if (!weekOver && hasKickedOff(player)) verdict = { status: 'kickedOff' };
            else if (lineupReady) {
                // On waivers, and his game is before the claim runs (improvements S34, round 2): he can't start for you
                // this week, whatever the lineup check would say, so it agrees with the Dashboard's Best available.
                const wst = waiverStatusOf(fa.cleanName);
                if (wst && wst.tooLateThisWeek) verdict = { status: 'tooLate', clearsAt: wst.clearsAt };
            }
            if (!verdict && lineupReady) verdict = checkAgainstLineup(player, currentStarters, deps);
            return { fa, player, verdict };
        };

        const scan = resolveWaiverBasis();
        const scanDisplay = scan && scan.basis === 'ros' ? (scan.season ? buildRankDisplayIndex(scan.rankings, getPos) : rosDisplay) : wkDisplay;

        // A suggested FAAB bid for a player on waivers who can still help this week (improvements S35), matched by his
        // Rank By position rank; raised when the lineup check says he'd start or fills an empty spot. '' otherwise.
        const bidHTML = (cleanName, pos, verdict, name = '') => {
            const st = waiverStatusOf(cleanName);
            if (!st || st.status !== 'waivers' || st.tooLateThisWeek) return '';
            const posRankOf = (c) => (scanDisplay[c] && scanDisplay[c].posRank) || null;
            // Would Start raises it; any other verdict (Bench, Out, Bye, ...) makes him a stash and halves it (round 2).
            const need = !verdict ? null : verdict.status === 'starts' ? (verdict.displaced ? 'starts' : 'empty') : 'bench';
            const over = need === 'starts' ? verdict.displaced.name : null;
            return faabBidHTML(suggestBidFor(league, { pos, posRank: posRankOf(cleanName), need, over }, posRankOf, State.currentNflWeek), { long: true, name, league: league.name });
        };

        // *Cross: which number a cross-position head-to-head (FLEX slot, WR vs RB) is shown in.
        // Weekly files carry a FLEX list, so 'flex'; ROS files carry Overall instead, so
        // 'overall' -- "ROS flex" isn't a number any ROS source actually publishes.
        return {
            league, meta, getPos, evaluate, hasPlayed, lineupReady, checkIsWeekly, waiverStatusOf, bidHTML,
            // The week the verdicts are about: next week's byes once this week's games are over (improvements S52).
            weekOver, byeWeek: lineupWeek(weekOver),
            checkLabel: checkIsWeekly ? 'Wk' : seasonRankings === State.rosRankings ? rosName(false) : 'In-Season',
            // The same, written out for the notes ("using In-Season ranks"; S23, round 5).
            checkName: checkIsWeekly ? 'Weekly' : seasonRankings === State.rosRankings ? rosName(false) : 'In-Season',
            checkDisplay: checkIsWeekly ? wkDisplay : seasonDisplay,
            checkCross: checkIsWeekly ? 'flex' : 'overall',
            wkDisplay, rosDisplay, rosByName,
            scan,
            scanDisplay,
            scanCross: scan && scan.basis === 'ros' ? 'overall' : 'flex'
        };
    }

    // What a file actually leaves the app to infer -- and whether that's worth saying at all,
    // which depends on the rankings type:
    //   ROS exports normally carry an Overall rank and a Positional rank, and no FLEX list. A
    //     derived FLEX rank there is the expected shape, not a problem, so it isn't flagged --
    //     and telling someone to "upload a FLEX file" for ROS would be bad advice.
    //   Weekly exports normally DO carry a FLEX list (that's the sheet FLEX starts come from),
    //     so a missing one there is worth mentioning.
    // A missing positional rank column is worth mentioning either way. Returns null when there's
    // nothing notable, so callers show no notice at all.
    export function derivedRanksWording(derivedPos, derivedFlex, isWeekly) {
        const flexNotable = !!isWeekly && derivedFlex;
        if (!derivedPos && !flexNotable) return null;

        const typeName = isWeekly ? 'Weekly' : 'ROS';
        if (derivedPos && flexNotable) return {
            title: 'Position and FLEX ranks will be derived',
            short: 'position ranks (WR1, RB2, …) or FLEX ranks',
            detail: `This file is one overall list with no positional rank column and no FLEX list, so both are derived from its order - positions by ordering each position group, FLEX by ordering RB/WR/TE. ${typeName} exports usually include both; re-exporting with a "Pos rank" column and a FLEX list (or uploading per-position files) would use your source's own numbers.`
        };
        if (derivedPos) return {
            title: 'Position ranks will be derived',
            short: 'position ranks (WR1, RB2, …)',
            detail: `This file has no positional rank column, so position ranks are derived by ordering each position group by overall rank. ${typeName} exports usually include one; re-exporting with a "Pos rank" column, or uploading per-position files, would use your source's own numbers.`
        };
        return {
            title: 'FLEX ranks will be derived',
            short: 'FLEX ranks',
            detail: 'Position ranks come straight from this file\'s own positional rank column. It has no FLEX list, though, so FLEX ranks are derived by ordering your RB/WR/TE by overall rank. Weekly exports usually include a FLEX list; if yours does, re-export with it (or upload it as the FLEX file in per-position mode) to use your source\'s numbers.'
        };
    }

    // "Weekly rankings" -- or 'Weekly rankings ("Borischen Wk 2")' when this league has a saved
    // named set assigned, since someone juggling several sets needs to know WHICH file a notice
    // is about, not just whether it was the weekly or ROS one.
    function seasonSetLabel() {
        const set = seasonSetFor(getActiveLeague(), State.rankingSets.ros);
        return set && set.name ? `In-Season rankings ("${escapeHtml(set.name)}")` : 'In-Season rankings';
    }

    function rankingSetLabel(type) {
        const cfg = RANKING_TYPE_CONFIG[type];
        const league = getActiveLeague();
        const setId = league ? league[cfg.leagueSetIdKey] : null;
        const set = setId ? State.rankingSets[cfg.setsKey].find(x => x.id === setId) : null;
        // A dynasty or keeper league's ROS slot is its dynasty set (improvements S23).
        const base = type === 'ros' && hasSeasonSlot(league) ? 'dynasty rankings' : `${cfg.label} rankings`;
        return set && set.name ? `${base} ("${escapeHtml(set.name)}")` : base;
    }

    // Which names in a just-parsed rankings file don't correspond to any Sleeper player. Every
    // cross-reference in this app (roster, lineup, waivers) matches on normalized name, so an
    // unmatched name means that player silently stays unranked everywhere -- worth surfacing at
    // upload time, while the file is still easy to fix. Draft picks are excluded (dynasty files
    // legitimately list them and they're not Sleeper players). Returns an empty list if the
    // player map can't be fetched, so this never blocks or fails an upload.
    // Also reports whether this file's Pos/Flex ranks will have to be derived (see
    // buildRankDisplayIndex) -- both answers come off the same player-map fetch, and both are
    // things worth knowing while the file is still easy to re-export.
    export async function analyzeRankingsFile(parsedData) {
        let meta;
        try {
            meta = await getSleeperMetaByName();
        } catch (e) {
            return { names: [], total: 0, checked: false, derivedPos: false, derivedFlex: false };
        }
        const league = getActiveLeague();
        const posMap = (league && league.globalPosMap) || {};
        const names = [];
        (parsedData || []).forEach(p => {
            if (!p || !p.cleanName || isDraftPickName(p.name)) return;
            if (meta[p.cleanName] || posMap[p.cleanName]) return;
            names.push(p.name);
        });

        const getPos = (clean) => posMap[clean] || (meta[clean] ? meta[clean].pos : 'UNK');
        const display = Object.values(buildRankDisplayIndex(parsedData, getPos));
        return {
            names, total: names.length, checked: true,
            derivedPos: display.some(d => d.posDerived),
            derivedFlex: display.some(d => d.flexDerived)
        };
    }

    function waiverRankHTML(val, tier, prefix = '#') {
        return (val === null || val === undefined)
            ? `<strong class="mls-muted-rank">UR</strong>`
            : `<strong>${prefix}${val}</strong>${tierTag(tier)}`;
    }

    // The rank line every waiver card shows, led by whichever set Rank By resolved to:
    //   Weekly -- Wk pos / Wk flex / ROS overall (ROS kept as rest-of-season context).
    //   ROS    -- ROS pos / ROS overall, the two numbers ROS sources actually publish (no
    //             FLEX list -- the parser stores Overall in flexRank for those files, which is
    //             why "ROS flex" isn't shown). Overall is shown for every position, QBs
    //             included, since the overall list covers them. Weekly numbers are left off:
    //             with ROS picked they read as the basis. The Starting Lineup verdict line
    //             below still cites its Wk numbers, since that check is a this-week question
    //             (see buildWaiverContext's checkRankings).
    // Wk flex only for RB/WR/TE.
    export function waiverRanksRowHTML(ctx, cleanName, pos) {
        const wk = ctx.wkDisplay[cleanName] || {};
        const ros = ctx.rosDisplay[cleanName] || {};
        const rosRaw = ctx.rosByName[cleanName];
        const isFlexPos = FLEX_POSITIONS.includes(pos);

        if (ctx.scan && ctx.scan.basis === 'ros') {
            // In-Season Rank (S23) reads the In-Season set's numbers the same way.
            const d = ctx.scan.season ? (ctx.scanDisplay[cleanName] || {}) : ros;
            const raw = ctx.scan.season ? ctx.scan.byName[cleanName] : rosRaw;
            const lbl = ctx.scan.label;
            const rosPos = d.posRank ? `<strong class="mls-stat-green">${escapeHtml(pos)}${d.posRank}</strong>${tierTag(d.posTier)}` : `<strong class="mls-muted-rank">UR</strong>`;
            return `<div class="mls-meta-row mls-scan-ranks"><span>${lbl} pos: ${rosPos}</span><span>${lbl} overall: ${waiverRankHTML(raw ? raw.rank : null, raw ? raw.tier : null)}</span></div>`;
        }

        const rosCell = rosRaw
            ? `<span>ROS: <strong class="mls-stat-green">#${rosRaw.rank}</strong>${tierTag(rosRaw.tier)}${ros.posRank ? ` <span class="mls-rank-sep">&middot;</span> ${escapeHtml(pos)}${ros.posRank}` : ''}</span>`
            : `<span>ROS: <strong class="mls-muted-rank">UR</strong></span>`;
        const flexCell = isFlexPos ? `<span>Wk flex: ${waiverRankHTML(wk.flexRank, wk.flexTier)}</span>` : '';
        const wkPos = wk.posRank ? `<strong class="mls-stat-blue">${escapeHtml(pos)}${wk.posRank}</strong>${tierTag(wk.posTier)}` : `<strong class="mls-muted-rank">UR</strong>`;
        return `<div class="mls-meta-row mls-scan-ranks"><span>Wk pos: ${wkPos}</span>${flexCell}${rosCell}</div>`;
    }

    // Whole Roster verdict for ONE player off a pasted list -- the per-card version of what
    // Auto-Find's renderRosterGroup does for a whole group. Group follows Auto-Find's Position
    // setting: FLEX compares RB/WR/TE against your weakest FLEX-eligible player; anything else
    // (a single position, All, or a QB/K/DEF under FLEX) compares within the player's own
    // position, the same way All groups them. Returns { line, upgrade }.
    export function pastedRosterVerdict(ctx, player) {
        const filter = (State.waiverScanSettings.pos === 'FLEX' && FLEX_POSITIONS.includes(player.pos)) ? 'FLEX' : player.pos;
        const groupLabel = filter;
        const { bench, skipped } = rosterBenchmark(ctx.league, ctx.getPos, ctx.scan.byName, filter, weeklyFallback(ctx));
        if (!bench) {
            const line = skipped.length
                ? `You have no active ${groupLabel} on your roster to compare against (not counted: ${skipped.map(x => `${playerNameHTML(x)}, ${escapeHtml(x.why)}`).join('; ')}).`
                : `You have no ${groupLabel} on your roster to compare against.`;
            return { line, upgrade: false };
        }
        const faRanks = ctx.scan.byName[player.cleanName] || {};
        const faRos = ctx.rosByName[player.cleanName];
        // A drop candidate judged by ROS (F30) is never beaten by someone ranked lower ROS than he is.
        const rosOk = bench.rankedBy !== 'ROS' || (faRos && faRos.rank < bench.rosRank);
        const ahead = rosOk && compareForScan({ pos: player.pos, rank: faRanks.rank, posRank: faRanks.posRank, flexRank: faRanks.flexRank }, bench, filter) < 0;
        const basis = filter === 'FLEX' ? 'flex' : 'pos';
        // Upgrade means a better tier when both are tiered (improvements S8, round 4): see isTierUpgrade.
        // It also decides Check a List's sort order (scout/engine.js puts upgrades first).
        const upgrade = ahead && isTierUpgrade(player, bench, ctx.scanDisplay, basis, ctx.scanCross);
        const line = waiverCompareLine(player, bench, `weakest ${groupLabel}`, upgrade ? 'Upgrade over' : ahead ? 'Ranked ahead of' : "Doesn't pass",
            ctx.scanDisplay, ctx.scan.label, basis, ctx.scanCross);
        return { line, upgrade };
    }

    // Last name only, for labelling the two numbers in a comparison line ("Dobbins #58, Evans
    // #20"). Drops generational suffixes so "Chris Godwin Jr." reads as "Godwin", and falls back
    // to the whole string for single-word names (team defenses come through as "Broncos").
    function shortPlayerName(full) {
        const parts = String(full || '').trim().split(/\s+/).filter(t => !/^(jr|sr|ii|iii|iv|v)\.?$/i.test(t));
        return escapeHtml(parts.length > 1 ? parts[parts.length - 1] : (parts[0] || String(full || '')));
    }

    // The tier that belongs to a display rank field (buildRankDisplayIndex): Overall's list tier, the
    // FLEX list's, or the position list's. A derived rank has no tier of its own (null), so it shows none.
    const DISPLAY_TIER_FIELD = { rank: 'tier', flexRank: 'flexTier', posRank: 'posTier' };

    // " · 1 tier up" / " · same tier" / " · 2 tiers down" after a verdict (improvements S8, round 2, owner's
    // choice): the free agent's tier against his, from the same list as the numbers under it, said in
    // words so a tier jump reads at a glance. Display only: the verdict itself doesn't change. "" unless
    // both are tiered.
    // " T13" inside a parenthesis that's already open ("not in flex list (WR69 T13)"), the same tier span
    // without tierTag's own parentheses. "" without a tier.
    const plainTier = (tier) => isTiered(tier) ? ` <span class="mls-tier" title="Tier ${tier}">T${tier}</span>` : '';

    function tierGapHTML(faTier, otherTier) {
        if (!isTiered(faTier) || !isTiered(otherTier)) return '';
        const n = Math.abs(otherTier - faTier);
        const text = n === 0 ? 'same tier' : `${n} tier${n === 1 ? '' : 's'} ${faTier < otherTier ? 'up' : 'down'}`;
        const cls = n === 0 ? 'is-same' : faTier < otherTier ? 'is-up' : 'is-down';
        return ` ${tierGapMarkup(cls, text, `Tier ${faTier} against tier ${otherTier}`)}`;
    }

    // Which number a comparison shows (and so which tiers it reads): Flex/Overall for a cross-position
    // or flex-slot head-to-head, else position. See waiverCompareLine for basis and crossKind.
    function comparedTiers(faPlayer, other, slotType, display, basis, crossKind) {
        const bothFlex = FLEX_POSITIONS.includes(faPlayer.pos) && FLEX_POSITIONS.includes(other.pos);
        const useFlex = basis === 'flex' ? bothFlex
            : basis === 'pos' ? false
            : bothFlex && (['FLEX', 'SFLEX', 'WRRB', 'WRTE'].includes(slotType) || faPlayer.pos !== other.pos);
        const crossField = crossKind === 'overall' ? 'rank' : 'flexRank';
        const faD = display[faPlayer.cleanName] || {};
        const oD = display[other.cleanName] || {};
        // A tier only beside the number it belongs to (improvements F8): a player with no number in the list
        // shown has no tier in it either, so no tier gap is ever drawn between two different lists.
        const tierOf = (d) => {
            const field = useFlex ? crossField : 'posRank';
            return d[field] ? d[DISPLAY_TIER_FIELD[field]] : null;
        };
        return { useFlex, crossField, faD, oD, faTier: tierOf(faD), oTier: tierOf(oD) };
    }

    // What "upgrade" means across Lineup Strategist (improvements S8, rounds 4 and 5, owner's choices):
    // the Dashboard's rule, upgradeGap (waiverScanner.js), on the numbers the line shows. For a free agent
    // already ranked ahead of your player: a better tier when both are tiered, else at least
    // UPGRADE_MIN_GAP (3) spots better; your unranked player loses to any ranked free agent. Anyone else
    // ranked ahead reads "Ranked ahead of" and isn't counted.
    const isTiered = (t) => Number.isFinite(t) && t > 0;
    function isTierUpgrade(faPlayer, other, display, basis, crossKind) {
        const { useFlex, crossField, faD, oD, faTier, oTier } = comparedTiers(faPlayer, other, null, display, basis, crossKind);
        const field = useFlex ? crossField : 'posRank';
        if (!oD[field]) return true;
        return upgradeGap({ faRank: faD[field], faTier, benchRank: oD[field], benchTier: oTier }) !== null;
    }

    // "Replaces Mike Evans (your FLEX) -- Wk flex: Dobbins #58, Evans #20". Both numbers carry
    // the name they belong to: an earlier "#58 vs #20" left it to the reader to work out which
    // rank was whose, and the starter's number reads as the free agent's at a glance.
    // basis: 'flex' | 'pos' | 'auto'. Auto picks the number that actually decides that
    // head-to-head: FLEX/SFLEX battles between flex-eligible players are decided by Flex rank;
    // same-position slots (and QB vs QB) by position rank.
    // crossKind: which number stands in for a cross-position head-to-head -- 'flex' (Weekly
    // files, which carry a FLEX list) or 'overall' (ROS files, which carry Overall instead).
    // Only the label and the number shown change; the verdict itself was already decided by
    // the caller, and ordering RB/WR/TE by Overall is the same order the FLEX comparison uses.
    // The verb is the caller's: "Upgrade over" only for a tier jump (isTierUpgrade).
    // withMatchup: Auto-Find with Rank By Weekly, where the free agent's card shows this week's matchup; then your player's
    // goes beside his name too, so the card compares this week with this week (improvements S31, owner's choice).
    function waiverCompareLine(faPlayer, other, slotType, verb, display, label, basis = 'auto', crossKind = 'flex', withMatchup = false) {
        // Each number carries the tier of the list it came from (improvements S8), like the card's rank
        // row: Overall -> tier, Flex -> flexTier, position -> posTier. Untiered files add nothing.
        const { useFlex, crossField, faD, oD, faTier, oTier } = comparedTiers(faPlayer, other, slotType, display, basis, crossKind);
        const crossName = crossKind === 'overall' ? 'overall' : 'flex';
        // No number in this list: "unranked" only when he's in none of the file's lists. A player with a
        // position rank but no Flex (or Overall) rank reads "not in flex list (WR69 T13)" (improvements F8,
        // owner's choice): it names what decided the FLEX slot and still shows his rank.
        const fmt = (v, pos, tier, d) => (v === null || v === undefined)
            ? (useFlex && d.posRank ? `not in ${crossName} list (${escapeHtml(pos)}${d.posRank}${plainTier(d.posTier)})` : 'unranked')
            : `${useFlex ? `#${v}` : `${escapeHtml(pos)}${v}`}${tierTag(tier)}`;
        const faVal = useFlex ? faD[crossField] : faD.posRank;
        const oVal = useFlex ? oD[crossField] : oD.posRank;
        const slotText = slotType ? ` <span class="mls-nowrap">(your ${slotType === 'SFLEX' ? 'SUPERFLEX' : slotDisplayName(slotType)})</span>` : '';
        // The two ranks go on their own line under the verdict (see .mls-verdict-nums), and each
        // label/name+rank pair is kept unbreakable -- at phone width this line otherwise wrapped
        // mid-phrase ("Wk" on one line, "Flex: Dobbins #58" on the next), which read as garbled.
        const nums = `<span class="mls-nowrap">${label} ${useFlex ? crossName : 'pos'}:</span> `
            + `<span class="mls-nowrap">${shortPlayerName(faPlayer.name)} ${fmt(faVal, faPlayer.pos, faTier, faD)}</span>, `
            + `<span class="mls-nowrap">${shortPlayerName(other.name)} ${fmt(oVal, other.pos, oTier, oD)}</span>`;
        // His SoS badge beside his name (improvements S7), so both schedules sit side by side.
        const matchup = withMatchup ? rankedOpponentBadgeHTML(weeklyOpponentInfo(other), other.pos) : '';
        return `${verb} <strong>${playerNameHTML(other)}</strong>${matchup ? ` ${matchup}` : ''}${getSoSBadgeHTML(other.team, other.pos, WAIVER_SOS_OPTS)}${slotText}${tierGapHTML(faTier, oTier)}<span class="mls-verdict-nums">${nums}</span>`;
    }

    // Pill + one-line explanation for a lineup verdict. Returns a neutral pill when there's no
    // verdict (no lineup yet) so the caller never has to special-case it.
    export function waiverVerdictParts(ctx, { player, verdict }, { withMatchup = false } = {}) {
        if (!verdict) return { pill: '', line: '' };
        const pill = scoutPillMarkup;
        // On bye in the week the check is about (next week from Tuesday, once this week's games are over; S52).
        const onBye = ctx && ctx.byeWeek != null ? isUnavailableThisWeek({ team: player.team }, ctx.byeWeek) : !!getByeBadgeHTML(player.team);
        const byeWhen = ctx && ctx.weekOver ? 'next week' : 'this week';
        switch (verdict.status) {
            case 'starts':
                return {
                    pill: pill('mls-verdict-start', 'Would start'),
                    line: verdict.displaced
                        ? waiverCompareLine(player, verdict.displaced, verdict.displacedSlotType, 'Replaces', ctx.checkDisplay, ctx.checkLabel, 'auto', ctx.checkCross, withMatchup)
                        : 'Fills an empty lineup slot'
                };
            case 'bench':
                return { pill: pill('mls-verdict-bench', 'Bench'), line: waiverCompareLine(player, verdict.bubble, verdict.bubbleSlotType, 'Would need to pass', ctx.checkDisplay, ctx.checkLabel, 'auto', ctx.checkCross, withMatchup) };
            case 'unavailable':
                return { pill: pill('mls-verdict-out', onBye ? 'Bye' : 'Out'), line: onBye ? `On bye ${byeWhen} - a stash, not a start.` : `Listed ${escapeHtml(player.inj || 'out')} - can't start ${byeWhen}.` };
            case 'kickedOff':
                return { pill: pill('mls-verdict-out', 'Played'), line: 'His game already kicked off - no help this week.' };
            case 'tooLate':
                return { pill: pill('mls-verdict-out', 'Too late'), line: `On waivers until ${escapeHtml(shortWhen(verdict.clearsAt))}, after his game - no help this week.` };
            case 'locked':
                return { pill: pill('mls-verdict-bench', 'Locked'), line: `Every ${escapeHtml(player.pos)}-eligible lineup spot is locked (manual lock or game started).` };
            case 'noTeam':
                return { pill: pill('mls-verdict-out', 'No team'), line: 'Not on an NFL roster per Sleeper.' };
            default:
                return { pill: pill('mls-verdict-bench', 'No slot'), line: `Your lineup has no ${escapeHtml(player.pos)}-eligible slot.` };
        }
    }

    // The Roster tab's SoS badge (js/mls/sos.js) on Auto-Find's and Check a List's cards and comparison
    // lines (improvements S7; not Top Available, owner's choice in round 3), compact like the injury and
    // bye badges. Display only: SoS never changes a rank, order or verdict. Exported for Check a List
    // (scout/engine.js).
    export const WAIVER_SOS_OPTS = { compact: true };

    // This week's opponent from your Weekly rankings on Auto-Find's cards (improvements S31, js/mls/opponent.js), only
    // when Rank By is Weekly (owner's choice: it can decide a pickup for this week; not in Top Available, which stays a
    // compact list). The player to pass to getGameInfoHTML, or null for the plain scoreboard text.
    function waiverOpponentPlayer(ctx, cleanName, player) {
        if (!ctx || !ctx.scan || ctx.scan.basis !== 'weekly' || !player) return null;
        return { cleanName, pos: player.pos };
    }

    // One auto-find result card. rosterLine (Whole Roster lens) replaces the lineup explanation
    // line; the lineup pill stays either way so "would he start?" is always answered.
    function renderWaiverScanCard(ctx, row, rosterLine = null) {
        const { fa, player, verdict } = row;
        const { pill, line } = waiverVerdictParts(ctx, row, { withMatchup: !!waiverOpponentPlayer(ctx, fa.cleanName, player) });
        const injBadge = player.inj ? `<span class="badge inj-badge">${escapeHtml(player.inj)}</span>` : '';
        const teamText = player.team ? `<span class="mls-opp">${escapeHtml(player.team)}</span>` : '';
        const shownLine = rosterLine || line;
        return `
        <div class="scout-result-card mls-scan-card ${verdict && verdict.status === 'starts' ? 'mls-scan-card-start' : ''}">
            <div class="mls-scan-main">
                <div class="mls-item-name" style="display:flex; align-items:center; gap:0.4rem; flex-wrap:wrap;">
                    <span class="badge pos-badge ${escapeHtml(player.pos)} mls-pos-badge-sizing">${escapeHtml(player.pos)}</span>
                    <span>${playerNameHTML({ name: fa.name, pos: player.pos, team: player.team })}</span>
                    ${teamText}
                </div>
                <div class="mls-player-badges-row">${waiverChipHTML(ctx.waiverStatusOf(fa.cleanName))}${injBadge}${getByeBadgeHTML(player.team)}${getGameInfoHTML(player.team, waiverOpponentPlayer(ctx, fa.cleanName, player))}${getSoSBadgeHTML(player.team, player.pos, WAIVER_SOS_OPTS)}</div>
                ${waiverRanksRowHTML(ctx, fa.cleanName, player.pos)}
                ${shownLine ? `<div class="mls-scan-verdict">${shownLine}</div>` : ''}
                ${ctx.bidHTML ? wrapBid(ctx.bidHTML(fa.cleanName, player.pos, verdict, fa.name)) : ''}
            </div>
            <div class="mls-text-right">${pill}</div>
        </div>`;
    }

    // "compared against your weakest rostered player at each position" -- the second half of
    // the summary sentence above both Auto-Find and Scan Pasted List results.
    export function waiverCompareText(ctx, mode) {
        const weekText = State.currentNflWeek ? `Week ${State.currentNflWeek} ` : '';
        return mode === 'roster'
            ? `compared against your weakest rostered player at each position`
            : `checked against your current ${weekText}starting lineup using ${ctx.checkName || (ctx.checkIsWeekly ? 'Weekly' : 'ROS')} ranks`;
    }

    // Summary notes for rankings files whose Pos/Flex ranks had to be derived. Named per set
    // (Weekly / ROS, plus the saved set's name when there is one): with several sets loaded,
    // "a rankings file you loaded" left it unclear which one to fix.
    export function waiverDerivedNotes(ctx) {
        const derivedNote = (display, type, label = rankingSetLabel(type)) => {
            const vals = Object.values(display);
            const wording = derivedRanksWording(vals.some(d => d.posDerived), vals.some(d => d.flexDerived), type === 'weekly');
            if (!wording) return null;
            return `Your ${label} don't include ${wording.short}, so those were derived from the file's order.`;
        };
        // Ranked by In-Season Rank (improvements S23, round 6): the note is about that set, whose numbers the rows
        // show, not the dynasty set's.
        const rosNote = ctx.scan && ctx.scan.season
            ? derivedNote(ctx.scanDisplay, 'ros', seasonSetLabel())
            : derivedNote(ctx.rosDisplay, 'ros');
        return [derivedNote(ctx.wkDisplay, 'weekly'), rosNote].filter(Boolean);
    }

    export const setWaiverCompare = function(mode) {
        updateWaiverScanSetting('compare', mode === 'roster' ? 'roster' : 'lineup');
    };

    // Flipping scope clears any results already on screen: a single-league scan and an
    // all-leagues search answer different questions, and leaving the old cards up under a
    // toggle that now says something else is the kind of mismatch that gets misread.
    export const setWaiverScope = function(scope) {
        updateWaiverScanSetting('scope', scope === 'all' ? 'all' : 'league');
        const out = document.getElementById('waiverOutput');
        if (out) out.innerHTML = '';
    };

    // Unlike setWaiverScope, switching Buy/Sell re-runs an existing search in place: the
    // question ("where is he?") hasn't changed, only which leagues get flagged, and the whole
    // search is a local read over stored rosters (plus the day-cached player map) -- cheap
    // enough that making someone press Search again would just be friction.
    export const setWaiverIntent = function(intent) {
        updateWaiverScanSetting('intent', intent === 'sell' ? 'sell' : 'buy');
        const input = document.getElementById('waiverInput');
        const out = document.getElementById('waiverOutput');
        if (State.waiverScanSettings.scope === 'all' && input && input.value.trim() !== '' && out && out.innerHTML.trim() !== '') {
            runScout('waiver');
        }
    };

// autoFindWaiverUpgrades: sat after ALL-LEAGUES PLAYER SEARCH (and isConnectionError, now in
// helpers.js) in legacy.js; moved here in refactor chunk 3C.
    export const autoFindWaiverUpgrades = async function(btn) {
        const outputEl = document.getElementById('waiverOutput');
        if (!outputEl) return;
        const s = State.waiverScanSettings;
        const mode = s.compare === 'roster' ? 'roster' : 'lineup';

        let league = getActiveLeague();
        if (!league || !league.globalRosterMap || !league.roster || league.roster.length === 0) {
            outputEl.innerHTML = `<span class="mls-error-text">Sync a Sleeper league on the Dashboard first; Auto-Find needs your league's rosters to know who's available.</span>`;
            return;
        }

        // Scan basis: the person's pick, falling back to the other set (and saying so) if the
        // picked one hasn't been uploaded, rather than refusing to run.
        const scan = resolveWaiverBasis();
        if (!scan) {
            outputEl.innerHTML = `<span class="mls-error-text">Upload Weekly (Lineup tab) or ROS (Roster tab) rankings first.</span>`;
            return;
        }
        const basis = scan.basis;
        const scanRankings = scan.rankings;
        const basisNote = scan.note;
        const basisLabel = scan.label;
        const basisName = scan.name;

        const origText = btn ? btn.innerText : '';
        if (btn) { btn.disabled = true; btn.innerText = 'Scanning…'; }
        outputEl.innerHTML = `<div style="text-align:center; padding: 2rem; color: var(--text-muted);">Scanning the waiver wire…</div>`;

        try {
            const ctx = await buildWaiverContext(league);
            const basisDisplay = ctx.scanDisplay;
            const rosDisplay = ctx.rosDisplay;
            // In a manual / handoff league the scan still works -- it just can't exclude other
            // teams' players, because it never saw them (see isFullyMappedLeague). So the wording
            // says "not on your roster" instead of "available", and a note says to double-check.
            const knowsWholeLeague = isFullyMappedLeague(league);
            const availGroup = (name) => knowsWholeLeague ? `available ${name}` : `${name} outside your roster`;
            const basisByName = scan.byName;

            const posFilter = s.pos || 'FLEX';
            const limit = parseInt(s.limit, 10) || 10;
            const startersOnly = mode === 'lineup' && !!s.startersOnly;

            const { freeAgents, unresolvedCount, unresolvedNames } = findFreeAgents(scanRankings, {
                posFilter, getPos: ctx.getPos,
                isRostered: (clean) => !!league.globalRosterMap[clean],
                isExcluded: (r) => isDraftPickName(r.name)
            });

            // 'ALL' is shown grouped by position rather than as one list: ranks from different
            // positions aren't on the same scale (QB12 isn't "better" than WR20).
            let playedExcluded = 0, allPlayed = false;
            const groups = posFilter === 'ALL'
                ? WAIVER_SCAN_POSITIONS.map(pos => ({ key: pos, filter: pos, items: freeAgents.filter(f => f.pos === pos) }))
                : [{ key: posFilter, filter: posFilter, items: freeAgents }];
            const groupName = (g) => g.filter === 'FLEX' ? 'RB/WR/TE' : g.filter;

            // How many players the scan rankings rank at each position (resolved the same way the
            // free agents are). Lets an empty group say WHY it's empty -- "everyone it ranks is
            // already rostered" vs "this file doesn't rank that position at all" -- instead of
            // disappearing. Before this, All mode silently dropped any position with no
            // available players (a shallow QB list in a deep league, or an RB list whose every
            // name was taken), which read as the position being skipped.
            const rankedAtPos = {};
            scanRankings.forEach(r => {
                if (!r || !r.cleanName || isDraftPickName(r.name)) return;
                const pos = ctx.getPos(r.cleanName);
                if (pos && pos !== 'UNK') rankedAtPos[pos] = (rankedAtPos[pos] || 0) + 1;
            });
            const rankedIn = (g) => WAIVER_SCAN_POSITIONS
                .filter(pos => matchesPosFilter(pos, g.filter))
                .reduce((n, pos) => n + (rankedAtPos[pos] || 0), 0);
            // Shown when a group has no available players at all (not merely none that start
            // or upgrade -- those keep their own wording).
            const noneAvailableText = (g) => {
                const n = rankedIn(g);
                return n > 0
                    ? `Every ${groupName(g)} in your ${basisName} rankings (${n} ranked) is already ${knowsWholeLeague ? 'rostered in this league' : 'on your roster'}.`
                    : `Your ${basisName} rankings don't include any ${groupName(g)}.`;
            };

            const renderLineupGroup = (g) => {
                // This lens answers a this-week question, so a player whose game already kicked
                // off is no help -- he's filtered out BEFORE the Show Top limit, so "top 10"
                // stays ten usable names instead of ten minus whoever already played. The
                // fallback matters late Sunday/Monday: once every game has started, filtering
                // would empty the list, so in that case they're shown anyway and the banner says
                // why. Whole Roster keeps them -- that lens is about rest-of-season roster value,
                // where a player who already played is still a perfectly good add.
                let items = g.items;
                const eligible = items.filter(f => !ctx.hasPlayed(f));
                if (eligible.length > 0) {
                    playedExcluded += items.length - eligible.length;
                    items = eligible;
                } else if (items.length > 0) {
                    allPlayed = true;
                }
                // Evaluate a wider window than we show when filtering to would-starts, so "top 10
                // that would start" doesn't come back empty just because the top 10 all sit.
                const pool = startersOnly ? items.slice(0, Math.max(limit * 5, 50)) : items.slice(0, limit);
                let rows = pool.map(ctx.evaluate);
                if (startersOnly) rows = rows.filter(r => r.verdict && r.verdict.status === 'starts').slice(0, limit);
                const starts = rows.filter(r => r.verdict && r.verdict.status === 'starts').length;
                if (g.items.length === 0) {
                    return { body: `<div class="mls-scan-empty">${noneAvailableText(g)}</div>`, count: 0, countText: 'none available' };
                }
                const body = rows.length
                    ? rows.map(r => renderWaiverScanCard(ctx, r)).join('')
                    : `<div class="mls-scan-empty">${startersOnly ? `No ${availGroup(groupName(g))} would crack your starting lineup this week.` : `No ${availGroup(groupName(g))} found in your ${basisName} rankings.`}</div>`;
                return { body, count: starts, countText: starts > 0 ? `${starts} would start` : 'none would start' };
            };

            // Whole Roster lens: the drop-candidate comparison. Your weakest rostered player in
            // the group (by the same comparator used to order the free agents) is the benchmark;
            // every free agent ranked ahead of him is listed.
            // Who to drop (improvements S54, owner's choice): the drop candidate is the Roster tab's "Drop 1" order within
            // the group (ROS rank, depth, Power Rankings place, upside), not just the lowest rank. Without it, the weakest.
            const drops = dropPicksFor(league);
            const dropOrder = drops ? new Map(drops.picks.map((x, i) => [String(x.player.id), i])) : null;
            const dropWhy = drops ? new Map(drops.picks.map(x => [String(x.player.id), x.verdict])) : null;
            const dropKeep = drops ? new Set(drops.picks.filter(x => x.keep).map(x => String(x.player.id))) : null;
            const renderRosterGroup = (g) => {
                const bm = rosterBenchmark(league, ctx.getPos, basisByName, g.filter, weeklyFallback(ctx), { keepOut: !!drops });
                const { skipped } = bm;
                let { mine, bench } = bm;
                const droppable = dropOrder ? mine.filter(p => dropOrder.has(String(p.id))) : [];
                if (droppable.length) {
                    // Most droppable last, as `mine` is ordered (the rest keep their rank order ahead of them).
                    droppable.sort((a, b) => dropOrder.get(String(b.id)) - dropOrder.get(String(a.id)));
                    mine = [...mine.filter(p => !dropOrder.has(String(p.id))), ...droppable];
                    bench = mine[mine.length - 1];
                }
                const why = bench && dropWhy && dropWhy.get(String(bench.id));
                // Active players the drop order leaves out (you locked him, or on bye with no rank to judge him by).
                const held = drops ? drops.protected.filter(x => mine.some(p => String(p.id) === String(x.player.id))) : [];
                const notSuggested = held.length ? `<div class="mls-scan-benchmark-next">Not suggested: ${escapeHtml(protectedText(held))}.</div>` : '';
                // Grouped by reason when the drop order picks (round 6), as the Roster tab's sheet lists them.
                const notCountedText = drops ? escapeHtml(protectedText(skipped.map(x => ({ player: { name: x.name }, why: x.why })))) : skippedPlayersText(skipped);
                const notCounted = skipped.length ? `<div class="mls-scan-benchmark-next">Not counted: ${notCountedText}.</div>` : '';
                if (!bench) {
                    return { body: `<div class="mls-scan-empty">You have no ${skipped.length ? 'active ' : ''}${groupName(g)} on your roster to compare against.</div>${notCounted}`, count: 0, countText: 'no roster players' };
                }
                const basisKind = g.filter === 'FLEX' ? 'flex' : 'pos';
                // A drop candidate judged by ROS (F30) is never offered for someone ranked lower ROS than he is.
                const rosOk = (fa) => bench.rankedBy !== 'ROS' || (ctx.rosByName[fa.cleanName] && ctx.rosByName[fa.cleanName].rank < bench.rosRank);
                const upgrades = g.items.filter(fa => compareForScan(fa, bench, g.filter) < 0 && rosOk(fa)).slice(0, limit);
                const rankText = (p) => {
                    if (p.rankedBy === 'ROS') {
                        const o = rosDisplay[p.cleanName] || {};
                        return `ROS ${o.posRank ? escapeHtml(p.pos) + o.posRank : '#' + p.rosRank} <span class="mls-rank-sep">&middot;</span> ${missingFromWeeklyNote(p)}`;
                    }
                    const note = missingFromWeeklyNote(p);
                    if (note && !basisDisplay[p.cleanName]) return `unranked by ${basisName} <span class="mls-rank-sep">&middot;</span> ${note}`;
                    const d = basisDisplay[p.cleanName] || {};
                    // Cross-position number: Weekly's FLEX rank, or ROS's Overall (see scanCross).
                    const crossOverall = ctx.scanCross === 'overall';
                    const field = basisKind === 'flex' ? (crossOverall ? 'rank' : 'flexRank') : 'posRank';
                    const v = d[field];
                    // Ranked at his position but not in the Flex (or Overall) list (improvements F8, owner's choice):
                    // "Wk flex: not in list · WR30 · T8", the line's "not in flex list" in the header's form.
                    if (!v && field !== 'posRank' && d.posRank) {
                        const tier = d.posTier;
                        return `<span class="mls-nowrap">${basisLabel} ${crossOverall ? 'overall' : 'flex'}: not in list <span class="mls-rank-sep">&middot;</span> ${escapeHtml(p.pos)}${d.posRank}${isTiered(tier) ? ` <span class="mls-rank-sep">&middot;</span> <span class="mls-tier" title="Tier ${tier}">T${tier}</span>` : ''}</span>`;
                    }
                    if (!v) return `unranked by ${basisName}`;
                    const text = `${basisLabel} ${basisKind === 'flex' ? `${crossOverall ? 'overall' : 'flex'} #${v}` : `${escapeHtml(p.pos)}${v}`}`;
                    // His tier for that number (improvements S8), kept on one line with it: "ROS RB8 · T4"
                    // (round 2: no parentheses inside the line's own). Without a tier the text is as before.
                    const tier = d[DISPLAY_TIER_FIELD[field]];
                    return Number.isFinite(tier) && tier > 0
                        ? `<span class="mls-nowrap">${text} <span class="mls-rank-sep">&middot;</span> <span class="mls-tier" title="Tier ${tier}">T${tier}</span></span>`
                        : text;
                };
                // Each "name (rank)" is one piece that wraps whole (round 2), so a phone never leaves a
                // name at the end of one line and his rank on the next. The comma rides with its piece.
                const nextUpNames = mine.slice(Math.max(0, mine.length - 3), mine.length - 1).reverse();
                const nextUp = nextUpNames.map((p, i) =>
                    `<span class="mls-scan-next-item">${playerNameHTML(p)} (${rankText(p)})${i < nextUpNames.length - 1 ? ',' : ''}</span>`);
                const header = `
                <div class="mls-scan-benchmark">
                    <div class="mls-scan-benchmark-title">${!why ? `Drop candidate (by ${basisName}):` : dropKeep.has(String(bench.id)) ? `If you need a spot at ${groupName(g)}:` : `Drop first at ${groupName(g)}:`}</div>
                    ${why ? '' : `Your weakest ${groupName(g)} is `}<strong>${playerNameHTML(bench)}</strong>${getSoSBadgeHTML(bench.team, bench.pos, WAIVER_SOS_OPTS)} (${rankText(bench)}).
                    ${why ? `<div class="mls-scan-benchmark-why">${escapeHtml(why)}</div>` : ''}
                    ${nextUp.length ? `<div class="mls-scan-benchmark-next">${why ? 'Next drops' : 'Next weakest'}: ${nextUp.join(' ')}</div>` : ''}
                    ${notCounted}${why ? notSuggested : ''}
                    ${upgrades.length ? `<div class="mls-scan-benchmark-lead">Available players ranked ahead of him:</div>`
                        : g.items.length === 0 ? `<div class="mls-scan-benchmark-ok">${noneAvailableText(g)}</div>`
                        : `<div class="mls-scan-benchmark-ok">No ${availGroup(groupName(g))} ranks ahead of him; you're set here by ${basisName}.</div>`}
                </div>`;
                // Everyone ranked ahead is listed, in rank order; only an upgrade by the Dashboard's rule is
                // called (and counted as) one (improvements S8, rounds 4 and 5). The rest read "Ranked ahead
                // of": the same tier, or (without tiers) 1-2 spots ahead.
                let upgradeCount = 0, sameTier = 0, close = 0;
                const cards = upgrades.map(fa => {
                    const row = ctx.evaluate(fa);
                    const isUpgrade = isTierUpgrade(row.player, bench, basisDisplay, basisKind, ctx.scanCross);
                    if (isUpgrade) upgradeCount++;
                    else {
                        const { faTier, oTier } = comparedTiers(row.player, bench, null, basisDisplay, basisKind, ctx.scanCross);
                        if (isTiered(faTier) && isTiered(oTier)) sameTier++; else close++;
                    }
                    const line = waiverCompareLine(row.player, bench, null, isUpgrade ? 'Upgrade over' : 'Ranked ahead of', basisDisplay, basisLabel, basisKind, ctx.scanCross, !!(ctx.scan && ctx.scan.basis === 'weekly'));
                    return renderWaiverScanCard(ctx, row, line);
                }).join('');
                const rest = [sameTier && `${sameTier} same tier`, close && `${close} within 2 spots`].filter(Boolean);
                const countText = upgradeCount || rest.length
                    ? [upgradeCount ? `${upgradeCount} upgrade${upgradeCount === 1 ? '' : 's'}` : 'no upgrades', ...rest].join(' · ')
                    : (g.items.length === 0 ? 'none available' : 'no upgrades');
                return { body: header + cards, count: upgradeCount, countText };
            };

            // All mode keeps every position the rankings file actually ranks, even when none of
            // them are available (that group explains itself -- see noneAvailableText). Only
            // positions the file doesn't rank at all are left out, and the summary names them:
            // ROS exports commonly skip K/DEF, and a K section that just says "not in your
            // rankings" under every scan would be noise.
            const shownGroups = posFilter === 'ALL' ? groups.filter(g => rankedIn(g) > 0) : groups;
            const unrankedPositions = posFilter === 'ALL' ? groups.filter(g => rankedIn(g) === 0).map(g => g.key) : [];
            const rendered = shownGroups
                .map(g => ({ g, ...(mode === 'roster' ? renderRosterGroup(g) : renderLineupGroup(g)) }));

            // Summary: what was scanned, what it was compared against, and any caveats.
            const notes = [];
            if (!knowsWholeLeague) notes.push(`This is a manual league, so the app only knows your own roster. Everyone below is off your roster, but some may be on other teams - check your league before putting in a claim.`);
            if (basisNote) notes.push(basisNote);
            if (mode === 'lineup' && playedExcluded > 0) notes.push(`${playedExcluded} player${playedExcluded === 1 ? "'s game has" : "s' games have"} already kicked off this week, so ${playedExcluded === 1 ? 'he was' : 'they were'} left out; everyone below can still help you this week. Switch to Whole roster to include ${playedExcluded === 1 ? 'him' : 'them'}.`);
            if (mode === 'lineup' && allPlayed) notes.push(`Every available player's game has already kicked off this week, so they're shown anyway - treat these as adds for next week.`);
            if (mode === 'lineup' && !ctx.lineupReady) notes.push(`Couldn't build a starting lineup for this league yet, so there's no Would start check - open the Lineup tab and tap Optimize lineup.`);
            else if (!ctx.checkIsWeekly) notes.push(`No Weekly rankings loaded, so the Would start check uses ${ctx.checkName} ranks (same as the optimizer).`);
            notes.push(...waiverDerivedNotes(ctx));
            if (unrankedPositions.length > 0) {
                const list = unrankedPositions.length === 1 ? unrankedPositions[0] : `${unrankedPositions.slice(0, -1).join(', ')} or ${unrankedPositions[unrankedPositions.length - 1]}`;
                notes.push(`Your ${scan.season ? seasonSetLabel() : rankingSetLabel(basis)} don't rank any ${list}, so ${unrankedPositions.length === 1 ? "that position isn't" : "those positions aren't"} shown.`);
            }
            if (unresolvedCount > 0) notes.push(`${unresolvedCount} ranked name${unresolvedCount === 1 ? '' : 's'} couldn't be matched to a Sleeper player and ${unresolvedCount === 1 ? 'was' : 'were'} left out: ${formatUnmatchedNames(unresolvedNames)} Usually a spelling difference; renaming them in your rankings file to match Sleeper brings them back.`);

            const compareText = mode === 'roster' && drops ? "compared against who you'd drop first at each position" : waiverCompareText(ctx, mode);
            let html = `
            <div class="mls-scan-summary">
                ${knowsWholeLeague ? 'Top available' : 'Top players not on your roster'} in <strong>${escapeHtml(league.name || 'this league')}</strong> by <strong>${basisName} rank</strong>, ${compareText}.
                ${notes.length ? `<ul class="mls-scan-notes">${notes.map(n => `<li>${n}</li>`).join('')}</ul>` : ''}
            </div>`;

            // All mode always gets section headers, even if only one position survives -- the
            // header is what says which position a headerless list would be.
            if (rendered.length > 1 || (posFilter === 'ALL' && rendered.length === 1)) {
                html += rendered.map(({ g, body, count, countText }) => {
                    const sectionId = `waiverScanSection${g.key}`;
                    return `
                    <div class="rankings-card mls-waiver-section expanded" id="${sectionId}">
                        <div class="rankings-card-header mls-waiver-section-header">
                            <h4 class="mls-waiver-section-heading"><button type="button" class="rankings-card-toggle mls-waiver-section-toggle btn-bare" data-action="toggleRankingsCard" data-card="${sectionId}" aria-expanded="true" aria-controls="${sectionId}Body">
                                <span class="mls-waiver-section-title">${g.key} &middot; <span style="color: ${count > 0 ? 'var(--primary-green)' : 'var(--text-muted)'};">${countText}</span></span>
                                <svg class="chevron chevron-flip" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"></polyline></svg>
                            </button></h4>
                        </div>
                        <div class="rankings-card-body mls-waiver-section-body" id="${sectionId}Body">${body}</div>
                    </div>`;
                }).join('');
            } else if (rendered.length === 1) {
                html += rendered[0].body;
            } else {
                html += `<div class="mls-scan-empty">No ${availGroup('players')} found in your ${basisName} rankings.</div>`;
            }

            outputEl.innerHTML = html;
            offerFaabHint(league, outputEl, () => autoFindWaiverUpgrades(btn));
        } catch (err) {
            console.error('Waiver Auto-Find failed:', err);
            // Missing rankings and an unsynced league are already caught with their own
            // messages before this try, and buildWaiverContext swallows a failed Sleeper
            // player-map fetch (it falls back to league/market positions). So what actually
            // lands here is almost always saved league data in a shape the scan doesn't expect
            // -- typically a league last synced by an older version of the app -- and a fresh
            // sync is the one thing the person can do about it. The connection branch is
            // defensive: nothing inside the try hits the network today, but a future fetch
            // added to buildWaiverContext shouldn't be misreported as stale data.
            const leagueName = escapeHtml(league.name || 'this league');
            outputEl.innerHTML = isConnectionError(err)
                ? `<span class="mls-error-text">Couldn't reach Sleeper to finish the waiver scan for ${leagueName}. Check your connection and tap Auto-Find again.</span>`
                : `<span class="mls-error-text">Couldn't finish the waiver scan for ${leagueName} - its saved roster data may be out of date. Tap Sync and optimize on the Dashboard, then run Auto-Find again.</span>`;
        } finally {
            if (btn) { btn.disabled = false; btn.innerText = origText; }
        }
    };
