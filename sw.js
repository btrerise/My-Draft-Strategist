// Service Worker with Dynamic Runtime Caching for Root and /lineup/ apps
//
// CACHING STRATEGY (changed in v2.8.0)
// -----------------------------------
// This used to be network-first for EVERY same-origin GET, with the cache consulted only
// when the network threw. That made the precache list below almost pointless: the assets were
// downloaded and stored on install, and then every subsequent page load still waited on the
// network for each of them anyway, using the cache purely as an offline backstop. On the
// connection this app is actually used on -- a phone, mid-draft or minutes before kickoff,
// often on congested stadium or cellular data -- that meant waiting on the network for a
// ~6,700-line mls.js and a ~3,900-line styles.css before anything could render.
//
// Now the strategy is split by request type:
//
//   * Navigations (HTML documents) stay NETWORK-FIRST. The document is the thing that
//     references everything else, so fetching it fresh is how a deploy gets picked up at all.
//     It's also the smallest of these requests. Offline, the saved copy of that page answers whatever
//     its query string, and an address never saved gets the page it's under (improvements Q2d).
//
//   * Files in PRECACHE_ASSETS are CACHE-FIRST, checked again at most ONCE A DAY (improvements Q2d; it was
//     every load, 211 requests on /lineup/). A deploy doesn't wait for that check: it raises CACHE_NAME,
//     and installing the new worker downloads them all. The daily check is a safety net (owner's choice)
//     for a file that was saved wrong. Until 10 minutes after an install every load checks, since an edge
//     still on the previous deploy can hand the new worker an old file. A check serves the
//     cached copy and fetches in the background, like the next group.
//
//   * Other static assets (images, or a file this worker's list doesn't have) are STALE-WHILE-REVALIDATE.
//     The cached copy is returned immediately -- no network wait on the render-blocking path -- while a
//     fresh copy is fetched in the background and stored for next time.
//
//   * Anything else same-origin keeps the old network-first behavior.
//
// DEPLOY NOTE: because assets are served from cache first, bumping CACHE_NAME on every deploy
// is now load-bearing rather than optional. The activate handler deletes every cache whose key
// doesn't match, so a bump forces all clients onto the new files on their next load. Without one, a
// changed file can take a day to reach a returning visitor.
//
// VERSIONING CACHE_NAME (owner's decision, refactor chunk 8A): it versions this service worker, not
// either app. One cache serves all three pages, and any new name clears the old cache equally.
//   * Last number (v2.8.70 -> v2.8.71): every deploy. Each branch bumps it once, above main's.
//   * First number (v2.10.x -> v3.0.0): the owner's call. v3 (F61, 2026-12-23) is when both apps began showing this
//     number, in place of their own (Draft v2.7, Lineup v2.15.0).
//   * Middle number (v2.8.x -> v2.9.0): when this file's own behavior changes -- the caching
//     strategy, what works offline, how old caches are cleared -- as v2.8.0 marked the strategy
//     change above. App features don't move it; they go in CHANGELOG.md.
const CACHE_NAME = 'draft-strategist-v3.1.52';  // Update this version on EVERY deploy - see note above
// Both apps show this number at the foot of their Setup tab (js/shared/ui/releaseLabel.js), as the release a browser is
// running. Keep the 'draft-strategist-vX.Y.Z' form: the label reads it.

