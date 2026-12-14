# Kickoff times and game states without ESPN (card Q1, research)

Written 2026-12-11. Probed from a cloud session on that day; things I could not reach are marked **unverified**.

## What uses ESPN today

One call: `refreshGameTimes()` in `js/mls/state.js` reads
`site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?week=N&seasontype=2` (also `week/thisWeek.js` for
`?week=`). `parseEspnScoreboard` turns it into two things:

- `State.gameTimesByTeam`: team -> ISO kickoff. Used by kickoff order and FLEX/SFLEX ordering (`lineup/kickoffOrder.js`),
  the kickoff badge and auto-lock (`hasKickedOff`), Early Games (`lineup/earlyGames.js`, `earlyRule.js`), starter alerts
  (`starterAlert*.js`), the Scoreboard order, and the saved copy for the next visit's first render (F29).
- `State.gamesByTeam`: team -> `{ opp, home, state: pre|in|post, left }`. `state` feeds "game over" (`isGameFinal`), This
  week, Root for, the stat sheet and the stale-cache check. `left` (share of the game left, from ESPN's `period` and
  `clock`) feeds only the Simulator's mid-game players.

So **kickoff time** needs a start timestamp per game, **state** needs pre/in/post, and only the simulator needs
**period and clock**.

## What I measured

| Source | Kickoff time? | State? | CORS | Update lag seen |
|---|---|---|---|---|
| ESPN scoreboard | Yes, UTC to the minute | pre/in/post, period, clock | `*` | `max-age=1`, live |
| Sleeper `api.sleeper.app/schedule/nfl/regular/2026` | **No: date only** (`2026-12-13`) | `pre_game` / `complete` seen (`in_game` likely, not seen) | `*` | edge cache 60 s... 10 min (`s-maxage=600`) |
| Sleeper `/v1/state/nfl` | No | No (week only; the app already uses it) | `*` | 60 s |
| Sleeper projections (`/projections/nfl/2026/14`) | No (`game_id`, `opponent`, no time) | No | `*` | 5.7 MB per week; not for this |
| nflverse `nfldata/data/games.csv` via raw.githubusercontent | **Yes: `gameday` + `gametime`, Eastern, to the minute**, all 272 games, plus scores once played | Derivable: score blank = not played; no "in progress" | `*` | `max-age=300`; the repo refreshes it itself (scores for Thursday night were already in); lag on a flex move **unverified** |
| nflverse release `schedules/games.csv` | same columns | same | Redirects to a signed asset URL: not a stable browser fetch | same |

## Compared

| Option | CORS from browser | Terms | Cost | Live updates | Flex changes | Reliability |
|---|---|---|---|---|---|---|
| **ESPN** (today) | `*` | None for this use; unofficial, "personal use" at best | Free | Best: clock and period | Immediate | Has worked; can change shape or block with no notice |
| **Sleeper schedule** | `*` | Documented API is "free, don't exceed 1000 calls/min"; `/schedule` isn't in the docs (**unverified**), same family as the endpoints we already depend on | Free | Coarse state, 1-10 min lag | Date follows flex moves, but no time | Same risk class as the rest of the app; if it breaks, so does the rest |
| **nflverse games.csv** | `*` on raw.githubusercontent | Open-source project; data license **unverified** (couldn't read the repo's license from here). raw.githubusercontent is not meant as a CDN | Free | None live | Yes after nflverse's next refresh (lag unverified; they maintain it for analysts, not for live apps) | Good history, volunteer-run; the repo's `update-byes.mjs` already depends on it |
| **NFL.com** (`nfl.com/schedules`, `api.nfl.com`) | Not tested: host blocked here, **unverified**; their API needs a token from their web client | Site terms forbid scraping (from memory) | Free | Yes | Yes | Worst: tokens and markup change; do not build on it |
| **SportsDataIO** | Needs an API key in the URL: a browser call exposes it, so it would sit behind a Pages Function | Paid commercial license; free tier is scrambled data (from memory, **unverified**) | From about $20-50+/month, plan-based | Yes, live | Yes | High, with an SLA-style product |
| **MySportsFeeds** | Basic-auth key; needs a function | Free for non-commercial hobby use, paid otherwise (from memory) | Free to low | Yes | Yes | Smaller vendor |
| **The Odds API** | Key in URL; needs a function | Paid tiers; free tier 500 credits a month | Free to $30+/month | `commence_time` only; no clock or state | Yes | Fine, but it is odds first; no game state |
| **Static file the repo makes** (like `update-byes.mjs`) | Same origin: none needed | The repo owns it; the data's license is inherited from the source | Free | None | **Only as often as it is regenerated** | Most reliable by far, but stale after a flex move unless something regenerates it |

## Why no single source wins

- Only ESPN (and paid APIs) give **clock and period**; the Simulator's `left` needs them. Nothing free replaces that.
- Only ESPN and nflverse give a **kickoff time**. Sleeper's schedule doesn't.
- Flex moves (Sunday night games are picked 12 or 6 days ahead) mean a once-a-season file goes wrong a few weeks a year,
  so the static file alone isn't enough.

