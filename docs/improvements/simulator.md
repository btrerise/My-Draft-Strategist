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
| Each player's spread | Standard deviation of his weekly scores this season; under 3 games, last season's are added; under 3 in all, at least 40% of the center (`FALLBACK_CV`). No separate rule per position: the spread comes from his own games | `stats.js` |
| Shape | Normal (Box-Muller), clipped at 0 (or at his points so far, mid-game). **Since Q4a:** an ex-Gaussian with the same mean and spread (normal plus an exponential "big game", skew share 0.7), same clipping | `worker.js`, `stats.js` `scoreShape` |
| Correlation | A QB and his own NFL team's WRs/TEs on the same roster share one factor, ρ = 0.35 between every pair in the group (so two WRs also get 0.35). Nothing else: no RB, DEF, K, opponent or same-game links, and nothing across the two rosters | `worker.js` `QB_STACK_CORRELATION` |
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
4. **Q4d: Shrink each player's spread toward 2.5 + 0.35 × projection** (weight n/(n+6) on his own history). Neutral
   for matchups, but it fixes the noisy single-player spreads (z SD 1.2-3.9) that bench-vs-starter, waiver insights and
   Boom/Bust read one at a time. Needs its own check: a backtest of "bench player beats starter X%" calibration first.
   **S55:** no (it already uses 40% of the projection, no history).
5. **Q4e: Correlation as measured.** QB with each own WR/TE 0.30 (from 0.35) but receivers not with each other
   (pairwise, through the QB); optionally across rosters: a QB and the DEF facing him -0.44, the two QBs of one game
   +0.28. Gain: none in win chances (ρ 0 scored the same); it makes the range of scores truer and helps the
   "you're starting his opponent's defense" sort of question. Low priority. **S55:** keep its copy of the constant in
   step.

Not proposed: spread scaling (already right on average), league scoring for the center (no gain), more runs (10,000
is enough), a team-level or same-game factor for win chances (no gain).

## Re-running it

```sh
cd docs/improvements/simulator-backtest
node fetch.mjs <data dir> <MLS backup .json>   # Sleeper + ESPN, ~40 MB; set SEASON and LAST (last finished week) at the top
node kickoff.mjs <data dir> <out dir>          # the app's worker, 10,000 runs a game; calibration table (~75 s)
node live.mjs <data dir> <out dir>             # the three checkpoints
node chart.mjs <out dir>                       # redraws ../simulator-calibration.svg
node players.mjs <data dir> <out dir>          # spreads by position (writes cvfit.json, which variants.mjs reads)
node variants.mjs <data dir> <out dir>         # the alternatives table (~2 min)
node correlations.mjs <data dir>; node tails.mjs <data dir>; node no-history.mjs <data dir>
node shapes.mjs <data dir> [0.7]; node s55-live.mjs <data dir>   # Q4a: the shape, and S55's week being played
```

Uses the repo's own `js/mls/sim/stats.js` and `worker.js`, so a changed model can be backtested the same way.
