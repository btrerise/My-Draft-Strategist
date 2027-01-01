# How accurate is the Matchup Simulator? (improvements Q4)

Research card, December 2026. No app code changed. The backtest scripts are in
[`simulator-backtest/`](simulator-backtest/) (see "Re-running it" at the end).

**Short answer: it's well calibrated.** Over 803 finished head-to-head games this season, the Simulator's
kickoff numbers matched what happened: when it said 70-80%, the favourite won 75%; when it said 90%+, 93%. Of the
12 changes tried, none made the kickoff numbers measurably better. What's worth fixing is at the edges: "sure thing"
calls late in the week are slightly too sure (normal draws have thin tails), starters with no game history are left out,
and Questionable players count as certain to play.

![Calibration chart: the Simulator's chance for the favourite against how often the favourite won, at kickoff and on
Sunday evening](simulator-calibration.svg)

## 1. The model as built (`js/mls/sim/`)

| Part | How it works today | Where |
|---|---|---|
| Each player's center | Sleeper's weekly projection in the league's preset (PPR, half or standard); no projection: the average of his past weeks | `matchup.js`, `stats.js` `getPlayerVarianceProfile` |
| Each player's spread | Standard deviation of his weekly scores this season; under 3 games, last season's are added; under 3 in all, at least 40% of the center (`FALLBACK_CV`). No separate rule per position: the spread comes from his own games. **Since Q4d:** blended with 2.5 + 0.35 x the center, his own games weighing n/(n+6) (section 7); **since Q4g** n/(n+12), and the typical one 1.3 times as wide for WRs and TEs (section 8) | `stats.js` |
| Shape | Normal (Box-Muller), clipped at 0 (or at his points so far, mid-game). **Since Q4a:** an ex-Gaussian with the same mean and spread (normal plus an exponential "big game", skew share 0.7), same clipping | `worker.js`, `stats.js` `scoreShape` |
| Correlation | A QB and his own NFL team's WRs/TEs on the same roster share one factor, ρ = 0.35 between every pair in the group (so two WRs also get 0.35). Nothing else: no RB, DEF, K, opponent or same-game links, and nothing across the two rosters. **Since Q4e:** the QB with each own WR 0.32 and TE 0.27, whichever side starts them, his receivers not with each other (section 6) | `worker.js`, `stats.js` `QB_LINK` |
| Questionable | Counted in full at his projection. Doubtful, Out, IR, PUP, SUS, NFI, DNR are left out; so are byes and anyone with no game history | `helpers.js` `SIM_EXCLUDE_STATUSES`, `matchup.js` |
| Live games | Once his team kicks off: his points so far, plus his usual distribution scaled to the share of the game left (mean × share, spread × √share, from ESPN's quarter and clock), floored at what he has. Final: a fixed number | `stats.js` `gameShareLeft`, `getPlayerVarianceProfile` |
| Runs | 10,000 per matchup in a Web Worker: about ±0.5 points of noise at 50%, ±0.3 at 90%. Enough | `ui.js`, `winChance.js` |

The Dashboard's This week chances (`winChance.js`) and the Final Window (S36, `remainingProfiles`) use the same
profiles and worker. Bench-vs-starter and waiver comparisons (`getProbabilityBeats`) use the same normal profiles,
analytically.

## 2. The backtest

**Data.** The owner's 13 Sleeper head-to-head leagues (best ball and the manual league left out: best ball lineups are
chosen after the games), weeks 2-12 of 2026: 803 games (none tied), 143 of them the owner's. Starters as Sleeper
recorded them; Sleeper's projections and weekly stats as served today; the result is Sleeper's matchup score in each
league's own scoring.

