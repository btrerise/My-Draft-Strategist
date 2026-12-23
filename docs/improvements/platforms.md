# Yahoo and ESPN leagues: what support would take (improvements P1, research)

Both apps read leagues only from Sleeper. This looks at Yahoo's and ESPN's APIs, and at ways to get a roster in without them.
Written 2026-12-22. No app code changed. Runs beside X1 ([`extension.md`](extension.md)), which covers a Chrome extension.

## The short version

**Recommendation: build a paste import first. Don't use ESPN's API. Decide about Yahoo's API in mid-May.**

- **Paste import (1 card, then a small second one).** Copy the league's rosters page, paste it into Lineup Strategist, check a
  preview, save. It needs no sign-in, server or permission, and one importer covers Yahoo, ESPN, CBS and others. If the page
  lists every team, waivers and trades work too, not only your lineup.
- **ESPN's API: no.** It's undocumented, private leagues (the default) need your ESPN login cookies, and Disney's terms bar
  reading it by script. You dropped ESPN's scoreboard on Dec 14 for those terms.
- **Yahoo's API: possible, but by application.** Since July 22, 2026 every app needs Yahoo's approval and a signed agreement.
  Developers report waits of about 3 to 8 weeks, and at least one refusal. It's the only permitted route to a live Yahoo draft.
- **NFL.com needs nothing.** The NFL closed its fantasy game this year and moved leagues to ESPN [1].

## The table

Sizes are my estimates, in runbook cards.

| Platform | League | Lineup Strategist (league sync) | Draft Strategist (live draft) | Server needed? | Cards | Main risks |
|---|---|---|---|---|---|---|
| Yahoo API | Public or private | Yes, once approved | Yes, once approved; reported a few seconds behind [2] | Yes, for the sign-in | 3 to 4 | Refusal or a long wait; terms on income, competing tools and storing data |
| ESPN API | Public | Technically yes | Reported to work, unevenly [3] | Unclear: reports disagree [4] | 2 to 3 | Disney's terms; no notice before it changes |
| ESPN API | Private | Only with your login cookies | Same | Yes, and it would handle those cookies | 3 to 4 | All of the above, plus holding logins |
| **Paste** (any site) | Any you can open | **Yes**, refreshed by pasting again | Catch-up only: paste the picks so far | No | **1, plus 1 small** | A page's layout changes; names that don't match |

## Yahoo's API

- **Access.** The old self-serve sign-up no longer offers Fantasy. You apply at sports.yahoo.com/developer/access, describing the
  product, the data and the expected users; then sign an agreement; then wait for a "live" email [5][6]. In the longest public
  thread, existing apps lost access on July 22, and people who got it back waited from about 3 to 8 weeks [6].
- **Refusals happen.** One developer reports a refusal on Oct 19 because the use "does not align" with the agreement, which
  covers the US and Canada only [7]. Others were approved in the autumn.
- **Terms to settle first.** I couldn't read the Fantasy agreement itself. Yahoo's *general* API terms bar earning income from an
  API without permission, bar products that compete with Yahoo's, and limit keeping users' data to 24 hours [8]. If the Fantasy
  agreement says the same, the Ko-fi tip jar, the draft tools and saving leagues in the browser all need Yahoo's OK. It also
  asks for the credit "Fantasy data provided by Yahoo Fantasy" with a link [5].
- **Sign-in.** OAuth 2.0 with a client secret, so the browser can't do it alone. A Pages Function can: it holds the secret (a
  Cloudflare setting, never in the repo), exchanges the code, and passes requests on. I'd keep each person's refresh token
  encrypted in a cookie page scripts can't read, so nothing about users is stored on our side and KV isn't needed.
- **What it gives.** Settings, teams, rosters, matchups, free agents and draft results, read-only [2][5]. No numeric rate limit is
  published; Yahoo says it may throttle heavy use [5].

## ESPN's API

- **Undocumented.** The apps people build use `lm-api-reads.fantasy.espn.com`. In April 2024 ESPN moved it with no notice and every
  tool got errors until it changed address [9].
- **Private by default.** The league manager can make a league viewable to the public [10]. Otherwise it needs two cookies,
  `espn_s2` and `SWID`, which work as your ESPN login: whoever holds them can act as you, and there's no limited version.
  Asking visitors to paste those into a hobby site is a risk I wouldn't take.
- **Terms.** Disney's bar "a robot, spider, script, or other automated means" and any business-related use (quoted in
  [`support.md`](support.md)).

## Without their APIs

| Way in | What it gets | Name matching | Size | Verdict |
|---|---|---|---|---|
| **Paste the page's text** | Your team; the whole league where one page lists it | Full names on a computer; good | 1 card | **Build first** |
| Export or print view | Same as the page | Same | None extra | I found no roster export on either site; a print view would paste the same |
| Bookmarklet | Same as the page, one click | Same | 1 more | Only if pasting proves unreliable; script rules apply (X1) |
| Screenshot read in the browser | One screen at a time | Worst: misread letters, and apps shorten names | 2 or more, plus a large library | No |
| The draft room's page, live | Every pick | Good | 4 to 6 (an extension, X1) | Not now |

**Does pasting work?** Two open-source tools do it today. One parsed all 12 teams of an ESPN *League > Rosters* page, missing six
players [11]. Another matched 15 of 15 players on both an ESPN and a Yahoo team page [12]. Yahoo's whole-league page
("Starting Rosters") hasn't been confirmed by anyone I found, so Yahoo may mean one paste per team. **Copying from a phone is
unknown.**

