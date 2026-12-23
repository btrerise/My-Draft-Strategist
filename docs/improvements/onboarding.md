# Onboarding for new users (improvements U2, research)

From the owner, 2026-11-08: review the onboarding for new users, thinking of apps that point at a part of the screen with a
small window explaining it, and whether Material 3 has something for it. Written 2026-12-23. No app code changed.

## The short version

**Recommendation: fix the start first (option C), then add a few one-time tips (option B). Skip the tour (option A).**

- **New users don't get stuck because nothing is explained. They get stuck because the first step is hard to find and the
  second one isn't shown.** A tour would point at those same screens; option C shortens them.
- **Material 3 has a pattern for the small window:** a *persistent rich tooltip*, which may appear on page load to explain a
  new feature. It has no guidance for a multi-step tour.
- **Build our own small module**, not a library: it's one tooltip at a time, and the site already has most of the parts.
- **Two things to fix whatever you choose** (seen on main, below): the page ends up at the Ko-fi buttons after a first
  import, and the checklist says weekly rankings are needed when they aren't.

## Today's first visit

Walked with an empty browser at 375 and 1280px: the tests' Sleeper leagues, real FantasyCalc values and real ADP from
Fantasy Football Calculator. Pictures: `onboarding/today-375.png`, `onboarding/today-1280.png`.

| | Lineup Strategist | Draft Strategist |
|---|---|---|
| First useful result | A lineup by market rankings | A list of players to pick from |
| Shortest way there | Show me, type a username, Import All, Roster, Auto-Fetch, Lineup: **5 taps and a username** (one more dialog with several leagues) | Show me, Quick-Start, Tracker: **3 taps** |
| The control you need, on a phone | Import All is 1,074px down (a screen is 812px) | Quick-Start is 1,005px down |
| Dashboard's height on a phone | 1,960px | 3,925px |
| The Guide | About 10,800 words | About 1,900 words |

### Where people likely get stuck

Judged from the walk, not from watching real users.

**Lineup Strategist**
1. **The button that works is the quiet one.** Import All My Leagues is grey, below the bright Sync Sleeper and Create
   Manual. With only a username, Sync Sleeper answers "Please enter both Sleeper Username and League ID", without mentioning
   Import All. The username itself is labelled "(Optional)".
2. **After the import, the page is at its very bottom**, on Support on Ko-fi, because Add/Sync League folds and the page gets
   shorter. Seen on phones and desktop, with one league and with three. The leagues and the next step are above, out of sight.
3. **The setup can't be finished without a file.** Step 3, "Weekly rankings (needed for the Lineup tab)", has no one-tap way
   to fill it. It isn't needed: with no weekly set, the Lineup tab uses the ROS rankings (`optimizeLineup`).
4. **The next step is on another tab.** Auto-Fetch, the one-tap way to get rankings, is at the bottom of the Roster tab's form.
5. **Scoreboard and Scout, when empty, say to sync on the Dashboard but have no button.** Draft Strategist's empty tabs do.

**Draft Strategist**
1. **Quick-Start sends you elsewhere first**: "Select your league format below in Step 3", about 970px further down.
2. **Nothing says "you're ready".** After Quick-Start the checklist still asks for a draft, though the Tracker already works.
3. In season, two banners come before the checklist.

**Both:** nothing on the first screen says what the app does, and "Already use …? Import Backup" sits between the checklist
and the form it points to.

## Material 3's answer

Read on m3.material.io on 2026-12-23 (the components list and the tooltip pages). There is no tour, coach-mark or
onboarding component. The tooltip guidelines cover the single tip:

- Rich tooltips "provide extra information and actions about a UI element or new feature": a short subhead (important when
  it appears by itself), text, and up to two text buttons.
- A persistent one appears when its element is clicked, or when "the page loads and a new feature is being explained". It
  stays until the person uses something else.
- One at a time. Not on icon buttons. Never cover the element. Never hide critical information in one.
- Don't trap keyboard or screen-reader focus in it, or keep people from finishing what they were doing.

A dimmed step-by-step tour goes against that last point: it blocks the page.

## What others have found

These come from search summaries; this session couldn't open the pages, so check them before quoting.

