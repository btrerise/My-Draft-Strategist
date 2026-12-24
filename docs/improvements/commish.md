# Commissioner tools: what to add (improvements Q3, research)

Card Q3, from the owner's notes of 2026-11-21. Written 2026-12-23. No app code changed.

## The short version

**Recommendation: build two tools, a lineup check and a rookie draft order sheet. Add head-to-head records later, for everyone.**

- **Sleeper already covers a lot of the list we started with.** It has a league history page, a weekly awards report posted to chat, a dues
  tracker and its own payment service. Rebuilding those would be work for something people already have.
- **What it doesn't seem to do is the checking.** I found nothing in Sleeper that lists who started a player on bye or left a slot
  empty, or that turns Max PF, playoff finish and traded picks into a draft order you can post.
- **Both can be built on what Lineup Strategist already reads**, with no sign-in and no server. The site can't act on Sleeper: it can
  write the post, and you paste it.

## Your picks

**You chose 1 and 2 on 2026-12-23.**

Sizes are my estimates, in the runbook's "to read" terms. IDs are placeholders until the runbook gives them out.

| | Tool | Who it's for | Value | Size | Where | My suggestion |
|---|---|---|---|---|---|---|
| **1** | **Lineup check** (S70) | Commissioners | High, weekly | ~10k | Commissioner page | **Build, before week 1 of 2027** |
| **2** | **Rookie draft order** (S71) | Dynasty commissioners | High, once a year | ~10k | Commissioner page | **Build in January, after S20** |
| **3** | **You against each manager** (S72) | Everyone | Medium, fun | ~8k | Scoreboard, beside S63's past seasons | Later, after S63 |
| **4** | **What changed in the settings** (S73) | Commissioners | Low to medium, once a year | ~4k | Commissioner page | Only if 1 or 2 is built |
| 5 | Draft lottery | Some leagues | Low | ~8k | | Skip: a free one exists |
| 6 | Dues tracking | Paid leagues | | | | Skip: Sleeper has it |
| 7 | Weekly awards | Everyone | | | | Skip: Sleeper posts them |
| 8 | League record book | Everyone | | | | Skip: Sleeper has one |
| 9 | Trade fairness check | Commissioners | | | | Skip: use the Trade Analyzer |
| 10 | Deadlines and reminders | Commissioners | Low | ~5k | | Skip for now |

### 1. Lineup check

Pick a week and see, for every league you run, each team that started someone who couldn't score: on bye, inactive, or an empty slot. It has a
running count per team and a **Copy post** button.

I tried it on seven real leagues (74 teams), weeks 1 to 15 of 2026:

| | Starts |
|---|---|
| Players or defenses on bye | 59 |
| Empty slots | 34 |
| **Clear mistakes, from 23 of the 74 teams** | **93** |
| Players listed inactive for their game (some were covered by an auto-sub, see below) | 110 |
| Active but never got on the field (not a mistake, so left out) | 56 |

**It can't see auto-subs.** All seven leagues have them on. When a manager's named sub steps in, Sleeper's public data still shows the
inactive starter, and nothing public names the sub (F32, `js/mls/week/autoSubs.js`). So in a league with auto-subs (`max_subs` above 0),
an inactive starter may be no mistake at all. Those belong in a separate "check in Sleeper" list, out of the team counts and out of Copy post.

**It also can't know** when a player was ruled out. Sleeper's week stats say who was inactive, not whether the news came on Friday or 90
minutes before kickoff. So it should say "worth a look", never "penalty", and let you dismiss one. Byes and empty slots are the reliable part, with one gap:
a bye is read from a player's team today, so someone who changed teams midseason can be wrong.

**Cost:** one request per league for the week, plus the week's stats file.

### 2. Rookie draft order

Next year's order as a list you can check, copy or share as an image. You choose the league's rule: who is ordered by Max PF (everyone but the
finalists, or only teams that missed the playoffs), then playoff finish for the rest. Traded picks show their new owner. It says "provisional"
until the title game is final. You can also add an extra pick or move a team by hand, because leagues have house rules.

I rebuilt three real 2026 rookie drafts from the 2025 season's data, and **all 36 slots matched**. Those three leagues use the "everyone but the
finalists" rule; the other rule still needs a real draft to check against. Two other leagues that draft by reverse standings didn't match,
as expected, so reverse standings should be a third choice.

It would also list who has traded away future picks, which some leagues tie to paying early. Five dynasty leagues had 7 to 21 such picks each.

**Cost:** about four requests per league (league, rosters, bracket, traded picks), only when opened.

### 3. You against each manager

Your all-time record against each league mate: wins, losses, average score, the closest game and the last meeting. This is the main piece
Sleeper's history page doesn't list, though several other sites do.

