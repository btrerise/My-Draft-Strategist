# F19 working notes: tooltip inventory and proposed rewrites

Temporary page for the owner's review (delete when F19 lands; the lasting record is the LOG entry).

## How it was counted

A Playwright pass opened every tab of both apps and T-Score (folds open; MLS also with a lopsided trade analyzed) and
recorded each `.tooltip-text` and each `title=`. **74 distinct tooltips** (MDS 8, MLS 50, T-Score 16) and **58 distinct
`title=` texts**. Words are counted on the visible text (tags stripped).

- **Over 20 words: 41. Over 40: 22. Over 60: 8. Over 100: 3.** MDS and T-Score are mostly short (T-Score's longest is 28
  words); the long ones are almost all in Lineup Strategist.
- `title=` tooltips (the browser's own, no formatting possible): only 12 run past 8 words, the longest 28. They stay
  prose; I'd only trim those over the budget.
- **Gap:** tooltips that exist only in states this pass didn't reach (a synced draft's Draft Tracker cards, Power
  Rankings cells, the verdict's "By your rankings", roster badges, recap tips with real data) aren't in the table. I
  will find them by grep in `js/` while rewriting and add them to the list you approve.

## Does the shared tooltip hold a list?

Yes, with a small CSS addition. The tooltip is a `role="tooltip"` element named by the trigger's `aria-describedby`,
and a description is the referenced element's text including its children, so a `<ul>` is read through (items in
order, as one description). Screen readers lose the "list of 4 items" announcement, nothing else. What's missing is
styling only: `.tooltip-text ul` needs a 16px indent, `margin: 4px 0`, and tight `li` spacing. No JS change. `<ul>`
inside a `<span>` tooltip is fine when written from JS; I'll use `<div>` tooltip wrappers where it's static HTML.

## Inventory (longest first)