- Nielsen Norman Group, 70 people and 4 phone apps: those who read the opening tutorial did no better (91% against 94%
  success, not a significant difference) and rated the task *harder* than those who skipped it. The tutorials were swipe-through cards.
  [Mobile tutorials](https://www.nngroup.com/articles/mobile-tutorials/)
- Produktly (sells tours; 464 products): tours that start by themselves are finished 23% of the time, against 69% when the
  user opens them; 1 to 2 steps 73%, 3 to 5 steps 38%.
  [Benchmarks 2026](https://produktly.com/research/saas-onboarding-benchmarks-2026)
- Chameleon (also sells tours): three-step tours 66%, under half past five steps.
  [Benchmark report](https://www.chameleon.io/blog/chameleon-benchmark-report)

## The options

### A. A short tour on the first visit

Three steps per app over a dimmed page, with Next and Skip. `onboarding/a-tour-375.png`, `onboarding/a-tour-1280.png`.

- For: it's what you pictured, and it shows the way once.
- Against: it explains the long form instead of shortening it. Later steps would point at tabs that are still empty. It has
  to dim the page and hold focus, scroll between targets, and follow every later layout change.
- Size: about 15k tokens for both apps.

### B. One-time tips

One tip the first time you open a tab **that has something in it**. Got it, or Turn off tips. `onboarding/b-tips-375.png`,
`onboarding/b-tips-1280.png`. Only where the screen doesn't explain itself; drafts:

| Tab | Tip |
|---|---|
| Tracker | Pick puts a player on your team. Taken crosses off someone another team drafted. |
| Board | Turn on Auto-Sync to follow a Sleeper draft by itself. |
| Lineup | Tap the arrows on one player, then on the other, to swap them. Your swap stays put when you optimize again. |
| Scout | These are the best players nobody in this league has. |

- For: it arrives when it's useful, blocks nothing, and is Material's own pattern.
- Against: it doesn't help anyone who never gets past setup.
- Size: about 10k tokens.

### C. A better start (no tour)

One card in place of the checklist, the Guide banner, the backup card and the first form: what the app does in a sentence,
then **the step itself**, not a link to it. `onboarding/c-start-375.png`, `onboarding/c-start-1280.png`.

- Lineup Strategist: a username field and Find my leagues; then, back at the top, Use market rankings or Upload my own.
  **3 taps and a username** instead of 5. Weekly rankings become an optional extra.
- Draft Strategist: the format beside Quick-Start, then a button to the Tracker. **2 taps** instead of 3, and no scrolling.
- "Not on Sleeper?", Restore a backup and the Guide stay as links. The full forms return once something is set up.
- For: it removes the problems above rather than explaining them, for everyone, with nothing to dismiss.
- Against: it changes the Dashboard's first screen in both apps, so the empty-state screenshots are re-taken.
- Size: about 10k tokens for Lineup Strategist and 8k for Draft Strategist.

## A library, or our own?

Sizes measured from jsDelivr on 2026-12-23, script plus styles, gzipped.

| | Size | License | Notes |
|---|---|---|---|
| **Our own module** | About 2 to 3 KB (estimate) | Ours | Tips only: place, show once, close. `tooltips.js` already has the on-screen placement and Escape |
| Driver.js 1.14.0 | 17 KB | MIT, free to use | Has dialog roles and labels, and Reduce Motion rules in its styles. The pick if you ever want the tour |
| Shepherd.js 16.0.0 | 12 KB | AGPL-3.0, or paid for commercial use | The license is a poor fit |
| Intro.js 8.8.0 | 30 KB | AGPL-3.0 on npm | Same, and the largest |

A library would also need its colors, motion and buttons restyled to match. Its accessibility here is from reading its
files, not from a screen-reader test.

**Rules for the tips:** never move focus, and announce the tip politely; both buttons reachable by Tab, 44px tall; Escape
closes it; it appears without sliding under Reduce Motion. One key per app in `keys.js` holds the tips seen. Anyone who
already has leagues or rankings when tips arrive has all of them marked seen. Never during Live Sync, over a dialog or
sheet, or more than one per visit to a tab. "Show tips again" goes in Settings. The Lineup tip should point at the row,
since Material keeps these off icon buttons.

## Proposed cards

| Card | What | Size | When |
|---|---|---|---|
| **U2a** | Lineup Strategist's start card, landing at the top after an import, and buttons on the empty Scoreboard and Scout | ~10k | By early July, so the tips are written for the new screens. Before or after S67 (paste import), not beside it: both change "Not on Sleeper?" |
| **U2b** | Draft Strategist's start card | ~8k | By the end of June, before draft season |
| **U2c** | One-time tips in both apps | ~10k | Mid-July, after U2a and U2b |

The two fixes (where the page lands, and the weekly wording) are being made now as their own small change (F55),
without waiting for U2a.

**Knowing if it worked:** Umami already counts Import All and Sync Sleeper, but not Quick-Start. Add an event to it before
draft season so U2b has a before and after.

## Your decision

2026-12-23: the start card, then a few tips, as recommended (U2a, U2b, U2c). No tour.