// Core assets to pre-cache immediately on install.
//
// Every file in /lineup/'s module graph (js/mls/main.js and its imports) has to be listed
// here. A module <script> fails as a whole if any static import fails, so a first offline load
// with even one of those imports uncached is a blank Lineup page -- stale-while-revalidate only fills the
// gap after an online visit has already requested each file. When adding an `import` to any
// lineup module, add the file here too. js/mls/sim/worker.js needs listing separately: it's loaded
// by `new Worker(...)` in js/mls/sim/ui.js, not imported, so it's outside the graph.
//
// Note cache.addAll is all-or-nothing: one 404 in this list and NOTHING gets precached (the
// .catch below swallows it silently). Renaming or deleting a file means updating this list.
const PRECACHE_ASSETS = [
    '/',
    '/index.html',
    '/css/base.css',
    '/css/mds.css',
    '/css/mls.css',
    '/css/tscore.css',
    '/fonts/outfit-latin.woff2',      // improvements S17: the site's font, self-hosted (css/base.css)
    '/fonts/outfit-latin-ext.woff2',
    '/images/mds-mark.png',           // the logos in the pages' headers, menus and heroes (improvements Q2d)
    '/images/mds-logo.webp',
    '/images/mds-logo-light.webp',    // the light theme's (improvements M19)
    '/images/mls-favicon.svg',
    '/images/mls-logo.svg',
    '/images/mls-logo-light.svg',    // the light theme's (improvements M19)
    '/js/mds/main.js',               // the root page's app script (a module)
    // main.js's static imports (one missing file and the whole module graph fails):
    '/js/mds/migrateKeys.js',        // first import: the 6B storage-key rename
    '/js/mds/init.js',
    '/js/mds/storage.js',
    '/js/mds/savedDrafts.js', // F59: the Saved drafts list, and deleting one
    '/js/mds/save.js', // F59: draft saves, and the full-storage message
    '/js/mds/state.js',
    '/js/mds/tips.js',
    '/js/mds/pwa.js',
    '/js/mds/ui.js',
    '/js/mds/gestures.js',
    '/js/mds/settings.js',
    '/js/mds/backup.js',
    '/js/mds/sendDevice.js', // S69: what Send to another device sends and saves
    '/js/mds/sleeperSync.js',
    '/js/mds/queue.js',
    '/js/mds/import.js',
    '/js/mds/market.js',
    '/js/mds/tracker.js',
    '/js/mds/trackerPlace.js',        // F57, F80: your place in the Tracker
    '/js/mds/board.js',
    '/js/mds/pickOwner.js',           // F65: who has a traded pick, on the Board and in the legend
    '/js/mds/team.js',
    '/js/mds/lineupSlots.js',
    '/js/mds/teamPane.js',            // M13: your team beside the Tracker
    '/js/mds/draftRows.js',           // S74, S42: your drafts, the rules
    '/js/mds/moveRankings.js',        // S69, S74: another list for a draft, with its picks kept
    '/js/mds/rookieRankings.js',      // S74: one list for your rookie drafts of a kind
    '/js/mds/stillThere.js',          // S75: your next picks, and each player's chance of lasting to them
    '/js/mds/setupSteps.js',          // S42: the Dashboard's setup, a line per step
    '/js/mds/draftsCard.js',          // S74, S42: and the Dashboard's card
    '/js/mds/headshots.js',          // improvements F3: board and Team tab headshots
    '/js/mds/handoff.js',
    '/js/mds/recap.js',
    '/js/mds/export.js',
    '/js/mds/affinity.js',
    '/js/mds/rookieTeam.js',          // S76 (improvements): your team in a rookie draft
    '/js/mds/rookieTeamView.js',
    '/js/mds/auction.js',             // F67 (improvements): an auction's prices and budgets
    '/js/mds/auctionCells.js',
    '/js/mds/playerCard.js',          // a player's card: tap his name (improvements U3c, U2c)
    '/js/mds/cardFacts.js',
    '/js/mds/clockAlerts.js',         // N4 (improvements): the on-the-clock alert in a live draft
    '/js/mds/clockAlertRules.js',
    '/js/mds/hiddenTimer.js',
    '/js/mds/hiddenTimerWorker.js',   // new Worker(), not an import
    '/js/mds/setupGuide.js',
    '/js/mds/rankingChanges.js',
    '/js/mds/whatChanged.js',
    '/js/mds/uploadPreview.js',       // 8C: rankings upload preview
    '/js/mds/adpSeason.js',           // F38 (improvements): which season's Sleeper ADP to ask for
    '/js/mds/tscoreSheets.js',        // F15 (improvements): the preseason T-Score sheets
    '/js/mds/badges.js',              // S10 (improvements): badge markup shared with the legend
    '/js/mds/legend.js',              // S10 (improvements): the Guide's badge legend
    '/js/boot.js',                    // plain script, first on every page
    '/js/theme.js',                   // plain script in every page's head: light or dark before the first paint (M19)
    '/js/menuState.js',               // plain script in both apps' head: the menu open or collapsed on very wide windows (M15)
    // The libraries, the site's own copies (js/vendor/README.md, improvements Q2e): a <script> on every page, then loadScriptOnce
    '/js/vendor/papaparse.min.js',
    '/js/vendor/html2canvas.min.js',
    '/js/vendor/xlsx.full.min.js',
    '/js/shared/globals.js',          // module on every page; assigns the shared window.* names
    '/js/shared/analytics.js',        // module, last on every page: Umami visitor counts on the live site only (A1)
    // globals.js's static imports (a module graph like mls.js's -- one missing file and the
    // module fails as a whole, taking every window.* helper with it):
    '/js/shared/draftOrder.js',
    '/js/shared/pickKey.js',
    '/js/shared/power.js',             // S76 (improvements): Power Rankings' math, in both apps
    '/js/shared/rankings/rankingIndex.js',
    '/js/shared/eachLimited.js',
    '/js/shared/names.js',
    '/js/shared/headshotGuard.js',    // improvements H1a: no more photo requests after a block
    '/js/shared/net.js',
    '/js/shared/titles.js',          // E1: the league titles you've won, for the Guide's octopus
    '/js/shared/html.js',
    '/js/shared/exportName.js',
    '/js/shared/freshness.js',        // 8B: "Updated 3 days ago" labels, all three pages
    '/js/shared/rankings/diagnostics.js',
    '/js/shared/rankings/uploadPreview.js', // 8C: preview shell + unmatched-name wording, both apps
    '/js/shared/rankings/compare.js',  // improvements S3: what changed between two rankings lists
    '/js/shared/ui/banners.js',
    '/js/shared/ui/chevron.js', // F11: a redrawn fold's chevron turns from the old one's angle, both apps
    '/js/shared/ui/confirm.js',
    '/js/shared/ui/delegate.js',
    '/js/shared/ui/feedbackForm.js',
    '/js/shared/ui/fileDrop.js',
    '/js/shared/ui/fieldError.js', // M5: an error under the field it's about
    '/js/shared/ui/flashButton.js',
    '/js/shared/ui/focusTrap.js',
    '/js/shared/ui/hiddenTabs.js', // S43: what's on screen, now that hidden tabs keep their layout; both apps
    '/js/shared/ui/modalLayout.js',
    '/js/shared/ui/prompt.js',     // S2: text-input dialog (renaming a ranking set)
    '/js/shared/ui/scriptLoader.js',
    '/js/shared/ui/exportImage.js',
    '/js/shared/ui/scrollShadows.js',
    '/js/shared/ui/setupChecklist.js',
    '/js/shared/ui/statusFeedback.js', // 8B: "Processing…" / success lines, both apps
    '/js/shared/ui/tabHash.js',
    '/js/shared/ui/guideToc.js',   // G1 (improvements): the Guide's table of contents, both apps
    '/js/shared/ui/toast.js',
    '/js/shared/ui/tips.js',             // one-time tips (improvements U3c)
    '/js/shared/ui/tooltips.js',
    '/js/shared/ui/releaseLabel.js', // F61: the running release, in both apps' version line
    '/js/shared/ui/themeSetting.js',
    '/sw.js',                         // read by releaseLabel.js, so the number is as old as the scripts
    '/js/shared/ui/viewTransition.js', // S16: tab and league transitions, both apps
    '/js/shared/ui/navMenu.js', // S26: Back closes the menu, arrow keys between tab-bar and menu items, both apps
    '/js/shared/ui/playerCard.js', // the player card's shell, and names as buttons (improvements U3a)
    '/js/shared/ui/seasonStats.js', // the player card's shell, and names as buttons (improvements U3a)
    '/js/shared/ui/sheet.js',   // M11: the shared side / bottom sheet (the badge legend opens in it), both apps
    '/js/shared/ui/menu.js',    // M9: a button's menu (the Lineup card's Share)
    '/js/shared/ui/notify.js',  // N2: notifications through the service worker, toast and title-flash fallbacks
    '/js/shared/support/askRules.js', // K4: when the sites may ask for a tip (pure rules)
    '/js/shared/ui/easterEggArt.js', // E1: the octopuses
    '/js/shared/ui/easterEggs.js',   // E1: the hidden surprises, both apps
    '/js/shared/ui/share.js',   // K2: "Share this site" (Web Share, else copy the link), all three pages
    '/js/shared/send/code.js', // S69: Send to another device, its code and lock
    '/js/shared/send/device.js', // and its sheets, both apps
    '/js/shared/storage/keys.js',
    '/js/shared/storage/keyMigration.js', // 6B: old -> new key names, on load and in Restore
    '/js/shared/storage/keepStorage.js', // F55: asks the browser to keep the saved data
    '/js/shared/storage/writeAll.js', // F40: saves that go together
    '/js/shared/storage/notSaved.js', // F40, F59: the full-storage message, both apps
    '/js/shared/storage/restoreBackup.js', // F39: Restore finishes or changes nothing
    '/js/shared/data/tscore.js',      // classic <script> on the root page; js/mds/ falls back to {} without it
    '/js/shared/data/byes.js',        // 7C: bye weeks by season, both apps (scripts/update-byes.mjs writes it)
    '/t-score/',
    '/t-score/index.html',
    '/js/tscore/main.js',             // the T-Score page's script (refactor 4B; was inline) -> shared names, html, keys
    '/js/tscore/inSeason.js',         // T1: the In-Season tab (fetches the published sheet, draws, saves a copy)
    '/js/tscore/inSeasonParse.js',    // T1: reads the In-Season CSVs by header name (pure)
    '/js/tscore/table.js',            // T4: sorting, the name search and the Player cell, for every player table
    '/lineup/',
    '/lineup/index.html',
    '/js/mls/main.js',                // the Lineup page's entry point (refactor 3A; was lineup/mls.js)
    '/js/mls/migrateKeys.js',         // first import: the 6B storage-key rename
    '/js/mls/constants.js',
    '/js/mls/save.js', // F40: leagues, lineups and rankings, and the full-storage message
    '/js/mls/seasonBackup.js', // F55: the end-of-season backup banner
    '/js/mls/seasonBackupRule.js',
    '/js/mls/scoring.js',
    '/js/mls/state.js',
    '/js/mls/tips.js',
    '/js/mls/foldMotion.js',
    '/js/mls/toolFolds.js',
    '/js/mls/jumpRow.js', // U6: the links at the top of Lineup and Scout
    '/js/mls/helpers.js',
    '/js/mls/nav.js',
    '/js/mls/backup.js',
    '/js/mls/sendDevice.js', // S69: what Send to another device sends and saves
    '/js/mls/init.js',
    '/js/mls/setupState.js',
    '/js/mls/startCard.js',
    '/js/mls/lineup/headshots.js',
    '/js/mls/playerCard.js',          // a player's card: tap his name (improvements U3a)
    '/js/mls/players.js',
    '/js/mls/lineup/earlyGames.js',
    '/js/mls/lineup/earlyRule.js',
    '/js/mls/lineup/gameInfo.js',
    '/js/mls/leagues/paidSettings.js',
    '/js/mls/leagues/setupFolds.js',
    '/js/mls/leagues/sync.js',
    '/js/mls/leagues/playoffData.js', // playoff chances (S55): standings and the weeks left, at sync
    '/js/mls/leagues/finishedWeeks.js', // finished weeks' transactions and matchups, kept in IndexedDB (Q2b)
    '/js/mls/leagues/lastSynced.js',
    '/js/mls/leagues/rosterChanges.js',
    '/js/mls/leagues/scoutResults.js',
    '/js/mls/leagues/handoff.js',
    '/js/mls/leagues/addPlayer.js',
    '/js/mls/leagues/manualInjuries.js',
    '/js/mls/leagues/manualMatch.js',
    '/js/mls/leagues/manualRecord.js',
    '/js/mls/leagues/manualResults.js',
    '/js/mls/leagues/importAll.js',
    '/js/mls/sos.js',
    '/js/mls/sosScale.js',
    '/js/mls/opponent.js',
    '/js/mls/badges.js',
    '/js/mls/legend.js',
    '/js/mls/trade/verdict.js',
    '/js/mls/trade/lineupImpact.js',
    '/js/mls/trade/lineupSection.js',
    '/js/mls/trade/fairness.js',       // S20: makeFair.js's verdict rule, which the Roster tab needs from start-up
    '/js/mls/trade/makeFair.js',
    '/js/mls/trade/fairSection.js',
    '/js/mls/trade/ideas.js',
    '/js/mls/trade/ideasState.js',
    '/js/mls/trade/ideasSection.js',
    '/js/mls/trade/openedIdea.js',
    '/js/mls/leagues/picks.js',
    '/js/mls/leagues/leftLeagues.js',
  '/js/mls/leagues/pastSeasonData.js',
  '/js/mls/leagues/pastSeasons.js',
    '/js/mls/leagues/renewal.js',
    '/js/mls/leagues/renewalPrompt.js',
    '/js/mls/trade/entries.js',
    '/js/mls/trade/picker.js',
    '/js/mls/trade/form.js',           // S20: its form, fitted to the league from start-up
    '/js/mls/scout/marketSets.js',
    '/js/mls/scout/marketSince.js',
    '/js/mls/rankings/marketMoves.js',
    '/js/mls/trade/rankValue.js',
    '/js/mls/lazy.js',                 // S20: loads scout/tab.js and sim/tab.js on first use, so they're listed here too
    '/js/mls/scout/tab.js',
    '/js/mls/sim/tab.js',
    '/js/mls/scout/engine.js',
    '/js/mls/scout/waivers.js',
    '/js/mls/scout/waiverShared.js',   // S20: what the other tabs use of waivers.js
    '/js/mls/scout/droppable.js',
    '/js/mls/scout/dropPicks.js',
    '/js/mls/scout/topAvailable.js',
    '/js/mls/scout/bestAvailable.js',
    '/js/mls/power/allLeagues.js',
    '/js/mls/scout/allLeaguesSearch.js',
    '/js/mls/scout/waiverScanner.js',
    '/js/mls/scout/waiverStatus.js',
    '/js/mls/scout/recentDrops.js',
    '/js/mls/scout/faab.js',
    '/js/mls/scout/faabHistory.js',
    '/js/mls/scout/faabSettings.js',
    '/js/mls/rankings/engine.js',
    '/js/mls/rankings/sets.js',
    '/js/mls/rankings/setView.js',   // S30: a saved ranking set, read-only, in the shared sheet
    '/js/mls/rankings/season.js',
    '/js/mls/rankings/nowAndLater.js',
    '/js/mls/rankings/changeSummary.js',
    '/js/mls/rankings/moveChips.js',
    '/js/mls/rankings/displayRanks.js', // improvements F6: Lineup/Roster position ranks as the Waiver Wire shows them
    '/js/mls/rankings/uploadPreview.js',
    '/js/mls/rankings/fileCheck.js',
    '/js/mls/rankings/uploadWeek.js',
    '/js/mls/rankings/weeklySets.js',
    '/js/mls/rankings/dashWeekly.js', // improvements S80: Weekly rankings on the Dashboard
    '/js/mls/scout/marketDisconnect.js',
    '/js/mls/scout/marketValues.js',   // S20: which market values are in use
    '/js/mls/rankings/rosFetch.js',
    '/js/mls/rankings/marketFormats.js',
    '/js/mls/rankings/marketForLeagues.js',
    '/js/mls/settings.js',
    '/js/mls/trade/valueCurve.js',
    '/js/mls/trade/waiverValue.js',
    '/js/mls/trade/export.js',
    '/js/mls/render/rookies.js',
    '/js/mls/render/roster.js',
    '/js/mls/render/rosterChanges.js',
    '/js/mls/render/rosterShare.js',
    '/js/mls/commish/checkPage.js', // the Commissioner page (S70, S71)
    '/js/mls/commish/lineupCheck.js',
    '/js/mls/commish/orderData.js',
    '/js/mls/commish/page.js',
    '/js/mls/commish/share.js',
    '/js/shared/rookieOrder.js',
    '/js/mls/render/lineup.js',
    '/js/mls/render/lineupDetails.js', // what a Lineup row adds to his card: its badges' meanings, Lock (improvements S32)
    '/js/mls/render/dashboard.js',
    '/js/mls/render/leagueCards.js',
    '/js/mls/render/leaguePanel.js',
    '/js/mls/week/supportAsk.js',     // the Final-week ask and the season thank-you (improvements K4)
    '/js/mls/scores.js',               // Q1: kickoffs and game states from Sleeper's scores
    '/js/mls/week/thisWeek.js',       // the Dashboard's This week card (improvements S21)
    '/js/mls/week/pastLineup.js',     // the Lineup tab's past week, read-only (improvements S41)
    '/js/mls/week/scoreboard.js',
    '/js/mls/week/weekWatch.js',
    '/js/mls/week/playerRecap.js',    // the Scoreboard's MVPs & LVPs (improvements S22)
    '/js/mls/week/playoffStatus.js',  // a playoff week: title game, consolation, bye or season over (improvements S62)
    '/js/mls/week/playoffBrackets.js', // each league's brackets, loaded with the week's matchups (improvements S62)
    '/js/mls/week/seasonRecap.js',    // the Season's and Playoffs' MVPs & LVPs, added up (improvements S47)
    '/js/mls/week/draftValue.js',        // steals of your drafts: pick cost against finish
    '/js/mls/week/seasonView.js',     // their fetching and drawing
    '/js/mls/week/playoffPicture.js', // Your playoff picture at the top of the Playoffs view (improvements S47b)
    '/js/mls/week/statSheet.js',      // his stats on the player card (improvements S57)
    '/js/mls/week/autoSubs.js',       // auto-subs you name in the stat sheet, counted on the Scoreboard (improvements F32)
    '/js/mls/week/statLine.js',       // players' stat lines under their points (improvements S57)
    '/js/mls/week/rootFor.js',        // the Scoreboard's Who to root for (improvements S27)
    '/js/mls/week/lastWindow.js',     // the Scoreboard's Final Window (improvements S36)
    '/js/mls/week/optimalLines.js',      // the Final Window's optimal stat lines (improvements S37)
    '/js/mls/week/lastWindowWorker.js', // its simulation, in a module worker (improvements S36)
    '/js/mls/week/recapLines.js',
    '/js/mls/week/shareImage.js',
    '/js/mls/shortcuts.js',
    '/js/mls/power/shared.js',
    '/js/mls/power/futureValue.js',
    '/js/mls/power/competingSettings.js',
    '/js/mls/power/directionLabels.js',
    '/js/mls/power/rosterCard.js',
    '/js/mls/power/snapshot.js',
    '/js/mls/power/pastTrades.js',
    '/js/mls/power/tradeLine.js',
    '/js/mls/lineup/issues.js',
    '/js/mls/lineup/byeCrunch.js',
    '/js/mls/lineup/flexChoice.js',
    '/js/mls/lineup/kickoffOrder.js',
    '/js/mls/lineup/starterAlert.js',      // N2: the starter alert before each kickoff window
    '/js/mls/lineup/starterAlertRules.js', // N2: its pure rules (windows, who to name, the text)
    '/js/mls/scout/waiverInsights.js',
    '/js/mls/sim/matchup.js',
    '/js/mls/sim/ui.js',              // -> sim/stats.js, spawns sim/worker.js
    '/js/mls/sim/stats.js',
    '/js/mls/sim/winChance.js',       // spawns its own sim/worker.js (S21)
    '/js/mls/sim/worker.js',          // new Worker(), not an import -- see above
    '/js/mls/sim/playoffs.js',        // playoff chances (S55): the season and bracket simulation
    '/js/mls/sim/playoffStrength.js', // -> each team's weekly mean and spread
    '/js/mls/sim/playoffOdds.js',     // -> runs them after the first paint
    '/js/mls/sim/playoffWorker.js',   // new Worker() (a module worker), not an import
    '/js/mls/sim/clinch.js',          // Clinch Watch (S59): what has to happen, proved and in words
    '/js/mls/week/clinchWatch.js',    // -> its Scoreboard section
    // their static imports outside js/mls/, and theirs:
    '/js/shared/rankings/parse.js',   // -> names.js
    '/js/shared/api/sleeper.js',
    '/js/shared/api/playerMapSlim.js',   // F26: the player fields the apps keep
    '/js/shared/api/playerMapWorker.js', // F26: downloads and slims the player file off the main thread
    '/js/shared/api/market.js',       // -> names.js
    '/js/shared/api/ffc.js',          // Fantasy Football Calculator, via /api/ffc/ (refactor 7A)
    '/js/shared/api/sleeperStats.js', // -> storage/idb.js
    '/js/shared/storage/idb.js'
];