| Words | App / tab | Near | Opens with | Starts |
|---:|---|---|---|---|
| 347 | MLS/setup (+5) | Waiver Wire Assistant | i-icon | Top Available lists the best-ranked players nobody in this lea… |
| 320 | MLS/setup (+5) | League Command Center | i-icon | One card per league, in your order (Edit shows the arrows to m… |
| 217 | MLS/scoreboard (+2) | Week 2 Matchups | i-icon | Your matchup in every Sleeper league this week, from Sleeper's… |
| 97 | MLS/setup (+5) | Positional Power Rankings | i-icon | Scores every team in this league with your rankings (or Market… |
| 94 | MLS/setup (+5) | Optimal Lineup | i-icon | Generates your highest-projected starting lineup. Lock starter… |
| 88 | MLS/setup (+5) | Lineup settings | i-icon | Who starts is always decided by rank first. When this is on, w… |
| 62 | MLS/setup (+5) | Value settings | i-icon | Trading away more players than you receive frees up bench spot… |
| 61 | MLS/setup (+5) |  | i-icon | Keeper leagues differ: some keep most of a roster and play lik… |
| 58 | MLS/setup (+5) | Trade Analyzer | i-icon | Input the players on each side of a trade. The app tells you w… |
| 56 | MLS/setup (+5) | Trade Finder | i-icon | Upload a market CSV or pull live market values to compare cons… |
| 51 | MLS/setup (+5) |  | i-icon | Any saved ROS set, usually the one your redraft leagues use, f… |
| 51 | MLS/setup (+5) | Fixture League (Redraft 1QB PPR) | i-icon | Displays all players currently rostered in your active league.… |
| 49 | MLS/setup (+5) | Positional Strength of Schedule (SoS) | i-icon | Upload a CSV or manually input positional matchup ranks (1-32)… |
| 48 | MLS/setup (+5) |  | i-icon | Your Weekly rankings' matchup ranks (the colored "@ MIN 32" af… |
| 48 | MLS/scout | More analysis | i-icon | This value isn't something you entered; it's estimated by conv… |
| 47 | MDS/tracker (+4) | Draft Recap & Value Analysis | i-icon | Draft Archetype: Categorized by the earliest rounds you target… |
| 47 | MLS/setup (+5) | Matchup Simulator (Simulates your lineup | i-icon | When on, also compares your weakest eligible starter at each p… |
| 44 | MLS/roster (+4) |  | self | Starting LineupStarters vs. league averageQB 103%RB 25%WR 149%… |
| 44 | MLS/roster (+4) |  | self | Starting LineupStarters vs. league averageQB 97%RB 175%*WR 51%… |
| 44 | MLS/scout |  | self | Top of the roster after + Bijan Robinson #2 (T1) CeeDee Lamb #… |
| 43 | MLS/setup (+5) | Matchup Simulator (Simulates your lineup | i-icon | Runs 10,000 simulations based on historical data, Sleeper's we… |
| 42 | MLS/scout |  | self | Top of the roster after + Ja'Marr Chase #1 (T1) + Justin Jeffe… |
| 40 | MLS/roster (+4) |  | self | Top of the Roster Ja'Marr Chase #1 (T1) Justin Jefferson #3 (T… |
| 39 | MLS/roster (+4) |  | self | Top of the Roster Bijan Robinson #2 (T1) Jahmyr Gibbs #4 (T1) … |
| 38 | MLS/scout |  | self | Starting lineup after QBJosh Allen #13 (T3) RB+ Bijan Robinson… |
| 35 | MLS/setup (+5) | Add/Sync League1 league | i-icon | Sync one league with Sleeper via Username and League ID, impor… |
| 33 | MLS/setup (+5) | Early Games (TNF, London, etc.) | i-icon | Teams playing before Sunday 1:00 PM Eastern, filled in each we… |
| 32 | MLS/scout |  | self | Starting lineup after QBLamar Jackson #14 (T3) RBJahmyr Gibbs … |
| 30 | MLS/roster (+4) |  | self | WR Room Ja'Marr Chase #1 (T1) Justin Jefferson #3 (T1) CeeDee … |
| 29 | MLS/scout |  | self | WR room after CeeDee Lamb #5 (T1) Puka Nacua #7 (T2) Amon-Ra S… |
| 28 | TSCORE |  | header | Buy: ranked outside the top 48 WRs so far, projected inside th… |
| 26 | MLS/roster (+4) |  | self | RB Room Bijan Robinson #2 (T1) Jahmyr Gibbs #4 (T1) Saquon Bar… |
| 26 | MLS/scout |  | self | RB room after Jahmyr Gibbs #4 (T1) Saquon Barkley #6 (T1) Chri… |
| 25 | MLS/scout |  | self | WR room after + Ja'Marr Chase #1 (T1) + Justin Jefferson #3 (T… |
| 24 | MDS/tracker (+4) | 3 Live Market Value (ADP) | i-icon | If you uploaded custom rankings above, click here to pull in l… |
| 24 | MLS/setup (+5) | Rest-of-Season (ROS) Rankings | i-icon | Upload .csv or .xlsx Rest-of-Season rankings here to dictate t… |
| 23 | MLS/scout | Their team: Rival | i-icon | Ranked by your ROS rankings.Injuries and byes are left out: th… |
| 22 | MDS/tracker (+4) | 5 Call Outs | i-icon | Paste names of players you want to remember. The app will perm… |
| 21 | MDS/tracker (+4) | Backup & Restore | i-icon | Download all your drafts, rankings, and settings as a file. Us… |
| 21 | MLS/setup (+5) |  | i-icon | Mobile App: League Settings &gt; General &gt; scroll to bottom… |
| 21 | TSCORE |  | header | His tier, as on the preseason tabs, by projected points: each … |
| 20 | MDS/tracker (+4) | 4 Roster Limits & Settings | i-icon | Set your starting lineup slots to let the app automatically tr… |
| 19 | MDS/tracker (+4) | 1 Load Rankings | i-icon | Upload your own Excel/CSV custom rankings, or hit Quick-Start … |
| 18 | MDS/tracker (+4) | 2 Add / Sync Draft | i-icon | Sync with Sleeper via Username and Draft ID, OR create a manua… |
| 18 | MLS/setup (+5) |  | i-icon | Manual leagues count as redraft. Keeper and Dynasty add an In-… |
| 16 | MLS/setup (+5) | Weekly Matchup Rankings | i-icon | Upload .csv or .xlsx Weekly Matchup Rankings to optimize your … |
| 16 | TSCORE |  | header | Expected fantasy points per game: what an average player would… |
| 15 | MLS/scout |  | self | TE room after Brock Bowers #11 (T2) Trey McBride #17 (T3) Geor… |
| 15 | MLS/scout |  | self | QB room after Lamar Jackson #14 (T3) Jalen Hurts #18 (T3) Joe … |
| 15 | TSCORE |  | header | ROS rank against his rank so far this season. Up means project… |
| 14 | MLS/roster (+4) |  | self | TE Room Brock Bowers #11 (T2) Trey McBride #17 (T3) George Kit… |
| 14 | MLS/roster (+4) |  | self | QB Room Lamar Jackson #14 (T3) Jalen Hurts #18 (T3) Joe Burrow… |
| 14 | MLS/roster (+4) |  | self | WR Room Malik Nabers #8 (T2) Nico Collins #12 (T2) Drake Londo… |
| 14 | TSCORE | 2026 Top-50 T-Score Rankings | header | High-Value Touches Per Game (Calculated by combining Targets a… |
| 13 | TSCORE |  | header | Projected fantasy points per game for the rest of the season (… |
| 12 | MDS/tracker (+4) | 2 Add / Sync Draft | i-icon | Paste your full Sleeper draft URL or just the numeric Draft ID… |
| 12 | MLS/scout |  | self | RB room after + Bijan Robinson #2 (T1) Derrick Henry #15 (T3)… |
| 10 | MLS/setup (+5) | League Command Center | self | Weekly rankings are fresh (updated in the last 6 days)… |
| 10 | MLS/setup (+5) | League Command Center | self | No Sleeper lineup to compare yet: Sync All gets it… |
| 10 | TSCORE |  | header | Fantasy points per game so far this season (full PPR)… |
| 9 | TSCORE |  | header | Fantasy points over expected per game: FP/G minus XFP/G… |
| 7 | MLS/scout |  | self | QB room after Josh Allen #13 (T3)… |
| 7 | TSCORE | 2026 Values at ADP | header | Expected T-Score based on market ADP trendline… |
| 7 | TSCORE | 2026 Values at ADP | header | Difference between actual T-Score and Expected T-Score… |
| 6 | MLS/roster (+4) |  | self | QB Room Josh Allen #13 (T3)… |
| 6 | MLS/roster (+4) |  | self | RB Room Derrick Henry #15 (T3)… |
| 5 | MLS/scout |  | self | TE room afterNo players rostered.… |
| 5 | TSCORE |  | header | Share of his team's targets… |
| 4 | MLS/roster (+4) |  | self | TE RoomNo players rostered.… |
| 4 | TSCORE | 2026 Top-50 T-Score Rankings | header | Receiving Yards Per Game… |
| 4 | TSCORE | 2026 Top-50 T-Score Rankings | header | First Downs Per Game… |
| 4 | TSCORE | 2026 Top-50 T-Score Rankings | header | Scrimmage Yards Per Game… |
| 3 | TSCORE | 2026 Top-50 T-Score Rankings | header | Red Zone Targets… |
| 3 | TSCORE | 2026 Values at ADP | header | Average Draft Position… |

## The ten longest, rewritten two ways

**A** = shorter prose. **B** = one lead line plus bullets. "→ Guide" marks facts that don't fit and would move.

### 1. Waiver Wire Assistant (347 words)
- **A (39):** Top Available lists the best-ranked players nobody in this league has rostered, by your Weekly or ROS rankings. Auto-Find and Check a List test them against your team. More in the Guide.
- **B:** *Best-ranked free agents in this league, by your Weekly or ROS rankings.*
  - **Top Available:** All shows the top 5 per position; "Starts" = he'd make your lineup this week.
  - **Auto-Find:** checks them against your team ("Would Start", "Upgrade over", "Ranked ahead of").
  - **Check a List:** your own targets, in this league or All My Leagues.
  - Ownership is from your last sync; a manual league only knows your roster.
  - → Guide: trending icon and Show: Trending, Drop 1 order, the tier / 3-spot upgrade rule, Looking To.

### 2. League Command Center (320 words)
- **A (38):** One card per league: what its lineup needs before kickoff, with the buttons that fix it. Tap a name to make it active; Edit reorders, marks "$ Paid" and removes. More in the Guide.
- **B:** *One card per league: what its lineup needs before kickoff, and the buttons that fix it.*
  - Tap a league's name to make it active; Edit moves, marks "$ Paid", removes.
  - Chips: Weekly rankings fresh? Lineup matches Sleeper? Tap one for more.
  - **Optimize All Lineups** uses your Weekly rankings; **Sync All Leagues** also pulls injury news.
  - **Best available:** the top free-agent RBs, WRs and TEs per league; an upgrade beats one of your players.
  - → Guide: upgrade rules, FA vs W, folding, Weekly vs ROS details.

### 3. Scoreboard, "Week N Matchups" (217 words)
- **A (40):** Your matchup in every Sleeper league, from live scores. Record and Median show where you stand; "Still in play" and "Effectively decided" say whether the trailing side can recover. Provisional until the last game is final. More in the Guide.
- **B:** *Your matchup in every Sleeper league this week, from Sleeper's live scores.*
  - **Record / Median:** head-to-head standing (once 4 players a side have played) / against the league median.
  - **Still in play:** the trailing side can recover (win chance from the Matchup Simulator). **Effectively decided:** nobody left, or too little.
  - **Who to root for:** paid leagues count 1.5×, close matchups more, bigger shares of points still to come more.
  - Provisional until the last game is final. Tap a league for its lineup.
  - → Guide: grouping (Paid/Free, Redraft/Dynasty, Competing/Rebuilding), guillotine, Best Ball scoring.

### 4. Positional Power Rankings (97 words)
- **A (41):** Every team scored with your rankings (or Market Consensus): roster strength, not the standings. Start is the best legal lineup against the league average, Ovr the whole roster. Dynasty/keeper add Future and Contender / Retool / Rebuild; redraft gets Contender / Bubble / Longshot.
- **B:** *Every team scored with your rankings (or Market Consensus): roster strength, not standings.*
  - **Start:** best legal lineup, weighed position by position against the league average, so one stud can't hide empty rooms.
  - **Ovr:** whole roster. **QB/RB/WR/TE:** each position room, depth included.
  - **Future** (dynasty/keeper): age-adjusted value plus draft picks.
  - **Labels:** Contender / Retool / Rebuild (dynasty, keeper); Contender / Bubble / Longshot (redraft).

### 5. Optimal Lineup (94 words)
- **A (40):** Your highest-projected lineup, picked by rank. Lock starters with the lock or tap Swap to move players (both last until the next NFL week). FLEX Kickoff Optimization puts the latest kickoffs in SFLEX and FLEX.
- **B:** *Your highest-projected starting lineup, picked by rank.*
  - Lock starters with (lock icon) or tap ⇄ Swap to move players; both last until the next NFL week.
  - FLEX Kickoff Optimization (below) puts the latest kickoffs in SFLEX and FLEX, for the most time to react.
  - Optimize every league at once from the League Command Center.

### 6. FLEX Kickoff Optimization (88 words)
- **A (40):** Who starts is decided by rank first. When on, the slots that take the most positions (SFLEX, then FLEX, W/T, W/R) hold the eligible starters who kick off latest, so you can wait longest to lock in. Off keeps them in rank order.
- **B:** *Who starts is always decided by rank first.*
  - **On:** SFLEX, then FLEX, W/T and W/R hold the eligible starters who kick off latest (most swap flexibility, longest wait to lock in).
  - **Off:** those slots just follow rank order.

### 7. Value settings: roster-spot credit (62 words)
- **A (38):** Sending more players than you get frees bench spots you can refill from waivers, which a plain sum of values misses. When on, the side getting fewer players gets a flat credit per extra roster spot (see the value below).
- **B:** *Credits the side that ends up with fewer players.*
  - Why: freed bench spots can be refilled from waivers; a plain sum of values doesn't count that.
  - When on: a flat credit per "extra" roster spot (a flat estimate; see the value below).

### 8. Keeper leagues (61 words)
- **A (36):** Keeper leagues differ. Like dynasty adds Contender / Retool / Rebuild labels, the Future column, draft picks in the Trade Analyzer, dynasty values and In-Season rankings. Like redraft treats it as redraft everywhere.
- **B:** *Pick the one that matches how many players you keep (most of a roster, or a player or two).*
  - **Like dynasty:** Contender / Retool / Rebuild labels, Future column, draft picks in the Trade Analyzer, dynasty values, In-Season rankings.
  - **Like redraft:** redraft everywhere in Lineup Strategist.

### 9. Trade Analyzer (58 words)
- **A (38):** Enter the players on each side. It shows who owns each, totals each side with your ROS Rankings (Roster tab), and adds a second verdict from market consensus (FantasyCalc values for this league's format, fetched automatically; see Value settings).
- **B:** *Enter the players on each side of a trade.*
  - Shows who owns each player.
  - Totals each side with your ROS Rankings (Roster tab).
  - Second verdict from market consensus, for comparison: FantasyCalc values for this league's format, fetched automatically (Value settings under the button).

### 10. Trade Finder (56 words)
- **A (37):** Compares market consensus (a market CSV or live values) with your ROS rankings to expose buy-low and sell-high candidates. Rank Basis: Overall or Positional; Positional is more accurate for Superflex / TE Premium, where market data prices positions differently.
- **B:** *Market consensus vs your ROS rankings: buy-low and sell-high candidates.*
  - **Source:** upload a market CSV or pull live values.
  - **Rank Basis:** Overall or within-position.
  - Positional is more accurate for Superflex / TE Premium, where market data prices whole positions differently.

## Decisions (owner, 2026-12-06)

1. Budget: about 40 words of prose, or a lead line plus up to four bullets. Bullets where a tooltip lists several
   things, prose for a single idea.
2. Long explanations go to the Guide; the tooltip ends "More in the Guide" as a link (opens when tapped or clicked and
   stays open while focus is inside it, so a keyboard user can reach it).
3. The full list before it lands: below.

## The full list for approval

**Rule for what's not listed:** every tooltip of 40 words or fewer stays word for word, except the ones below that
list several things. The player-list tooltips (Power Rankings cells, "Top of the roster after", the trade lineup
tips: 29 to 44 words, nearly all names) stay as they are: they're already stacked lines capped at 8 names plus "+ N more".
Items 1 to 10 are the ten above (A = prose, B = bullets: **I'd use B for 1, 2, 3, 4, 5, 8, 9 (lists) and A for 6, 7, 10**).

### 11 to 17: remaining static tooltips over 40 words

11. **ROS set picker (51), bullets.** *Any saved ROS set (usually your redraft leagues') for this-season questions:*
    Power Rankings' Start column and labels · the lineup when no Weekly set is loaded · In-Season Rank in the Waiver
    Wire Assistant · **Future** stays on your dynasty rankings; **None** keeps everything there.
12. **Roster (51), bullets.** *Every player on your active league's roster, taxi and IR included.* The chips count
    them by position; tap one to show only that position, All for everyone · Upload ROS Rankings above, or an SoS
    matrix below, to unlock trade/roster analysis.
13. **Positional SoS (49), prose (40).** Upload a CSV or enter positional matchup ranks (1-32; 1 = easiest, 32
    hardest). They become color-coded badges on player cards. If your source ranks 1 = hardest, upload it and turn on
    "My SoS files rank 1 = hardest" below.
14. **Weekly "1 = hardest" switch (48), prose (38).** Weekly matchup ranks (the colored "@ MIN 32" after kickoff) read as
    1 = easiest, 32 = hardest. Turn this on if your file lists the toughest matchup as 1. Season SoS has its own
    switch on the Roster tab's SoS card.
15. **Draft Recap, Draft Strategist (47), bullets.** *How your draft is graded:* **Draft Archetype:** the earliest
    rounds you took core positions · **Positional Grades:** Draft Value Efficiency (pick number minus Custom Rank)
    for your starters · **Steals & Reaches:** your Custom Rank against the pick number.
16. **Simulator's waiver option (47), prose (35).** Also compares your weakest eligible starter at each position with
    the best free agent there, like the Lineup Insights bench comparison but for waivers. If none would beat your
    starters, the results say so.
17. **Matchup Simulator (43), prose (33).** 10,000 simulations from historical data, Sleeper's weekly projections and
    estimated variance. For exploring possibilities, not start/sit advice: it can't know a role, coaching or
    opportunity change that isn't in the data yet.

### 18 to 24: tooltips built from data in code (not in the table above)

18. **Trade verdict, "your value" (i) (about 70 with the waiver line), prose.** Value from your ROS rank (set name
    first, waiver line kept): *Estimated, not entered: your ROS rank converted to points on a 0-10,000 scale that
    weights top players disproportionately (#1 ≈ 10,000, about 1.8% less per rank), so you can compare players on
    your own board.* (36)
19. **Market Consensus verdict (about 50), prose (38).** *Same estimate, applied to the market rank you loaded (Trade
    Finder). Only its overall rank is stored, not its own value points, so this estimates market value; it isn't the
    source's number.*
20. **Scoreboard MVPs / LVPs (about 115), bullets.** *Boom and Bust are judged on his points this week from Sleeper's
    stats, the same in every league.* (If those didn't load: *each league's own points are judged.*)
    **Pts:** what he scored (each league in its own scoring) · **Own:** of your N Sleeper leagues, those with him on your
    roster (manual ones aren't counted) · **Started:** of those, where you started him (Best Ball: the lineup it
    would pick so far) · **MVPs** reached their Boom line, **LVPs** finished under Bust (games over), started either way.
    Lines: QB x / y, … ; change them in Advanced Settings. No K or DEF. (The last bullet runs about 35 words.)
21. **Season MVPs (about 165), bullets.** *Pts added: his points above a typical start at his position (halfway
    between its Bust and Boom lines), summed over every league and week you started him.* **Avg pts:** per start; tap a
    player for the leagues and weeks · **MVPs** added points and boomed in a quarter of the weeks; **LVPs** lost points and
    busted in a quarter (games final) · **Rock Steady** and **Boom or bust** have their own (i), so their lines leave
    this one (nothing lost) · Counts the weeks he was on your roster; lines and scale in Advanced Settings (Best
    Ball: the lineup it picks) · the scope line (Regular season / Full season / Playoffs) stays as the last line.
22. **Steals of your drafts (about 60), bullets.** *Pick cost vs finish, in his own position.* **Cost:** where he
    went at his position (3rd RB taken = RB3), averaged over your leagues · **Finish:** points per game among players
    with at least N games · **Spots:** cost minus finish; a steal must also finish as a starter (top 12 QB or TE, top
    24 RB, top 30 WR) · Keeper picks and auction drafts are left out. **Fell short (42), prose (33):** first-half picks
    that finished three or more spots below cost and out of their tier (RB1-12, RB13-24, …); a later pick costs
    little, so it isn't listed. Rock Steady (38) and Boom or bust (28) stay.
23. **Simulator "how it works" (about 90, or 190 with stat lines), bullets.** *One simulation of 10,000 runs across all
    your live matchups.* Each run draws every live player once and scores him in every league he's in, with that
    league's scoring, so one big night moves all his matchups together · With stat lines on: *under each matchup, the
    full-game line that flips it for each player (that league's scoring, everyone else at his projection)* · **More in
    the Guide** for how the line is built (box score so far plus the rest of his game shaped like his projection,
    capped at twice it, with no TD, one or two more; the row shown is for his projected TDs, tap his name for the
    others; a receiver's yards and TDs count for his QB too; kickers and defenses in points). That detail moves to the
    Guide whole.
24. **Who to root for, "3 of 4 yours" (about 60), bullets.** *For you in 3 of his matchups, against you in 1.* Mostly
    yours (75%+) puts him in Root for, mostly theirs (25% or less) in Against you · **Order:** by kickoff while games
    are left, then paid, close and high-scoring matchups first · Tap a player for his stake; "Decided": none of his
    matchups can change. **Trade impact "How this is worked out" (about 45), prose (38):** *Your team right before and
    right after the trade, rebuilt from Sleeper's moves, both ranked by today's rankings out of N teams (1 =
    strongest). Later moves are left out, so "after" can differ from the table above.*

### 25 to 26: short ones that list things, bullets

25. **Add/Sync League (35).** *Three ways to add leagues:* one league with Sleeper (Username + League ID) · all your
    leagues at once (Username only) · a manual league (leave the Sleeper info blank, click Create Manual).
26. **Waiver Wire Assistant etc.:** as items 1 to 10. Everything else of 40 words or fewer is unchanged.

### Guide changes this needs (Guide text moves, nothing is dropped)

New or extended Guide entries for: Waiver Wire Assistant (trending icon and Show: Trending, Drop 1 order, upgrade
rule, Looking To, Search In), League Command Center (upgrade rules, FA vs W, folding), Scoreboard (grouping,
guillotine, Best Ball scoring) and the Matchup Simulator's stat-line construction. Each tooltip gets "More in the
Guide" linking to its entry. Where the Guide or legend already says something differently I'll note it in LOG and
ask before changing it.

### Tooltips that still need a grep pass

Draft Tracker cards, Power Rankings cells (data-only), roster badges and League Command Center chips: I'll check
each for prose over the budget and add anything found to this list before building.

## Please confirm

Approve this list (or mark changes) and I'll build it: the list CSS, the rewrites, the Guide entries and links,
specs, CHANGELOG lines under both apps, the LOG entry; then delete this page.