**What it unlocks.** A manual league today knows only your players, so everyone else's look like free agents. A whole-league paste
fills the same two lists the Sleeper sync does (`globalRosterMap`, `globalPosMap`):

| Feature | Your team pasted | Whole league pasted |
|---|---|---|
| Optimizer, projections, byes, injuries | Yes (as manual leagues today) | Yes |
| Top Available, Auto-Find, who to drop | Wrong: rostered players look free | Yes, as of the last paste |
| Trade Analyzer partners, Power Rankings | No | Yes, as of the last paste |
| Scoreboard, Simulator, playoff chances | No (you enter results, S60) | No |
| Locks, FAAB and waiver times | No | No |

## Matching players

Both apps match by Sleeper id or by `normalizeName`. I checked with today's Sleeper player file and DynastyProcess's id list [13]:

| Check | Result |
|---|---|
| Active QB, RB, WR, TE and K (895) sharing a normalized name | None |
| Top 300 whose name differs between the two lists | 2: Chig / Chigoziem Okonkwo, Andy / Andres Borregales (two new aliases) |
| Shortened names ("B. Robinson, RB, ATL") that fit two players in the top 300 | 1 pair: Bijan and Brian Robinson |
| Top 200 with an id in Sleeper's file | ESPN 57, Yahoo 57 |
| Top 200 with an id in DynastyProcess's list | ESPN 200, Yahoo 153 (most of the gaps are the last two rookie classes) |

So names, with position and team as a check, are enough for a paste, and also the better key for Yahoo's API. **A mismatch costs**
a player missing from your roster, or one shown as a free agent, so the preview has to list every line it couldn't match.

## Upkeep

- **Yahoo:** steady for years, then closed to everyone in July 2026 with no announcement anyone could find [6].
- **ESPN:** the 2024 move above, and limits on past seasons in August 2025 [14].
- **Paste:** breaks when a page's layout changes. Matching known player names line by line, instead of relying on layout, softens that.
- **Tests:** an API means a faked sign-in, league, rosters and draft per platform beside the Sleeper fixtures. Paste means a few
  saved text samples with made-up team names.

## Cards I'd propose

**Decided 2026-12-23 (Benton): paste import first**, so cards 1 and 2 below; Yahoo waits for mid-May.

IDs are the next free ones; the coordinator can renumber.

1. **S67, Paste a league into Lineup Strategist** (~12k, after S49, which adds to the same manual-league settings; before August).
   One text box on a manual league: finds teams and players by name, asks which team is yours, previews matches and misses, and
   replaces the last paste. Shows "Rosters pasted Dec 22" where waivers and trades use it. Takes plain text from anywhere, as X1
   asks. **Needs from you:** a real copy of an ESPN and a Yahoo rosters page, from you or a league mate, on a computer and a phone.
2. **S68, Paste the picks so far into Draft Strategist** (~6k, after S67, before August). Marks pasted players as taken, to catch
   up during a Yahoo or ESPN draft.
3. **Yahoo sign-in, league sync, live draft** (3 to 4 cards) only if you apply and Yahoo says yes.

**When to decide on Yahoo: mid-May.** Eight weeks from then is mid-July, just enough before August drafts. Apply only if people ask
for Yahoo leagues, and ask Yahoo about the tip jar and saving leagues in the browser in the application itself. X1 looks at an
extension again in June, for live drafts, if Yahoo says no.

**Another platform:** MyFantasyLeague has a public API [15], so it would be easier than either. Not looked into further.

## Not checked

This session's network can't open Yahoo's, ESPN's or Disney's pages, so those points come from search results quoting them and from
developers' public posts. No Yahoo or ESPN league was read, and I haven't seen a real copied page. Not legal advice.

## Sources

1. https://www.espnfrontrow.com/2026/07/nfl-fantasy-is-moving-to-espn-fantasy-your-questions-answered/ (search result)
2. https://github.com/alienking-sol/live-draft-board and https://sports.yahoo.com/developer/docs/ (search results)
3. https://github.com/maurerFPG/dynasty-league/pull/1 (falls back to the Pick History page when the live data is empty)
4. https://github.com/datadrivenfootball/fantasy-tools/pull/1548 (browser reads allowed); another project's notes, in a search summary
   that didn't name it, say they aren't
5. https://sports.yahoo.com/developer/ and https://sports.yahoo.com/developer/access/ (search results)
6. https://github.com/uberfastman/yfpy/issues/84
7. https://github.com/Allen930311/fantasy-hoops-decision-assistant/issues/7 (search result; the page itself didn't open)
8. https://legal.yahoo.com/us/en/yahoo/terms/product-atos/apiforydn/index.html and `/apitnc/` (search results). The Fantasy API's own
   terms: https://legal.yahoo.com/us/en/yahoo/terms/product-atos/fantasysportsapi/index.html (not read)
9. https://github.com/cwendt94/espn-api/issues/539
10. https://support.espn.com/hc/en-us/articles/360000064451 (search result)
11. https://github.com/chris-mania/fantasy-analyzer/pull/6
12. https://github.com/JB-barrel-droid/fantasy-tools/pull/804; the Yahoo whole-league page: pull/1079
13. https://github.com/dynastyprocess/data (`db_playerids.csv`, read 2026-12-22)
14. https://myfantasyhof.com/guides/espn-fantasy-league-history (search result)
15. https://docs.serval.com/sections/integrations/myfantasyleague.md (search result)