// Extensions served straight from cache while refreshing behind the scenes. Deliberately
// excludes .html (see the navigation branch below) and anything that could be a data endpoint.
const STATIC_ASSET_RE = /\.(css|js|mjs|png|jpg|jpeg|gif|svg|webp|ico|woff2?|ttf|otf)$/i;

// Precached files, by path: served without asking the network while their copy is under a day old.
const PRECACHED_PATHS = new Set(PRECACHE_ASSETS);
const RECHECK_MS = 24 * 60 * 60 * 1000;
// A branch preview gets several pushes under one CACHE_NAME, so there every load checks, as it did everywhere before.
const IS_PREVIEW = self.location.hostname.endsWith('.pages.dev');

// A release can install while some edges still answer with the previous one, so the copies it installs aren't trusted: a
// file is checked on every load until one check comes this long after the install (/code-review). INSTALLED_KEY keeps
// this worker's own sw.js as it was installed, for that moment's Date; without it (a failed install) every load checks.
const SETTLE_MS = 10 * 60 * 1000;
const INSTALLED_KEY = '/installed-sw.js';
let installedAt;
function installTime() {
    installedAt ??= caches.open(CACHE_NAME).then((cache) => cache.match(INSTALLED_KEY))
        .then((res) => Date.parse(res?.headers.get('date')), () => NaN);
    return installedAt;
}

