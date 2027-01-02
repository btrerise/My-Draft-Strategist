# Playoff schedules (S48, 2027-01-01)

**Decided: the owner chose to build nothing and close the card.** The recommendation below is what was offered.

Research only, no app code changed. Question: should the apps show how hard each player's weeks 15-17 are, and from what data?

## Where the data can come from

| Source | For a typical user | Notes |
|---|---|---|
| **The app works it out** | Yes, nothing to upload | Sleeper's weekly stats (`/v1/stats/nfl/regular/<season>/<week>`, which `getWeekStats` already downloads and keeps) carry `fan_pts_allow_qb`, `_rb`, `_wr`, `_te` on each defense's row: PPR points allowed by position. Matched the players' own totals for 5 of 5 defenses checked (week 10, 2026). The schedule is `api.sleeper.app/schedule/nfl/regular/<season>` (27 KB, 3 KB compressed, CORS open; 2027 was still empty on 2027-01-01). A week of stats is about 66 KB compressed. |
| An uploaded file | Rarely | The owner's analyst posts an image. FantasyPros, RotoWire and others publish free articles and tables; no free file download was found. |

The analyst's image was never saved, so his numbers couldn't be compared one by one. S40 found his weekly matchup ranks
agree with plain points allowed (r 0.97). For 2026 after week 10 this method gives ARI as the easiest RB schedule and MIN as the
easiest TE schedule, as RotoWire's article did.

## Does it predict anything?

Seasons 2011-2026 (2026 to week 16; weeks 14-16 before 2021), startable players by their own average through week 13 (24 QB, 48 RB, 60 WR,
20 TE), PPR. Each team's playoff opponents ranked by points allowed, adjusted for the offenses faced.
Gap: points per game against a player's own average, easiest 8 schedules minus hardest 8 (95% range).

| Ranks made | Gap | Easiest 8 still easiest 8 after week 13 | Now in the harder half |
|---|---|---|---|
| August, from last season | 0.72 (0.02 to 1.34) | **32%** (chance: 25%) | 41% (chance: 50%) |
| After week 6 | 0.41 (-0.23 to 1.05) | 63% | 11% |
| After week 10 | 0.61 (-0.12 to 1.30) | 78% | 2% |
| After week 13 | 0.86 (0.21 to 1.59) | | |
| After week 10, plain average | 0.67 (0.05 to 1.31) | 75% | 4% |

Any three-week stretch (more data, 23,176 player-games): **0.69 (0.33 to 1.07)**; QB 1.05, RB 0.79, WR 0.50, TE 0.59 (the WR and TE
ranges touch 0). So it's real but small. Players beat their own average 44% of the time with an easy schedule, 37% with a hard one
(ranks after week 10). For scale: RB24 to RB36 is 2.8 points a game, WR30 to WR42 1.9, and one player's game-to-game spread is 7.2.

- A defense's points allowed barely carry over: r 0.07-0.18 from after week 10 to the playoff weeks, 0.05-0.14 from last season.
- August's gap is the least trustworthy: most of its "easy" schedules weren't easy by week 13, and its range touches 0.
- The plain average does as well as the adjusted one, so the app can use the simple one.

## Our own defense ratings (follow-up, 2027-01-02)

The owner asked whether Sleeper's data could give our own defense ratings, adjusted for the opponents and players faced. It can, but
**no adjustment does measurably better than plain points allowed.** `ratings.mjs`: 2011-2026, weeks 5 on, each rating made only from earlier
weeks; the same startable players, 25,004 player-games. Gap: points a game against a player's own average so far, easiest 8 defenses minus hardest 8.

| Rating | One week | Against plain (95%) | Three weeks ahead | Weeks 15-17 | Agrees with the analyst (r) |
|---|---|---|---|---|---|
| Plain points allowed | **1.48** (1.18 to 1.81) | | 0.82 | 0.90 | **0.97** |
| Adjusted for the offense | 1.52 | +0.04 (-0.14 to 0.20) | 0.86 | 1.01 | 0.95 |
| Adjusted for the players (each against his own average) | 1.55 | +0.07 (-0.12 to 0.28) | 0.75 | 1.07 | 0.91 |
| Players and defenses together | 1.51 | +0.04 (-0.16 to 0.23) | 0.81 | 1.08 | 0.91 |
| Offense, with last season counted early on | 1.60 | +0.12 (-0.06 to 0.30) | 0.88 | 0.99 | 0.94 |

Evening out touchdowns didn't help either. In 2011-2018 the adjusted ratings looked a little better, in 2019-2026 they didn't.
Why: by midseason most defenses have faced a similar mix, and what's left is mostly luck.

- **A single week's matchup is worth more than a playoff schedule:** about 1.5 points between the easiest and hardest 8 (QB 2.5, RB 1.9, TE 1.3,
  WR 0.8). Of two players with similar averages, the one with the easier matchup scored more 54% of the time (55% with the adjusted ratings).
- **Weekly ranks without an upload.** Today "vs KC 28" needs a Weekly file with a matchup rank; without one it's a plain "vs KC". Our plain ranks
  land 1.5 places from the analyst's on average (2026, weeks 9-16), so the app can fill that in by itself from about week 5.
- Display only, still. Sleeper's projections already count the matchup (S40), and a weekly ranker's order presumably does too.
- Too few 2026 games (775) to say whether the analyst's ranks or ours predict better.

## Recommendation (updated 2027-01-02)

One set of plain ratings, two uses: weekly matchup ranks where the uploaded file has none (an uploaded rank wins), and the playoff badge:

The badge stays small, in Lineup Strategist only, worked out by the app, display only, from about week 7:

1. Mark only the easiest 8 and hardest 8 ("PO easy" / "PO hard"). A 1-32 number suggests precision that isn't there.
2. A tap says the rank, the weeks with their opponents, and that it's a tie-breaker. No PO/F2 switch.
3. Each league's own playoff weeks (`playoff_week_start`), on Roster, the Waiver Wire and the Trade Analyzer.
4. No upload, and nothing in Draft Strategist: last season's defenses say too little in August.

It needs no `mls_` key beyond the week stats already kept; season SoS stays untouched. Useful from mid-October, so any time before then.

Re-run: `node fetch.mjs <dir>`, then `node backtest.mjs <dir>` and `node ratings.mjs <dir>` (docs/improvements/playoff-schedule/).
