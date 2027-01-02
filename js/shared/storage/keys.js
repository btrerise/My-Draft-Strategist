// --- STORAGE KEY REGISTRY ---
// Every localStorage key and IndexedDB database the three pages use, in one place. Added in
// refactor chunk 1B. MDS (/), MLS (/lineup/) and T-Score (/t-score/) share one origin and
// therefore one localStorage, so "which app owns this key" is decided by prefix -- see
// isMdsOwnedKey / isMlsOwnedKey below, which drive each app's Backup, Restore and reset.
//
// Since refactor chunk 6A this file is the only place a key name is spelled: js/mds/*,
// js/mls/*, js/shared/* and js/tscore/* read them from KEYS. The exceptions are
// js/boot.js, which can't import and keeps its own copy of the ownership filters
// (tests/unit/bootKeyFilters.test.mjs checks them against this file), and the banner keys
// written as data-storage-key="..." text in index.html and lineup/index.html (listed in
// docs/refactor/LOG.md, 6A). Never rename a key casually -- users' saved data lives under
// these exact strings. A new key must start with its app's prefix, or it silently drops out
// of that app's backups.
//
// Refactor chunk 6B gave each app one prefix (mds_ for Draft Strategist, mls_ for Lineup
// Strategist). The names from before that are in OLD NAMES below, with the rules that turn
// them into today's; js/shared/storage/keyMigration.js uses them.

// --- PREFIXES ---
export const MDS_PREFIX = 'mds_'; // My Draft Strategist
export const MLS_PREFIX = 'mls_'; // My Lineup Strategist