// Whether a saved copy can be used without checking it. Its age comes from the server's Date header, which a check
// renews even when the file hasn't changed. No date, or one ahead of this device's clock: check.
async function isSettled(url, cached) {
    if (IS_PREVIEW || url.search || !PRECACHED_PATHS.has(url.pathname)) return false;
    const checked = Date.parse(cached.headers.get('date'));
    const age = Date.now() - checked;
    return age >= 0 && age < RECHECK_MS && checked - await installTime() >= SETTLE_MS;
}

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => {
            return cache.addAll(PRECACHE_ASSETS.map(url => new Request(url, { cache: 'reload' })))
                // An edge still on the previous deploy answers a new file with index.html (isHtmlForAsset): drop
                // any such entry, so the first load fetches the real file instead of being served a page.
                .then(() => cache.keys())
                .then((requests) => Promise.all(requests.map((req) => cache.match(req).then((res) =>
                    (res && isHtmlForAsset(req, res)) ? cache.delete(req) : null))))
                .then(() => cache.match('/sw.js'))
                .then((res) => res && cache.put(INSTALLED_KEY, res))
                .catch(err => console.log('Precache partial failure (ignoring offline-only resources):', err));
        })
    );
    self.skipWaiting();
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((keys) => {
            return Promise.all(
                keys.map((key) => {
                    if (key !== CACHE_NAME) {
                        console.log('Deleting old cache:', key);
                        return caches.delete(key);
                    }
                })
            );
        }).then(() => self.clients.claim())
    );
});

