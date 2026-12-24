# Draft Strategist for rookie drafts (improvements D1, research)

From the owner, 2026-11-12: features for Draft Strategist that use what Lineup Strategist knows, for dynasty rookie drafts.
Written 2026-12-24. No app code changed.

## The short version

**Recommendation: fix the Board first (F65), then build "Your rookie drafts" (S74) and "Who'll still be there" (S75), all by late April.**

- **The Board draws every rookie draft wrong today.** Rookie drafts are linear (round 2 starts with team 1 again); the Board
  draws them all as snake, so rounds 2 and 4 are back to front.
- **The biggest nuisance is having many at once.** Thirteen 2026 rookie drafts were checked, with up to eight running at the same
  time, most with an 8-hour clock. Each one has to be added to Draft Strategist by pasting its draft ID.
- **Guessing picks from other teams' needs doesn't work.** In 12 replayed drafts, knowing each team's thin positions
  made the guesses no better. Knowing how far players usually slide does work, and it's simpler.

## Your picks

**You chose 1 to 4 on 2026-12-24.**

Sizes are estimates in the runbook's terms. IDs are placeholders until the runbook gives them out.

| | Idea | What it gives you | Value | Size | My suggestion |
|---|---|---|---|---|---|
| **1** | **Fix the Board for rookie drafts** (F65) | Picks under the right team, traded picks under who made them | High | ~5k | **Build first** (bug) |
| **2** | **Your rookie drafts** (S74) | Every league's draft in one list, one tap to open, whose clock it is, your picks | High | ~12k | **Build** |
| **3** | **Who'll still be there** (S75) | Each player's chance of lasting to your next pick | High | ~10k | **Build** |
| 4 | Your team in a rookie draft (S76) | Your real roster beside the rookies, and where you're thin | Medium | ~12k | Build if there's time before May |
| 5 | Rookie draft recap (S77) | What you got for each pick, and your Power Rankings before and after | Medium | ~6k | Later: after S76, which it reuses |
| 6 | Trade up or down | What moving a few spots costs | Medium | in S44 | Leave it to S44 |
| 7 | Other teams' needs | A guess at who takes whom | Low | ~10k | Skip: it didn't predict picks |

### 1. Fix the Board for rookie drafts (F65)

Seen by syncing a finished 2026 rookie draft into today's app; `rookie-drafts/board-today-1280.png` shows it with made-up teams.

- **Linear drafts are drawn as snake.** `syncSleeperDraft` keeps only the teams, the rounds and third-round reversal, not the
  draft's `type`, and `board.js` always reverses even rounds. Pick 2.01 appears under the last team. Four of the 13 drafts also carry
  a leftover "third-round reversal" setting, which means nothing in a linear draft.
- **Traded picks sit under the team that traded them away.** 190 of 552 picks (about one in three) were made by a team
  other than the column's. The cell should say who picked.
- **Two smaller gaps:** the Team tab compares a few rookies with your league's full lineup (nine empty slots in the draft I
  synced), and Draft Recap never shows, because it waits for a full roster. S76 and S77 cover these.

### 2. Your rookie drafts (S74)

Mock-ups: `rookie-drafts/1-your-rookie-drafts-375.png` and `-1280.png`.

A card on Draft Strategist's Dashboard, shown only while you have a rookie draft coming or running. Leagues where you're on the clock
come first, then by how soon you pick. Each row has the time left, your picks (traded ones say where they came from), and Open,
which syncs that draft as pasting its ID does today.

- **Data:** one request lists all of a user's drafts for a season (`/user/<id>/drafts/nfl/<season>`). It leaves out the order, so each
  rookie draft needs two or three more (the draft, its traded picks, and its picks once it's running): about 40 requests for 13 leagues,
  against Sleeper's limit of 1,000 a minute.
- **Which are rookie drafts:** linear, in a dynasty league, a handful of rounds. Sleeper's "rookies only" setting (`player_type` 1) isn't
  enough: two of the 13 didn't use it.
- **Time left** needs care: Sleeper can pause the clock overnight (`autopause_*`).
- **Before the order is set**, it shows only the rounds you hold, or S71's projected order (below).

### 3. Who'll still be there (S75)

Mock-ups: `rookie-drafts/2-still-there-375.png` and `-1280.png`. Their percentages come from the replay below.

A line above the Tracker's list with your next picks, and on each player the chance of lasting until then. It uses your own
rookie list and the number of picks in between, nothing about the other teams. It needs F65's pick order and traded picks.

### 4. Your team in a rookie draft (S76)

The Team tab shows your whole roster with the rookies you've drafted, and how each position ranks in your league (Power Rankings' math).
A thin position gets a mark on the Tracker. It should inform, not reorder: your rankings stay the order. The replay says nothing
about whether drafting for need is wise, only that others don't clearly do it.

- **Rosters:** ask Sleeper (one request) instead of reading Lineup Strategist's copy. That copy is as old as the last sync, and may still
  be last season's league.