A league with four seasons took 82 requests and 0.4 to 0.6 MB. Asked for one at a time that was 9 to 15 seconds, so it needs several at once and
finished seasons kept in the browser. S63 (a renewed league's earlier seasons) already plans that, so this goes after it.

Three things to handle: teams are matched by manager, not team number; some old teams have no manager any more; and consolation games
shouldn't count.

### 4. What changed in the settings

Compares a renewed league with last season: scoring, roster slots, waivers, playoffs. In five renewed leagues it found a real difference
in three: a defensive touchdown scoring line in two, and the playoff round type in another. Useful once a year, and small.

## Where they'd live

**One Commissioner page, opened from the menu, with one line on the Dashboard.** Both appear only if you run a league. Sleeper's
list of league users marks commissioners (`is_owner`, co-commissioners included), and it was filled in for all seven leagues I checked. Sync already downloads
that list. Everyone else sees nothing new, and the five tabs stay as U1 left them.

This only decides what to show. It protects nothing, because all of this is public on Sleeper anyway.

## What others offer

Marked by how I know: **[S]** search results quoting the company's own page, which I couldn't open from here.

| | Has | Doesn't seem to have |
|---|---|---|
| **Sleeper** [S] | League History: champions, all-time standings, weekly and player high scores, brackets [1]. Weekly Reports with awards, posted to chat on Tuesdays [2]. Dues Tracker with a weekly chat reminder [3]. SleeperSafe, which holds the money [4]. Auto-subs [5]. Lineup and score fixes [6]. Random draft order [7] | A bad-lineup list, a Max PF draft order, a lottery with odds, head-to-head records |
| **Yahoo** [S] | A record book, in the app since August 2026 [8], linked past seasons [9], weekly recaps | The same first three |
| **ESPN** [S] | League Manager tools for managers and settings [10]. I found no current full list | Not checked |
| **History sites** [S] | League Legacy, Fantasy Almanac, Sleeper Stats and others: records, rivalries, trophies [11][12][13]. Prices found run from free to $29 a year | A weekly commissioner check |
| **RotoTrade** [S] | A free draft lottery with weighted odds and a timed reveal [14] | |

"Doesn't seem to have" means I found no mention of it, not that I looked inside every app.

**What commissioners complain about:** unpaid dues and managers who stop setting lineups come up most, in advice columns rather than any survey
[15][16]. Dynasty rules pages and forum threads show leagues fining managers or taking picks for illegal lineups [17][18]. Max PF is a widely
recommended way to order rookie drafts, because benching your best players doesn't help you [19]. I couldn't find usable Reddit threads.

## Why the others are a skip

- **Dues.** Sleeper's tracker is seen by the whole league. Ours would live in one browser, so nobody else could see it.
- **Awards and record book.** Sleeper posts and keeps these where the league already is. A share image from us adds little.
- **Trade fairness.** The Trade Analyzer already compares any two sides. A commissioner's version would mostly start arguments, because
  market values aren't proof of anything.
- **Lottery.** Everyone has to trust the draw. Done properly it needs a page the whole league can open and check, and RotoTrade's is free.
- **Reminders.** Sleeper gives the trade deadline and draft time but not a league's own dates, so you'd type most of them in.

## What Sleeper's data allows

| Need | Public API? |
|---|---|
| Lineups, scores, brackets, trades and rosters, by week and season | Yes, back through each renewed league |
| Who the commissioner is | Yes |
| Max PF | Yes (`ppts` on each roster) |
| When a player was ruled out, or whether an auto-sub covered him | No |
| Who paid, league chat, polls | No (not in its documentation) |
| Changing anything: lineups, draft order, chat posts | No, it's read-only [20] |
| Seasons played on another platform | No |

**Needs a server or sign-in:** posting to chat, reminders while the site is closed, and any list the whole league edits together. None of the four picks does.

**A trap for whoever builds these:** `latest_league_winner_roster_id` on a league still names *last* season's champion until this season ends.
Read the bracket instead.

**Terms:** Sleeper's API is free for non-commercial use, under 1,000 calls a minute [20].

## Not checked

This session couldn't open Sleeper's help pages, the history sites or RotoTrade. A look at League History and a Weekly Report in the Sleeper app would
confirm the "skip" on awards and records.

## Sources

1. https://support.sleeper.com/en/articles/3204499-league-history-and-weekly-reports
2. https://sleeper.com/blog/league-history-and-weekly-trophies/
3. https://support.sleeper.com/en/articles/11862228-fantasy-league-dues-tracker
4. https://support.sleeper.com/en/articles/15364522-sleepersafe-rules
5. https://support.sleeper.com/en/articles/9731991-how-does-player-autosubs-work
6. https://support.sleeper.com/en/articles/3410666-adjusting-weekly-lineups-scores
7. https://support.sleeper.com/en/articles/4251896-which-commish-actions-trigger-a-league-message
8. https://fantasynerds.com/news/story/2026/08/16/yahoo-fantasy-app-adds-record-book-pre-draft-rankings-and-draft-ordering-1597865
9. https://help.yahoo.com/kb/SLN6898.html
10. https://support.espn.com/hc/en-us/articles/4669520136596-Add-or-Delete-Team-Managers-LM-Only
11. https://leaguelegacy.io/services/sleeper
12. https://fantasy-almanac.com/
13. https://sleeper-stats.com/ ($29 a year is https://fantalytics.app/)
14. https://rototrade.com/draft-order-generator
15. https://www.dynastynerds.com/?p=168920
16. https://bleacherreport.com/articles/235003-fantasy-football-a-commissioners-checklist-part-i
17. https://forum.dynastyleaguefootball.com/viewtopic.php?t=231121
18. https://www44.myfantasyleague.com/2024/options?L=15570&O=26
19. https://www.footballguys.com/article/2024-draft-order-determination-commissioners-guide
20. https://docs.sleeper.com (read directly)

Everything under "I tried it" was measured on 2026-12-23 against `api.sleeper.app`.