// Stores a successful response without blocking whatever is waiting on the response itself.
// Cache writes are best-effort: a failure here (quota, storage disabled) must never turn into
// a failed page load, which is why nothing awaits this.
function cachePut(request, response) {
    if (!response || response.status !== 200) return;
    if (isHtmlForAsset(request, response)) return;
    const copy = response.clone();
    caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
}

// An HTML page where a script, stylesheet, image or font belongs (owner's bug report after improvements A1,
// 2026-11-03). Cloudflare Pages then had no 404.html, so it answered any path it didn't have -- a file added by a
// deploy that hadn't reached this visitor's edge yet -- with index.html and status 200, and Cloudflare's default
// Browser Cache TTL kept that in the browser for hours. Stale-while-revalidate then stored it as the script and
// served it on every load: js/shared/analytics.js "failed to load" until the phone's cache was cleared. The site
// has a 404.html now, so a missing file is a real 404, which is never stored; this still guards against a page sent
// with status 200 by anything in between. Such a response is never stored, and never preferred over a cached copy.
function isHtmlForAsset(request, response) {
    const path = new URL(request.url).pathname;
    if (!STATIC_ASSET_RE.test(path)) return false;
    return /^text\/html/i.test(response.headers.get('content-type') || '');
}

// The key a page is saved under, and looked up by offline: its address without the query string, so a shared link
// (/lineup/?ref=share) is the same page as /lineup/, not a second copy that ages on its own (improvements Q2d).
function pageKey(request) {
    const url = new URL(request.url);
    return new Request(url.origin + url.pathname);
}