**Rules as the app applies them.** The app's own `getPlayerVarianceProfile` and `worker.js` (run unchanged), with
history built the way `getPlayerWeeklyScoreHistory` builds it. A starter with no projection who didn't play is left
out (Sleeper drops an inactive player's projection, standing in for the Out status the app checks); one with no
projection who did play (129 of 16,000) counts at his average, as a Questionable player would.

**Limits.** Sleeper serves the final projection, after inactives, so this is the Simulator **run at kickoff**. A run on
Wednesday sees older projections and Questionable players who may sit; that can't be rebuilt (no history of injury
statuses), so it's untested here. Mid-quarter states aren't rebuilt either: the live checks below use whole windows of
finished games.

### Kickoff: calibration

| Favourite's chance | Games | Said (avg) | Won |
|---|---|---|---|
| 50-60% | 199 | 54.8% | 53.8% |
| 60-70% | 175 | 65.0% | 65.7% |
| 70-80% | 155 | 74.7% | 74.8% |
| 80-90% | 149 | 84.7% | 81.9% |
| 90-100% | 125 | 95.7% | 92.8% |

Brier score 0.184 (a coin flip: 0.250), log loss 0.547. The favourite won 576 games; its chances added up to 584 (within one standard deviation, 12).
Every bin is within its 95% range (chart whiskers); the top two lean a little sure (2-3 points), not significantly.
The owner's own 143 games: Brier 0.184, 102 favourites won against 102.7 expected. (The Monte Carlo itself varies:
two runs gave 0.1839 and 0.1840.)

### During the week (Thursday-Monday)

Players whose game kicked off before the checkpoint are fixed at their final score; the rest are simulated.

| Checkpoint | Brier | Said 99%+ (or 1%-) | Of those, wrong |
|---|---|---|---|
| Sunday morning (Thursday-Saturday games final) | 0.174 | 40 | 2 |
| Sunday evening (1 pm ET games final) | 0.105 | 240 | 2 |
| Monday (only SNF and MNF left) | 0.041 | 598 | 4 |

The Monday misses are all one player left needing a big game: a WR projected 5.7 (spread 4.2) scored 21 to win a
"0.2%" matchup; an RB projected 9.8 scored 22.8 to win a "0.5%" one. Under a normal curve those are 1-in-10,000 to
1-in-100,000 games; they happen about one time in 40 (next section). Sunday evening's middle bins wobble (55% said,
63% won, n 81; 85% said, 78% won, n 120: each under 2 standard errors).

### Players: are the spreads right?

Each player-week once (3,925, at the projection the app used, in the league preset):

| Pos | n | Projected | Scored | Real spread around projection | App's spread (RMS) | Spread / projection | SD of z-scores |
|---|---|---|---|---|---|---|---|
| QB | 619 | 17.0 | 16.8 | 7.3 | 7.3 | 0.43 | 2.29 |
| RB | 1,054 | 11.3 | 11.1 | 7.0 | 6.5 | 0.62 | 1.63 |
| WR | 1,408 | 10.1 | 9.9 | 6.8 | 6.7 | 0.67 | 3.89 |
| TE | 680 | 8.3 | 7.4 | 5.6 | 6.2 | 0.67 | 1.18 |
| DEF | 164 | 7.7 | 7.7 | 5.5 | 5.7 | 0.72 | 1.17 |