## Follow-up (2026-12-11): a second research session, and the nflverse license

- **nflverse license:** `nflverse-data/LICENSE.md` is **CC BY 4.0** (commercial use and reshaping allowed, credit nflverse).
  The `nfldata` repo that `games.csv` comes from has no license file of its own (404), so use the nflverse-data copy
  (`schedules/games.csv` release asset) if we depend on it.
- **A Claude chat session** searched for period/clock sources ([its write-up](https://claude.ai/artifact/JVssSc8nZ8aoPfCKQARif8)).
  Its finding, which I re-checked from here: Sleeper's **`https://api.sleeper.com/scores/nfl/regular/{season}/{week}`**
  (also on `api.sleeper.app`) returns every game of a week with `status`, `start_time` (epoch ms, the real kickoff, e.g.
  `1797184800000` = 13:00 ET), `metadata.quarter`, `quarter_num`, `time_remaining`, `is_in_progress`, `is_over`,
  `has1st..4th_quarter_started`, `is_overtime`, `home_team`/`away_team`. CORS `*`, `s-maxage=10` (180 s for past weeks), no key.
  **Not yet seen live:** no game was in play, so the in-play strings (`quarter`, `time_remaining` format, lag) are
  unconfirmed. The research session proposed logging them through a Sunday game (Dec 13, 11:00 AM MST kickoff).
- **Terms:** Sleeper's documented API is free for non-commercial use (stay under 1,000 calls a minute). `/scores` and
  `/schedule` are not in those docs; General Terms §11 bar scraping and automated queries without naming the API. Both
  carry the same risk the app already takes with Sleeper; neither is clearly allowed. (Their reading, not legal advice.)
- **No other free source** gives period and clock to a public site: NFL.com's old feeds are dead and its terms bar
  scraping; Fox's feed needs a borrowed key; Sportradar's trial is internal-use only; SportsDataIO scrambles scores on
  free; API-Sports (100 calls/day, key, no clock confirmed), balldontlie, API-Ninjas, Realtime, TheRundown, Goalserve: no
  free live clock. Polymarket's sports WebSocket has period and elapsed but unclear terms: watch only.
- **GraphQL:** `sleeper.com/graphql` is CORS-open with introspection (a `scores` field exists). Not tested; not needed.

## Revised recommendation: Sleeper `/scores` for everything, ESPN as the fallback

`/scores` covers all three needs in one call per week (kickoff, state, period and clock), from the vendor the app already
depends on. That makes nflverse and a second source unnecessary for the live path.

1. A Pages Function (`functions/api/scores`, like `functions/api/ffc`) fetches `/scores/nfl/regular/{season}/{week}`
   and caches it ~10 s at the edge, so upstream traffic stays at a few calls a minute however many visitors there are.
   The browser reads same-origin JSON.
2. A parser returns today's `{ map, games }` shape (`state` pre/in/post, `left` from quarter and clock), so consumers
   don't change.
3. **ESPN stays as the fallback**, called only when `/scores` fails or looks wrong (a week with no games, an in-play game
   with no clock). Not the other way round.
4. nflverse becomes the **offline/seed source**: `scripts/update-schedule.mjs` (like `update-byes.mjs`) commits one
   season's kickoffs for the first render and for when both live sources are down. CC BY 4.0: credit it in the Guide.
5. **Gate:** do not build until a live game has been logged (Sunday Dec 13): exact strings at kickoff, each quarter end,
   halftime and final, plus lag against ESPN. If they disappoint, make ESPN primary again; the parser shape is the same.

Risks: `/scores` is undocumented and unpromised (it is the same class of risk as ESPN, and it is the same vendor as the
rest of the app, so a break there breaks more than this); no in-play value seen yet; terms are gray. Removing ESPN
completely is possible after a season of `/scores` logs, at the price of the fallback.

Not recommended: NFL.com (terms and tokens), Fox (borrowed key), paid APIs (cost, plus a key to guard, for data Sleeper
already returns).

## Q1d result (2026-12-13): go, with four parser rules

Logged Sleeper `/scores` and ESPN every 10 s from 10:55 AM to 2:50 PM MST (21,738 lines; compressed copy in
`q1d-live-log-2026-12-13.jsonl.gz`): 10 games finished, one in overtime (HOU@WAS, 19-22). No fetch failed in either feed.

- **Clock agrees with ESPN.** Same moment, same quarter (n = 2,493): median difference 0 s, 76% within 15 s, 10th to 90th
  percentile -12 to +29 s. Sleeper's clock is `MM:SS` or `M:SS` ("9:15"), so parse `^\d{1,2}:\d{2}$`.
- **Strings seen (Sleeper).** `status`: `pre_game`, `in_game`, `complete`. `quarter`: `""`, `1`-`4`, `HALF`, `OT`, `F`, `F/OT`.
  `quarter_num` is numeric (`4` at halftime-through-final of regulation, `5` and `6` in OT). ESPN: `STATUS_SCHEDULED`,
  `STATUS_IN_PROGRESS`, `STATUS_END_PERIOD`, `STATUS_HALFTIME`, `STATUS_FINAL`, with period 1-5.
- **Lag.** Halftime started within 10 s of ESPN's; finals were seen 10 s earlier on Sleeper (median, 11 games). Quarter
  changes differ in meaning, not in speed: ESPN moves to quarter 2 or 4 at 15:00 during the break (`END_PERIOD` for about
  10 s, then the next quarter); Sleeper stays on quarter 1 or 3 at 0:00 until play resumes (a median 132 s later). The
  share of the game left comes out the same (0.75 or 0.25 either way).
- **Quirks to code for:** (1) At the end of regulation Sleeper showed `complete` with `is_in_progress` true and `quarter` 4
  for about 40 s (TB@BAL 21:24:08) before `F`: treat a game as over only when `is_over` is true or `quarter` is `F`/`F/OT`.
  (2) Overtime: `quarter` `OT` appeared with `quarter_num` 4 (tied, before OT), then 5, then 6 with the clock at `00:00` for
  about two minutes while ESPN stayed on period 5; the final said `F/OT` with `quarter_num` 6, later corrected to 5. In
  OT use `is_overtime`/`OT`, not `quarter_num`, and treat `00:00` mid-OT as unknown (half left), not 0. (3) Sleeper
  rows can lack `time_remaining` before a game: that is "unknown". (4) Team codes in both feeds matched the app's after
  `LA` -> `LAR` and ESPN's `WSH` -> `WAS`.

**Go.** Sleeper `/scores` is good enough to be the primary source for kickoff, state, period and clock, with ESPN as the
fallback. Terms remain gray. Next: Q1a to Q1c, built on fixtures taken from this log. Not seen: a postseason game, a
weather delay or a postponement.

## Build cards it would need (revised)

- **Q1d — Log a live game (done 2026-12-13, see result above).** A script (not shipped) polling `/scores` and ESPN every
  10 s through one game; record the in-play strings and the lag. Decides whether the rest goes ahead.
- **Q1a — Scores Function and parser.** `functions/api/scores` and a pure `js/shared/api/scores.js` returning the
  `{ map, games }` shape; unit tests with fixtures from Q1d (pre, each quarter, halftime, OT, final, `LA` -> `LAR`).
- **Q1b — Switch `refreshGameTimes`.** `/scores` primary, ESPN fallback; same `State` fields. Specs: each source failing
  alone, both failing (today's empty states), a flex move between two loads.
- **Q1c — Seed snapshot and yearly script.** `scripts/update-schedule.mjs` from nflverse; data file in `PRECACHE_ASSETS`;
  credit line for nflverse (CC BY 4.0).

No CHANGELOG line unless live-game behaviour changes visibly.

## What was built (Q1a, Q1b), ESPN removed, and what was not (Q1c)

- **Built:** `js/mls/scores.js` (`parseSleeperScores`, `fetchSleeperScores`) and `loadScoreboard` in `js/mls/state.js`
  (Sleeper's scores first, ESPN's scoreboard when that fails or is empty). `refreshGameTimes` and This week's other-week
  scoreboard both use it. Tests: `tests/unit/sleeperScores.test.mjs`, `tests/mls-sleeper-scores.spec.mjs`; the test
  helper refuses `/scores` with a 404 so every other spec still runs on its ESPN stub.
- **No Pages Function.** The browser calls `api.sleeper.app/scores/...` directly, like every other Sleeper call in the app:
  the feed is CORS-open and Sleeper's own edge already caches it for 10 s, so a Function would add a request quota and a
  place to break without adding a cache. `fetchSleeperScores` is the one place to change if that stops being true.
- **Not built: the offline schedule (Q1c).** It was written (nflverse `games.csv` to a table, 272 games, with a script) and
  wired as a last resort. Dropped before merging: offline, every spec that expects "no kickoffs" saw times instead (six
  specs failed, and screenshots would likely change), and a table that can't see flex moves could lock a player at the
  wrong time. Returning visitors already keep their last kickoffs (F29). Revisit only if first-visit-offline matters, and
  then show the schedule as "scheduled" without feeding auto-lock.

**ESPN removed (owner, 2026-12-14).** The owner's reason: ESPN sits under Disney with no licence for commercial use, and
Sleeper's API is open; the site has under 100 regular users and charges for nothing. So the fallback went too: the app asks
only Sleeper's scores (`fetchSleeperScores`), and `parseEspnScoreboard` and `loadScoreboard` are gone. If Sleeper's answer
fails, kickoffs are unknown for the visit, as before when ESPN failed (the last saved ones are kept, F29). Revisit the
sources when users climb: the comparison table above is the starting point. The specs still describe a week as an
ESPN-shaped board; `routeScoreboard()` in `tests/helpers.mjs` serves it as Sleeper's scores.