// --- EVERY KEY IN USE, BY OWNER ---
export const KEYS = {
    // My Draft Strategist (/). All start with MDS_PREFIX.
    mds: {
        activeDraftId: 'mds_active_draft_id',
        adpMeta: 'mds_adp_meta',
        avoids: 'mds_avoids',
        byeWarnings: 'mds_bye_warnings',
        clockAlerts: 'mds_clock_alerts', // { on, ahead }: the on-the-clock alerts (improvements N4, js/mds/clockAlerts.js)
        darts: 'mds_darts',
        draftId: 'mds_draftId',
        draftSettings: 'mds_draft_settings',
        drafted: 'mds_drafted',
        drafts: 'mds_drafts',
        draftsPremigrationBackup: 'mds_drafts_premigration_backup', // left out of MDS backups (see exportMdsSettings), cleared by Hard Reset
        hideGuideBanner: 'mds_hide_guide_banner',
        hideInstallBanner: 'mds_hide_install_banner',
        hideMlsBanner: 'mds_hide_mls_banner',
        limits: 'mds_limits',
        menuCollapsed: 'mds_menu_collapsed', // '1' while you've collapsed the menu that sits open beside the page from 1600px; unset = open (improvements M15). js/menuState.js reads it from the page's tag
        meta: 'mds_meta',
        mobileCollapsePref: 'mds_mobile_collapse_pref',
        myTeam: 'mds_myTeam',
        players: 'mds_players',
        rawPicks: 'mds_raw_picks',
        // Your drafts coming or running as Sleeper last had them (improvements S74, S42, js/mds/draftsCard.js): { username, at, rows }, drawn
        // at once on the next visit. Gone when you have none.
        rookieDrafts: 'mds_rookie_drafts',
        reloadSpot: 'mds_reload_spot', // sessionStorage, not localStorage: where the page was when it was reloaded, { tab, y, pos: the Tracker's position filter, playerId?, top? } (improvements F57)
        sendDone: 'mds_send_done', // sessionStorage, not localStorage: what "Have a code?" just saved, said once after the reload (improvements S69)
        stacks: 'mds_stacks',
        storageVersion: 'mds_storage_version',
        targets: 'mds_targets',
        tipsSeen: 'mds_tips_seen', // [id] of the one-time tips done with, and 'new', 'known' or 'off' (improvements U3c, U2c, js/shared/ui/tips.js)
        totalPicks: 'mds_total_picks',
        tscore: 'mds_tscore',
        username: 'mds_username',
        showHeadshots: 'mds_show_headshots', // the one MDS key whose name 6B didn't change
        keyNamesVersion: 'mds_key_names_version', // keyMigration.js sets '1' once the old names are copied (6B), '2' once deleted (6C)
    },
    // My Lineup Strategist (/lineup/). All start with MLS_PREFIX.
    mls: {
        activeLeague: 'mls_active_league',
        earlyTeams: 'mls_early_teams', // [team] you added under Early Games yourself, for the week in earlyWeek
        // Early Games' week (improvements S50, js/mls/lineup/earlyGames.js): { week: '2026-11', schedule: [team] the week's
        // kickoffs filled in, removed: [team] of those you took off }. A new NFL week clears it and earlyTeams.
        earlyWeek: 'mls_early_week',
        // Early-game swaps you dismissed with Got it in "This lineup needs you" (S50 round 4): { week, keys: ['early>later'] }.
        earlyDismissed: 'mls_early_dismissed',
        // Bye Crunch weeks you hid with Got it (improvements S52 round 7): { [leagueId]: [week] }. Weeks before the coming
        // one are dropped the next time one is hidden; js/mls/lineup/gameInfo.js reads it.
        byeCrunchDismissed: 'mls_bye_crunch_dismissed',
        byeCrunch: 'mls_bye_crunch', // '0' while Bye Crunch is off (Lineup settings or Advanced Settings, S52 round 8); unset = on
        // The current week's kickoff times from the scores feed (improvements F29, js/mls/state.js): { season, week,
        // times: { team: ISO kickoff } }, so the first Dashboard after a page load knows whose game has started before
        // the scores feed answers. Read only while that week's last game can still be on (savedKickoffs).
        kickoffs: 'mls_kickoffs',
        earlyFromSchedule: 'mls_early_from_schedule', // '0' while Early Games' "Fill in from the schedule" is off; unset = on
        leagues: 'mls_leagues',
        locksMap: 'mls_locks_map',
        // Players you marked Don't start, { [leagueId]: [playerId] } (improvements S56): kept on the bench by every lineup the app
        // suggests. Lasts one NFL week with the locks (locksWeek below clears both).
        dontStartMap: 'mls_dont_start_map',
        dontStartHint: 'mls_dont_start_hint', // '1' once the first lock's toast has shown the Don't start tip (improvements S56)
        // The NFL week ("2026-5") the locks above were last checked in; a new week clears them (improvements S11).
        locksWeek: 'mls_locks_week',
        manualBench: 'mls_manual_bench',
        manualStarters: 'mls_manual_starters',
        market: 'mls_market',
        marketUpdated: 'mls_market_updated',
        marketFormat: 'mls_market_format', // what the loaded market values were fetched for, { type, qbs, ppr, tep, teams }; gone after a file upload (S23 follow-up)
        // Fetched market values by format, { [format]: { format, rows, updatedAt } }, so each league reads its own (improvements S38; js/mls/scout/marketSets.js).
        marketSets: 'mls_market_sets',
        // The dynasty market of the day each dynasty set was saved (improvements S25; js/mls/rankings/marketMoves.js has the shape):
        // ranks by name, about 9 KB per set and format.
        marketSnapshots: 'mls_market_snapshots',
        ros: 'mls_ros',
        rosUpdated: 'mls_ros_updated',
        sos: 'mls_sos',
        sosUpdated: 'mls_sos_updated', // when SoS was last uploaded or saved, ms (improvements S7)
        sosReversed: 'mls_sos_reversed', // '1' when your SoS files rank 1 = hardest, flipped on import (improvements S7)
        matchupReversed: 'mls_matchup_reversed', // '1' when your Weekly files' matchup ranks go 1 = hardest, flipped when shown (improvements S31); unset = follow sosReversed
        sosSource: 'mls_sos_source', // where SoS last came from: { kind: 'file' | 'rankings' | 'grid', name?, type? } (improvements S7)
        weekly: 'mls_weekly',
        weeklyUpdated: 'mls_weekly_updated',
        autolockOverridesMap: 'mls_autolock_overrides_map',
        menuCollapsed: 'mls_menu_collapsed', // '1' while you've collapsed the menu that sits open beside the page from 1600px; unset = open (improvements M15). js/menuState.js reads it from the page's tag
        lineupNeedsCollapsed: 'mls_lineup_needs_collapsed', // '1' while the Lineup tab's "This lineup needs you" box is folded (improvements S11)
        leagueCardsCollapsed: 'mls_league_cards_collapsed', // [leagueId] of the Dashboard's league cards folded to their header (improvements S12)
        playerRecapOpen: 'mls_player_recap_open', // '1' while the Scoreboard's MVPs & LVPs section is open (improvements S22)
        stillInPlayFolded: 'mls_still_in_play_folded', // '1' while the Scoreboard's Still in play is folded (improvements S22, round 3)
        setupFolds: 'mls_setup_folds', // { sync?, reqs?: true } for the Dashboard's Add/Sync League and Active League Requirements, only the ones opened while a league exists; closed is the default (improvements U4)
        toolFolds: 'mls_tool_folds', // { sim?, finder?, sos?: true } for the Matchup Simulator, the Trade Finder and the SoS card, only the ones left open; closed is the default (improvements U5)
        scoreboardFolds: 'mls_scoreboard_folds', // { league?, player?, root?, final?, clinch?: boolean } for the Scoreboard's League / Player Scoreboard, Who to root for, the Final Window and Clinch Watch, only while not the default (open) (improvements S27, S36, S59)
        clinchWeekEnd: 'mls_clinch_week_end', // 'season:week' of the last week whose Clinch Watch totals popped up once it was final (improvements S59)
        recapLines: 'mls_recap_lines', // the MVPs & LVPs Boom / Bust lines, { QB: { boom, bust }, ... } (improvements S22)
        // Auto-subs you named (improvements F32, js/mls/week/autoSubs.js): { leagueId: { 'season-week': { starterId: subId } } },
        // this season only; the Scoreboard counts a sub once his starter is out (Sleeper's scores don't show the swap).
        autoSubs: 'mls_auto_subs',
        autoSubTipShown: 'mls_auto_sub_tip_shown', // '1' once the Lineup tab's one-time "name your auto-sub here" toast has shown (F32)
        reloadSpot: 'mls_reload_spot', // sessionStorage, not localStorage: where the page was when it was reloaded, { tab, y, cardId?, id?, top? } (improvements W7)
        sendDone: 'mls_send_done', // sessionStorage, not localStorage: what "Have a code?" just saved, said once after the reload (improvements S69)
        paidHintDismissed: 'mls_paid_hint_dismissed', // '1' once the Scoreboard's "mark the leagues you pay for" hint is dismissed (improvements S21)
        bestAvailableDismissed: 'mls_best_available_dismissed', // players dismissed from the Best Available card, per league, this NFL week (improvements S5)
        // Suggested FAAB bids (improvements S35, js/mls/scout/faabSettings.js): { on, style: 'conservative' | 'aggressive',
        // hintShown } (off by default; the one-time "Turn on" toast after Auto-Find or Check a List).
        faabSettings: 'mls_faab_settings',
        hasOptimized: 'mls_has_optimized',
        hasSeenRankingsToast: 'mls_has_seen_rankings_toast',
        hideDraftBanner: 'mls_hide_draft_banner',
        hideGuideBanner: 'mls_hide_guide_banner',
        hideSleeperSyncBanner: 'mls_hide_sleeper_sync_banner',
        lineupRankingsStamps: 'mls_lineup_rankings_stamps',
        lineupSettings: 'mls_lineup_settings',
        marketSettings: 'mls_market_settings',
        // Leagues you've left that you added to past seasons (improvements S78, js/mls/leagues/leftLeagues.js):
        // [{ leagueId, season, name, username, pastSeasons: [{ season, id }] }], the last season first.
        pastLeagues: 'mls_past_leagues',
        powerSettings: 'mls_power_settings',
        rankingSetsRos: 'mls_ranking_sets_ros',
        rankingSetsWeekly: 'mls_ranking_sets_weekly',
        showHeadshots: 'mls_show_headshots',
        // Starter alerts (improvements N2, js/mls/notify/starterAlert.js): { on, leadMinutes, staleRankings }, and what
        // they already alerted this NFL week, { week: '2026-5', sent: ['leagueId:playerId', ...] } (under 1 KB, reset weekly).
        starterAlerts: 'mls_starter_alerts',
        starterAlertsSent: 'mls_starter_alerts_sent',
        // The polite ask (improvements K4, js/shared/support/askRules.js): { season, moments: { weeks, waiver, trade }, lastAskAt,
        // asksThisSeason, snoozeUntil, chippedIn, thanked, shown }. Carried by Backup and cleared by Factory Reset like the rest.
        supportAsk: 'mls_support_ask',
        // { leagues: { the id of each league you've won: its season }, checked: { userId: [seasons asked about] } } (improvements E1;
        // js/shared/titles.js): both Guides' hidden octopus wears a crown after that.
        titles: 'mls_titles',
        tipsSeen: 'mls_tips_seen', // as Draft Strategist's tipsSeen
        seasonBackup: 'mls_season_backup', // the last season ('2026') whose end-of-season backup banner you answered (improvements F55)
        simSettings: 'mls_sim_settings',
        syncLogs: 'mls_sync_logs', // what your syncs changed in the last two weeks, [{ at, leagues }] (improvements N9, js/mls/leagues/rosterChanges.js)
        tradeSettings: 'mls_trade_settings',
        waiverScanSettings: 'mls_waiver_scan_settings',
        keyNamesVersion: 'mls_key_names_version', // keyMigration.js sets '1' once the old names are copied (6B), '2' once deleted (6C)
    },
    // In neither app's backup.
    shared: {
        // Written by MDS's "Send roster to Lineup Strategist", consumed (and removed) by MLS. A
        // transient hand-off signal, not a setting, so neither app backs it up or restores it.
        handoffRoster: 'shared_handoff_roster',
        sleeperLeagueId: 'shared_sleeper_league_id', // legacy MDS -> MLS league-ID hand-off; MLS only removes it now
        // '1' when this browser opted out of the site's visitor counts (?nocount=1, js/shared/analytics.js,
        // improvements A1). Site-wide, so in neither app's backup and kept by both apps' resets.
        analyticsOptOut: 'shared_analytics_optout',
        // 'light' or 'system'; none means dark (improvements M19). One choice for the whole site, so in neither app's backup
        // and kept by both apps' resets. js/theme.js spells it too: it runs before the first paint and can't import.
        theme: 'shared_theme',
    },
    // In neither app's backup.
    tscore: {
        // Draft Strategist's T-Score labels, from the preseason sheets, and when it read them (js/mds/tscoreSheets.js, improvements F15).
        cache: 'tscore_cache',
        cacheFetchedAt: 'tscore_cache_fetched_at',
        pageCache: 'tscore_page_cache', // the T-Score page's preseason tables, saved by its old Sync button; nothing writes it since T3
        // The In-Season tab's last loaded sheet (improvements T1): { wr, rb, te, weights, fetchedAt }, drawn at once on
        // the next visit and kept when the sheet can't be reached. Only the T-Score page reads it.
        inSeasonCache: 'tscore_inseason_cache',
        keyNamesVersion: 'tscore_key_names_version', // keyMigration.js sets '1' once the old names are copied (6B), '2' once deleted (6C)
    },
};

