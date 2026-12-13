# Player card: tap a name for his stats (improvements U3, research)

From the owner, 2026-11-08: "player stats and research, for example tapping a player's name brings up a card with his
stats." This is the research: what data there is and whether its terms allow this use, where a tap would open the card,
a mock-up, and a phased plan. No app code changed. Checked live from the cloud session on 2026-12-13 (NFL week 14).

## The short version

- **One card, one gesture:** tap a player's name anywhere in either app and the shared sheet (M11's `openSheet`: a
  bottom sheet on phones, a side sheet from 840px) opens his card. Badges, chevrons and buttons keep their own taps.
- **The data is all from sources the apps already use.** The one new call is Sleeper's per-player stats endpoint,
  `api.sleeper.com/stats/nfl/player/<id>?season=<year>&grouping=week`: his whole season, week by week, with opponent,
  date, snaps and every stat key, in **12 KB (2.6 KB gzipped)**. That replaces S57's planned full-season log (17 weekly
  files of ~500 KB each, 8.5 MB the first time) with one small call per card.
- **Points from a week he wasn't on your roster** can be the league's own: Sleeper's stat keys are the same as a league's
  `scoring_settings` keys, and S37's `scoreLine(stats, scoring, pos)` already scores a line that way. Checked: Sleeper's
  default PPR rates applied to week 13's raw stats reproduce Sleeper's own `pts_ppr` for **256 of 256** offensive players.
  So no "Sleeper's standard scoring" fallback and nothing to mark.
- **Not ESPN's athlete pages.** They work (and allow any origin), but Disney's terms bar script access and any
  business use, and Sleeper's player file has no ESPN id for many players (Ja'Marr Chase's `espn_id` is null).
- **Recommendation: three phases**, about 15k, 12k and 10k tokens. Phase 1 builds the card from what the app already has
  and folds in S32's Lineup details and S57's stat sheet; phase 2 adds the game log, bars and season totals; phase 3
  gives Draft Strategist its own body.

## Mock-up

Fixture player Ja'Marr Chase (WR, CIN) on the fixture Lineup tab, the card drawn into the real sheet. Stats, opponent,
kickoff, projection, bye, age and depth chart are Sleeper's and ESPN's real week-14 data; ranks, market rank and leagues
are the fixtures' (illustrative). Yellow tags mark the phase that adds each part (mock-up only).

- Phone, 375px: `player-card/card-375.png` (as it opens), `player-card/card-375-full.png` (the whole card)
- Computer, 1280px: `player-card/card-1280.png` (side sheet)

Order, top to bottom: header (headshot, position, team and number, bye, age and years, depth chart, injury), **This
week** (opponent, kickoff, projection, S31's opponent strength; S57's box score and Refresh once his game starts),
**Last games** (bars, his league points, a dashed average), **Season** (five totals by position, his position rank),
**Your ranks and the market** (Weekly, ROS with tier, FantasyCalc's market rank, Season and Dynasty in dynasty leagues
as S24 shows them), **Your leagues** (each synced league: your team and slot, another team's name, Free agent, or "On
waivers until Wed" from S34), then actions. A player in Sleeper's top-50 adds (S6) gets "Trending: 12.4k adds today"
under the header; nothing otherwise.

Injury line, when there is one: Sleeper's `injury_status` badge (the row's red one), then body part and note, e.g.
"Out · Shoulder (AC joint), sprain". Sleeper's notes are short labels, not news: of 142 players with a note today, all
were one or two words ("Sprain", "Surgery"), and `practice_participation` was set for one player in 12,000. There is no
public Sleeper news endpoint, so no news blurb.

Actions, by context: **Find on waiver wire** (free or on waivers in a league: opens Scout's search for that league),
**Trade for him** (on another team) or **Shop him** (yours: Trade with him on your side), and from a Lineup row its
**Lock / Don't start** (S32's buttons, moved here).

## Data: every field

| Field | Source | Cost | Freshness | Terms |
|---|---|---|---|---|
| Name, position, team, number, age, years, injury status, body part, note | Sleeper player file (`/v1/players/nfl`), already stored slim (`playerMapSlim.js`) | none (in memory) | daily download, as today | Sleeper API: "free to use for non-commercial purposes" (docs.sleeper.com, re-read 2026-12-13) |
| Depth chart (`depth_chart_position`, `depth_chart_order`), height, weight, college | same file, **not in `PLAYER_FIELDS` yet**: add two fields, bump `PLAYER_FIELDS_VERSION` (one re-download) | ~0.3 MB more stored | daily | Sleeper |
| Headshot | `sleepercdn.com` thumbs, as rows show today (initials when missing) | ~5 KB image | cached by browser | no published terms (K1); same company |
| Bye | `js/shared/data/byes.js` | none | yearly script | nflverse schedule (as today) |
| Opponent, kickoff, game state | ESPN scoreboard, already loaded by the Lineup and Scoreboard tabs | none | as today | Disney terms (the existing risk K1 recorded; the card adds no new ESPN call) |
| Projection | Sleeper projections, already loaded | none | as today | Sleeper |
| Opponent strength | S31, from your weekly rankings | none | your upload | yours |
| This week's box score | Sleeper week stats, the Scoreboard's one fetch (S57) | none | Refresh | Sleeper |
| **Game log, last games, season totals, snaps** | **new:** `api.sleeper.com/stats/nfl/player/<id>?season_type=regular&season=<y>&grouping=week` | 12 KB (2.6 KB gz) a player; `Access-Control-Allow-Origin: *` | Sleeper's CDN caches 60 s; keep a copy in IndexedDB, refetch when a new week has finished | Sleeper (undocumented, like the projections endpoint the apps already call on `api.sleeper.com`; the rows say `company: sportradar`, Sleeper's licensed feed) |
| Points in your league for any week | the game log × the league's stored scoring (S37's `scoreLine`) | none | with the log | yours |
| Weekly, ROS, tier, Season, Dynasty ranks | your rankings, already loaded | none | your upload | yours |
| Market rank | FantasyCalc through K8's cached Pages Function | none (already fetched) | 3-hour shared cache | FantasyCalc's terms: rank only (the apps never read `value`), "FantasyCalc" named beside it (as on the card) |
| Trending adds | Sleeper trending, already loaded by Scout (S6) | 1.8 KB | as today | Sleeper (documented) |
| Leagues he's on, free, waivers | synced rosters plus S34's waiver timing | none | each sync | Sleeper |
| Last season (Draft Strategist) | the same per-player endpoint with `season=<last>` | ~3 KB gz | never changes | Sleeper |
| ADP, T-Score (Draft Strategist) | FFC through `functions/api/ffc/`; bundled T-Score data | none | as today | FFC "free for personal and commercial use" (K1); yours |