- **From Lineup Strategist's storage:** the dynasty rankings you use for that league. Without them, FantasyCalc's ranks.
- **Code:** `computePositionalPower` (`js/mls/power/shared.js`) and its helpers would move to `js/shared/`. Draft Strategist can't
  import from `js/mls/`. It's a careful move, since Power Rankings runs on it.

### 5. Rookie draft recap (S77)

After your last pick: each pick against where your list had the player, and your position ranks before and after. Lineup Strategist's Power
Rankings already include the rookies after a sync, so the new part is only the comparison.

### 6 and 7. Not as their own cards

- **Trade up or down:** S44 will value picks by slot in the Trade Analyzer. A second trade tool here would repeat it.
- **Other teams' needs:** see the replay.

## The replay: do needs predict picks?

I replayed 12 superflex rookie drafts from 2026 (552 picks, 89 managers). For each, the "list" was the typical pick of every rookie in the
other 11 drafts. Rosters were rebuilt to the day of the draft from last season's final rosters and the trades and moves since, and veterans
valued by Sleeper's dynasty ADP from before the drafts. Each draft was guessed from the other 11.

| Guessing each pick | Exact player | In the top 3 guesses |
|---|---|---|
| From the list alone | 28.8% | 58.9% |
| List plus each team's thin positions | 28.8% | 58.9% |

- **Round 1 is predictable, later rounds aren't:** the top 3 guesses held the pick 90% of the time in round 1, 57% in round 2, 43% after.
- **Quarterback is the one exception, and a small one:** teams thin at QB leaned toward one, but using that barely moved the guesses
  (29.0% exact).

**Chance of lasting to your next pick** (error score: 0 is perfect, 0.25 is a coin flip):

| | Chances (S75) | "The next N on the list will go" |
|---|---|---|
| List from the other 11 drafts | 0.163 | 0.240 |
| List from just one other draft | 0.183 | 0.275 |

The chances are also honest: players given 60 to 80% lasted 68% of the time, and those given 20 to 40% lasted 24%.

**Limits.** One rookie class, superflex only, and drafts that share some managers, one of them in all 12. The lists came from real drafts of the
same class; an analyst's list made beforehand may do worse. The one number behind the chances was set on all 12 drafts together. S75 should be checked against the first 2027 drafts.

## Rookie rankings: what exists

- **Your own file** works today and should stay the main source.
- **FantasyCalc** ranks this year's rookies among all players, so its order works as a rookie list. The 2027 class isn't in it yet, only 2027
  picks; whether it is by late April needs a look then. K8's shared copy already fits its terms (one cached copy, credit near the data);
  Draft Strategist would need that credit too.
- **Fantasy Football Calculator's rookie list** (Quick-Start's "Dynasty - Rookie Draft") is empty now. When it fills for a new class is unknown.
- **Sleeper** has a rookie ADP field, but it's empty for 2025, 2026 and 2027.

## Where this overlaps other cards

- **S71 (next season's rookie draft order):** S71 works out the order before the commissioner sets it; S74 and S75 read the order once
  Sleeper has it. They meet in the weeks between. **S71 should put its order rules in `js/shared/`**, not `js/mls/`, so S74 can show
  "about 1.03" early. Nothing else overlaps: S71 is for commissioners, on Lineup Strategist.
- **S44 (picks by slot):** needs the same "who owns which slot" step as F65. Whichever comes second reuses it.
- **N4 to N7 (alerts):** N4 alerts only while Draft Strategist is open, which suits a live draft, not one that runs for days.
  N5 to N7 (alerts with it closed) fit rookie drafts well. If you want those for rookie drafts, they need to land by late April too.
- **S42 (Draft Strategist's Dashboard):** plans a card per draft; S74's rows should be that card's start, not a second list.

## When

The 2027 NFL Draft is April 29 to May 1. In 2026 the first of these rookie drafts opened on April 27, and most ran May 1 to 18. So: F65 any time,
S74 and S75 in March or April, S76 if there's room, S77 after it.

## What others offer

From search results only, not tried: PFF's draft assistant syncs with Sleeper and predicts who'll be available; Draft Sharks and FantasyPros
have paid assistants that follow a draft. I didn't see one that lists all your running rookie drafts together, but didn't look hard.

## Sources

Sleeper's API ([docs](https://docs.sleeper.com/)) and FantasyCalc's values, read 2026-12-24;
[NFL: 2027 draft dates](https://www.nfl.com/news/nfl-announces-dates-for-2027-draft-in-washington-d-c);
[PFF's draft assistant](https://www.pff.com/news/fantasy-football-introducing-the-new-pff-live-draft-assistant);
[Draft Sharks](https://draftsharks.com/kb/best-dynasty-tools); [FantasyPros](https://fantasypros.com/dynasty26). FantasyCalc's terms: `support.md`.