(No kickers: none of these leagues start one.) By projection band too (0-5, 5-10, 10-15, 15-20, 20+), the real spread
and the app's agree within 5%. So **on average the spreads are right**, which is why the matchup numbers are. But
**each player's own spread is noisy**: a z-score's SD should be 1, and it's 1.2-3.9, because a spread from 3-12 games
is sometimes far too small (one player's weeks happened to be alike). And the tails are fat: scoring 2+ spreads over
projection happened 6.9% of the time (normal: 2.3%), 3+ spreads 2.65% (normal: 0.13%). A team's total of 8-10
starters averages that out; one player late on Monday, or one bench player against one starter, doesn't.

### Correlation, measured

Residuals (scored minus projected, PPR) of each NFL team's top QB, 2 RBs, 3 WRs, TE and DEF, weeks 2-12:

| Pair | n | r (± 95%) | App uses |
|---|---|---|---|
| QB - own WR | 864 | 0.30 ± 0.06 | 0.35 |
| QB - own TE | 321 | 0.26 ± 0.10 | 0.35 |
| WR - own WR | 773 | -0.03 ± 0.07 | 0.35 (when their QB is rostered too) |
| QB - own RB / K / DEF | 589 / 322 / 302 | 0.02 / 0.06 / -0.05 | 0 |
| QB - opposing QB (same game) | 161 | 0.28 ± 0.14 | 0 |
| TE - opposing QB | 160 | 0.24 ± 0.15 | 0 |
| QB - opposing DEF | 302 | -0.44 ± 0.09 | 0 |

The QB-receiver figure is about right. Two receivers on one team don't move together (they split the targets), but
the shared-factor model gives them 0.35. A QB and the defense he faces move strongly opposite, and a game's two QBs
together; the app has no links across the two rosters.

### Alternatives tried (kickoff, same 803 games, same random draws)

| Change | Brier vs the app (± 1 SE) | Log loss |
|---|---|---|
| The app (seeded replica) | 0.1841 | 0.547 |
| Spreads × 1.1 / × 1.2 / × 0.9 | -0.0001 / +0.0001 / +0.0005 | 0.546 / 0.546 / 0.551 |
| Spread = 40% of projection × 1.5 (S55's rule) | +0.0008 ± 0.0008 | 0.548 |
| Spread = position CV × projection | +0.0006 ± 0.0007 | 0.548 |
| Spread = 2.5 + 0.35 × projection | +0.0003 ± 0.0005 | 0.547 |
| Spread shrunk: history blended with 2.5 + 0.35 × proj, weight n/(n+6) | 0.0000 ± 0.0003 | 0.547 |
| Center in the league's own scoring (TE premium etc.) | +0.0011 ± 0.0019 | 0.554 |
| No QB stack (ρ 0) | -0.0001 ± 0.0004 | 0.548 |
| Same-game factor 0.15 across rosters | +0.0006 ± 0.0004 | 0.549 |
| Skewed (lognormal) draws, same mean and spread | +0.0004 ± 0.0006 | 0.548 |
| Extra team-level spread 8 | +0.0002 ± 0.0005 | 0.547 |
| Starters with no history counted at projection (16 games affected) | 0.212 → 0.200 on those games | |
| Lognormal draws, Monday checkpoint | 0.0411 → 0.0419 | 0.144 → **0.136**; wrong 99% calls 4 → **0** |
| Lognormal draws, Sunday evening | 0.1046 → 0.1048 | 0.330 → 0.328; wrong 99% calls 2 → **0** |

At kickoff nothing beats the app: the outcome is decided by how good Sleeper's projections are (the means), and
any reasonable spread gives the same chances. League scoring didn't help: Sleeper's projections don't project TE
premium bonuses, and scoring-wide offsets (teams scored 8.5 more than their preset projections on average) cancel
between two teams.

## 3. Compared with published methods

- **Projection plus spread, simulated, is the standard approach.** DFS and best-ball simulators (PFF's "simulate the
  slate 10,000 times", the Fantasy Footballers' and Advanced Sports Analytics' stacking simulations) do the same, with
  correlated draws for players in the same game ([Fantasy Footballers](https://www.thefantasyfootballers.com/articles/best-ball-stacking-strategy-through-simulation-fantasy-football/),
  [Advanced Sports Analytics](https://advancedsportsanalytics.substack.com/p/getting-ready-for-nfl-simulations)). Some
  use a full correlation matrix, which has to be repaired to stay valid ([arXiv 2112.07002](https://arxiv.org/pdf/2112.07002));
  the app's one-factor stack is the simple version of that.
- **Shape.** Single-player scores skew right with a floor at 0: gamma or lognormal, RBs most of all; a team's total is
  close to normal ([Footballguys, Expectation and Variance](https://www.footballguys.com/article/DFS_expectationvariance),
  [Footballguys, The Law of Power](https://www.footballguys.com/article/HarstadFiT11)). The backtest agrees: normal is
  fine for whole lineups at kickoff, wrong for one player's tail.
- **Questionable players.** Since 2016, about 71% of players listed Questionable on the final report played (70.7%,
  and 71.5% for 2017-2022); Doubtful, 6.9% ([Footballguys](https://www.footballguys.com/article/2025-chance-to-play-questionable-vs-doubtful),
  [2024 edition](https://www.footballguys.com/article/2024-injury-index-chance-to-play-questionable-vs-doubtful)). The
  app counts Questionable at 100% and Doubtful at 0%: close for Doubtful, generous for Questionable before inactives.

## 4. Proposed changes, ranked by gain

Each is a card for later; none is built. "S55" says whether the playoff chances (`playoffStrength.js`) would need the
same change.

1. **Q4a: Fat-tailed player draws (lognormal with the same mean and spread, or a gamma).** *Built in Q4a as an
   ex-Gaussian instead: a lognormal fixed the right tail but thinned the left one (weeks under a quarter of the
   projection: 11.5% seen, lognormal 3.4%, normal 10.4%, ex-Gaussian 9.1%) and scored each player worse; see
   `docs/improvements/LOG.md`, Q4a, and `simulator-backtest/shapes.mjs`.* Gain: late-week "sure
   things" become honest (wrong 99% calls 4 → 0 on Monday, log loss 0.144 → 0.136), and the Final Window's sweat
   numbers follow; kickoff numbers unchanged. One function in `worker.js` (the draw), and the same normal-CDF
   replacement in `stats.js` (Boom/Bust, `getProbabilityBeats`) to stay consistent. **S55:** its live week (`liveStrength`)
   sums spreads into one normal per team; near the end of a week the same over-sureness applies there (only the
   current week; whole weeks ahead are team totals, fine as normal).
2. **Q4b: Questionable at about 71% to play.** Each run, a Questionable starter plays with 0.71 probability, else
   scores 0 (until his game kicks off or his projection disappears). Gain: untestable here (no history of statuses),
   but it's the one input the kickoff backtest can't see and the one that matters most on Wednesday-Saturday, when
   people use the Simulator to choose a lineup. Show the rate in the Guide. **S55:** yes for the current week's
   projections (they count Questionable in full too).
3. **Q4c: Count starters with no game history** at their projection with the 40% fallback spread (as
   `remainingProfiles` already does) instead of leaving them out. Gain: 2% of games (rookie QBs, mid-season
   call-ups); Brier on those 0.212 → 0.200. A few lines in `matchup.js` and `winChance.js`; the "excluded" toast loses
   a case. **S55:** no (it uses projections, not history).
4. **Q4d: Shrink each player's spread toward 2.5 + 0.35 × projection** *(built; see section 7)* (weight n/(n+6) on his own history). Neutral
   for matchups, but it fixes the noisy single-player spreads (z SD 1.2-3.9) that bench-vs-starter, waiver insights and
   Boom/Bust read one at a time. Needs its own check: a backtest of "bench player beats starter X%" calibration first.
   **S55:** no (it already uses 40% of the projection, no history).
5. **Q4e: Correlation as measured.** *Built, without the DEF and QB-QB links; see section 6.* QB with each own WR/TE 0.30 (from 0.35) but receivers not with each other
   (pairwise, through the QB); optionally across rosters: a QB and the DEF facing him -0.44, the two QBs of one game
   +0.28. Gain: none in win chances (ρ 0 scored the same); it makes the range of scores truer and helps the
   "you're starting his opponent's defense" sort of question. Low priority. **S55:** keep its copy of the constant in
   step.

Not proposed: spread scaling (already right on average), league scoring for the center (no gain), more runs (10,000
is enough), a team-level or same-game factor for win chances (no gain).

## 5. Opponent strength (S40, 2026-12-25)

**Question.** Should a hard or easy matchup move a player's chances further? Only if Sleeper's projections miss it.
**They don't.** No app code changed.

**Data.** Sleeper's projections against real points (PPR), weeks 5 on, 2023-2025 and 2026 to week 15: 11,375
player-weeks projected high enough to start. Opponent strength is what was known before each week: points allowed to
the position so far, adjusted for the offenses faced. One "spread" is roughly the 5th-softest defense against an
average one. For 2026 also the owner's own weekly files (weeks 9-15, 1,191 player-weeks), whose matchup ranks agree with
this measure (r 0.97 with plain points allowed).

Scored minus projected, by the owner's matchup ranks:

| Matchup | Players | Projected | Scored |
|---|---|---|---|
| Easiest 8 | 301 | 11.17 | 11.14 |
| Middle 16 | 621 | 10.91 | 10.96 |
| Toughest 8 | 269 | 11.02 | 10.91 |

Points missed per one spread easier opponent (± 95%):

| Pos | 2026 | 2023-2025 |
|---|---|---|
| QB | -0.06 ± 0.88 | +0.30 ± 0.44 |
| RB | -0.10 ± 0.73 | +0.26 ± 0.34 |
| WR | -0.10 ± 0.57 | +0.19 ± 0.29 |
| TE | +0.05 ± 0.59 | +0.25 ± 0.42 |
| K | +0.20 ± 0.53 | +0.23 ± 0.26 |
| DEF | +0.06 ± 0.58 | **+0.84 ± 0.35** |

Only team defenses leaned, and only before this season (2026's projections move DEF more: 0.81 points per spread, 0.43 to
0.53 before). The skill positions' small plus in 2023-2025 (RB, WR and TE together +0.22 ± 0.19) is a
fifth of a point: too small to see in a win chance. **Hard matchups aren't more boom-or-bust either:** the size of the miss changes by about 2% or less per
spread at every position over the four seasons, none of it significant.

**Tried on the owner's 781 games, weeks 5-15 of 2026** (13 leagues, league scoring, at kickoff, same draws; learned on 2023-2025):

| Change | Brier vs the app (± 1 SE) | Chances move by |
|---|---|---|
| The app | 0.1832 | |
| Mean moved by what 2023-2025 showed | +0.0009 ± 0.0004 | 0.8 points |
| The same, DEF only | +0.0001 ± 0.0002 | 0.1 |
| Mean moved 5% / 10% per spread (a guess at a "matchup boost") | **+0.0037 ± 0.0011** / **+0.0089 ± 0.0021** (worse) | 2.4 / 4.6 |
| Tough matchups 10% wider per spread | 0.0000 ± 0.0002 | 0.4 |
| Tough matchups 10% narrower per spread | +0.0001 ± 0.0002 | 0.4 |

So a matchup boost counts the opponent twice and makes the chances worse. Changing the spread by matchup
does nothing either way. The side with the easier
matchups won 48% where the app said 51.4%, so nothing is left on the table there.

**Without a projection** (73 of 15,203 starters) the app centers on a player's own average, which can't see the opponent. An
adjustment there would cut the squared miss by 0.7% (49.7 to 49.3), against 43.2 with a projection: not worth a second model.

**Limits.** Sleeper serves its final projections, so an early-week run is untested. The app never turns your weekly ranks
into points, so the card's third case (your ranks as the source) doesn't exist today; if it ever does, check it then.

## 6. Who moves with whom (Q4e, 2026-12-30)

Section 2's table again on three seasons (2024, 2025, and weeks 2-16 of 2026; `links.mjs`), r with its 95% range:

| Pair | Pairs seen | r | The app before | The app since Q4e |
|---|---|---|---|---|
| QB - own WR | 3,999 | 0.32 ± 0.03 | 0.18 | 0.32 |
| QB - own TE | 1,419 | 0.27 ± 0.05 | 0.18 | 0.27 |
| WR - own WR | 3,623 | -0.02 ± 0.03 | 0.18 (when their QB is rostered too) | 0 |
| WR - own TE | 3,862 | -0.01 ± 0.03 | 0.18 (same) | 0 |
| QB - own RB / K / DEF | 2,602 / 1,445 / 1,440 | 0.06 / 0.03 / -0.07 | 0 | 0 |
| QB - DEF he faces | 1,440 | -0.40 ± 0.04 | 0 | 0 |
| QB - opposing QB | 733 | 0.21 ± 0.07 | 0 | 0 |
| RB - DEF he faces | 2,554 | -0.23 ± 0.04 | 0 | 0 |

**The old 0.35 was really 0.18.** Since Q4a a score is part normal draw, part "big game" draw, and the shared factor sat in the
normal part alone (51% of the spread squared). The link now sits in both parts, so the scores themselves correlate as measured.

**Win chances: no more and no less accurate** (803 games, weeks 2-12, the app's worker): kickoff Brier 0.1842 before and after,
Sunday evening 0.1046 and 0.1049, Monday 0.0412 and 0.0411. A chance moves 0.5 points on average, most of that the
10,000 runs' own noise. The stronger QB link and the dropped receiver link nearly cancel in a team's total.

**The two links left out** (your DEF against their QB, the two QBs of one game), tried on 1,000 games of weeks 2-15: 121 have such a pair;
their chances move 0.24 points on average (0.8 at most at kickoff, 2 on a Monday), with the same Brier.

**A QB and his own receiver on opposite sides** (Benton, 2026-12-30: linked, as the Final Window always did). Common: 453 of the same 1,000
games have one at kickoff, 197 on Sunday evening, 42 on a Monday. Against linking each roster alone, with enough runs to leave little noise, those chances move about
0.3 points on average at kickoff (1.2 at most in the 42 games sampled) and 0.9 on a Monday (3.5 at most). Accuracy doesn't change:
Brier 0.1848 and 0.1849 at kickoff, 0.0984 and 0.0982 on Sunday evening, 0.0271 and 0.0265 on a Monday (± 0.0009).
The playoff chances draw each team by itself, so they link a QB only with receivers on his own fantasy team.

## 7. Steadier spreads for one player (Q4d, 2026-12-31)

**Question.** A player's spread comes from his own 3 to 15 games, so a few alike weeks make it far too small. Does blending it with a
typical spread, 2.5 + 0.35 x projection (his own weighs n/(n+6)), make one-on-one calls and Boom/Bust truer?
**Yes: Boom/Bust a little, bench calls barely, matchup chances not at all.** Built (`steadySpread` in `stats.js`, owner's choice), n/(n+6).

**Data** (`spread.mjs`). The owner's 13 leagues, weeks 2-16 of 2026, each league's scoring, at kickoff; and every startable player of 2023-2025
(PPR), which played no part in choosing the blend. Error is the Brier score, ± one standard error with weeks as the unit.

| | Calls | Error before | Blend, n/(n+6) | n/(n+12) |
|---|---|---|---|---|
| Bench player against the starter he'd replace | 18,712 | 0.2051 | -0.0016 ± 0.0004 | -0.0017 |
| Of those, shown (over 50%) | 3,702 | 0.2420 | -0.0017 ± 0.0006 | -0.0018 |
| Same position, 2023-2025 | 35,547 | 0.2447 | -0.0009 ± 0.0001 | -0.0010 |
| Boom, 2026 / 2023-2025 | 17,350 / 11,144 | 0.1535 / 0.1427 | -0.0025 ± 0.0006 / -0.0018 ± 0.0004 | -0.0029 / -0.0020 |
| Bust, 2026 / 2023-2025 | 17,350 / 11,144 | 0.1941 / 0.2028 | -0.0052 ± 0.0006 / -0.0061 ± 0.0006 | -0.0059 / -0.0070 |

**Where it shows.** The sure-sounding ends. Starters given under a 5% bust chance busted 13.4% of the time (2026); the blend puts half as many
there, and those busted 8.3%. Bench and starter calls of 90% and up: said 95.1, was 88.5; blended, said 93.6, was 91.7. Where a player's own spread was
under half the typical one, his real miss was 2.6 times it; blended, 1.3 times.

**What it doesn't do.** His bench calls move 0.8 points in the middle (3.2 at the 90th percentile, 9.8 at most). Only 198 of the 3,702 shown calls
appear in one version and not the other, and the blend was right on 98: which swaps are suggested gets no better.
Bust stays too low for WR and TE either way (WR said 29%, was 37%): the curve's shape, not the spread.

**Projected for almost nothing.** The typical spread is at most twice the projection. Without that, someone projected for under half a point (982 player-weeks of 2023-2025; they
scored 0.80 on average) came out at 1.22 in the runs; with it 0.79. It only matters under about 1.5 points.

**Matchup chances** (`spread-matchups.mjs`, 1,073 games, weeks 2-16, 1,200 runs each): kickoff Brier 0.1845 and 0.1849 (+0.0004 ± 0.0002), Sunday evening 0.1055 and
0.1050, Monday 0.0375 and 0.0376. They move 0.4 to 0.7 points on average.
The playoff chances' week being played (`s55-live.mjs`, weeks 2-12) is as accurate too: Monday 0.0412 before and after; later weeks don't use these spreads.

## 8. Bust chances for WRs and TEs (Q4g, 2026-12-31)

**Question.** Q4d left bust too low for WRs and TEs and blamed the curve's shape. Is it? **Mostly not: their spreads are too narrow.** Built everywhere the spread is used (`WIDER` in `stats.js`, owner's choice). Real WR and TE
scores miss their projections by 1.03 to 1.20 times the spread the app gives (2023-2025); a more skewed curve alone moves bust under 2 points and, at 0.9, scored
2023-24 worse.

**Data** (`bust.mjs`). Every startable player of 2023-24 (the change was chosen on these) and 2025 (it wasn't), PPR; and the starters in the owner's 13 leagues,
weeks 2-16 of 2026, each league's scoring. The change: the typical spread 1.3 times as wide for WRs and TEs, his own games weighing n/(n+12). Differences are
Brier scores against the app, ± one standard error with weeks as the unit.

| | Weeks | Bust: app | Changed | Was | Bust error | Boom: app | Changed | Was | Boom error |
|---|---|---|---|---|---|---|---|---|---|
| WR 2023-24 | 2,302 | 34.6 | 37.1 | 39.7 | -0.0012 ± 0.0008 | 11.5 | 13.6 | 14.6 | -0.0011 ± 0.0004 |
| WR 2025 | 1,086 | 32.5 | 35.4 | 41.7 | -0.0035 ± 0.0012 | 12.4 | 14.7 | 13.5 | -0.0005 ± 0.0005 |
| WR, leagues 2026 | 6,281 | 29.3 | 32.3 | 36.7 | -0.0053 ± 0.0010 | 16.8 | 18.8 | 17.6 | -0.0007 ± 0.0005 |
| TE 2023-24 | 869 | 32.5 | 35.6 | 33.6 | -0.0013 ± 0.0013 | 13.9 | 16.5 | 19.1 | -0.0026 ± 0.0010 |
| TE 2025 | 507 | 30.0 | 33.5 | 34.3 | -0.0020 ± 0.0015 | 15.5 | 18.2 | 17.8 | -0.0018 ± 0.0014 |
| TE, leagues 2026 | 2,748 | 21.0 | 24.7 | 32.7 | -0.0087 ± 0.0017 | 28.8 | 30.3 | 24.2 | +0.0006 ± 0.0010 |

The whole score is predicted better in all six rows too.

**What's left is partly the projections.** In the owner's leagues TEs scored 0.9 to 1.6 points under theirs in 2026, and WRs projected 14 and up 1.1 under. With each third
of the players centered on what it really scored, the changed bust would read 30.8 for TEs (was 32.7) and 33.9 for WRs (was 36.7). Not corrected: in 2023-24 TEs scored 0.8 *over*.
The rest is the shape. A skew share of 0.8 on top adds under a point of WR bust, for a second curve in every simulation.

**n/(n+12) in place of n/(n+6)** is a little better at every position and in every set (whole score), so the gain Q4d saw holds.

**RB and QB.** RB bust was about right in 2023-24 (27.8, was 28.2) and too low in 2025 and 2026 (26.0 and 21.8, was 32.1 and 27.1), when RBs projected 12 to 16 scored 1.2 under (2026). QB bust
was 7 to 9 points too low in 2023-2025, because Sleeper's QB projections ran 1.8 to 2.7 points high; in 2026 it's right (19.0, was 20.1). Neither is a spread problem.

**Matchup chances** (`spread-matchups.mjs`, 1,073 games, weeks 2-16): kickoff Brier 0.1849 and 0.1847 (-0.0002 ± 0.0004), Sunday evening 0.1051 and 0.1047, Monday 0.0376 both.
Chances move 1.2, 1.0 and 0.4 points on average; wrong 99% calls go from 1, 4 and 1 to 0, 1 and 0.
The playoff chances' week being played (`s55-live.mjs`, weeks 2-12, as the app caps it): kickoff 0.1843 and 0.1846, Sunday evening 0.1044 both, Monday 0.0412 and 0.0413
(log loss 0.1351 and 0.1336). Later weeks don't use these spreads.

**Two things the fresh review raised.** Scores can't go under 0, so a wider spread lifts a low projection's average in the runs: WRs and TEs projected 2 to 4 (1,773 weeks of 2023-2025) average
0.2 more than before, and were already 0.3 to 0.4 over. Left alone: their whole score is still predicted better with the wider spread, in every band from 0.5 to 8 points, and such starters are rare. Mid-game
the same lift would have grown as time ran out, so the extra width shrinks with the share of the game left, not its square root. Mid-quarter states can't be backtested.

## Re-running it

```sh
cd docs/improvements/simulator-backtest
node fetch.mjs <data dir> <MLS backup .json> [last week]   # Sleeper + ESPN, ~40 MB; set SEASON and LAST (last finished week) at the top
node kickoff.mjs <data dir> <out dir>          # the app's worker, 10,000 runs a game; calibration table (~75 s)
node live.mjs <data dir> <out dir>             # the three checkpoints
node chart.mjs <out dir>                       # redraws ../simulator-calibration.svg
node players.mjs <data dir> <out dir>          # spreads by position (writes cvfit.json, which variants.mjs reads)
node variants.mjs <data dir> <out dir>         # the alternatives table (~2 min)
node correlations.mjs <data dir>; node tails.mjs <data dir>; node no-history.mjs <data dir>
node links.mjs <folder for its files> [last week]   # Q4e: section 6's table, 2024 on (~30 s)
node shapes.mjs <data dir> [0.7]; node s55-live.mjs <data dir>   # Q4a: the shape, and S55's week being played
node spread.mjs leagues <data dir> [last week]; node spread.mjs seasons <folder for its files>   # Q4d: section 7 (~90 s each)
node spread-matchups.mjs <data dir> [last week] [kickoff|evening|monday]   # Q4d: matchup chances
node bust.mjs leagues <data dir>; node bust.mjs seasons <the folder spread.mjs filled>   # Q4g: section 8 (~5 s each)
node opponent.mjs <data dir fetched to week 15> <folder for 2023-2026 player files>   # S40 (~95 s; downloads ~250 MB the first time)
```

Uses the repo's own `js/mls/sim/stats.js` and `worker.js`, so a changed model can be backtested the same way.
Since Q4d the app's spreads are the blended ones (and since Q4g a WR's and a TE's are wider, so these scripts pass his position), so the "shrunk" row of `variants.mjs` blends twice; `spread.mjs` and `spread-matchups.mjs` rebuild the old spreads themselves.