Rejected: **ESPN athlete JSON** (`site.api.espn.com/apis/common/v3/sports/football/nfl/athletes/<id>/gamelog`, 5.7 KB,
any origin): Disney's terms (personal, noncommercial; no robots or scripts) and missing ESPN ids. **All 17 weekly
files** (S57's plan): 8.5 MB the first time versus ~3 KB. **A Pages Function** for stats: not needed. Sleeper sends
`Access-Control-Allow-Origin: *`, its terms don't ask for a shared cache (FantasyCalc's do), and one call per card open
is far under Sleeper's "under 1000 API calls per minute" guidance. Sleeper's season-totals file (`/stats/nfl/regular/<y>`,
1.2 MB, 262 KB gz) is only worth it if a later card ranks every player by season stats.

Risk: the stats and projections endpoints are undocumented and could change. The card hides a section whose data
doesn't load (the S57 pattern: no toast, no console error) and keeps the rest.

## Where a tap opens it

Names show on almost every screen; today a tap on one does one of four things:

| Where | Today | With the card |
|---|---|---|
| Lineup rows, this week and past (`render/lineup.js`, `week/pastLineup.js`) | phones: name and "+N" open S32's details (badges explained, Lock/Don't start); points open S57's stat sheet | name opens the card, with S32's badge list as an "On this row" section at the top; points open the card scrolled to This week. Two sheets become one |
| Player Scoreboard rows (`week/thisWeek.js`, `mls-root-player`) | the whole row opens its leagues in place | name opens the card; the row's chevron and the rest of the row keep opening its leagues |
| Season view, MVP/LVP lines, Final Window, clinch watch | toggle in place, or nothing | name opens the card; toggles keep their chevrons |
| Roster tab, Dashboard needs and upgrades, Scout (Top and Best Available, Auto-Find, all-leagues search, Market Disconnect, Who to drop, recent drops), Trade (picker, sides, lineup impact, make it fair), Power Rankings roster card, Simulator, Rankings changes and set view | nothing (badges and buttons have their own taps) | name opens the card |
| Draft Strategist Tracker cards, Queue, Team, Board, Recap | phones: a chevron expands the card; Taken, Mine, star and affinity buttons act | name opens the card; buttons unchanged |
| T-Score page | nothing | not in this plan (a static research table; could come later) |

**One gesture:** the name is a text button (no underline; a hover underline on computers, the press state on phones)
with `data-action="openPlayerCard" data-id`, wired once with `delegate()`. Nothing else on a row changes what it does,
so no one loses a tap they use. Share images and exports keep plain names.

## Draft Strategist

One card serves both: a shared shell (`js/shared/ui/playerCard.js`: header, injury, sections, footer credit) with each
app passing its sections. Draft Strategist's sections: **Last season** (games, totals, points a game, bars by week, from
the same endpoint), **Draft** (your rank and tier, FFC's ADP with the gap, T-Score), and actions (Mine, Taken, Queue).
It has no leagues to list and no "this week".

## Phased plan (recommended)

1. **P1: the card from what the app has** (~15k). Shared shell; Lineup Strategist's header, This week (S57's box score
   and Refresh moved in), ranks, market, trending, leagues, actions. Name buttons everywhere in the table above; S32's
   details sheet and S57's stat sheet folded into the card (their specs move with them). Depth chart fields added to
   `PLAYER_FIELDS`. A spec for open, close, focus, empty and failed sections; the Guide and legend if a new chip appears.
2. **P2: game log, bars and season totals** (~12k). The per-player endpoint, one IndexedDB copy per player and season
   (a new key in `keys.js` only if it lives in localStorage; IndexedDB names go through `idb.js`), league points by
   `scoreLine`, the bars (last eight weeks with byes), a season row by position, and an "All games" fold with the
   full log. This is S57's leftover full-season log and its "other team's week" question, closed.
3. **P3: Draft Strategist's card** (~10k). The same shell with last season, ADP, T-Score and the draft actions.

Each phase stands alone; P2 and P3 can run in either order after P1.
