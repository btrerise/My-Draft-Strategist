# Network calls: what each page asks for, and what to trim (improvements Q2)

Research for runbook card Q2 ("are API calls as efficient as they can be?"), 2026-12-12, on main at b874820 (after W6).
F25 and F26 already cut Sync All (one Sleeper user per sync, the player file only when its ETag changes, leagues fetched
6 at a time); this covers everything else. No app code changed.

## How it was measured

`cd tests && npm run network` (`tests/tools/network.tool.mjs`): the specs' offline setup (Sleeper from
`tests/fixtures/sleeper/`, the clock at Tuesday of week 2), with ESPN's scoreboard, FantasyCalc, the FFC proxy and the
T-Score sheets stubbed, and `fetch()` wrapped to note which module asked. Steps: first visit, adding a league, reload,
each tab, the matchup simulator, the Scoreboard's week arrows, Sync All with 1 league, then the league cloned to 20
(reload, Sync All, tabs); a second run with Sleeper's state at week 14 (what grows with the week); T-Score and Draft
Strategist (first visit, reload, each tab, Quick-Start). A separate run with service-worker network events on counted
the site's own files per reload.

Sizes: this container can't reach Sleeper, ESPN, the CDNs or the live site (the network policy refuses them), so sizes
are F26's curl measurements (2026-11-16) where it took them, and marked "not measured" otherwise. Headshots
(sleepercdn.com) are aborted in the tests, so their repeats in the log are the test's doing: a real browser keeps them.

## Every call

Count = requests in the recorded step. "Per league" scales with the number of leagues; "per week" with the NFL week.