// The page an address belongs to, for a navigation that can't be served from the network or its own cache entry --
// e.g. a deep link opened offline that was never visited before. The folder, not its index.html: Pages redirects that
// one (308), and a browser refuses a redirected response as the answer to a navigation.
function shellFor(pathname) {
    const app = pathname.match(/^\/(lineup|t-score)(\/|$)/);
    return app ? `/${app[1]}/` : '/';
}

self.addEventListener('fetch', (event) => {
    // Only handle GET requests
    if (event.request.method !== 'GET') return;

    // Skip cross-origin requests (like the Sleeper and FantasyCalc APIs) so they go straight to
    // the network untouched -- they must never be served from, or written to, the app shell cache.
    // Same for our own API routes (/api/..., Cloudflare Pages Functions such as the Fantasy
    // Football Calculator proxy): live data with its own caching, not part of the app shell.
    const url = new URL(event.request.url);
    if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) {
        return;
    }

    const isNavigation = event.request.mode === 'navigate';
    const isStaticAsset = !isNavigation && STATIC_ASSET_RE.test(url.pathname);

    if (isStaticAsset) {
        // --- CACHE-FIRST while settled, else STALE-WHILE-REVALIDATE ---
        event.respondWith(
            caches.match(event.request).then(async (cached) => {
                if (cached && await isSettled(url, cached)) return cached;
                // 'no-cache': ask the server, never the browser's own copy, or a check could prove nothing.
                const networkFetch = fetch(event.request, { cache: 'no-cache' })
                    .then((response) => {
                        // A page where the asset should be: keep the cached copy if there is one.
                        if (isHtmlForAsset(event.request, response)) return cached || response;
                        cachePut(event.request, response);
                        return response;
                    })
                    .catch(() => cached || Response.error());

                // Cached copy wins the race when there is one; the fetch above still runs to
                // completion in the background so the next load gets the fresh bytes.
                return cached || networkFetch;
            })
        );
        return;
    }

    // --- NETWORK-FIRST (navigations, and anything not recognised as a static asset) ---
    const key = isNavigation ? pageKey(event.request) : event.request;
    event.respondWith(
        fetch(event.request)
            .then((response) => {
                cachePut(key, response);
                return response;
            })
            .catch(async () => {
                // Fallback to cache if network fails (offline mode)
                const cached = await caches.match(key)
                    || (isNavigation && await caches.match(shellFor(url.pathname)));
                return cached || Response.error();
            })
    );
});
// A tap on a notification (js/shared/ui/notify.js, improvements N2): focus the page it names (data.url: '/lineup/' for
// Lineup Strategist's starter alerts, '/' for Draft Strategist's later) if a window has it open, else open it. '/' only
// matches Draft Strategist itself, never /lineup/ or /t-score/. Added in v2.10.0 (a middle-number bump: this file's own
// behavior changed). tests/unit/swNotificationClick.test.mjs runs it with a stubbed `self` and `clients`.
function samePage(clientUrl, target) {
    const path = new URL(clientUrl).pathname;
    if (target === '/') return path === '/' || path === '/index.html';
    return path === target || path.startsWith(target);
}

self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    const data = event.notification.data || {};
    const target = typeof data.url === 'string' && data.url.startsWith('/') ? data.url : '/';
    event.waitUntil(
        self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
            const open = list.find((c) => samePage(c.url, target));
            if (open && 'focus' in open) return open.focus();
            return self.clients.openWindow ? self.clients.openWindow(target) : undefined;
        })
    );
});