// --- DYNAMIC KEYS ---
// One MDS player pool per draft profile (see js/mds/storage.js, DRAFT PLAYER-POOL STORAGE).
export const MDS_DRAFT_POOL_PREFIX = 'mds_players_';
export const mdsDraftPoolKey = (draftId) => MDS_DRAFT_POOL_PREFIX + draftId;

// Every key above as a flat list per owner. Dynamic keys are listed with a <placeholder>.
export const STORAGE_KEYS = {
    mds: [...Object.values(KEYS.mds), mdsDraftPoolKey('<draftId>')],
    mls: Object.values(KEYS.mls),
    unowned: [...Object.values(KEYS.shared), ...Object.values(KEYS.tscore)],
};

// IndexedDB databases (not part of any backup -- both are re-fetchable caches).
export const IDB_DATABASES = {
    lineupStrategist: { name: 'LineupStrategistDB', stores: ['sleeperData'] }, // js/shared/storage/idb.js
    sleeperPlayerMap: { name: 'mls_sleeper_cache', stores: ['players'] },      // js/shared/api/sleeper.js (read by both apps since 2C)
};

// --- RETIRED KEYS ---
// Keys nothing reads or writes any more, kept here only so the app that owned them can remove a
// leftover copy on load (js/mls/init.js, STARTUP CLEANUP; removeRetiredKeys in keyMigration.js for the T-Score ones).
// Not in KEYS or STORAGE_KEYS.
// When the preseason T-Score sheets were last synced: only the T-Score page's "Sheet data: …" line read it, and that
// went with the Sync button (improvements T3). Its old name stays in the OLD NAMES table below for good.
const TSCORE_CACHE_UPDATED = 'tscore_cache_updated';
export const RETIRED_KEYS = {
    mls: [
        'mls_best_available_collapsed', // the Dashboard's Best Available card fold (improvements S5); unread since S12
    ],
    // Removed on load by both pages that copy the old T-Score cache names (Draft Strategist and T-Score).
    tscore: [TSCORE_CACHE_UPDATED],
};

