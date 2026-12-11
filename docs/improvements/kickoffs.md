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

## Recommendation: nflverse times, Sleeper for state, ESPN only for the clock

1. **Kickoff times** from nflverse's `games.csv` (Eastern `gametime` -> UTC), served through a small Pages Function
   (`functions/api/schedule`, like the existing `functions/api/ffc`) that fetches the CSV, keeps the current season's
   rows and caches them at the edge for ~10 minutes. The page reads same-origin JSON: no CORS, no raw.githubusercontent
   dependence in browsers, one place to change if the source moves. Cloudflare serves the last good copy if nflverse is down.
2. **Game state** (`pre` / `in` / `post`) from Sleeper's `/schedule/nfl/regular/{season}`: the app already depends on
   Sleeper, it is CORS-open, and it gives status per game. Fall back to nflverse's score-blank rule if it fails.
3. **ESPN stays, but only for live games**: asked only while some game is `in` (so a quiet week makes no ESPN call),
   used for period and clock, and the app works without it (Simulator treats a live game as half-left, which
   `gameShareLeft` already does when it has no clock).
4. A **seed snapshot** committed once a season (`scripts/update-schedule.mjs`, same pattern as `update-byes.mjs`) so the
   first render and an offline visit still have kickoffs. This also covers the Function being down.

What this costs: nothing in money. What it risks: nflverse's lag on a flex move (measure it on the next flex week before
trusting it) and the loss of ESPN's one-call convenience. If the lag turns out to be more than ~a day, make ESPN the
fallback for kickoffs in the final two weeks before kickoff, not a hard dependency.

Not recommended: NFL.com (terms and tokens) and paid APIs (cost and a key to guard for data that is free; revisit only
if the Simulator needs play-by-play).

## Build cards it would need

- **Q1a — Schedule Function and parser.** `functions/api/schedule` (nflverse -> slim JSON, edge cache), a pure
  `js/shared/api/schedule.js` returning the same `{ map, games }` shape as `parseEspnScoreboard`, unit tests with a
  fixture CSV (incl. a Thursday, Saturday, Monday-night and an international game, and a team code `LA` -> `LAR`).
- **Q1b — Switch `refreshGameTimes`.** Kickoffs from Q1a, state from Sleeper, ESPN only while a game is live; same
  `State` fields, so consumers don't change. Specs: each source failing alone, all failing (empty states as today),
  a flex move between two loads.
- **Q1c — Seed snapshot and yearly script.** `scripts/update-schedule.mjs` plus a data file for the first render (replaces
  the F29 saved times as the cold-start fallback); add to `PRECACHE_ASSETS`, README note next to the bye-week one.
- **Q1d (optional) — Measure flex-move lag.** A one-off check on a flex week comparing nflverse, Sleeper and ESPN; decides
  whether ESPN stays a kickoff fallback.

Q1a and Q1b are the minimum; Q1c can follow. No CHANGELOG line is needed unless the live-state behaviour changes visibly.
