// Moved from js/mds.js in refactor chunk 2A:
// SLEEPER & MANUAL DRAFT CREATION LOGIC, the session cache for
// Sleeper's draft metadata, and the live-sync status pill and toggle.
import { keepOpenPool, savePlayerPool } from './storage.js';
import { saveEntries } from './save.js';
import { KEYS } from '../shared/storage/keys.js';
import { clearFieldError, showFieldError } from '../shared/ui/fieldError.js';
import { State, getActiveDraft, listMeta, refreshDraftDropdown, saveActiveDraftState, saveAndRenderDraftState, switchDraftProfile } from './state.js';
import { getByeWeek } from '../shared/data/byes.js';
import { fillOrderToggles, initSettingsUI, saveSettings, saveSleeperLogin } from './settings.js';
import { renderBoard } from './tracker.js';
import { findUserRoster, getSleeperDraft, getSleeperDraftPicks, getSleeperDraftTradedPicks, getSleeperLeague, getSleeperLeagueRosters, getSleeperLeagueUsers, getSleeperUser } from '../shared/api/sleeper.js';
import { normalizeName } from '../shared/names.js';
import { isLinearDraft, tradedPickSlots } from '../shared/draftOrder.js';
import { forgetRookieTeam } from './rookieTeamView.js';
import { auctionBudgets } from './auction.js';
import { flashButton } from '../shared/ui/flashButton.js';
import { isSleeperDraft, isDraftOver, picksAreFull } from './cardFacts.js';
import { DYNASTY, isRookieDraft } from './draftRows.js';
import { checkClock, clearClockAlert, hiddenEvery, isAwaitingStart, renderClockAlerts } from './clockAlerts.js';
import { startHiddenTimer, stopHiddenTimer } from './hiddenTimer.js';
import { placeTips, tips } from './tips.js';
import { showToast } from '../shared/ui/toast.js';
import { loadingShape } from '../shared/ui/statusFeedback.js';
import { goToSetupStep, showSetupForms } from './setupGuide.js';
import { closeDraftForm } from './draftsCard.js';

    // --- SLEEPER & MANUAL DRAFT CREATION LOGIC ---
    export const createManualDraft = function() {
        const nameInput = document.getElementById('newDraftName');
        const nickname = nameInput ? nameInput.value.trim() : "";
        const draftName = nickname || `Manual draft (${new Date().toLocaleDateString()})`;

        const getVal = id => document.getElementById(id)?.value.trim() || "";
        const getCheck = id => document.getElementById(id)?.checked || false;
        let newId = 'manual_' + Date.now();
        // The form shows the open draft's settings. A Sleeper draft's own rounds and same-order switch aren't meant for a
        // new draft, unless you changed them: a redraft added with a rookie draft open would get 4 rounds.
        const open = getActiveDraft();
        const fromSleeper = !!open && !/^(manual|draft)_/.test(open.draftId);
        const rosterSize = ['QB', 'RB', 'WR', 'TE', 'FLEX', 'SFLEX', 'K', 'DEF', 'BENCH'].reduce((n, pos) => n + (parseInt(getVal('limit' + pos)) || 0), 0);
        const rounds = parseInt(getVal('leagueRounds')) || 15;
        const linear = getCheck('linearDraftToggle');

        let newDraft = {
            draftId: newId,
            name: draftName,
            username: "Manual",
            settings: {
                teams: parseInt(getVal('leagueTeams')) || 12,
                rounds: fromSleeper && rounds === open.settings?.rounds ? rosterSize || 15 : rounds,
                is3RR: getCheck('thirdRoundReversalToggle'),
                type: linear && !(fromSleeper && isLinearDraft(open)) ? 'linear' : 'snake'
            },
            limits: {
                QB: parseInt(getVal('limitQB')) || 1,
                RB: parseInt(getVal('limitRB')) || 2,
                WR: parseInt(getVal('limitWR')) || 3,
                TE: parseInt(getVal('limitTE')) || 1,
                FLEX: parseInt(getVal('limitFLEX')) || 1,
                SFLEX: parseInt(getVal('limitSFLEX')) || 0,
                K: parseInt(getVal('limitK')) || 1,
                DEF: parseInt(getVal('limitDEF')) || 1,
                BENCH: parseInt(getVal('limitBENCH')) || 5,
                TOTAL: 15
            },
            // No inline `players` -- a new manual draft still starts from whatever rankings are
            // currently loaded, but that pool is written to its own mdsDraftPoolKey(draftId) key by
            // the savePlayerPool() call below instead of being embedded here. (Leaving it
            // embedded would still have worked, via saveActiveDraftState's rescue path for
            // v1-format drafts, but that path exists for deferred migrations -- routing a
            // routine "create a draft" through it would mean building the copy and then
            // immediately re-serializing it to move it back out.)
            draftedPlayers: [],
            myTeam: [],
            rawDraftPicks: [],
            totalPicks: 0,
            ...listMeta(),
            queue: []
        };

        State.drafts.push(newDraft);
        keepOpenPool();
        State.activeDraftId = newId;
        // After activeDraftId is set, so the pool lands under the NEW draft's key.
        savePlayerPool();
        saveAndRenderDraftState();

        if (nameInput) nameInput.value = "";
        refreshDraftDropdown();
        initSettingsUI();
        closeDraftForm();
        showToast(`Manual draft '${draftName}' created!`);
    };

    // --- SESSION CACHE FOR SLEEPER'S STATIC DRAFT METADATA ---
    // The live-draft poll calls processSleeperDraftData every 3 seconds, and that function
    // hits FIVE endpoints: user, draft, league, league users, and picks. Only the last one
    // actually changes while a draft is running -- your user id, the draft's team/round
    // settings, the league's roster positions and the league's member list are all fixed for
    // the duration. Re-fetching them 20 times a minute was ~80 redundant requests per minute
    // against Sleeper's rate limit, and four extra round-trips of latency on every tick.
    //
    // Keyed by endpoint path, so switching drafts or usernames simply misses and fetches fresh. Session
    // -only (a plain Map, not localStorage): this is about not re-asking within one sitting,
    // not about persisting anything.
    const _sleeperMetaCache = new Map();

    // `force` bypasses and overwrites the cache -- passed for any sync the person triggered
    // themselves, so an explicit "Sync" button press is always a genuine refresh and gives
    // them a way to pick up a mid-session change (a renamed team, a newly-set draft order).
    //
    // `shouldCache` guards against freezing an incomplete answer for the whole session. A
    // draft fetched before its order is set has a null draft_order, and a league whose members
    // haven't loaded returns an empty array; caching either would mean the column headers
    // never appear no matter how long the poll ran. Returning them uncached lets the next tick
    // try again, which is exactly the old behavior for those cases.
    //
    // `fetcher` is a js/shared/api/sleeper.js call (refactor 2C). Those go through mdsFetch, so
    // a tick of the 3s live-draft poll can't hang forever. A timed-out request throws, which is
    // what lets processSleeperDraftData's catch count the miss and flip the LIVE pill to
    // "stalled" -- a hung fetch never reached that code at all. A required endpoint's fetcher
    // throws its own error on a non-ok response; an optional one is asked for null instead,
    // which shouldCache rejects, so the next tick tries again.
    async function fetchSleeperMeta(key, fetcher, { force = false, shouldCache = () => true } = {}) {
        if (!force && _sleeperMetaCache.has(key)) return _sleeperMetaCache.get(key);
        const data = await fetcher();
        if (shouldCache(data)) _sleeperMetaCache.set(key, data);
        return data;
    }

    // --- WHICH SYNC IS WAITING (improvements Q2a) ---
    // Live Sync's own syncs (`live`: the first one and every tick) run one at a time, and an answer is dropped if a newer
    // sync started, or you switched drafts, while it was on its way: State.players is by then another draft's pool.
    let latestSync = 0;          // the number of the newest sync started
    let waitingSync = 0;         // the number of the one still waiting for Sleeper, or 0
    let waitingSince = 0;        // when it was asked
    let restartWaiting = null;   // asks for Live Sync's first sync again: coming back doesn't wait for one from before you left
    let timesHidden = 0;         // a request cut off by leaving the page isn't a missed check

    async function processSleeperDraftData(username, draftId, btn, isSilent = false, { live = isSilent, onError = null } = {}) {
        const id = ++latestSync;
        waitingSync = id;
        waitingSince = Date.now();
        restartWaiting = live && !isSilent ? () => processSleeperDraftData(username, draftId, btn, isSilent, { live }) : null;
        try {
            return await syncSleeperDraft(username, draftId, btn, isSilent, { live, id, onError });
        } finally {
            if (waitingSync === id) waitingSync = 0;
        }
    }

    // The same picks, in the same places, by the same teams? The count alone misses an undone pick made again as another
    // player between two checks, and a commissioner's edit (an auction's price is in the metadata).
    const samePicks = (a, b) => a.length === b.length && a.every((p, i) =>
        p.pick_no === b[i].pick_no && p.player_id === b[i].player_id && p.picked_by === b[i].picked_by
        && p.roster_id === b[i].roster_id && p.draft_slot === b[i].draft_slot && p.metadata?.amount === b[i].metadata?.amount);

    // --- THE DRAFT'S END (improvements Q2a) ---
    // The draft itself is in the session cache, so its status is asked for again once a minute, beside a check rather than
    // before it: the picks never wait for it. The next check sees the answer.
    const DRAFT_STATUS_EVERY_MS = 60000;
    const DRAFT_START_EVERY_MS = 9000; // while an on-the-clock alert waits for the draft to start or go on (N4)
    let draftStatusAt = 0;
    // The draft Live Sync is following: the one you turned it on for, or an unfinished one you switched to. Looking at another
    // draft that's over doesn't end it.
    let followedDraftId = null;
    const cacheableDraft = (d) => !!(d && d.draft_order); // see fetchSleeperMeta's call for the draft, below

    // The draft's traded picks, or null. No answer is cached too, so the 3s checks don't ask over and over: the next look
    // is a minute on, with the draft's status.
    const fetchTradedPicks = (draftId, force) => fetchSleeperMeta(`draft/${draftId}/traded_picks`,
        () => getSleeperDraftTradedPicks(draftId).then(d => (Array.isArray(d) ? d : null)).catch(() => null), { force });

    const fetchDraftAgain = (draftId) => fetchSleeperMeta(`draft/${draftId}`, () => getSleeperDraft(draftId), { force: true, shouldCache: cacheableDraft });

    function refreshDraftStatus(draftId) {
        if (Date.now() - draftStatusAt < (isAwaitingStart() ? DRAFT_START_EVERY_MS : DRAFT_STATUS_EVERY_MS)) return;
        draftStatusAt = Date.now();
        fetchDraftAgain(draftId)
            .then((d) => { if (d?.league_id && d.slot_to_roster_id) return fetchTradedPicks(draftId, true); })
            .catch(() => { /* asked again in a minute; the picks have their own missed-check count */ });
    }

    // Sleeper says so, or every pick is in (sooner than the next status).
    function isDraftComplete(dInfo, picks) {
        return dInfo.status === 'complete' || picksAreFull(dInfo.settings, picks);
    }

    // Called once the last picks are on the board.
    function afterLiveCheck(draft, dInfo, complete) {
        if (!State.autoSyncTimer) return;
        checkClock(draft, dInfo, () => fetchDraftAgain(draft.draftId)).catch(e => console.warn('On-the-clock alert failed.', e));
        stopIfDraftComplete(draft.draftId, complete);
        keepHiddenTime(); // you may have left before this draft was known
    }

    function stopIfDraftComplete(draftId, complete) {
        if (!complete) { followedDraftId = draftId; return; }
        if (draftId !== followedDraftId) return;
        toggleAutoSync(false);
        const say = () => showToast('Draft complete. Live Sync is off.');
        if (document.hidden) document.addEventListener('visibilitychange', say, { once: true }); // when you're back to read it
        else say();
    }

    async function syncSleeperDraft(username, draftId, btn, isSilent, { live, id, onError }) {
        const activeAtStart = State.activeDraftId;
        const hadDraft = State.drafts.some(d => d.draftId === draftId);
        const hiddenAtStart = timesHidden;
        let originalBtnHTML = null;
        // A silent call is the 3s poll; anything else is the person asking for a sync.
        const forceMeta = !isSilent;
        
        // 1. Capture the original button state and apply the loading spinner
        if (!isSilent && btn) {
            originalBtnHTML = btn.innerHTML;
            btn.innerHTML = `<span style="display: flex; align-items: center; justify-content: center; gap: 6px;">${loadingShape(18)} Syncing…</span>`;
            btn.style.pointerEvents = 'none'; // Prevents double-clicks while loading
            btn.style.opacity = '0.8';
        }

        try {
            const userData = await fetchSleeperMeta(`user/${username}`, () => getSleeperUser(username, { notFoundMessage: "Could not find Sleeper User." }), {
                force: forceMeta,
                shouldCache: (d) => !!(d && d.user_id)
            });
            const userId = userData.user_id;
            const dInfo = await fetchSleeperMeta(`draft/${draftId}`, () => getSleeperDraft(draftId), {
                force: forceMeta,
                // Don't freeze a draft whose order hasn't been set yet -- draft_order arrives
                // later and is what draftSlotNames (the grid's column headers) is built from.
                shouldCache: cacheableDraft
            });
            // Asked now, beside the league's requests, and read with the picks below.
            const tradesAsked = dInfo.league_id && dInfo.slot_to_roster_id ? fetchTradedPicks(draftId, forceMeta) : null;
            let draftName = document.getElementById('newDraftName')?.value.trim() || "";
            let fetchedLeague = null;
            let draftSlotNames = {}; // NEW: Store our mapped team names
            // Your team's roster id in a league draft, so its picks are yours whichever of its managers made them
            // (improvements F41). The draft order lists each team's owner; a co-manager isn't in it, and is found below.
            const mySlot = dInfo.draft_order ? dInfo.draft_order[userId] : undefined;
            let myRosterId = mySlot !== undefined && dInfo.league_id ? dInfo.slot_to_roster_id?.[mySlot] : undefined;

            if (dInfo.league_id) {
                let currentUsername = document.getElementById('sleeperUsername')?.value.trim() || username || draftName || "";
                
                try {
                    fetchedLeague = await fetchSleeperMeta(`league/${dInfo.league_id}`, () => getSleeperLeague(dInfo.league_id, { nullIfNotOk: true }), {
                        force: forceMeta, shouldCache: (d) => !!(d && d.roster_positions)
                    });
                    if (fetchedLeague && !draftName) draftName = fetchedLeague.name;

                    // NEW: Fetch league users to map to the draft board columns
                    const leagueUsers = await fetchSleeperMeta(`league/${dInfo.league_id}/users`, () => getSleeperLeagueUsers(dInfo.league_id, { nullIfNotOk: true }), {
                        force: forceMeta, shouldCache: (d) => Array.isArray(d) && d.length > 0
                    });
                    if (leagueUsers) {
                        // dInfo.draft_order maps user_id to slot number (e.g., {"12345": 1})
                        if (dInfo.draft_order) {
                            // Indexed rather than scanned per slot -- this is a small list, but
                            // the lookup was inside the loop over every draft slot.
                            const userById = new Map(leagueUsers.map(u => [u.user_id, u]));
                            for (const [uid, slot] of Object.entries(dInfo.draft_order)) {
                                let user = userById.get(uid);
                                if (user) {
                                    // Prefer custom Team Name, fallback to Display Name
                                    draftSlotNames[slot] = user.metadata?.team_name || user.display_name;
                                }
                            }
                        }
                    }
                    if (dInfo.draft_order && mySlot === undefined) {
                        const rosters = await fetchSleeperMeta(`league/${dInfo.league_id}/rosters`, () => getSleeperLeagueRosters(dInfo.league_id), {
                            force: forceMeta, shouldCache: (d) => Array.isArray(d) && d.length > 0
                        });
                        if (Array.isArray(rosters)) myRosterId = findUserRoster(rosters, userId)?.roster_id;
                    }
                } catch (e) { console.warn("Could not fetch league details or users", e); }
            }

            if (!draftName) draftName = dInfo.metadata?.name || `Sleeper Draft ${draftId}`;

            // A rookie draft's Team tab shows your whole team (improvements S76), from the league's rosters: who you are, and
            // how the league scores for the veterans' values. Kept as it was when the league didn't load.
            const known = State.drafts.find(d => d.draftId === draftId);
            const rookie = fetchedLeague ? isRookieDraft(dInfo, fetchedLeague) : !!known?.rookie;
            const rookieLeague = !rookie ? undefined : !fetchedLeague ? known.rookieLeague : {
                userId, previousId: fetchedLeague.previous_league_id || null,
                ppr: fetchedLeague.scoring_settings?.rec ?? 1, tep: (fetchedLeague.scoring_settings?.bonus_rec_te || 0) > 0,
            };
            if (forceMeta) forgetRookieTeam(dInfo.league_id);

            let draftSettings = {
                teams: dInfo.settings?.teams || 12,
                rounds: dInfo.settings?.rounds || 15,
                is3RR: dInfo.type !== 'linear' && dInfo.settings?.reversal_round === 3, // some linear drafts carry a leftover one
                type: dInfo.type
            };

            // WT = W/T (WR/TE only), WRRB = W/R (WR/RB only): Sleeper's restricted flex slots.
            let draftLimits = { QB: 0, RB: 0, WR: 0, TE: 0, WT: 0, WRRB: 0, FLEX: 0, SFLEX: 0, K: 0, DEF: 0, BENCH: 0 };

            // Parse Sleeper's roster_positions array if we successfully grabbed the league
            if (fetchedLeague && fetchedLeague.roster_positions) {
                fetchedLeague.roster_positions.forEach(pos => {
                    if (pos === 'QB') draftLimits.QB++;
                    else if (pos === 'RB') draftLimits.RB++;
                    else if (pos === 'WR') draftLimits.WR++;
                    else if (pos === 'TE') draftLimits.TE++;
                    // Sleeper's league data calls the W/T slot REC_FLEX ('W/T' is kept in case
                    // anything still sends it); before improvements S1 only 'W/T' was checked, so
                    // a W/T slot was never counted.
                    else if (pos === 'REC_FLEX' || pos === 'W/T') draftLimits.WT++;
                    else if (pos === 'WRRB_FLEX' || pos === 'W/R') draftLimits.WRRB++; // W/R, added in improvements S1
                    else if (pos === 'FLEX' || pos === 'W/R/T') draftLimits.FLEX++;
                    else if (pos === 'SUPER_FLEX' || pos === 'Q/W/R/T') draftLimits.SFLEX++;
                    else if (pos === 'K') draftLimits.K++;
                    else if (pos === 'DEF') draftLimits.DEF++;
                    else if (pos === 'BN') draftLimits.BENCH++;
                });
            } else {
                // Fallback for manual/mock drafts unattached to a league
                // This strictly checks for undefined so that a '0' doesn't accidentally trigger the fallback
                const getSlot = (key, def) => dInfo.settings && dInfo.settings[key] !== undefined ? dInfo.settings[key] : def;
                
                draftLimits = {
                    QB: getSlot('slots_qb', 1),
                    RB: getSlot('slots_rb', 2),
                    WR: getSlot('slots_wr', 3),
                    TE: getSlot('slots_te', 0),
                    WT: getSlot('slots_rec_flex', 0), // NEW: Sleeper identifies W/T as rec_flex
                    WRRB: getSlot('slots_wrrb_flex', 0), // W/R, named like rec_flex; 0 when the draft doesn't say
                    FLEX: getSlot('slots_flex', 1),
                    SFLEX: getSlot('slots_super_flex', 0),
                    K: getSlot('slots_k', 0),
                    DEF: getSlot('slots_def', 0),
                    BENCH: getSlot('slots_bn', 6),
                };
            }
            draftLimits.TOTAL = draftLimits.QB + draftLimits.RB + draftLimits.WR + draftLimits.TE + draftLimits.WT + draftLimits.WRRB + draftLimits.FLEX + draftLimits.SFLEX + draftLimits.K + draftLimits.DEF + draftLimits.BENCH;

            const [picksData, trades] = await Promise.all([getSleeperDraftPicks(draftId), tradesAsked]);
            // Deleted on the Dashboard while Sleeper was answering: it stays deleted (F59).
            if (hadDraft && !State.drafts.some(d => d.draftId === draftId)) {
                if (!isSilent && btn) {
                    btn.style.pointerEvents = 'auto';
                    btn.style.opacity = '1';
                    btn.innerHTML = originalBtnHTML;
                }
                return;
            }
            if (live && (id !== latestSync || State.activeDraftId !== activeAtStart)) return;

            const existingDraft = State.drafts.find(d => d.draftId === draftId);
            const lastPicks = existingDraft?.rawDraftPicks || [];
            // An empty list means every pick was undone, but not if there's no list, or the draft is over: Sleeper has only
            // stopped keeping it, and your team stays.
            if (!Array.isArray(picksData) || (!picksData.length && lastPicks.length && dInfo.status === 'complete')) {
                throw new Error("Sleeper didn't send this draft's picks.");
            }

            // Its picks are matched to the list on screen, so that has to be its own (improvements F70).
            if (existingDraft && State.activeDraftId !== draftId) switchDraftProfile(draftId);
            else if (!existingDraft) keepOpenPool();

            // Sleeper answered, so this tick is healthy -- a tick that finds no new picks
            // still means we're hearing from them, which is exactly what the LIVE pill is
            // claiming. Stamped here rather than at the end of the try because the common
            // outcome of a good poll is the unchanged-silent-tick early return further down.
            State.lastLiveSyncAt = Date.now();
            State.liveSyncFailStreak = 0;
            renderLiveSyncStatus();

            let sleeperDrafted = [];
            let sleeperMyTeam = [];
            // What Sleeper's list gave last time, so a pick it no longer has can be told from one you marked yourself.
            const lastDrafted = new Set();
            const lastMyTeam = new Set();

            if (picksData.length > 0 || lastPicks.length > 0) {
                // Two indexes over the player pool, built once for the whole picks loop. This
                // loop runs on every sync that found a new pick, and each iteration used to
                // scan the entire pool by sleeperId -- O(picks x players), which at pick 180
                // of a 600-player pool is over 100k comparisons per tick and grows as the
                // draft goes on.
                //
                // The name index is keyed on normalizeName rather than searched with
                // isNameMatch, because isNameMatch IS normalizeName on both sides plus an
                // alias check, and normalizeName already applies that same alias map -- so a
                // normalized-key lookup resolves exactly the pairs the linear scan did. New
                // players synthesized below are added to both indexes so a later pick for the
                // same player still finds them, matching the old scan's behavior (it saw
                // State.players grow as it went).
                const bySleeperId = new Map();
                const byCleanName = new Map();
                const normFn = normalizeName;
                State.players.forEach(p => {
                    if (p.sleeperId !== undefined && p.sleeperId !== null && !bySleeperId.has(p.sleeperId)) bySleeperId.set(p.sleeperId, p);
                    const clean = normFn(p.name);
                    if (clean && !byCleanName.has(clean)) byCleanName.set(clean, p);
                });

                // By Sleeper ID, else by name.
                const findPicked = (pick) => bySleeperId.get(pick.player_id)
                    || (pick.metadata ? byCleanName.get(normFn(`${pick.metadata.first_name} ${pick.metadata.last_name}`)) : undefined);
                const isMyPick = (pick) => pick.picked_by === userId
                    || (myRosterId != null && pick.roster_id != null && String(pick.roster_id) === String(myRosterId));

                lastPicks.forEach(pick => {
                    const player = findPicked(pick);
                    if (!player) return;
                    lastDrafted.add(player.id);
                    if (isMyPick(pick)) lastMyTeam.add(player.id);
                });

                picksData.forEach(pick => {
                    let matchedPlayer = findPicked(pick);

                    // Player genuinely isn't in the uploaded rankings. Create them on the fly.
                    if (!matchedPlayer && pick.metadata && pick.player_id) {
                        let posGroup = pick.metadata.position || "UNK";
                        if (['DST', 'D/ST', 'DEFENSE', 'D'].includes(posGroup)) posGroup = 'DEF';
                        if (['PK'].includes(posGroup)) posGroup = 'K';
                        
                        let pTeam = pick.metadata.team || "FA";
                        let pBye = getByeWeek(pTeam, new Date().getFullYear()) || "-";

                        let pName = `${pick.metadata.first_name} ${pick.metadata.last_name}`.trim() || "Unknown Player";
                        
                        // Clean up Defense names (Sleeper sometimes passes "Chiefs" as first name with no last name)
                        if (posGroup === 'DEF' && pick.metadata.first_name && !pick.metadata.last_name) {
                            pName = pick.metadata.first_name + " D/ST";
                        }

                        matchedPlayer = {
                            id: Date.now() + Math.floor(Math.random() * 100000), // Generate unique internal ID
                            sleeperId: pick.player_id,
                            rank: 999, // Flag as unranked
                            name: pName,
                            posGroup: posGroup,
                            posDisplay: posGroup, 
                            tier: "-",
                            team: pTeam,
                            bye: pBye,
                            adp: "-",
                            isRookie: false,
                            injury: null
                        };
                        
                        State.players.push(matchedPlayer);
                        // Keep the lookup indexes in step with the pool they index, so a later
                        // pick referring to this same player resolves to the object we just
                        // created instead of synthesizing a second copy of him. The previous
                        // linear scan got this for free by re-scanning a growing State.players
                        // on every iteration.
                        if (matchedPlayer.sleeperId !== undefined && matchedPlayer.sleeperId !== null && !bySleeperId.has(matchedPlayer.sleeperId)) {
                            bySleeperId.set(matchedPlayer.sleeperId, matchedPlayer);
                        }
                        const newClean = normFn(matchedPlayer.name);
                        if (newClean && !byCleanName.has(newClean)) byCleanName.set(newClean, matchedPlayer);
                        State._needsPlayerSave = true; // Flag to save the database later
                    }

                    if (matchedPlayer) {
                        sleeperDrafted.push(matchedPlayer.id);
                        if (isMyPick(pick)) sleeperMyTeam.push(matchedPlayer.id);
                    }
                });
            }

            // --- PRESERVE MANUAL OVERRIDES ---
            // Players you marked yourself stay. One that came from Sleeper's last list and isn't in this one was undone
            // there, so he goes back to the pool (improvements Q2a).
            const nowDrafted = new Set(sleeperDrafted);
            const nowMyTeam = new Set(sleeperMyTeam);
            const undone = (playerId) => lastDrafted.has(playerId) && !nowDrafted.has(playerId);
            const manualDrafted = (existingDraft?.draftedPlayers || []).filter(playerId => !nowDrafted.has(playerId) && !undone(playerId));
            const manualMyTeam = (existingDraft?.myTeam || []).filter(playerId => !nowMyTeam.has(playerId) && !lastMyTeam.has(playerId) && !undone(playerId));

            // Did this sync actually change anything? During a live draft the 3s poll below
            // calls this function 20 times a minute, and on the large majority of those ticks
            // nobody has picked since the last one -- the response is byte-for-byte what we
            // already have. A full repaint of the pool, grid and recap for an identical board
            // is pure waste, and it lands precisely when the person is under a pick clock.
            //
            // Compared pick by pick (samePicks above); a few hundred string compares, far less than a render. A manual
            // (non-Sleeper) pick made in this tool between ticks renders through its own draftPlayer() call, not this one.
            const picksChanged = !existingDraft || !samePicks(lastPicks, picksData);
            const complete = isDraftComplete(dInfo, picksData);
            const mySlotNow = mySlot ?? (Number(Object.entries(dInfo.slot_to_roster_id || {})
                .find(([, r]) => myRosterId != null && String(r) === String(myRosterId))?.[0]) || null);
            const tradedPicks = tradedPickSlots(dInfo, picksData, trades, existingDraft?.tradedPicks);
            const budgets = auctionBudgets(dInfo);
            const spots = budgets && draftSettings.rounds;
            // The commissioner set or changed the draft order, its type, or an auction's budgets or roster size since the last check.
            const orderChanged = !!existingDraft && (mySlotNow !== (existingDraft.mySlot ?? null)
                || ['teams', 'type', 'is3RR'].some(k => draftSettings[k] !== existingDraft.settings?.[k])
                || spots !== (existingDraft.spots ?? null)
                || JSON.stringify(budgets) !== JSON.stringify(existingDraft.budgets ?? null)
                || (Object.keys(draftSlotNames).length > 0 && JSON.stringify(draftSlotNames) !== JSON.stringify(existingDraft.draftSlotNames)));
            const tradesChanged = JSON.stringify(tradedPicks) !== JSON.stringify(existingDraft?.tradedPicks || {});

            // Whether it's a rookie draft, or a dynasty league's other kind (improvements S75); what was known, when the league
            // didn't load, and unknown (null) if it never has.
            const kind = fetchedLeague
                ? { rookie: isRookieDraft(dInfo, fetchedLeague), startup: fetchedLeague.settings?.type === DYNASTY && !isRookieDraft(dInfo, fetchedLeague) }
                : { rookie: existingDraft?.rookie ?? null, startup: existingDraft?.startup ?? null };
            const kindChanged = !!existingDraft && (kind.rookie !== (existingDraft.rookie ?? null) || kind.startup !== (existingDraft.startup ?? null));

            // Nothing new on a silent tick: stop here, before rebuilding draftObj, replacing
            // this draft in State.drafts, saving and repainting. Everything below would
            // reproduce what State already holds, by definition of picksChanged. A
            // user-initiated sync (isSilent === false) never takes this path
            // -- it always runs through and refreshes settings, limits and slot names, since
            // those CAN change without a new pick.
            //
            // _needsPlayerSave vetoes the shortcut: the picks loop above synthesizes players
            // who aren't in the uploaded rankings, and that flag means one was created and
            // hasn't been written to KEYS.mds.players yet. Bailing out with it still pending would
            // leave a player who exists in memory but not on disk, so let the full path run
            // and flush him. In practice this is rare -- the tick that first sees his pick has
            // a changed pick list anyway -- but it costs one comparison to be certain.
            // The same for who you are in its league and how that scores (improvements S76).
            const rookieChanged = JSON.stringify(existingDraft?.rookieLeague) !== JSON.stringify(rookieLeague);
            if (!picksChanged && !tradesChanged && !orderChanged && !kindChanged && !rookieChanged && isDraftOver(existingDraft) === complete && isSilent && (!State._needsPlayerSave || document.hidden)) {
                afterLiveCheck(existingDraft, dInfo, complete);
                return;
            }

                        let draftObj = {
                draftId: draftId,
                leagueId: dInfo.league_id || null,
                season: dInfo.season || null, // the Dashboard's list names it (F59)
                finishedAt: complete ? dInfo.last_picked || null : null, // and when it was over (S42)
                name: draftName,
                username: username,
                settings: draftSettings,
                limits: draftLimits,
                // No `players` here any more: this object is rebuilt and re-serialized on
                // every sync that finds a pick, and embedding the whole pool in it was the
                // other half of what made KEYS.mds.drafts so expensive to write. The pool lives
                // under its own key and is saved by savePlayerPool() below when a player is
                // actually added -- see the storage notes at the top of this file.
                draftedPlayers: Array.from(new Set([...sleeperDrafted, ...manualDrafted])),
                myTeam: Array.from(new Set([...sleeperMyTeam, ...manualMyTeam])),
                rawDraftPicks: picksData,
                totalPicks: picksData.length,
                complete,
                draftSlotNames: draftSlotNames,
                // Your slot, and the traded picks: { overall pick: the slot of the team that has it } (improvements F65).
                mySlot: mySlotNow,
                tradedPicks,
                ...kind,
                draftRounds: dInfo.settings?.rounds || null, // Sleeper's own; settings.rounds can be edited
                budgets, // an auction's, by slot (auction.js); else null
                spots, // an auction's roster spots per team, by Sleeper; else null
                rankedFor: existingDraft?.rankedFor, // rookieRankings.js
                ...listMeta(), // its own rankings are on screen by now
                rookieLeague, // rookieTeamView.js
                queue: existingDraft && existingDraft.queue ? existingDraft.queue : []
            };

            let existingIdx = State.drafts.findIndex(d => d.draftId === draftId);
            if (existingIdx !== -1) State.drafts[existingIdx] = draftObj;
            else State.drafts.push(draftObj);

            State.activeDraftId = draftId;
            
            // Hidden (N4), saving waits until you're back: another tab may be the one you're using, and a save here writes
            // every draft as this tab has it.
            saveOnReturn = isSilent && document.hidden;
            // If we generated unranked players on the fly, save the updated master list
            if (saveOnReturn) {
                // saveAfterReturn does both
            } else if (State._needsPlayerSave) {
                savePlayerPool({ auto: isSilent });
                delete State._needsPlayerSave;
            } else if (!existingDraft && State.players.length) {
                // A copy of the rankings of its own, so going back to it later never finds another draft's list.
                savePlayerPool({ lost: "this draft has no copy of your rankings, so it may show another draft's later." });
            }
            
            // Reached only when there's genuinely something new, or when the person asked for
            // this sync themselves -- the unchanged-silent-tick case returned above, which is
            // what keeps a board nobody has touched from being re-saved and repainted 20 times
            // a minute. The save itself is now cheap (KEYS.mds.drafts no longer carries the player
            // pools -- see the storage notes at the top of this file), so what's being avoided
            // here is mostly the full repaint of the pool, grid and recap.
            if (!saveOnReturn) saveActiveDraftState({ auto: isSilent }); // storage full: said once, not at every pick (F59)
            renderBoard();
            if (isSilent && orderChanged) fillOrderToggles(draftObj); // else the refresh below
            if (live) afterLiveCheck(draftObj, dInfo, complete);

            if (!isSilent) {
                const nameInput = document.getElementById('newDraftName');
                if (nameInput) nameInput.value = "";
                refreshDraftDropdown();
                initSettingsUI();
                
                // 2. Restore pointer events and pass the original HTML to the success flash
                if (btn) {
                    btn.style.pointerEvents = 'auto';
                    btn.style.opacity = '1';
                    flashButton(btn, "Sync complete!", false, originalBtnHTML);
                }
            }
            return true;
            
        } catch (err) {
            console.error(err);

            // Every branch below is gated on !isSilent, so a failed tick of the 3s live-draft
            // poll used to be a console.error and nothing else: the red LIVE pill kept pulsing
            // while the board silently stopped updating -- a false "I'm live" signal at the
            // worst possible moment. Count the misses instead, and let the pill flip to amber
            // "LIVE · stalled" with the last good sync time once there have been enough of
            // them. The timer is deliberately left running: a rate limit or a dropped
            // connection clears on its own, and killing the poll turns a blip into a dead board.
            // An answer nobody waits for any more, or a request cut off while the page was hidden, isn't a miss.
            const stale = live && (id !== latestSync || State.activeDraftId !== activeAtStart);
            if (!stale && timesHidden === hiddenAtStart && !document.hidden) {
                State.liveSyncFailStreak = (State.liveSyncFailStreak || 0) + 1;
                renderLiveSyncStatus();
            }

            // 3. Restore pointer events and pass the original HTML to the error flash
            if (!isSilent && btn) {
                btn.style.pointerEvents = 'auto';
                btn.style.opacity = '1';
                flashButton(btn, "Sync failed", true, originalBtnHTML);
            }
            // onError: the form shows an error about one of its fields under it, and returns true (improvements M5).
            if (!isSilent && !stale && !(onError && onError(err))) showToast(`Sleeper sync error:\n${err.message}`, { isError: true });
        }
    }

    export const addAndSyncSleeperDraft = function(btn) {
        const userField = document.getElementById('sleeperUsername');
        const username = userField?.value.trim();
        let draftIdEl = document.getElementById('sleeperDraftId');
        let draftId = draftIdEl ? draftIdEl.value.trim() : "";
        
        // Safely extract ID from URL without destroying alphanumeric Mock Draft IDs
        if (draftId && draftId.includes('/')) {
            const parts = draftId.split('/');
            draftId = parts[parts.length - 1].split('?')[0];
            if (draftIdEl) draftIdEl.value = draftId;
        }

        clearFieldError(userField);
        clearFieldError(draftIdEl);
        if (!draftId) showFieldError(draftIdEl, "Paste the draft's link or ID.", { focus: !!username });
        if (!username) showFieldError(userField, 'Type your Sleeper username first.');
        if (!username || !draftId) return;
        
        // Force a save to lock in the new credentials instantly
        saveSleeperLogin();
        saveSettings(null, true);

        const onError = (err) => (err.noSuchUser && showFieldError(userField, err.message))
            || (err.noSuchDraft && showFieldError(draftIdEl, 'Sleeper has no draft with this link or ID.'));
        processSleeperDraftData(username, draftId, btn, false, { onError }).then((synced) => {
            if (!synced) return;
            closeDraftForm(); // the button that would say so is in it
            showToast(`${getActiveDraft().name} is synced`);
        });
    };

    /**
     * Opens one of your Sleeper drafts from the Dashboard's list (improvements S74): the sync above, without typing its ID.
     * Resolves true once it's the open draft. `yours`: false for a saved draft synced as someone else, whose name doesn't become
     * the one the list goes by.
     */
    export async function openSleeperDraft(username, draftId, btn, { yours = true } = {}) {
        // Its own rankings first, if you've had it open before: the sync matches Sleeper's picks to the players on screen.
        const isSaved = State.drafts.some(d => d.draftId === draftId);
        if (isSaved && State.activeDraftId !== draftId) switchDraftProfile(draftId);
        saveEntries([...(yours ? [[KEYS.mds.username, username]] : []), [KEYS.mds.draftId, draftId]]);
        const nickname = document.getElementById('newDraftName');
        if (nickname) nickname.value = ''; // meant for the draft typed beside it
        return await processSleeperDraftData(username, draftId, btn, false) === true;
    }

    // The username and draft ID that Sync and Live Sync go by: the form's, else the open draft's. Null, with a message, when
    // there's no Sleeper draft to ask for.
    function syncTarget() {
        const idField = document.getElementById('sleeperDraftId');
        let draftId = idField ? idField.value.trim() : "";
        // Safely extract ID from URL
        if (draftId.includes('/')) {
            draftId = draftId.split('/').pop().split('?')[0];
            idField.value = draftId;
        }
        const draft = getActiveDraft();
        const username = document.getElementById('sleeperUsername')?.value.trim() || draft?.username || "";
        if (!draftId && draft && isSleeperDraft(draft)) draftId = draft.draftId;
        if (username && username !== "Manual" && draftId) return { username, draftId };
        showToast("This draft isn't from Sleeper. Add your Sleeper draft on the Dashboard first.", { isError: true });
        if (showSetupForms()) goToSetupStep('draft', 'link'); // the start card was hiding the fields (U2b)
        return null;
    }

    export const handleSmartSync = function() {
        if (State.autoSyncTimer) {
            toggleAutoSync(false);
            const toggleEl = document.getElementById('autoSyncToggle');
            if (toggleEl) toggleEl.checked = false;
        } else {
            const target = syncTarget();
            if (!target) return;
            saveSleeperLogin();
            saveSettings(null, true);
            processSleeperDraftData(target.username, target.draftId, document.getElementById('headerSyncBtn'), false);
        }
    };

    // How many silent ticks have to fail back to back before the pill stops claiming to be
    // live. One miss is normal -- Sleeper rate-limits and phone connections blip -- but two
    // in a row is ~6s of a board that isn't moving while the dot keeps pulsing.
    const LIVE_STALL_THRESHOLD = 2;

    function formatClockTime(ts) {
        if (!ts) return "";
        try {
            return new Date(ts).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
        } catch (e) {
            return new Date(ts).toLocaleTimeString();
        }
    }

    // The header LIVE pill was a bare pulsing dot with no timestamp, so it said exactly the
    // same thing whether picks were streaming in or the poll had been failing for a minute.
    // This makes it report the poll's actual state: live, or amber "LIVE · stalled" stamped
    // with the last tick that came back from Sleeper.
    // Last state written to #liveSyncAnnouncer ('off' | 'live' | 'stalled'), so the announcer
    // only speaks on a transition, not on every 3s tick.
    let lastAnnouncedSyncState = 'off';

    export const renderLiveSyncStatus = function() {
        const liveWrap = document.getElementById('liveIconWrap');
        if (!liveWrap) return;

        const label = document.getElementById('liveStatusLabel');
        const stamp = document.getElementById('liveStatusStamp');
        const syncBtn = document.getElementById('headerSyncBtn');

        const isLive = !!State.autoSyncTimer;
        const isStalled = isLive && (State.liveSyncFailStreak || 0) >= LIVE_STALL_THRESHOLD;
        const lastAt = formatClockTime(State.lastLiveSyncAt);

        // Writes are guarded on an actual change: this runs on every successful tick, so
        // the DOM isn't rewritten 20 times a minute. Screen reader announcements go through
        // #liveSyncAnnouncer below, and only when the state actually changes.
        const setText = (el, text) => { if (el && el.textContent !== text) el.textContent = text; };

        liveWrap.classList.toggle('is-stalled', isStalled);
        setText(label, isStalled ? 'LIVE · stalled' : 'LIVE');
        // The stamp only earns its space in the header when something is wrong; while the
        // poll is healthy the same time lives in the button's tooltip.
        setText(stamp, isStalled && lastAt ? `Last pick sync: ${lastAt}` : '');

        if (syncBtn) {
            syncBtn.classList.toggle('is-stalled', isStalled);
            const stampNote = lastAt ? ` Last pick sync: ${lastAt}.` : '';
            let title;
            if (!isLive) {
                title = "Manual sync (or click to stop Live Sync)";
            } else if (isStalled) {
                title = `Can't reach Sleeper — the board may be out of date. Still retrying every 3s.${stampNote} Click to stop Live Sync.`;
            } else {
                title = `Live Sync is on.${stampNote} Click to stop Live Sync.`;
            }
            if (syncBtn.title !== title) syncBtn.title = title;

            // The visible "Sync" text is hidden on mobile, so the button needs its own name.
            let ariaLabel;
            if (!isLive) {
                ariaLabel = 'Sync draft now';
            } else if (isStalled) {
                ariaLabel = "Live sync stalled, can't reach Sleeper. Click to stop";
            } else {
                ariaLabel = 'Live sync on, click to stop';
            }
            if (syncBtn.getAttribute('aria-label') !== ariaLabel) syncBtn.setAttribute('aria-label', ariaLabel);
        }

        const syncState = !isLive ? 'off' : (isStalled ? 'stalled' : 'live');
        if (syncState !== lastAnnouncedSyncState) {
            const announcer = document.getElementById('liveSyncAnnouncer');
            if (announcer) {
                let msg;
                if (syncState === 'stalled') {
                    msg = `Live sync stalled. Can't reach Sleeper, still retrying.${lastAt ? ` Last pick sync ${lastAt}.` : ''}`;
                } else if (syncState === 'live') {
                    msg = lastAnnouncedSyncState === 'stalled' ? 'Live sync recovered.' : 'Live sync on.';
                } else {
                    msg = 'Live sync off.';
                }
                announcer.textContent = msg;
            }
            lastAnnouncedSyncState = syncState;
        }
    };

    // One check for new picks. Not while the page is hidden, unless the on-the-clock alerts need it (N4), and not while a sync is still waiting for its answer, so a
    // slow phone never stacks them; one that's been waiting for two checks' time turns the LIVE pill amber. `back`: you've
    // just come back, and a check from before you left may be cut off or old, so this one takes its place (its answer, if it
    // comes, is dropped).
    let lastTickAt = 0;
    function liveTick({ back = false } = {}) {
        if (document.hidden) {
            const every = hiddenEvery();
            if (!every || Date.now() - lastTickAt < every - 500) return; // two timers call: this page's and hiddenTimer.js
        }
        if (waitingSync && back && restartWaiting) { restartWaiting(); return; }
        if (waitingSync && !back) {
            if (Date.now() - waitingSince >= LIVE_STALL_THRESHOLD * 3000 && State.liveSyncFailStreak < LIVE_STALL_THRESHOLD) {
                State.liveSyncFailStreak = LIVE_STALL_THRESHOLD;
                renderLiveSyncStatus();
            }
            return;
        }
        const draft = getActiveDraft();
        if (!draft || draft.username === "Manual") return;
        if (isDraftOver(draft) && draft.draftId !== followedDraftId) return; // over already: nothing to ask
        lastTickAt = Date.now();
        refreshDraftStatus(draft.draftId);
        processSleeperDraftData(draft.username, draft.draftId, null, true);
    }

    const startLiveTimer = () => {
        clearInterval(State.autoSyncTimer);
        State.autoSyncTimer = setInterval(liveTick, 3000);
    };

    function keepHiddenTime() {
        if (document.hidden && State.autoSyncTimer && hiddenEvery()) startHiddenTimer(() => liveTick());
    }

    let saveOnReturn = false;
    function saveAfterReturn() {
        if (!saveOnReturn) return;
        saveOnReturn = false;
        if (State._needsPlayerSave) {
            savePlayerPool({ auto: true });
            delete State._needsPlayerSave;
        }
        saveActiveDraftState({ auto: true });
    }

    // Coming back checks at once, then every 3 seconds again (improvements Q2a).
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
            timesHidden++;
            keepHiddenTime();
            return;
        }
        stopHiddenTimer();
        saveAfterReturn();
        if (!State.autoSyncTimer) return;
        startLiveTimer();
        liveTick({ back: true });
    });

    export const toggleAutoSync = function(isLive, sourceToggle = null) {
        // 1. Mirror the state across all toggles on all tabs
        document.querySelectorAll('.sync-toggle').forEach(el => {
            if (el !== sourceToggle) el.checked = isLive;
        });

        const syncWrap = document.getElementById('syncIconWrap');
        const liveWrap = document.getElementById('liveIconWrap');
        const syncBtn = document.getElementById('headerSyncBtn'); 
        
        if (isLive) {
            // 2. Whose draft, and which
            const target = syncTarget();
            if (!target) {
                document.querySelectorAll('.sync-toggle').forEach(el => el.checked = false);
                return;
            }

            tips.done('autosync');
            // Lock in settings (which also grabs the visual input values we just cleaned)
            saveSleeperLogin();
            saveSettings(null, true);

            // Update UI styling for Live State
            if (syncWrap) syncWrap.style.display = 'none';
            if (liveWrap) liveWrap.style.display = 'flex';
            if (syncBtn) syncBtn.classList.add('is-live'); 

            // Fresh start: whatever went wrong before this toggle shouldn't have the pill
            // opening in the stalled state.
            State.liveSyncFailStreak = 0;
            followedDraftId = target.draftId;
            draftStatusAt = Date.now(); // the first sync, next, asks for the draft itself

            // Fire immediately. We pass "false" so if the sync fails, you get an alert instead of silence!
            processSleeperDraftData(target.username, target.draftId, null, false, { live: true });
            
            // 3. Smooth polling interval
            if (!State.autoSyncTimer) startLiveTimer();
            // After the timer exists, so the pill reads as live rather than idle.
            renderLiveSyncStatus();
            renderClockAlerts();
            placeTips(); // none while it's on

        } else {
            // Stop Sync & Revert UI
            if (syncWrap) syncWrap.style.display = 'flex';
            if (liveWrap) liveWrap.style.display = 'none';
            if (syncBtn) syncBtn.classList.remove('is-live'); 
            
            if (State.autoSyncTimer) {
                clearInterval(State.autoSyncTimer);
                State.autoSyncTimer = null;
            }
            stopHiddenTimer();
            clearClockAlert();
            renderClockAlerts();

            // Drop the stalled styling with the timer, so turning Live Sync back on doesn't
            // inherit an amber button from the last session.
            State.liveSyncFailStreak = 0;
            renderLiveSyncStatus();
        }
    };