// --- OLD NAMES (before refactor chunk 6B) ---
// Until 6B, MDS's keys started with ds_, MLS's with mds_season_ or mls_, and the hand-off and
// T-Score cache keys with mds_. This is the permanent old -> new table: keyMigration.js copies
// a browser's old keys to their new names on load, and Restore renames the keys in old backup
// files. Since 6C each page deletes the old copies of the keys it renamed, but a browser that
// hasn't opened a page since before 6B still holds that page's old keys, and old backup files
// keep them for good. So the table is permanent, and the filters below still have to tell old
// names apart from today's mds_ keys. Apart from js/boot.js, this is the only place an old name
// is spelled.
export const LEGACY_MDS_PREFIX = 'ds_';
export const LEGACY_MLS_PREFIX = 'mds_season_';
export const LEGACY_KEY_RENAMES = {
    // Whole names, checked first.
    exact: {
        mds_handoff_roster: KEYS.shared.handoffRoster,
        mds_tscore_cache: KEYS.tscore.cache,
        mds_tscore_cache_updated: TSCORE_CACHE_UPDATED, // retired (RETIRED_KEYS.tscore): copied, then removed
    },
    // Then prefixes: the rest of the name stays (ds_players_<draftId> -> mds_players_<draftId>).
    prefixes: [
        [LEGACY_MDS_PREFIX, MDS_PREFIX],
        [LEGACY_MLS_PREFIX, MLS_PREFIX],
    ],
};