| Endpoint | Who asks | When, how many | Size (gzip / unpacked) | Kept where | How fresh it needs to be |
| --- | --- | --- | --- | --- | --- |
| Sleeper `state/nfl` | `mls/state.js`; also `sim/matchup.js`, `week/weekWatch.js`, `leagues/importAll.js` | 1 per load; **1 more per simulator run**; 1 when the page returns after an hour away | tiny | not kept | Changes Tuesday/Wednesday. Once a load is right |
| ESPN `scoreboard?week=N` | `mls/state.js` `refreshGameTimes`; `week/thisWeek.js` for another week | 1 per load (shared in flight), 1 per other week shown | 20 KB / 0.24 MB | memory + `mls_kickoffs` (first draw) | Kickoff times: per week. Game state: during games |
| Sleeper `players/nfl` | `shared/api/playerMapWorker.js` (worker) | adding a league; each Sync All (ETag check, F26) | 2.6 MB / 14.7 MB, 0 bytes when unchanged | IndexedDB, slimmed (F26) | 10 min CDN copy. Done (F26) |
| Sleeper `user/<name>` | `leagues/sync.js` | 1 per Sync All (F26) | tiny | not kept | Rarely changes |
| Sleeper `league/<id>`, `/users`, `/rosters` | `leagues/sync.js` (Sync All, 6 at a time) | 3 per league per Sync All (60 for 20) | small (not measured) | localStorage (the league) | Rosters: minutes (injuries, waivers). League/users: rarely change |
| Sleeper `league/<id>/traded_picks` | `leagues/sync.js` | per dynasty league per Sync All | small | the league | Rarely changes |
| Sleeper `league/<id>/matchups/<w>` | `week/thisWeek.js` (This week card), `sim/matchup.js`, `sim/playoffOdds.js`, `week/seasonView.js`, `lineup/gameInfo.js`, `week/statSheet.js` | **1 per league per load** (20 for 20 leagues); 1 more per simulator run; playoff odds and the season view: 1 per league per finished week | small (not measured) | memory for the visit (playoff odds, season view) | Current week: during games. **Finished weeks: never change** |
| Sleeper `league/<id>/transactions/<w>` | `scout/recentDrops.js` (this week and last), `power/tradeLine.js` (Roster tab's past trade), `scout/faabHistory.js` | **2 per league per load** (40 for 20 leagues); **every week of the season on each Roster-tab visit** (14 at week 14, again after a reload) | small to medium (not measured) | memory for the visit; FAAB bids of finished weeks in IndexedDB | Current week: minutes. **Finished weeks: almost never change** |
| Sleeper `projections/nfl/regular/<s>/<w>` | `lineup/gameInfo.js` (two paths), `sim/matchup.js`, `sim/playoffOdds.js`, `week/thisWeek.js` | 2 per load, +1 Lineup tab, +1 Dashboard, +1 Scoreboard, +1 simulator (week 14 run: 6 in one visit) | not measured (whole league's week, like stats: ~70 KB / ~0.5 MB) | `State.lineupProjections` (5 min) for gameInfo only; the others keep their own or none | Minutes to an hour (Sleeper updates through the week) |
| Sleeper `stats/nfl/regular/<s>/<w>` | `sim/winChance.js` history, `week/thisWeek.js` live, `week/statSheet.js`, `week/seasonView.js` | 1 per load (live week); history once per browser: 18 last-season weeks + this season's (31 at week 14) | 71 KB / 0.48 MB each | IndexedDB for good (finished weeks); live week not kept | Live week: during games. Finished: never change. Fine as is |
| Sleeper `players/nfl/trending/add` | `scout/dropPicks.js`, `scout/topAvailable.js` | 1 per hour (memory) | small | memory, 1 hour | Hours. Fine |
| Sleeper `league/<id>/winners_bracket`, `draft/<id>`, `draft/<id>/picks` | `week/seasonView.js` | per league, season view only | small | memory (bracket 2 min) | End of season |
| `/api/fantasycalc` (Pages Function) | `rankings/rosFetch.js`, `scout/marketDisconnect.js`, Trade Analyzer | per tap | not measured | edge 3 h fresh / 24 h kept; browser 1 h | Hours (FantasyCalc's terms). Fine |
| `/api/ffc/<format>` (Pages Function) | `mds/market.js` (Quick-Start, Fetch) | per tap | not measured | edge 6 h; browser 1 h | Daily. Fine |
| Sleeper `api.sleeper.com/projections/nfl/<season>` (ADP) | `mds/market.js` | per tap | not measured (large: every player's season line) | not kept | Daily |
| Sleeper `draft/<id>`, `/picks`, user, league, users | `mds/sleeperSync.js` live sync | **picks every 3 s while Live Sync is on** (1,200 an hour), the rest once (session cache) | picks: grows with the draft | memory (metadata only) | Picks: seconds, during a draft only |
| Google Sheets CSV ×4 | `tscore/inSeason.js` | 4 on a T-Score visit when the saved copy is 12 hours old, incomplete or the page is reloaded (Q2f; was every visit) | small | localStorage | Weekly (owner's sheet) |
| cdnjs PapaParse 5.4.1 | `<script>` on all three pages | 1 per load (browser cache) | ~7 KB gzip | browser cache only: **not in the service worker** | Never changes (pinned version) |
| jsDelivr MathJax 3 | `tscore/main.js` | 1 when The Research's equation is near (T2; was every load) | 1.1 MB, unzipped | browser cache only | Never changes |
| The site's own files | service worker, stale-while-revalidate | the page on every load, its files once a day (Q2d; was every file on every load: 165 on `/lineup/`, 72 on `/`, 26 on `/t-score/`) | 304s from Cloudflare (`max-age=0, must-revalidate`) | Cache Storage | Only when `CACHE_NAME` moves (every served change bumps it) |
| Umami `script.js` | `shared/analytics.js` | 1 per load (not on localhost) | small | browser cache | n/a |

Nothing in Lineup Strategist polls on a timer: the starter alert's quiet Sync All (F26 keeps the player file 10 min) and
the week check after an hour away are the only background calls.

## What's wasted

1. **Finished weeks fetched again every visit.** The Roster tab's past-trade line asks for every week's transactions
   on each visit (and again after a reload): 14 requests at week 14 for one league. The page load asks for last week's
   transactions for every league (Recent drops): 20 of the 40 per load with 20 leagues are for a week that's over.
   Playoff odds and the season view re-fetch every finished week's matchups each visit. FAAB history already keeps
   finished weeks in IndexedDB; these three don't.
2. **Draft Strategist's live sync polls every 3 s without limits.** It keeps going while the tab is hidden (Chrome only slows it to once
   a minute after 5 minutes hidden), after the draft is complete, and starts a new tick even if the last one hasn't answered (no in-flight guard), so a slow phone
   can stack requests. 1,200 requests an hour per open tab, each the whole pick list.
3. **The service worker revalidates every file on every load.** Stale-while-revalidate serves the cached copy first
   (so it doesn't slow the first paint) but then asks the network for all 165 Lineup Strategist files, each a 304.
   Every served change already bumps `CACHE_NAME`, which re-precaches on install, so for precached files the
   revalidation is redundant: it's phone data, battery and radio time on every open, and Cloudflare requests.
4. **This week's projections downloaded by four modules.** `gameInfo.js` keeps a 5-minute copy, but `sim/matchup.js`,
   `sim/playoffOdds.js` and `thisWeek.js` fetch their own, and `gameInfo.js`'s two paths (`ensureLineupProjections` and
   the lineup refresh) can both start one at load (2 on every reload). Six downloads of the same file in the week-14
   visit.
5. **The simulator re-asks what the page has.** `sim/matchup.js` fetches `state/nfl` and this week's matchups, both
   already loaded by the page (State, and This week's per-league matchups).
6. **Third-party scripts outside the service worker.** PapaParse (all pages) is a pinned file from cdnjs: an extra
   origin's DNS and TLS on a first visit, and CSV import fails offline. MathJax loaded on every T-Score visit until T2.

Not waste (checked): ESPN once per load (F26's correction stands); the player file (F26); FantasyCalc and FFC (shared
edge copies); trending (1 h); finished weeks' stats (IndexedDB); Sync All's per-league league/users/rosters (owner's
F26 choice: fresh rosters for injury news; league and users are small).

## Proposed cards, ranked by saving for the effort

| # | Card | Saves | Effort | Notes |
| --- | --- | --- | --- | --- |
| 1 | **Live draft sync: pause when hidden, one tick at a time, stop when the draft is complete** (`mds/sleeperSync.js`) | up to 1,200 requests an hour per open tab; no stacked ticks on a slow phone | Small | Resume with an immediate tick on `visibilitychange`. Spec: fake clock, hidden tab makes no requests, a complete draft stops the timer. Draft season only, so schedule before next August |
| 2 | **Finished weeks' transactions and matchups kept in IndexedDB** (`power/tradeLine.js`, `scout/recentDrops.js`, `sim/playoffOdds.js`, `week/seasonView.js`) | Roster tab: ~13 of 14 requests per league per visit at week 14; load: 20 of 40 with 20 leagues; season view and playoff odds: every finished week | Small to medium | Follow `faabHistory.js`'s `faab_bids2_` pattern (a week is settled once the NFL week is 2 past it). Ask the owner whether a commissioner's late reversal matters (a Sync All could clear them) |
| 3 | **One shared weekly projections copy** (`shared/api/sleeperStats.js` `getWeeklyProjections`: in-flight sharing + 5-min memory per season/week; callers use it) | 1 to 5 projection downloads per visit | Small | `LINEUP_PROJECTION_TTL_MS` already is the freshness; moves into the API module. Also lets the simulator reuse State's NFL week and This week's matchups (finding 5) |
| 4 | **Cache-first for precached files in the service worker** (`sw.js`) | 165 / 72 / 26 requests per load (304s) | Small code, careful testing | Done in Q2d, with a check once a day, the owner's pick. The A1 lesson (an HTML page stored as a script) and deploy skew need specs; the `CACHE_NAME` rule makes it safe. Navigations stay network-first. A `sw.js` behavior change: middle-number bump |
| 5 | **Self-host PapaParse and precache it** (3 HTML files, `sw.js` `PRECACHE_ASSETS`) | one third-party origin per first visit; CSV import works offline | Small | Pinned 5.4.1, MIT. MathJax: load only when the T-Score page shows a formula (medium, separate) |
| 6 | **T-Score sheets: skip the refetch if the saved copy is under N minutes old** | 4 requests per T-Score visit | Small | Done in Q2f: 12 hours, the owner's pick |

Not proposed: ESPN (already once per load), Sync All's per-league requests (F26), FantasyCalc / FFC (edge cached).

## Left open

- Sizes marked "not measured": this container's network policy refuses Sleeper, ESPN, Google and the CDNs. A session
  with those hosts allowed can fill them in with curl (F26's method), or the owner can read them from a phone's
  DevTools.
- The week-14 run serves weeks 3 to 13 of 2026 as 404 (no fixtures), so its stats history re-fetched them on the next
  visit; with real answers they stay in IndexedDB. Its transaction and projection counts don't depend on that.