// The new name of an old key. Any other key, a current name included, comes back unchanged.
export function renamedKey(k) {
    if (Object.prototype.hasOwnProperty.call(LEGACY_KEY_RENAMES.exact, k)) return LEGACY_KEY_RENAMES.exact[k];
    for (const [from, to] of LEGACY_KEY_RENAMES.prefixes) {
        if (k.startsWith(from)) return to + k.slice(from.length);
    }
    return k;
}

export const isLegacyKey = (k) => renamedKey(k) !== k;

// --- BACKUP / RESTORE OWNERSHIP ---
// The key filters each app's Backup, Restore, Hard Reset / Factory Reset use. Moved here from
// getMdsOwnedKeys() and getMlsOwnedKeys() (now js/mds/backup.js and js/mls/backup.js) in 1B. js/boot.js's
// rescue backup keeps its own copy of the *OrLegacy* filters on purpose: it has to work when no
// module has loaded, so keep it in step by hand if these ever change
// (tests/unit/bootKeyFilters.test.mjs checks it).
//
// isMdsOwnedKey / isMlsOwnedKey: the app's keys under today's names -- what Backup exports. MLS's
// old mds_season_* keys and the old hand-off and T-Score names also start with mds_, so MDS's
// filter has to leave every old name out.
export function isMdsOwnedKey(k) {
    return k.startsWith(MDS_PREFIX) && !isLegacyKey(k);
}

export function isMlsOwnedKey(k) {
    return k.startsWith(MLS_PREFIX);
}

// --- SEND TO ANOTHER DEVICE (improvements S69) ---
// What "Send to another device" leaves out and the receiving device keeps as it has it: this browser's own state (folds,
// banners and tips you closed, logs, alerts, bookkeeping), not your data. Export Backup still carries all of it. A new
// key travels unless it's added here.
const DEVICE_KEYS = {
    mds: ['clockAlerts', 'draftsPremigrationBackup', 'hideGuideBanner', 'hideInstallBanner', 'hideMlsBanner', 'menuCollapsed', 'mobileCollapsePref', 'reloadSpot',
        'rookieDrafts', 'sendDone', 'tipsSeen', 'keyNamesVersion'],
    mls: ['autoSubTipShown', 'clinchWeekEnd', 'dontStartHint', 'hasOptimized', 'hasSeenRankingsToast', 'hideDraftBanner', 'hideGuideBanner',
        'hideSleeperSyncBanner', 'keyNamesVersion', 'kickoffs', 'leagueCardsCollapsed', 'lineupNeedsCollapsed', 'menuCollapsed', 'paidHintDismissed',
        'playerRecapOpen', 'reloadSpot', 'scoreboardFolds', 'seasonBackup', 'sendDone', 'setupFolds', 'starterAlerts', 'starterAlertsSent',
        'stillInPlayFolded', 'syncLogs', 'tipsSeen', 'toolFolds'],
};
/** Does this key (today's name or an old one) stay on its own device? `page` is 'mds' or 'mls'. */
export const isDeviceKey = (page, k) => DEVICE_KEYS[page].some(name => KEYS[page][name] === renamedKey(k));

// The app's keys under today's names or their old ones -- what Restore, Hard Reset and Factory
// Reset clear, so an old copy can't outlive a reset.
export const isMdsOwnedOrLegacyKey = (k) => isMdsOwnedKey(k) || k.startsWith(LEGACY_MDS_PREFIX);
export const isMlsOwnedOrLegacyKey = (k) => isMlsOwnedKey(k) || k.startsWith(LEGACY_MLS_PREFIX);
