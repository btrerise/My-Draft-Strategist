# Improvements log

Work from the [Strategist Improvements Runbook](https://claude.ai/artifact/SF5xjaoxUyzPJM7WKCmohN): one entry per card,
with what changed, the owner's decisions and anything left over. [`docs/refactor/LOG.md`](../refactor/LOG.md) is the
history of the module-structure refactor.

## Standing rules from the owner (apply to every card)

- **Icons are SVG, never emoji** (set during S1). Anything users see uses an inline `<svg aria-hidden="true">` with
  `stroke="currentColor"`, Feather-style like the rest of the site. Recorded in `CLAUDE.md` ("Rules that bite") and
  `docs/TESTING.md` (Conventions). Plain text glyphs already in use (✕, ★) are fine. Enforced by
  `tests/unit/noEmoji.test.mjs`, which scans every served file and fails naming the file and line.
- **Keep your entry short** (rule 10 of the runbook): about 40 lines (3 KB) at most, however long the session ran. Leave
  out the step-by-step story, test output, and anything the code, the commit messages or `CHANGELOG.md` already say; a
  later session should read it in a minute. If you add to an entry over several rounds, edit it down rather than
  appending a section each round. Recorded in `CLAUDE.md` ("Rules that bite").
- **Never read this file whole.** Read the standing rules and grep the index above. Older entries are in `log/`.

## Index (grep a card ID here; never read this file or the archive whole)

One line per entry: `ID | file (under docs/improvements/) | heading`. Older entries are in `log/`.

- S1 | log/2026-10.md | S1 — Top available players in your league
- F1 | log/2026-10.md | F1 — FLEX Kickoff Optimization covers SFLEX slots
- F2 | log/2026-10.md | F2 — Sync All spinner keeps spinning
- F3 | log/2026-10.md | F3 — Hide the initials when a headshot is showing
- S5 | log/2026-10.md | S5 — Best available in every league (Dashboard)
- Bug found during S5: | log/2026-10.md | Bug found during S5: a new manual league starts with another league's rankings (runbook card F4)
- S6 | log/2026-10.md | S6 — Sleeper trending adds in Top Available
- F4 | log/2026-10.md | F4 — A new league starts with no rankings
- S2 | log/2026-10.md | S2 — Rename a ranking set
- S3 | log/2026-10.md | S3 — What changed: a summary after replacing a ranking set
- F5 | log/2026-10.md | F5 — Export Team draws the Flex slot labels as color bars
- S7 | log/2026-10.md | S7 — SoS badge in the Waiver Wire Assistant
- S8 | log/2026-10.md | S8 — Show the tier of the player free agents are compared against
- Bug found during S8: | log/2026-10.md | Bug found during S8: the Lineup and Roster tabs show the overall rank as the position rank (runbook card F6)
- F6 | log/2026-10.md | F6 — Lineup and Roster tabs show the overall rank as the position rank
- S9 | log/2026-10.md | S9 — Position counts on the Roster tab
- S10 | log/2026-10.md | S10 — A legend for the badges and symbols
- S11 | log/2026-10.md | S11 — Optimize All names the lineups that need you
- S12 | log/2026-10.md | S12 — A phone Dashboard: one card per league
- S16 | log/2026-10.md | S16 — Smooth transitions between tabs and leagues
- S14 | log/2026-10.md | S14 — Trade Analyzer: how your team changes
- S19 | log/2026-10.md | S19 — Trade Analyzer: what would make it fair
- S17 | log/2026-10.md | S17 — Faster first load and tab switches
- F7 | log/2026-10.md | F7 — The League Command Center stops asking for changes once games have kicked off
- F8 | log/2026-10.md | F8 — Auto-Find calls a ranked player "unranked" when he isn't in the FLEX list
- F9 | log/2026-10.md | F9 — Trade Analyzer: Receive and Give line up on desktop
- S21 | log/2026-10.md | S21 — This week: every league's matchup, live, with the swing matchups
- S23 | log/2026-10.md | S23 — Dynasty leagues: a season rankings set beside the dynasty one
- S22 | log/2026-10.md | S22 — This week's MVPs and LVPs across your leagues
- S21 follow-up | log/2026-10.md | S21 follow-up: the Week Recap lasts through Tuesday (owner's bug report, Tuesday after week 7)
- S23 follow-up | log/2026-10.md | S23 follow-up: the Scout tab after a league switch made on it (owner's bug report)
- S24 | log/2026-10.md | S24 — Dynasty leagues: now and long-term side by side
- S26 | log/2026-10.md | S26 — A navigation rail on wider screens (Material 3)
- F10 | log/2026-10.md | F10 — Replace Set: the buttons in reach, and the red box counts every league using the set
- S28 | log/2026-11.md | S28 — Week Recap: choose the week, and a Competing / Rebuilding split
- M1 | log/2026-11.md | M1 — A Material 3 review of the whole site (research)
- N1 | log/2026-11.md | N1 — Research: what notifications would take on this site
- S27 | log/2026-11.md | S27 — Who to root for and against this week, across your leagues
- A1 | log/2026-11.md | A1 — Real visitor numbers: privacy-friendly analytics
- S31 | log/2026-11.md | S31 — Lineup tab: this week's opponent strength from your weekly rankings
- M2 | log/2026-11.md | M2 — Material 3: 48px touch targets, one focus ring, and press and hover feedback
- Tooling | log/2026-11.md | Tooling: Playwright 1.56.1 → 1.63.0, the cloud image's Chromium (owner's request, 2026-11-05)
- M11 | log/2026-11.md | M11 — Material 3: the badge legend in a sheet (and a shared sheet for S32)
- K1 | log/2026-11.md | K1 — Research: Ko-fi tips, a polite ask, supporter perks and sharing
- K8 | log/2026-11.md | K8 — FantasyCalc through a cached Pages Function, and a clear FantasyCalc credit
- K2 | log/2026-11.md | K2 — Ko-fi easier to find, and a Share button
- K3 | log/2026-11.md | K3 — Link previews for all three pages, and counting shared links
- S30 | log/2026-11.md | S30 — See the rankings you uploaded
- F12 | log/2026-11.md | F12 — "N lineups need you" counts a lineup that has a change to set
- F13 | log/2026-11.md | F13 — Locked players still follow kickoff order
- F11 | log/2026-11.md | F11 — Every chevron turns when its section opens
- S33 | log/2026-11.md | S33 — Player Scoreboard: kickoff order (Thursday night first), and find a player
- S38 | log/2026-11.md | S38 — Trade Analyzer: the same draft pick twice, and market values without a trip to Value settings
- T1 | log/2026-11.md | T1 — T-Score: in-season data from your new Google Sheet
- W1 | log/2026-11.md | W1 — CI: docs-only pull requests pass the required check in seconds
- S29 | log/2026-11.md | S29 — Power Rankings: what your last trade did
- N2 | log/2026-11.md | N2 — Starter alerts before kickoff (site open), and the shared notification module
- F17 | log/2026-11.md | F17 — 2-QB leagues: the two QBs follow kickoff order
- F20 | log/2026-11.md | F20 — T-Score: the touch-target test that failed now and then (two links in The Research)
- S46 | log/2026-11.md | S46 — When you last synced, on the Dashboard
- T1 follow-up | log/2026-11.md | T1 follow-up — XFP/G and FPOE/G on the In-Season tab (owner, 2026-11-12)
- U1 | log/2026-11.md | U1 — Research: how features are organized (the tabs are getting long)
- M17 | log/2026-11.md | M17 — Room on phones: full-width sections, and nothing boxed inside cards
- S36 | log/2026-11.md | S36 — The Final Window: what rides on the last game of the week
- F18 | log/2026-11.md | F18 — Scoreboard: count Sleeper's auto-subs
- S34 | log/2026-11.md | S34 — Waiver claim or free agent: the Dashboard's upgrades say which, and when
- F16 | log/2026-11.md | F16 — Closed tooltips stop taking up space
- S32 | log/2026-11.md | S32 — Phone rows on the Lineup and Roster tabs: less at once
- S35 | log/2026-11.md | S35 — A suggested FAAB bid
- F23 | LOG.md | F23 — The flash when tapping things on phones
- S50 | LOG.md | S50 — Early Games filled in for you from the week's kickoffs
- S52 | LOG.md | S52 — Bye Crunch: weeks when byes leave a starting slot short
- M18 | LOG.md | M18 — Material 3 Expressive: a review against the sources, corrections to earlier values, and what's built
- F25 | LOG.md | F25 — Slow Sync All and Dashboard on phones (owner's report, 2026-11-16)
- F26 | LOG.md | F26 — Less data and less waiting in Sync All (owner, 2026-11-16)
- F27 | LOG.md | F27 — A review as a user of M18, F25 and F26, and three fixes (owner, 2026-11-17)
- W3 | LOG.md | W3 — Leaner sessions: split LOG.md, quieter tests, a setup script
- W5 | LOG.md | W5 — The runbook's cards get the lean start-up and the new rules
- F30 | LOG.md | F30 — Auto-Find no longer picks a star on bye as the drop candidate
- F28 | LOG.md | F28 — Scoreboard median says "13th of 12"
- F29 | LOG.md | F29 — First Dashboard load flags starters ruled out after kickoff
- S55 | LOG.md | S55 — Playoff chances (Monte Carlo)
- F31 | LOG.md | F31 — FAAB bid pop-out: clearer words, dollar signs
- S54 | LOG.md | S54 — Who should I drop?
- S48 | LOG.md | S48 — Playoff strength of schedule (researched, closed with nothing built)
- T3 | LOG.md | T3 — T-Score table on phones, its tooltips, and no Sync button
- A2 | LOG.md | A2 — Umami: which tabs and tools are used (Tab, Tool and Section events)
- W2 | LOG.md | W2 — CI: the Dashboard screenshot that sometimes catches Sync's "Synced Successfully"
- S45 | LOG.md | S45 — A Settings page in both apps (set-once settings off the Dashboards)
- U4 | LOG.md | U4 — Dashboard and Scout tidy: setup folds once you have a league, and the signposts go
- S51 | LOG.md | S51 — Your record and place on the Dashboard, and a Competing / Rebuilding badge
- S53 | LOG.md | S53 — "I'm competing this year" is easier to find
- S56 | LOG.md | S56 — Don't start: keep a player on the bench without a pile of locks
- S57 | LOG.md | S57 — Players' stat lines: live while games are on, final after
- F14 | LOG.md | F14 — Lineup Strategist polish: one file-name pattern, the credit on Export Trade, "To make it fair" on phones
- F32 | LOG.md | F32 — Auto-subs you name count on the Scoreboard (F18's premise was wrong)
- F34 | LOG.md | F34 — The Dashboard: tap anywhere on a league's header to open it
- K4 | LOG.md | K4 — The polite rules, and Lineup Strategist's Final-week ask and season thank-you
- S58 | LOG.md | S58 — Manual leagues: choose the league type (Redraft, Keeper, Dynasty)
- Q4 | LOG.md | Q4 — Research: how accurate is the Matchup Simulator?
- S37 | LOG.md | S37 — Monday Night Miracle: the stat lines you need
- S47 | LOG.md | S47 — Season and Playoffs MVPs and LVPs
- F22 | LOG.md | F22 — Switching leagues: only what belongs to the league changes
- M3 | LOG.md | M3 — Material 3: progress and loading indicators
- F19 | LOG.md | F19 — Tooltips: shorter, and bullets where they list things
- G1 | LOG.md | G1 — The Guide: a table of contents in both apps, its phone screenshot whole again
- Q4c | LOG.md | Q4c — Simulator: starters with no game history count at their projection
- Q4a | LOG.md | Q4a — Simulator: fat-tailed player draws, so late-week 'sure things' are honest
- S59 | LOG.md | S59 — Clinch Watch: what has to happen for a playoff spot or a bye
- S18 | LOG.md | S18 — Draft switch and page-to-page transitions
- Q4b | LOG.md | Q4b — Simulator: a Questionable player counts at about 71% to play
- F24 | LOG.md | F24 — A Lineup Strategist page left open moves to the new NFL week
- F33 | LOG.md | F33 — Who to drop: players your rankings leave out come first
- A3 | LOG.md | A3 — Umami: Tool events on the Dashboard's four ways to add a league
- W6 | LOG.md | W6 — CI: four parallel shards, and the starter-alert reload race pinned by a test
- Q2 | LOG.md | Q2 — Research: are API calls as efficient as they can be?
- Q4f | LOG.md | Q4f — Simulator: player ranges as the 16th–84th percentiles
- S41 | LOG.md | S41 — The Lineup tab for a past week (read-only)
- S39 | LOG.md | S39 — Share your whole roster
- U3 | LOG.md | U3 — Research: a player card (tap a name for stats)
- S60 | LOG.md | S60 — Manual leagues: a W-L tracker
- Q1 | LOG.md | Q1 — Kickoff times and game states without ESPN as the first source
- H1 | LOG.md | H1 — Research: player headshots, a backup plan and the legal side
- S62 | LOG.md | S62 — Playoff weeks: Playoffs, Consolation, Bye and Season over (audit and card)
- S47b | LOG.md | S47b — Season recaps open once week 14 is Final; Your playoff picture
- F35 | LOG.md | F35 — Next year's rookie picks stay until the rookie draft
- S64 | LOG.md | S64 — Playoff weeks: the Lineup tab's strip, place games out of Playoffs, the picture in the Guide
- W10 | LOG.md | W10 — A fresh code review before each pull request (REVIEW.md)
- F44 | LOG.md | F44 — The Lineup tab's playoff rest follows this week, not the recap week
- F45 | LOG.md | F45 — Players in games that just kicked off read as Final
- F46 | LOG.md | F46 — The Simulator leaves out a starter Sleeper lists as Out after he played
- Runbook pass 2026-12-21 | LOG.md | Runbook pass 2026-12-21: leftovers parked or dropped
- F49 | LOG.md | F49 — With nobody ranked for a slot, the optimizer starts the higher projection
- H1a | LOG.md | H1a — Headshots: stop asking for photos after a block
- W11 | LOG.md | W11 — CI checks that CACHE_NAME went up, and a verify skill for the user pass
- F51 | LOG.md | F51 — Playoff brackets asked for over and over with many leagues
- F48 | LOG.md | F48 — Auto-sub choices leave out a player this lineup benches
- F47 | LOG.md | F47 — Every projection on the Lineup tab opens his earlier games
- F41 | LOG.md | F41 — Sleeper sync: co-managed teams, typed names in URLs, one round trip per league
- F50 | LOG.md | F50 — After Monday night, an open page plans next week
- F39 | LOG.md | F39 — A backup restore finishes or changes nothing, and writes only the app's own keys
- F42 | LOG.md | F42 — Slot boxes, the scrollbar jump and four small gaps
- F36 | LOG.md | F36 — The Scoreboard keeps an earlier week while you go to a lineup and back
- F52 | LOG.md | F52 — Your playoff picture: how your round went once its games are Final
- W9 | LOG.md | W9 — Security headers for the site (_headers)
- F54 | LOG.md | F54 — The Dashboard names your next playoff round before Sleeper does
- F53 | LOG.md | F53 — The player-photo test that failed now and then
- W12 | LOG.md | W12 — Content rules for the site (a CSP), trial mode
- E1 | LOG.md | E1 — Easter eggs: the octopus, the version taps, "hut hut hike", and two football moments
- Q2c | LOG.md | Q2c — One shared copy of the week's projections
- Q2b | LOG.md | Q2b — Finished weeks' transactions and matchups kept in IndexedDB
- P1 | LOG.md | P1 — Research: Yahoo and ESPN leagues
- X1 | LOG.md | X1 — Research: a Chrome extension
- L1 | LOG.md | L1 — Research: sign-in and device sync
- U2 | LOG.md | U2 — Research: onboarding for new users
- U3a | LOG.md | U3a — Player card: tap a name for his card (Lineup Strategist)
- F21 | LOG.md | F21 — A Sleeper draft hands off as its synced league
- S49 | LOG.md | S49 — Manual leagues: scoring settings, and projections by each league's scoring
- F56 | LOG.md | F56 — A first league leaves the page at the bottom; weekly rankings called needed
- W7 | LOG.md | W7 — Safari's engine (WebKit) on every pull request, and a VoiceOver checklist
- F40 | LOG.md | F40 — Say so when the browser's storage is full
- U3b | LOG.md | U3b — Player card: his game log, last weeks' bars and season totals
- F57 | LOG.md | F57 — A reload keeps your place in Draft Strategist on iPhones
- F55 | LOG.md | F55 — Keep saved data from being cleared (Safari's seven-day rule)
- U3c | LOG.md | U3c — Player card in Draft Strategist: last season, ADP and the T-Score
- S66 | LOG.md | S66 — Share any team's roster from Power Rankings
- F60 | LOG.md | F60 — Image exports: slow, and stuck when a player photo never loads
- Q3 | LOG.md | Q3 — Research: commissioner tools
- S65 | LOG.md | S65 — This week's lineup shows an auto-sub who counts
- Q2a | LOG.md | Q2a — Live Sync rests while hidden, stops at the draft's end, and follows undone picks
- F38 | LOG.md | F38 — Next season's Sleeper ADP, and FFC lists kept by year
- S63 | LOG.md | S63 — Renewed leagues: earlier seasons on the Scoreboard
- U2b | LOG.md | U2b — Draft Strategist's start card
- F61 | LOG.md | F61 — The version line shows the real release
- F62 | LOG.md | F62 — Two unsteady scroll tests
- F58 | LOG.md | F58 — FAAB history no longer keeps an unplayed week
- F37 | LOG.md | F37 — Manual leagues: the Scoreboard with no Sleeper league, and results on the Export Recap image
- U2a | LOG.md | U2a — Lineup Strategist's start card
- F59 | LOG.md | F59 — Draft Strategist says so when storage is full
- F43 | LOG.md | F43 — Smaller logos, and Draft Strategist's app icon
- M20 | LOG.md | M20 — All leagues in a side panel, from any tab
- S69 | LOG.md | S69 — Send to another device with a one-time code
- D1 | LOG.md | D1 — Research: Draft Strategist for rookie drafts
- T2 | LOG.md | T2 — T-Score: a faster start-up
- F65 | LOG.md | F65 — The Board for rookie drafts and traded picks
- S78 | LOG.md | S78 — Leagues you've left, in past seasons
- F63 | LOG.md | F63 — Playoff chances never ask for a year typed in the code
- F64 | LOG.md | F64 — Lineup Strategist keeps your place when a phone drops the page
- T4 | LOG.md | T4 — T-Score tables: sort, filter, and How it's projected as a sheet
- F66 | LOG.md | F66 — The unsteady league switch scroll test
- U2c | LOG.md | U2c — One-time tips in both apps
- S74 | LOG.md | S74 — Your rookie drafts in one list
- F69 | LOG.md | F69 — New rankings in a draft with picks
- F70 | LOG.md | F70 — Rankings for drafts added by their ID
- F68 | LOG.md | F68 — The unsteady tap-feedback test
- Q2f | LOG.md | Q2f — T-Score downloads its sheets only when the saved copy is old
- F67 | LOG.md | F67 — Auction drafts on the Board
- S75 | LOG.md | S75 — Who'll still be there at your next pick
- S76 | LOG.md | S76 — Your team in a rookie draft
- Q2d | LOG.md | Q2d — The site's saved files are checked once a day
- S25 | LOG.md | S25 — What the dynasty market did since your rankings
- M13 | LOG.md | M13 — Your team beside the Tracker
- N4 | LOG.md | N4 — You're on the clock
- Q2e | LOG.md | Q2e — The outside libraries come from the site
- S40 | LOG.md | S40 — Opponent strength in the Matchup Simulator (measured, not needed)
- S61 | LOG.md | S61 — Trade ideas
- M6 | LOG.md | M6 — Readable small text, and T-Score's tabs
- F71 | LOG.md | F71 — Market values for the league's own size
- S42 | LOG.md | S42 — Draft Strategist's Dashboard: your drafts and a line per setup step
- M7 | LOG.md | M7 — A type scale and sentence case, for Draft Strategist and T-Score
- M5 | LOG.md | M5 — Dialogs that name things, full-screen preview, errors under fields, search bars
- S80 | LOG.md | S80 — Weekly rankings on the Dashboard
- M8 | LOG.md | M8 — The type scale and sentence case, for Lineup Strategist
- M4 | LOG.md | M4 — Connected option buttons, a check on picked filters, bigger switches
- M14 | LOG.md | M14 — Surface tones, corners and colors on tokens
- M9 | LOG.md | M9 — One green main button per area, Sync and optimize, Share
- F72 | LOG.md | F72 — Back keeps your place with Reduce Motion on
- W14 | LOG.md | W14 — A faster test run, and the full one only on GitHub
- M12 | LOG.md | M12 — Two columns on a computer
- F73 | LOG.md | F73 — Larger text on a small phone: nothing slides sideways
- M16 | LOG.md | M16 — Room for 48px taps in the last crowded spots
- W15 | LOG.md | W15 — Test tidy-ups after W14 and F72
- W16 | LOG.md | W16 — Three unsteady tests
- W17 | LOG.md | W17 — The last two Safari tests
- M19 | LOG.md | M19 — A light theme
- W18 | LOG.md | W18 — Four more unsteady tests
- S4 | LOG.md | S4 — What changed after replacing rankings, Draft Strategist
- M15 | LOG.md | M15 — The menu open beside the page on very wide windows
- F74 | LOG.md | F74 — Projected points left blank on the Lineup tab
- S71 | LOG.md | S71 — The Commissioner page: the rookie draft order
- F75 | LOG.md | F75 — Dynasty leagues: the Roster and Scout tabs fit a phone with larger text
- F77 | LOG.md | F77 — The header fits tablet and computer windows with larger text
- F78 | LOG.md | F78 — Rookie draft order: playoff picks wait for their place games
- W19 | LOG.md | W19 — One unsteady Dashboard cards test
- F76 | LOG.md | F76 — A trade's new ranks fit their card, one per line where they don't
- S70 | LOG.md | S70 — The Commissioner page: a weekly lineup check
- S20 | LOG.md | S20 — Scout and the Simulator load when they're first needed
- Q4e | LOG.md | Q4e — Simulator: a QB moves with his own receivers as measured
- U5 | LOG.md | U5 — The occasional tools fold to one line
- U6 | LOG.md | U6 — Jump links on Lineup and Scout
- F15 | LOG.md | F15 — Draft Strategist polish before draft season
- W20 | LOG.md | W20 — Three unsteady tests, and CI's browser in cloud sessions
- Q4d | LOG.md | Q4d — Simulator: steadier spreads for Boom/Bust and bench calls
- Q4g | LOG.md | Q4g — Simulator: truer bust chances for WRs and TEs
- S43 | LOG.md | S43 — Faster tab switches with many leagues
- F79 | LOG.md | F79 — Lineup tab: Optimize stays, gray, when you have no game
- R1 | LOG.md | R1 — The parked items sorted, and five small ones built
- N8 | LOG.md | N8 — Research: a notification center
- N9 | LOG.md | N9 — Lineup Strategist: two weeks of roster changes
- W21 | LOG.md | W21, W22 — Steady Safari checks and menu test, and a review line about failed saves

## F23 — The flash when tapping things on phones

From the owner's notes of 2026-11-12 (sent 2026-11-14): "Can we remove the highlight that appears when tapping things?
Or is that intentional for some reason?" Two things showed on a tap: the browser's own tap highlight (Chrome on Android's
translucent blue-grey box; not intentional, `css/base.css` removed it only on the tab bar, `.nav-btn`) and M2's press
tint (a 10% wash of the control's own colour while pressed, a button's corners 6 → 4px; intentional, Material 3's
pressed state).

**User-visible effect.** No browser flash on any tap, on all three pages. Buttons answer a press as before (M2's tint and
corners, unchanged). Things that open something without being a button now answer a press with the same tint, where
before they had the browser's flash only: every fold (`<summary>`: Recent Sync Logs, Advanced Settings' Notifications,
FAAB Bids, Backup & Restore, Danger Zone, Lineup settings, Value settings, Best available, the rankings changes, the
Trade Analyzer's "Their team", T-Score's folds; in a lighter fold block the whole row tints, padding included), the ROS
and Weekly rankings cards' headers and Auto-Find's sections (the same toggle), the cross-app banner links ("Switch to My
Lineup Strategist", "Try My Draft Strategist") and the menu's links to the other pages (T-Score, and the other app).
Press only: their hover on a computer is unchanged (hover is M2's). Links inside a sentence, and small text links
("Read Methodology →", the "Powered by" credits), get nothing.

**The owner's decisions** (after a recording at phone size of five taps, today against a preview, 2026-11-15):
1. Remove the browser's flash everywhere, in all three apps (the suggestion).
2. Keep M2's press tint as it is (the suggestion; not lighter, not removed).
3. Give the tint to folds, card headers, banner links and the menu's T-Score link (the suggestion); plain links in text
   get nothing. I added the menu's link to the other app (`.premium-link-btn`) to the same group: it's the menu row
   right under the T-Score link, and it was the one menu row left without a tint.

**What changed.**
- `css/base.css`, STATE LAYERS: a new TAP HIGHLIGHT rule, `:root { -webkit-tap-highlight-color: transparent; }`
  (inherited, so it covers every element); the `.nav-btn` line ("Removes blue flash on mobile tap") is gone. After M2's
  `:active` rule: the same `::before` layer for `summary`, `.guide-banner > a` and `a.nav-btn:not(.premium-link-btn)`,
  tinted 10% on `:active`; the rankings card toggle's `::after` (which already covers its header) tinted on `:active`;
  `.premium-link-btn` tinted on the link itself (its `::before` is the menu's dashed divider). A fold in a
  `.sos-details-accordion` stretches its layer over the block's padding (closed: the whole block; open: the header row).
  Reduce Motion turns the new fades off with M2's.
- The inventory behind the list (a throwaway script on every tab of the three pages at 390px, not committed): besides
  buttons, the untinted tappable things were the summaries, the rankings card headers, the banner links, the menu's two
  page links, standalone text links, links in sentences, form fields (labels, switches, selects, file inputs: they have
  their own feedback) and the skip link (keyboard only). Everything else that opens something is already a `button`.
- `sw.js` `CACHE_NAME` v2.10.12. CHANGELOG lines under both apps' Unreleased (T-Score's under Draft Strategist's, as
  before). docs/TESTING.md: the convention (Touch targets, focus and press feedback) and M3's follow-up (the new 150ms
  fades move onto the motion tokens with M2's).

**Tests.** `tests/tap-feedback.spec.mjs` (new, 6 per width): the computed `-webkit-tap-highlight-color` is transparent on
a sample of controls on each page (root, nav, buttons, banners, menu links, folds, links, form fields); with `:active`
forced through DevTools (`CSS.forcePseudoState`), a button keeps its 10% layer, and the folds, the rankings card header,
the banner links and both menu links show 10%, while a link inside a Guide sentence has no layer. On main all 12 failed
(the root's highlight was Chromium's default `rgba(0, 0, 0, 0.18)`; no layer on folds or links). Ran check-precache,
`node --test` (688), and `tap-feedback`, `touch-targets`, `focus-ring`, `chevrons`, `view-transitions`: all passed.
Screenshots: main and this branch rendered in the same container are pixel-identical (all 44 PNGs; no tap is in them).
The full suite hasn't run (rule 7: once, when the owner asks for the pull request).

**How the recording was made** (for anyone repeating it): the headless shell never draws the tap highlight, and neither
do Playwright's touch taps on Linux (synthetic touches skip the browser's gesture detector, which is what starts the
highlight). Full Chromium (`channel: 'chromium'`, the same revision 1243) with DevTools' touch emulation
(`Emulation.setTouchEmulationEnabled` + `setEmitTouchEventsForMouse`, then `Input.dispatchMouseEvent` press/release,
not awaited) does, recorded with `Page.startScreencast`. It draws desktop Chromium's colour (dark grey), not Android's
blue-grey.

**Left over.** Nothing for this card. M3 moves the new fades onto the motion tokens with M2's (noted in TESTING.md).

### The full suite and the pull request

Owner: "Looks good. Run the suite, then open PR, watch CI, and merge when green" (2026-11-15). **The full check**
(`npm ci && npm run check`, once): check-precache OK (177 precached), `node --test` 688 passed, Playwright 1094 passed,
72 skipped, 4 failed. The 4 are `visual.spec.mjs`'s environment guard (this container's fonts), as on main; the
screenshots themselves were compared main against this branch in the same container (identical, above).

## S50 — Early Games filled in for you from the week's kickoffs

From the owner's notes of 2026-11-12 (sent 2026-11-14): "Could we make the 'Early Games' feature on the Lineup tab
automatic? Might want to make it optional if so." Before, Early Games was a list of teams you picked by hand
(`KEYS.mls.earlyTeams`) that never cleared, so last Thursday's teams stayed picked until you removed them.

**User-visible effect.** The Lineup tab's Early Games card has a "Fill in from the schedule" switch, on by default. With it
on, the list fills itself each week with every team playing before Sunday 1:00 PM Eastern (Thursday, Friday, Saturday
and the international morning games; not Monday night), so the EARLY badges, the Early Game Reminder banner and the
Dashboard league cards' EARLY chip appear on their own. Each chip says where it came from: the schedule's show their
kickoff in your local time ("Thu 8:15 PM"; "Schedule" while this visit's kickoffs haven't loaded), yours say "Added".
You can still add a team, or remove one the schedule filled in; a removed one is listed under the chips ("Removed this
week: DET Put back"). Everything clears when a new NFL week starts, switch on or off. With the switch off you pick by
hand as before (and those picks also clear weekly). The card's tooltip, the switch's line and the Guide's step 5 say it's
automatic; the Guide legend's EARLY line says "a team under Early Games: filled in from the schedule, or one you added".
Empty states: "No games before Sunday 1:00 PM Eastern this week." (kickoffs loaded, none early), "This week's kickoff
times haven't loaded yet. You can add teams yourself." (switch on, no kickoffs), "No teams selected." (switch off).

**The owner's decisions** (2026-11-15, all four suggestions):
1. Early = before Sunday 1:00 PM Eastern (Thursday, Friday, Saturday, international mornings); Monday night isn't.
2. On by default, the switch on the Early Games card (S45's Settings page isn't merged).
3. With it on you can still add a team and remove one the schedule added, for that week only.
4. The list follows the NFL week: last week's teams clear on their own, even with the switch off.

**What changed.**
- `js/mls/lineup/earlyRule.js` (new, no imports): `earlyTeamsFromKickoffs(gameTimesByTeam)`. Worked out in Eastern time
  with `Intl.DateTimeFormat` (`America/New_York`), whatever the device's zone. "Sunday" is the week's main Sunday (the
  Eastern Sunday with the most kickoffs), so a Christmas Wednesday or a week-18 Saturday counts and nothing after it
  does; a week with no Sunday games falls back to Wednesday–Saturday.
- `js/mls/lineup/earlyGames.js`: the list is now `getEarlyTeams()`: the schedule's teams less the ones you removed, then
  yours (`State.earlyTeams`, the same key as before, so old installs keep their picks). `noteEarlyWeek()` (called from
  `refreshCurrentNflWeek` in `state.js` once Sleeper names the week) clears your teams and the week's state when the
  week differs from the saved one; an install with no saved week adopts the current one, so its picks count as this
  week's and clear next week. `noteEarlyKickoffs()` (called from `refreshGameTimes` when ESPN's kickoffs arrive) saves
  the schedule's teams for the week. Until they load, what was saved stays (the badges show at once on the next visit).
  New actions `restoreEarlyTeam` (Put back) and `setEarlyFromSchedule` (the switch, a change action) in `main.js`.
- Storage (`keys.js`, no renamed keys): `mls_early_week` = `{ week: '2026-11', schedule: [team], removed: [team] }`
  (the season-week stamp as `locksWeek` and starter alerts use), and `mls_early_from_schedule` = `'0'` while the switch
  is off (unset = on). Both `mls_`, so Backup, Restore and Factory Reset pick them up.
- `lineup/index.html`: the switch row, the "Removed this week" line, the tooltip and Guide step 5. `css/mls.css`: the
  chip's muted note and the removed line. `js/mls/legend.js`: the EARLY meaning. `sw.js`: `earlyRule.js` precached,
  `CACHE_NAME` v2.10.13. CHANGELOG line under Lineup Strategist.
- Not touched (out of scope): the optimizer (EARLY stays a reminder) and FLEX Kickoff Optimization.

**Tests.** `tests/unit/earlyRule.test.mjs` (5): a November week with Thursday, Saturday and a 9:30 AM Madrid game fills
exactly those six teams (not 1:00 PM, 4:25, SNF or MNF); a September (daylight time) week with 12:59 vs 1:00 PM; a
Christmas Wednesday; empty and bad input; the new keys are MLS-owned. Passes with `TZ=America/Phoenix` too.
`tests/mls-early-games.spec.mjs` (6 per width), with a stubbed ESPN scoreboard: on by default fills exactly the
Thursday, Saturday and international teams with their kickoffs, the banner and EARLY on Josh Allen and Justin Jefferson
but not Ja'Marr Chase; add and remove for the week, Put back, kept across a reload; switch off picks by hand and stays
off; the next NFL week clears last week's teams (switch off) and the schedule refills when it's turned on; a pre-S50
install keeps its picks as this week's; kickoffs that fail keep what was saved, then show the not-loaded empty state.
Ran check-precache, `node --test` (693), `mls-early-games` and the specs that stub kickoffs or read EARLY
(`mls-auto-sub`, `mls-final-window`, `mls-flex-choice`, `mls-keyboard`, `mls-mvp-lvp`, `mls-opponent-strength`,
`mls-root-for`, `mls-root-kickoff-find`, `mls-starter-alert`, `mls-this-week`, `nav-rail`, `tooltip-closed-space`,
`tooltips-onscreen`, `touch-targets`, `mls-lineup-needs`, `mls-phone-rows`, `key-migration`): 338 passed. The full suite
hasn't run (rule 7: once, when the owner asks for the pull request).

**Screenshots.** Main and this branch rendered in the same container (`npm run pxdiff`): 40 of 44 identical. Changed, as
intended, and re-taken on CI (`[update screenshots: …]` in the commit after this entry):
- `desktop/mls-league-lineup.png`, `phone/mls-league-lineup.png`: the Early Games card's new switch row and its empty
  line. The tests are offline (ESPN aborted), so the card shows "This week's kickoff times haven't loaded yet. You can add
  teams yourself." where main said "No teams selected."; no EARLY badges either way.
- `desktop/mls-league-guide.png`, `phone/mls-league-guide.png`: Guide step 5's longer Early Games sentence.

CI re-took exactly those four (`e8448ec`, "Screenshots re-taken on CI (4 PNGs)"); nothing else changed. Opened each
against main's: the Lineup ones differ from the Early Games card down (the card, then everything below moved by the
taller card: desktop 2808 → 2882px, phone 3028 → 3131px), and the Guide ones from step 5 down (desktop 10601 → 10645px,
phone 24709 → 24845px). One more spot: on the desktop Lineup PNG, rows 39–55 (the header) differ by 1 level out of 255,
not visible, most likely the taller page's background rendering; nothing there changed.

**Left over.** Nothing required. Possible follow-ups, not built: the switch could move to S45's Settings page once it
merges (the owner chose the card for now); a page left open across the week change picks up the new week only with F24.

### S50, round 2: a review as a user; the owner took all four (2026-11-15)

I looked at the card filled in (a fixture week, one team added, one removed) at 390 and 1280px. Findings:
1. On phones each team was a 56px pill on its own row (the ✕'s 44px tap area plus the kickoff time made two too wide
   to share a row): six early teams took ~400px.
2. The kickoff times repeated what each player's row already shows beside EARLY.
3. The Early Game Reminder showed whenever any team was early, which with the schedule filling the list is every week,
   even with no early player in your lineup.
4. EARLY stayed on a player after his game started (the Dashboard's chip already dropped it).
5. The picker sat above the list, though with the switch on adding a team is the exception.

Owner: "All four" (the four changes proposed: rows by day, the reminder only when it applies, EARLY off at kickoff, the
picker under the list).

**What changed.**
- `js/mls/lineup/earlyGames.js`: the chips in rows, one per day the schedule's teams play (your local weekday; "Schedule"
  while this visit's kickoffs haven't loaded), then "Added". A chip is the team and an SVG ✕ (was the ✕ character).
  `checkEarlyBannerVisibility` (now exported) shows the reminder only when a starter in the open league's lineup is on an
  early team and his game hasn't started; `render/lineup.js` calls it on every redraw.
- `js/mls/render/lineup.js`: EARLY on starter and bench rows only until `hasKickedOff`.
- `lineup/index.html`: the picker under the chips and the removed line. `css/mls.css`: `.early-day` rows (a 4.25rem
  label column, 44px rows); compact chips whose ✕ keeps its 44px tap area through negative margins, 18px between wrapped
  lines so tap areas don't overlap. `js/mls/legend.js`: EARLY "goes once his game starts". CHANGELOG lines updated.
- The phone card with six early teams, one added and one removed: ~440px with the switch (was ~620px).

**Tests.** `mls-early-games.spec.mjs` (7 per width now): the rows' day labels (Fri, Sat, Sun in UTC; Added; Schedule);
after Thursday's kickoff Josh Allen loses EARLY while Justin Jefferson keeps it and the reminder stays; after every early
kickoff no EARLY and no reminder; a new test: the reminder hides with only KC picked (nobody in the lineup) and shows
with CIN (Ja'Marr Chase starts). Ran check-precache, `node --test` (693), `mls-early-games`, `touch-targets`,
`mls-phone-rows`, `mls-lineup-needs`, `mls-keyboard`, `focus-ring`, `svg-icons`, `badge-legend`, `tap-feedback`: all
passed. The full suite hasn't run.

**Screenshots.** Round 1's branch against this one in the same container: three changed, re-taken on CI with the
commit after this entry. `desktop/mls-league-lineup.png` and `phone/mls-league-lineup.png`: the picker now under the
card's empty line (offline, so no teams and no reminder either way); `desktop/mls-league-guide.png`: the legend's EARLY
line is longer. The phone Guide didn't change in this container.
CI re-took exactly those three ("Screenshots re-taken on CI (3 PNGs)"); same sizes as round 1's, and each differs only
there: the Lineup ones in the Early Games card (desktop y 2246–2315, phone y 2323–2407: the empty line, then the
picker), the desktop Guide in one legend line (y 8761–8772).

### S50, round 3: a second review as a user; the owner took 2–5, and 1 as "check Sleeper's slots" (2026-11-15)

A walk through a week in Phoenix time (Tuesday, Thursday night after kickoff, the Dashboard, the switch off, the tooltip).
Findings: (1) the reminder still showed with nothing to do: it says to move early starters out of FLEX, but FLEX Kickoff
Optimization (on by default) already does, and no early starter was in FLEX; (2) its wording said "before Sunday",
though the list includes Sunday-morning games abroad; (3) it sat between the starters and the Bench Priorities heading;
(4) the card's tooltip was six lines of prose; (5) a row labelled just "Sun" left you wondering why Sunday was listed;
(6) chips stay plain after their game (left as is, optional).

Owner: "Do 2-5 for sure. For 1, my only thought is the reminder is helpful to ensure the user makes the change on Sleeper,
if synced. Just because it looks right on our app, doesn't mean the player is in the correct place on Sleeper." Asked
which rule: **check Sleeper's slots** (the suggestion) over keeping round 2's rule with new words.

**What changed.**
- `js/mls/lineup/earlyRule.js`: `earlySwaps(starters, …)`: an early starter whose game hasn't started, in a slot taking
  several positions (FLEX, SFLEX, W/R, W/T), paired with the latest-kicking starter in his own position's slot who can
  play that flex slot and hasn't started. No partner, no swap (the advice would be impossible).
- `js/mls/lineup/earlyGames.js`: the reminder reads Sleeper's lineup (`sleeperLineup`, starterAlertRules.js: each slot
  as of the last sync) in a synced league with a lineup set there, else this app's lineup; shows only when there's a
  swap, and names it: "On Sleeper, swap Justin Jefferson (FLEX, Sun 6:30 AM) with Ja'Marr Chase (WR, Sun 10:00 AM), so
  your FLEX holds the later game." plus "From your Sleeper lineup as of your last sync, Tue 9:00 AM." (several swaps:
  a list). In a manual league it says to use ⇄ Swap. The chips' rows are one per kickoff, labelled with it in your
  time ("Sun 6:30 AM"), in one grid so the labels share a column.
- `lineup/index.html`: the reminder moved into the Optimal Lineup card, under Lineup settings and above the lineup; the
  tooltip down to two lines; Guide step 5 says what the reminder does. `css/mls.css`: the list and note in the reminder,
  the grid. Found by `touch-targets` along the way: the empty line in the new grid's `max-content` column made the phone
  Lineup scroll sideways by 115px; it now spans the grid.
- Round 2's rule (any early starter) is gone with it: the reminder no longer shows every week.

**Tests.** `tests/unit/earlyRule.test.mjs` (8): the swap with the latest partner, slot labels with and without a number,
no swap (no later partner, his own slot, a position that can't take the slot, either game started), two flex slots and
SFLEX. `mls-early-games.spec.mjs` (8 per width): row labels by kickoff; no reminder with this app's lineup (Lamb's
1:00 PM game in FLEX); with a Sleeper lineup that has Jefferson in FLEX the reminder names the swap with Chase and the
sync time, sits in the Optimal Lineup card, and goes once Jefferson's game starts; no reminder when Sleeper already
has Jefferson at WR. Ran check-precache, `node --test` (696), `mls-early-games`, `touch-targets`, `mls-phone-rows`,
`mls-lineup-needs`, `mls-keyboard`, `mls-starter-alert`, `tooltip-closed-space`, `tooltips-onscreen`, `svg-icons`,
`badge-legend`, `mls-flex-choice`, `mls-sflex-kickoff`, `mls-2qb-kickoff`: all passed (after the fix above). The full
suite hasn't run.

**Screenshots.** Round 2's branch against this one in the same container: only `desktop/mls-league-guide.png` and
`phone/mls-league-guide.png` (step 5's new sentence), re-taken on CI with the commit after this entry. The Lineup ones
are identical: offline, there are no early teams, so the reminder is hidden in both.
CI re-took exactly those two ("Screenshots re-taken on CI (2 PNGs)"): from step 5's paragraph down (desktop 10645 →
10668px, phone 24845 → 24938px), the new sentence in place. The desktop one again differs by 1 level of 255 in the header
(rows 39–55), as in round 1: the page's new height, nothing that changed there.

### S50, round 4: the reminder into "This lineup needs you" (owner, 2026-11-15)

Owner: "Could we combine the reminder with one of the other items beneath the 'Optimize Lineup' button? I'm thinking it
could at least be collapsible and/or dismissable. With its new location, on a phone, it's quite the scroll before you
actually see the Lineup." I suggested the "This lineup needs you" box (where Sleeper to-dos already go, folding and
remembered), with a Got it for the week and no change to the needs counts; owner: "Yes, go with your initial suggestion".

**What changed.**
- The amber Early Game Reminder banner is gone (`lineup/index.html`, its CSS in `css/mls.css`).
- `js/mls/lineup/earlyGames.js`, `earlySwapNeeds(league)`: round 3's swaps as { title, summary, body, count } for
  `getLineupNeedsHTML` (`gameInfo.js`, a new optional 4th argument; `render/lineup.js` passes it). With anything else in
  the box they're a fold like the Sleeper one, closed until opened ("Early games: 1 swap on Sleeper"); alone they show
  under the box's title, "Early games: 1 swap to consider", with the info icon (not the warning one). The body: "Swap
  Justin Jefferson (FLEX, Sun 6:30 AM) with Ja'Marr Chase (WR, Sun 10:00 AM), so your FLEX holds the later game." and
  "On Sleeper, as of your last sync, Tue 9:00 AM." (manual: "Use ⇄ Swap on his row.") beside **Got it**.
- Not counted: the box's folded count, its title, the Lineup strip and the Dashboard keep F12's rule (`leagueNeeds`
  untouched), so a league with only an early swap doesn't "need you".
- Got it (`dismissEarlySwaps`, a click action in `main.js`) stores the swaps it hid in a new key, `mls_early_dismissed` =
  `{ week: '2026-11', keys: ['earlyId>laterId'] }` (`keys.js`), read only for the week it names. A different swap (Sleeper's
  lineup changed) shows again.
- Guide step 5: the swap appears in "This lineup needs you".
- On a phone, the first player now starts at 619px instead of 774px (155px higher); on desktop 637 instead of 711
  (Sleeper lineup with Jefferson in FLEX and an empty RB slot, the spec's fixture).

**Tests.** `mls-early-games.spec.mjs` (9 per width): the fold, closed, in the box with "Early games: 1 swap on Sleeper";
opened, the swap and the sync time; folding the box leaves "Early" out of its count line; gone at Jefferson's kickoff;
a new test: Got it hides it and stores `{ week: '2026-2', keys: ['6794>4866'] }`, still hidden after a reload; none with
this app's lineup or with Sleeper's Jefferson at WR. The alone-in-the-box look checked by eye (a throwaway render). Ran
check-precache, `node --test` (696), `mls-early-games`, `touch-targets`, `mls-phone-rows`, `mls-lineup-needs`,
`mls-keyboard`, `mls-starter-alert`, `badge-legend`, `svg-icons`, `focus-ring`, `chevrons`, `mls-locked-kickoff`: all
passed. The full suite hasn't run.

**Screenshots.** Round 3's branch against this one: only `desktop/mls-league-guide.png` and `phone/mls-league-guide.png`
(step 5's sentence), re-taken on CI with this commit. The Lineup ones are identical (offline: no early teams).
CI re-took exactly those two ("Screenshots re-taken on CI (2 PNGs)"): same sizes as round 3's, each different only in
step 5's last sentence (desktop y 3748–3784, phone y 10141–10223).

### S50, round 5: a third review as a user; the owner took 1 and 2 (2026-11-15)

Findings: (1) "Early games: 1 swap on Sleeper" sat right above "✓ Matches your active Sleeper lineup" (that line compares
who starts, not which slot): read top to bottom, a contradiction; (2) the Dashboard's league card showed EARLY but not the
swap, so with 20 leagues you'd open each Lineup tab on a Thursday to find which have one; (3) Got it can't be undone
that week (small; left as is, the owner didn't take it). Owner: "Yes" to 1 and 2.

**What changed.**
- `js/mls/render/lineup.js`: while a swap on Sleeper is showing, the green line reads "Same starters as your Sleeper
  lineup"; after the swap is made (next sync) or Got it, "Matches your active Sleeper lineup" again.
- `js/mls/render/leagueCards.js`, `js/mls/lineup/earlyGames.js` (`earlySwapCardLine`): a muted line under the card's
  status row, "Early games: swap Justin Jefferson (FLEX) with Ja'Marr Chase (WR) on Sleeper" (several: joined with
  "; "), so a folded card shows it too. Not counted (the card's "to fix", its amber, the strip: F12's rule), none in
  Best Ball, and Got it hides it here as on the Lineup tab. The swaps for a league now read its own lineup
  (`manualStartersMap[league.leagueId]`, was the active league's) for manual leagues. `css/mls.css`: `.mls-lc-early`,
  like `.mls-lc-synced`.

**Tests.** `mls-early-games.spec.mjs` (9 per width): with the Sleeper swap, "Same starters as your Sleeper lineup" and not
"Matches"; the Dashboard card's line, with "1 to fix" unchanged; after Got it, "Matches" again and no card line. Ran
check-precache, `node --test` (696), `mls-early-games`, `mls-league-cards`, `mls-lineup-needs`, `mls-phone-rows`,
`touch-targets`, `mls-keyboard`, `mls-last-synced`, `mls-best-available`, `mls-tab-redraws`, `mls-sync-league-switch`:
all passed. The full suite hasn't run.

**Screenshots.** Round 4's branch against this one in the same container: all 44 pixel-identical (no swap offline).

### S50, round 6: a last review as a user; the owner took all three (2026-11-16)

Checked the Guide and legend wording, the keyboard path through the card (the switch, each ✕, the picker; a removed
chip's focus moves to the next ✕), a league with two FLEX slots (two swaps, each with its own later WR) and the Dashboard
chip. Findings: (1) Got it dropped keyboard focus to the top of the page (the box redraws without the button); (2) Got it
said only "Got it" to a screen reader; (3) two swaps read "Swap:", the list, then "So your FLEX holds the later games."
Owner: "Yes. After that, you're good to open a PR, watch CI, and then merge when green."

**What changed** (`js/mls/lineup/earlyGames.js`): after Got it, focus goes to the box's title line (or, with nothing left
in the box, the Optimize button); Got it's accessible name is "Got it: hide this early-game swap for the week" ("these
… swaps" for several); several swaps lead with one line, "Swap these, so your FLEX slots hold the later games:", then
the list (a slot named twice is plural; one swap keeps its single sentence).

**Tests.** `mls-early-games.spec.mjs` (10 per width): Got it by keyboard leaves focus on the box's title, and its name;
a new test builds a two-FLEX league's swaps and checks the title, the lead line and list, the plural Got it name and the
Dashboard line. Ran check-precache, `node --test` (696), `mls-early-games`, `mls-lineup-needs`, `mls-keyboard`,
`focus-ring`: all passed. No screenshot changes (nothing here shows offline).

### S50: the full suite before the pull request (2026-11-16)

Owner: "After that, you're good to open a PR, watch CI, and then merge when green." **The full check** (`npm ci && npm run
check`, once): check-precache OK (178 precached), `node --test` 696 passed, Playwright 1112 passed, 72 skipped, 6 failed.
Four are `visual.spec.mjs`'s environment guard (this container's fonts), as on main; the screenshots were compared main
and branch in the same container each round (above). The other two were real: `backup.spec.mjs`, "MLS restores a backup
file saved before the 6B key rename" (both widths): after a restore and reload, the page had written `mls_early_week`,
which wasn't in the backup. `noteEarlyWeek` saved the week's stamp on any first visit; now it saves only with something to
keep (teams you added, the schedule's, or removed ones), and the schedule saves its own week when the kickoffs load. A
new spec checks a visit with nothing to keep writes no `mls_early_*` key. Re-ran `backup`, `mls-early-games` (11 per
width) and `key-migration`: all passed.


## S52 — Bye Crunch: weeks when byes leave a starting slot short

From the owner's notes of 2026-11-12 (sent 2026-11-14): "Bye week checker (need a better name): check rosters for when
bye weeks overlap to the point of impacting your starting lineup". Read first: S11 (to-dos), S12 (league cards), F12
(what needs you) and S34 round 4 (byes on Tuesday).

**Owner's decisions (asked before building, 2026-11-16).**
1. Name: **Bye Crunch**.
2. How far ahead: **the next 2 weeks** (not next week only, the rest of the season or the playoffs).
3. What counts as short: **a slot nobody available can fill** (not also one you'd fill with an unranked player).
4. Where: **a to-do on the league's Dashboard card and in the Lineup tab's box** (no week-by-week Roster view).
5. **Not counted** in "N lineups need you" (F12's rule): a heads-up, not a lineup to set.

**User-visible effect.**
- A league card and the Lineup tab's box list, for each of the next 2 NFL weeks, each slot type byes leave short:
  "Bye Crunch · Week 13: 1 RB short (3 of your 4 RBs on bye: Derrick Henry, Breece Hall and Ashton Jeanty)", with a
  user-minus icon in the BYE badge's orange and a **Find RB** button (Top Available on that position; W/R, W/T and FLEX
  find FLEX, SFLEX All, as the empty-slot item does). Players Out (or on IR, PUP, NFI, suspended) now are named after
  it, "· Joe Mixon is on IR, assumed still out"; an injured player still in your IR slot "is in your IR slot".
  Wording for a strict slot: "1 of your 2 RBs on bye", "all 2 of your QBs on bye", "your only K on bye"; for a flex
  slot: "1 FLEX short (on bye: …)".
- It's a note: a card with only Bye Crunch says "Notes" (no amber, no count), the Lineup box's title stays "Nothing
  needs you before kickoff", the strip and Optimize All / Sync All toasts don't count it, and starter alerts (N2)
  never name it.
- Not in Best Ball leagues (the Dashboard leaves them out of the to-dos).
- **Tuesday's waiver checks read next week's byes** (S34's leftover, removed from its Left over list): once the week's
  games are over (`isWeekOver`), the Dashboard's Best available, Auto-Find and Check a List treat a player on bye next
  week as unavailable, so he isn't an upgrade; Auto-Find's Bye verdict says "On bye next week - a stash, not a start."
  (and "can't start next week" for an injured one). Before Tuesday nothing changes. The BYE badge on rows still marks
  this week's byes, and the Lineup tab's optimizer is unchanged (out of scope).

**Which weeks.** Sleeper's week + 1 and + 2 (`crunchWeeks`). Sleeper's week stays on the finished week until
Wednesday, so on Tuesday "next week" is already the coming one, as the card asked; from Wednesday the current week's
byes are the Lineup box's own items ("X is on bye: no healthy RB on your bench [Find RB]"). Byes end at week 14, so
from week 13 on nothing shows (week 13: week 14's; week 14 on: none).

**What counts as short.** A maximum matching of starting slots to available players, filled in the optimizer's slot
order (strict slots, then W/R, W/T, FLEX, SFLEX, K, DEF), so the shortage lands on the strict slot when a spare player
can still take the FLEX, and a W/T isn't short because FLEX took the only WR. It never depends on your rankings (the
optimizer's choices are out of scope). Only what the byes add counts: a slot short every week anyway (no TE on the
roster) is the Lineup box's "TE slot is empty", not a Bye Crunch. Available: not taxi; in your Sleeper IR slot only
when healthy (you'd activate him); not Out, IR, PUP, NFI or suspended now (assumed still out). Doubtful and
Questionable count as available a week or more out. K and DEF count like any slot (a BAL kicker in week 13 is "1 K
short", with Find K), since a streamer has to be picked up all the same.

**What changed, and where.**
- `js/mls/lineup/byeCrunch.js` (new, pure): `shortSlots`, `byeCrunchWeek`, `byeCrunch`, `crunchWeeks`, `couldStart`,
  `crunchText`, `CRUNCH_ICON`. In `PRECACHE_ASSETS`.
- `js/mls/lineup/issues.js`: `lineupIssueItems` adds `issues.crunch` as `{ kind: 'crunch', note: true, find }` items,
  after IR moves. Notes never count (`needsYouCount`, `leagueNeeds`), so F12's rule is unchanged.
- `js/mls/lineup/gameInfo.js`: `getLineupIssues` adds `issues.crunch` from the new `getByeCrunch(league)` (Sleeper's week
  and season, the bye table, positions from the roster or the league's `globalPosMap`); the Lineup box draws the icon.
  `js/mls/render/dashboard.js`: the card's item draws the icon. `css/mls.css`: `.is-crunch`, `.mls-crunch-icon`.
- `js/mls/helpers.js`: `isUnavailableThisWeek(p, week = State.currentNflWeek)` and `lineupWeek(weekOver)`.
  `js/mls/scout/waivers.js`: `lineupCheckDeps` passes `lineupWeek(weekOver)`; `buildWaiverContext` returns `weekOver`
  and `byeWeek`, which `waiverVerdictParts` reads for the Bye pill and its line.
- Legend (`js/mls/legend.js`): a line after "This lineup needs you", drawn with the same markup. Guide
  (`lineup/index.html`, the Dashboard step): two sentences on Bye Crunch. CHANGELOG: two lines under Lineup Strategist.
- No storage key. `CACHE_NAME` v2.10.12 → v2.10.13.

**Tests.**
- `tests/unit/byeCrunch.test.mjs` (10): the matching (strict first; W/T not starved by FLEX); 2 RB slots with 3 of 4
  RBs on bye; FLEX covering the WR byes with a spare RB (and short without one); superflex (a QB on bye leaves SFLEX to
  an RB/WR/TE, short when none is left; both QBs on bye); an IR player (named, assumed still out), a healthy IR-slot
  player counted, a Questionable one in the IR slot not, taxi never; a slot short without byes not reported; the weeks;
  the items (notes, Find chips, never counted).
- `tests/mls-bye-crunch.spec.mjs` (5 × desktop and phone): week 12 shows week 13's RB, K and DEF on the card ("Notes",
  icons, Find RB to Top Available on RB) and in the Lineup box (title unchanged, Find DEF); beside the empty RB slot
  only the empty slot counts ("1 to fix", "1 lineup needs you · 1 to fix"); week 2, nothing anywhere (the empty state);
  Sunday of week 6, James Cook (BUF, bye week 7) is "1 upgrade" and Would Start; Tuesday after week 6 he's "No upgrade"
  and Auto-Find says Bye, "On bye next week". The Tuesday test fails on main (checked by restoring main's
  `waivers.js`: the flag kept "1 upgrade").

**Screenshots: two change, re-taken by CI** (`update-screenshots.yml`). Rendered here, main against this branch in the
same container (`RENDER_ENV=any`, `npm run pxdiff`): only `desktop/mls-league-guide.png` (1280×10950 → 1280×11090) and
`phone/mls-league-guide.png` (390×25902 → 390×26246) differ, taller by the Guide's two Bye Crunch sentences and the
legend's new line. The other 42 are pixel-identical: the screenshot fixture is week 2, with no byes in weeks 3–4, so
no card or Lineup box shows a Bye Crunch.

**Checks** (full `npm ci && npm run check`, once, before the last push): check-precache OK (178 precached),
`node --test` 698 passed, Playwright 1104 passed, 72 skipped, 4 failed: `visual.spec.mjs`'s environment check (this
container's fonts), as on main; the comparison above stands in for it.

**Left over.**
- **Best Ball**: no Bye Crunch there (no lineup to set, and the Dashboard leaves Best Ball out of its to-dos), though a
  short week costs points there too. A line on the Best Ball card would be its own small change.
- **The BYE badge on Top Available and Auto-Find rows** still marks this week's byes on Tuesday (only the verdicts and
  the upgrade counts read next week's). Small; could follow `lineupWeek` too.
- **K and DEF**: they count like any slot ("1 DEF short" for a team defense on bye). If that reads as noise for people
  who stream them, the owner could choose to leave them out.
- This season it shows only through week 13 (week 14's byes are the last); otherwise it's ready for 2027 once B1 adds
  2027's byes in May.

### S52: screenshots re-taken from CI (update-screenshots run 43821201036, commit e2fad61)
- `desktop/mls-league-guide.png`: the Dashboard step's two Bye Crunch sentences, and the legend's new line (the
  user-minus icon and "Bye Crunch · Week 13: 1 RB short (3 of your 4 RBs on bye: …)" in orange, its meaning beside it).
  Opened and checked.
- `phone/mls-league-guide.png`: the same two sentences (on phones the legend is a sheet, not in the screenshot).

### S52, round 2: one player per line (owner, 2026-11-16, after trying it on a league where it applies)
Owner: "Would it be better to have each player that Bye Crunch lists in bullet point form for easier readability? My
current example has 5 lines of text that run together." Yes: the item is now a headline and a bulleted list.
- Headline: "Bye Crunch · Week 13: 1 RB short (3 of your 4 RBs on bye)" (no names in it any more; a flex slot reads
  "1 FLEX short"). Under it, one bullet per player: "Derrick Henry (BAL) on bye", then "Joe Mixon is on IR, assumed
  still out" (a team defense without its team again: "Baltimore Ravens on bye"). The bullets are the muted text color,
  so the orange headline stays the thing to read; the Find button stays beside the headline.
- Where: `crunchText` (the headline) and the new `crunchDetails` (the lines) and `crunchListHTML` (the `<ul>`) in
  `byeCrunch.js`; the item carries `details`; `getLineupNeedsHTML` and `leagueTodoHTML` add the list (on the card the
  item is a `<div>` so it can hold one). `css/mls.css`: `.mls-crunch-list`. The legend's sample, the Guide's sentence and
  the CHANGELOG line follow. Unit tests and `mls-bye-crunch.spec.mjs` check the headline and the bullets apart.
- Screenshots: the same two Guide PNGs move again (the Guide's example and the legend's sample), re-taken by CI.
- Merged main (S50, Early Games) before the push: CHANGELOG and LOG kept both; the two Guide PNGs taken from main,
  then re-taken by CI on the merged branch (commit bd2838b): the Guide's Bye Crunch sentence and the legend's sample
  with its bullet. Opened and checked. `CACHE_NAME` v2.10.14 (main's is v2.10.13). After the merge: check-precache,
  `node --test` (706) and the Bye Crunch, Early Games, lineup-needs, league-card, legend, waiver and backup specs
  (132) pass.

### S52, round 3: no K or DEF, and a shorter FLEX note (owner, 2026-11-16)
Owner: "Leave K and DEF out of Bye Crunch. If you are able to shorten the FLEX note, that would be great."
- **K and DEF** are never checked (`NOT_CHECKED` in `byeCrunch.js`): people stream them, so a kicker or defense on bye is
  routine. The Guide and the legend say so.
- **A flex slot's bullets** (W/R, W/T, FLEX, SFLEX) are one per position, not one per player, and players an earlier
  item for the same week already named aren't listed again:
  "Bye Crunch · Week 13: 1 FLEX short" · "RBs: the 3 above" · "WRs on bye: Garrett Wilson and Zay Flowers" · "Out now,
  assumed still out: Sam LaPorta (Out)". Partly named above: "RBs on bye: Breece Hall and Ashton Jeanty, and the 1
  above"; one: "RB: Derrick Henry, above". A strict slot (RB, WR…) keeps one bullet per player (round 2), since its
  list is short by nature. `crunchDetails(c, above)`; `lineupIssueItems` passes the ids each week's earlier items named.
- Tests: unit (K and DEF left out; the FLEX after an RB note, on its own, and partly above); `mls-bye-crunch.spec.mjs`
  now expects only the RB note in week 13 (the fixture's BAL kicker and defense are on bye and not flagged).
- Screenshots: the two Guide PNGs again (the Guide's sentence and the legend's meaning), re-taken by CI.
- CI re-took the two Guide PNGs (commit 5fd4e22): the legend's meaning now ends "kickers and defenses aren't checked", and the Guide's sentence says the same. Opened and checked.

### S52, round 4: a review as a user; one heading per week, and folded on the Lineup tab (owner: "A + B to start")
My review (a heavy week on the fixture league: week 13 leaves an RB, a WR and FLEX short; phone and desktop, the card
and the Lineup tab): helpful and honest, but clunky when there's more than one note. (1) "Bye Crunch · Week 13:"
repeated on every note; (2) the Lineup tab's box said "Nothing needs you before kickoff" above a wall of orange about
next week, pushing this week's lineup ~350px down on a phone; (3) long lists, and the FLEX's "the 5 above" bookkeeping;
(4) no bottom line ("3 starters short"); (5) on the desktop card the Find buttons stacked away from their notes.
Options: A (one heading per week with the total, a row per slot), B (fold it on the Lineup tab), C (fold it on the
card too). The owner took **A + B**, C to revisit if needed.
- **A.** One item per week (`crunchGroup` / `crunchGroups` in `byeCrunch.js`, replacing `crunchText` and
  `crunchDetails`): "Bye Crunch · Week 13: 3 starters short", then a row per slot type, "RB: 1 short · Derrick Henry
  (BAL) on bye", "WR: 1 short · 5 of 6 on bye: Ja'Marr Chase, …", "FLEX: 1 short · also Brock Bowers (TE) on bye; George
  Kittle is Out, assumed still out" (a flex row names only who the rows above it didn't; first in the week it's
  "on bye: Derrick Henry (RB) and …"). The slot ("RB: 1 short") is bold in the main text color, the rest muted; no
  bullets. Each row has its own Find button at its end (`crunchRowsHTML(item, button)`), on the card too, so the card's
  right-hand column no longer collects Bye Crunch's buttons (`findChips` sees no `find` on the item).
- **B.** On the Lineup tab the item is a fold (`details.lineup-needs-crunch`, the "What changed?" fold's chevron),
  closed to its heading; it stays open across the box's redraws (a swap, a lock, Optimize). The Dashboard card shows it
  open.
- Legend sample, Guide sentence and CHANGELOG line follow. Tests: unit (the heading's total, rows for strict and flex
  slots, "also", the rows' HTML, one item per week); `mls-bye-crunch.spec.mjs` (heading and rows on the card, the Find
  button on its row, the Lineup tab's fold closed then open, kept open after Optimize).
- Screenshots: the two Guide PNGs (the Guide's sentence and the legend's sample), re-taken by CI.
- CI re-took the two Guide PNGs (commit b204bd1): the legend's sample is now the heading "Bye Crunch · Week 13: 2 starters short" with an RB row and a FLEX row, and its meaning says the Lineup tab folds it; the Guide's sentence says the same. Opened and checked.

### S52, round 5: folded on the card too, and bullets again (owner, 2026-11-16)
Owner: "I think we should do Option C as well." And, on round 4's one-line rows: "I am torn … it saves vertical space
… it's hard to scan/read … Perhaps now that we're doing folds we can go back to bullets? Do you have another idea?"
My view: with the item folded in both places, the space a run-on line saved no longer matters, so bullets, keeping
round 4's structure. (Another idea, not taken: names as inline chips; compact, but a new badge style that would read
like the rank and status chips.)
- **C:** the Dashboard card's Bye Crunch is a fold like the Lineup tab's, closed to "Bye Crunch · Week 13: 3 starters
  short"; open folds stay open across redraws (keyed by league and week, on both). One helper draws both,
  `crunchFoldHTML(item, { key, open, chevron, button })`.
- **Rows:** a slot heading, "RB: 1 short", with "· 5 of 6 on bye" when several are on bye (a flex slot whose players
  are all listed above: "· the players above"), its Find button, then a bullet per player: "Derrick Henry (BAL)" (the
  heading says they're on bye), "George Kittle (TE) · Out, assumed still out". A flex row bullets only players the rows
  above didn't, with their position: "Brock Bowers (TE, LV)". `crunchGroup` returns `{ head, note, players }` per row;
  `crunchRowsHTML` draws them.
- Legend sample (drawn with `crunchFoldHTML`, open), Guide sentence and CHANGELOG line follow. Tests: unit (the rows'
  bullets and notes, the fold's markup); spec (the card's fold closed, then open with Find on its row; still open after
  the Dashboard redraws; the Lineup tab's fold as before).
- Screenshots: the two Guide PNGs, re-taken by CI.
- The legend's sample draws the fold open with its heading as text (`CRUNCH_ICON` + `crunchRowsHTML`), not a `<summary>`: a legend row isn't a control, and `touch-targets.spec.mjs` caught the sample's 23px summary on phones. The real folds' summaries use the shared 48px TOUCH TARGETS area, as every `.mls-change-fold` does.
- CI re-took the two Guide PNGs (commit 1af871b): the legend's sample is the open fold with a slot heading and bullets; the Guide's sentence says it's folded until you tap it. Opened and checked.

### S52, round 6: chips, a red tint, italics: mocked up, not taken (owner, 2026-11-16)
- **Chips** (names as small pills, wrapping): mocked on the real card. About half the height on desktop, about the same
  on phones, and they'd read like the site's rank and status badges. Owner: keep bullets.
- **A red Out tint** (round 5's mock-up, two ways: only the status red, or the whole bullet): the owner found the red
  pulled the eye and made the bullets harder to scan. Not taken.
- **Italic and dimmer** (the app's "aside" look, as for kept starters): mocked. Owner: "I don't necessarily need *less*
  emphasis, I just didn't want it standing out so much with the red." Not taken; the bullets stay as round 5 left them.

### S52, round 7: a review as a user; Find for that week, and Got it (owner: "Let's do both")
My review (the everyday case, both weeks short, the heavy week, phone and desktop, where Find leads): quiet and
compact folded, easy to read open. Two findings: (1) Find opened Top Available as it is for *this* week, so its best
free agent at the position could be on bye in the very week you're filling; (2) no way to dismiss a note you've
decided to live with (Early Games has Got it). The owner took both, and corrected my plan for (1): "Starts" can't be
judged for a coming week, since rankings are built week to week, so it's hidden there rather than re-judged.
- **Find for that week.** Bye Crunch's Find buttons carry `data-week`; `findLeaguePlayers(leagueId, pos, week)` calls
  `setTopAvailableWeek`. Top Available (`js/mls/scout/topAvailable.js`) then leaves out free agents on bye that week
  (ranked list and Trending), hides the Starts flag, and puts a line on top: "For week 13 (Bye Crunch): 1 player on bye
  that week left out; Starts is about this week, so it's hidden. Show all" (`clearTopAvailableWeek`). The count is for
  the position on screen. An empty list says "Every RB still available … is on bye in week 13. Show all to see them."
  In memory only: the position chips keep it; Show all clears it, and so does coming back to the Scout tab any other
  way (the first showing after Find is marked `fresh`).
- **Got it.** In the open fold, after the rows: "Got it · Hides it for week 13" (`crunchDismissHTML`). It hides that
  league's note for that week on the card and the Lineup tab (`getByeCrunch` skips the week). New key
  `KEYS.mls.byeCrunchDismissed` (`mls_bye_crunch_dismissed`, `{ [leagueId]: [week] }`; weeks already reached are
  dropped when the next one is hidden), so it lasts across reloads and goes in Backup and Factory Reset with the other
  `mls_` keys; with storage blocked it still hides it for the visit. Focus moves to the card's toggle (or the Lineup
  box's title) once the button is gone. No way to bring a hidden week back short of that week passing (as Early
  Games' Got it); say if you want one.
- Guide sentence, legend meaning and CHANGELOG line updated. Tests: `mls-bye-crunch.spec.mjs` (Cook moved to NYJ:
  Find RB from week 13's note leaves him out, hides Starts, says so; the chips keep the week; Show all brings him back;
  the week doesn't stick to a later visit; Got it hides the note on both, sets the key, and holds after a reload).
- Screenshots: the two Guide PNGs, re-taken by CI.
- CI re-took the two Guide PNGs (commit 380d8e5): the legend's meaning and the Guide's sentence now mention Find for that week and Got it. Opened and checked.

### S52, round 8: on by default, with a switch in two places; Early Games' switch in Advanced Settings too (owner, 2026-11-16)
The owner asked whether it should be opt-in (a toast suggesting it, as FAAB Bids does), to keep features and visual
noise down. My view: unlike FAAB bids, which add numbers to rows every week, Bye Crunch shows nothing except when a
coming week can't be filled, folded to one line; an opt-in toast would fire exactly then and ask for a trip to a setting,
so more interruption, and a dismissed toast loses the one warning that matters. I suggested on by default with an off
switch. Owner: "On, perhaps the setting lives in both places? Frankly, I'm thinking the Early Games switch should live in
Advanced Settings as well as the Lineup tab ... rather than having to 'hunt it down'."
- **Bye Crunch's switch**, on unless turned off: in the Lineup tab's Lineup settings ("Bye Crunch: Warn when byes in the
  next 2 weeks leave a starting spot you can't fill.") and in a new **Lineup** fold in the Dashboard's Advanced Settings
  (first after Show Player Headshots). New key `KEYS.mls.byeCrunch` (`mls_bye_crunch`, '0' while off; unset = on), read
  into `State.byeCrunchOn`; `setByeCrunchOn` in `gameInfo.js` and `getByeCrunch` returns nothing while it's off. Flipping
  either copy updates the other and redraws the Lineup tab and the cards.
- **Early Games' "Fill in from the schedule"** (S50's, done here at the owner's request): the same switch in the Lineup
  fold, "Early Games: fill in from the schedule". Both copies share `data-action="setEarlyFromSchedule"`;
  `syncEarlyFromScheduleToggles` (earlyGames.js) keeps them together.
- Start-up sets every copy from storage (`init.js` calls both syncs; a top-of-module call ran inside a circular import
  before `State` existed, caught by the spec).
- Guide: the Dashboard step says where to turn Bye Crunch off; the Lineup step says the Early Games switch is in
  Advanced Settings too. CHANGELOG: two lines.
- Tests: `mls-bye-crunch.spec.mjs` (off in Advanced Settings: no note on the card or the Lineup tab, the key is '0', it
  holds after a reload, Lineup settings shows it off; on again from Lineup settings: both notes back, the Advanced copy
  checked, the key gone; Early Games' two copies follow each other, and the card's description says it's off).
- Screenshots: main against this branch in this container, six differ: `{desktop,phone}/mls-empty-setup.png` and
  `{desktop,phone}/mls-league-setup.png` (50px taller: the Lineup fold in Advanced Settings), and
  `{desktop,phone}/mls-league-guide.png` (rounds 7–8's Guide sentences). The Lineup tab's are unchanged (Lineup settings
  starts folded). Re-taken by CI.
- CI re-took the six PNGs (commit 865a806): the Dashboard's Advanced Settings shows the new Lineup fold under Show Player Headshots (closed, like Notifications and FAAB Bids below it); the Guide's sentences as above. Opened and checked.

### S52: the full suite before the pull request (2026-11-16)
Owner: "Run the full suite and open the PR, watch CI, then merge when green." Branch current with main (S50 merged in
round 2; nothing newer), `CACHE_NAME` v2.10.14 (main v2.10.13). `npm ci && npm run check`: check-precache OK (179
precached), `node --test` 708 passed, Playwright 1134 passed, 72 skipped, 4 failed: `visual.spec.mjs`'s environment
check (this container's fonts), as on main; the screenshots were compared main against this branch here and re-taken by
CI in each round.

### Left over
- Best Ball leagues get no Bye Crunch (no lineup to set; the Dashboard leaves them out of its to-dos), though a short
  week costs points there too.
- The BYE badge on Top Available and Auto-Find rows marks this week's byes on Tuesday (the verdicts and upgrade counts
  read next week's, round 1). Small; could follow `lineupWeek`.
- Got it has no undo before that week passes (as Early Games' Got it).
- This season it shows only through week 13 (week 14's byes are the last); ready for 2027 once B1 adds its byes.
## M18 — Material 3 Expressive: a review against the sources, corrections to earlier values, and what's built

**For every later M card, S18 and the light-theme card: read `docs/improvements/material3-review-3.md` first. Where it
and your card's text disagree on a Material value, the review wins** (it was checked against material-web's labs and
token files and Compose's tokens; the cards' values came from an earlier session that couldn't read m3.material.io).

**Asked** (owner, 2026-11-16): review the site against Material 3 Expressive from git sources (material-web `labs/gb`,
androidx Compose's tokens and adaptive layouts, the skydashnet M3 skill), check M3, S18, M17 and other cards' Material
values, group the findings, then: "Build and/or fold-in all numbers, please. This includes fixes to past choices I've
made."

**What the review found** (details, sources and numbers in the review): M3's six motion curves are cubic-bezier
approximations of Compose's Expressive springs (right peak and length, up to 10% off in shape); labs already writes the
fast one as `linear()`. M2's focus ring was 2px where Material's is 3px. M3's toast entrance (an overshoot) isn't labs'
snackbar (a 150 ms grow, a 75 ms fade). S16's fades (500 ms) and the marker (500 ms) are slower than Material's. Rules
at `max-width: 600px` and `min-width: 600px` both applied at exactly 600px. About 20 text styles under 4.5:1, text down
to 9.28px, Guide lines to 143 characters, 26 corner radii, ~570 colour literals outside `:root`. Self-audit 7/16.

**Built here** (the owner's past choices changed are marked):
- Motion tokens in `css/base.css` (`:root`, MOTION): the six Expressive springs as `linear()` easings with their
  lengths, Material's emphasized curves and durations, the snackbar's and the state layers' timings; a cubic-bezier
  fallback under `@supports not (transition-timing-function: linear(0, 1))`. Every transition and animation in the four
  stylesheets moved onto them by one rule: colour, background, border and shadow → effects fast; opacity → effects
  default (slow above 200 ms); transform and size → spatial fast (small things, 200 ms or less before) or default.
  Drawers, the sheet and the expanded rail keep emphasized decelerate 400 ms / accelerate 200 ms (an overshoot would
  open a gap at the screen's edge). The switch handle, chevrons, the league name's roll and the press morph: fast spatial.
- **Changed past choices:** view transitions: phone slides and the Dashboard's cards on the default spatial spring
  (500 ms, was 275 / 375 ms); tab and league fades on effects slow, 300 ms at every width (was 275 ms on phones and the
  owner's 500 ms wider, S16 round 6); the tab bar's marker 200 ms emphasized (was 500 ms wider, S26). Chevrons 350 ms
  fast spatial (were the Dashboard's 275 / 375 ms). The focus ring 3px (owner's 2px, M2); text fields stay 2px (Material's
  focused field). State layers: hover 15 ms, press 100 ms (were 150 ms). The sync spinner fades instead of turning under
  Reduce Motion.
- Toasts as Material's snackbar (M3's asks 1–5, with the owner's "build all" taken as yes to the card's suggestions,
  corrected where labs differs): centred over the page and clear of the rail (`--rail-inset`), 24px from the bottom on
  computers, above the tab bar below 840px; z-index 1900 (under dialogs and sheets, 2000); one that arrives while an
  `aria-modal="true"` element is on screen waits, checking every 250 ms, and the latest wins; success 4s + 1s per 40
  characters up to 8s, with an action 8s, an error until ✕; it grows from its bottom edge (`scale`, 150 ms legacy
  decelerate) and fades out at full size (75 ms legacy accelerate); with Reduce Motion it only fades. The site's navy
  card and green / red edge stay (identity). Its width is up to 672px (labs).
- Breakpoints: `max-width: 600px` → 599.98px (24 queries); 767 / 768 → 839.98 / 840 (16 + 12), so 768–839px windows
  get the tablet layout that goes with the bottom bar. 480 / 520 / 900 / 1024 stay as content tweaks inside a size class.
  Checked: no sideways scroll on any tab of the three pages at 600, 700, 768, 800, 839 and 840px.
- Reading width: `--reading-width: 70ch` on the Guides' paragraphs and lists, the setup steps' explanations, T-Score's
  Research, notes and About.
- `tests/unit/motionTokens.test.mjs`: the tokens re-derived from the springs (and the fast one equal to labs'); no
  literal curve or time in any transition or animation (allowlist: 0s, the 1 ms view-transition cut, `linear`, the four
  endless pulses and the spinner); media queries only on the allowed widths. Checked that it fails on a planted
  `transition: color 0.2s ease` and `@media (max-width: 767px)`. `tests/snackbar.spec.mjs` (4 per width): placement,
  waiting for a dialog and the z-index, the timings, the entrance and Reduce Motion. `focus-ring.spec.mjs` now wants 3px
  (2px for fields); `chevrons.spec.mjs` the fast spatial spring; `tap-feedback.spec.mjs`'s comment.

**Folded into cards, with their values in the review:** M3 (now only progress and loading: 4px bar with a 4px gap and a
4px stop dot; a 38px loading shape in 48px), M4 (2px between grouped buttons, inner corners 8 → 4px), M6 (the measured
contrast list), M7 / M8 (the small-text counts), M9 (one filled primary per group), M10 (hero moments, emphasized type),
M12 / M13 (two panes from 1200px, a 360px side pane, a 24px gap), M14 (Material's corner scale, buttons 12 → 8px or
8 → 4px, every colour on tokens, fewer shadows). **New card: a light theme** after M14 (the owner chose to build it): a
light set of the tokens, Light / Dark / System in Settings, contrast in both, screenshots in both. S18 uses the motion
tokens (page-to-page fades on effects slow, 300 ms). The runbook's cards still show their old values until it's updated;
the review overrides them.

**Screenshots** (main and this branch rendered in the same container, `npm run pxdiff`): the desktop PNGs whose prose now
wraps at 70 characters change (`desktop/mds-empty-guide.png`, `desktop/mds-empty-setup.png`,
`desktop/mls-empty-setup.png`, `desktop/mls-league-guide.png`, `desktop/mls-league-roster.png`,
`desktop/mls-league-setup.png`, `desktop/tscore-researchTab.png`); every phone PNG and every other desktop PNG is
identical. S52 (open) re-takes the two Guide and setup screenshots too: whichever merges second re-takes them.

**Tests run:** check-precache; `node --test` (699); chevrons, focus-ring, tap-feedback, nav-rail, view-transitions,
touch-targets, support, analytics, tscore-refresh, mls-phone-rows, mls-trade-sides-align, sheet, room-on-phones, smoke,
mls-replace-set-dialog, mls-busy-spinner, tooltips-onscreen, tooltip-closed-space, mls-keyboard and the new snackbar
spec: all passed.

### M18: screenshots re-taken on CI (2026-11-16)

The "Update screenshots" run for ee046f9 succeeded and committed exactly the seven predicted desktop PNGs (933564a):
`mds-empty-guide`, `mds-empty-setup`, `mls-empty-setup`, `mls-league-guide`, `mls-league-roster`, `mls-league-setup`,
`tscore-researchTab`. Each differs only where prose now wraps at 70 characters (the Guides are taller); no other
screenshot changed.

## F25 — Slow Sync All and Dashboard on phones (owner's report, 2026-11-16)

**Asked:** "The last few days using my app on mobile, I've hit performance issues. Especially while syncing all leagues,
or switching to the Dashboard tab from another tab. Those two are fairly consistent." With the owner's backup (20
leagues, 19 on Sleeper). The owner suspected a merge from the last few days.

**How it was measured:** a new opt-in tool, `tests/tools/backup-perf.tool.mjs` (TESTING.md, the opt-in tools): the
backup written into localStorage, a 390px phone, the CPU slowed 4x, every request to Sleeper and ESPN recorded once and
replayed, so each commit is measured on the same data; switches into the Dashboard from four tabs, before and after a
Sync All, and Sync All itself; long tasks, requests and Chrome's own style / layout / script time; `PERF_REF` serves any
commit, `PERF_PROFILE` the busiest functions, `PERF_NOW` the page's clock. One trap: ESPN refuses a headless browser's
scoreboard request from a cloud container (403 "Access Denied"; curl with a browser user agent gets it), and **without
kickoff times the regression doesn't show at all**: the first rounds measured nothing wrong. With the real scoreboard
patched into the recording it reproduced every time.

**Bisect** (each merge to main since 2026-11-11, phone, 4x CPU, the owner's backup, kickoffs loaded): the Dashboard switch
took 0.15 to 0.2 s up to #250 and **3.3 to 3.6 s from #251 (S34, waiver claim or free agent) on**; Sync All went from
8.7 s to **82 s**. The profile: `zonedParts` in `js/mls/scout/waiverStatus.js`, 3.1 s of the 3.2 s switch. It built a new
`Intl.DateTimeFormat` on every call (about a millisecond each on a phone), and the waiver chips call it for every
player in every league, several times per draw (4,620 formatters for 600 players in the unit test below). Sync All was
82 s because each league's sync redrew the Dashboard's Best Available, among everything else (below).

**Fixed:**
- `zonedParts`: one formatter per time zone, its answers remembered (up to 5,000); `isWeekOver` works out the week's
  last kickoff once per kickoff table (`State.gameTimesByTeam` is always replaced whole, never edited).
- Sync All no longer draws per league. Each league's sync (`processSleeperData` with `skipSave`, the bulk flag) ran
  `optimizeLineup(true)` and `loadRosterTab()`, so with the Dashboard showing, one Sync All redrew the Lineup tab 20
  times, the Roster tab 21, Power Rankings 22, the Scoreboard and the league cards 23, analysed Best Available 361 times,
  and saved every league's lineups 19 times. Now each league's lineup is computed in batch mode (`optimizeLineup`'s
  existing `{ batch: true }`, as Optimize All does), Sync All and Import All save the lineup maps once after the loop,
  and Sync All's existing end (the league restored, the cards, Roster and Lineup redrawn) draws once.
- `formatUploadTime` (the rank-move chips) and `getFreshness` (the "Synced 2 days ago" labels): formatters built once
  (the same text); together about 1.4 s of each old Sync All.
- S32's three page-wide `:has()` selectors (`body:has(#lineupTab.active)…`, `#mainApp:has(#lineupTab:not(.active))`)
  replaced by `body[data-tab]` (set by `applyTab` in `js/mls/nav.js`) and `body.mls-swap-pending` (the swap snackbar):
  they made Chrome re-check the whole page after every change (style time in Sync All 625 → 986 ms at #253). M17's
  `:has(> .settings-card)` costs about 100 ms per Sync All too; left, since it's smaller now that Sync All draws once.

**After** (same data, phone, 4x CPU, medians): the Dashboard switch 0.17 to 0.24 s (main: 3.2 to 3.5 s); Sync All 2.6 s
(main: 82 s), long tasks 1.2 s (main: 72 s), style 41 ms (main: 1,062).

**The starter alert (N2) and the "switching to the Dashboard" part.** With the alert on (the owner's backup has it on,
60 minutes), opening the page in the hour before a kickoff runs a quiet Sync All about a minute after load (the check
waits for the week's kickoffs); before F25 that was the 82 s sync, running under whatever the owner tapped. It's the same
2.6 s now. Its downloads are an open follow-up (TESTING.md, "Needs the owner's decision first"), as are Sync All's 14.7
MB player file and its repeated ESPN and Sleeper-user requests.

**Tests:** `tests/unit/dateFormatters.test.mjs` (600 players' waiver status build at most one formatter; it fails on the
old code with 4,620; freshness labels a formatter per format). `tests/mls-sync-all-batch.spec.mjs`: after Sync All both
fixture leagues' lineups are saved, you're on the same league, and the Lineup tab was drawn once (3 with the old
per-league draws: checked by putting them back). Ran check-precache, `node --test` (701), and mls-waiver-status,
mls-best-available, mls-top-available, mls-waiver-insights, mls-faab-bid, mls-rankings-change, mls-freshness,
mds-freshness, mls-last-synced, mls-phone-rows, mls-keyboard, mls-lineup-row-actions, smoke, mls-sync-all-batch,
mls-leagues, mls-sync-league-switch, mls-starter-alert, backup, mls-early-games, tscore-refresh: all passed. Screenshots:
the previous commit and this one rendered in the same container, all 44 pixel-identical.

## F26 — Less data and less waiting in Sync All (owner, 2026-11-16)

**Asked:** after F25, trim what Sync All downloads without making injury news late ("users tend to check lineups once
they get a notification that a player is 'Out'… about 90 minutes before kickoff"), and is there a lighter source than
ESPN. The owner picked: Sleeper's player file only when it changed, unpacked in the background and slimmed; ESPN and the
Sleeper user once per sync; leagues fetched side by side.

**What was measured first** (2026-11-16, curl from this container):

| Source | Over the network | Unpacked | Notes |
| --- | --- | --- | --- |
| Sleeper `players/nfl` | 2.6 MB gzip | 14.7 MB | `Cache-Control: s-maxage=600`; an ETag; a 304 with 0 bytes to `If-None-Match` |
| ESPN scoreboard | 20 KB | 0.24 MB | kickoffs and live state |
| Sleeper `schedule/nfl/regular/<season>` | 3 KB | 27 KB | dates and status only: **no kickoff times**, so it can't replace ESPN |
| ESPN `injuries` | 354 KB | 8.7 MB | ESPN's designations, not Sleeper's, and a big parse |
| Sleeper live week stats | 71 KB | 0.48 MB | `s-maxage=30` |

Sampled once a minute for 15 minutes on Monday evening: Sleeper's CDN hands out one copy for 10 minutes (its `age`
climbs to about 600 s, then resets), and each new copy had a new ETag. Sleeper's CORS rules expose `etag` but don't
allow `If-None-Match` from a page; the browser's own cache can still revalidate (`cache: 'no-cache'`), which a page's
fetch doesn't count as its header.

**Correction to F25's write-up:** the "ESPN scoreboard 21 times per sync" was this container's doing (ESPN refused the
headless browser, so no kickoff times were ever kept and every caller asked again). With the real scoreboard,
`refreshGameTimes` already asks once; nothing to change there. The Sleeper user (19 times) and last week's
transactions (19 extra) were real.

**Built:**
- `js/shared/api/playerMapSlim.js`: the 12 player fields the apps read (plus five small injury details), and
  `slimPlayerMap`. `tests/unit/playerMapSlim.test.mjs` fails when any js/ file reads a distinctive Sleeper field the list
  leaves out (checked by planting `p.espn_id`).
- `js/shared/api/playerMapWorker.js` (module worker, `new Worker(new URL(…, import.meta.url))`): downloads with
  `cache: 'no-cache'`, compares Sleeper's ETag with the saved copy's (unchanged: cancels the body, unpacks nothing),
  else parses and slims off the main thread. `getSleeperPlayerMap` (sleeper.js) runs it, or the same steps on the page if
  a worker can't start. IndexedDB keeps `{ data (slim), fetchedAt, etag, fields: 1 }`; a copy without `fields: 1` (the
  old full one) is downloaded again. `forceRefresh` takes `keepFor`: Sync All you tap passes 0 (always checks: the
  owner's "Out" case), the starter alert's quiet Sync All keeps a copy under 10 minutes (the CDN's own lifetime). An
  unchanged copy isn't written to IndexedDB again. `scripts/check-precache.mjs` now follows `new Worker(new URL(…,
  import.meta.url))`; both files are in `PRECACHE_ASSETS`.
- `fetchAhead` / `endFetchAhead` in sleeper.js: Sync All starts every league's league, users, rosters and (except
  redraft leagues) traded-picks requests up front, 6 at a time; the per-league sync, still one league at a time (it
  reads and writes the app's state), takes each answer once. The user is looked up once per username.
- `recentDrops.js`: a week before the current one is read once a visit (only the current week again after a sync).
- **A fix to M18 found here:** a toast that waited for a dialog could come out after a newer toast and cover it
  (`mls-past-trade.spec.mjs` failed: the rankings upload's toast, queued while its preview closed, covered the trade
  sync's summary). Showing a toast now drops any older one still waiting; `snackbar.spec.mjs` has the race (it fails
  without the fix). It passed on main, so M18's own runs missed it: the full suite before the pull request should run.

**After** (the owner's backup, phone, 4x CPU, `PERF_RTT_MS=150 PERF_KBPS=1250`, the player file replayed without an ETag,
so every tapped sync downloads it: the worst case): Sync All 18.5 s with F25 only, **3.6 s** now; 130 requests → 93 (user
19 → 1, transactions 38 → 19); main thread busy 0.8 s. Data per Sync All, from the recorded answers' gzip sizes: 2.31 MB
before; **0.11 MB** when the player file hasn't changed (or the quiet check keeps it); 2.29 MB when it has.

**Tests:** `unit/sleeperPlayerMap.test.mjs` (updated for the 10-minute keep, a clock moved on; new: a tapped sync asks
at once, an unchanged ETag isn't unpacked, a new one replaces it slimmed), `unit/playerMapSlim.test.mjs`,
`mls-sync-all-batch.spec.mjs` (the user once, each league's requests once), `snackbar.spec.mjs` (the race). Ran
check-precache, `node --test` (705), and smoke, mls-leagues, mls-sync-all-batch, mls-sync-league-switch, mls-lineup-needs,
mls-starter-alert, mls-waiver-status, mls-best-available, mls-top-available, mls-faab-bid, mls-headshots, mds-headshots,
mds-sync, mds-upload-preview, mls-sim, mls-this-week, mls-mvp-lvp, mls-final-window, mls-auto-sub, backup, key-migration,
mls-trending, mls-trade-picks-market, mls-past-trade, mls-player-lookup, mls-early-games, mls-byes, snackbar: all passed
after the toast fix. Screenshots: the previous commit and this one rendered in the same container, all 44 identical.

## F27 — A review as a user of M18, F25 and F26, and three fixes (owner, 2026-11-17)

**Asked:** "Put on your 'user hat'. How do these adjustments feel? Are they visually pleasing? Does they feel clunky? Are
they helpful?" Then "Yes" to fixing the three things found.

**How:** main and this branch served side by side (a worktree of origin/main on port 4174, the branch on 4175), the
owner's backup and the recorded Sleeper / ESPN answers, Playwright at 390, 800 and 1280px; animations slowed 20x through
CDP `Animation.setPlaybackRate` for frames; a probe of `document.elementFromPoint` during a transition. The scripts are
throwaway (scratchpad), not in the repo.

**Found good:** the speed (the Dashboard and Sync All, F25 / F26) is the headline; toasts centred and calmer (labs'
grow-in), long enough to read; desktop tab and league fades snappier (300 ms against main's 500); the 3px focus ring;
the phone slide's spring indistinguishable from main's curve (90% of the way in 153 ms against 149).

**Found off, and fixed:**
1. **600 to 839px windows got the phone header stretched across them** (M18 moved the 767 / 768 rules to 840): the app's
   name hidden, a league picker about 700px wide, page margins of 8px. Main did the same from 600 to 767. Now the
   header (css/base.css's header block and HEADER PICKER) and the page and card padding switch at 600 (Material 3's
   compact window); from 600 to 839 the picker is at most 22rem and narrows to fit, and the buttons beside it keep their
   width (at 600px the drop-down's own width made the page scroll sideways 29px; Draft Strategist's Sync lost its width
   and its word spilled out). The bigger league arrows stay up to 840 (touch screens). Content rules (rows, the Draft
   Board, trade tiles) still switch at 840. Checked: no sideways scroll on any tab at 600, 700 and 800px with the
   owner's data, and the headers at each width.
2. **The Dashboard cards' fold and reorder transition ran 500 ms** (M18's default spatial spring at its own length), and
   the browser sends taps to the page behind a running view transition (probed: `elementFromPoint` is `<html>` at 100 to
   400 ms in). `--vt-ms` is now 300 ms (Material's medium2) with the same spring shape. **A correction to the review:** I
   first said tab switches ran 500 ms on phones; they didn't: tab and league kinds already use `--vt-fade-ms` (300 ms)
   at every width, phone slides included. The spec below caught it.
3. **The Guide's paragraphs stopped at 70ch inside a full-width card**, leaving about 40% of it empty and the "About this
   project" box wider than the text. The Guide card itself (`#guideTab > .settings-card`, both apps) is now a centred
   column `calc(var(--reading-width) + 3rem)` wide; its paragraphs are no longer capped separately.

**Tests:** `tests/medium-windows.spec.mjs`: at 600, 700 and 839px the app's name shows, the page doesn't scroll
sideways, the container has 24px side padding and Draft Strategist's Sync fits its word; 599px keeps the compact
header; on a phone a tab switch's and a league card fold's view-transition animations last 300 ms at most (500 on the
old CSS: checked); the Guide card is under 800px wide and centred in both apps. 4 of its 6 fail on the previous CSS.
Ran check-precache, `node --test` (705), nav-rail, view-transitions, room-on-phones, touch-targets, focus-ring,
chevrons, smoke, mds-setup, mls-keyboard, snackbar, tap-feedback, mls-phone-rows, sheet, badge-legend, medium-windows:
all passed. **Screenshots:** main and the branch rendered in the same container: `desktop/mls-league-guide.png` and
`desktop/mds-empty-guide.png` change (the narrower column makes them taller); the other 42 are identical.

### F27: screenshots re-taken on CI (2026-11-17)

The "Update screenshots" run for 723f1a1 succeeded and committed exactly the two predicted PNGs:
`desktop/mls-league-guide.png` and `desktop/mds-empty-guide.png` (the Guide as a centred column, so taller). No other
screenshot changed.

### M18 / F25–F27: merged with main (S52) and the full suite before the pull request (2026-11-17)

Owner: "Proceed with opening PR, watching CI, and merging when green." **Merge:** main (S52, #257) into the branch;
CHANGELOG and LOG kept both sides; the three desktop PNGs both changed (`mls-empty-setup`, `mls-league-guide`,
`mls-league-setup`) taken from main, then re-taken by CI's update-screenshots run with this branch's reading width and
Guide column (predicted first: main and the branch rendered in the same container; the same 7 desktop PNGs as in M18
differ from main, the other 4 already this branch's). `CACHE_NAME` v2.10.15, above main's v2.10.14. S52's new CSS passes
`motionTokens.test.mjs`. **The full check** (`npm ci && npm run check`, once): check-precache OK (181 precached),
`node --test` 717 passed, Playwright 1152 passed, 78 skipped, 4 failed: all four `visual.spec.mjs`'s environment guard
(this container's fonts), as on main.

## W3 — Leaner sessions: split LOG.md, quieter tests, a setup script

**Changed.** `LOG.md` was 1,194,673 bytes (76 entries). Now: standing rules (lines 7-18), an index of every entry
(`ID | file | heading`, 76 lines), then the last 7 entries; 83 KB. The older 69 entries moved unchanged to
`log/2026-10.md` (633 KB) and `log/2026-11.md` (486 KB); each is a verbatim substring of the old file, and the three
files total 7.3 KB more than before (index, headers). `CLAUDE.md` and `TESTING.md` say: read the standing rules,
grep the index, never the whole file. `TESTING.md` starts with "Start here" (what a bug fix, visual, research and
docs-only card read). Rule 10 (short entries) is in LOG's standing rules and CLAUDE.md's "Rules that bite".

**Quieter tests.** `tests/playwright.config.mjs`: dot reporter outside CI (CI keeps list + html). The card said the
line reporter, but piped (as in sessions) it prints a line per test (1.3 KB for 8 tests); dot prints one character
per test (69 bytes). `node --test` piped printed 165,872 bytes of TAP; `--test-reporter=dot` prints ~900. The flag is
now in `npm run unit`/`check`, CLAUDE.md's command and TESTING.md's "Every push before that" bullet, which also
describes a passing run. Failures still print in full.

**Setup script.** New personal environment `my-draft-strategist` (id env_017mMv2yE6oGUvvbZp3xdhap), repo
btrerise/my-draft-strategist, setup script: `npm ci` in `My-Draft-Strategist/tests` (tested: 5 s; unit tests then
pass, whereas without it `tscoreInSeason.test.mjs` fails on `papaparse`). Its network list is the Default's 37 hosts
cut to the 20 the tool allows (no wildcards: `*.blob.core.windows.net`, `*.pages.dev` and ~17 research/analytics
hosts dropped); add more in Settings if a card needs them. Owner picks this environment when starting a session.

**Measured** (LOG + TESTING.md, before the prompt, which is unchanged): before 1,245,058 bytes (1,194,673 + 50,385),
unreadable whole, so sessions skimmed pieces. After 135,048 bytes (83,199 + 51,849) if read whole; the intended
start-up is the rules (1.4 KB) + one index grep (<7 KB) + the "Start here" sections, roughly 15-25 KB.

**Decisions / left over.**
- Kept 7 entries, not 10: the last 10 are 159 KB, over the 100 KB target. Month split is by position in the file
  (through F10 = October, S28 on = November); history is shallow so exact dates aren't recoverable.
- No `sw.js` change: only docs, CLAUDE.md, package.json and the Playwright config changed.
- Not run: Playwright full suite (docs-only card; checked unit tests, one spec, and `check-precache`).

## W5 — The runbook's cards get the lean start-up and the new rules

Page-only card: the runbook, the Runbook Archive and the "Nov 21 cards" page changed; nothing in the repo but this entry.

**User-visible effect.** None in the apps. For the owner, every "Copy session prompt" now:
- starts lean: the prompt is the whole card; CLAUDE.md loads by itself; TESTING.md is read from its "Start here";
  LOG.md is read as its standing rules (first 20 lines) plus a grep of its index, never whole, `log/` never whole;
- has rule 7 matching CLAUDE.md (full suite once, when the owner asks for the pull request), a new rule 10 (short LOG
  entries) and a rule 8 that also asks for the entry's index line;
- sits under a "Recommended model" line on each card: Sonnet, or Opus for design judgment, statistics or a diagnosis
  with no known cause (F22, S20, S37, T2, M3, M10 added today; the Nov 21 cards had theirs).

**What changed.** Runbook: `RULES`, `promptFor`, the header note (the old one moved to the archive), the "Running a
session" step 2 text, the model line, W5 itself to the archive (141 KB, under W4's 150 KB). Nov 21 page: same rules and
start-up, intro note. Old rules 10 (icons) and 11 (motion tokens, window sizes) folded into rule 1, with the Material
review pointer; old rule 8's "create the file" dropped (it exists). S51's "(rule 10: SVG icons)" no longer named a rule.
W3's names were used as they are: the index in `LOG.md`, older entries in `docs/improvements/log/`.

The Runbook: Later Cards page (44 cards) got the same start-up, rules and model lines at the owner's request (Opus:
S40, S42, M9, M12, M13, M14, M19). W3's missing index line added here.

**Left over.** Nothing.

## F30 — Auto-Find no longer picks a star on bye as the drop candidate

**Bug.** Rank By Weekly, Auto-Find, Whole Roster: a rostered star on bye isn't in the weekly rankings, so he was
"your weakest" and the drop candidate (Check a List's Whole Roster had the same benchmark).

**What changed.** `rosterBenchmark` (`js/mls/scout/waivers.js`) takes an optional `weekly` argument
(`{ rosByName, byeWeek }`, passed by `weeklyFallback(ctx)` only when the scan reads Weekly). A rostered player missing
from the Weekly set gets his ROS ranks (Overall stands in for FLEX), flagged `rankedBy: 'ROS'`; one without ROS stays
unranked but flagged `onBye`. A drop candidate judged by ROS is only beaten by a free agent with a better ROS rank
(Auto-Find's list and Check a List's verdict). Best Available needed no change: its Weekly side compares against the
lineup, its ROS side already uses ROS.

**User-visible.** The drop-candidate line (and "Next weakest") reads "ROS WR1 · On bye: ranked by ROS" (or "Not ranked
this week: ranked by ROS"); with no ROS rankings it reads "unranked by Weekly · On bye: not in this week's rankings",
and the pick is as before. Plain text, no new chip, so no legend line. No screenshots change.

**Tests.** `tests/mls-auto-find-bye-drop.spec.mjs` (fails on main, passes here): ROS case and weekly-only case. The
fixture sets `State.currentNflWeek` to 6 (CIN's bye) in the page.

**Left over.** Nothing. The full "who should I drop" tool is S54.

## F28 — Scoreboard median says "13th of 12"

**Cause** (confirmed): not Best Ball's scoring. `leagueResult` (`js/mls/week/thisWeek.js`) ranked `me.points`, which
`sideSummary` rounds to one decimal, against `scoreOf` for every team, yours included, kept to two. With your score at
e.g. 63.44 (shown 63.4), your own 63.44 counted as a team above you: last place read "13th of 12". Any score whose
second decimal is 1 to 4 hit it (Best Ball sums of half-PPR points often have two decimals). The backup has the league's settings
(12 teams, Best Ball, median, roster 3) but no week scores, so the unit test uses that shape with invented scores.

**Fix.** `medianPlace(myPoints, otherPoints)` and `guillotinePlace(myPoints, otherTeams, myAlive)` (`week/scoreboard.js`)
take the other teams only: rank = others above + 1, of = others + 1. `leagueResult` passes `scoreOf(mine)` and
`scoreOf` of every other entry. The guillotine line had the same bug ("3rd of 2 alive", margin −0.0 instead of −5.2).
The Final Window has no median line of its own: the tile, the Lineup tab's strip and the median record all read
`res.median`.

**User-visible.** Median and guillotine places stop at "N of N"; a guillotine margin is against the next team up.

**Tests.** `tests/unit/weekScoreboard.test.mjs` (LRD-shaped 12-team case, a sweep that rank ≤ of, the guillotine case);
`mls-this-week.spec.mjs` "a score with two decimals never places you below last… (F28)" (main: "3rd of 2").

## F29 — First Dashboard load flags starters ruled out after kickoff

**Cause.** No kickoff times were saved: `State.gameTimesByTeam` started empty each visit, so `hasKickedOff` (the shared
rule `getLineupIssues` uses, and through it the cards, the strip's "N lineups need you" and the toasts; there's no
separate nav badge) was false for everyone until ESPN answered. Then only the Lineup tab redrew, not the Dashboard.
Sync All awaits ESPN before it draws, so it agreed.

**Fix** (`js/mls/state.js`). ESPN's kickoff times are saved under a new key `mls_kickoffs` (`{ season, week, times }`)
and read at load by `savedKickoffs` while the week can still be on (until 4 hours after its last kickoff), so the first
render already knows whose game has started. Saved times for a week that isn't Sleeper's are dropped once the week is
known. When ESPN's times arrive with the Dashboard showing, it is drawn again (`renderLeagueCards`). The rule itself is
unchanged: kickoff time passed = locked; game states aren't needed.

**User-visible.** On opening the app mid-week, a starter ruled Out after his kickoff no longer shows "1 to fix" (or
counts in "N lineups need you") before Sync All. On a device's first visit of a week, he may show for the second or two
until ESPN answers, then drops out without a Sync All.

**Tests.** `mls-lineup-needs.spec.mjs`, "the first Dashboard after a load knows which games have started (F29)": a reload
with ESPN held (main: "1 to fix"), and last week's saved times ignored, then the redraw when this week's arrive (main:
never redrawn).

**Left over.** None. The full suite hasn't run (it runs when the pull request is asked for).

## S55 — Playoff chances (Monte Carlo)

**User-visible.** Sleeper leagues with ≤ 5 regular-season weeks left, after a sync: the Dashboard card's "Playoffs 72% ·
Bye 18% · Title 9%" (Bye/Title only at 1%+; dropped from a folded card once you're eliminated); "Playoffs 72%" in the
Roster record, a link to the "Playoff picture" under Power Rankings (`#playoffPicture`, a fold open on each visit):
every team in seeding order, Record / Playoffs / Bye / Title, dashed playoff cut, "<1%" muted, ★ division leaders, a
note on the league's bracket rules, "this week live" while games count. Chance colors (`mls-week-chance`); "Clinched" /
"Eliminated" only when the records prove it. Guide legend lines for both.

**Owner's decisions.** All three places; every team's in its own table (round 2: three Power Rankings columns crowded
phones). Folded cards keep the line unless eliminated; S51's record and place should join it. Strength: Sleeper's
projections (best lineup, QB stacks), points for without them; team-level draws; divisions count; live scores (round 4);
each league's bracket rules (round 5); no past weekly scores (round 8, below).

**How.** Sync (`leagues/playoffData.js`) saves `league.playoffs`: standings, settings (`reseed`: `playoff_seed_type` 1,
`roundType`: `playoff_round_type`), rosters, owners, the remaining schedule (kept across syncs). `sim/playoffOdds.js`
runs after the first paint, in memory: projections for the next 3 weeks (later weeks and the bracket use their average),
`playoffStrength.js`, then 10,000 runs a league in a module worker (`playoffWorker.js` → `playoffs.js`). Seeding:
record, points for, coin flip; fixed or re-seeded bracket; two-week rounds as two weeks' scores. Once the week kicks
off, the This week card's matchups and ESPN's clocks count as the Simulator does (`liveStrength`). Results are keyed by
standings (hidden when they change) and rosters / live scores (re-run, numbers stay up); cards patch their line in
place (`patchOddsLines`). No new storage keys; Q4's Simulator untouched.

**Calibration (owner's backup).** Each "<1%" / ">99%" was 2+ games from the cut with 4 left. Weeks 2-10 (1,312
team-weeks): real scores spread 26.9 around projections, 8.6 lasting all season (`LASTING_SD`, one miss per team per
run). Round 8: past weekly scores predicted 655 real games no better (Brier 0.1861 vs 0.1862) and cost a slow phone
1-2 s, so each starter's spread is 40% of his projection ×1.5 (`WEEKLY_SPREAD_SCALE`).

**Performance.** 18 leagues, 4x-slowed phone: all numbers ~1.7 s after the cards. The ~1 s stall the starter alert's
quiet Sync All makes on opening is its own (it used to throw the first run away: round 7).

**Tests.** `tests/unit/playoffs.test.mjs`; `tests/mls-playoff-odds.spec.mjs`. Screenshots: only
`desktop/` and `phone/mls-league-guide.png` re-taken (two new legend lines; the fixtures are week 2, so no odds show).

**Finished weeks (round 9).** From the end of Monday night's game until Sleeper processes the week (or longer without a
sync) the records lack it: `withFinals` fetches its final scores (one request a league, cached for the visit),
`applyFinals` adds them (median too), and only the weeks after it are simulated; Clinched can show on Monday night.

**Left over.** None. Full suite run: all passed except `visual.spec.mjs` (cloud fonts, as expected).

## F31 — FAAB bid pop-out: clearer words, dollar signs

**What changed.** `js/mls/scout/faab.js` (the wording only; the bid math is untouched), `waivers.js` (the chip's
"of your $63 left" and a nested list under a line), `css/mls.css` (`.mls-faab-list`), the legend chips, `sw.js` v2.10.19.
Specs: `tests/unit/faab.test.mjs`, `tests/mls-faab-bid.spec.mjs`.

**User-visible.** Every dollar amount has a $ and nothing else does: the chip ("Bid $13–$21 (of your $63 left)"), the
pop-out's title, budget line ("you have $63 of $100 left"), the range and median, the tied-or-beaten amounts, the
averages, rivals' bids and the other teams' FAAB. Sentences are shorter, one idea each, ending in a period. Example
for James Cook: "Based on 4 RBs won on waivers this season. They went for $8 to $30. The median was $12." / "$12 would
have tied or beaten half of those bids. $20 would have tied or beaten 3 out of 4. (Before the changes below.)" /
"You have less than the average team: $63 vs $76." / "Rankings are today's, so they may have changed since these bids."
Teams with more FAAB left are a bulleted list under the line when there are two or more amounts (or when most teams can
outbid; then "Teams with the most left (you have $63):").

**Owner's decisions.** Approved the before/after sketch as proposed; the chip gets $ too.

**Screenshots.** `desktop/mls-league-guide.png` re-taken by CI (the phone one did not change): the legend's sample chips now read
"Bid $9–$14" and "≈ Bid $2–$5".

**Left over.** Nothing. Full suite not run (only on the pull request).

**CI time limit (F31, owner's call).** Both Checks runs on this PR were cancelled at the 30-minute `timeout-minutes`
(recent PRs ran 25 to 30 minutes). Raised to 45 in `.github/workflows/check.yml`; the shard-the-suite follow-up is under
"Tests" in `docs/TESTING.md`'s Open follow-ups.

## S54 — Who should I drop?

**User-visible.** Roster tab: your three most droppable players carry an amber "Drop 1"-"Drop 3" text badge. Tap: a
sheet with a plain-words verdict ("Your 7th WR, so he won't start for you; ranked outside the league's starting WRs;
your WR room is the league's best"), the facts once, **Find his replacement** (Auto-Find, Whole Roster, his position,
scrolled to the results), your top five (short verdicts, no scores), who isn't suggested (grouped by reason), and a
keeper-league note. Auto-Find, Whole Roster: "Drop first at WR: Name (rank)." with the verdict, "Next drops", "Not
suggested"; it counts Out players when the drop order picks (`keepOut`). Check a List unchanged. No rankings: no
badges, Auto-Find as before. Guide legend line.

**The owner's decisions (2026-11-23).** Where: Roster badge plus the Auto-Find tie-in (over a Waiver-tool mode, a line
per waiver card, a sort). Text "Drop 1", not a trash can (Material: delete now). Weights A: rankings 50 (ROS vs the
league's starter line; this season's set a quarter, ROS alone on bye), depth 20, Power Rankings place 15 (S29), upside
15. Out players count. Rookies: weight and a note, more in dynasty (taxi moves aren't free in season, so no taxi
suggestion). Rounds 3-6 came from the owner's user's-eye reviews (three on their backup, 19 leagues). Round 6: Auto-Find
titles a starter or breakout pick "If you need a spot at TE:" (`keep`), groups "Not counted" by reason; the sheet's
note and the legend line describe the current rules. Owner declined a "Your drops" line above the list and a "Show drop
badges" switch (an Open follow-up).

**Rules.** Upside: trending adds, same tier as your starters, age in dynasty, rookie (0.6 dynasty / 0.25 redraft), a
breakout (Weekly rank inside the starters and at least twice ROS: no "won't start"). Dynasty: the dynasty set is "ROS",
the In-Season set "this season". Never suggested: IR, taxi, locks you set (kickoff locks are over when a claim runs);
on bye only when no ROS-shaped set is loaded (F30's case). Manual league: 12 teams. Best Ball: "his points rarely
count". K/DEF only beyond what you start. `dropPicksFor` scores only the active league (State's rankings are its).

**Where.** `scout/droppable.js` (pure), `scout/dropPicks.js` (State input, the sheet; its button has its own listener,
the sheet being outside `delegate()`'s containers), `render/roster.js`, `scout/waivers.js`, `badges.js`, `legend.js`.

**Tests.** `tests/unit/droppable.test.mjs`; `tests/mls-who-to-drop.spec.mjs` (empty, the clear drop, locked, starter on
bye, Out players, Find his replacement, manual league, trending failing). Eight Auto-Find specs reworded; F30's
weekly-only bye case now expects "Not suggested". Screenshots: `desktop/` and `phone/mls-league-guide.png` only,
re-taken on CI (f56fb0f), and again in round 6 for the legend line's wording. The full run caught two: the badge's
tap area clipped by the row (`:has(.mls-drop-badge)`), and the tab's extra redraws wiping S29's syncing line
(`entry.syncing` in `tradeLine.js`).

**Left over.** Fixed weights (owner's choice); presets are an Open follow-up in `docs/TESTING.md`. Full suite not run
(only on the pull request).

## S48 — Playoff strength of schedule (researched, closed with nothing built)

**Status.** Not built, no code changed; researched 2027-01-01, below. Owner (2026-11-23): this is more niche than expected and needs research and
testing past week 12, so it waits for the off-season, ahead of next August's drafts.

**What the owner's analyst gives.** An image (Discord), not a file: "Fantasy Playoff Schedule", 32 teams x QB, RB,
WR, TE (no DEF or K). Per position: weeks 15, 16, 17, PO (median over 15-17) and F2 (median over 16-17). Ranks by
adjusted FP/G allowed, **1 = easiest** (the reverse of S7's default, so check the "1 = hardest" switch's direction),
through week 10. A snapshot, so it needs re-uploading as the season goes on.

**Options laid out** (the app can't read an image; OCR means a few MB of library and model files with no build step,
and breaks if the layout changes): (1) OCR in the browser, not recommended; (2) the analyst's CSV or sheet, parsed like
the season SoS upload (`Team, Pos, PO, F2, W15, W16, W17`); (3) owner converts the image to CSV outside the app (a
Claude chat reads it fine; spot-check digits); (4) ship the numbers in the repo, which needs the analyst's OK and a hand
refresh; (5) compute our own from the NFL schedule weeks 15-17 and points allowed by position, a separate bigger card.
Recommended then: 2 with 3 as fallback.

**Researched 2027-01-01** (`docs/improvements/playoff-schedule.md`; notes and scripts only, no app change). A typical user can't get
this as a file, but the app can work it out: Sleeper's week stats carry points allowed by position. Over 16 seasons the easiest 8 schedules
beat the hardest 8 by about 0.7 points a game: real, small, a tie-breaker. August ranks are close to chance (32% of the easiest 8 still are by
week 13; chance is 25%). Recommended: Lineup Strategist only, worked out by the app, only "PO easy" / "PO hard", tap to explain, no upload,
nothing in Draft Strategist.

**Follow-up 2027-01-02** (the owner: our own defense ratings, adjusted for who they faced?). Tested three adjustments on 25,004 player-games:
none measurably beats plain points allowed (+0.04 to +0.12 points a game, every range includes 0). Plain ranks agree with his analyst's weekly
ranks (r 0.97), so the app could fill in weekly matchup ranks without an upload. **Owner's choice (2027-01-01, Phoenix): build neither; the card is closed.**

## T3 — T-Score table on phones, its tooltips, and no Sync button

**User-visible effect.** Phones (under 600px): the page follows Material 3's compact window like the apps (M17):
no page padding, cards unframed with 16px sides, articles at 16px, tables directly in a card or article edge to edge
(first and last columns 16px in; tables in folds stay framed). The In-Season table's name column shows "P. Nacua /
WR1 · LA" in place of the ROS and Team columns, headers wrap, the Label moves to the end: at 360px the name and four
stat columns show. Everywhere: header tooltips open below the header row with nothing drawn over them; the Buy/Sell
tooltip names the position's line; the Sync button and "Sheet data: …" line are gone (tabs start 44px higher).

**The bug (owner's screenshot).** Tooltips hung 6px under the header's words, inside the row, and each sticky `th`
is its own stacking layer, so the next header (on phones the locked PLAYER one) drew over them. Fix in
`css/tscore.css`: the trigger is `position: static` (the tooltip anchors to its `th`, under the row) and that `th`
rises to `z-index: 20` while it shows. `js/shared/ui/tooltips.js` unchanged.

**Buy/Sell.** Decided by the sheet; all 19 fixture calls match: Buy when YTD rank is outside the line (Model Weights:
WR 48, RB 36, TE 18) and ROS rank inside, Sell the reverse. `inSeason.js` writes `#inSeasonBuySellTip` per position.

**Owner's decisions.** 2026-11-23: the bug is the one found; Sync dropped entirely (no preseason fetch on load; a
`tscore_page_cache` from an old Sync still draws). 2026-11-24: retire `tscore_cache_updated`; build mock-up B
(edge-to-edge tables, over A, cards unframed only) after asking how much of the page follows Material 3 (motion,
window sizes, focus ring, tooltips and reading width did; M17's layout keyed on `.has-nav-bar`, which T-Score lacks).

**Retired key.** `tscore_cache_updated` is in `RETIRED_KEYS.tscore`; OLD NAMES still maps `mds_tscore_cache_updated`
to it, so the rename copies and deletes the old name as before, then `removeRetiredKeys('tscore')` (`keyMigration.js`)
removes it on Draft Strategist's and T-Score's load.

**Tests.** `tscore-table-phone.spec.mjs` (new: the tooltip test fails on main on both projects; 360px layout on every
tab; Buy/Sell text; no Sync), `tscore-refresh` → `tscore-saved-tables.spec.mjs`, `tscore-inseason` and `key-migration`
updated, unit tests for `shortName`, retired keys and `removeRetiredKeys`. CACHE_NAME v2.10.21.

**Screenshots** (each round compared before/after in this container, re-taken on CI): round 1 all 14 T-Score PNGs
(no Sync row; phone In-Season's new table); round 3 the 7 phone T-Score PNGs (the phone layout). Desktop unchanged
since round 1; no other app's PNGs.

**Left over.** `tscore_cache` (Draft Strategist's badges) is no longer written: badges use the last saved copy or
`js/shared/data/tscore.js`. The preseason tables keep their full names on phones.

## A2 — Umami: which tabs and tools are used (Tab, Tool and Section events)

**What changed.** Click events by attribute (`data-umami-event`), no tracking code, in both apps:
- `Tab` + `data-umami-event-tab` on the bar, rail and drawer tab buttons (`where="drawer"` on the drawer's). MLS: setup,
  roster, lineup, scoreboard, scout, guide. MDS: setup, tracker, team, board, guide.
- `Tool` + `data-umami-event-tool`: sync-all, optimize-all, optimize, waiver-top/auto/list (the three mode buttons),
  analyze-trade, find-trade-targets, run-sim, export-lineup (`lineup/index.html`), export-recap (`thisWeek.js`); MDS:
  live-sync (header Sync), export-team, pick (the "Pick" button in `js/mds/tracker.js`, both renders).
- `Section` + `data-umami-event-section` on the Scoreboard fold toggles (`foldSection` in `js/mls/week/thisWeek.js`):
  player-scoreboard, root-for, mvps, still-in-play. Counts closing too (not yet worth `umami.track`).
- Privacy lines updated: both Guides' Visitor Counts, T-Score's line, README. Spec: `tests/analytics-events.spec.mjs`.

**User-visible.** Nothing in the app changes. The Guides' and T-Score's privacy lines and the README now say tab and button
taps are counted (name only, no league data). CHANGELOG line in both apps. `CACHE_NAME` 2.10.22.

**Screenshots.** The longer Visitor Counts line moves the Guide pages: `desktop/` and `phone/` `mds-empty-guide.png`,
`mls-league-guide.png` and `tscore-researchTab.png` (T-Score's line), re-taken by CI. The first try predicted only the
Guides and missed T-Score; a later push cancelled the marker run, so one commit carries the marker alone.

**Left over.**
- U5 (simulator and trade-finder folds) and U6 (chips) were not merged, so their `Section` attributes are not added: add
  `simulator`, `trade-finder` (and the chips) when those cards land.
- A week after it ships, check the month's total in Umami against the free plan's 100K. If `Tab` is too many, drop it
  and say so here.
- The Tool "Pick" fires per pick during a draft, so it may be the largest event in draft season.

## W2 — CI: the Dashboard screenshot that sometimes catches Sync's "Synced Successfully" (2026-11-24)

**What changed.** `tests/visual.spec.mjs`, "MLS synced league tabs": a MutationObserver on `#mainSyncBtn` cancels
`flashButton`'s reset timer the moment "Synced Successfully" is set, then the test waits for that text before the first
shot. The Dashboard shot always shows the flash, never "Sync Sleeper", however slow the run. I held the flash rather
than hiding its text in `hide-transient.css` (or waiting it out) because the committed baselines already show the
green "Synced Successfully" button, so they stay as they are. `flashButton` is untouched; no app code changed, so no
`sw.js` bump and no CHANGELOG line.

**Docs.** Removed two items from `docs/TESTING.md`'s Open follow-ups: this one, and "Review in M17: the league tiles
on phones", closed by the owner on 2026-11-14 (one league per row on phones is intentional).

**Checked.** Cloud fonts differ from CI's, so the run used `RENDER_ENV=any`: main and this branch render the MLS league
PNGs byte-identical, and `--repeat-each 30` on both projects gave the same picture every run (see the final report).

**User-visible effect.** None. **Left over.** Nothing.

## S45 — A Settings page in both apps (set-once settings off the Dashboards)

**Decisions** (owner, 2026-11-25, from a 375 / 1280px sketch, then two user-hat rounds):
1. **Settings** tab (`settings`, `#settings`, gear icon): in the menu's More group below the Guide and T-Score (where
   people look for it), and at the foot of the rail on computers. Not a swipe stop.
2. **Lineup Strategist's page**: Show Player Headshots, then open sections under headings (Lineup, Notifications, FAAB
   Bids, Backup & Restore); MVP / LVP Lines and Danger Zone stay folded, each with a one-line tagline. Every switch ends
   at one right edge. FAAB Bids is always shown, greyed with a note when no league uses FAAB.
3. **Draft Strategist's page** moves only the set-once part: the five switches (Stacks, Bye Weeks, T-Score, Collapse
   Cards, Headshots), Backup & Restore, Reset Controls. Limits, teams, rounds, Third Round Reversal (saved per draft)
   and Call Outs stay.
4. **Add Player Manually** stays on the Dashboard, a fold at the foot of Active League Requirements, shown only for
   `manual_` / `handoff_` leagues (a Sleeper sync replaces the roster with Sleeper's).
5. An "Already use it? Import Backup" card (`#restoreCard`) on each Dashboard while nothing is set up; the starter-alert
   card has an "Alert settings" link (`notify()`'s `link`) to Notifications.
6. Folding Add/Sync League and Active League Requirements once a league exists is U1's first card (2026-11-13), not built here.

**One behaviour change.** Highlight Stacks and Bye Week Warnings saved only with the Dashboard's Save Settings button, so
they now save as flipped (`autoSaveSettings`, as T-Score's did; that also saves unsaved Dashboard limits). No storage keys.

**User-visible effect.** Shorter Dashboards, Settings in the menu and the rail, the Guide's wording follows.

**Tests.** New `settings-page.spec.mjs`; the specs that opened these sections on the Dashboard follow; `MLS_TABS` /
`MDS_TABS` gain `settings`; `nav-rail` knows the entry and the gear. Two phone `mls-starter-alert` timing tests fail on
main too (one desktop one flakes 1 in 6 there). Full suite: only `visual.spec.mjs` fails, as in any cloud session.

**Screenshots** (re-taken on CI, commit 340edee, 24 PNGs; opened the new Settings pair and the phone Draft Strategist
Dashboard: different only where the change is; predicted by rendering main and this branch in one container). Both widths:
`mls-empty-setup`, `mls-league-setup`, `mds-empty-setup` (shorter; Import Backup card), `mls-league-guide`,
`mds-empty-guide` (new text). Desktop only, the rail's gear: `mds-empty-{tracker,team,board}`, `mds-draft-{tracker,team,board}`,
`mls-league-{roster,lineup,scoreboard,scout}`. New, both widths: `mls-league-settings`, `mds-empty-settings`.

**Left over.** N4's "on the clock" switch goes into Draft Strategist's Settings page (its Notifications section).
Settings has no keyboard shortcut.

## U4 — Dashboard and Scout tidy: setup folds once you have a league, and the signposts go

From U1 (option 1's base; owner's pick, 2026-11-13) on top of S45. No new decisions asked.

**User-visible effect.** With a league, the Dashboard's Add/Sync League ("N leagues") and Active League Requirements
(the active league's slots, "QB 1 · RB 2 · …") are one line each, a chevron to open; with none they are open and
look exactly as before (`mls-empty-setup` unchanged). Scout's Sleeper Sync banner shows only while no Sleeper league
is synced (a manual league doesn't count); dismissing still hides it for good. The Injury Auditor and Power Rankings
signpost cards are gone (Lineup and Scout end earlier). The Guide's Requirements line says it's one line.

**Where.** `js/mls/leagues/setupFolds.js` (new, in `PRECACHE_ASSETS`): `renderSetupFolds` (called from
`updatePulsePrompts`, `loadActiveLeagueData`, `saveRequirements`) and `toggleSetupFold` (`data-action`). One key,
`mls_setup_folds` = `{ sync?, reqs?: true }`, only what was opened; closed is the default, so closing removes the key;
Backup and Factory Reset pick it up through `STORAGE_KEYS`. Tapping does nothing while there is no league. Markup: the
`h3` holds the toggle button, the card's body is wrapped in `#setupSyncBody` / `#activeReqBody`; CSS `.setup-fold-*`
in `mls.css`. Banner: `init.js` (`isFullyMappedLeague`); it starts `display: none` in `lineup/index.html`. Removed:
`#injuryAuditPointer`, `#powerRankingsScoutPointer`, `goToPowerRankings` and its action, `.mls-moved-pointer` CSS.
`goToLineupNeeds` stays (the starter alert uses it). `CACHE_NAME` v2.10.24.

**Tests.** New `mls-setup-folds.spec.mjs` (empty Dashboard open and inert; league: both closed, open on tap, kept across
reload, closing forgets; the Requirements line after Save; banner before/after a sync, dismissal, manual league; no
signposts). `mls-lineup-needs` now expects the pointer gone. Because many specs fill those fields after a sync,
`preparePage` seeds both folds open once per tab (`{ setupFolds: 'default' }` opts out: the fold spec and the two MLS
screenshot tests).

**Screenshots** (re-taken on CI; predicted by rendering main and this branch in one container; `mls-empty-setup` identical,
as required). Both widths: `mls-league-setup` (both cards one line), `mls-league-lineup`, `mls-league-scout` (the
signpost cards and the banner gone), `mls-league-guide` (the Requirements wording). The Requirements line sits under
its title and wraps (owner, after seeing it at 375px), so `mls-league-setup` was re-taken once more.

**Left over.** U1's cards 2 to 4 (fold the occasional tools, jump chips, Umami events) are separate.

## S51 — Your record and place on the Dashboard, and a Competing / Rebuilding badge

From the owner's notes of 2026-11-12: "Add Record/standings to Dashboard, and maybe a Contending/Rebuilding badge."

**User-visible effect.** Each Sleeper league's card shows your record and place on its second line (round 3; first picked beside the name)
("7–3 · 2nd of 12"; with divisions your seed, "2nd seed of 6", or "Out of playoffs (8th)"), as of the last sync. A dynasty
or keeper league's card also has a **Competing** / **Rebuilding** badge 
from the Roster tab's "I'm competing this year" (green Competing, blue Rebuilding: amber means "needs you" on cards; a small chevron shows it taps); tapping it makes that league active and opens the Roster tab with
focus on the switch. Nothing for a manual league, a league synced before S21, or before anyone has played; redraft
leagues get no badge. Guide legend line added.

**Owner's decisions (asked before building, all my suggestions).** (1) Record beside the name in the title row.
(2) W-L and place, the seed and "Out of playoffs" with divisions; no PF. (3) S28's own switch only, dynasty and keeper
only (Power Rankings' label not shown). (4) The badge is a button to the Roster tab's switch; cards keep your order
(no sorting or grouping by place).

**Where.** `recordParts` / `recordLineText` in `js/mls/week/scoreboard.js`: the one helper for the words, used by the
Roster tab's `renderRosterRecord` too (its output is unchanged). `leagueCards.js` (record in `.mls-lc-titlerow`, badge
after the chips), `directionBadgeMarkup` in `badges.js`, `openCompetingSwitch` in `power/rosterCard.js` (action in
`main.js`), CSS `.mls-lc-record` / `.mls-direction-badge` in `mls.css`. `CACHE_NAME` v2.10.25.

**Tests.** `tests/unit/recordLine.test.mjs` (text, ties, divisions, out of playoffs, none); `mls-league-record.spec.mjs`
(record at 375px and nothing past the edge, same words on the Roster tab, divisions and out, manual league none; badge
absent in redraft, follows the switch in dynasty, tap opens and focuses it).

**Screenshots** (predicted by rendering main and this branch in one container; to be re-taken on CI):
`desktop|phone/mls-league-setup` (the Fixture League's card now shows its record) and `desktop|phone/mls-league-guide`
(the new legend line makes the page taller). `desktop/mls-league-guide` was re-taken once more at the end: CI's check
failed on it after the last rounds (cause not found; only that PNG differed, and the update run named it).

**After review as a user (owner: do 2 and 3, keep the record as is; checked on the owner's 19-league backup).** Rebuilding
went blue; the badge got a chevron. The status row still fits at 375px with EARLY and the badge; "N to fix" wraps to its
own line as it already did.

**Round 3 (owner).** The record moved to the card's second line, first, before the format; the TEP number is dropped
from the format on cards only ("TEP"; the Roster tab keeps "(+0.5)"). The badge became quiet text (word and chevron, no icon, colours muted) at
the end of that line, still a tap to the Roster tab's switch; the name button is now the name alone. Screenshots to re-take: `mls-league-setup`, both widths.

**Round 4 (owner).** Card formats are shortened (`shortFormat`: "Dyn SF ½ PPR TEP", "BB"; full text in the tooltip) to
keep the Dashboard hub tight, and tapping the second line switches the league again (the badge keeps its own action).

**Left over.** Nothing required. Not built: Power Rankings' Contender / Retool label on the card; PF on the card.

## S53 — "I'm competing this year" is easier to find

**Owner's decisions (asked before building).** Add it to (a) the Dashboard card's Edit mode, beside "$ Paid", and (b) the
Settings page, one switch per league. Instead of (c), the badge at the top of the Roster tab jumps to the switch (rounds 2-3: not a separate link. The strip's
badge now *is* your plan, in the Dashboard's colours, since a Contender / Rebuild label beside Competing "on" confused;
the roster label stays in the Your Team card by "Suggested:"; redraft keeps its label in the strip). Settings sections
are folds like MVP / LVP Lines. Also asked for: a **Paid Leagues** fold (one switch per Sleeper league). Keep the Roster tab's own switch as it is.

**User-visible effect.** Dynasty and keeper leagues only (redraft has none, as before). One setting, `league.powerCompeting`:
- Dashboard card, Edit: a **Competing** toggle button next to "$ Paid" (pressed = Competing).
- Settings: a **Competing or Rebuilding** section (after Lineup) with a switch per dynasty or keeper league, or a note
  when none. Focus stays on the switch you flipped.
- Roster tab: the strip's badge shows Competing or Rebuilding (Dashboard colours, chevron); tapped, it scrolls to and
  focuses the switch (`scrollToCompetingSwitch`). The tab's own switch stays.
- Settings: **Paid Leagues** fold, same setting as Edit's "$ Paid" (`leagues/paidSettings.js`).
- Flipping it in any place redraws the others (cards, Settings list, Roster switch and strip, Power Rankings); the
  Scoreboard reads it when its tab opens. No reload. Scoreboard help text, Guide and badge legend line name the new places.

**Where.** New `js/mls/power/competingSettings.js` (`setLeagueCompeting`, the one writer; `renderCompetingSettings`, called
from `renderLeagueCards`); `setPowerCompeting` in `rosterCard.js` now calls it. Strip link in `power/snapshot.js`, Edit
button in `render/leagueCards.js`, Settings section in `lineup/index.html`, `.mls-direction-badge` reused. No new storage
keys. `CACHE_NAME` v2.10.26.

**Round 4 (user-hat review at 375px).** Edit mode's buttons get their own row under the name on phones (all leagues), Competing is green when on, the Settings folds' intro lines cut to one; ▲ ▼ ✕ pinned to the right edge, every Edit button at least 36px tall (phone). Phone Edit-mode PNGs, if any, change.

**Tests.** `mls-competing-switch.spec.mjs` (Edit mode incl. redraft none, Settings incl. empty note, Roster strip link and
cross-updates); `settings-page.spec.mjs` fold list gained both sections; a Paid spec.

**Screenshots** (predicted by rendering main and this branch in one container; CI re-takes them): `desktop|phone/mls-league-settings` (two new closed folds) and `desktop|phone/mls-league-guide` (new text). The Roster PNGs don't change (no rankings loaded there).

**Full suite** (cloud): only `visual.spec.mjs` (environment message) failed, plus the Scoreboard help tooltip, which my longer Record text had pushed past a phone's window: shortened.

**Left over.** Nothing required. The Scoreboard isn't redrawn live while open (it can't be open while you flip it).

## S56 — Don't start: keep a player on the bench without a pile of locks

**What users see.** A third lock state, "Don't start", set by press and hold on a player's photo (touch, 500 ms) or
right-click / menu key on his lock (desktop), with an Undo toast that names who took his slot (or says nobody is left); a tap still only locks or unlocks. A marked player leaves every lineup the app suggests and the next
best takes his slot (an empty slot when nobody is left). His bench row is muted, has a DON'T START badge and the
crossed-circle icon (red) as its lead/desktop button; a tap lets him start again. The phone details sheet has the three
states as buttons (Lock / Unlock, Don't start, Let him start). Guide: a Lineup-steps sentence and a legend line + dot.

**Owner's decisions (2026-11-30).** Lasts this NFL week, cleared with the locks (same toast, now counting both).
Set by gesture plus the details sheet. Round 2 (same day): the owner's tap rotation (unlocked > locked > Don't start)
was built first, then dropped: a tap that benches a player is too easy to do by accident and the undo sat on the bench.
Long-press / right-click plus an Undo toast and the sheet's buttons (which say how) replaced it. Honoured by Optimize,
Optimize All, kickoff order, Sleeper changes, the Dashboard's to-dos, Best Available / waiver checks, the Matchup
Simulator's bench picks. A player is never both locked and marked: the newer choice wins (`setPlayerLockState` ends a mark, a mark ends the lock; a swap locks, so it ends one too).

**Where.** `KEYS.mls.dontStartMap` (`mls_dont_start_map`; plus `mls_dont_start_hint`, '1' once the first lock's toast has shown the tip; `{leagueId: [playerId]}`; Backup and Factory Reset take it with
the other `mls_` keys). One rule: `cannotStartFor(leagueId, league, {weekOver})` in `lineup/gameInfo.js` (kickoff 'out' or
marked, unless the kickoff froze him 'in'), used by `optimizeLineup` and `lineupCheckDeps` (Best Available, waiver
checks) as `bestLineup`'s `cannotStart`. `render/lineup.js`: `setPlayerMark` (one Undo step; the snapshot carries the marks),
`markOf`, `toggleLock` (tap: lock/unlock, or let a marked player start), `dontStartGesture` (press, menu; wired in `main.js` with `delegate`), `pruneDontStart` (a player off the roster loses it, at each optimize). The saved
player carries `dontStart`. `issues.js` swap suggestions skip him (`ctx.dontStart`); `sim/matchup.js` bench picks too.

**Not changed, on purpose.** Sleeper changes need no code: they compare Sleeper with the optimizer's lineup, which
already leaves him out (so "Bench X" is right if Sleeper starts him). Drop picks: a marked player can still be suggested
as a drop (he's a bench player; locked ones stay protected). Unmarked bench rows have no lock or Don't start button (as
before; mark a starter, or use a swap). Trade lineup impact is hypothetical and ignores marks.

**Tests.** `mls-dont-start.spec.mjs` (tap vs right-click, press and hold, toast Undo, next best in FLEX, empty slot, reload, Ctrl+Z, lock/mark exclusion,
new week, roster leave, details sheet); unit tests in `waiverScanner.test.mjs`. 

**Screenshots** (re-taken by CI's Update screenshots job): `desktop|phone/mls-league-guide`, because the Guide's Lineup steps gained the Don't start sentence (reworded in round 2, so re-taken twice). `CACHE_NAME` v2.10.30.

**Left over.** A Don't start button on unmarked bench rows, if wanted. Full suite not run (it runs at the pull request).

## S57 — Players' stat lines: live while games are on, final after

From the owner, 2026-11-30: "Show player stat lines (while games are live would be great, but waiting until games are finished is fine)."

**User-visible effect.** A muted box-score line: "22/31, 268 yds, 2 TD, 1 INT · 4 rush, 18 yds" (QB), "7 rec, 94 yds, 1 TD (9 tgt)"
(WR/TE), "4/5 FG, long 44 · 1/1 XP" (K), "2 INT, 3 sacks · 30 pts allowed" (DEF).
- **Player Scoreboard rows:** inline under the meta line; its parts wrap whole.
- **Lineup tab:** rows keep their old height. A player with a line has his points as a button (small chevron) opening a **stat
  sheet**: the box score by part with his points beside it ("so far" while live), "as of 6:30 PM" and its own Refresh (the
  Scoreboard's, forced; gone once his game is final), then his last three games played. Points are the league's own (this week
  from the loaded matchup, earlier weeks from that week's matchups), else Sleeper's total for the league's format.
- Refresh updates them while games are on. None before his game or without a box score; none (no toast, no console error)
  when stats fail. Same line in every league.

**Owner's decisions.** Scoreboard and Lineup, not MVP/LVP lines or the Final Window; Refresh only, no timer. Inline lines made
Lineup rows taller, so a side sheet from the points (Scoreboard stays inline) holding this week's points and the last three
games; the Guide's Lineup steps say where to tap (no first-use tip). A **full season log** later.

**What changed.**
- `js/mls/week/statLine.js` (new, pure): `formatStatLine(stats, pos)`, `earlierGames`. Keys: QB/RB/WR/TE `pass_cmp pass_att pass_yd
  pass_td pass_int`, `rush_att rush_yd rush_td`, `rec rec_tgt rec_yd rec_td`, `fum_lost`; K `fgm fga fgm_lng xpm xpa`; DEF (keyed
  by team code) `int sack fum_rec def_td def_st_td safe blk_kick pts_allow`. S37 can reuse it.
- `js/mls/week/statSheet.js` (new): the sheet. `thisWeek.js` reads the Scoreboard's `weekStats` and redraws the Lineup once
  when stats land; `render/lineup.js`: the points button; `shared/api/sleeperStats.js`: `getPastWeekStats` (IndexedDB copy of a
  finished week). No new key. `css/mls.css`, `sw.js` v2.10.31, `CHANGELOG.md`. No badge, so no legend line.
- **Screenshots:** `desktop|phone/mls-league-guide.png`, re-taken by CI (03377c2) for the Guide sentence; only it differs.

**Tests.** `tests/unit/statLine.test.mjs`; `tests/mls-stat-lines.spec.mjs` (Scoreboard live / finished / before the game,
Refresh, Lineup rows and sheet, Refresh and focus, Final, no earlier game, failed stats).

**Left over.** (1) **Full season log** in the sheet: about 17 weeks x 500 KB first time, kept per week in IndexedDB; load in the
background and keep only the stat keys shown (a storage decision); maybe a full player stat sheet card. (2) An earlier game's
points fall back to Sleeper's standard total when he wasn't on your roster that week; mark it or leave it (owner to decide).

## F14 — Lineup Strategist polish: one file-name pattern, the credit on Export Trade, "To make it fair" on phones

**What users see.** Every download follows `<league or draft>_<Week_N>_<thing>_<app>.<ext>` (letters, digits, underscores;
the name is cut at 40 characters): `How_I_Met_Your_Punter_Week_9_Lineup_MLS.png`, `..._Trade_MLS.png`,
`Week_9_Recap_MLS.png`, `<draft>_Team_MDS.png`, backups `MLS_Backup_2026_12_01.json` / `MDS_Backup_...`. Export Trade's image
ends with "Market values: FantasyCalc" when the market values came from a FantasyCalc fetch. "To make it fair" rows are two
lines at 375px: the whole name, then "Fair · 2% their way" with the value and Add.

**Owner's decisions.** Pattern as proposed, with the app abbreviated (MLS / MDS; my call, the Scoreboard's name changed to
match); credit only when market values are on the image (my reading: only when fetched from FantasyCalc, since an uploaded
file isn't FantasyCalc's); make-it-fair layout B (names stay whole, S19's choice kept).

**Where.** `js/shared/exportName.js` (new, in `PRECACHE_ASSETS`; `exportFileName`, `backupFileName`) is used by both
`export.js` files, `thisWeek.js` and both `backup.js`; `js/boot.js`'s rescue backup spells the same pattern by hand.
Restore never read the file name, so old files still restore. Credit: `tradeExportHTML` in `js/mls/trade/export.js`
(`State.marketFormat` set). Rows: `fairSection.js` moved `.mls-trade-fair-lands` out of the names column; `.mls-trade-fair-item`
in `css/mls.css` is a grid (badges | name over lands + value/Add). The stale `shared_sleeper_league_id` cleanup is gone
from `js/mls/init.js` (its `keys.js` entry stays). Both Open follow-ups removed from `docs/TESTING.md`.

**Tests.** `tests/unit/exportName.test.mjs`; names checked in export-flex, export-numerals, mls-mvp-lvp,
mls-trade-impact, backup; credit and two-line rows in mls-trade-fair. No screenshot baseline shows these rows or images.

**Left over.** Nothing. `boot.js`'s hand-spelled rescue backup name is checked against the helper in `exportName.test.mjs`.

## F32 — Auto-subs you name count on the Scoreboard (F18's premise was wrong)

**The report (2026-12-01).** League of Ordinary Gentlemen, week 12: Bowers (Out) started, Hockenson his Sleeper
auto-sub. Sleeper's app: a win; the Scoreboard: a loss. **Sleeper's public API, 3 hours after the games:** Bowers still in
the TE slot on 0.0, Hockenson's 15.8 on the bench, 148.6–159.78 (Sleeper's app: 164.4). Nothing public names the sub;
GraphQL `matchup_legs` is "Unauthorized"; the stats have no entry for Bowers. So F18's premise (Sleeper writes the swap
into `starters`/`points`) was wrong.

**Owner's decisions.** You name your sub (not inferred: you may not have set one, and it would happen out of sight), only
where `max_subs` > 0, before kickoff too, for a Sleeper starter with an injury tag, who didn't play, or with a sub named.
In the points sheet (every width) and the row's details sheet (phones). A one-time toast when it first applies.
Round 4: playoff chances use it, and a reminder before kickoff.

**What changed.**
- `js/mls/week/autoSubs.js` (new): `starterStatus` (out: ruled Out/IR/PUP/SUS/NFI/DNR, or final with no stats entry;
  played: an entry with `gms_active`/`gp`), `applyAutoSubs` (skips a swap Sleeper made, a sub who doesn't fit or left,
  past `max_subs`; `custom_points` stands), picks in `mls_auto_subs` per league and week.
- `thisWeek.js`: `buildRows`, `recapInput` and `withMyAutoSubs` (playoffOdds.js) use it; `autoSubOffer`,
  `maybeAutoSubTip`; AUTO-SUB chip on tile and Lineup strip (legend line). Sync saves `maxSubs`; older leagues read it
  once per visit. `statSheet.js`: `autoSubPartHTML`/`wireAutoSub` (also in lineupDetails.js); a change re-runs the
  playoff chances and redraws the Lineup tab once the sheet closes.
- `issues.js`: `autoSubTips`, a note (not a job) for a starter who may sit (Questionable, or injured and kept in) with no
  sub named here. Guide steps 5 and 7, Scoreboard tiles line; Guide screenshots re-taken on CI.
- F18's comments corrected; its spec stays (nothing counts twice). `CACHE_NAME` v2.10.33 (above main's after merging F14).

**Tests.** `tests/unit/autoSubs.test.mjs` (the real week 12 entry: 164.4), `lineupIssues.test.mjs`,
`tests/mls-auto-sub-pick.spec.mjs`. **On the owner's data** (backup in Chromium, live Sleeper/ESPN, week pinned to 12),
both widths: 148.6–159.8 L → 164.4–159.8 W, median 3rd → 1st, chip, toast; playoff picture read 164.4.

**Left over.** Opponents' subs can't be counted. The starter's Lineup row still shows Sleeper's 0.0. No sub for a past
week.

## K4 — The polite rules, and Lineup Strategist's Final-week ask and season thank-you

K1's stage 2 (`docs/improvements/support.md`, sections 2 and 3). Branch `claude/final-week-support-ask-77hrrn`, from main
at 607604e (K2 merged). `CACHE_NAME` v2.10.34.

**User-visible effect.** Once a season, a small card appears under the Scoreboard's Week Recap once the week is Final:
heart, "Week N is final. Glad it helped." (a week with more wins than losses; else "On to next week."), two sentences,
**Support on Ko-fi**, **Share with your league**, **Maybe later**, **I already chipped in** and a × (= Maybe later). It
stays up until answered, never as a modal or toast. It never shows while Provisional, for a past week from the arrows or
`?week=`, from 3 hours before the kickoff of any game with one of your starters (all synced leagues) until that game is
final, or without kickoff data. After your championship week one thank-you card ("That's a wrap on the season.") can
follow. The Guide's "About this project" has the line "Once a season, after a week goes final, a small card may ask too."

**Rules** (`js/shared/support/askRules.js`, pure, `tests/unit/askRules.test.mjs`): first ask on the 2nd distinct Final week
this season (3 from 2027, `finalWeeksNeeded`), weeks 4 to the season's end, one ask a season (the card's first showing
is the ask), Maybe later or × snoozes 30 days, chipped in is forever (kept across seasons), Ko-fi counts as asked,
thank-you once if the last ask was 30+ days ago (an ask never follows within 30 days). Draft's rules are in too
(15 Jul to 15 Sep, after a completed draft, 2 asks a season 15 days apart, 15-day snooze, `recordDraftComplete`), so K6
only needs its page: `shouldAsk(state, now, { app: 'mds', moment: 'draftComplete', momentId: draftId, quiet, season })`.

**Decisions made here.**
- *Championship week* is `league.lastWeek`, which sync already saves (`seasonLastWeek`: `playoff_week_start` plus a round
  per halving of `playoff_teams`, else 17), the latest across leagues. `league.playoffs` is null once the regular season
  is over and sync keeps no league `status`, so neither could be used. Week >= that, seen Final, is the thank-you.
- Unknown game state (no ESPN state for a starter's team) counts as over 6 hours after kickoff, so one missing state
  can't hide the card for good. No kickoff data: quiet. No starters known (Sleeper's lineup for the new week not
  filled yet): every game counts.
- The card is its own `#supportAskCard` after `#thisWeekCard` (the recap card is redrawn whole), drawn by
  `js/mls/week/supportAsk.js` from `renderThisWeek`. Waiver Wire (Auto-Find, Scan Past) and Trade Analyzer runs are
  counted in `main.js`'s `autoFindWaiverUpgrades` / `runScout`; Top Available isn't a run, so it isn't counted.
- Umami: `Ko-fi`, `Maybe later`, `Chipped in` and `Share` by attribute (`where` = `ask-final` or `thanks`); `Ask shown`
  is a `umami.track` call the first time the card is recorded as shown. The Guide's Visitor Counts line mentions it.

**Where.** `js/mls/week/supportAsk.js` (new), `thisWeek.js` (one call), `main.js` (three actions, two counters),
`lineup/index.html` (the section, the Guide line), `css/mls.css`, `keys.js` (`KEYS.mls.supportAsk`, so Backup carries it
and Factory Reset clears it), `sw.js` (both files, CACHE_NAME), CHANGELOG.

**Tests.** `tests/unit/askRules.test.mjs`; `tests/mls-support-ask.spec.mjs` (Tuesday fixture: shown after the 2nd Final
week, title by result, not after the 1st, not before week 4, not Provisional, not in the quiet window or without kickoff
times, not on a past week, other tabs, each button surviving a reload, Share, the thank-you). No screenshot fixture
reaches week 4 Final, so the card itself is in no baseline.

**Screenshots re-taken (CI).** `desktop/mls-league-guide.png` and `phone/mls-league-guide.png`: the Guide's "About this project"
note has one more line (taller by 46px and 69px). Predicted wrongly at first; CI's first run showed it.

**Left over.** K6 (Draft's moment). A Sunday-crunch check beyond the quiet window isn't needed: Final means every game is over.

## S58 — Manual leagues: choose the league type (Redraft, Keeper, Dynasty)

**Owner's ask (2026-11-30):** let a manual league change its type; Keeper or Dynasty gives the second ranking slot.

**What changed.** A manual or hand-off league gets a **League type** select on the Setup tab (Redraft / Keeper / Dynasty),
above League style, applied on pick (no Save). It writes the league's existing `leagueType` (Redraft deletes the field, so
unset stays redraft); `getPowerLeagueKind` then drives everything as for a Sleeper league: the In-Season slot, the upload
preview's "used by" wording, Competing / Rebuilding, the market type, labels. Keeper shows the existing League style
(`keeperStyle`). Sync never builds a manual league's object, so it never touches the field; a Sleeper league has no control.
Backup carries `mls_leagues` as it is, so no key work. Code: `renderLeagueType`, `setLeagueType`, `changeLeagueKind` in
`js/mls/leagues/sync.js` (`setLeagueStyle` now shares `changeLeagueKind`, same behaviour), `#leagueTypeWrap` in
`lineup/index.html`, a Guide line, a `[hidden]` rule in `css/mls.css`.

**Owner's decisions (all as suggested).** Control beside League style on Setup; Keeper has its own style; Redraft hides
the In-Season assignment without deleting it (if that set is the league's only rankings it moves into ROS and back, as
League style does since S23 round 12); a manual dynasty league gets the In-Season slot and Competing / Rebuilding; draft
picks stay off for manual leagues (`picker.js` pick row, `fairSection.js` candidates).

**User-visible.** Setup tab: a League type drop-down for manual leagues. Keeper / Dynasty: the Roster tab's ROS card shows
the dynasty + In-Season pickers and the Scoreboard's Competing switch; Redraft: one slot as before.

**Round 2 (owner: "fix all items").** League type stays below Save Requirements (it applies at once; above Save it
looks as if it needs Save, S23 round 14). Added: a `#manualTypeNote` line in the ROS card ("Redraft league. Keeper or
dynasty? Change League type", scrolls to the choice); a shorter toast; Keeper shows one helper line and the two drop-downs
read as one group; a shorter tip.

**Tests.** `tests/mls-manual-league-type.spec.mjs` (unset = redraft, Dynasty slot, Redraft hides and keeps the assignment,
Keeper + League style, no control on Sleeper leagues, sync leaves the type). Re-taken by CI: `desktop/mls-league-guide.png`, `phone/mls-league-guide.png` (the Guide's new League type line
makes the page taller; nothing else changed). Removed the follow-up from `docs/TESTING.md`.

**Left over.** The Future column for manual dynasty leagues (needs player ages by name) was not asked for; it shows only
what the rank fallback gives. The tab-level full suite is for the PR.

## S37 — Monday Night Miracle: the stat lines you need

**User-visible effect.** In the Final Window (S36), each open matchup's card gets its stat lines, in that league's
scoring, everyone else at projection: a name line with the verb (the toggle; mid-game "3 rec 40 yds so far ·"), then
his projected-TD row ("with 1 TD  **71 rush yds**", "full game" mid-game; the nearest real row when that one is a dead end);
opened: no TD, 1, 2 TDs ("any line", "out of reach", "you lose", "you win anyway"; a kicker "**2.3 pts** (no FG; 2 XPs
are fine)", "(1 FG and 2 XPs at most)"). Three players a card, the rest behind "Show all". With stat lines the What if… table goes and the points
line reads "Down 6.0 now · up 2.3 at projection · 2 to play" (or "now and at projection"), then one "swings both" line
(once for the section when every card agrees, with "Each line has everyone else at his projection") or a "swings N W" chip each; a player's toggle is a down chevron (the card's ">" opens the lineup). WR/TE with his
QB: "His yards and TDs count for Dak Prescott too." Stats failing: points, tables stay, a note under the sub-heading.
Sunday night shows when only Best Ball or no-opponent leagues have Monday players. Guide and legend updated.

**Owner's decisions (2026-12-03).** Sleeper's week stats (already loaded, S22) plus the rest of his game shaped like his
projected stats (ESPN has no player stats; Disney's terms are K1's riskiest); rows for 0, 1, 2 TDs; the chip in wins; one
note for players at no stake. Seven user-hat rounds then shaped the layout above (collapsed row and one line under the
score were the owner's ideas), the 2× cap, the QB link for WR/TE only, and small parts left out (RB catches under 2,
rushing under 10 yds).

**What changed, and where.**
- `js/mls/week/optimalLines.js` (new, pure; not S57's `statLine.js`): `scoreLine`, `solvePlayer` (box score + t × rest of
  projection + k TDs, t ≤ 2, 300 steps; "swings" = quiet vs 2×-and-2-TDs differ; others at S36's `remainingProfiles`
  mean; a WR/TE's gain over projection goes to his QB), `phraseRows`, `windowStatLines` (`byMatchup`), `sameSwings`.
- `leagues/sync.js`: `scoring` per league (`leagueScoring` falls back to Sleeper's default). `week/thisWeek.js`:
  `cardLinesHTML`, `toggleFinalLines`/`toggleFinalPlayers`; `finalModel`'s window from counted matchups only. No new fetch.
- Follow-up "the simulator uses Sleeper's default scoring" is now easy (rescore week files with `scoreLine`); noted in
  `docs/TESTING.md`, not done.

**Tests.** `tests/unit/optimalLines.test.mjs` (PPR/half, 6-pt pass TD, TE premium, QB-WR stack, can't flip, kicker FGs,
likeliest row, RB parts, points only); `tests/mls-final-window-lines.spec.mjs` (lines in cards, opening rows, live box
score, stats failing, a seven-player night, Sunday night with a Best Ball Monday player: fails on the old rule).

**Screenshots.** Main and this branch compared here (`npm run pxdiff`): only `desktop/` and `phone/mls-league-guide.png`
change (Guide item, legend line); CI re-takes them (`update-screenshots.yml`, named in the commit message).

**Left over.** The rest of a game keeps his projected mix; the QB link is linear (no QB yardage bonuses).

## S47 — Season and Playoffs MVPs and LVPs

From the owner, 2026-11-12: "Create Playoffs MVP/LVP, Season MVP/LVP (for end of the season)." S22's week rules, run per week
and added up; grown over eleven owner rounds (hat passes on his real backup and live Sleeper data).

**User-visible effect.** From week 15 the Scoreboard header has Week | Regular season | Playoffs (| Full season from week 18).
Weeks 12 to 14 show a line saying when they open (no key, not dismissible). Each view: a strip (MVP, LVP, Rock Steady, Boom or
bust, Biggest boom); MVPs beside LVPs from 840px, then Rock Steady and Boom or bust; Steals of your drafts and Fell short
(Regular and Full season); lists for Benchings that cost you a game, Decisive starts and Early picks who missed time; Provisional /
Final pill; Export Recap. Rows read "Boomed in 8 of 13 started weeks, across 2 leagues"; a tap lists each league's weeks.
Tables show 5, then 10 more per tap; the lists under them 3, then 10.

**Rules.**
- Counted only where you started him with his game final (a bye isn't rostered; a benched or IR player never counts).
- Points added = sum over every started league-week of (his points on the verdict's scale minus the midpoint of his position's
  Bust and Boom lines): exposure counts. MVP: added > 0 and boom weeks in a quarter of the weeks; LVP: added < 0 and bust weeks
  in a quarter; both lists rank by points added. Boom or bust: a quarter of the weeks each, within 2:1 (in neither list; off
  under 8 weeks). Rock Steady: added > 0, under the MVP bar, started in half the weeks, busts in at most 15% of them.
- Playoffs: only weeks you're in a winners' bracket match (two-week rounds from `playoff_round_type`; no bracket for guillotine
  or a league without `playoff_week_start`). Full season = regular season + those weeks; Provisional until the last game.
- Decisive start: in a win, the one starter whose points above his position's midpoint beat the margin. Costly benching: a
  loss by less than the benching gave up.
- Steals: pick cost = position rank among that draft's picks (averaged over leagues); finish = points-per-game rank among
  players with at least half the weeks (min 4). Steal: 3+ spots and a finish inside top 12 QB/TE, 24 RB, 30 WR. Fell short:
  first-half picks, 3+ spots, finishing below the tier of 12 they were taken in. Keepers, auctions and dynasty drafts skipped.
  Sleeper's projections ADP is current, not preseason, so no market ADP.

**Where.** `js/mls/week/seasonRecap.js` and `draftValue.js` (pure), `seasonView.js` (fetch, model, drawing; `thisWeek.js` hands it
the app through a `host`), `getSleeperWinnersBracket` in `shared/api/sleeper.js`. Tests: `tests/unit/seasonRecap.test.mjs`,
`tests/unit/draftValue.test.mjs`, `tests/mls-season-recap.spec.mjs`. Guide item re-taken by CI (`mls-league-guide.png`, both).

**Measured on the owner's 21 leagues (week 13).** 252 matchup requests took 3.7 s, 2.1 MB; stats 6.5 MB; aggregation 50 ms; drafts
two requests a league. So no IndexedDB for matchups and no new key.

**Left over.** A mixed season (some weeks with stats, some without) isn't flagged. Full season shows from week 18: check it
against Sleeper's real season-end state after week 17 (`docs/TESTING.md`, "On a date").

## F22 — Switching leagues: only what belongs to the league changes

**Found.** The "redraw" was the tab fading and rising back in; every switch also redrew the hidden Dashboard, Settings'
lists and the Scoreboard (~3,300 elements). Measured with `npm run perf:leagues` (21 leagues, 4x CPU; performance.md).

**Owner's decisions.** (1) From recordings of a / b / c: (b) and both redraw cuts. (2) After a review as a user found
that **a view transition swallows taps** (4 quick taps on › moved 2 leagues; main too, since S16) and that a fade hinders
flipping leagues to compare, and Material's guidance (fade through; its "switching mailboxes" example): instant content
+ name roll, over fade through without a view transition. (3) A second review: the names overlapped in the roll's first
frames and quick taps piled up old names; fixed. (4) The review's suggestion, taken: the Dashboard keeps your place.
(5) A third review: the reveal scrolls only as far as needed (a card nearly in view barely moves; Sync All stays put).

**User-visible effect.** A switch you make changes the content at once; only the header's name rolls up (move 350 ms on
the fast spatial spring, fade on effects curves) and on the Dashboard the green edge moves, its card scrolled into view if
partly off screen (just enough to show it). Every tap counts. Coming back to the Dashboard returns to where you were (or to the active card if the league
changed). Phone, to the new frame: Dashboard 124 → 33 ms, Lineup 126 → 80. Reduce Motion / no View Transitions: no roll.

**What changed.**
- `viewTransition.js`: `rollText` (a copy with the old text rolls out, a fresh label rolls in; a tap removes the last
  copy). The "league" view-transition kind and its CSS are gone.
- `leagues/sync.js`: `switchActiveLeague` is synchronous. Your own switch calls `markActiveLeagueCard` and
  `revealActiveLeagueCard` (on the Dashboard) instead of `renderLeagueManager`; switches from code redraw in full.
- `render/leagueCards.js`: the active mark is out of the cards' HTML (S17's kept cards hold across switches).
- `week/thisWeek.js`: the Scoreboard is drawn only while it shows (opening it draws it, also mid-load).
- `nav.js`: leaving the Dashboard saves the first card (or section) on screen and its offset, by layout offsets (the
  tab's fade-in is shifted 8px); coming back puts it there, and scroll anchoring holds it as parts fill in.
- Tools: `league-switch.tool.mjs`, `perf-helpers.mjs`. `PERF_REF` routes on the context (a page route missed the
  service worker's requests, so it measured the working tree).

**Tests.** `tests/league-switch.spec.mjs`: per tab, only the name's animations; quick taps (fail on main); the
Dashboard's place and the revealed card; hidden tabs not redrawn; the mark; Reduce Motion. `view-transitions.spec`'s
league test expects no transition. Screenshots: identical to main (all 48). **Full check** (once, before the pull
request): check-precache OK, `node --test` 823 passed, Playwright 1382 passed, 82 skipped, 4 failed: all four
`visual.spec.mjs`'s environment guard (this container's fonts), as on main.

**Left over.** Nothing.

## M3 — Material 3: progress and loading indicators

**Asked:** the rest of M3 after M18 (toasts and motion done there): Material's linear progress indicator for long
waits with a known count, Expressive's loading indicator for the others. Values from `material3-review-3.md` (Compose
LinearProgressIndicatorTokens, LoadingIndicatorTokens).

**Owner's decisions (2026-12-05):** ask 6 as shown in a recorded mock-up: a thin green bar under Sync All, Import All
and the Simulator; the loading shape elsewhere, only after 200 ms, still under Reduce Motion. Sync All and Import All
drop their spinner (the bar is the indicator; the count stays in the label). Round 2: all eight of my review points;
round 3: the button described by its progress, then the pull request.

**Built** (`js/shared/ui/statusFeedback.js`, `css/base.css` "Loading and progress"):
- `createProgressBar` / `setProgress` / `showProgressUnder`: `role="progressbar"`, named ("Syncing your leagues",
  "Importing your leagues", "Simulating matchups"), read as "1 of 2 leagues". 4px bar and track, full corners, 4px gap
  (none at 0 or full), 4px stop dot, on the default spatial spring. Indeterminate (`max` null: a segment slides on a
  transform, no value, no dot) until the count is known: Sync All's player file and user lookup, Import All finding
  your leagues; the switch to the count snaps to 0 rather than shrinking. The Simulator's bar follows every frame but
  its ARIA value moves only per quarter (NVDA beeps on every change). Under Sync All it hangs in the grid row's margin
  in its own column (an absolute grid child needs both lines); under Import All a negative margin gives its space back.
  The button is `aria-describedby` a hidden line with the bar's name and value (pointing at the bar would read only its
  name); `endProgress` removes the bar, the line and the pointer.
- `loadingShape(size)`: seven 60-point `clip-path` polygons (polar approximations of Material's shapes; lobes deepened
  so they survive at 16px) morph on the slow spatial spring; 38px in 48px in status lines (brand green), 20px in
  buttons, 18px for the Scoreboard's refresh. **The turn is a separate transform animation on the box**: Chrome's layer
  tree showed the clip-path morph isn't composited, so with the turn inside it the shape froze on a busy page
  (Optimize All); now the turn runs on the compositor like the old arrow. Fades in after `--motion-loading-delay-ms`.
  Replaces every `.sync-spinner` (gone, with `spin` / `spin-reduced` and their `motionTokens.test.mjs` allowances).
- Fix: Import All restored `innerText`, dropping its icon (`mls-leagues.spec.mjs`; fails on main).

**Checked on the real pages** (desktop and phone, each wait held open): the bars, the shape in buttons, status lines
and the Scoreboard; the line under Import All doesn't move; Optimize All doesn't move.

**Tests:** `progress-loading.spec.mjs`: Sync All (indeterminate, then 0 → 1 of 2 leagues, placement, sizes, the gap,
removed after), Import All, the Simulator (rising, quarters only), the shape's sizes, delay and compositor layer, a
120 ms wait never drawn and a 600 ms Optimize All drawn, Reduce Motion. Updated `mls-busy-spinner`, `mds-freshness`,
`mls-trade-picks-market`. Screenshots: none change. Removed two TESTING.md follow-ups M18 had done.

**Left over.** Not tried with a real screen reader (NVDA / VoiceOver); the quarter steps are a guess at calm.

## F19 — Tooltips: shorter, and bullets where they list things

**User-visible.** The long "i" tooltips are shorter: a one-line lead, then up to four bullets where the tooltip lists
things (settings, columns, labels), or about 40 words of prose for one idea. The three longest (Waiver Wire Assistant
347 words, League Command Center 320, Scoreboard 217) end with a "More in the Guide" link that opens the matching Guide
step. Facts are unchanged (SoS 1 = easiest, the Boom and Bust lines, and so on). Draft Recap (MDS) is bullets too.

**Owner's decisions (2026-12-06).** Budget: about 40 words, or a lead line plus up to four bullets; bullets only for
lists. Long explanations go to the Guide with a link. Then: polish the wording and build without another round.

**What changed.** 74 tooltips found by opening every tab of both apps and T-Score; 22 were over 40 words and were
rewritten (static ones in `lineup/index.html` and `index.html`; built ones in `js/mls/week/thisWeek.js`, `seasonView.js`,
`trade/verdict.js`, `power/tradeLine.js`). Shared: `css/base.css` styles `.tt-lead`, `ul`/`li` and `.tt-more` (and drops F16's phone-only padding block, no longer needed);
`openGuideSection` (`js/mls/main.js`, `legend.js` `focusGuideSection`) shows the Guide at an id. Guide steps 2, 4, 5, 6,
8, 9, 10 and the Scoreboard bullet got ids; the Guide gained "Best available" (step 2) and "Top Available" and "Would
Start and upgrades" (step 8), the facts the tooltips dropped. The shared tooltip needed no JS change: a `<ul>` is read
through `aria-describedby` as one description (the "list of N" announcement is lost). The link opens on tap or click and
the tooltip stays open while focus is inside it, so a keyboard user can Tab from the (i) into it.

**Keyboard.** `tooltips.js` gained `tt-keep`: a tooltip with a "More in the Guide" link stays open while focus moves from
its (i) to the link (without it, the tooltip hid in the instant between the two and the link could not take focus; found
by `tooltips-lists.spec.mjs`). Escape on the link closes it and returns focus to the (i).

**Not changed.** The 52 tooltips of 40 words or fewer; the player-list tooltips (Power Rankings cells, trade lineup tips:
names, already stacked lines); `title=` attributes (58, the longest 28 words); when and where tooltips open; badges.

**Guide wording aligned (owner, 2026-12-06).** No fact conflicts between the Guide, legend and tooltips. Guide step 8 had
called the list "Auto-Find"; it now has Top Available (the list) and Auto-Find (the scan, with Show Top and Only
Would-Starts), as the tooltips and legend do. Step 5 says "Lock starters", as the tooltip does.

**Screenshots re-taken by CI:** `desktop/mls-league-guide.png`, `phone/mls-league-guide.png` (the Guide gained text:
Best available, Top Available, Would Start and upgrades). Compared main and this branch in one container: nothing else changed.

**Tests.** `tooltips-lists.spec.mjs`: lists stay inside their tooltip, lead + at most four bullets, no long prose, the
Draft Recap shape, the screen-reader description, the link opening the Guide step (every link names a step that exists),
and the keyboard route. Updated `mls-mvp-lvp`, `mls-root-for`.

**Left over.** Checked in screenshots at 375px (Command Center, Scoreboard, Waiver Wire); not the Draft Recap's. Not tried
with a real screen reader or on a phone.
## G1 — The Guide: a table of contents in both apps, its phone screenshot whole again

**What changed.** `js/shared/ui/guideToc.js` builds "In this guide" from each Guide's headings (`.about-project > h4`,
`.guide-step > .step-title`) the first time the Guide is shown, so a new section joins it by being written. It marks
each section with `data-guide-slug` (the heading's words; give the section the attribute to keep an address when a
heading is renamed), adds a "Back to contents" link to each step, and focuses the heading on a jump. `guideJump` is a
`data-action` in both `main.js` files. The legend's links (`focusBadgeLegend`) use it too.
Addresses are `#guide-<slug>` (pushState; the legend's replaces its entry so Back still leaves the Guide).
`getTabFromHash` reads `guide-*` as the Guide tab, each `showTab` calls `revealGuideHash`, and MLS `init.js` keeps the
hash on load. After a reload the browser restores its old scroll after the first jump, so `settleAt` repeats the jump
for 1.2 s until the user touches the page.
On phones and tablets the list shows 6 rows until "Show all N sections" (`toggleGuideToc`). A tap or reload moves focus to the
heading without the focus box (`.guide-quiet-focus`); a keyboard jump (click `detail` 0) and the legend keep it. From 600px the list is two columns and whole (no fold). The About box's `text-wrap: pretty` made its lines break early;
it is `wrap` now (both apps). Rows without
a number (About, Keyboard Shortcuts in Lineup) start at the left edge.
From 1024px the list (15rem wide) is a sticky column inside the card (the card is wider by that column; the reading column keeps
70ch) and marks the section being read (`aria-current`, IntersectionObserver); "Back to contents" is hidden there.
`.step-desc.mt-2 { margin-top: var(--space-2) }` fixes N2's gap (only Lineup's Guide uses it).
Lineup's Guide has a new section 13 "Settings" (a list of what the page holds); the legend is now 14. Draft's
Settings page holds only Backup & Reset, which section 9 covers, so it got none.
Specs: `guide-toc.spec.mjs` (every section listed, every link lands and focuses, Back to contents, reload and Back, a
bad address, the gap, the side list); `badge-legend.spec.mjs` and `medium-windows.spec.mjs` follow the new address and width.

**Visible difference.** A contents list above the Guide's first section in both apps (15 rows in Lineup, 13 in Draft),
a "Back to contents" link after each section on phones and tablets, a side list on computers, shareable section
addresses, a gap between a section's two paragraphs in Lineup's Guide, and Lineup's Settings section.

**Owner's decisions.** Plain list at the top plus a sticky side list on wide screens; "Back to contents" after each
section (no floating button); links change the address; add Settings to the Guide (Final Window stays a bullet in
section 2).

**Screenshots.** The Guide is shot in 8,000px parts (`visual.spec.mjs`, `shotInParts`): the phone Guide was cut at
16,464px by one full-page capture and is now 5 parts, all painted (checked end to end). Old `mds-empty-guide.png` and
`mls-league-guide.png` (both widths) deleted; new `-partN.png`: desktop `mds-empty-guide-part1`,
`mls-league-guide-part1..3`; phone `mds-empty-guide-part1..2`, `mls-league-guide-part1..5`. CI re-took them (round 1) and again after round 2 (six rows, no focus box). All differ because the
Guide has a contents (and Lineup's, a Settings section and the paragraph gap).

**Left over.** F19 merged first; its heading ids and my contents coexist (merged, specs pass). Draft's Guide mentions the Settings page nowhere by name.

## Q4 — Research: how accurate is the Matchup Simulator?

**What changed.** Research only, no app code: `docs/improvements/simulator.md` (the model, the backtest, the
calibration chart `simulator-calibration.svg`, published methods, ranked cards) and the backtest scripts in
`docs/improvements/simulator-backtest/` (they run the repo's own `stats.js` and `worker.js`; data from Sleeper and ESPN,
league list from the owner's backup, nothing of it committed).

**Findings.** 803 head-to-head games, the owner's 13 non-best-ball leagues, weeks 2-12 of 2026, run as at kickoff:
well calibrated (said 70-80%, won 75%; said 90%+, won 93%; Brier 0.184). Spreads are right on average; none of 12
alternatives (spread scales, S55's 40% rule, league scoring, no stack, same-game factor, skew) beat it at kickoff.
Weak spots: normal tails (3+ spreads over projection 2.65% of the time, normal says 0.13%), so 4 of 598 Monday
"99%" calls lost; no-history starters left out; Questionable counted at 100% (published: ~71% play); single-player
spreads noisy (z SD 1.2-3.9); two WRs on one stack get ρ 0.35 but measure -0.03.

**Proposed cards, by gain.** Q4a fat-tailed draws (S55's live week too); Q4b Questionable at ~71% (S55 too); Q4c
count no-history starters at projection; Q4d shrink single-player spreads (check bench-vs-starter first); Q4e
correlation as measured (S55 keeps its constant in step). Details and numbers in `simulator.md`.

**Limits.** Sleeper serves final (post-inactives) projections, so midweek runs and Questionable handling can't be
backtested; live checks use whole finished windows, not mid-quarter states.

**Left over.** None. The five cards are on the runbook (owner's request): Q4c, Q4a, Q4b in the playoffs step after Q4
merges, before S20; Q4d and Q4e in January after S20.

## Q4c — Simulator: starters with no game history count at their projection

**What changed.** One shared rule, `canSimulate(scores, { projectedMean, actualScore })` in `js/mls/sim/stats.js`: a
player counts with game history, a projection, or a result this week; with none he's left out as before. Used by
`toPlayerObjs` (starters and bench) in `sim/matchup.js`, `matchupWinChances` in `sim/winChance.js` and the waiver
candidates in `scout/waiverInsights.js`. A projected player with no history gets his projection and
`getPlayerVarianceProfile`'s 40% fallback spread, the same as the Final Window. Tests: `canSimulate` and the rookie
profile in `tests/unit/statsEngine.test.mjs` (failed on main: no shared rule existed).

**User-visible.** A lineup with a rookie, call-up or returning starter now gets credit for him in the Simulator and in
This week's chances (he showed as 0 before; Q4's backtest had a rookie QB who scored 31 simulated as nothing). The
"excluded from the simulation" toast now reads "N with no game history or projection" and only names players with
neither. Bench and waiver swaps can now suggest such a player, and compare him at his projection. A player with a
result this week but no history also counts in the Simulator now (This week's chances already did).

**Re-run** (`no-history.mjs`, owner's backup of 2026-12-07, weeks 2-12): 16 games with a no-history starter; Brier
0.2136 as the app was, 0.1996 with them at projection (Q4: 0.212 to 0.200). Nothing else changes, and the changed lines
use the same rule the script simulates.

**Left over.** None. Player lookup's "doesn't have enough game history" message and the waiver-status wording in
`sim/ui.js` (still true for players with no projection) are unchanged.

## Q4a — Simulator: fat-tailed player draws, so late-week 'sure things' are honest

**What changed.** One score shape in `sim/stats.js` (`scoreShape`, `drawScore`, `scoreCDF`, `scoreQuantile`): an
ex-Gaussian with the profile's mean and spread, `mean + sd*(a*Z + b*(E-1))`, b = `SKEW_SHARE` 0.7, clipped at the floor
as before; a mean at or under the floor keeps the normal draw. Used by `worker.js` (its own copy; `scoreShape.test.mjs`
checks they agree), Boom/Bust's model tiers, `getProbabilityBeats` (grid sum, both ways), the Final Window
(`lastWindow.js`: draws, and "Big night" as the 90th percentile) and S55's week being played (below).

**Owner's decisions.** Ex-Gaussian (over lognormal, the first choice, after the player-level check below); Boom/Bust and
bench-vs-starter on the same shape; S55's live week aligned now (option B).

**Why not lognormal** (`simulator-backtest/shapes.mjs`, owner's backup, weeks 2-12, 3,925 player-weeks). Weeks under a
quarter of projection: seen 11.5%, normal 10.4%, lognormal 3.4%, ex-Gaussian 9.1%. 2+ spreads over: 6.9 / 2.3 / 4.2 /
3.6%. Same-position "A beats B" Brier 0.2211 / 0.2237 / 0.2214. Boom/Bust
Brier 1.283 / 1.270 / 1.275. Student-t did worse. b = 0.7 picked from 0.5-0.8 on the same data.

**Before → after (app worker).** Kickoff Brier 0.1840 → 0.1842, calibration bins unchanged (chart not redrawn). Sunday
evening 0.105 → 0.105, wrong 99% calls 2 → 1. Monday 0.0411 → 0.0410, log loss 0.144 → 0.136, wrong 99% calls 4 of
598 → 0 of 578.

**S55 (`playoffStrength.js` `liveDraws`, `playoffs.js` `week.live`).** The week being played: final points fixed,
each starter still to play drawn as the Simulator draws him (canSimulate's rule, spreads from his past weeks via
`liveHistory`, only for players still to play, stacks), plus the lasting miss × share. `s55-live.mjs`: Brier better at every checkpoint (Monday 0.0420 → 0.0410, log loss 0.145 → 0.135, wrong
99% calls 3 → 1). Cap (owner's choice): each team's 3 widest spreads drawn (`LIVE_DRAWN`), the rest one normal: same
scores in `s55-live.mjs`. Chromium, CPU 4x slowed, 12 teams: ~135-155 ms a league before, ~200-300 ms during the week
(uncapped Thursday: 401), so 18 leagues +1.5-2.5 s, off the main thread. Other weeks unchanged. `getProbabilityBeats` sums 500 steps (2,000: ≤ 0.2 points different, 4x slower).

**User-visible.** Monday-night and Sunday-evening chances (Simulator, This week, Final Window, playoff odds) stop reading
99.9% when one big game can flip it; a kicker or WR can still dud. Boom/Bust from the model moves a few points (WR 15±6:
bust 10.6 → 8.5, boom 20.2 → 18); bench-vs-starter a point or so. Screenshots unchanged (fixtures show none of these).

**Tests.** `scoreShape.test.mjs` (new); pinned numbers re-taken, old ones in comments; fixtures that were just
"settled" moved off the 0.5% line.

**Left over.** New card (owner): the Simulator's player ranges as the 16th-84th percentiles of the curve (today
mean ± spread, symmetric).  Q4d (shrinking single-player spreads) is where low-spread players' fat tails both ways come from (seen:
28% of weeks under mean − 1.5 sd for players with spread under 35% of projection); "A beats B" stays a little
over-sure at 80%+ (said 86, won 81) on any shape until then.

## S59 — Clinch Watch: what has to happen for a playoff spot or a bye

From the owner, 2026-12-08 (before week 14). Proposals: https://claude.ai/artifact/RivDFgtzDvUJ2xVQn6AQfv.

**Owner's decisions.** Home: a Scoreboard section, a Dashboard card line as the way in. Byes too, one race a league.
"Points for". One pop-up when a week ends, with totals. Name: Clinch Watch.

**What's built.** In a league's last two regular-season weeks (`CLINCH_WEEKS`), after S55's run:
- `sim/playoffs.js` `track: { rid }`: playoff and bye counts split by this week's results (`out.split`).
- `sim/clinch.js` (pure): the race (spot, or bye once clinched; >99.5% / <0.5% settled), the chances, and in the last
  week (≤10 games, not median + divisions) the proof: every way the games end, seeded by record, you losing / winning
  every points-for tie → in, out, or points for. Words: the simplest sufficient results (one, "A or B loses"; two,
  "A and B both lose"), then points for. Median: three branches; the top half enumerated (`MEDIAN_ROWS`, ~15k rows a
  12-team branch, packed bits, ~30 ms), so a line can name a team's week ("loses both", "doesn't win both", your
  opponent's too); past the cap, `medianPlace` (worst / best assignments). Two weeks out: chances only.
- `week/clinchWatch.js`: the fold (`clinch` in `mls_scoreboard_folds`) under the Final Window; this week, and last
  week's recap through Tuesday. Paid first, then closest, <5% / >95% last; the order holds for the visit. Root-for: the
  games the words name, else the runs' movers (≥3 points), with live scores. Settled leagues fold to counts.
- Cards: owner's choice A of three mock-ups (https://claude.ai/artifact/Wpmvvna8RvKKQNJDWhj5xf; B read from the
  rival's side, C was a table): `cardLines`, a line per result with a condition ("Win both: yours if…"), the gaps once
  ("Points for: you lead A by 78.9, B by 144.6"); settled results left to the boxes. Final Window: `windowLine`, the same words on one line, every result
  ("Win: Bye · Lose: yours if X loses"), no boxes beside the game's own chance.
- Dashboard card line (`cardLineText`); week line "· N playoff races"; week-end pop-up (`mls_clinch_week_end`).

**Team names** (live pass): `sleeperTeamName` (metadata.team_name, else the user's name) everywhere MLS names a team
(`teamNames`, sync's `userMap`), as MDS's draft slots already did.

**Not done.** Final Window "deciding matchups first". A league synced after its season ends drops
`league.playoffs`, so it misses that week's pop-up.

**Tests.** `unit/clinch.test.mjs`, `mls-clinch-watch.spec.mjs`, one in `mls-final-window.spec.mjs`. Screenshots, re-taken by CI's update-screenshots
workflow: `mls-league-guide` parts; `mls-league-lineup`, `-scoreboard` ("vs Rival Team").

## S18 — Draft switch and page-to-page transitions

**User-visible effect.** (1) Moving between `/`, `/lineup/` and `/t-score/` (menu, logos, links, Back) fades: the old page
out, the new one in with an 8px rise (300 ms, over the page navy), header and all. Chrome 126+, Safari 18.2+; others load
as before; Reduce Motion: none. (2) Choosing another draft in Draft Strategist's header drop-down changes the screen at
once and the name rolls up, like a league switch; switches from code don't roll. (3) The tracker's Pick / Live Sync /
Reset Picks row fits 320px (its gap closes up below 352px; it was 16px too wide). (4) The new page's first picture already has its league / draft
name and Dashboard (below), at the cost of the new page appearing about 0.5 s later.

**Owner's decisions** (from a side-by-side recording): the desktop-tab fade at every width; header fades with the page;
draft switch = instant content + name roll (F22), not a fade. Ask (3) was already done by M2, and F22 had removed
S16's league fade, so the draft switch copies F22: `switchDraftProfile(id, { animate })` calls `rollText`; only the
drop-down's change action passes it.

**What changed.** The three pages' heads: an inline `<style>` with `@view-transition { navigation: auto; }` (inside
no-preference). `css/base.css`: the fade on `::view-transition-*(root)` for `html:not([data-vt])`, reusing `--vt-fade-ms`
and the S16 keyframes. `css/mds.css`: the gap. (A first version, `flex-wrap`, put the 100%-wide button on its own line at every width: CI's MDS tracker screenshots caught it.) `js/mds/state.js`/`main.js`: the roll. CACHE_NAME v2.10.59.

**Found: the opt-in must be inline.** In `css/base.css` it never started a transition in headless Chromium 158 (0 of 6
per route; "opt-in disabled"); inline: 6 of 6. Cause not found. **Not checked in a GPU-backed Chrome or Safari: please
try the pages on your phone.**

**The first picture** (you said it looked off). Chrome takes it at first render, but both apps filled in the header and
Dashboard later (MLS at `load`): the fade ended on "No Leagues" and an empty Dashboard (MDS: "No Drafts"). `index.html`
and `lineup/index.html` have a head script that, when `navigation.activation` says the visit came from another page of
the site (not a reload or first visit; motion allowed), loads the app as a render-blocking module; MLS also starts at
once (`__vtEarly`, end of `js/mls/main.js`). Cost: about 0.5 s (1 s at 4x CPU, measured with the service worker, no
data) with the old page showing; direct visits unchanged. To drop it, delete the two head scripts. T-Score's data is
network-fed, not waited for. Service worker: routes animate from the precache, offline navigation loads, a new
CACHE_NAME breaks nothing. See docs/TESTING.md, "Page changes".

**Tests.** `mds-draft-switch.spec.mjs` (own switch rolls; code switch starts nothing; Reduce Motion).
`view-transitions.spec.mjs`: `pagereveal` over `/` → `/lineup/` → `/t-score/` and back (set, animation name, null with
Reduce Motion); the first picture has its names; a direct visit isn't blocking; every tab of all three pages fits 320
and 390px. Screenshots expected identical, none re-taken; full suite not run yet. **Left over:** a real Chrome / Safari
check.

## Q4b — Simulator: a Questionable player counts at about 71% to play

From Q4's research (`simulator.md`, card 2). Builds on Q4 (merged), Q4a and Q4c.

**Owner's decisions:** Questionable 71%, Doubtful 7% (it used to be left out); the discount stops once his game has
kicked off **or** Sleeper has no projection for him (Sleeper drops an inactive player's); results show a line under the
chance plus a tag on the row, plus a Guide line; S55's playoff chances follow the same rule.

**What changed.**
- `sim/stats.js`: `PLAY_RATES` (the one constant, source in its comment: Footballguys final reports 2016-2025) and
  `playChance(status, { projected, kickedOff })`, 1 unless Q/D with a projection and a game still to come.
- `sim/worker.js`: a player's `playP` below 1 means he scores 0 in the other runs (his draw is still taken, so stacks
  line up). Every caller gets it: Simulator (`matchup.js`, starters only), This week's chances (`thisWeek.js`
  `playerInfo` -> `winChance.js`), and S55's live week (`playoffOdds.js` -> `playoffStrength.js` `liveDraws` ->
  `playoffs.js`; a Questionable player folded into the "rest" normal gets mean p*m, variance p(s^2+m^2)-(pm)^2).
- Results (`sim/ui.js`): "1 Questionable player counted at 71%" under the chance; a `Q 71%` / `D 7%` tag
  (`.sim-play-tag`) on his row; Guide legend line (`legend.js`).
- Round 2: `getProbabilityBeats` takes `playP` on either profile (plays with that chance, else 0; a 0-0 ties), so
  Lineup Insights and Waiver Insights count a Questionable bench player or free agent, and a Questionable or Doubtful
  starter, at their chances. The weakest starter is picked by mean x chance. Doubtful bench/free agents stay left out.
- Doubtful with no projection, or Out/IR/etc., stay left out as before. The Final Window is unchanged: it only covers
  players already live, who are settled.

**What users see.** Wednesday to Sunday morning a matchup with a Questionable starter shows a lower chance than before
(by roughly 29% of what he adds), and the card says which players were counted and at what rate. Once his game starts
the tag and line go and he counts in full.

**Tests.** `unit/playChance.test.mjs` (rates, kicked off / no projection / no status, worker lowers the chance about as
expected, S55 draws), a spec in `mls-sim.spec.mjs` (fixture Questionable starter shows the line and tag). Screenshots
(the Guide's badge legend gained a row, so what follows moves), compared main vs branch in this container, to be
re-taken by CI: `desktop/mls-league-guide-part3.png`, `phone/mls-league-guide-part4.png`, `phone/mls-league-guide-part5.png`.

**Left over.** Rates are league-wide
averages, not per player or per practice report (out of scope). The full suite hasn't been run (owner asks for the PR).

## F24 — A Lineup Strategist page left open moves to the new NFL week

From `docs/TESTING.md`'s Open follow-ups (N2; line removed). A `/lineup/` left open across Monday night kept last week's
NFL week, kickoffs, locks and byes, and the starter alert (N2) had no window to check, until a reload.

**Owner's choices (asked first).** (1) When: the page coming back into view after being hidden an hour or more; no timers
while away. (2) When the week has moved: switch as a reload would. (3) Something in progress waits until you're done.

**User-visible effect.** Come back to a Lineup Strategist tab left open since last week (hidden 1 hour or more) and, if
Sleeper's week has moved, the page shows the new week as a reload would: week, kickoffs, byes, locks cleared, the visible
tab redrawn, the alert's next window planned. Same week: nothing changes. A trade open on the Scout tab or a Simulator
run in progress holds the switch; it applies after you leave the trade (next tap) or the run's animation ends.

**What changed.**
- `js/mls/week/weekWatch.js` (new, `initWeekWatch()` from `init.js` after `refreshCurrentNflWeek` is scheduled):
  `visibilitychange` records when the page was hidden; on return after `AWAY_MS` (1 h) it calls `getNflState()` once;
  only if `week`, season or the recap week (`recapWeekOf`, from `display_week`) differs from `State` does it call `refreshCurrentNflWeek(answer)`, passing its answer so Sleeper is asked once (so "what a new week clears" is
  exactly what a load clears: out of scope, unchanged). A held switch is retried 0.4 s after the next click, on the next
  return to the page, or every 1 s while a Simulator run is under way (`isSimulationRunning`, `sim/ui.js`: from the run's
  start until its result or error, worker included).
- A failed or non-ok Sleeper answer is silent; the next return tries again.
- `state.js` `refreshGameTimes`: when the kickoffs just loaded are for a different week than the last ones, it calls
  `planStarterAlerts()` (nothing else did, so the alert waited up to 6 h). Not on a first load or same-week refresh, which
  would re-run a due check. The alert's "No games left this week" line no longer says to reload.
- `sw.js`: the file precached, `CACHE_NAME` v2.10.62 (main was v2.10.61). CHANGELOG line under Lineup Strategist.
- Tests: `tests/mls-week-watch.spec.mjs` (fake clock via `page.clock`): hidden 20 h then visible shows week 3 (one
  check plus a load's read); the alert's line moves from "No games left" to "Next check"; same week: one look, DOM mutation observer sees zero redraws; under an hour: no request;
  Sleeper 503: stays on its week; trade open: held, applied after leaving the tab and tapping. The switch spec also checks that a lock is cleared.

**Why the recap week counts (checked with the owner).** On Tuesday Sleeper's Match tab shows the finished week and Team the
new one: `week` has moved, `display_week` hasn't (S34 round 3 measured transactions, not `week`). Comparing only `week`
would leave a page that switched on Tuesday on last week's recap after Wednesday's move; the Tuesday-then-Wednesday spec
covers it. Live check Thu 12/10: both 14.

**Left over.** A trade counts as in progress only while the Scout tab is showing (the switch doesn't touch the trade UI, so
nothing is lost elsewhere). A laptop that sleeps without the tab being marked hidden isn't noticed (would need a timer).
Ran check-precache, `node --test`, `mls-week-watch`, `mls-starter-alert`, `mls-early-games`, `mls-sim*` (62 passed). Full
suite not run (owner asks for the PR). No screenshots change.

## F34 — The Dashboard: tap anywhere on a league's header to open it

Owner, 2026-12-11: "the click area got small." S51 moved the second line out of the name button (it holds the direction
badge, a button), and set the button to `align-self: flex-start`, so only the name's own words switched the league.

**Decisions (owner, this card):** (1) area = the whole header: the name row, second line and the space beside them
(not the status row, odds, early-game line or Best Available); (2) pointer and touch only: keyboard and screen readers
keep one button per card, the name; no new tab stop; (3) a subtle hover tint across the area on desktop.

**What changed:** `js/mls/render/leagueCards.js`: `data-action="switchActiveLeague"` moved from `.mls-lc-meta` to
`.mls-lc-titles` (the flex:1 box beside the chevron). `delegate()` takes the closest action, so the chevron, the
direction badge, Edit mode's controls (outside that box) and the name button keep their own. `css/mls.css`:
`.mls-lc-titles` gets `cursor: pointer` and, under `(hover: hover)`, a 6% white state layer (motion tokens).
Spec in `tests/mls-league-cards.spec.mjs` (failed on main: a click right of a short name did nothing).

**User-visible:** a tap or click on the empty space beside a league's name or second line opens that league, as before
S51; on a mouse the area tints on hover. Layout and screenshots are unchanged (hover isn't in the baselines).

**Checked:** precache, `node --test`, the full suite (1493 passed; the 4 `visual.spec` tests stop on the cloud-font
message, so CI compares the screenshots; layout is unchanged). `CACHE_NAME` v2.10.64.

## F33 — Who to drop: players your rankings leave out come first

**Cause (reproduced from the owner's 2026-12-11 backup, by running `rankDroppable` on each league's own sets).** Not a
position, name or bye-protection problem: no 'UNK' positions, no spelling mismatches (suffix-insensitive), none
protected by the bye rule. An unranked player got the full 50 rankings points, the same as a player ranked 1.6x past
the starter line, so he tied with deep ranked players and lost on depth, Power Rankings or upside. E.g. Fantasy
Leftovers: Kendre Miller (RB, unranked) 72, behind ranked Darnell Washington 85, Oronde Gadsden 74, Brian Thomas Jr. 73.

**Owner's decisions.** (1) Unranked goes ahead of every ranked player at his position. (2) Among unranked: nothing keeps
him first, then a dynasty rookie, then trending adds, then a Weekly breakout (so rookies in redraft keep nobody).
(3) Auto-Find still lists only ranked free agents (unchanged).

**Changed.** `js/mls/scout/droppable.js`: after scoring, an unranked player (in neither set, with a team, not a
breakout) is lifted to the top ranked score at his position and ordered by `keepTier`; the one rule, so Roster
badges, the sheet and Auto-Find's Whole Roster candidate agree. Best Available doesn't use the drop order (it takes
the weakest by rank, so unranked players are already its candidate) and needed no change. The sheet's "How it's ordered" note
says it. Weights for ranked players untouched. Tests: two F33 cases in `tests/unit/droppable.test.mjs` (failed on main).

**User-visible.** An unranked player on your team is the Drop 1 of his position instead of tying behind a deep ranked
one; Auto-Find's candidate at that position is him too. No screenshot changes. CACHE_NAME 2.10.63.

**Left over.** A player with no NFL team keeps his old scoring; not lifted. Possible card: Best Available names the same
player as Drop 1 (needs `dropPicksFor` to score any league from its own sets, not just the active one).

## A3 — Umami: Tool events on the Dashboard's four ways to add a league

**What changed.** `lineup/index.html`: `data-umami-event="Tool"` with `data-umami-event-tool` = `sync-league` (Sync
Sleeper, `#mainSyncBtn`), `create-manual` (Create Manual), `import-all` (`#importAllLeaguesBtn`) and `import-draft`
(the hand-off banner's Import as New League). Static, no other attribute. Spec: the four names in the Lineup test, plus
a test that after a sync no Umami attribute value contains the fixture's username, league IDs or league name and the
Username and League ID inputs carry none. `organization.md`'s `Tool` list and the README's privacy line name them
(A2's list above: sync-all, optimize-all, ... export-lineup now also has these four). The Guides' "main buttons (such as
Sync, Optimize or Export)" already covers them, so no Guide or CHANGELOG change. `CACHE_NAME` 2.10.63.

**Privacy check** (grep of both apps and T-Score). Every property sent: `Tab`: `tab` (fixed names), `where`
(drawer/rail); `Tool`: `tool` (fixed names); `Section`: `section` (fixed names); `Ko-fi`, `Share`, `Maybe later`,
`Chipped in`: `where` (header/drawer/guide/foot, or `ask-final`/`thanks`, from a two-value literal in `supportAsk.js`);
`umami.track('Ask shown', {where})` the same; `Shared link opened`: `page` = `location.pathname` (`/`, `/lineup/`,
`/t-score/`). None is built from a variable that can hold a username, league ID or league name. The Username and League
ID inputs have no Umami attribute (tested). Recorded URLs: `analytics.js` sets `data-exclude-search` and
`data-exclude-hash`, and the apps keep neither in the address (hash is only a tab id or Guide section). Nothing to fix.

**Draft Strategist (owner, follow-up).** `index.html`: Sync Sleeper Draft = `sync-draft`, Create Manual Draft =
`create-manual-draft` (MDS has no import-all; Send to Lineup Strategist and Import Backup left untagged). `CACHE_NAME` 2.10.64.

**User-visible.** None on screen; Umami now shows how people add leagues and drafts.

**Owner-device fallback (owner, follow-up).** `js/shared/analytics.js`: when the Username field changes to `BTrerise`
(compared by SHA-256 of the lowercased name; the name isn't in the source) or Draft Strategist's remembered username is it,
the device gets the existing "Don't count this device" opt-out and a toast. Umami's `data-before-send` hook
(`__mdsUmamiBeforeSend`) also makes any opt-out stop events at once on the current page. No Guide change: other visitors
never see it. Tests: `analytics.test.mjs`, `analytics.spec.mjs`. `CACHE_NAME` 2.10.65. Not covered: Lineup Strategist
devices that synced before this shipped and never retype the name (open the field once, or use `?nocount=1`).

**CI flake fixed.** `mls-starter-alert.spec` ("not again after a reload") failed on CI and on main about 1 run in 6:
the check could run before Sleeper's NFL week loaded, saving "already alerted" under `null-null`, so the same alert came
twice after a reload. `runStarterAlertCheck` (`starterAlert.js`) now waits for the week (the planner retries in a minute);
the spec passed 144/144 over 12 repeats. `CACHE_NAME` 2.10.66.

**Left over.** Screenshots unchanged. Full suite run before the PR: only the
4 `visual.spec.mjs` cloud-font failures (CI re-checks).

## W6 — CI: four parallel shards, and the starter-alert reload race pinned by a test

**Owner's decisions (2026-12-12).** 4 shards (offered 3, 4 or 5; 3 would land right at 12 minutes with no room). The
required status keeps its name, `check`, as a final job that waits for the shards, so branch protection is unchanged.

**CI (`.github/workflows/check.yml`).** Three jobs: `changes` (W1's docs-only test, moved as is), `playwright` (matrix
of 4, `--shard=N/4`, `fail-fast: false`; shard 1 also runs check-precache and `node --test`; each uploads
`playwright-results-shard-N` on failure; 25-minute limit) and `check` (`if: always()`; passes when every shard passed,
or when the pull request is docs-only and the shards were skipped; fails if `changes` failed). `update-screenshots.yml`
is separate and unchanged. Layout described in docs/TESTING.md, "The checks".

**Measured** (main's push run of 2026-12-11, list reporter's times): 1,509 tests, 61 test-minutes, 30.7 minutes on one
job's 2 workers (job ~32 min). No single spec dominates (the slowest, `mls-lineup-needs`, is 2.1 test-minutes).
Shards as `--list --shard` splits them: 8.6, 7.7, 7.6 and 6.3 minutes of tests, plus about 1 minute of setup each, so
about 10 minutes expected. **Real:** the pull request's checks took **11 m 48 s** (slowest shard about 11.5 min),
down from about 32.

**Starter-alert flake.** Already fixed on main by A3 (`runStarterAlertCheck` waits for the NFL week). Cause: after a
reload the kickoffs come back from storage (F29) before Sleeper's week, so the check on load could run with no week and
save "already named" under `null-null`; the test's next check then named the same problems again. It didn't reproduce
here at random (50/50 with and without A3's guard), so a new test pins it: "not again after a reload whose check runs
before the NFL week has loaded" holds `/v1/state/nfl` until the load check is done. Without A3's guard it fails 6/6,
with exactly the old symptom; with it, it and the original test passed 100/100 (`--repeat-each=25`, 4 workers).

**Docs.** TESTING.md: CI layout, the artifact download pattern, both follow-ups (flaky test, CI time) and the stale
"Settings page" wish (S45 built it) removed. No app file changed, so no `CACHE_NAME` bump (as W1 to W3).

**Left over.** If a shard creeps well past 12 minutes later on, add a fifth.

## Q2 — Research: are API calls as efficient as they can be?

**Asked:** every network call the three pages make, when and how often, and what's duplicated, sequential, uncached or
fetched more often than it changes (F25 / F26 had done Sync All). Research only: no app code changed.

**Where:** [`network.md`](network.md): the call table (endpoint, who asks, count per step, size, where it's kept, how
fresh it needs to be), what's wasted, and six proposed cards ranked by saving for effort. New opt-in tool
`tests/tools/network.tool.mjs` (`cd tests && npm run network`, TESTING.md's opt-in tools): every request per step on
the fixtures, with the module that asked; output in `tests/tools/.network/` (git-ignored).

**Main findings:** Draft Strategist's live sync asks for the pick list every 3 s with no pause when hidden, no stop when
the draft completes and no in-flight guard (1,200 requests an hour). Finished weeks are fetched again every visit: the
Roster tab's past trade asks for every week's transactions (14 at week 14), the load asks for last week's for every
league (20 of 40 with 20 leagues), playoff odds and the season view re-fetch finished matchups. This week's projections
come down up to six times a visit (four modules, each its own copy). The service worker revalidates every site file on
every load (165 on `/lineup/`, each a 304). PapaParse comes from cdnjs, outside the service worker.

**Proposed cards (in network.md's order):** live-sync limits; finished weeks in IndexedDB; one shared projections copy;
cache-first for precached files; self-hosted PapaParse; T-Score sheets refetch window (asks the owner: T3 chose every
visit).

**Left over:** sizes for Sleeper's league endpoints, projections, MathJax and the proxies weren't measured (this
container's network policy refuses those hosts); F26's curl numbers are used where it took them. No served app file
changed, so no `CACHE_NAME` bump (as W1 to W3, W6).

## Q4f — Simulator: player ranges as the 16th–84th percentiles

From the owner during Q4a ("Left over: New card"). Builds on Q4a (merged).

**Where ranges show.** Only two places: the Simulator's starter rows (both teams) and Look Up a Specific Player, both
reading `floor`/`ceiling` from `getPlayerVarianceProfile`. No team point range shows anywhere (the Simulator shows win
chances; the Final Window's low/high are the 10th/90th percentiles of matchups won, already from the runs).

**Owner's decisions (2026-12-12).** 16th–84th (over 10th–90th). Team totals left as they are (nothing to change). Mid-game:
the low end is his 16th percentile, so it can sit a little above his points so far (never under); this supersedes
S21's "the range starts exactly at his points so far".

**What changed.** `sim/stats.js` `playerRange(profile)` beside `scoreQuantile`: the `RANGE_LOW` / `RANGE_HIGH`
quantiles (P(Z ≤ −1) and 1 − that, so a normal curve gives exactly mean ± spread) of `scoreShape`, closed form.
`getPlayerVarianceProfile` uses it for `floor`/`ceiling`, normal and mid-game alike (mid-game: the curve of his final
score with `floorAt` his points so far, so the low end can sit above what he has, never under). The normal fallback
(mean at or under the floor) stays symmetric; a fixed score is its own range. Simulator "i" tooltip: "Each player's
range is where 2 weeks in 3 land" (trimmed to stay at 40 words, F19).

**User-visible.** Ranges move inward by a few tenths at each end (15 ± 6: 9–21 → 9.31–20.57; median week 14.5, so the
range reaches further above it than below). A player clipped hard at 0 loses more off the top (5.75 ± 9.81: 0–15.56 →
0–14.85). A mid-game player's range no longer always starts at his points so far (S21) when little of his game is left.
Win chances, Boom/Bust and everything else unchanged. Screenshots unchanged (no fixture shows a Simulator run).

**Tests.** `scoreShape.test.mjs` `playerRange` (normal symmetric, within Monte Carlo error of simulated percentiles,
the mid-game floor); `statsEngine.test.mjs` pins and exports; `mls-sim.spec.mjs` range text (old values in a comment).

**Left over.** The Guide's Simulator step doesn't say what the range is (left alone to keep its screenshots identical).

## S41 — The Lineup tab for a past week (read-only)

Branch `claude/project-thread-iqr9o5`, from main at 22c9ee4. `CACHE_NAME` v2.10.74.

**User-visible effect.** Past weeks' Scoreboard tiles (and Biggest win / Worst loss) open that league's Lineup tab for
that week: "‹ Week 6 · final ›", "Back to week 14", the result, "Best possible: 132.0 · 14.0 left on the bench", then
Starters (Sleeper's slots, points, box score) and Bench, 720px wide at most, read-only. "‹ Last week" in this week's
strip (Sleeper leagues, from week 2) gets there too. Leaving the tab or "Back" returns to this week.

**Owner's decisions.** Sleeper's lineup with points, no optimizer comparison. Round 4 (my user pass, all five picked): a
text link, not a bare ‹ beside the strip; 720px; "As Sleeper had it · read-only"; Best possible; "—" for an unknown
empty slot. Round 5 (scope he added: only his QB showed on opening the tab): the folded Weekly card is one 48px line,
Lineup settings open from a gear (`toggleLineupSettings`), "Matches Sleeper" moved into the needs box's title, phones
show Copy/PNG as icons; first row 586px → 485px at 375px. Rounds 6–8: the link sits inside the strip's frame at the
start of its last line (left: where people look to go back, clear of the Scoreboard chevron), the status / who's-left
line right-aligned; "✓ Matches Sleeper" is a second line under the needs title, chevron centered at the right.

**Where.** `js/mls/week/pastLineup.js` (new). `week/thisWeek.js`: `loadLeagueWeek` (the Scoreboard's `otherWeeks` cache,
else one league's matchups) and `pastWeekModel` (from `leagueResult`; Best possible is `bestBallLineup` in the
league's slots); `renderMatchupStrip` syncs the link (the tab can draw before Sleeper's week is known). Strip layout:
`.mls-lineup-weekbar` (link absolute), `.mls-strip-room` and `:has()` rules pick the line that makes room. No new key.

**Auto-subs (F32 leftover).** A past week's named sub shows AUTO-SUB and counts as on the Scoreboard. **This week's
row** still shows Sleeper's 0.0; counting it once he's ruled out is S32's area.

**Tests.** `tests/mls-past-lineup.spec.mjs`; `mls-this-week` (past tiles are buttons); kickoff specs use the gear.

**Screenshots** re-taken on CI in 87cfbf8 (main and branch rendered here; the other 45 match): `mls-league-lineup.png` (both
widths), `desktop/mls-league-guide-part1-3`, `phone/mls-league-guide-part1-5` (the Guide's Scoreboard line).

**Left over.** This week's auto-sub row. The Scoreboard resets to this week when a tile opens the Lineup tab (S28).

## S39 — Share your whole roster

From the owner, 2026-11-08: share a whole roster for trade talk and league chats (open follow-up "An Export for the
Roster tab" in `docs/TESTING.md`, removed).

**User-visible.** Roster tab: a **Share roster** button left of "Badges" (hidden with no roster). It opens the shared
sheet, which draws the image straight away and shows it, with **Share image** and **Share text**. Image: a 480px card like
Export Lineup's (M17's same-on-every-device options), league name and count, a "QB · 1" divider per position (QB, RB, WR,
TE, K, DEF, then others), each player with position badge, name, injury, IR and TAXI badges, team and bye. Text: one line
per player, `Justin Jefferson, MIN, bye 6, Q` (then IR or taxi). Within a position: your ROS order, else by name.

**Owner's choices (2026-12-12, all as suggested).** (1) Positions with team, bye and injury, taxi and IR marked; your
ranks off by default, a "Show my ranks" switch (only with ROS rankings loaded) adds position rank and tier (`WR2 T1`,
`UR`). (2) The Export Lineup look, with a footer (owner, later the same day): the logo, "My Lineup Strategist" and
mydraftstrategist.com/lineup on the image, and "Shared from My Lineup Strategist: <link with ?ref=share>" ending the text.
html2canvas 1.4.1 drops an SVG `<img>`, so the logo is turned into a PNG before drawing.
**Round 2 (owner picked 3 of 4 suggestions):** the league's format under its name on the image and in the text's first line
("Fixture League (Redraft 1QB PPR)"); a sentence in the Guide's step 11, Exporting & Sharing; space above the preview.
Not picked: player ages in dynasty leagues (would need sync to store age). (3) Your roster only: other teams' players have no team or injury
stored (sync keeps only `globalRosterMap` / `globalPosMap`), so "their roster" from Power Rankings is a follow-up card.

**How.** `js/mls/render/rosterShare.js`. K5 isn't merged, so the file share is here: the sheet draws first, then
`navigator.share({ files })` runs inside the tap; without `canShare({ files })` it saves the PNG ("Save image"); text
uses `navigator.share({ text })`, else the clipboard ("Copy text", "Copied!" flashed on the button, since toasts wait
for the sheet to close). The sheet's buttons get their own listeners (outside `delegate()`'s containers, as the Drop
sheet). Umami: `Share` with where=roster on the button. If html2canvas can't load, the sheet says so and text still works.
**M9** (Share split button) isn't merged: when it is, make Share roster one of its items.

**Tests.** `tests/mls-share-roster.spec.mjs`: the fixture's text, the image drawn (960px wide), the file and the text
shared with `navigator.share` stubbed, save and copy with it absent, ranks switch, drawing failure, no button without a
roster.

**Screenshots** re-taken on CI in 10b8077: `mls-league-roster.png` both widths (the button makes the link row 12px taller);
`desktop/mls-league-guide-part2.png`, `desktop/mls-league-guide-part3.png`, `phone/mls-league-guide-part4.png`,
`phone/mls-league-guide-part5.png` (the Guide's new sentence).

The button is 40px tall so its 48px tap area stays clear of Sync above (`touch-targets.spec.mjs`).

**Left over.** Another team's roster from Power Rankings (needs their players' team and injury at sync).

## U3 — Research: a player card (tap a name for stats)

From the owner, 2026-11-08: tap a player's name for a card with his stats. Research only; no app code.

**Where.** [`player-card.md`](player-card.md): mock-up (`player-card/card-375.png`, `card-375-full.png`, `card-1280.png`,
fixture Ja'Marr Chase in the real sheet), every field's source, cost, freshness and terms, every place a name shows,
Draft Strategist's needs, and a three-phase plan.

**Findings (checked live 2026-12-13).**
- Sleeper's per-player endpoint `api.sleeper.com/stats/nfl/player/<id>?season=<y>&grouping=week` returns his whole
  season by week (opponent, date, snaps, every stat key) in 12 KB, 2.6 KB gzipped, any origin. It replaces S57's planned
  17 x 500 KB season log; no Pages Function needed.
- League points for any week: Sleeper's stat keys match `scoring_settings`; S37's `scoreLine` scores them. Default PPR on
  week 13's raw stats matched `pts_ppr` for 256 of 256 offensive players, so S57's "standard scoring" fallback can go.
- ESPN athlete JSON works but Disney's terms bar it, and many Sleeper players have no `espn_id`. Rejected.
- Sleeper's injury notes are one-word labels and `practice_participation` is almost never set; there's no news endpoint.

**Cards** (U3a–U3c): P1 the card from data the app has, folding in S32's details and S57's stat sheet
(~15k); P2 game log, bars, season totals, league points (~12k); P3 Draft Strategist's card (~10k).

**Owner's decisions.** 2026-12-12: all three phases go on the runbook, P1 first (as recommended). On the runbook as U3a, U3b and U3c (phase 14).

## S60 — Manual leagues: a W-L tracker

**Owner's ask (2026-12-11):** "W-L Tracker for Manual Leagues."

**Owner's decisions (2026-12-12, all six as recommended, from 375px sketches):** (1) enter this week's result on the
Scoreboard once the week is Final (Won / Lost / Tied), and any week in a Results grid on the Dashboard under League type;
(2) the result alone, no points or opponent; (3) the record alone, no typed place; (4) a "Playoffs from" pick (week 15 by
default, or None), playoff weeks dashed and not counted; (5) the record counts everywhere a Sleeper league's does;
(6) manual leagues get $ Paid (Edit and Settings) so the paid / free split counts them.

**What changed.** `league.manualResults = { season: { week: 'W'|'L'|'T' } }` and `league.playoffWeekStart` on the league
object (no new key; Backup carries `mls_leagues`). `league.record` is worked out from them in `seasonRecord`'s shape with
`manual: true` and null points and standings, so the readers work unchanged; it's recomputed before each draw (card,
Roster tab, Scoreboard), so another season's or a stale one never shows. Pure rules in `js/mls/leagues/manualRecord.js`
(unit-testable), saving and the grid in `manualResults.js`. Scoreboard (`thisWeek.js`): `buildModel` adds `manual` /
`entered`; entered results count in `summarize` as decided matchups (and the paid / format / direction splits); a
`manualTileHTML` tile after the Sleeper ones; before Final the old note says to come back then. Roster tab: no PF / PA
for a manual record. Competing suggestion (`competingSuggestion`): a manual record has no points for, so the record alone
moves it one step (winning stands in for "winning and PF top half"); the wording leaves out the PF rank. Guide step 1's
Manual Leagues line names Results.

**Round 2 (owner's user pass, picked 1–4):** a manual league's card always has its record as a link to Results ("Enter
results" before any); the Scoreboard tile has "Past weeks"; both open the folded Requirements card (`openSetupFold`),
scroll to the grid and focus this week's cell. The grid is nine across from 840px, and weeks after this one are dimmed.
Not picked: a W / L / T picker instead of the tap cycle.

**Tests.** `tests/unit/manualRecord.test.mjs` (a tie, a missing week, playoff weeks, seasons, the tap cycle, Competing);
`tests/mls-manual-record.spec.mjs` (the grid's three results on the card and Roster tab, playoff weeks, reload; the
Scoreboard's tile before and after Final, Record, paid split, clearing, Past weeks; the links and the folded card,
dimmed weeks, nine across; Backup round trip). `mls-league-record.spec`, `mls-league-cards.spec`: a manual card now reads "Enter results".

**Screenshots (CI re-takes them at PR time).** `desktop/mls-league-guide-part1..3.png`, `phone/mls-league-guide-part1..5.png`:
the Guide's Manual Leagues line grows by a sentence, which moves everything below it. Nothing else changes (main and this
branch compared in one container); the Results grid and the Scoreboard tile only show for manual leagues.

**Left over.** A manual-only user (no Sleeper league) still gets "Sync a Sleeper league" on the Scoreboard, so enters
results in the grid only. The Export Recap image counts entered results in its Record but has no tile for them.

## Q1 — Kickoff times and game states without ESPN as the first source

Research in [`kickoffs.md`](kickoffs.md) (comparison table, the 2026-12-13 live log, the nflverse CC BY 4.0 license).

**What changed.** Sleeper's `/scores/nfl/regular/{season}/{week}` is now asked first for kickoff, state, quarter and clock;
**ESPN is gone** (owner, Dec 14: Disney, no commercial licence; the site has <100 users and charges nothing; Sleeper's API is
open). `js/mls/scores.js` (parser, `fetchSleeperScores`), `refreshGameTimes` in `js/mls/state.js` and This week's other-week
scoreboard in `week/thisWeek.js` ask only Sleeper; `parseEspnScoreboard` is deleted and `ESPN_TEAM_ALIASES` is now
`TEAM_CODE_ALIASES`. The parser follows the
live log: over only on `is_over` or quarter `F`/`F/OT` (not "complete"), overtime is period 5 with a 0:00 clock unknown,
a missing clock is half left, team codes aliased. Tests: `unit/sleeperScores.test.mjs`, `mls-sleeper-scores.spec.mjs`;
`helpers.mjs` refuses `/scores` (404) unless a spec serves it, and `routeScoreboard()` serves a spec's ESPN-shaped board as
Sleeper's scores, so 19 specs changed one line each and no scenario did. CHANGELOG line under Lineup Strategist.

**User-visible effect.** None while Sleeper's scores answer; when they don't, kickoffs are unknown for the visit (the saved ones stay).

**Owner's decisions.** Dec 11: research and the Sleeper-first plan approved. Dec 13: the live log
(`q1d-live-log-2026-12-13.jsonl.gz`, `scripts/log-live-game.mjs`) showed Sleeper's clock within 15 s of ESPN's 76% of the
time and no failed fetch in 10 games, one in overtime; "yes, proceed" to Q1a-Q1c.

**Deviations (owner to confirm).** (1) No Pages Function: the browser calls Sleeper directly (CORS-open, 10 s edge cache),
as the app does for every other Sleeper call (the owner accepted this). (2) Q1c, the offline nflverse schedule, was built and dropped: it changed
what six specs see offline, and a table that can't see flex moves could lock a player at the wrong time. Code is not kept.

**Left over.** Terms stay gray (`/scores` is undocumented, like ESPN's). Not seen live: a postseason game, a postponement,
a weather delay. Real NFL playoffs (Sleeper's `post` feed) are not covered, by the owner's call: fantasy seasons end in week 17 or 18. Possible
cards: the Simulator's clock-less overtime reads half left; the Q1c schedule with a "scheduled" label if wanted.

## H1 — Research: player headshots, a backup plan and the legal side

From the owner's notes of 2026-11-12: "Research Headshot backup plan / legal issues." Research only; no app code.

**Where.** [`headshots.md`](headshots.md): who owns the photos and the likenesses (with sources), Sleeper's terms
and an email to send them, other photo sources and their ids, what a takedown or a sudden block would look like, and
four options.

**Findings (checked 2026-12-14).**
- Hotlinking keeps no copy on the site; the Ninth Circuit's server test (*Hunley v. Instagram*, 2023) says that isn't
  a display. A New York court disagreed in 2018 (settled, not binding).
- Likeness: the NFLPA licenses six or more players as a group, fantasy games included. Names and stats in fantasy are
  protected (*C.B.C. v. MLBAM*, 8th Cir. 2007); photos aren't covered by that. No case against a free fan tool found.
- Sleeper's docs document avatar URLs on sleepercdn.com but not player photos; still no CDN terms. Its terms page
  (support.sleeper.app) and nflpa.com aren't reachable from the cloud session.
- No clean fallback: ESPN's photos sit under Disney's stricter terms, and Sleeper's map has `espn_id` for only 57 of
  the top 200 fantasy players (`sportradar_id` and `fantasy_data_id` are near-complete; licensed sources are paid).
- On a block, every row's photo fails and retries on each redraw; initials show, nothing breaks.

**Recommended:** A, keep hotlinking Sleeper, add a guard that stops requesting photos for the visit after ~8 errors
with no successful load (~3k card), and send Sleeper the email (covers K1's tip-jar question too). D (team-colored
initials) stays ready if Sleeper says no.

**Owner's decision.** 2026-12-13: A, as recommended. Follow-up, not now: send Sleeper the email in `headshots.md`
section 2 once the site has about 100 regular users (owner, 2026-12-13: not worth it below that).

**Proposed card H1a: stop asking for photos after a block (~3k).** Both apps count headshot loads and errors for the
visit (in memory, no storage key); after 8 errors with no successful load, render no `<img>` until the next visit, so
circles show initials with no requests. One missing photo never trips it. Shared counter for `js/mds/headshots.js` and
`js/mls/lineup/headshots.js`; unit test for the rule, a spec that blocks `sleepercdn.com` and counts requests. No
visual change. Don't strip the referrer or proxy photos to get round a block. If Sleeper says no: option D
(team-colored initials, ~6k) or C (off by default).

## S62 — Playoff weeks: Playoffs, Consolation, Bye and Season over (audit and card)

Owner's question (2026-12-14): should the Dashboard and Scoreboard put playoff matchups first, or at least set them
apart? Audit of main at 2113a4f, read-only, with Sleeper's live data for his 21 leagues.

**What the app does today in a playoff week (Sleeper leagues).** All 21 of his leagues start playoffs in week 15, so week
14 is the last regular week. In playoff weeks Sleeper gives `matchup_id`s to winners' bracket games, the 3rd/5th-place
games and the losers' bracket (consolation or toilet bowl); a team on a bye or out of both brackets has none (checked on
his 2025 league 1258146506532196352, weeks 15–17). So:
- Scoreboard tiles: a consolation game looks and sorts exactly like a title game; both count in the week's record, its
  paid/free and redraft/dynasty splits, Biggest win, the Export Recap image and the support ask.
- A bye and "season over" are both `nomatch`: one note, "No matchup this week: …".
- Median line ("Median: W (4th of 12)") still shows, though Sleeper plays no median game in the playoffs.
- Who to root for still counts your starters in leagues where your season is over or you're on a bye.
- Dashboard: lineup to-dos and "needs you" counts include those leagues too; the cards stay in your league order.
- Fine already: playoff chances and Clinch Watch stop with the regular season; S47's Playoffs view reads the winners'
  bracket (`getSleeperWinnersBracket`, `seasonRecap.playoffWeeks`), though it counts 3rd/5th-place games as playoff
  weeks; manual leagues use S60's "Playoffs from" week.

**Owner's call (2026-12-14):** build all of S62 now, in two PRs: the Scoreboard first (merged before week 15's
Thursday game), the Dashboard second. Who to root for as sketched (project files `playoffs/sketch-scoreboard-375.png`).

**Part 1, Scoreboard (built).** `week/playoffStatus.js` (pure: title / place / consolation / bye / out from the two
brackets) and `week/playoffBrackets.js` (fetched with the week's matchups from `playoff_week_start` on, in memory,
10 minutes; sync now saves `playoffStart` / `playoffRoundType`, older syncs read them once per visit from week 10).
Tiles get a chip (round name green; Consolation / 3rd place grey) and a Consolation group below; the record, its
splits, Biggest win and Still in play count title (and regular-season) games, "Playoffs" when all are title games;
consolation gets its own split chip and summary part; no median line; "Playoff bye this week" / "Season over" notes;
Who to root for skips bye and season-over leagues, consolation counts × 0.5 (`CONSOLATION_WEIGHT`). A game Sleeper
pairs while the brackets say bye/out counts as consolation; a bracket game Sleeper hasn't paired stays "No matchup".
Tests: `unit/playoffStatus.test.mjs` (his 2025 brackets), `mls-playoff-weeks.spec.mjs`, a root-for weight test; a
default `[]` bracket fixture in helpers. Guide legend line (screenshots re-taken by CI).

**Part 2, Dashboard (built, second PR).** Cards get the same chip (status row, first) for the lineup week
(`State.currentNflWeek`; `renderLeagueCards` loads every Sleeper league's brackets, `PLAYOFF_EVENT` redraws on a change).
Order: title runs and leagues not in their playoffs, then consolation, bye, season over, each in your order; Edit
(reorder mode) shows your own order. `collectLineupNeeds` skips bye and season-over leagues, so no to-dos, no amber,
not in "lineups need you". Not done (left in the card): the Lineup strip, S47's Playoffs view counting place games.

**Card S62 (the full structure).** Goal: in playoff weeks, the app leads with what can still win you something.
Ask: the band-aid's statuses everywhere: Dashboard league cards get the status chip and sort live title runs first
(then consolation, bye, season over; your order within each); to-dos and "needs you" skip season-over (and bye)
leagues; the Lineup strip and Final Window follow the Scoreboard; Export Recap image shows the Playoffs record;
consolation counts less on Who to root for; S47 leaves place games out of "Playoffs". Scope: js/mls/week/, render/
leagueCards.js, render/dashboard.js, a small `leagues/playoffStatus.js` (pure, unit-tested), badges + legend.
Avoid: new storage keys (the bracket is fetched with the matchups, kept in memory); changing Sleeper's own record;
guillotine and manual leagues (S60 covers those). Part 2 is what's left of it: the Dashboard, the Lineup strip, S47's place games. Model: Opus.

## S47b — Season recaps open once week 14 is Final; Your playoff picture

Owner's question (2026-12-14, Monday night): week 14 read Final, but the Scoreboard still said the Regular season and
Playoffs recaps "open here after week 14's games". They opened at recap week 15 (`SEASON_FROM`), and the recap week is
Sleeper's `display_week`, which stays on 14 until Wednesday ~12 AM PT.
**Owner's calls:** open them as soon as week 14 is Final; then (his idea) a summary at the **top of the Playoffs view, for
the whole playoffs**: made it or not, seed, bye, round-1 opponent, then the round you're in / how it ended.

- Unlock: `seasonView.js` `opened()` = recap week ≥ 15, or 14 with `host.weekFinal()` (thisWeek.js: the recap week is
  behind Sleeper's, or every game in `State.gamesByTeam` is `post`, as the Final pill). The week 12–14 note uses it too.
- `week/playoffPicture.js` (pure, `tests/unit/playoffPicture.test.mjs`): seeds from Sleeper's roster records, which hold
  the regular season only (checked on a finished 2025 league: 14 games each), plus any regular week they don't hold yet
  from that week's final matchups (`applyFinals`). Sleeper fills the winners' bracket from the standings as they stand,
  so on Monday night it was still week 13's: before round 1 is played the picture pairs seeds itself (k v size+1−k,
  which matched Sleeper's 2025 bracket), after that it reads the bracket (the final carries `p: 1`; 3rd/5th are place games).
- `currentSeeds` moved from `sim/playoffOdds.js` to `sim/playoffs.js` (pure) so the module can use it.
- seasonView fetches each league's rosters (once a visit) and missing weeks' matchups only in the Playoffs view; rows
  sorted champion, alive, place, out, missed, paid first. Reuses the S62 playoff chips and the $ badge (no new badge).
- Checked on the owner's 18 leagues (backup + live Sleeper): 12 in, 2 byes, 6 missed.
- Round 2 (owner picked): view header just "Playoffs"; Bye chip green in the picture (`is-title`); missed leagues fold into
  one "Missed in N:" line; the Dashboard's Scoreboard line gets a "Playoff picture" tag from week 14 Final to week 15's
  first kickoff, and then opens the Playoffs view (`openPlayoffPicture`, main.js).
- Leftovers: no consolation detail for teams that missed (losers' bracket not read); the Guide doesn't mention the picture.

## F35 — Next year's rookie picks stay until the rookie draft

ID provisional (Benton's bug, 2026-12-19; add to the runbook next pass). Branch `claude/project-thread-oy8jcb`.

- Bug: `nextDraftYears` moved to next year on March 1, so 2027's picks dropped out of the Trade Analyzer, "To make it
  fair", the pick picker and the Future column before any 2027 rookie draft (his ran Apr 27 to May 12, 2026).
- Fix (makeFair.js): `sleeperDraftYears(leagueData)` reads the league's own `season` and `status`, which the sync
  already fetches (no extra request): `pre_draft`/`drafting` means that season's draft is next, anything after
  (`in_season`, `post_season`, `complete`) the next season's; never earlier than this year. Kept as
  `league.draftYears` at sync and read through `leagueDraftYears(league)` by the picker (refilled per league), "To make
  it fair" and `powerPickRank`. Checked live on his leagues: 2026 dynasty leagues are `post_season` now and their 2026
  drafts `complete`, so they list 2027-2029.
- Fallback (manual leagues, no league, a sync from before this): the date, now switching on September 1.
- Rounds 2-3 (Benton asked; he chose "move the league", then "ask first"): renewed leagues (`leagues/renewal.js`,
  `renewalPrompt.js`). A sync of a `complete` league asks once (10-minute cache, shared by Sync All) for the user's
  next-season leagues; the one whose `previous_league_id` is it is noted as `league.renewal`. A league met by its new id
  (Import All, added by hand) while the old one is saved is noted there and not added. After a single sync, Sync All
  (not the quiet starter-alert one) or Import All, one window lists every league waiting (all checked; "Move selected",
  "Not now"; Escape = Not now; Move disabled with none checked). Moving (`moveLeagueId`) changes the id in place
  (settings carried, `renewedFrom` kept), drops last season's lineup maps, then syncs each moved league and puts you back
  on yours. `showConfirm` got a `bodyHTML` option for the checkboxes. Tested on fixtures only: none of his leagues are
  renewed yet (2027 list empty on 2026-12-19). User pass: project files `f35/`. Round 4 (he picked): Select all /
  Clear all with 2+ leagues, "2026 to 2027" on each row (a new name wraps); he kept asking on every sync (no daily cap).
- Leftovers: last season's weeks aren't viewable after the move (his choice); a renewed league already saved beside
  the old one stays a duplicate for you to remove.

## S64 — Playoff weeks: the Lineup tab's strip, place games out of Playoffs, the picture in the Guide

Branch `claude/project-thread-sjxtar`, started 2026-12-19 during week 16's Saturday games (owner: "games already started").
**Owner's calls:** he chose my three suggestions on 2026-12-19 (strip uses the Scoreboard's chip and words; place games
left out of the Playoffs view; no losers' bracket in the picture for now).

- Strip (`renderMatchupStrip`, week/thisWeek.js): S62's `playoffChipMarkup` beside "vs Opponent" from the result's `po`
  (round green, Consolation / place grey); no median line already (S62's `withPlayoff`). A bye or season-over league,
  which had no strip (`nomatch`), now shows Week N + the Bye / Season over chip + "Playoff bye this week" / "No more games
  in this league". No new badge; the legend's playoff-chip line names the strip.
- Fix 1 (user pass, owner picked, with the note lined up with the strip): in a bye / season-over league `restLineupTab`
  puts `is-resting` on #lineupTab and fills #lineupRestNote; CSS hides Setup Progress (on that tab), Weekly Matchup
  Rankings, Optimize, Next lock and This lineup needs you. Copy, PNG and the rows stay. User pass: project files s64/.
- Playoffs view: `playoffWeeks` (week/seasonRecap.js) skips bracket games with `p > 1`, so a semifinal loss ends the
  run (done) and Full season leaves place games out too. Unit test in `tests/unit/seasonRecap.test.mjs`.
- Guide (lineup/index.html, Regular season and Playoffs item): place games not counted; Your playoff picture described,
  with the Dashboard's Playoff picture tag.
- Tests: three strip tests in `mls-playoff-weeks.spec.mjs` (consolation + semifinal, bye, season over).
- Screenshots re-taken by CI (the Guide's longer text and legend line): desktop/mls-league-guide-part1–3, phone/
  mls-league-guide-part2–5. Nothing else changed (pxdiff main vs branch in the cloud container).
- Leftovers: losers' bracket detail for leagues you missed (not now, owner's call); Final Window in playoff weeks.

## W10 — A fresh code review before each pull request (REVIEW.md)

Branch `claude/project-thread-v2r3qg`, 2026-12-20, one pull request with F44 (owner's choice). From the "Rethinking Claude Code best
practices" ideas the owner agreed to on 2026-12-19: the agent that wrote a card shouldn't be the one to approve it.

- `REVIEW.md` (repo root): what "broken" means here for `/code-review` or any fresh reviewer: stale caches, storage
  keys, Sleeper's missing fields and off-season / renewed / playoff leagues, the 375 px layout, unintended screenshot
  changes, `data-action` + `delegate()`, emoji, motion tokens, escaping, tests. Findings need `file:line`; a pattern is
  one finding listing every place; PNGs, fixtures and data tables skipped; at most five nits. Points to `CLAUDE.md`
  rather than repeating it.
- `CLAUDE.md` ("Before pushing"): run `/code-review` on the diff before opening the pull request, fix real findings,
  note them in LOG.
- Trial run (2026-12-20): `/code-review medium 309` on S64's merged PR found one important issue: the Lineup tab's
  rest state (`restLineupTab`, called from `renderMatchupStrip` in `js/mls/week/thisWeek.js`) follows the strip's
  recap week, so through Tuesday a team coming off a playoff bye loses Rankings / Optimize for its next game (and a
  team knocked out last week still sees them). Fixed as F44 (owner said yes).
- Note: `/code-review` reads `REVIEW.md` only from the default branch and only when the session started in the repo,
  so the trial ran without it; it takes effect once this merges.
- Left for W11 (process card): CI check that CACHE_NAME is above main's; a `verify` skill for the user pass.

## F44 — The Lineup tab's playoff rest follows this week, not the recap week

Built on `claude/fix-resting-week-1797754331`, merged into W10's branch for one pull request, 2026-12-20. Found by W10's trial `/code-review` of S64 (#309); owner said
yes to fixing it before week 17. ID provisional (next free F; not on the runbook yet).

- Bug: S64's `restLineupTab` (js/mls/week/thisWeek.js) took its bye / season-over status from the strip's row, and the
  strip shows the recap week (Sleeper's display_week) through Tuesday, while the Lineup tab sets Sleeper's week. So a
  team off a playoff bye lost Rankings / Optimize for its next game until Wednesday, and a team knocked out last week
  kept its to-dos.
- Fix: when the strip's week isn't `State.currentNflWeek`, `liveRestKind` reads this week's bracket status
  (`playoffStatusFor`); a bye or out rests unless this week's matchups (if loaded) pair you, as `withPlayoff` counts a
  consolation game. The strip itself still shows the recap week (S28's choice). Nothing else changes; no screenshots.
- Tests: two in `mls-playoff-weeks.spec.mjs` ("on recap days": off a bye, out after a semifinal loss), failing on main.

## F45 — Players in games that just kicked off read as Final

Branch `claude/project-thread-484848`, 2026-12-20 (owner's report from week 15's 4:25 pm ET games; id provisional,
not yet on the runbook).

- Cause: a player counted as still playing only when the scores feed said `in`. Once the clock passed kickoff
  (`hasKickedOff`) while the feed still said `pre` (Sleeper flips it a few minutes late, and the app re-reads it at
  most every 2 minutes), his `shareLeft` was 0, so the Simulator showed him "Final, 0 pts (actual)": Lamb, Javonte
  Williams (DAL) and Bowers (LV) at 4:28 pm ET.
- Fix: one rule, `shareLeftOf(game, kickoff)` in sim/stats.js (over: 0; `in`: the feed's share left; `pre` past
  kickoff: all of it, for 30 min (`PRE_GRACE_MS`), then 0 as before, so a feed that stopped refreshing doesn't add a
  whole game to a finished player: found by /code-review),
  used by the Simulator (`gameShareLeftFor`, lineup/gameInfo.js), This week's chances (week/thisWeek.js) and playoff
  odds (sim/playoffOdds.js), which each had their own copy of the old rule.
- Test: `tests/unit/statsEngine.test.mjs` (shareLeftOf). No visual change.
- Leftover: a team with a kickoff time but no feed entry (feed failed, kickoffs from the saved copy) still counts as
  over once kicked off, as before.

## F46 — The Simulator leaves out a starter Sleeper lists as Out after he played

Branch `claude/project-thread-3hhdsg`, 2026-12-20 (owner's report: "May the Receptions Be With You", week 16; id
provisional, not yet on the runbook).

- Cause: Sleeper's player list still had Mike Evans as Out after he scored 15.6, and the Simulator (sim/matchup.js
  `toPlayerObjs`) dropped Out/IR/bye players before looking at whether they'd played. The opponent showed 8 starters and
  126.47 (Sleeper 142.07): 87% to win where the Dashboard, which keeps anyone with a result (winChance.js), said 50%.
- Fix: a starter with points on Sleeper (not 0) counts at them whatever his listed status, and even when the player
  list's team for him hasn't kicked off (then as done: shareLeft 0). An Out/IR or bye starter on 0 stays out, before or
  after kickoff, so an inactive player isn't given the rest of his game.
- Check: `scoreGap` (sim/stats.js) compares each side's points so far with Sleeper's `players_points` for the same
  starters (your side only when the Simulator runs Sleeper's lineup). A gap of 0.05 or more shows an amber line under
  the chance naming the starters with points that weren't counted as played (e.g. a team change the player list hasn't
  caught up with, so his game isn't seen as started).
- Tests: `tests/mls-sim-starters.spec.mjs` (Out after playing; Out with a stale team; Out on 0 mid-game stays out;
  the mismatch line), `tests/unit/statsEngine.test.mjs` (scoreGap). No screenshot changes (the line only shows on a
  mismatch).
- /code-review found: an Out player on 0 mid-game was given the rest of his game (now stays out), and a stale team
  still dropped a played Out starter (nonzero points now count as played). Both fixed, with tests.

## Runbook pass 2026-12-21: leftovers parked or dropped

Runbook pass after week 16 (no code). W10, F44, F45 and F46 archived; Benton's Lineup tab bugs of 2026-12-20 carded as
F47 (projection opens earlier weeks), F48 (auto-sub choices miss bench players) and F49 (optimizer with nobody ranked),
first in the runbook's Now step. F35's duplicate renewed league folded into S63.

**Owner's calls (2026-12-21) on the leftovers since 2026-12-19:**
- Parked in R1 (Later Cards): S64's Final Window in playoff weeks (regular-season wording, no title or semifinal
  label; next season, needs his input on wording); F45's case of a failed scores feed (a kicked-off team counts as
  finished); Q1's overtime with no clock (the Simulator treats much of the game as left).
- Dropped: Q1c's offline nflverse schedule (a fixed table can't see flexed games).

## F49 — With nobody ranked for a slot, the optimizer starts the higher projection

Owner's report (2026-12-20): "the optimizer lately suggests a lower-projected player over a higher-projected one".

**Cause: single-position slots, not missing projections.** `pickForSlot` (`js/mls/lineup/flexChoice.js`) took a
strict slot (QB, RB, WR, TE, K, DEF) by position rank alone, so when nobody at that position was ranked every candidate
tied at 999 and list order won. Reproduced from the owner's backup of 2026-12-20 (Week 15 set still active, Sleeper's
week 16 half-PPR projections): Legends of the Pocket's TE slot took Elijah Higgins (3.8) over Colston Loveland (8.7)
and its QB slot an unprojected QB over Justin Herbert (18.0); BB Yang's and Ryan's Team's QB slots had nobody ranked
too (list order happened to pick the right one). "Lately" fits: the Week 15 set ranks fewer of his deep-roster QBs and
TEs. Missing projections were ruled out: the optimizer already re-runs once they load (`projectionlessLineups`).

**Fix:** a strict slot takes the best position rank among ranked players; with none ranked, the higher projection, by
the same comparator FLEX uses (`byProjection`, now shared by `pickFlexStarter` and `pickForSlot`: a projected player
beats an unprojected one, then list order). The optimizer, the "start X instead?" suggestions (`lineup/issues.js`) and
Best Available (`scout/waiverScanner.js` `fillLineup`) all call `pickForSlot`, so they agree. Order among ranked
players unchanged.

**Tests:** three in `tests/unit/flexChoice.test.mjs` (strict slots by projection, ranked still wins, `fillLineup`) and
one in `tests/unit/lineupIssues.test.mjs` (the suggestion); the projection ones failed on main.

**Screenshots re-taken (CI, `[update screenshots]`):** `desktop/mls-league-lineup.png` and `phone/mls-league-lineup.png`.
The fixture league has nobody ranked, so its strict slots now go by projection: WR Nacua and Lamb, TE Kittle, FLEX
St. Brown start (were Chase, Jefferson, Bowers, Nacua by roster order). Every other PNG identical (pxdiff, main vs
branch in the same container). `tests/mls-roster-counts.spec.mjs`'s IR-slot test relied on roster order to start
Chase; its healthy IR-slot starter is now Puka Nacua, the fixture's top projected WR.

**/code-review (fresh reviewer):** one finding. After a week's games are over (Tuesday), Best Available plans next
week's lineup with the finished week's projections (`lineupCheckDeps` in `scout/waivers.js`; the projections follow
`currentNflWeek`), and strict slots now use them too. Not changed here: the Lineup tab's optimizer and FLEX picks have
used that same week's projections since S12, and Best Available has to agree with the optimizer. Left over: projections
for next week once this week is over, for the optimizer and Best Available together (asked Benton).

Also on this branch: the runbook pass note of 2026-12-21 above (R1 parking, offline schedule dropped), folded in from
`claude/project-thread-tdgbhp`, where it sat unmerged.

## H1a — Headshots: stop asking for photos after a block

From H1 (Benton chose option A, 2026-12-13). If Sleeper blocked hotlinking, every redraw asked for every photo again:
in the new spec, 39 (Lineup Strategist) and 19 (Draft Strategist) more requests on main after all photos had failed.

**What changed.** `js/shared/headshotGuard.js` (new, in `PRECACHE_ASSETS`) counts photo loads and errors for the visit,
in memory. After 8 failed photos with none loaded, `js/mds/headshots.js` and `js/mls/lineup/headshots.js` leave the
`<img>` out, and the lazy photos already on the page are removed, since they'd still be asked for on scroll. The photos' `data-action` is now `headshot` (was `removeImage`), handled for both `load` and `error`.

**Two choices beyond the card.** It counts different photos, not errors, so one missing photo redrawn eight times never
trips it. Errors while the browser says it's offline don't count.

**/code-review (fresh reviewer):** three findings. Fixed: (1) weak or captive Wi-Fi looks like a block, and an installed
app can go days without a reload, so photos get another try when the connection comes back or on a return to the tab 10
or more minutes after the block; (2) a photo still downloading when the eighth failed was thrown away: it now goes back
when it loads, and lifts the block. Not changed: (3), the limit below, which is the card's rule (a success before the
errors means no block); counting failures since the last load instead would trip on a deep bench of missing photos.

**Limit.** Any photo that loads turns the guard off for the visit, including one from the browser's cache. So a block
that starts mid-visit isn't noticed, nor one where a photo is still cached, until no cached photo is left.

**Visible effect:** none (no CHANGELOG line). All 55 screenshots identical to main in the same container.

**Tests.** `tests/headshot-block.spec.mjs` (both apps blocked; one photo loaded; one
still downloading; the retries) and
`tests/unit/headshotGuard.test.mjs` (the rule).

**Left over.** Nothing. H1b (the email to Sleeper) stays parked.

## W11 — CI checks that CACHE_NAME went up, and a verify skill for the user pass

Branch `claude/project-thread-lv3yc7`, 2026-12-21. From the "Rethinking Claude Code best practices" ideas the owner agreed
to on 2026-12-19. No app file changed, so no `CACHE_NAME` bump and nothing for users to see.

- **The check:** `scripts/check-cache-name.mjs` compares `sw.js`'s `CACHE_NAME` with main's, part by part, and names both
  and the next number when it isn't higher. `check.yml`'s `changes` job has a new `served` output, set in the same
  `case` as W1's docs-only list; shard 1 runs the script when it's true, against main as fetched at that moment.
- **The skill:** `.claude/skills/verify/SKILL.md` (screenshots, checklist, numbered fixes, never opens the pull request) and
  `shots.mjs` beside it, which takes the 375 and 1280 px shots from the tests' fixtures or the owner's backup. The site's
  own font is on, unlike in the tests. `CLAUDE.md` points to it.
- **Owner's decisions** (2026-12-21, card): all as suggested. The check is a step in shard 1, so the required check stays
  `check`; pull requests that change only docs, tests or CI files skip it; the skill as drafted.
- **Differs from the card:** "served" isn't simply "not docs-only", or a tests-only pull request would need a bump.
  `tests/`, `scripts/`, `functions/` and dotfiles don't count either.
- **Tests:** `tests/unit/checkCacheName.test.mjs` (the compare, and the workflow step's own script run on throwaway repos).
  Replayed on the last 49 merges: 42 changed served files and all 42 would have passed.
- **/code-review (fresh reviewer):** three findings, all in `shots.mjs`, fixed: with `--backup` page errors weren't reported,
  later waits returned at once (Playwright's `networkidle` fires once per page load), and settings folds were open.
- **Bug found on the way:** Lineup Strategist asked Sleeper for the same playoff brackets thousands of times with many
  leagues. Fixed on its own branch as F51 (owner's choice).
- **Left over:** two open pull requests can both go green on the same number, since the first merge doesn't re-run the
  second's checks (`docs/TESTING.md`, "CI, CACHE_NAME", says what to do).

## F51 — Playoff brackets asked for over and over with many leagues

Branch `claude/fix-bracket-requests-1797901787`, 2026-12-21. Found while trying W11's screenshot script on the owner's
backup; he chose "Fix it now, in its own small PR". ID provisional, not yet on the runbook.

- **Cause** (since S62): the Dashboard asks for every league's brackets on each redraw (`renderLeagueCards`), and a league's
  first brackets redraw the Dashboard (`PLAYOFF_EVENT`). `loadPlayoffBrackets` (`js/mls/week/playoffBrackets.js`) only knew
  about answers it already had, so each redraw asked again for every league still waiting, and each repeat answer counted as
  a first one and redrew again.
- **Fix:** a league's request under way is shared (`loading`); everyone who asks waits for that answer. Refresh, the
  10-minute freshness and retrying after a failure are unchanged.
- **Measured** in the cloud container with the owner's Dec 20 backup (19 leagues, live Sleeper): about 4,300 bracket
  requests in 35 s before, still climbing; 36 after.
- **Tests:** `tests/unit/playoffBrackets.test.mjs` (two of three failed on main). No screenshot changes.

## F48 — Auto-sub choices leave out a player this lineup benches

**Benton's report (2026-12-20).** In Apex, Brenton Strange wasn't offered as T.J. Hockenson's auto-sub, though he was on
the roster in the app.

**Cause: none of the card's three.** His backup of that day has Strange healthy, not on IR or taxi, at TE, with the slots
read right. What leaves him out is Sleeper's `starters` as last loaded: he started there until that Sunday, when Tyler
Higbee, off waivers that morning, took his place. The app's own lineup can bench him before Sleeper does, or before the
app has loaded the change, and `autoSubOffer` looked only at Sleeper's, and at the loaded matchup even when a sync was
newer. Replayed with Apex's real data and Strange on the app's bench (where Benton thinks he was): main leaves him out whenever
Sleeper's lineup as loaded still starts him, and lists him when it doesn't; this branch lists him every time. Which
order it was that morning isn't recorded.

**What changed** (`js/mls/week/thisWeek.js`): the list is Sleeper's bench from the newer of the matchup and the last sync,
plus any player this lineup benches whom Sleeper still started then, unless his game had begun by then (he's locked in).
Naming him counts nothing until he's out of Sleeper's lineup (`applyAutoSubs`), and the sheet says so.

**/code-review (fresh reviewer):** two findings, both fixed. The sheet said "Counted" for a sub Sleeper still started; and a
sync's lineup was dated at the sync's end, so a matchup loaded meanwhile lost to it (now `startersAt`, saved by sync.js).

**Benton's decision (2026-12-21).** No extra Sleeper request: a first version asked for the league's matchups and rosters
(about 6 KB compressed) each time the list opened or you came back to the tab. Removed. A player off IR or taxi still
needs a sync, as on the Roster tab.

**What Sleeper allows** (its help center, through a search summary; the page itself wasn't reachable): both games not yet
started, the sub fits the starter's slot, and, if the league turns it on, the sub's game no earlier than the starter's.
The list doesn't filter on that: you may be naming here, later, a sub you set in time.

**Tests.** Two in `tests/mls-auto-sub-pick.spec.mjs`, failing on main. No screenshot should change.

**Left over.** F47 edits the same sheet next (before kickoff it says "No stats yet" beside 0.0 pts).

## F47 — Every projection on the Lineup tab opens his earlier games

**Benton's report (2026-12-20):** "Not every player's Projection is tappable to see previous weeks." The points were a
button only with a stat line this week or an auto-sub to offer, so before kickoff most did nothing.

**What changed**
- `hasStatSheet` (`js/mls/week/thisWeek.js`): one rule for the button and the sheet. Everyone with a Sleeper id and a
  position with a box score. Not a player typed into a manual league or handed off by Draft Strategist (`p_` ids: no
  stats to look up), nor an IDP position. A bye or no-team row, blank before, shows a dash to tap.
- The sheet (`week/statSheet.js`) before his game: kickoff and projection, no Refresh or "as of" (it said "No stats yet"
  beside 0.0). Bye and no team say so. Refresh only while his game is on. Earlier games says Loading, none, or that they
  didn't load.
- Requests: an earlier week's matchups are asked for once a visit per league (`pastMatchupsOf`), not once per player
  tapped. The week stats were already kept.
- Phones: the first build split each row's height between points and swap (39px each). Benton chose tapping the name
  instead (2026-12-21). The name already opened the row's details, so the two are one sheet (`statPart`, used by
  `openStatSheet` and `render/lineupDetails.js`): this week, earlier games, auto-sub, lock buttons, badges. The points
  open the same sheet. He chose the one sheet, stats on top (2026-12-21).
- Swap has 48px again (`css/mls.css`, PHONE ROWS). Its area grows down past the divider, not up, so a tap on the points
  never swaps (before, it took their bottom 7px). The points keep their own size, allowlisted in `touch-targets.spec.mjs`.
  The chevron stays, hung beside the number so points and swap keep one centre line.

**Tests.** Four in `tests/mls-stat-lines.spec.mjs`; two auto-sub specs updated for the new wording.

**Screenshots to re-take at PR time:** `desktop/mls-league-lineup.png`, `phone/mls-league-lineup.png` (the chevron on
every row).

**/code-review found** (all fixed, with tests): Export Lineup's picture would have shown the arrows; a game whose scores
hadn't loaded read "Live" (now "Started"); the button's label hid the number from screen readers.

**Left over.** U3a folds this sheet into the player card.

## F41 — Sleeper sync: co-managed teams, typed names in URLs, one round trip per league

From the code review of 2026-12-18 (bug 7, quick wins H and I).

**Co-managed teams.** `findUserRoster` (`js/shared/api/sleeper.js`): the roster you own, else one whose `co_owners` has you.
The sync (`js/mls/leagues/sync.js`) uses it for your team and the "You" label in all four places. The review said Import
All counted such a league as failed; it really added it with an empty roster (it syncs as a refresh, which skips the "could not
find your team" error), so those leagues fill in at their next sync. Draft Strategist had the same gap: picks were yours
only by `picked_by`. In a league draft they're now also yours by roster id, from `slot_to_roster_id`, or, when you aren't
in the draft order (a co-manager), from the league's rosters (one more request per sync you start, none per live tick).

**Typed values.** Every username, league id and draft id in a Sleeper address goes through `encodeURIComponent`. Checked
against Sleeper: an unknown username answers `null` with a 200, not a 404, so both apps showed "Cannot read properties of
null". `getSleeperUser` now names what was typed (`No Sleeper user named "…".`, Benton's pick from the user pass); an
outage keeps the old message.

**Round trips.** One league's sync asks for the user, league, users, rosters and (when the last sync says it has them)
traded picks together. Import All starts its leagues' requests ahead as Sync All has since F26 (`fetchAhead`).
Measured with 20 fixture leagues, 150 ms per request, medians of 3:

| | main | F41 |
| --- | --- | --- |
| One league | 647 ms | 191 ms |
| Import All, 20 leagues | 9.8 s | 2.1 s |
| Sync All, 20 leagues | 1.8 s | 1.8 s (F26 had already done this) |

**/code-review (fresh reviewer):** one finding, fixed. A request started ahead was read only when its league came up, and
`mdsFetch`'s 12 s limit covers reading, so with a slow first download of the player file Import All could have failed
leagues that had already answered. `fetchAhead` now reads each answer as it arrives, which covers Sync All (on main since F26) too.

**Tests.** `tests/unit/sleeperUrls.test.mjs`, `tests/mls-sync-comanager.spec.mjs`, one in `tests/mds-sync.spec.mjs`; all
fail on main but the wrong-league-id one, which guards the message now that requests run together. No screenshot should change.

**Not checked on a real co-managed team.** All 208 rosters in Benton's leagues carry `co_owners`, all null, and Sleeper's docs
don't describe the field, so a filled one is tested on fixtures only (a list of user ids).

## F50 — After Monday night, an open page plans next week

From F49's code review. **Owner's decision (2026-12-21):** switch as soon as every game is Final, and say so in the app
when next week's projections aren't in, rather than show last week's. Then both fixes offered after the user pass:
re-optimize lineups at the switch, and the week in the heading.

**The card's premise was partly wrong.** It said Sleeper's week moves on Wednesday. That is `display_week` (the recap) and
the transactions' `leg` (S34 round 3). `week`, which `State.currentNflWeek` follows, was already 8 at 04:13 UTC on the
Tuesday after week 7, under an hour after Monday night (S21 follow-up), so a page loaded after that already used next
week's projections, byes and kickoffs. The bug was a page left open: F24 only asked Sleeper again after an hour hidden.
So there is no second "planning week" helper: the app moves with Sleeper's `week`, on F24's path (locks clear there too).
Reading for week 15: the last game went Final at 04:24 UTC on Tuesday, Dec 22; `week` was still 15 at 05:00 and 16 at 05:10
(`display_week` stayed 15). So the app follows about 40 minutes after the final whistle, at the next tap after that.

**What changed**
- `js/mls/week/weekWatch.js` `checkAfterLastGame`: on a tap or a return to the page, once the last kickoff is 2.5 h old,
  it re-reads stale scores; when every game is `post` it asks Sleeper for the week (again after 3 min, doubling to 30,
  while it hasn't moved). No timers. A trade or Simulator run still holds the switch. Toast: "Week 15 is over. Your
  lineups now plan week 16." (the cleared-locks toast replaces it when there were locks).
- `projectionsMissing()` (`lineup/gameInfo.js`; `State.projectionsFailedWeek`): Sleeper failed or answered with no
  numbers. A line on the Lineup tab (left out of the PNG, as `.mls-lineup-source`) and in Best Available's summary (Weekly).
- Rebuilt lineups: a saved lineup's rankings stamp (`State.lineupRankingsStamps`, no new key) now ends in the week it was
  built for (`#2026-16`), so a new week rebuilds it, on a fresh load too: the Lineup tab when shown, every league but
  Best Ball on the Dashboard (`redrawForNewWeek`, once projections and kickoffs have answered). Stamps from before have
  no week, so each lineup is rebuilt once. `refreshCurrentNflWeek` drops the old week's kickoffs first: they held
  everyone in place.
- `#lineupWeekLabel` in the Lineup tab's heading, always shown once the week is known (wraps to two lines at 320px).
- Q2c: key the shared projections on `State.currentNflWeek`; nothing else to follow.

**Code review (ten findings, all fixed).** A lineup is also rebuilt when the Dashboard opens after a switch made on another
tab, and by the Simulator and Auto-Find (`ensureLineupForThisWeek`), which read the saved one. An answer with no numbers
counts as not loaded (`lineupProjectionsLoaded`) and is asked for again. The Simulator's own week read goes through the
switch. The switch waits for a half-made swap, Sync All and Optimize All, and isn't set off by a tap on a lineup row.
Saved kickoffs of another week go before the rebuild. Nothing shows in week 0. Failed scores are asked for again on a tap.

**Tests:** twelve in `mls-week-watch.spec.mjs` ("Monday night, the page still open"); the first four were run on main and
failed there.

**Screenshots for CI to re-take:** `desktop/mls-league-lineup.png`, `phone/mls-league-lineup.png` (the week in the
heading; pxdiff against main shows nothing else in the MLS set).

**Left over:** the rebuilt lineup still goes by last week's Weekly rankings until you upload new ones. Repeat looks at Sleeper back off to 30 min, so a tap
can lag its move by up to that. A canceled game never reads Final, so that week waits for F24's hour away or a reload.

## F39 — A backup restore finishes or changes nothing, and writes only the app's own keys

**From the code review of 2026-12-18 (bug 5).** Restore deleted every key, then wrote the file's with no try/catch: when
storage ran out partway, the old data was gone and nothing was said. It also wrote every key in the file.

**What changed**
- `js/shared/storage/restoreBackup.js` (new), used by both `backup.js` files. `replaceOwnedKeys` reads the current values
  into memory, clears and writes (the rename marker included), and on an error puts the old values back. The app then
  says "Couldn't restore that backup ... Your data is as it was." and doesn't reload. If an old value can't go back
  either, the message says that instead (not expected: the old data fitted before).
- `ownBackupData` keeps only the app's keys (old names renamed first). The confirm dialog counts those.
- A file whose data is null, a list, empty, or holds none of this app's keys gets the "doesn't look like a backup"
  message. The last three weren't on the card, but restoring one would only have deleted your data.
- `js/boot.js` `readJSON`: `??` for `||`, so a stored 0, false or "" comes back. No key in use stores one today.

**Tests.** Six in `tests/backup.spec.mjs` (three per app; all failed on main) and `tests/unit/restoreBackup.test.mjs`.
No screenshot should change.

Benton's real backup (19 leagues) in Chromium: into a nearly full browser it changed nothing and said so; with room, all
37 settings came back identical.

**/code-review:** no findings; `REVIEW.md`'s list was checked by hand, since the reviewer ran without it.

**Left over, done 2026-12-22** (Benton: "do the fix"; its own PR). F47's phone test in `tests/mls-stat-lines.spec.mjs` ("his
name opens one sheet") failed about 1 run in 35, on main too: it read three positions one by one while the sheet slid up.
It now reads them in one `evaluate`.

## F42 — Slot boxes, the scrollbar jump and four small gaps

From the code review's live check (2026-12-18). The cut slot numbers and T-Score's scrollbar with arrows show in a narrow
**computer** window, not with a phone's touch settings, where the numbers were already whole.

**What changed**
- Slot boxes (`.roster-grid .form-input`, css/base.css; Draft Strategist's roster limits too): 0.25rem sides and no number
  arrows, which together had left half a digit. Checked at 320px.
- The sideways jump: `scrollbar-gutter: stable` on `html`, all three pages. The cost is an empty 15px strip on short tabs.
- T-Score's tab strip: scrollbar hidden, a fade at the right edge until the last tab is in view (`scrollShadows.js` now
  watches it; the fade is in css/tscore.css). The open tab's button
  is brought into view (`showNavButton`), and a mouse wheel over the strip moves it sideways.
- Optimize with no league, or a league with no players, says so (`optimizeLineup`, the button only).
- `js/mls/setupState.js` (new): one answer to "what's set up", read by Setup Progress and the Roster tab's welcome list.
  The Lineup tab's welcome list had the same gap, so it reads it too.
- New Set Name (ROS and Weekly) has 0.75rem above it.

**Benton's decisions (2026-12-21).** Slot boxes, scrollbar gutter and T-Score fade approved as shown in before and after
pictures. From the user pass he took both extras: step 1 of the welcome lists reads "Sync or create a league", and T-Score's
open tab scrolls into view.

**Tests.** `tests/phone-polish.spec.mjs`, all failing on main. It turns scrollbars on (Playwright hides them).
`preparePage` sets the gutter to auto everywhere else: the browser keeps its 15px even with scrollbars hidden, which would
make every phone test 15px too narrow. `{ scrollbars: true }` keeps it.

**/code-review found** (all fixed, with tests): no way for a wheel mouse to reach T-Score's later tabs without the
scrollbar; a tapped tab could stay half hidden; the Optimize message named the wrong tab for adding players; a welcome
step stayed ticked after its set was deleted.

**Screenshots to re-take at PR time** (15, compared with main in one container): `mds-empty-setup`, `mls-empty-setup` (slot
boxes), `mls-league-lineup`, `mls-league-roster` (New Set Name), desktop and phone; phone `tscore-*` (7, the fade).

## F36 — The Scoreboard keeps an earlier week while you go to a lineup and back

S41's leftover: a past week's tile opened that league's Lineup tab, and coming back showed this week again (S28's rule).

**User-visible effect.** Step back to an earlier week, open a league's lineup, return: still that week. Any other tab, or a
new NFL week, returns the Scoreboard to this week. The Guide's Scoreboard line says so.

**Benton's decision (2026-12-22).** Kept while going to the Lineup tab and back, not until a reload (the card's suggestion):
a page left open on a phone shouldn't open on an old week on game day. From the user pass he took all three fixes: coming back
lands on the league you tapped, not the top; the first view button names the week on screen ("Week 14"), not always this
week; and F32's one-time auto-sub tip no longer covers a past week's read-only lineup (an older bug; it waits for this week's).

**Where.** `js/mls/week/thisWeek.js`: `leaveScoreboardWeek({ keepWeek })`, called by `nav.js`. The chosen week can now be set
while the Lineup tab shows, so `weekCtx` uses it only on the Scoreboard (otherwise the Lineup tab would load the past week),
and only in the NFL week it was picked in (`chosenDuring`). `nav.js`: `rememberScoreboardSpot` (the tapped button and where
it was on screen) and `applyTab`. `seasonView.js`: `host.shownWeek`. No storage key.

**Tests.** Three in `tests/mls-past-lineup.spec.mjs`, one in `mls-auto-sub-pick`, a step in `mls-season-recap`; each fix's failed first.

**/code-review found** (both fixed, with tests): the Lineup tab's matchup strip, which shows this week, opened the
Scoreboard on the earlier one (it has its own action now, `openThisWeekScoreboard`); and on Monday night Sleeper's week
moving on undid a step back just made (the choice now ends when the Scoreboard's own week moves).

**Screenshots re-taken on CI** (compared with main in one container first; the other 47 match): the Guide's Scoreboard line
is a line longer, which moves what's below it: `desktop/mls-league-guide-part1-3`, `phone/mls-league-guide-part1-5`.

## F52 — Your playoff picture: how your round went once its games are Final

**Benton's report (2026-12-21):** the picture still showed the Quarterfinal after Monday night. Sleeper fills in a round's
winners late: at 9:20 AM Phoenix on Tuesday, Dec 22, all 18 of his brackets still had none for week 15. **His call:** the
lighter version, your own result only; the next opponent stays "to be decided" until Sleeper names one (some leagues re-seed).

- `week/playoffPicture.js`: `undecidedGame` (your next bracket game with no winner) and `resultFrom` (its final scores,
  summed over a two-week round, only when Sleeper paired you with the bracket's opponent). A result is worded as the bracket's
  will be: "won the Quarterfinal; week 16 opponent TBD", "lost the …", "Champion", a finished place. A bye moves on
  to the next round once round 1's weeks are over. Once the bracket has a winner, it wins.
- Place games follow Sleeper's links (`t1_from.l`); a league that re-seeds can have none, so there a round 1 place game counts
  only when both losers have a spot in it. Otherwise the line just says Out.
- A tie stays "to be decided": no league setting Sleeper sends names a tie-break.
- `week/seasonView.js`: uses the matchups the Playoffs view already loads, plus the week of a place game. A week read while its
  games were on is read again once it's over. Your named auto-subs count, as on the Scoreboard's tiles.
- Tests: six in `unit/playoffPicture.test.mjs` (five failed on main), three in `mls-season-recap.spec.mjs`. Checked on his 18
  leagues with live data (project files `f52/`). No screenshot baseline shows the picture.

- User pass, he picked: (1) seven playoff teams: round 2 has a losers' game Sleeper doesn't mark (no `p`; his Gridiron league),
  which read "Semifinal" once filled in. `losersGame` (`week/seasonRecap.js`) spots it by your earlier title loss and names the
  place its winner plays for; used by the picture, `playoffStatus` (Scoreboard and Dashboard chips) and `playoffWeeks`.
  (2) shorter lines ("week 16 opponent TBD"), one line at 375px. Not picked: the score in the line.

- Found in the second pass, fixed here (his choice): between a round's last game and Sleeper's winners, `playoffStatus` called
  the new week "Season over" for everyone who had played that round, winners too (Dashboard chips and to-dos, the Lineup
  tab's rest note and Optimize; live on 2026-12-22). It's null (no chip, nothing hidden) until your last game has a winner.
- **Code review** (eight findings, all fixed): a league with a named auto-sub gets no result until that week's final stats are
  read; stats read mid-week are read again; Refresh re-reads an undecided round's scores; brackets without links, losers'
  games before Sleeper fills them and a 7th-place game (`afterLoss`); no median line in a playoff week without a status.

**Left over**
- An opponent's auto-subs aren't public (F32), so a close game can read the wrong way until Sleeper's bracket has it.

## W9 — Security headers for the site (_headers)

**From the code review of 2026-12-18 (quick win C).** No visible effect.

**What changed**
- `_headers` (new, at the root), read by Cloudflare Pages: nosniff, the referrer policy, X-Frame-Options DENY, and a
  Permissions-Policy that turns off camera, microphone and location. No page uses those three. Notifications, sharing and copying aren't affected.
- On main the live site already sent nosniff and the referrer policy (checked with curl, 2026-12-22): Cloudflare's own
  defaults. The file states them so they don't depend on that. The other two are new.
- `tests/unit/securityHeaders.test.mjs` pins the file's contents. A paragraph in `docs/TESTING.md`, Conventions.

**Benton's decisions (2026-12-22).** Block other sites from embedding ours (nothing in the code frames our pages), and
leave the Content-Security-Policy for its own card, report-only first.

**Checked on a deployed preview** (curl): every page, script, image and 404 sends the headers, caching is unchanged, `_headers`
itself is a 404, and the three pages load. That preview was built before X-Frame-Options was added.

**/code-review:** no findings; `REVIEW.md`'s list was checked by hand, since the reviewer ran without it.

**Left over:** `curl -I https://mydraftstrategist.com/` after the merge, to see X-Frame-Options live. The
Content-Security-Policy card (to allow: Sleeper, cdnjs, jsDelivr, Umami, Formspree, Google Sheets, the inline scripts).

## F54 — The Dashboard names your next playoff round before Sleeper does

**Follow-up to F52** (Benton, 2026-12-22, with screenshots): leagues he'd won in week 15 had no round chip on the Dashboard,
while the Scoreboard's playoff picture named it. F52 worked the result out for the picture only; the Dashboard, the Lineup
tab and the Scoreboard's tiles read `playoffStatus`, which was null until Sleeper named the round's winners.

**What changed**
- `week/playoffPicture.js`: `stepAfter` (where a win or loss leaves you) pulled out of the picture's own code; `settledStep`
  gives it for your undecided game, so the picture and the chips can't disagree.
- `week/playoffStatus.js`: takes `results` (your final scores) and uses `settledStep` where it was null.
- `week/playoffBrackets.js`: `setRoundScores`, `undecidedWeeks`, `announceStatuses` (one redraw when a status changed).
- `week/thisWeek.js`: the scores come from the matchups already loaded for the recap week. Only a week that isn't loaded
  (a two-week round, or after Wednesday) is asked for, once a league, and again on Refresh. Your named auto-subs count, as on the tiles.
- Effect: the round, "For 5th" or "Season over" chip, the cards' order, and the Lineup tab's season-over note.

**Checked** on his 18 leagues with live data (project files `f54/`): every chip matches the playoff picture, and the
Dashboard sends the same 18 matchup requests as before. Two baselines re-taken by CI, for the legend's "For 3rd":
`desktop/mls-league-guide-part3.png` (part 2 with this session's fonts), `phone/mls-league-guide-part4.png`; the other 53 are identical to main's.

**User pass, he picked both:** (1) leagues where you missed the playoffs sort with the consolation games, below the ones you can
still win, before they have a chip (`missedPlayoffs`); (2) "For 5th" in place of "5th place" on every chip (Dashboard,
Scoreboard tiles, Lineup strip, the Guide's legend), as the playoff picture says it.

**Code review** (six findings, all fixed, each with a test but the auto-sub one): Best Ball sides are scored by the lineup it picks
(`teamScorer`, shared with the tiles; the picture too); a week still being played gives no result; your own card order once
every bracket is over; Refresh re-reads a finished round's scores; a named auto-sub waits for stats read after the week
(`weekStatsFinal`). And seven playoff teams: every round 1 loser still plays for 5th, though Sleeper's fresh bracket doesn't
link them, so his Gridiron league is "For 5th", not "Season over" (`afterLoss`; closes F52's leftover, in the picture too).

**Left over**
- Leagues where you missed the playoffs have no chip until Sleeper settles their consolation bracket.
- Seven teams: one round 1 loser skips a week before the 5th-place game, and the app can't tell which until Sleeper does.
- A tie stays unknown, and an opponent's auto-subs aren't public (both as in F52).

## F53 — The player-photo test that failed now and then

From F52's full run. No visible effect; tests only, so no `CACHE_NAME` bump.

**Which test.** `tests/mls-headshots.spec.mjs`, "a loaded photo hides the initials; a missing one shows them": 6 of 80 runs
failed on main with 8 workers on 4 cores (`--repeat-each=40`), both screen sizes, always at Chase's "still loading" photo.

**Cause.** The test failed every photo but Josh Allen's. Since H1a, eight failed photos with none loaded count as a block and
the rest are taken out. Under load the eight could fail before Allen's loaded, and Chase's held photo went with them. The app
did what H1a chose. With Allen's photo delayed by 1 s, the old test failed 6 of 6 and the fixed one passed 6 of 6.

**Fix.** Everyone else's photo now loads; only Jefferson's and Chase's fail. `--repeat-each=50` under the same load: 100 of
100 passed.

**/code-review:** no findings; `REVIEW.md` checked by hand, since the reviewer ran without it. Full suite: only `visual.spec.mjs`'s
cloud-session message.

**Left over.** `tests/headshot-block.spec.mjs` hit the 30 s limit in 10 of 100 runs with 8 workers on 4 cores, always while
scrolling photos into view one by one (`seeAll`), never at a check. No failures in 178 runs of the three headshot specs with the default 2 workers.
Its slowest test takes 13 to 18 s with 4 workers. If it ever times out on CI, make `seeAll` quicker.

## W12 — Content rules for the site (a CSP), trial mode

**The part of W9 Benton left for later.** Round 1 only: `Content-Security-Policy-Report-Only` blocks nothing. No visible effect.

**What changed**
- `_headers`: the policy, one line (1046 characters; Cloudflare Pages ignores a line over 2,000).
- `tests/serve.mjs` sends `_headers`, and `preparePage` counts a broken rule as a page error, so every spec checks the rules
  (`CSP=enforce` blocks for real). `tests/content-rules.spec.mjs`; hash and policy tests in `securityHeaders.test.mjs`.
- `docs/TESTING.md`, "Content rules". `CACHE_NAME` v2.10.103 (F54 has .102).

**The hosts, and why**

| Host | For |
|---|---|
| cdnjs (3 folders) | PapaParse on every page; html2canvas and SheetJS on first use |
| jsDelivr `mathjax@3/` | T-Score's equations: script, fonts, and the speech files its accessibility menu fetches |
| cloud.umami.is, gateway.umami.is | visitor counts (live site only): the script, and where it sends (read from the script) |
| static.cloudflareinsights.com, cloudflareinsights.com | Cloudflare's own page counter, which it adds to the live pages; not in the repo |
| api.sleeper.app, api.sleeper.com | leagues, projections, scores |
| sleepercdn.com | player photos |
| docs.google.com, *.googleusercontent.com | T-Score's sheets; Google redirects each to a `doc-…-sheets` host that varies |
| mydraftstrategist.com (images) | `/`'s icon has a full address, so a preview or localhost loads it from the live site |
| formspree.io (forms) | the feedback form |

Links (Ko-fi, FantasyCalc's site) need no rule. FantasyCalc and FFC data come through our own `/api/`. `style-src` needs
`'unsafe-inline'`: the pages have about 200 `style=""` attributes. Q2e would remove the cdnjs entries.

**Found:** Cloudflare also adds a small inline bot-check script to the live pages, with a different text each load, so no
hash can allow it. The live console will show one report for it per page. Enforcing would block that check, nothing of ours.

**Checked.** The main flows (sync, uploads, Simulator, image exports, T-Score, notifications, offline) pass with the rules blocking
for real (`CSP=enforce`, 480 tests). The branch preview in a real Chromium, every tab at 390 and 1280 px with the real libraries and
a photo: no reports. Not seen from here: Cloudflare's counter and the last hop of T-Score's sheets (the session's network blocks both).

**/code-review:** two findings, fixed: MathJax's accessibility menu fetches files the rules didn't list, and a Web Worker's own
requests don't reach `preparePage`, so `content-rules.spec.mjs` checks the one worker that goes outside (the player file).

**Left over (round 2, needs Benton's OK after a quiet week live):** read the consoles on the live site, on a phone and a computer;
then choose enforce or stay on trial, and hashes (as now) or files for the inline scripts. Enforcing means renaming the header and
changing its name in `securityHeaders.test.mjs`. X-Frame-Options stays for old browsers. `medium-windows.spec.mjs`
runs a string in the page (`new Function`), which enforcing blocks: pass it to `page.evaluate`, as `mls-stat-lines.spec.mjs` now does.

---

## E1 — Easter eggs: the octopus, the version taps, "hut hut hike", and two football moments

**What changed.** `js/shared/ui/easterEggs.js` (rules as pure functions, then the page's side); `easterEggArt.js` (the two octopuses
as SVG line art, drawn over Benton's mock-up); styles at the end of `css/base.css`; `CACHE_NAME` v2.10.104. The CHANGELOG says only "A few hidden surprises."

| Egg | How | Benton's pick |
|---|---|---|
| Octopus, both Guides | 8 taps on "About this project"; leaves with the tab | D (coach) for everyone; once you've won a league he waves, then flickers into G (champion) with your trophy count, so a winner sees both (his fallback: the coach alone, with the count). His first drawings were cartoons, which felt out of place; now line icons. Only the champion lights up like a neon sign as he waves, so the glow is earned; he has the coach's eyes and no mouth |
| Version line, both Dashboards | 8 taps, then 18 | words as drafted |
| Football | typing "hut hut hike", or 3 quick taps on the Dashboard logo | that code only (no "jjettas", no arrows) |
| Kicker or defense in rounds 1–3 | a line in the Draft Recap (so also in its exported image) | the recap, not a toast; "We respect it, but don't recommend it." |
| Champion banner, Scoreboard (in the open) | your title game is final and you won it; stays the season's later weeks. Tapping its trophy brings out the champion | first the octopus in the open, then, after a user pass (it felt random and took 141px on a phone), a gold trophy in the site's style with the octopus on tap |
| Won or lost by a point or less | a line on the Scoreboard's tile, once the week is Final (past weeks too) | words as drafted |

**Choices**
- Quiet during Live Sync, under a dialog, in a text field, and in Lineup Strategist from 3 hours before a starter's kickoff
  until his game ends (`startersPlaying`, the Ko-fi ask's window).
- The phrase's keys are caught before the apps' shortcuts, or the T in "hut" would filter tight ends in Draft Strategist.
- After the 8th version tap, 8 seconds to read before going on to 18 (elsewhere 2 seconds starts over).
- The champion's line counts your trophies ("Eight taps, eight arms, six trophies."), with a gold tag of their seasons under
  it (`titlesTag`; "League titles since 2019" past five seasons), and from nine titles on, "We’re going to need more arms."
  It asks about every season Sleeper has, leagues you've left too (`js/shared/titles.js`; new key `mls_titles`), from the
  4th tap: about 90 requests and a second for Benton's account the first time, 4 after that (a season that's over is asked
  about once). Past 6 seconds he goes by the titles found so far. This season's come from the Scoreboard's brackets.
- The banner (`championHTML` in `thisWeek.js`, `titleOf` in `playoffBrackets.js`) goes by Sleeper's bracket, or your final
  scores until it has a winner. A two-week final waits for the NFL week to move on; a guillotine league gets no banner.
- Not counted: manual leagues, and a guillotine league that Sleeper has no eliminations for (one of Benton's, 2024).
- From `/code-review`, all fixed: a league kept from last season saved its title under this year and showed the banner (sync
  now keeps the league's `season`); a title stayed counted after a corrected final; the close-call line showed for half of
  a two-week round; the tests' year came from the machine's clock.
- After the merge (v2.10.107): Chrome filling in a field sends a keydown with no `key`, which logged an error in both apps.
  `onKey` and Draft Strategist's shortcuts (`js/mds/init.js`) now skip it.

**Tests.** `tests/unit/easterEggs.test.mjs`, `tests/easter-eggs.spec.mjs`. No screenshot changes expected.

## Q2c — One shared copy of the week's projections

From Q2's research (network.md, card 3 and finding 5). No visible change, so no CHANGELOG line and no screenshots.
**Benton (2026-12-23):** fine to merge without him.

**What changed**
- `getWeeklyProjections` (`js/shared/api/sleeperStats.js`): a request on its way is shared, and an answer is reused for
  `PROJECTION_TTL_MS` (5 min, was `LINEUP_PROJECTION_TTL_MS` in `mls/constants.js`), per season and week, in memory. A failure or
  an answer with no numbers (F50) isn't kept. Every caller goes through it.
- `projectionsFetchedAt(data)`: when an answer arrived. The Lineup tab stamps its copy (`State.lineupProjections`) with that, not
  with when it asked; otherwise a 4-minute-old shared copy would have counted as new and lasted 9 minutes.
- The Simulator and its player lookup take the NFL week from State until 2.5 h after the week's last kickoff
  (`lastGameOverFromMs`, `lineup/gameInfo.js`, shared with `weekWatch.js`), when Sleeper's week can move; then, or with no
  kickoffs known, they ask as before (F50).
- The Simulator takes matchups from the copy the Lineup tab and Scoreboard share while it's under 2 minutes old. It still asks
  when a game has ended or the league was synced since that copy, or when your lineup in it isn't the one in the app: right
  after you set it on Sleeper, the old copy would still call it a proposed lineup.
- When Sleeper doesn't send projections, the Simulator uses the page's last copy for the week, not each player's average.

**Requests** (`npm run network`, one league; the tool now answers week 14's projections)

| Run | Projections before → after | NFL week | Matchups |
|---|---|---|---|
| Adding a league | 2 → 1 | same | same |
| A Simulator run | 1 → 0 | 1 → 0 | 1 → 0 (while under 2 min old) |
| Each page load, week 2 or 14 | 1 → 1 | same | same |

Q2 counted 6 in its week-14 visit, but week 14 had no projections fixture: each 404 was asked for again.

**Tests.** `tests/mls-shared-projections.spec.mjs` (its first three tests fail on main). `progress-loading.spec.mjs` moves its clock 6 minutes on to force
the download it holds.

**/code-review:** three findings, all in the Simulator, all fixed: a swap made while it waited could put a player on both the
starters and the bench; with Sleeper down it ran on season averages without saying so; it ignored a sync newer than the copy.

**Left as is:** `sim/playoffOdds.js` still keeps later weeks' projections for the whole visit; asking every 5 minutes would download more, not less.

## Q2b — Finished weeks' transactions and matchups kept in IndexedDB

From Q2's research (network.md, card 2). No visible change, so no CHANGELOG line and no screenshots.
**Benton (2026-12-23):** a week is finished two NFL weeks later; Sync All forgets only the most recent finished week; fine to
merge without him.

**What changed**
- `js/mls/leagues/finishedWeeks.js`: `leagueTransactions` and `leagueMatchups` read a finished week from IndexedDB, else ask
  Sleeper and keep the answer (`finished_<season>_<week>_<kind>_<league id>`). Without IndexedDB they ask, as before.
- Used by the Roster tab's past trade, the playoff chances (finished weeks the records lack) and the Scoreboard's Regular
  season, Playoffs and Full season views. As before, a Refresh there re-reads only open weeks and rounds
  Sleeper hasn't settled, so a correction to an older finished week isn't picked up (what Benton's terms accept).
- Kept only for a league of the season being played (`league.season`, set at sync since E1) while Sleeper's `season_type`
  (new `State.currentSeasonType`) is regular or post. Otherwise a preseason week 3, or a league renewed in January, would have
  kept an unplayed week 1 for good. A league last synced before E1 starts keeping weeks at its next sync.
- A Sync All you tap forgets the week; the starter alert's quiet one doesn't.

**Requests** (`npm run network`, one league at week 14): the Roster tab on a later visit, 14 → 2. The Regular season view on a
later visit, 14 matchups a league → 0 at week 16 (the spec).

**Recent drops is unchanged** (Q2 counted it as a saving): it reads this week and last week, and last week isn't finished under
the two-week rule. Its drops decide who is on waivers, so it should stay fresh.

**Tests.** `tests/mls-finished-weeks.spec.mjs` (its trade, Sync All and season tests fail on main).

**/code-review:** three findings. Fixed: a Sync All tapped while the quiet one ran, or before Sleeper's week was known, forgot
nothing. The third was this entry overstating what Refresh re-reads.

**Left over**
- The Scoreboard's week arrows and the Lineup tab's past weeks (`week/thisWeek.js`) still ask for a finished week once a visit;
  `leagueMatchups` would fit there.
- `scout/faabHistory.js` keeps its bids by the week number alone, so it has the preseason and renewed-league gap guarded here.
  FAAB suggestions are off by default. Not changed: a separate bug, to ask Benton about.
- Old seasons' entries are never deleted (S63 may read them).

## P1 — Research: Yahoo and ESPN leagues

Research only; no app code. [`platforms.md`](platforms.md) has the table (platform, public or private, app), the no-API ways in,
player matching, sources, and what couldn't be checked.

**Findings (2026-12-22).**
- Yahoo's Fantasy API has been by application since 2026-07-22 (approval, a signed agreement, about 3 to 8 weeks reported, one
  refusal found). It needs a Pages Function for the sign-in. Its general API terms touch the tip jar, competing tools and keeping
  data past 24 hours; the Fantasy agreement itself wasn't readable.
- ESPN's API is undocumented; private leagues (the default) need the user's login cookies; Disney's terms bar script access.
- NFL.com's fantasy game moved to ESPN this year.
- Pasting a copied rosters page works in two open-source tools. A whole-league paste could fill `globalRosterMap` and
  `globalPosMap`, so waivers, trades and Power Rankings would work for manual leagues.
- Matching by `normalizeName` is enough: no two active fantasy players share a name, and 2 of the top 300 need an alias.

**Recommended:** paste import first (proposed S67, then S68 for Draft Strategist); no ESPN API; decide on applying to Yahoo in
mid-May. X1 agrees: P1 owns the paste import, which takes plain text from any source.

**Benton's decision.** 2026-12-23: paste import first, as recommended (S67, then S68, before August); Yahoo's API decided in
mid-May.

**Left over.** S67 needs real copies of an ESPN and a Yahoo rosters page (computer and phone); no one has confirmed Yahoo's
whole-league page or copying on a phone.

## X1 — Research: a Chrome extension

From the owner, 2026-11-12. Research only; no app code, no `CACHE_NAME` bump.

**Where.** [`extension.md`](extension.md): what an extension, a bookmarklet and a paste could each do, sizes, stores, terms, sources.

**Findings**
- Sleeper leagues gain nothing. For Yahoo and ESPN rosters it saves seconds over P1's paste import. Only a live draft
  needs one: ESPN's, and Yahoo's if its API (by application, P1) doesn't work out. Chrome on phones doesn't run extensions.
- Yahoo's and Disney's terms both bar reading pages by script, for a bookmarklet too.
- Tested with a throwaway extension in Chromium, content rules enforced: it can write to an open `/lineup/` tab; a page can
  open `/lineup/#<data>` with up to 1.5 MB (the app replaces an unknown hash with `#setup`, so an importer must read it
  first); W9's and W12's framing rules block the site inside an extension's side panel.

**Recommendation.** Not now: P1's paste import first, taking plain text so a bookmarklet or extension could feed it later. Look
again in June, only for live draft sync.

**Owner's decision.** 2026-12-23: not now, look again in June (as recommended). No cards from X1.

**Not checked.** Yahoo's and ESPN's pages, which this session couldn't open.

**/code-review:** nothing in these files. It flagged `js/shared/ui/easterEggs.js` (E1, already on main): `onKey` reads
`e.key.length` without checking `e.key`, which can be missing when Chrome autofills. Not run or fixed here; reported to Benton.

## L1 — Research: sign-in and device sync

From the owner, 2026-11-08. Research only; no app code, no `CACHE_NAME` bump.

**Where.** [`sign-in.md`](sign-in.md): the options (send with a code, linked devices, passkey or email, Google or Apple, the
Sleeper username, your own Google Drive), what each costs and holds, sizes, security, sources.

**Findings (2026-12-23)**
- No planned card needs accounts: web push (N5 to N7) signs up per browser, K7 is an honor switch, Yahoo has its own sign-in.
- 20 synced 12-team leagues and a 400-player ranking list: 855 KB in localStorage, 116 KB compressed and encrypted, so one KV
  entry holds it. Measured with made-up teams, not a real backup.
- Safari deletes a site's saved data after seven days of Safari use without a tap on the site (MDN). The app never calls
  `navigator.storage.persist()`.
- Sending email to users from Cloudflare needs the $5 plan. Sleeper has no sign-in, so its username can't protect data.

**Recommended:** no accounts. Proposed S69 (Send to another device: a one-time, one-hour, 12-character code, encrypted in the
browser; after F40, by mid-July) and F55 (ask the browser to keep saved data, and suggest a backup at season's end; January).

**Owner's decision.** 2026-12-23: send with a code, no accounts (as recommended). S69 and F55 go into the runbook.

**Not checked.** Anything on a real iPhone; WebKit's and Google's own pages (blocked here).

**/code-review:** two findings, both fixed in the write-up: S69's Replace must clear only the keys it was sent (F39's restore
clears the whole app's), and it needs a list of per-device keys, which Export Backup includes today.

## U2 — Research: onboarding for new users

From the owner, 2026-11-08. Research only; no app code, no `CACHE_NAME` bump.

**Where.** [`onboarding.md`](onboarding.md): the first visit walked through in both apps, Material 3's answer, three options
with mock-ups (`onboarding/`, drawn on the real pages with the tests' leagues), libraries, proposed cards.

**Findings**
- To a first useful result on a phone: Lineup Strategist 5 taps and a username, Draft Strategist 3 taps. In both, the button
  that matters is over 1,000px down, and Import All My Leagues is the quietest button on its form.
- Material 3 has no tour, but its persistent rich tooltip may appear on page load to explain something new.
- Driver.js is MIT, 17 KB; Shepherd.js and Intro.js are AGPL-3.0. A module of our own for single tips is about 2 to 3 KB.

**Recommendation.** A start card that holds the first step itself (U2a Lineup Strategist, U2b Draft Strategist), then a few
one-time tips (U2c). No tour.

**Bugs seen on main** (Benton, 2026-12-23: fix both now, as their own change, F56)
- After a first Import All, Add/Sync League folds and the page is left at the bottom, on the Ko-fi buttons.
- The checklist says "Weekly rankings (needed for the Lineup tab)", but the Lineup tab uses the ROS rankings without them.

**Owner's decision.** 2026-12-23: the start card, then a few tips, as recommended. Cards to add to the runbook: U2b by the end
of June, U2a by early July (not beside S67), then U2c in mid-July.

**/code-review:** one finding, fixed: U2a was set for late August, after the tips that build on its screens.

**Not checked.** The usability and tour-completion figures are from search summaries; their pages couldn't be opened here.

## U3a — Player card: tap a name for his card (Lineup Strategist)

Phase 1 of player-card.md. A player's name anywhere in Lineup Strategist opens his card in the shared sheet: injury and depth
chart, this week, buttons, ranks and market, last three games, every league he's in.
**Benton (2026-12-23), from mock-ups on his leagues, "A for all four":** names look as they did (underlined on hover on
computers); a Lineup row's points open the card too; one row of buttons under This week (yours: Shop him, plus Lock and Don't
start from a Lineup row; another team's: Trade for him; available: Check him on waivers); auto-sub and badge meanings folded.

**What changed**
- `js/shared/ui/playerCard.js` (new): the shell (U3c will reuse it), `playerNameHTML`, `linkPlayerNames` for names in sentences,
  `wirePlayerNames` (one listener on the body). A name is a span with a button role, so long names still wrap and cut off.
- `js/mls/playerCard.js` (new): the sections and buttons. The league is the one whose card or list the name is in, else the
  active one. A section with nothing to show is left out.
- S57's stat sheet and S32's details are gone as sheets: `week/statSheet.js` and `render/lineupDetails.js` now give the card its
  parts. "No earlier games this season" is gone (the section is left out); "didn't load" stays.
- A phone row's "+N" is no longer a control: his name's target covers the column. A who-to-root-for row still opens his leagues,
  from anywhere but his name.
- `playerMapSlim.js` keeps the two depth chart fields (version 2: each browser downloads the player file again once).
- Share images and exports keep plain names.
- **After the user pass, Benton picked:** the market rank's date in the credit line, and "Week 15" in place of "Weekly" on its tile when the
  upload is an older week's (`rankings/uploadWeek.js`: by date, or the set's name). Kept: the "···" after names on phone Lineup rows,
  though the arrow by the points opens the same card (he worries a name alone won't look tappable).

**Tests.** `tests/player-card.spec.mjs`; the stat sheet's and details' specs moved to the card.

**Re-taken screenshots** (8, by CI): the Guide (new wording) `mls-league-guide-part2`, `3` on desktop and `part2` to `5` on
phone; `mls-league-lineup` and `mls-league-roster` on phone, where the bye after a name moves by less than a pixel (his name is
its own element now).

**/code-review:** six findings, all fixed: a name in another league's matchup or recap line opened the card on the active league;
a card opened while Sleeper's player file downloaded kept missing stats; market values not known to be FantasyCalc's (no format kept with
them: an uploaded file, or an old fetch) were called that, now just "Market", and an uploaded file's
positions ("WR12", "D/ST") weren't understood in two places; names in tooltips (Power Rankings, trades) didn't answer a tap (by
pointer only: in the Tab order they'd add hundreds of stops); Refresh on a card over an earlier week's Scoreboard refreshed that
week.

**Left over.** U3b (game log, season totals), U3c (Draft Strategist).

## F21 — A Sleeper draft hands off as its synced league

**What.** Send to Lineup Strategist always made a manual `handoff_` league, even for a draft synced from Sleeper. In a dynasty
league that was only the rookies: 3 players, where the real roster has 33.

**Where.** `js/mds/handoff.js` sends `leagueId`, `username` and `stillDrafting` (Sleeper's draft status; the pick count if it
doesn't answer) when the draft has a league. `js/mls/leagues/handoff.js` words the banner from them and runs `processSleeperData`, as Add League does.
Without a `leagueId`, the old import is unchanged. No new storage key. The banner's layout is in `css/mls.css` (`.mls-handoff`).

**Behavior worth knowing**
- A league that moved to its renewed season is found by `renewedFrom`. One still saved under last season's id gets F35's
  question about moving it; the banner stays until the league has moved and is opened.
- The hand-off stays in storage until a sync works, so a failed one can be tried again from the banner.
- An empty roster has two messages: before the draft ends, and otherwise (chopped from a guillotine league; found with a real one).
- The banner put the league's name in as HTML; it's escaped now.

**Benton's decisions** (2026-12-23, all as suggested): open and sync a league that's already here; leave older `handoff_`
leagues alone (his backups have none); add the real league even when the draft isn't finished.
From the user pass, both fixes: the league's card scrolls to the top of the screen afterwards (`revealActiveLeagueCard`'s `toTop`,
clear of the toast), and the phone button is 44px tall.

**Tests.** `tests/mls-sleeper-handoff.spec.mjs`. Also run against the live API with two of his 2026 drafts.

**Not checked.** A draft in progress on the live API: all his were complete, so that Sleeper fills redraft rosters only when
the draft ends is an assumption. The toast reads the roster it got, so it's right either way.

**/code-review.** Four findings, all fixed with a test: switching leagues during the sync pulled you back; "Not now" on a
renewal used up the hand-off; a draft that ended with spots unfilled read as still going; a hand-off with no named players
vanished.

**Re-taken screenshots** (the Guide's line about the hand-off): `desktop/mls-league-guide-part1` to `part3`,
`phone/mls-league-guide-part1` to `part5`. Taken again after U3a merged, which changed the same Guide pages.

## S49 — Manual leagues: scoring settings, and projections by each league's scoring

**What changed**
- `js/mls/scoring.js` (new, pure): `leaguePoints(row, league)` takes Sleeper's preset total and adds, for each rule the league
  sets differently, the difference times the stat. `leagueScorer(league)` is the function the Simulator, win chances, playoff
  odds, waivers, stat sheet and Scoreboard now take where they took a `pts_ppr`-style key.
- `js/mls/leagues/manualMatch.js` (new, pure; the matching moved out of `manualInjuries.js`): a manual player's Sleeper id is
  kept beside his own as `sid` (`null` = no match, missing = not looked up yet). His own id stays, for locks and saved lineups.
  His team and position are filled in from Sleeper (a typed position Sleeper also lists stays). Looked up after the first
  paint on each visit, when he's added, and on Sync All.
- Once a manual player's game is final his row shows his points, from the week's stats (`lineup/gameInfo.js`). Before, the
  Lineup tab asked Sleeper for a matchup in a league that doesn't exist.
- League Setup has the three drop-downs for manual leagues; they write the `pprVal` and `scoring` a synced league has. Market
  comparison follows them too.
- A manual player's id now ends in his place on the roster: two added in the same millisecond got the same id.

**Checked.** Week 15 of 2026 in the owner's 18 Sleeper leagues: every offense (3,768), defense (64) and kicker (11) score matches
Sleeper's own; the old way was off for 1,369, 43 and 11.

**Owner's decisions (2026-12-23).** Match by name; three drop-downs only, starting on PPR; Sleeper leagues use their full scoring
everywhere projections appear. After the user pass he took both fixes (team and position; real points).
The Future column for manual dynasty leagues waits for the paste import (S67): it lives in Power Rankings, which needs every
team's roster.

**/code-review:** four findings, fixed: a cut player became his namesake; without projections a corrected position left him in
the wrong slot; the open Lineup tab could miss the redo; a defense was matched only by Sleeper's own team code.

**For S67.** `manualMatch.js` can match a pasted league. The Future column needs the paste to fill `globalPosMap` for the whole
league.

**Screenshots.** Only the Guide's change, for its new scoring line: desktop `mls-league-guide-part1` to `part3`, phone `part2`
to `part5`. Re-taken by CI, again after U3a and F21 merged. U3a's card scores with
`leaguePoints` too.

**Left over**
- Sleeper's projections hold no yardage bonuses, so those count only once they happen.
- A manual player's Lineup row has no stat line, and its points aren't a button; his name opens his card (U3a), which uses `sid`.

## F56 — A first league leaves the page at the bottom; weekly rankings called needed

Two bugs found in U2's walk through a first visit. Benton, 2026-12-23: fix both, as their own change.

**What changed**
- `js/mls/leagues/setupFolds.js`: when the first league folds Add/Sync League on the Dashboard, the page goes to the top, where
  Setup Progress shows the next step. It used to end at the bottom, on the Ko-fi buttons. The same happened with Sync Sleeper and
  Create Manual, so the fix is in the fold, not in Import All. Later leagues and page loads don't move the page.
- `js/mls/init.js`: the checklist's third step reads "Weekly rankings (optional)" and says the Lineup tab uses your ROS rankings
  without them, as `optimizeLineup` does. The Lineup tab's welcome list and the Guide say the same.
- Benton, 2026-12-23, after the user pass: Setup Progress counts only the league and ROS steps ("1 of 2 done") and goes away once
  both are done. The Weekly card's outline goes with it. With no rankings at all, the Lineup tab lists both kinds.

**Tests.** `tests/mls-first-league.spec.mjs`: the three ways to add a first league and the wording fail on main.

**Screenshots re-taken** (desktop and phone): `mls-empty-setup`, `mls-league-setup`, `mls-league-lineup` and `mls-league-roster` (the
checklist's wording and count), and every `mls-league-guide-part*` (one longer line moves the rest).
The Guide's, and the phone's lineup and roster, were taken again after U3a, F21 and S49 merged, which changed them too.

**/code-review:** no findings.

## W7 — Safari's engine (WebKit) on every pull request, and a VoiceOver checklist

**What.** `tests/webkit.config.mjs` runs every spec but the screenshots in WebKit at phone width; `check.yml`'s `webkit` job runs it on
pull requests, 4 shards of about 8 minutes beside the others, not required yet. How it works, and the checklist for Benton to run
with VoiceOver: "Safari's engine (WebKit)" in `docs/TESTING.md`.

**Benton's decision.** 2026-12-23: all of them, on every pull request; optional at first, required after two steady weeks; no screenshots. The
app fixes below stay in this card, the reload one included (his OK, 11:30 AM).

**What failed in WebKit** (27 of about 900 before any change)
- Real, in the apps:
  - Back on the Dashboard, or on the Scoreboard from a lineup, your place moved as the parts above filled in (`holdSpot`, `js/mls/nav.js`).
  - The Scoreboard's player search kept the old name when tapped (`js/mls/week/thisWeek.js`).
  - The rankings preview opened scrolled down to its first button, not at the top (`js/shared/ui/focusTrap.js`).
  - A reload went to the top (found by F56's spec): WebKit puts the place back before the app draws, and the first tab's scroll to
    the top undid it. Now kept in sessionStorage, `mls_reload_spot` (`returnAfterReload`, `nav.js`). Also fixes the Scoreboard in Chrome.
- The tests': WebKit's wording for content rules and for requests a reload cuts off (`helpers.mjs`), no `Touch` constructor, boxes
  rounded to whole pixels, a clipped name counted as on screen, and three specs that confirmed a preview before it showed.
- Skipped there, each with its reason: DevTools (`tap-feedback`, one step of `progress-loading`), a service worker's own requests
  (`sw-html-for-asset`), a mouse wheel, violation events inside a worker.
- Not a problem after all: the Tracker 9px too wide at 320px (it fits in the site's own font), and the ROS button's tap area
  (one pixel of rounding).

**For W13.** WebKit ignores the content rules while they're Report-Only with nowhere to report to, so W12's trial week says nothing
about Safari. The WebKit run enforces them (`CSP=enforce`) and nothing of ours is blocked, with outside services stubbed.

**/code-review:** three findings, all fixed: `holdSpot` pulled the page back after a link to another part of the Dashboard, and after a
tap on the iPhone's status bar (now it stops when the page is scrolled further than its height changed); the menu could reopen
scrolled down (`focusTrap.js` puts an overlay back at its top). Tests in `league-switch.spec.mjs` and `sheet.spec.mjs`.

**Left over**
- Make `webkit` required once it has been steady for two weeks.
- Draft Strategist's same jump to the top on a reload: fixed in F57.
- The VoiceOver checklist hasn't been run yet, and the four fixes haven't been tried on a real iPhone.

## F40 — Say so when the browser's storage is full

**What.** About 60 places in Lineup Strategist wrote leagues, lineups and ranking sets straight to localStorage, and only Sync
All named a full one. Elsewhere the write threw: a rankings upload left its window open, and a lock looked saved until a reload.

**Where.** `js/mls/save.js` (new) is the one way to save leagues, lineups (with their rankings stamps), locks, Don't start marks
and ranking sets. `js/shared/storage/writeAll.js` (new) writes keys that belong together, all or none. A few flags the app keeps
for itself (the open league, "seen" flags) go through `saveQuietly`. No new storage key.

**Behavior worth knowing**
- The message comes after the action's own toast, so "Rankings loaded" can't cover it. One per action.
- A save you didn't ask for (a lineup redone when a tab opens) is mentioned once a visit.
- The change stays on screen until a reload, and the next save that fits keeps it. A rankings upload is undone instead: its set
  wasn't saved, and a league pointing at it would have no rankings after a reload.
- A batch (Optimize All, Sync All) no longer writes lineup stamps on its own: a stamp without its lineup would make an old
  lineup look current.

**Benton's decision** (2026-12-23): leagues, lineups and rankings (suggested), not leagues alone, and no move to IndexedDB. His
backups hold 1.1 to 1.4 million characters with 19 leagues, 21 to 27% of Chrome's 5.24 million. Draft Strategist shares that
limit and wasn't measured (about 170 characters a player, per draft).

**Tests.** `tests/mls-storage-full.spec.mjs`, with storage really filled; `tests/unit/writeAll.test.mjs`.

**/code-review.** Six findings, all fixed: a reload could open on a league that wasn't saved; Unlock All and a single sync could
fail without a word; last week's locks could outlive the week; a hand-off was thrown away when its league didn't fit; "not
saved" could show when only the change chips didn't fit; a ranking set could be kept without its league pointing at it.

**Not covered.** Settings, market values and Draft Strategist's draft state still save directly. Safari's limit wasn't checked.

## U3b — Player card: his game log, last weeks' bars and season totals

Phase 2 of player-card.md. Under the ranks, the card shows his points in the last eight weeks as bars with his season average, five
season totals with his position rank, and an All games fold with every week: opponent, line, snap share and points.

**What changed**
- `getPlayerSeason(id, season, { through })` in `js/shared/api/sleeperStats.js`: Sleeper's per-player endpoint, by week and by season
  (two small requests). One IndexedDB copy per player and season (`player_season_`), asked for again once a newer week has
  finished, or a day later if it was stored within four days of his last game (stat corrections). The week being played is never in it.
- `js/shared/ui/seasonStats.js` (new, pure): the log, bars, totals and All games. U3c uses both for last season.
- `js/mls/week/statSheet.js`: every earlier week is scored with `leaguePoints`, so S57's fallback to Sleeper's standard totals and
  its requests for old matchups are gone. The Earlier games list went with them (`earlierGames` in `statLine.js` too).
- His rank (WR3 in half PPR) is Sleeper's own, in the preset nearest the league's; one in the league's scoring would need every
  player's season.

**Checked** on 2026-12-23 against three of the owner's leagues, six weeks each: 482 player-weeks, every score equal to Sleeper's own.

**Benton's decisions (2026-12-23), from sketches on his leagues.** As pictured: eight weeks, not the whole season; Earlier games goes.
Then: Targets for running backs too. It took Snaps' place in their five totals (carries and targets already show their use); each
game in All games still has his snap share.

**Tests.** `tests/player-season.spec.mjs`, `tests/unit/playerSeason.test.mjs`, `tests/unit/seasonStats.test.mjs`; the stat sheet's
specs moved to the new parts. `playerSeasonFixture` (helpers) answers the endpoint from the weekly fixtures.

**After the user pass** Benton took Target % (his share of the team's targets in the games he played: under Targets for RB, WR and
TE, and on each game). Sleeper answers the same endpoint for a whole offense (`TEAM_CIN`, `rec_tgt` by week), so it's one more
small request per team and season, kept the same way; a traded player's games each count against that week's team
(`withTeamTargets`). Missed games in a row fold into one line (he had no strong view).

**From `/code-review`** (all seven fixed): a game without a point counts as 0 (Sleeper leaves its totals out, so the average was
too high); weeks without a row, as on injured reserve, read "Did not play" and fold too; no "0% of snaps" for kickers; slow season
totals or a failed request no longer hide weeks the browser has (it names the week that didn't load); every week counts in Sleeper's
"off" season; an empty season is kept only a day; a late redraw keeps the focus on All games.

**Screenshots re-taken** (the Guide's sentence about a player's card names the new parts, so what's below it moves): desktop
`mls-league-guide-part2`, `part3`; phone `mls-league-guide-part3`, `part4`, `part5`.

## F57 — A reload keeps your place in Draft Strategist on iPhones

**What.** Confirmed in WebKit on main: a reload went to the top on all six tabs, the Dashboard included (its start-up never
scrolls, so the first tab's `scrollTo(0, 0)` wasn't the only cause). Chrome puts the place back by itself.

**Where.** `returnAfterReload` in `js/mds/ui.js`, called for the first tab shown (`init.js` for the Dashboard). The place is kept in
sessionStorage, `mds_reload_spot`, as { tab, y, pos, playerId?, top? }. It's simpler than Lineup Strategist's (`js/mls/nav.js`), so the two aren't
shared: every Draft Strategist tab is drawn whole from storage at once, with nothing filling in above your place later.
It's also saved when the page is hidden, since a phone can drop a background page without a `pagehide`.

In the Tracker the place is a player, not an offset (`topPlayer`, `holdPlayer`): the cards' stand-in heights
(`content-visibility`) come back on a reload, so deep in a long list the offset is someone else.

**Benton's decision** (2026-12-23): the Tracker's position filter comes back on a reload too, since the place is one in the
filtered list. A restored backup and Hard Reset start on All.

**Tests.** `tests/mds-reload-place.spec.mjs`: failed on main in WebKit on every tab, passes with the fix. No screenshots changed.

**/code-review.** One finding, fixed: the offset in a long Tracker list (above; a 300-player test landed a player off).

**Left over**
- Not tried on a real iPhone.
- Lineup Strategist saves its place on `pagehide` only, not when the page is hidden.

## F55 — Keep saved data from being cleared (Safari's seven-day rule)

**What.** From L1. Safari can delete a site's data after seven days of use with no tap on the site, and the app never asked it
not to.
- `js/shared/storage/keepStorage.js` (new) asks the browser to keep the data, once a visit, only when something is saved
  (leagues in Lineup Strategist, rankings in Draft Strategist). A no is asked again next visit: Safari and Chrome weigh how often
  you come, and show nothing. Firefox is never asked, because it puts up a permission window (MDN).
- `js/mls/seasonBackup.js` and `seasonBackupRule.js` (new): the Dashboard's "Done for the season? Save a backup." banner, from the
  week no league's title is yours to win any more, through March. A 3rd-place or consolation game doesn't hold it back.
  `titleOutOfReach` (`js/mls/week/playoffBrackets.js`) reads the brackets the Dashboard already loads; a league it can't tell
  yet holds the banner back, and one without playoffs (manual, guillotine) counts until week 18.
- ✕ or any Export Backup answers it for that season (new key `mls_season_backup`, the season's year). It stays away while the
  browser has agreed to keep the data. It names Safari in Safari, "Your browser" anywhere else.

**Benton's decisions** (2026-12-23): a banner on the Dashboard, not a pop-up; Lineup Strategist only, nothing after a draft; shown as
soon as your own season is over, not on a fixed date, since people knocked out early may not come back.

**Screenshots.** The banner changes none: the fixtures' clock is in September. `desktop/` and `phone/mds-draft-tracker.png` are
re-taken for an unsteady test, not an app change: the Tracker skips off-screen cards (`content-visibility`), and a skipped card
kept its real height or the placeholder's by timing, so the cards below moved a pixel in some runs, on main too (4,545 px).
`tests/hide-transient.css` now draws every card, so the shots also show the last players instead of empty boxes.
F57's filter test read the same cards by `innerText`, empty until one is drawn, and failed once on CI: it reads `textContent` now.

**Tests.** `tests/keep-storage.spec.mjs`, `tests/mls-season-backup.spec.mjs`, `tests/unit/keepStorage.test.mjs`,
`tests/unit/seasonBackup.test.mjs`.

**/code-review.** Six findings, all fixed: a win, or a bracket Sleeper hadn't filled in yet, could read as out (I also added: missing the
playoffs counts from Wednesday, when Sleeper's bracket has the last regular week); ✕ didn't hold with
storage full; restoring the backup asked again; an export before the week loaded didn't count; a league you left held the
banner back.

**Not checked.** Nothing was tried on a real iPhone, including whether Safari says yes. MDN says data a browser agreed to keep is
skipped when it clears sites, but doesn't say so for the seven-day rule itself.

## U3c — Player card in Draft Strategist: last season, ADP and the T-Score

Phase 3 of player-card.md. A tap on a name on the Tracker, Queue, Team tab, Board or Recap opens U3a's card: who he is, your
rank and tier beside ADP and the T-Score, Pick, Taken and Queue (or Undo), then last season.

**What changed**
- `js/mds/playerCard.js` (the card) and `js/mds/cardFacts.js` (pure: which season, which scoring, the ADP gap, "3.04"). Names are
  U3a's `playerNameHTML`; on the Board the tap area is the whole filled cell.
- Last season is U3b's `getPlayerSeason` with no `through` (a finished season is kept for good) and its bars, all 18 weeks, scored
  in the loaded ADP's format, PPR without one. At 18 columns `seasonBarsHTML` stands BYE and DNP on end: side by side they overlapped.
  His share of the team's targets joins once his team's season has answered.
- `renderBoard()` ends with `refreshOpenCard()`, so a pick Live Sync brings in shows on an open card. The page's shortcuts and tab
  swipes wait while a sheet is open.
- A value from your own file or pasted is labelled Market, not ADP, and isn't compared with your rank: it can be an auction
  price. Fetched ones carry `adpFrom` ('ffc' or 'sleeper') on the player; ones fetched before this say Market until refetched.
- The slimmed player map keeps `college` (`PLAYER_FIELDS_VERSION` 3, so each browser downloads the map once more).
- `js/shared/ui/tips.js`: a one-time tip, "Tap a name for his stats", under the first name on the Tracker and on Lineup
  Strategist's Lineup tab. One tap on it, or any card opened, puts it away for good (`mds_tips_seen`, `mls_tips_seen`: lists of
  ids, so U2c's tips can reuse them). It's a line in the page, covers no button, and stays off during Live Sync and out of the
  lineup's PNG. Specs have it hidden unless they ask (`openApp(..., { tips: true })`), so no screenshot shows it.
- `ordinal`, `INJURY_STATUS` and `injuryWords` moved from `js/mls/playerCard.js` to the shared card.

**Benton's decisions (2026-12-23), from mock-ups.** Draft info first, last season below it. Names open the card during a live draft
too. A rookie shows the tag and his college (the tag alone was suggested). After the user pass, both fixes offered: 2025's byes in
`byes.js`, so last season says BYE, and the Tracker's Value or Reach badge on the card (at the pick he went with, once drafted).
He also took the one-time tip, over a dotted underline or an icon on every name, and wanted it in Lineup Strategist too. Everyone
sees it once, people with leagues included (onboarding.md's rule to skip them is for tips about screens they know).

**Tests.** `tests/mds-player-card.spec.mjs`, `tests/one-time-tips.spec.mjs`, `tests/unit/cardFacts.test.mjs`.

**From `/code-review`** (all five fixed): the badge counted picks differently from the Tracker in a synced draft (`pickOnClock`);
an auction value could pass as ADP after switching drafts; a rookie only Sleeper knows about said "No games last season"; a file
with no positions gave "FLEX4"; the injury was the one from when your rankings were loaded.

**Screenshots re-taken** (the Guide's Player Cards line moves what's below it): desktop `mds-empty-guide-part1`; phone
`mds-empty-guide-part1`, `part2`.

## S66 — Share any team's roster from Power Rankings

**User-visible.** Each Power Rankings row has a share icon on its label's line (beside the name, long names on a phone leave no
room). It opens S39's sheet for that team: the image leads with the team, then the league and format. Your own row opens Share
roster. No connection: the sheet says so, with Try again. The image now draws at once (below).

**Benton's choices (2026-12-23), from sketches.** An icon on every row, not one button with a team list. As proposed: his ranks
off by default with the same switch, and nothing more kept by the sync.
After the user pass: the icons gray, not blue (they competed with the green and red ranks); his own row keeps its icon; the other
exports' slow drawing is its own card, F60.

**What the sync would have cost.** Keeping team, injury, taxi and IR for every league mate: 5,017 players in his 19 leagues, about
189,000 characters on 490,000 (+39%), against storage with a 5 MB cap (F40). So `openTeamRosterShare` (`js/mls/render/rosterShare.js`)
asks Sleeper for the league's rosters on the tap (one request, 11 KB, 0.05 to 0.3 s) and reads players from the saved player map.
Teams are matched by roster id with S29's `makeOwnerOf`; two teams with one name are one row, so they share as one.
`rosterPlayersFrom` (`js/mls/helpers.js`) is the sync's own code for your roster, moved out so both use it.

**Drawing was slow.** html2canvas copies the whole page before drawing one element: 6.7 s with his 19 leagues, on Share roster too.
`ignoreElements` now leaves out everything but the card: 0.23 s, and the image is byte for byte the same.

**Tests.** `tests/mls-share-roster.spec.mjs`: a rival's text, image and ranks, taxi and IR read live, no connection then Try again,
a team with no players, your own row.

**/code-review.** One finding, fixed: a league saved without `teamNames` (before S21, or an old backup) said every rival had no
players; there the team is found by its players.

**Screenshots re-taken** (the Guide's new sentence moves what's below it): desktop `mls-league-guide-part2`, `part3`; phone
`mls-league-guide-part4`, `part5`.

**Left over.** The other exports (`js/mls/trade/export.js`, `js/mls/week/thisWeek.js`, `js/mds/export.js`) copy the whole page the
same way: fixed in F60.

## F60 — Image exports: slow, and stuck when a player photo never loads

From Benton, 2026-12-23: "I've had issues with image export lately." He hasn't said which; these are what turned up.

**Causes** (Export Lineup, Export Trade, Export Recap, Draft Strategist's Export Team)
- **Slow.** html2canvas copied the whole page first, as S66 found for Share roster.
- **Stuck for good.** Its copy isn't lazy: it asked Sleeper for every player photo on every tab again (up to 154) and waited for
  all of them with no time limit. If they never answered, no image and no message, the button left at "Capturing…". No image
  shows a photo, so they were never needed.
- **A second tap** while one was being made saved "Capturing…" as the label to put back, and made a second file.
- Export Team's button lost its camera icon after an export.

**Fix.** `drawImage(element, { swapped, ...options })` in `js/shared/ui/exportImage.js`, used by all five: only the element, what's around
it and the styles are copied, without other sites' pictures. `swapped` (Trade, Recap) skips the element's old content too.
Export Team reads Include Draft Recap from the live page, since the copy no longer holds it.

**Measured** with his Dec 22 backup (19 leagues) and photos answering in 120 ms, before and after; a phone here is Chromium at
390 px with the processor slowed 4 times:

| | computer | phone |
|---|---|---|
| Lineup | 7.1 s, 0.6 s | 32 s, 2.8 s |
| Trade | 7.4 s, 0.2 s | 34 s, 0.6 s |
| Recap | 5.2 s, 0.2 s | 26 s, 0.7 s |
| Team | 3.7 s, 0.3 s | 18 s, 1.0 s |

**Benton's choices (2026-12-23).** On phones the four exports open the share sheet, as Share roster does (`shareOrSaveImage`, same
file); a phone is a touch screen with no hover, so computers that can share still save a file. A share needs a recent tap: when
drawing used it up, a toast offers Share. And Export Lineup leaves out "Next lock" and "Bench in Sleeper".

Before those, three images were identical to main's; Export Lineup's differed only at the FLEX badges' borders, by a fraction of a pixel.

**/code-review.** Two findings, fixed: a finished image that couldn't be saved gave no message; Trade and Recap could be measured
before the site's font was in their copy (`fontsReady`). Round 2: one, fixed: the colors are rewritten from the
copy's `body`, not from the element html2canvas passes, which ten specs' wrappers leave out.

**Round 2: "Export failed" on Benton's phone** (Dec 23, right after the first pull request went live; on any device). html2canvas throws
on a computed `color-mix()` anywhere in the element, even hidden. The dotted line under a ranked opponent ("vs CIN 8", S31) is one, so
Export Lineup failed for anyone whose Weekly file has opponents, since S31. Neither the fixtures nor his Dec 22 backup had any on the
Lineup tab. `drawImage` now rewrites such colors as `rgba()` in the copy. With his Dec 24 backup every league's lineup exports, and
Trade, Recap and Share roster too. The images look the same as before.

**Tests.** `tests/export-colors.spec.mjs`: opponents on the lineup, a mixed color in the others, and that it's drawn right (all fail
on main); `tests/unit/imageExports.test.mjs`: nothing else calls `html2canvas()`. `tests/export-hangs.spec.mjs`: photos that never answer, a second tap, the button afterwards. All four fail on main.
`tests/export-share.spec.mjs`: the share sheet, closing it, a tap that ran out, a computer, and the lineup's notes.

**Left over.** Not tried on a real phone. Safari's engine runs the spec once there's a pull request.

## Q3 — Research: commissioner tools

From the owner's notes of 2026-11-21. Research only; no app code, no `CACHE_NAME` bump.

**Where.** [`commish.md`](commish.md): ten ideas with value, size and home, what Sleeper and others already have, sources.

**Findings (2026-12-23)**
- Sleeper already has league history, weekly awards in chat, a dues tracker and payments, so those are a skip. No sign in search
  results of a bad-lineup list or a Max PF draft order.
- Lineup check, tried on seven leagues, weeks 1 to 15: 93 starts on bye or empty, from 23 of 74 teams, and 110 inactive
  starters (no `gms_active` in the week's stats). The API doesn't say when he was ruled out or whether an auto-sub covered him (F32).
- Draft order from `ppts` and the bracket matched 36 of 36 slots in three real 2026 rookie drafts.
- `is_owner` in a league's users marks its commissioners. `latest_league_winner_roster_id` is last season's until the season ends.

**Recommended:** S70 lineup check and S71 rookie draft order, on a Commissioner page only commissioners see; S72 head-to-head
records after S63; S73 settings comparison only if S70 or S71 is built. IDs are provisional.

**Owner's decision.** 2026-12-23: build the lineup check and the draft order (as recommended). Not picked: S72 and S73.

**Proposed cards** (one builds the Commissioner page, the other adds to it; both ask him to confirm a sketch first)
- S71, rookie draft order, ~10k: January, after S20. Three rules (all but the finalists by Max PF; only non-playoff teams by Max PF;
  reverse standings), traded picks, extra picks and moves by hand, provisional until the final, copy or image. Builds the page.
- S70, lineup check, ~10k: after S71, before week 1 of 2027. Every league you run, by week, a count per team, dismiss, Copy post.
  Byes and empty slots count; inactive starters in a league with auto-subs go in a separate "check in Sleeper" list.

**Not checked.** Sleeper's help pages and the history sites, which this session couldn't open (read through search results).

**/code-review.** One finding, fixed: the lineup check ignored auto-subs, which all seven leagues use (it had counted 203).

## S65 — This week's lineup shows an auto-sub who counts

Branch `claude/project-thread-q32vlm`, `CACHE_NAME` v2.10.123. F32's and S41's leftover: a ruled-out starter's row on the
Lineup tab showed Sleeper's 0.0 while the Scoreboard counted the sub you named.

**User-visible.** Once a named auto-sub counts, the starter keeps his slot (and his lock and swap) with "AUTO-SUB" and the sub's
name under him, and the slot shows the sub's points: his projection until his game is final, as every row does. The sub's bench
row says "Counted for CeeDee Lamb (auto-sub)" with a blue edge. His points still open the starter's card, where the sub is changed.
Before that, a starter who may still play has "Auto-sub: Puka Nacua, if he sits" and keeps his own points.

**Benton's choice (2026-12-23), from sketches.** Like past weeks (S41), not the sub moved into the slot (the card's suggestion).
After the user pass: yes to the early "if he sits" line.

**Where.** `lineupAutoSubs` (`js/mls/week/thisWeek.js`) reads the matchup and rule the Scoreboard uses (`autoSubbedEntry`);
`js/mls/render/lineup.js` draws it; `redrawLineupForStats` also redraws when the week's stats decide who counts.
`.mls-past-sub` lines up with the name now, on past weeks too. Legend line updated.

**Not shown** when this lineup already starts the sub in another slot (he'd be there twice), or doesn't start the ruled-out player.

**Tests.** Two in `tests/mls-auto-sub-pick.spec.mjs`; the first failed on main.

**/code-review.** Four findings, all fixed: the export image showed your auto-subs (now left out, as the points are); a swap's
amber edge lost to the sub's blue one; naming a sub early in the week, before the matchup loads, showed nothing on the row (now from
the last sync); a sub on his bye read "proj".

**Screenshots re-taken** (the legend's longer line): `desktop/mls-league-guide-part3.png`, `phone/mls-league-guide-part5.png`.

## Q2a — Live Sync rests while hidden, stops at the draft's end, and follows undone picks

From Q2's research (network.md, card 1) and the Dec 18 code review (bugs 3 and 4, quick win G). All in `js/mds/sleeperSync.js`.

**User-visible.** When the draft is complete the last pick lands, Live Sync turns itself off and a toast says so. A pick undone in
Sleeper goes back to the pool (players you marked yourself stay). Switching drafts during Live Sync sticks. Nothing is asked while
the page is hidden, and a slow answer never has a second check behind it.

**Benton's choices (2026-12-23).** At the draft's end: off, with "Draft complete. Live Sync is off." Coming back to the page: one
check at once, then every 3 seconds. After the user pass: the Tracker's pick label reads "Draft complete" once a synced draft is
full, not "Pick: 3.01" after two rounds (the player card names no pick then either). Manual drafts keep counting: their rounds may
just be the default 15.

**How.**
- Complete means Sleeper's `status`, re-read once a minute beside a check (picks never wait for it), or picks reaching teams x
  rounds, which is sooner. The sync saves it on the draft (`complete`), which the label reads: `settings.rounds` changes with your
  roster slots. Looking at another finished draft doesn't end Live Sync.
- A Live Sync answer is dropped if a newer sync started or the active draft changed while it was on its way. Coming back replaces a
  check from before you left; a request cut off by leaving isn't a miss, so the pill doesn't say stalled.
- Undone picks: the last list (`rawDraftPicks`) says which players came from Sleeper. The "nothing new" shortcut compares every
  pick, not the count, so an undone pick made again as someone else is seen too.

**For N4 and N7.** `liveTick` is the one place a check starts, and `isDraftComplete` says when to stop. N4 can't alert from a hidden
page as it is: the poll now rests there, so it needs its own say in `liveTick`, or N7's push.

**From `/code-review`** (fixed): no list from Sleeper emptied the board; the pill was slow to say stalled behind a hanging request;
coming back waited for a first sync from before you left; a pick moved to your roster was missed; the label could miss an early end
or change with your roster slots; viewing a finished draft ended Live Sync. Not changed: the very last pick undone within seconds
of being made isn't followed (Sync picks it up).

**Tests.** `tests/mds-live-sync.spec.mjs` (the bugs failed on main). No screenshots change. Not tried on a real live draft.

## F38 — Next season's Sleeper ADP, and FFC lists kept by year

**User-visible.** Fetch Market Value with a Sleeper format asks for the season you're drafting, and the ADP line names it
("Sleeper 2027 ADP: ..."). Players nobody drafts show no ADP (Sleeper writes 999, which used to show). An empty list, from
Sleeper or Fantasy Football Calculator (FFC), is an error that leaves the market values you have; it used to clear them all.

**Benton's choice (2026-12-23).** Without a synced draft: the season Sleeper is opening leagues for (`league_create_season`),
not the one being played (the card's suggestion). Live that day: `league_season` 2026, `league_create_season` 2027, and 2027's
ADP already there for 245 players. A synced draft uses its own season. After the user pass, both wordings offered: "Your market
values haven't changed" when a list is empty, and "Sleeper 2027 ADP", not "SLEEPER 2027".

**Sleeper.** `js/mds/adpSeason.js` (new, pure) picks the seasons to try; `fetchSleeperAdp` in `js/mds/market.js` asks. Under 100
players with an ADP counts as a season Sleeper has hardly started on, and the season being played is tried next. The draft's
season is asked for on each fetch, not saved with the draft, so drafts synced before this work too.

**FFC** (`functions/api/ffc/[format].js`). Full lists are saved as `ffc:<format>:<year>`. Redraft formats fall back to last year's
list; rookie never does. Lists saved before this (`ffc:<format>`) are still read, their year taken from `savedAt`. From January 1
FFC answers "Invalid year" until it opens the season: that now counts as an empty list, not as FFC being down.

**From `/code-review`** (all fixed): FFC's "Invalid year" comes with a 400, which counted as FFC being down; with two thin seasons
the older one won; a failed request for the season being played threw away a thin list for the new one. If Sleeper can't say which season a synced draft is
for (deleted there, or a failed request), the usual season is used and the toast says so.

**Other hard-coded years** (grep of `js/` and `functions/`), none changed: `getWeeklyProjections`'s default `'2026'`
(`js/shared/api/sleeperStats.js`; only `js/mls/sim/playoffOdds.js` can reach it, when Sleeper hasn't
said which season it is; worth a fix before next season); `byes.js`'s table (its script runs each May; Draft Strategist
reads it by calendar year, so byes show "-" from January until then); T-Score's 2026 tabs and text, which are about that season.

**Tests.** `tests/unit/adpSeason.test.mjs`, `tests/unit/ffc.test.mjs` (a January 2027 clock), `tests/mds-sync.spec.mjs`. No screenshot
changes expected.

## S63 — Renewed leagues: earlier seasons on the Scoreboard

**Benton's decisions** (2026-12-23, "Go with your suggestions" on the sketches in project files `s63/`): a year menu under the
Scoreboard's week title, for all leagues at once; as far back as Sleeper goes; read-only results, past lineups and recaps,
opening on week 17, without Who to root for, lineup tools or playoff chances; ask once to merge a league saved twice, keeping
the older copy's settings.

- `leagues/pastSeasons.js` (rules, unit-tested): the chain of old ids on the league object (`previousId`, `pastSeasons`; no new
  key, Backup carries it), the id in a given season, and an old season's league from Sleeper's answers, your team found by your
  user id. `previousId` is `null` when Sleeper says none and undefined before the first sync with S63.
- `leagues/pastSeasonData.js`: looks the chain up when the Scoreboard opens (once per league, then saved) and loads a season
  when you pick it. League, teams and rosters are kept in IndexedDB as `finished_<season>_league_<id>`, beside its weeks.
- `week/thisWeek.js`: an old season's leagues go through the same drawing. They carry `currentId`; `weekCtx()` has `old`, and
  week data is stored under `slot` ("2025|17"), so week 17 of two seasons can't mix. `seasonView.js` runs once per season.
- `week/pastLineup.js` takes a season. The header stays on the current league.
- Sleeper only knows a player's team **today**: an old season shows no team, uses no byes, and leaves a benched player with no
  game that week out of the recap.
- While Sleeper is still on 2026 and a league has moved to 2027, 2026 is in the menu too and the current one is called Now.
- A manual league's results (S60) show under their year, to read.
- `renewalPrompt.js`: the move window no longer says last season is lost; "Saved twice" follows it (`keptTwice` on the league
  after Not now).
- After the user pass (his picks): `Reg. season` when all four views show, this season's week 18 too; a player tapped in an old
  lineup still opens today's card.
- Seasons of a league from before you joined are marked `away` (Sleeper's list of your leagues that year) and left out.
- A season ends at its last final (`lastWeek`), so the arrows stop at 17 unless one of your leagues played week 18.
- Code review, six fixed: a season open while its leagues are still being found, or after a league moved, loads again
  (`pastSeasonStale`); 2026 stays whole in the menu once Sleeper is past its regular season (`seasonOver`); seasons before 2021
  open on week 16; Keep one takes the newer copy's data first, in case its sync fails (`takeSyncedData`); a league not renewed
  yet doesn't keep its trades as finished.
- Checked on 20 real leagues: 2025 (15), 2024 (5) and 2023 (3). 2025 loads in about a second, its full season in about five.

**Screenshots re-taken:** the Guide's parts only (desktop 1 to 3, phone 1 to 5), for its new "Earlier seasons" line.

**Left over:** nothing waits. Which players were on IR or the taxi squad is as the season ended, so an old week's "Best
possible" can be off by one of them.

## U2b — Draft Strategist's start card

From U2's option C ([`onboarding.md`](onboarding.md)). A new visitor's Dashboard is one card: two taps to the Tracker, no scrolling.

**What changed**
- `#startCard` in `index.html`; `updateStartCard` in `js/mds/setupGuide.js` picks what shows, as a class on `<html>`: `mds-starting`
  (no players, no draft added: the card and the foot only), `mds-ready` (its Quick-Start just loaded players: Open the Tracker and
  Add my draft, above the full forms, until you leave the Dashboard), or neither (the Dashboard as before). CSS: START CARD in
  `css/mds.css`. No storage key.
- A small inline script in the head sets `mds-starting` when no players are saved and no draft was added, so the long Dashboard
  never flashes first. Its hash is in `_headers`; it must agree with `updateStartCard`.
- Upload or paste my own rankings opens the full forms for that visit, at the file picker. So do Sync in the header and Live Sync
  with nothing entered, which ask for fields the card was hiding.
- Load Rankings has its own format picker beside Quick-Start (`#quickFormat`); it used Live Market Value's, in Step 3.
- Umami: Quick-Start counts as Tool `quick-start`, with `where=start` from the card.

**Benton's choices (2026-12-23), from mock-ups of both steps.** Built as drawn, with that wording: the full forms hidden until
something loads, and the In-Season banner as a link on the card. After the user pass, all three fixes offered: no pop-up when the
card already says what loaded (a short or old list, or an error still showing, keeps it); the picker beside Quick-Start; Upload or
paste at the file picker.

**/code-review.** Five findings, all fixed with tests: a second tap on Quick-Start ended the card; changing the format while it
loaded named the wrong one; Live Sync asked for hidden fields; a later visit with nothing set up flashed the long Dashboard; an
error from an earlier try stayed beside the card.

**Tests.** `tests/mds-start-card.spec.mjs`. Specs that need the forms on an empty browser get them from `openApp` and `seedMds`
(`openMdsForms`, `tests/helpers.mjs`); `{ setupFolds: 'default' }` keeps the card.

**Screenshots re-taken** (desktop and phone): `mds-empty-setup` (now the card), `mds-empty-guide-part1` (Quick-Start's sentence). New:
`mds-forms-setup` (the full forms, which `mds-empty-setup` used to cover).

**Left over.** Quick-Start's count ships with the card, so there's no "before" number in Umami.

## F61 — The version line shows the real release

Benton, 2026-12-23, after an export failed on his phone: the version at the bottom "hasn't been updated for awhile (on either
page)". The labels were typed by hand (Draft v2.7, Lineup v2.15.0), so they couldn't say what a phone was running. The ID is
provisional.

- `js/shared/ui/releaseLabel.js`, imported by `globals.js`, fills `[data-release]` in both apps' version line. It's `CACHE_NAME`, so
  there's nothing new to bump. T-Score has no version line and still has none.
- It names the release the page is **running**: it fetches `/sw.js` as the scripts are fetched, from the service worker's
  cache (`sw.js` is in `PRECACHE_ASSETS` for this) and refreshed in the background with them. So the first load after a deploy
  still says the old number, truthfully, and the next load says the new one. If it can't be read, just the app's name.
- The easter egg taps on the line work as before. `openApp` in the tests gives the line a fixed v1.2.3.
- Screenshots re-taken: `mds-empty-setup`, `mds-forms-setup`, `mls-empty-setup`, `mls-league-setup`, desktop and phone (the version line).

**Benton's decisions.** 2026-12-23: one number on both apps, and `CACHE_NAME` jumps to v3.0.0 (his pick over carrying on from
v2.10.x, given how much has changed). Not picked: the old numbers with the release beside them.

**/code-review.** One finding, fixed: the label read the cache's name, but the old service worker can store newer files under it
before the new one installs, so it could name the wrong release.

## F62 — Two unsteady scroll tests

Branch `claude/project-thread-tr35t1`, tests and docs only: no `CACHE_NAME`, no visible change. F62 is a provisional ID.
Two Lineup Strategist tests now and then ended a few pixels off: "back on the Dashboard from another tab"
(`league-switch.spec.mjs`; 87 instead of 89 on PR 349) and "Create Manual: the first league leaves the page at the top"
(`mls-first-league.spec.mjs`; 2 instead of 0, seen on PR 354).

**Cause, the same for both.** The test scrolled while the page was still gliding (a smooth scroll). In Chrome, one more step
of the glide can land after a jump: `scrollTo` reads 0, then the page sits at 2, or further down later in the glide. The first
test's own wait (the same position for five frames) also passed before a glide had started or while it was slowing down.

**Fix.** `afterGlide(page, action)` in `tests/helpers.mjs` waits for the browser's `scrollend`; noted in `docs/TESTING.md`.

**Checked** with the browser slowed 3 times: the old specs failed 2 of 50, the new ones 0 of 50 (and 0 of 168 at normal speed).
The "Create Manual" failure itself didn't come up here; its 2 pixels did, in a loop that jumps to the top mid-glide.

**Left over.** The app can do this too, if something jumps the page within about half a second of a tap that glides it. Not
changed: adding a first league means typing its name first, so the glide is over by then.

**/code-review.** No important findings.

## F58 — FAAB history no longer keeps an unplayed week

From Q2b's leftovers. The winning bids behind the suggested FAAB bids (S35) were kept in IndexedDB once a week was two back,
whatever the season. A visit in preseason week 4 kept weeks 1 and 2 as empty for good, and so did a league renewed while this
NFL season was still on (every week so far), so next season's suggestions missed those weeks. Last season's own bids
couldn't leak in: a renewed league has a new Sleeper id.

**Benton (2026-12-23):** fix it now, rather than drop it while FAAB Bids is off by default.

**What changed.** `js/mls/scout/faabHistory.js` keeps a week only when `isFinishedWeek` (`leagues/finishedWeeks.js`, Q2b) says
so: the league's own season, regular season or playoffs, two weeks back. Entries are `faab_bids3_<season>_<week>_<league id>`;
`faab_bids2_` ones are left unread, not deleted, so a bad week kept before this is ignored too. Finished weeks are asked for
once more after the update. A league last synced before E1 (no `season`) keeps nothing until its next sync.

**Tests.** `tests/mls-finished-weeks.spec.mjs`, "FAAB history keeps only weeks that were played": the preseason and renewed-league
tests fail on main; the third checks that finished weeks are still asked for once. No screenshots changed.

**/code-review:** one finding, the jump to v3.0.1; not changed, because v3.0.0 (Benton's choice) merges first.

## F37 — Manual leagues: the Scoreboard with no Sleeper league, and results on the Export Recap image

From S60's leftovers. All in `js/mls/week/thisWeek.js` and `shareImage.js`.

**User-visible.** With manual leagues alone, the Scoreboard shows the week with its arrows, says when to come back, and has each
league's Won / Lost / Tied tile once the week is Final (earlier weeks at once). The summary reads "Record 1–0 · 1 to enter". If the
week's games don't load it says so and points to the Dashboard. Export Recap appears once a result is entered.

**How.** `buildModel` has `manualOnly` and `manualLeagues`; the model is built for manual leagues alone too. `refreshThisWeek` then
loads only the week's game states, while the Scoreboard or Dashboard shows. Left out for manual leagues alone: the Player Scoreboard and
the (i) (all about Sleeper matchups). The record's splits go under the tiles there: above them, the
first result pushed the tiles down about 115px on a phone, just as you reach for the next league (found in the user pass).

**Benton's choices (2026-12-23, after the user pass, all as suggested).** (1) No league names on the image; (2) the tile asks "How did
week 2 go?", which no longer cuts off beside Sleeper leagues on a computer; (3) a Dashboard week line for manual leagues alone
("Week 2 Recap · Record 0–0 · 2 to enter").

**The image.** The card asked for manual tiles "as the Scoreboard does", but the image has had
no tiles and named no leagues since S22 (round 3). So it shows "Manual leagues 2–1" beside the splits and counts them in
the footer ("19 Sleeper leagues · 2 manual leagues"), with no names.

**Tests.** `tests/mls-manual-record.spec.mjs` (only manual leagues: waiting, Final, an earlier week, games not loading, two leagues in
a row; the image with and without a Sleeper league), `tests/unit/shareImage.test.mjs`. No screenshot changes expected.

**From `/code-review`** (all fixed, manual leagues alone): the off-season showed "Week 0 Matchups" and a load error; in the preseason
the arrows offered results for weeks not yet played; on a Tuesday when the scores fail, last week wasn't counted as over.

**Also here: a CI fix.** `tests/release-label.spec.mjs` (F61) failed now and then, on main too: it "deployed" before the service worker had
finished re-reading `sw.js`. It now waits for that.

## U2a — Lineup Strategist's start card

From U2's option C ([`onboarding.md`](onboarding.md)), after U2b. A new visitor's Dashboard is one card: a username and three taps to a lineup.

**What changed**
- `#startCard` in `lineup/index.html`; `js/mls/startCard.js` picks what shows, from `updatePulsePrompts`, as a class on `<html>`:
  `mls-starting` (no leagues: the card and the foot only, and a roster sent from Draft Strategist), `mls-ready` (its leagues are in:
  Get rankings, then Open my lineup, above the Dashboard, until you leave it) or neither. No storage key.
- A small inline script sets `mls-starting` before the first paint; its hash is in `_headers`, and it must agree with `nextStage`.
- The card's look moved from `css/mds.css` to `css/base.css`, shared by both apps.
- Find my leagues is Import All (`quiet`: the card says how many). The full forms are back once a league is in.
- Use market rankings (`js/mls/rankings/marketForLeagues.js`; grouping in `marketFormats.js`): one FantasyCalc set per format, all
  fetched before anything is saved. Dynasty and keeper leagues also take the redraft set as In-Season. League size doesn't split
  a set: on 2026-12-23, 8 teams against 12 moved the top 200 by 2.5 places on average (dynasty) and 0.6 (redraft).
- Open my lineup goes to the Optimal Lineup card: Weekly Matchup Rankings, open above it, fills a phone's screen. A league made by
  hand has no players, so its button is Add my players.
- With no leagues, the Scoreboard and Top Available have Add my leagues, and Scout's Sleeper Sync banner waits for a league.
- Umami: `import-all` and `create-manual` with `where=start`, and a new Tool, `market-rankings`.

**Benton's choices (2026-12-23), from mock-ups.** All four as suggested: built as drawn; market values matched to each league's
format; Not on Sleeper? swaps the field for a league name; the buttons on the empty Scoreboard and Scout. One wording change since:
the by-hand text no longer says the Roster tab, because players are added on the Dashboard. After the user pass (2026-12-24) he took three fixes: a wrong username is
explained under the field instead of in a message at the bottom (`onError` in `importAll.js`); Open my lineup opens the first
league, not the last one added; and once leagues are added from the card, "New here? Read the User Guide" stays hidden (it's saved as
dismissed, so Draft Strategist's banner takes its place from the next visit, as it does for anyone who dismissed it). Not taken: a link to add
just one league. After a first league the full form has it.

**From /code-review, all fixed:** a username sent before the app had loaded reloaded the page (the inline script keeps it, and
`startCard.js` sends it); a sync while the market rankings loaded left those leagues without them; adding a drafted Sleeper league from
the hand-off banner scrolled past the next step; "Add my players" didn't change once there were players. The full suite found one more:
the owner's username typed on the card didn't turn off visitor counting (`js/shared/analytics.js`).

**Tests.** `tests/mls-start-card.spec.mjs`, `tests/unit/marketFormats.test.mjs`. `openMdsForms` is now `openForms`, for both apps.

**Screenshots re-taken on CI:** `mls-empty-setup` (now the card); `mls-league-guide` parts 1 to 3 on desktop and 1 to 5 on phone
(the first step's text is two to four lines longer, and everything below moves down). New: `mls-forms-setup`, the full forms,
pixel-identical to what `mls-empty-setup` showed. The Guide's were taken again after S63 (v3.0.3), which changes the Guide too.

**Seen once.** `release-label.spec.mjs` ("/lineup/: the old release while its files are still showing") failed once in the full suite, then
passed 30 of 30 here and on main: probably the suite's load, not this card.

## F59 — Draft Strategist says so when storage is full

**Benton's decisions** (2026-12-23/24): warn everywhere (Draft Strategist's saves, both apps' settings, market values), and delete
one draft from a folded Saved drafts list under Add / Sync Draft, as sketched (not in Settings, not only the open draft).

**On main it was worse than silent.** The save threw before the redraw: a tapped Pick or Taken changed nothing on screen, a new
draft didn't open, and Live Sync left the board without the new pick.

**Measured** (2026-12-23) with his 22 Sleeper drafts of 2026 synced beside his Lineup Strategist backup (1.44 million
characters), against the 5.24 million Chrome gives the site. A 12-team, 29-round startup is about 0.15 million of picks.

| Drafts synced | Draft Strategist, 200 / 500 ranked | Both apps |
|---|---|---|
| 5 longest | 0.87 / 1.07 million | 44 / 48% |
| 9 longest | 1.30 / 1.57 million | 52 / 57% |
| all 22 | 1.89 / 2.31 million | 63 / 71% |

Each draft keeps its picks as Sleeper sent them, and its own copy of the rankings. Nothing deleted one draft (only Reset
Everything), so a second season like 2026 would about have filled the storage.

**Done.** `js/mds/save.js` (new): drafts and the open draft's id are saved together or not at all, and a failed save doesn't stop
the redraw. A pick Live Sync found is mentioned once a visit. The message moved from `js/mls/save.js` to
`js/shared/storage/notSaved.js` (new), each app with its own way to make room; Lineup Strategist's words are the same.

Rankings are saved with their date and ADP source, all or none. Settings use `saveSetting` in each app's
`save.js`; Save Settings reads Not Saved. A fetched market value is mentioned once a visit, since a trade fetches by itself. A first
visit with a full storage used to stop partway through starting up.

**Saved drafts.** `js/mds/savedDrafts.js` (new), drawn with every board redraw; hidden until a draft is added. Deleting the open draft
turns Live Sync off and opens the next one; deleting the last leaves an empty Main Draft and your rankings. The full-storage message
in Draft Strategist has a button that opens the list (with no draft to delete, it names Lineup Strategist's ways to make room). A
line in the Guide.

**After the user pass**, both fixes offered: that button, and the season beside a Sleeper draft (`season`, saved at each sync, so
older drafts show it after their next one), since a renewed league's drafts share a name.

**Still quiet, on purpose.** Folds, dismissed banners and "seen" flags.

**From `/code-review`** (all fixed): a draft opened with a full storage could show the last draft's rankings after a reload (a load
now reads the open draft's own copy first); a deleted Sleeper draft came back with the next Sync, or with an answer already on its
way; picks made after an upload that didn't fit would have landed on the old list's players (the upload is undone, as in F40).

**Tests.** `tests/mds-storage-full.spec.mjs`, storage really filled; the four draft ones failed on main;
`tests/mds-saved-drafts.spec.mjs`; one in `mds-live-sync.spec.mjs`. Screenshots re-taken for the Guide's new line:
`desktop/mds-empty-guide-part1`, `phone/mds-empty-guide-part1` and `-part2`.

## F43 — Smaller logos, and Draft Strategist's app icon

**What changed.**
- `images/mds-mark.png` (144px, 3 KB) replaces `5775.svg` (125 KB) in the header, menu, Guide and browser tab of Draft Strategist and
  T-Score, and on the 404 page's tab. `images/mds-logo.webp` (1000 by 250, 29 KB) replaces `logo.svg` (160 KB) on the Dashboard and the 404 page.
- `manifest.json`: real 192 and 512px icons and a maskable 512 (`images/mds-app-icon-*.png`), where one 1250px file claimed both sizes.
  In the maskable one the drawing sits inside the middle 80% circle, which Android never crops.
- The Dashboard logo's `width` and `height` said 3:1 for a 4:1 picture; they're right now, so its space is held correctly.

**Benton's choices (2026-12-24).** Made from the existing files, not new Canva exports (the copies are as sharp, compared side by
side); the theme color is the pages' `#0a0e17`, not the manifest's old navy `#0b132b`.

**Kept.** `5775.svg` (structured data in all three pages), `logo.svg` (`tests/tools/og-images.mjs`) and `appicon.png` are the originals the
new files were made from: rendered large in Chromium, then scaled down (Lanczos). No page loads them as a picture.

**Tests.** `tests/unit/appIcons.test.mjs`: each icon's real size, the maskable icon, manifest and page colors, and no logo over 40 KB.

**Screenshots re-taken on CI:** the 26 that show either logo (edge pixels of the logo only): on desktop every `mds-*` but the Guide's
part 2, and every `tscore-*`; on phone `mds-empty-setup`, `mds-forms-setup` and every `tscore-*`.

**Not tried on a real phone:** the Android icon was checked with a drawn circle and Chromium's manifest check only.

## M20 — All leagues in a side panel, from any tab

On a computer, an All leagues button in Lineup Strategist's header (or L) lists every league with its record and status beside any
tab but the Dashboard. A pick switches the league on the tab you're on. Nothing changes below 840px.

**What changed**
- `js/mls/render/leaguePanel.js`. From 1200px the panel (`#leaguePanel`) is Material's standard side sheet, detached: 16px margins and
  corners, 384px wide, the page narrowed beside it (`body.has-league-panel`, `--panel-inset`; toasts centre on what's left). From 840 to
  1199px the same list opens in the shared modal sheet and closes on a pick. The button needs two leagues or more.
- `compactCardHTML` (`leagueCards.js`) shares the Dashboard card's name, second line and status, split out of `cardHTML`.
  `leagueFlagsHTML` (`dashboard.js`) lists only what `leagueNeeds` counts, so notes such as "set an auto-sub" stay on the Dashboard.
  The Dashboard's ✕ on the to-dos hides them here too.
- `refreshLeaguePanel` runs after a lineup or Dashboard redraw, a switch and a tab change, once per turn. The order (leagues that need you
  first, then the Dashboard's) is set on opening and on a tab change, so a league you've just fixed doesn't move under the pointer.
- No storage key: it starts closed on every visit. Umami: a Tool, `all-leagues`.

**Benton's choices (2026-12-24), from mock-ups.** The button with its amber count, plus L; every tab but the Dashboard, from 840px. He
liked the look of the panel over the page and the use of the one beside it, so: detached, rounded, and it stays open. A flagged league
says why; the others stay short. Leagues that need you first (our addition, he said yes).

**With M12 (two panes, from 1200px).** Open, the panel takes the second pane's room: M12 should lay its panes out by the page's own
width (`#mainApp`), or stay at one pane while `body.has-league-panel` is set.

**Review before the pull request (4 findings, all fixed).** Only the Dashboard prepared what the panel reads, so on a visit that
never showed it: lineups for another week or before a kickoff are now rebuilt first (`reoptimizeKickedOffLeagues`, leaving the league
on the Lineup tab alone), and playoff brackets asked for (`catchUp`, `leaguePanel.js`). The active mark follows the header's league
(`shownLeagueId`), as Sync All makes each league active in turn. Rankings given to other leagues, a deleted set and a league's
background sync redraw it.

**Tests.** `tests/mls-league-panel.spec.mjs`.

**Screenshots.** The fixture has one league, so no button shows. Re-taken on CI for the Guide's
new lines, which push the rest down: `desktop/mls-league-guide-part1` to `part3`, `phone/mls-league-guide-part1` to `part5`. The other 51 match main.

**User pass, Benton's picks.** Fixed with this card: the Guide's keyboard list still had 4 as Scout and 5 as the Guide (they are 5 and 6;
4 is the Scoreboard). Left out: remembering that the panel was open after a reload.

## S69 — Send to another device with a one-time code

From L1 ([`sign-in.md`](sign-in.md), card 1). Settings in both apps has Send to another device and Have a code? (also a link on both
start cards, as "Have a code from another device?"). The other device types the code or opens a link, sees what's coming, and taps Replace.

**How it's built**
- `js/shared/send/code.js`: the code (12 characters, no look-alikes; a typed O, I or L is read as 0 or 1) and its lock (PBKDF2, AES-GCM, gzip).
- `js/shared/send/device.js`: both sheets, over the shared sheet (`replaceSheet` is new in `sheet.js`: the next step in place).
- `js/mls/sendDevice.js`, `js/mds/sendDevice.js`: what each app sends, what the preview says, and how it's saved.
- `functions/api/send.js`: one path, `/api/send`, with the stored name in a header, because the free rate-limit rule can match only a path.
  It uses the ADP lists' KV namespace (`FFC_LISTS`, keys `send:…`). One hour, 1 MB.
- `DEVICE_KEYS` in `keys.js`: what stays on its own device (folds, closed banners and tips, logs, starter alerts). **A new key travels
  unless it's added there.**

**Choices worth knowing**
- The stored copy is deleted once the other device has saved it, not when it's looked at, so Cancel or a full browser doesn't use the code up.
- Rankings only, Lineup: leagues on both devices take the sender's ranking sets; a league only the receiver has keeps its own. SoS goes
  with its direction, or not at all. Market values stay behind (one tap fetches them).
- Rankings only, Draft: goes to the open draft. Picks and the queue follow their players to their new places in the list (a draft stores
  places, not players), and a picked player the new list lacks goes on its end.
- A code from the other app says so and links there.
- From the save to the reload, the page can't write to storage: a sync still under way would put the old data back over the new.

**From the review** (`/code-review`): that write-over; Copy a link's message waited behind the sheet; Rankings only matched players by exact
name when a list had no Sleeper IDs, gave added players a rank, could flip the matchup ranks' direction and left `seasonMovedToRos` behind;
and no warning before replacing only an SoS grid, call-outs or settings.

**Sizes.** Benton's Lineup data (19 leagues, 14 sets, 1.7 MB) is 250 KB locked; his rankings alone, 123 KB. About a second to make or open.

**Benton's decisions (2026-12-24).** Built as sketched, with both Everything and Rankings only. He adds the Cloudflare rule himself: URI Path
equals `/api/send`, 10 requests in 10 seconds by IP, Block. After the user pass, all three fixes: a message after the reload ("19 leagues and 14
ranking sets added", with the "New here?" banner gone), dashes put in as the code is typed, and the start cards' longer link.

**Left over.** The rule covers mydraftstrategist.com, not the `pages.dev` addresses; there only KV's daily limit applies. If codes run out the
day's 1,000 writes, new codes fail until midnight UTC and the ADP lists keep their last saved copy.

**Tried on Cloudflare** (the branch's preview, made-up data): both apps, the code gone after one use, 254 KB there and back unchanged.
Benton sent his own from computer to phone. The rule works on the live site: of 25 quick requests, 10 got through.

**Tests.** `tests/unit/sendDevice.test.mjs`, `tests/send-device.spec.mjs` (two browsers through the real Function, storage in memory).
Re-taken (19): both start cards (`*-empty-setup`, the new link), both Settings pages (`mds-empty-settings`,
`mls-league-settings`, the new block) and every part of both Guides (`mds-empty-guide-*`, `mls-league-guide-*`, one sentence and one bullet push the rest down).
The 12 that F43 or M20 also changed were taken again on top of theirs.

## D1 — Research: Draft Strategist for rookie drafts

From the owner, 2026-11-12. Research only; no app code, no `CACHE_NAME` bump. Branch `claude/project-thread-0zwvjq`.

**Where.** [`rookie-drafts.md`](rookie-drafts.md): seven ideas ranked, the replay of 2026's drafts, data, overlaps; mock-ups in `rookie-drafts/`.

**Findings (2026-12-24)**
- Bug on main: the Board draws linear drafts as snake (`syncSleeperDraft` drops `type`), so every rookie draft's even rounds are reversed.
  Traded picks (190 of 552) sit under the original team. Not fixed here; proposed as F65.
- 12 superflex rookie drafts replayed: other teams' needs didn't improve guesses (28.8% exact either way; QB a slight exception). The chance of
  a player lasting to your next pick can be estimated well from the list alone (error 0.163, against 0.240 for list order).
- Up to eight rookie drafts ran at once. `/user/<id>/drafts/nfl/<season>` lists them all in one request, without the order.

**Recommended:** F65 (Board fix), then S74 (your rookie drafts in one list) and S75 (who'll still be there) by late April; S76 (your team in a
rookie draft) if there's room; S77 (recap) later. Trade up or down stays in S44; skip other teams' needs. IDs are provisional.

**For S71:** put the draft-order rules in `js/shared/`, so S74 can show a projected slot before Sleeper has the order.

**Owner's decision.** 2026-12-24: cards for F65, S74, S75 and S76 ("top three plus your team"). Not picked: S77, needs, trade up or down.

**Proposed cards** (details in rookie-drafts.md; S74 to S76 ask him to confirm a sketch first)
- F65, Board fix, ~5k: any time. Keep the draft's `type`; ignore third-round reversal when linear; show who made a traded pick. Test first.
- S74, your rookie drafts, ~12k: after F65, March or April. Dashboard card; shares S44's slot step, and S42 builds on its rows.
- S75, who'll still be there, ~10k: after F65, by late April. Chances from the player's place on your list and the picks in between.
- S76, your team in a rookie draft, ~12k: if there's room before May. Moves Power Rankings' math to `js/shared/`; marks thin positions,
  never reorders.

**Not checked.** 1QB drafts, other rookie classes, and when FantasyCalc and Fantasy Football Calculator list a new class.

**/code-review.** No findings.

## T2 — T-Score: a faster start-up

**The cause.** MathJax, 1.1 MB, loaded and run on every visit for the page's one equation, which sits in The Research's folded
Appendix. Not `js/tscore/main.js`, as the follow-up guessed.

**What changed.**
- `js/tscore/main.js` loads MathJax when the equation is within about two screens (an IntersectionObserver, which never fires in a
  closed tab or fold). If it can't load, the equation stays as typed, as before, and the next scroll to it tries again.
- `js/tscore/inSeason.js` replaces the In-Season table and the weights only when their HTML differs. A visit with a saved copy used
  to draw the same table up to three times.
- `tests/tools/perf.mjs` has `--mathjax`: it blocked MathJax, which hid the problem.

**Visible effect.** The page answers taps about a second sooner on a phone, and uses 1.1 MB less data. Nothing looks different.

**Numbers** (`performance.md`, last section): Total Blocking Time 882 → 0 ms on a first visit, 1,393 → 33 ms on a repeat one;
Lighthouse score 54 → 99 and 75 → 100.

**Tests.** `tests/tscore-startup.spec.mjs`; all three failed on main. The 14 T-Score screenshots are identical to main's, rendered
in the same container.

**From `/code-review`:** no findings.

**Left over.** The first scroll to the equation still costs a slow phone about half a second. A ready-made picture of the equation
would end that and drop MathJax altogether, but it would need redrawing if the equation ever changes.

## F65 — The Board for rookie drafts and traded picks

From D1. The Board drew every synced draft as a snake, so a rookie draft's even rounds were back to front, and a traded pick sat under the
team that traded it away with nothing to say so.

**What changed**
- `js/shared/draftOrder.js` (pure): pick order for linear, snake and third-round reversal, and who has each traded pick. S44, S74 and S75 can
  use it as it is.
- `js/mds/sleeperSync.js` keeps the draft's `type`, your slot (`mySlot`) and `tradedPicks` ({ overall pick: slot }) on the saved draft. A made
  pick goes by who made it; one to come by Sleeper's `/draft/<id>/traded_picks`: one more request per sync, and one a minute in Live Sync, so a
  trade made during the draft shows up. No answer keeps what was known.
- `js/mds/board.js`: a traded cell has a line with an arrow and the team that has the pick ("You" when it's yours). Only your own slot's
  column is highlighted; it used to be every column with a player of yours. The Guide's legend has the line (`js/mds/pickOwner.js`).
- Leftover third-round reversal on a linear draft is ignored. A draft synced before this gets its order from its second-round picks;
  its traded picks need a Sync.

**User pass, Benton's picks (all four).** Team names in the Board's header are escaped (they went in as HTML); a manual draft has Same Order Every
Round, which turns Third Round Reversal off; the Board opens at your column on a phone, each time you open it or switch drafts on it
(`showMyColumn`), while a new pick leaves it where you scrolled; your picks to come are highlighted (`.my-next`).
An older bug, fixed here too with his OK: Total Rounds went back to the roster size whenever the form was filled in, so a 4-round draft became 13.

**Checked** on Benton's 22 drafts of 2026 (13 linear, 9 snake): every pick lands in its slot, and Sleeper's traded picks alone name the
right team for every pick made.

**From the review** (`/code-review`, 3 findings, all fixed): an order or type the commissioner sets while Live Sync waits shows up before the first
pick; the order switches follow it, so saving another setting can't undo it; and a manual draft added with a Sleeper rookie draft open doesn't
copy its rounds and order unless you changed them in the form.

**Not changed, noted.** Auction drafts are still drawn as a snake by pick number, which means little there.

**Tests.** `tests/unit/draftOrder.test.mjs`, `tests/mds-board-order.spec.mjs`.
Two of its Live Sync tests were unsteady in Safari's engine, fixed after the merge: Playwright's clock also runs `AbortSignal.timeout`, so
`clock.runFor(30000)` cut off requests still on their way. Go a check (3 seconds) at a time and let the answers arrive (`checksUntil`).
Screenshots re-taken on CI (5): `desktop/mds-empty-guide-part1`, `phone/mds-empty-guide-part1` and `part2` (two legend lines, a settings bullet and a
sentence push the rest down), `mds-forms-setup` at both sizes (the new switch). The other 54 match main.

## S78 — Leagues you've left, in past seasons

From the owner, 2026-12-24, after S63 went live: a league he left after 2024 was in no year, because the menu only followed
saved leagues back. The ID is provisional.

**Owner's decision** (decision card): pick which ones to add, rather than all (Sleeper also lists mock drafts and one-off
leagues: 4 in 2025, 6 in 2024) or none.

- `leagues/leftLeagues.js`: "Add leagues you've left", last in the year menu (his pick after the user pass, so the menu now shows
  for anyone with a Sleeper league) and at the foot of an earlier season's League Scoreboard, asks Sleeper for
  your leagues in every season back to 2017 (one request a season), leaves out your saved leagues' own, and joins the rest into
  one row a league (`groupLeftLeagues`, `pastSeasons.js`), with an old name when it was renamed. It lists the added ones checked,
  so that's also where to take one out.
- New key `mls_past_leagues` (`State.pastLeagues`): the added ones, shaped like a saved league's ids, so S63's counting and
  loading take them as they are. One you join again and save is dropped by `stillLeft`, not counted twice.
- Its past lineup opens on the Lineup tab with the league's name over it; the header stays on the league you were on.
- Code review, three fixed: Save keeps an added league the list has no row for, and follows one to its newer season
  (`saveLeftLeagues`); a renamed username doesn't block the list; the window doesn't open over another tab.
- With four views, the Scoreboard's buttons are as wide as their words: S63's "Reg. season" still wrapped at 375 px.
- On phones the year menu's 48px tap area grows down and the arrows' up: they overlapped (since S63, but no test had the menu).

**Screenshots re-taken:** the Lineup Strategist Guide's parts (desktop 1 to 3, phone 1 to 5) for its line, and the Scoreboard (both), which
now has the year menu for everyone.

## F63 — Playoff chances never ask for a year typed in the code

**Visible effect.** None this season, so no CHANGELOG line. From next season, playoff chances always use next season's projections.

**The cause.** `getWeeklyProjections` (`js/shared/api/sleeperStats.js`) fell back to `'2026'` when it wasn't given a season, and
`js/mls/sim/playoffOdds.js` gave it none until Sleeper had said which season it is.

**What changed.**
- `getWeeklyProjections` has no default: without a season it asks for nothing and answers null. The Matchup Simulator could reach
  the default too (a Sleeper answer with a week but no season), which F38's note missed.
- `playoffOdds.js` uses the league's own season (saved at sync), else Sleeper's. With neither, its chances are left out, with no
  console error, until one is known. Downloads are kept by season and week, so leagues from two seasons can't share a week.
- The past scores behind this week's live chances use the same season; they asked for season "undefined" before.

**Years typed in `js/` and `functions/`, checked again:** nothing new. `byes.js`'s table and T-Score's 2026 text are by design, and
`askRules.js`'s 2027 is a rule about when to ask for support, not a request.

**From `/code-review`** (both fixed): without the default, the Matchup Simulator ran with nothing to go on when Sleeper named no
season; it now uses the league's, or says why it didn't run. The week-end pop-up could leave out a league with no season saved and
show twice; it now waits for Sleeper's season.

**Benton's decision.** 2026-12-24: pull request yes, and we merge it once green.

**Tests.** `tests/mls-playoff-odds.spec.mjs` (a 2027 league with no season from Sleeper asked for 2026 on main; no season anywhere)
and `tests/unit/projectionSeason.test.mjs`. No screenshot changes.

## F64 — Lineup Strategist keeps your place when a phone drops the page

F57's leftover; Benton's yes, 2026-12-24.

**What.** The place was saved on `pagehide` only. A phone can drop a background page without one, so coming back opened the tab at
its top. It's now saved when the page is hidden (`visibilitychange`) too, as Draft Strategist does.

**Where.** `saveSpot` in `js/mls/nav.js`. `mls_reload_spot` now names its tab, and is used only on that tab: with a save that isn't
the page's last moment, you can have changed tabs since. Not shared with `js/mds/ui.js`: each app finds its place its own way
(F57's entry says why), and what's left in common is two lines.

Also found in WebKit: the Lineup tab came back 61px too far down, on any reload. The week's bar fills in a moment later, and Safari moves
the page by its height. `returnAfterReload` now goes back to the saved offset when that bar fills in. W7's spec allows 70px, so it hid this.

**Tests.** `tests/mls-reload-place.spec.mjs`, with `pagehide` kept from the app and the browser's own scroll restore off, as in
Safari. The two "comes back to your place" tests failed on main, in Chromium and in WebKit; with the fix they pass in both (WebKit in
a temporary workflow, removed). No screenshots changed.

**/code-review.** Two findings, one cause, fixed: the 61px fix first went back to the saved offset after any height change, which would
have moved the rows when a new line appeared above them, and undone a tap on the iPhone's status bar.

**Left over.** Not tried on a real iPhone.

## T4 — T-Score tables: sort, filter, and How it's projected as a sheet

**User-visible effect.** Every column of the In-Season, Top-50, Values, Avoids and Sleepers tables sorts: highest or best first
(names, teams, ranks and ADP low or A first), a second tap reverses, blanks always last. In-Season adds All positions, a player
search and a team menu, combined with Buy & Sell only; an empty result offers "Look in all positions" and "Clear filters".
How it's projected is the shared sheet, starting with what each column means. The preseason tables have T3's phone layout.

**Where.** `js/tscore/table.js` (new: sorting, name search, the Player cell, header state). In-Season sorts its data and redraws;
the preseason tables move their rows. `aria-sort` on the `th` is the one record of a sort, and `css/tscore.css` draws the arrow
from it. The preseason rows' HTML was rewritten by a script; a spec holds it equal to the row builder's.

**Header tooltips.** A tap can't both sort and explain, so `js/shared/ui/tooltips.js` shows `.table-header-tooltip` on hover and
focus only, and a click puts it away. Phones read the same words in the sheet, or in "What the columns mean" above each preseason
table (built from the tooltips).

**Owner's decisions (2026-12-24).** "Yes, as sketched" (sketches in the thread): sorting on every table, default ROS PPG high to
low; filters on In-Season only, with a team menu rather than one box for names and teams; a tap on a header sorts on phones.

**After the user pass (2026-12-24)** he picked all three fixes, for phones: the search and team menu share a row; labels show their
first word ("High-End"; `phoneLabelHTML`, the rest for screen readers), and as that still ran off the Top-50 at 375px, the preseason
tables show it under the name ("WR7 · High-End") with no Label column on phones (it sorts as T-Score does); How it's projected opens at full height.

**Not asked for, added:** "What the columns mean" on the preseason tabs; the model's weights turned on their side (a column per
position), since eight columns ran off the sheet. The 2024 tab's table has seasons, not players, so it's unchanged.

**Tests.** `tscore-sort-filter.spec.mjs`, `unit/tscoreTable.test.mjs`; header taps, folds and row markup updated in the other
T-Score specs. `touch-targets` now measures the In-Season table too (it was hidden, with no data), with
the sort headers allowlisted: a column of two-digit numbers is about 40px wide.

**Review (`/code-review`),** both fixed, each with a test: a label set by hand in the sheet showed as "[object Object]" under the
name on phones; How it's projected reopened while it slid out came up blank.

**Screenshots.** Re-taken by CI: `tscore-` inSeasonTab, top50Tab, valuesTab, avoidsTab and sleepersTab, both widths (sortable headers, the filters, the
link above each preseason table, the phone layout).

## F66 — The unsteady league switch scroll test

Tests and docs only: no `CACHE_NAME`, no visible change. F66 is a provisional ID. Two failures in `league-switch.spec.mjs`, both
the tests' own timing; the page doesn't jump.

**"A scroll to somewhere else stays there"** (209 instead of 89, PR 367). The test adds 120 px above the cards, waited five
animation frames and measured. On a busy computer Chrome can run five before it lays the page out, so `holdSpot`'s ResizeObserver
(`js/mls/nav.js`) hadn't run yet. In the traced failures it ran 30 to 35 ms later, in the first layout, and put the place back.
That comes before the browser draws, so nobody sees the 209.

**Fix.** The test's `fillIn` waits for its own ResizeObserver on the same tab. Noted in `docs/TESTING.md`, "How the tests work".

**"Where you left it"** (66 instead of 89, CI run 51537159208). That run had the spec from before F62: a glide left the page off
target before the tab changed. The old spec still fails that way (87 and 74); F62's doesn't.

**Checked** with 10 browsers at once on 4 cores: 9 of 80 failed before, 0 of 70 after on desktop; 0 of 25 on phone, and 0 of 40
for the second test. With `nav.js` broken on purpose, the fixed test fails 6 of 6 when the place is held against a scroll. With no
holding at all it fails only some phone runs in Chrome, whose own scroll anchoring does the same job; Safari's engine relies on
the holding, and passed on CI.

**/code-review.** No important findings.

## U2c — One-time tips in both apps

From U2's option B ([`onboarding.md`](onboarding.md)). Four tips for new users, each until Got it, Turn off tips, Escape in it, or doing
what it says: Tracker (Pick and Taken), Board (Auto-Sync), Lineup (swapping two players), Scout (Auto-Find).

**What changed**
- `js/shared/ui/tips.js` is now `createTips`, one per app (`js/mds/tips.js`, `js/mls/tips.js` say which tip goes where and when). U3c's name
  tip runs through it too, looks the same, and is still for everyone.
- One tip a visit to a tab, so for a new user the name tip comes on the next visit. None starts over an open dialog, none during Live Sync.
- The tips-seen keys also hold `new`, `known` or `off`. The first load decides: leagues, rankings or a draft already here means `known`,
  which leaves the four off. A one-time code from another device (S69) sets `known` too. No new key.
- The Board's tip needs a Sleeper draft that's still on: without one the switch only gives an error.
- Settings has "One-Time Tips, Show again" in both apps. It brings back all of them, the name tip included.

**Benton's decisions (2026-12-24).** All four, as sketched: a box in the page (as U3c's), not a floating window, which would cover the
rows below. Scout's tip is about Auto-Find because the planned words repeat the line already under its buttons.
After the user pass he kept two spots as they are: the Lineup tip under the first player, a scroll down on a phone, and the gap it and the
Tracker's open in a desktop row.

**Tests.** `tests/one-time-tips.spec.mjs`. Other specs still have tips hidden (`.one-tip`).

**Screenshots re-taken by CI** (the new Settings row), both widths: `mds-empty-settings`, `mls-league-settings`.

**/code-review,** all three fixed, each tested: a refused swap put the Lineup tip away; a redraw took a keyboard's focus off the tip (on the
Tracker, onto Pick); the Board's tip showed for a draft started here once a username was saved (`isSleeperDraft`, now in `cardFacts.js`).

**Left over.** Not tried with a screen reader or on a real iPhone.

## S74 — Your rookie drafts in one list

From D1. Every rookie draft had to be added by pasting its ID, and up to eight ran at once.

**What changed**
- `js/mds/rookieDrafts.js` (pure): which drafts are rookie drafts, whose turn it is, the time left, your picks, the list's order.
  `js/mds/rookieDraftsCard.js` asks Sleeper and draws the card at the top of the Dashboard. S42 should build its card per draft on these rows.
- Requests: your drafts, then three or four per rookie draft; again every 2 minutes while the Dashboard is on screen (30 with none listed).
  You, the season, leagues, teams and rosters are asked for once an hour. The last answer is saved (`mds_rookie_drafts`, stays on its device).
- `openSleeperDraft` (`sleeperSync.js`): Open switches to a saved draft's own rankings before syncing, and gives a new one its own copy.
- `eachLimited.js` moved from `js/mls/leagues/` to `js/shared/`.

**Rules worth knowing.** Rookie draft: a dynasty league, 8 rounds or fewer, linear (or snake with Sleeper's rookies-only setting). Sleeper's
overnight pause (`autopause_*`) is in minutes after midnight UTC, inferred from its default, 300 to 1020: 1 AM to 1 PM in New York. A
commissioner's pause isn't in the data once it ends, so a clock past its end shows no time.

**Benton's decision (2026-12-24).** As sketched: Draft Strategist's username, else Lineup Strategist's; before the order is set, only the rounds
you hold. S71's projected slot can go there once it's merged.

**User pass, his picks.** Built: one list for all rookie drafts, but only between drafts with the same quarterbacks (his point: Superflex
and 1QB rank rookies differently); four drafts on phones, then Show all. Not picked: Live Sync turned on by Open.
- `js/mds/rookieRankings.js`: loading rankings offers them to your other opened rookie drafts of the kind; a first Open takes the list
  loaded for one of its kind (`rankedFor` on the draft), or says the list on screen may not fit. Superflex or two QB spots count as Superflex.
- `js/mds/moveRankings.js`, from S69's `sendDevice.js`: gives a draft another list and keeps its picks and queue on the same players.

**Not checked.** A rookie draft that's really running: none exist until about April 27, 2027. Look at the time left overnight then.

**Separate bugs, on main too, not fixed.**
- Loading rankings into a draft that has picks marks the wrong players taken. Fixed in F69.
- A draft added by pasting its ID gets no list of its own until you load one (seen in the code), so it can come back with another draft's.

**/code-review.** Six findings, all fixed: a draft under way with no order broke the card; a copy of another kind's list, or an empty one, could
be passed on as "your 1QB rankings" (hence `rankedFor`); drafts added by ID could lose their queue (now left out); a failed rosters answer was
kept for an hour; a row that stopped loading looked current (it now says since when).

**Screenshots.** Re-taken for the Guide's new bullet in step 2 and legend line: `desktop/mds-empty-guide-part1.png`,
`phone/mds-empty-guide-part1.png`, `phone/mds-empty-guide-part2.png`.

## F69 — New rankings in a draft with picks

Found in S74. Picks, your team and the queue are saved by a player's place in the list, and loading another list left them where they
were: with a list that starts with Allen, Allen was marked taken for Chase. A sync added the right players back but kept the wrong ones.

**What changed.** `applyRankings` (`js/mds/import.js`) moves the open draft's picks, team and queue with `movePicks` (S69, S74), for a new
list and for a blend. List and draft are saved together or not at all. A picked or queued player the new list doesn't have goes on the end,
unranked, as for a list sent from another device; "Loaded N players" doesn't count him.

**Not undone.** A draft that already has wrong players marked keeps them: nothing saved says which are wrong. Undo puts them back.

**Tests.** `tests/mds-new-rankings-picks.spec.mjs` (the first two failed on main), `tests/unit/moveRankings.test.mjs`. `mds-storage-full.spec.mjs` also checks the drafts stay as they were.

**/code-review.** Seven findings, all fixed. In `moveRankings.js`: a player listed twice (the first row, as Live Sync), a defense under another
name (its team), a list with no positions (the name alone). Elsewhere, a player kept off the end of the list (999) no longer shows as 999 with
a big Reach on the Tracker, gets no Recap grade, isn't blended as if ranked 999th, and isn't said to have FFC's ADP. `isUnranked` says which.

**Left over.** S74's other bug, now F70.

## F68 — The unsteady tap-feedback test

Tests and docs only: no `CACHE_NAME`, no visible change. `tap-feedback.spec.mjs:103` failed once on main's CI (run 51644610154) with
"Could not find node with given id". The test's own timing, not a page bug.

**Cause.** `seedMls()` can return before the week's scores are in. When they come, the league cards redraw once
(`announceStatuses`, `js/mls/week/playoffBrackets.js`), which replaces the league name's button. The test finds that button and
presses it in two DevTools steps; a redraw between them leaves it holding a button that's gone.

**Fix.** The test waits for that redraw (`mls:playoff-brackets`, the event it's sent with; no brackets are involved in the
fixture's week 2). Noted in `docs/TESTING.md`, "How the tests work".

**Checked** under load on 4 cores. As is: 1 of 120 failed before, 0 of 80 after. With the scores held back until around the press:
10 of 160 before, all with CI's error, and 0 of 160 after. The whole spec passed 10 times over, desktop and phone.

## F70 — Rankings for drafts added by their ID

Found in S74. A draft added by its ID saved no list of its own unless a pick was missing from the rankings, so it used the shared list:
whichever was loaded last, in any draft. Its picks go by place in the list, so they named other players. Pasting a saved draft's ID with
another draft open also matched its picks to the list on screen.

**What changed**
- `syncSleeperDraft` gives a new draft its own copy (as S74's Open did), and opens a saved one's own list before matching its picks.
- `keepOpenPool` (`js/mds/storage.js`): a draft that's open without a copy, from before this, gets one when another draft opens.

**Not undone.** A draft without a copy whose shared list has already changed: nothing saved says which list it had.

**Tests.** `tests/mds-pasted-draft.spec.mjs`; both failed before.

**/code-review.** One finding, fixed: with the browser's storage full, the copy failed without a word. It now says so.

## Q2f — T-Score downloads its sheets only when the saved copy is old

**User-visible effect.** Opening T-Score again within 12 hours shows the rankings saved in your browser, with the time they were
updated, and downloads nothing (it was four sheets on every visit, with "Checking for newer rankings…" each time). A **Refresh**
link beside that time, or reloading the page, gets the latest.

**Benton's decision (2026-12-24).** Twelve hours, over one hour (suggested) and every visit (T3's choice). He was told a returning
visitor can see last week's rankings for up to 12 hours after the sheet is updated, unless they reload.
Then, from the user pass: add the Refresh link before the pull request.

**What changed.** `savedCopyWillDo()` in `js/tscore/inSeason.js`. The saved copy (`tscore_inseason_cache`, no new key) gains
`complete`: a copy where any of the four tabs failed isn't kept for 12 hours, and copies saved before this card fetch once more.

**Tests.** `tscore-inseason.spec.mjs`: 11 hours old, 12 hours old, a reload, a time in the future, a failed tab, Refresh (once per tap, offline). The tests' fixed clock
hides whether a page was reloaded, so `preparePage` (`tests/helpers.mjs`) now passes the browser's own answer through.

**Screenshots.** Re-taken for the Refresh link (on phones "How it's projected" moves to its own line):
`desktop/tscore-inSeasonTab.png`, `phone/tscore-inSeasonTab.png`.

**/code-review.** Two findings, fixed: a sheet that failed while the others loaded showed old rows under the new time (a line now says so);
the clock change in `helpers.mjs` broke specs that open two pages.

**Left over.** Nothing.

## F67 — Auction drafts on the Board

F65's leftover. A Sleeper auction was laid out as a snake by the order players were sold, so they sat under teams that hadn't bought them.

**What changed**
- `js/mds/auction.js` (pure): who bought whom, prices, money left, the most a team can bid. `js/mds/auctionCells.js` draws a header and a price,
  shared with the Guide's legend. `board.js` draws an auction on its own (`auctionHTML`); every other draft goes through `gridHTML` as before.
- `sleeperSync.js` saves `budgets` ({ slot: dollars }) on the draft, and a changed price or budget now counts as something new.
- The Tracker's pick badge shows your money and the most you can bid. No Value, Reach or Draft Recap in an auction. A player's
  card says what he cost.

**Sleeper's data, checked on 11 finished public auctions.** `draft_slot` is the team that bought him. `round` only counts players sold, so it isn't
that team's nth player. `metadata.amount` is the price, as text, and only auctions have it. `settings.budget` is everyone's; `budget_7` is slot 7's own
(a slot, not a roster). Spending can pass the budget after a commissioner's edit: "$12 over".

**Benton's decision (2026-12-24).** As sketched: teams across, players in the order bought, money left and max bid on top. Not picked: priciest
first, no max bid, the Board only. Manual drafts don't get an auction type.

**After the user pass** he picked all three fixes. Names and money stay in view as the Board scrolls: they're a strip of their own
(`#draftMatrixHead`), because the grid scrolls sideways and nothing inside it can stick to the page. The Team tab has each player's price. The
Tracker has the max bid on phones too, on a second line. Other drafts' headers still scroll away.

**Rules worth knowing.** An auction synced before this shows prices at once and "$149 spent" until the next Sync brings the budgets. A player
marked by hand (Pick or Taken) has no price and isn't on an auction's Board until Sleeper has him.

**Tests.** `tests/unit/auction.test.mjs`, `tests/mds-auction.spec.mjs`.

**Screenshots.** The Guide's new sentences and legend row change its baselines, re-taken by CI:
`desktop/mds-empty-guide-part1`, `phone/mds-empty-guide-part1`, `phone/mds-empty-guide-part2`.

**The fresh review** found four, all fixed: rankings loaded without Sleeper's IDs had no price on the Team tab (now matched by name, as the sync
does); on phones the strip could start over the wrong columns after a draft switch; saving Settings could change everyone's max bid (Sleeper's roster
size is kept as `draft.spots`); a draft with no saved slot didn't mark your team (now the team that bought your players).

## S75 — Who'll still be there at your next pick

From D1. In a synced draft the Tracker has a line with your next picks, and each player (the queue's too) his chance of lasting to the
next one. On the clock, it's for the pick after this one.

**What changed**
- `js/mds/stillThere.js` (pure): your picks to come (F65's order and traded picks), the order players are likely to go in, and the chances.
  Each pick takes the k-th player left with weight k^-falloff within a reach, worked out exactly instead of by D1's simulation.
- `js/mds/tracker.js` draws both (`renderNextPicks`; `lastChanceMarkup` in badges.js). Nothing new is fetched and nothing is reordered.
- `js/mds/sleeperSync.js` saves `rookie` and `startup` on the draft (`isRookieDraft`, rookieDrafts.js); S76 uses `rookie` too. A draft synced
  before this needs a Sync.
- In a rookie draft, a list that's mostly veterans counts its rookies only, so a full dynasty list works there.

**Benton's decisions (2026-12-24)**
- "25% at 2.07" right of the name, the bar under the words: the look of one first sketch, the clarity of the other. Not picked: colored words with
  no bar, the bar beside the words.
- Redrafts too, in every round, with ADP. Later rounds spread wider was his point: managers care less about cost as a draft goes on.
- From the user pass: the line says what the chances are from, your list or your list and ADP. Not picked: the chance on his card.

**Checked on his 2026 drafts** (scripts in project files s75/source/; error: 0 is perfect)
- One fixed spread (D1's 1.09 and 25): fine in 12 rookie drafts (0.165), but in four 1QB redrafts players given under 20% lasted 18% of the time
  in rounds 5 to 8 and 43% from round 9.
- Falloff 1.3 / (1 + 0.1 a round), reach 25 + 3 a round: 13% and 27%, with far fewer such chances; rookie drafts as good (0.164). Settings
  chosen on three redrafts held up on the fourth.
- ADP alone (Sleeper's or FFC's) is no better than a list. Averaged half and half with one league's order: 0.180 to 0.160 in rounds 1 to 4,
  0.218 to 0.196 in 5 to 8, no gain later. Only a fetched ADP counts, and only with 100 players or more.
- Dynasty startups (two) did about as badly as guessing, so they're left out, as are auctions.

**/code-review.** Five findings, all fixed: a player with no fetched ADP counted as going last; picks marked by hand before Sleeper's first weren't
counted; a draft whose kind isn't known (synced before this, or its league didn't load) was taken for a redraft, and now shows nothing until a
sync says, Live Sync's included; editing roster limits changed the number of rounds (`draftRounds` keeps Sleeper's); a long list loaded without
Sleeper's rookie marks.

**Screenshots.** Re-taken for the Guide's new Tracker line and legend line: `desktop/mds-empty-guide-part1.png`,
`phone/mds-empty-guide-part1.png`, `phone/mds-empty-guide-part2.png`; again after F67, which changed the same lines. An auction is told by F67's
`isAuction`, so one synced before its type was kept shows no chances either.

**Left over.** Four redrafts is few, and the ADP was the end of preseason's: check again after the first 2027 rookie drafts (late April) and
2027's redrafts.

## S76 — Your team in a rookie draft

2026-12-24, branch `claude/project-thread-6t6vwm`, PR 383, v3.0.23. In a synced rookie draft of a league you're in, the Team tab shows your whole
roster by position with the rookies you've picked, and each position's league rank. Bottom third = Thin, also on the Tracker's position
buttons. It never reorders anything. Any other draft keeps Roster Limits and the lineup slots.

- `js/mds/rookieTeam.js` (the rules, no page), `js/mds/rookieTeamView.js` (asking, drawing). Every team's picks count, whether or not
  Sleeper's rosters have them yet. "was 12th" is the rank without this draft's picks.
- `sleeperSync.js` saves `rookieLeague` on the draft, beside S75's `rookie`. No new storage keys: rosters are kept for the visit, asked again after
  10 minutes or a Sync.
- Power Rankings' math moved to `js/shared/power.js` (with `rankings/rankingIndex.js` and `pickKey.js`), unchanged; the old files re-export it.
- The roster's columns follow the card's own width, not the window's: Export draws the card 480px wide on any window.

**Benton's decisions (2026-12-24).** The mark goes on the Tracker's position buttons, not on players. Veterans are valued by the dynasty
rankings that league uses in Lineup Strategist, else FantasyCalc's.

**Added while building.** A drafted rookie your rankings don't have uses FantasyCalc's value, and the card says so.

**Worth knowing.**
- Ranks can differ a little from Power Rankings: its quarterback market prices and "I'm competing" aren't applied here.
- This doesn't make Draft Recap show in rookie drafts: it still waits for a full roster (D1's S77, not picked).

**Not checked.** A rookie draft that's really running (none until about April 27, 2027), and whether Sleeper adds picks to rosters during one.
Tried on a finished 2026 draft replayed to pick 15.

**User pass.** Fixed: the exported image squeezed the roster into two overlapping columns. Picked: your picks in a card of their own
at the top, a block each in the position's color (as one line they read as part of the text), with a green stripe on the same rookies in
the roster; tapping a rank jumps to its players. Not picked: folding unranked players.

**/code-review.** Five findings, all fixed: "nullth" ranks for a team with no players; a rookie left unranked after your rankings changed in
Lineup Strategist; Live Sync never noticing a rookie draft when the league hadn't answered at first; a pick keeping its draft-day position and
team; a pick Sleeper sends without a roster going missing.

**Screenshots.** Re-taken by CI. The Guide's new sentence and legend line: `desktop/mds-empty-guide-part1.png`,
`phone/mds-empty-guide-part1.png`, `phone/mds-empty-guide-part2.png`.

## Q2d — The site's saved files are checked once a day

2026-12-25, branch `claude/project-thread-95wxi8`, v3.1.0. From Q2's research (network.md, card 4) and the Dec 18 code review (bug 8).

**What changed.** All in `sw.js`:
- A file in `PRECACHE_ASSETS` is used from the cache, and asked for again only once its copy is a day old (`isSettled`). The age is the
  server's `Date` header, which an "unchanged" answer renews. Until one check comes 10 minutes after an install, every load checks. Measured before on the live site, a repeat visit's worker made 213 requests
  on `/lineup/`, 113 on `/` and 31 on `/t-score/`. Now it's the page alone, counted on the test server (the live site adds Cloudflare's
  own `/cdn-cgi/speculation`).
- Offline, a page is saved and found without its query string, and an address never saved opens the page it's under. `/lineup/?ref=share`
  used to open Draft Strategist.
- The four logos are precached (46 KB, once per release): offline they were broken pictures on a page never opened before. check-precache
  now covers `<img>` too.

**Benton's decisions (2026-12-25).** Once a day, over only at a release or every visit; the check is a safety net for a file that installed
wrong (an edge still on the previous deploy, as in the A1 bug). v3.1.0, since `sw.js`'s own behavior changed. Yes to the offline logos.

**Worth knowing.**
- A release arrives as before: a new `CACHE_NAME` installs every file, and the visit after that shows it (release-label.spec.mjs).
- `*.pages.dev` previews still check on every load, since a branch is pushed many times under one `CACHE_NAME`.
- `sw-html-for-asset.spec.mjs` ages the saved files (`ageSavedFiles`), or it would pass without asking the network.

**/code-review.** Two findings, both fixed: an old file installed mid-release would have stayed a day (hence the 10 minutes); and the offline
fallback used `/lineup/index.html`, which Pages redirects, so browsers refuse it (true of `/index.html` before Q2d too). `tests/serve.mjs` now
redirects `index.html` as Pages does.

**After the release (PR 384).** Counted on the live site: 2 requests on a repeat visit to any page. `release-label.spec.mjs` failed now and
then: Q2d dropped its wait for the background check of `sw.js`, which still runs for 10 minutes after an install. The wait is back.

**Not checked.** A real iPhone.

## S25 — What the dynasty market did since your rankings

2026-12-25, branch `claude/project-thread-6srqfs`, v3.1.1. In dynasty and keeper leagues, a player whose FantasyCalc dynasty rank has
moved far since the dynasty rankings were saved gets a "Mkt" chip (arrow and spots) on the Roster tab and in the Trade Analyzer. Tap: from where
to where, and since when. Your rankings never change.

- `js/mls/rankings/marketMoves.js` (the rules, no page), `js/mls/scout/marketSince.js` (asking, keeping, the chip). The value curve moved to
  `js/mls/trade/rankValue.js`, unchanged.
- New key `mls_market_snapshots`: the market's ranks per ranking set and format (a set can serve leagues with different PPR or TE premium), about
  9 KB each. It carries the set's `updatedAt`, so replacing or deleting a set drops it with no hook.
- A format with no snapshot gets one at the next visit, with its own date, and the chip's text says that day.
- It fills `mls_market_sets`, never the values in use (they may be an uploaded file). So a dynasty league's market is now often there before
  Analyze is tapped; two older specs say so, and badge-legend counts these chips apart. "Auto-fetch market values" off: nothing is asked.

**Benton's decisions (2026-12-25).** Spots moved, not percent (percent passes 2,500% for deep players). At least 25% of the trade value and 500 points:
1 to 4 players on each of Benton's 14 dynasty rosters over the last 30 days. Roster tab and Trade Analyzer, not Power Rankings. Only the day the
rankings were saved, no weekly history.

**User pass.** Both picked: a "Market moves" line above the roster list naming who has a chip, and the trade chip on the name line.

**/code-review.** Four findings, all fixed: chips not drawn when another call had fetched the market; a storage-full message nobody asked for; no
market kept after an In-Season upload to a set another league uses as dynasty; a stored market shown as today's however old (now a day at most).

**Worth knowing.** The app still doesn't read FantasyCalc's own value, only its rank (K8), so the threshold uses the Trade Analyzer's curve. A player
the market didn't list then, or doesn't now, counts as just below its last player, and his chip has no number.

**Found, not fixed.** Market values are always asked for 12 teams: the code reads `league.settings.teams`, which a sync never saves (card F71).

**Screenshots.** Re-taken by CI. The Guide's new legend line and Roster sentence, and the lines they push down:
`desktop/mls-league-guide-part1.png` to `part3.png`, `phone/mls-league-guide-part2.png` to `part5.png`.

## M13 — Your team beside the Tracker

2026-12-25, branch `claude/project-thread-dnsubo`, v3.1.2. From 1200px wide the Tracker has a second pane with your team, in view while the list
scrolls and redrawn with every pick. Below 1200px, and with no rankings or no draft, the Tracker is one column as before.

- `js/mds/teamPane.js` draws it: starting spots with counts on top and the bench below; prices in an auction (F67); in a rookie draft S76's
  roster and league ranks, where a rank scrolls the pane alone.
- `js/mds/lineupSlots.js` (pure): who fills which spot, moved out of `team.js` so the pane and the Team tab can't disagree.
- `css/mds.css`: a grid on `#trackerTab`. Its last row takes the slack, or a pane taller than a short list would push the cards apart.

**Sizes.** 360px, 412px from 1600px, a 24px gap (M18's review). 1200 and not Material's 840, which leaves 744px beside the rail, too little
for two panes. `motionTokens.test.mjs` now allows 1200 and 1600.

**Benton's decisions (2026-12-25).** 1A, lineup slots with counts on top. Not picked: 1B, grouped by position. Told, with no objection: the Board
stays as it is, and the Dashboard waits for S42. From the user pass he picked all three fixes: an Undo on each player in the pane (in an
auction the price takes the bye's place), Reset Picks its own size from 600px up instead of a bar across the Tracker, and your picks above
the roster in a rookie draft.

**Tests.** `tests/mds-team-pane.spec.mjs`, `tests/unit/lineupSlots.test.mjs`. `mds-rookie-team.spec.mjs` now looks in the Team tab only, since
the roster is on the page twice.

**/code-review.** Three findings, all fixed: after rankings went away and came back the pane was empty; an extra WR could take W/R or W/T and
leave an RB or TE on the bench with a spot open (the Team tab had this too, and its order changes with it); a redraw could drop the keyboard's
place to the top of the page.

**Screenshots,** re-taken by CI: `desktop/mds-draft-tracker.png` (the pane, Reset Picks),
`desktop/mds-empty-tracker.png` (Reset Picks); for the Guide's new line,
`desktop/mds-empty-guide-part1.png`, `phone/mds-empty-guide-part1.png` and `phone/mds-empty-guide-part2.png`.

## N4 — You're on the clock

2026-12-25, branch `claude/project-thread-gddt5q`, v3.1.3. During Live Sync, Draft Strategist alerts you 2 picks before yours and again at yours, once
each, while you're elsewhere. Off until turned on, in Settings (Notifications) or with "Alert me" on the Tracker, which also starts Live Sync.

- `js/mds/clockAlertRules.js` (pure: when, the words), `js/mds/clockAlerts.js` (settings, the check), on S75's `myNextPicks` and N2's `notify.js`.
  `mds_clock_alerts` holds `{ on, ahead }` and stays on its device. An alert is taken back once its pick is made (`clearAlert`).
- `sleeperSync.js`: `afterLiveCheck` runs after every good Live Sync check. `liveTick` goes on while hidden only if `hiddenEvery()` says so.
- Seeing the page at that moment counts as told: coming and going doesn't bring the alert later.
- The time left comes from `last_picked` and `pick_timer`, asked fresh for that alert. Left out with an overnight pause on (most of
  Benton's slow drafts), since the pause stops the clock.
- Alerts work in dynasty startups too, from Settings: the box with "Alert me" doesn't show there (S75).
- Lineup Strategist's alert settings styles moved from mls.css to base.css, and its permission wording to `notify.js`; nothing changes there.

**Benton's decisions (2026-12-25), all four as suggested.** 2 picks early by default (0 to 3 in Settings); nothing while you're looking at the page; "Alert me"
in the next-pick box; hidden checks every 3 seconds, once a minute in slow drafts (10 minutes a pick or more, or no clock).

**Tested on Chromium 153, a tab really hidden for 8 minutes.** The page's own 3-second timer fell to once a minute after 5 minutes. A worker's, with
the page doing the fetch, stayed at 3 seconds, so `hiddenTimer.js` uses one. Playwright's pages never count as hidden, so that ran plain
Chromium under xvfb. Not tried: Safari, Firefox, a real live draft, a browser that puts idle tabs to sleep.

**From the user pass**, both picked: no "Alert me" on phones and tablets, which pause a page you leave (the switch stays in Settings); no "Open
the Tracker" button on the alert when you're on the Tracker.

**/code-review.** Eight findings, all fixed: a pause took an alert down for good; a start or resume was noticed up to a minute late (now 9
seconds when it matters); players marked before pick 1 counted as picks; leaving before a new draft's first sync got no hidden timer; a hidden
tab saved over another tab's drafts (it now saves when you're back); closing the early notification could close the next; the
"Draft complete" toast went unseen; the last draft's pace was used for a new one.

**For N7.** `dueAlert` is the shared rule: it takes a saved draft and Sleeper's status.

**Tests.** `tests/unit/clockAlertRules.test.mjs`, `tests/mds-clock-alerts.spec.mjs` (real worker, so a few real seconds each).

**Screenshots,** re-taken by CI: `desktop/mds-empty-settings.png` and `phone/mds-empty-settings.png` (the new Notifications section); for the
Guide's new line, `desktop/mds-empty-guide-part1.png`, `phone/mds-empty-guide-part1.png` and `phone/mds-empty-guide-part2.png`.

## Q2e — The outside libraries come from the site

2026-12-25, branch `claude/project-thread-uj2nnr`, v3.1.4. PapaParse 5.4.1, html2canvas 1.4.1 and SheetJS 0.20.3 (was 0.18.5: CVE-2023-30533,
CVE-2024-22363) are the publishers' files in `js/vendor/`, precached. Visible effect: rankings uploads and image exports work offline.

- `js/vendor/README.md`: versions, sources, how to upgrade. `vendorLibraries.test.mjs` pins each file's hash.
- `loadScriptOnce` takes an `integrity` hash and marks what it loads `data-optional`: now that they're same-origin, a failed one would
  have raised boot.js's "app didn't load" banner over a working app. PapaParse's tag has it too.
- `check-precache.mjs` reads `loadScriptOnce('/…')` calls.
- MathJax stays on jsDelivr, at 3.2.2 with a sha384 hash (the same bytes `mathjax@3` served). Checked with the real file and the rules
  enforced: the equation draws, and a changed file is refused. The hash doesn't cover the fonts it loads.
- `tests/fixtures/rankings.xlsx` and `.xls`, written by openpyxl and LibreOffice: no spec had uploaded a real workbook before.

**For W12's check (Dec 30) and W13.** `_headers` no longer lists cdnjs, and MathJax's folder is `mathjax@3.2.2/`. On someone's first visit after
this release, the old service worker can still hand out the old `scriptLoader.js` or T-Score script. If they export, upload an Excel file or
open the equation on that visit, the console reports cdnjs or `mathjax@3/`. That's expected, and gone on the next visit.

**Cost.** Precaching all three adds about 385 KB compressed to each release's background download, most of it SheetJS.

**MathJax when a formula shows** (the card's question): T2 already did it, so no card.

**Fixed on the way** (Benton's yes, 2026-12-25). When the Excel reader couldn't load, Draft Strategist and the market upload said to try again
but kept the file picked, so picking the same one did nothing (the browser sees no change). Both now clear the picker, as the CSV path does.

**/code-review.** No important findings. Benton cleared the merge once green.

## S40 — Opponent strength in the Matchup Simulator (measured, not needed)

2026-12-25, branch `claude/project-thread-m2h286`. Research only, no app code. Full numbers: `simulator.md`, section 5.

**Answer.** Sleeper's projections already price the opponent. In the owner's own weekly files (weeks 9-15, 1,191 player-weeks)
players with the 8 easiest matchups were projected 11.17 and scored 11.14; the 8 toughest, 11.02 and 10.91. Four seasons
(11,375 player-weeks) say the same for QB, RB, WR, TE and K. Team defenses leaned 0.84 points per spread in 2023-2025, but not in
2026 (0.06). Hard matchups aren't more boom-or-bust either (2% or less).

**Tried on 781 of the owner's games:** what 2023-2025 taught is no better (Brier +0.0009 ± 0.0004); a made-up matchup boost of 5
to 10% makes the chances worse (+0.0037, +0.0089). Widening tough matchups changes nothing (0.0000).

**Owner's decision** (2026-12-25). Leave the Simulator as it is; merge the notes. Its results already say the projections
account for "this week's specific matchup".

**Scripts.** `simulator-backtest/opponent.mjs` (new); `fetch.mjs` and `load.mjs` take a last week (default 12, as Q4 used). Fixed in
`sim.mjs`: a comment had swallowed the calls that load the app's worker, so `kickoff.mjs` and the other `appWorker` scripts crashed.

**/code-review.** One real finding, fixed: 73 starters with no projection were simulated around 0, not their average as the app does.
The tables above are from the re-run; the conclusion is the same.

**Left over.** None new. Best Ball still plays one fixed lineup (docs/TESTING.md); league scoring was fixed by S49.

## S61 — Trade ideas

2026-12-25, branch `claude/project-thread-xcwrcv`, v3.1.5. A "Trade ideas" fold at the top of the Trade Analyzer: up to five offers for the
active league, one per team, each with the reason for both sides, and Open, which fills in the Trade Analyzer and runs it.

- `js/mls/trade/ideas.js` (pure): the choosing. Both sides must gain by Power Rankings' own Start or Future score, the market must call it fair
  with the Trade Analyzer's math, and your rankings must call it fair or better for you. The limits are the constants at the top.
- `js/mls/trade/ideasState.js` (pure): are trades closed, who can still win the title. `ideasSection.js`: gathers, draws, says why when empty.
- Worked out only while the fold is open. 20 to 70 ms in a 12-team league, so no worker.
- The league's status and deadline are asked from Sleeper when the ideas are, not saved by sync. `trade_deadline` is the last week trades go
  through (a league with 14 took trades in week 14, none after); 99 is no deadline.
- Open sets More analysis's Value by to the rankings the idea was judged by, else a Competing team out of its playoffs read "To make it fair,
  they'd add 8,000" on it.

**Benton's decisions (2026-12-25).** At the top of the Trade Analyzer, not the Roster tab. What a better lineup means depends on the team: this
season if it's competing and still in the playoffs, next season if it's rebuilding or out; applied to the other teams too. Judged the sample
trades of three leagues before any UI was built. Told as defaults: five at most, 1-for-1 and 2-for-1 only; a rebuilding team keeps its next 1st
and takes no older players.

**Fix, 2026-12-26 (v3.1.8, Benton's report on v3.1.5).** For a team playing for this season, "fair by your rankings" read the dynasty set only,
and the lineup score could rise on a losing trade: it stops counting a position at 150% of the league's average, so giving up a deep position's
starter cost nothing. Now that team's ideas have to be fair by the In-Season set (a pick you'd get doesn't make up for it), and for every team
the starters have to gain 1% in plain value before a better score counts. Cards show both numbers, matching the Now and Long-term tiles, and a
note says when there's no In-Season set. Benton wanted the long-term cost to be the user's choice: Fair both ways (default) or This season
first, `ideasSeasonFirst` in `mls_trade_settings`, one choice for every league, shown only where it changes anything. /code-review, one finding, fixed: a player missing from In-Season only
wasn't named as counting 0 this season.

**From the user pass,** all four picked: "Back to ideas" above the verdict; Long-term before Now for an opened idea that's judged on next
season (`openedIdea.js`; every other trade keeps Now first); a player missing from your rankings is named on the card, since he counts as 0;
"Starting lineup" in the reasons.

**Guard.** The In-Season list leaves out players hurt for the year, so they read as worthless: a team playing for this season never gives up one
who's in the dynasty top 100.

**/code-review.** Six findings, all fixed: bracket spots Sleeper hasn't filled counted as knocked out; an unranked player showed as
"derrickhenry"; offers went to teams without a manager; editing the starting slots, or a sync ending mid-run, left old ideas up; a reason about
next season's lineup read against the table's this-season Start, so it now says "Next season's starting lineup".

**Limits.** "Competing" is off until you turn it on, so a new user's dynasty leagues read Rebuilding: the line above the ideas says which, and links to the switch.

**Tests.** `tests/unit/tradeIdeas.test.mjs`, `tests/mls-trade-ideas.spec.mjs`.

**Screenshots,** re-taken by CI (the fix re-took the five Guide ones, whose paragraph grew): `desktop/mls-league-scout.png` and `phone/mls-league-scout.png` (the closed fold); for the Guide's new
paragraph, `desktop/mls-league-guide-part2.png`, `desktop/mls-league-guide-part3.png`, `phone/mls-league-guide-part3.png`, `phone/mls-league-guide-part4.png` and
`phone/mls-league-guide-part5.png`.

## M6 — Readable small text, and T-Score's tabs

2026-12-25, branch `claude/project-thread-vk55sm`. With M2 (focus) this covers S15.

**Measured again** (axe-core 4.14, every tab, 390 and 1280px): the same list as M18's in November, plus the Team tab's empty spots (2.7),
first names on the Board's tinted cells (4.49), the market chips from S25, and two things axe can't see: position buttons dimmed while another
is picked (about 2.1) and field hints (about 4).

- `css/base.css`: `--red-text`, `--purple-text`, `--blue-text`, `--pos-def-text` for words. The strong hues stay as fills and borders. QB
  and WR as words pass on a card and keep theirs.
- Injury badges: a darker red (`#d93025`) under the white. Stack: dark text on the same orange. Move chips: a darker fill.
- Dimmed on purpose, but readable now: empty pick numbers (`.draft-cell-num`), empty roster spots, unpicked position buttons and counts.
- Disabled: `--disabled-opacity` (38%) and one rule at the end of STATE LAYERS. Buttons disabled because they're working keep full strength,
  since their words are the status. The header's league arrows now dim with one league (they looked usable).
- T-Score's tabs: `role=tablist` / `tab` / `tabpanel`, arrow keys, Home and End, a 3px line that slides (`placeNavMarker` in
  `js/tscore/main.js`; `placeTabMarker` only knows the apps' `.nav-bar`). Their font is the site's now; as buttons they had the browser's.

**Benton's decisions (2026-12-25).** All of it as pictured, and brighter faded rows too: rows that no longer count (Who to root for's
settled players, "too late" free agents, Don't start, consolation games) go from 50 to 72% to one `--faded-opacity` of 85% (80% left tier
numbers and position words just short).

**Tests.** `tests/contrast.spec.mjs` (new failures fail the run; `ALLOW` is empty) and `tests/tscore-tabs.spec.mjs`. axe-core is now named in
`tests/package.json`; Lighthouse already brought it.
Added 2026-12-26 (tests only, its own pull request): two tests failed now and then on T-Score's tabs, `touch-targets.spec.mjs` (on main
after this merged) and the fade test in `phone-polish.spec.mjs`. Both looked at the strip while it glided to the picked tab. They now run
with Reduce Motion, where the strip jumps. The page was fine.

**/code-review.** Two findings, one cause, fixed: "Skip to content" on T-Score closed every tab and left a blank page (on main too), and with
the new tabs the keyboard couldn't get back to them. An address that isn't a tab now leaves the open one alone.

**Screenshots re-taken** (51 of 59, desktop and phone; the Guide and Scout ones again on top of S61's):

- `tscore-*` (all 14): the new tab strip, 9px shorter.
- `mls-empty-setup`, `mls-forms-setup`, `mls-league-{lineup,roster,scoreboard,scout,settings,setup}` and `mls-league-guide-part1`: the league
  arrows dim with one league, plus the red words and hints. Desktop guide part 3, phone parts 4 and 5: badge samples.
- `mds-draft-{board,team,tracker}`, `mds-empty-{tracker,team,settings}`, `mds-forms-setup`: hints, empty spots, pick numbers.
  `mds-empty-guide-part1` (desktop) and `part2` (phone): badge samples.

## F71 — Market values for the league's own size

2026-12-26, branch `claude/project-thread-hdk454`, v3.1.7. Every league's market values were asked for 12 teams, because the code read
`league.settings.teams`, which a sync never saved. A sync now saves `league.teamCount` (Sleeper's `total_rosters`), and the Trade Analyzer, Trade
ideas (S61), the Trade Finder, the "Mkt" chips (S25) and Auto-Fetch ROS Rankings ask with it. FantasyCalc has 8, 10, 12 and 14, so the nearest is used.

- A league synced before this reads as 12 until its next sync. Manual leagues have no team count and stay at 12: S67 should set `teamCount`.
- **S25's snapshots:** size was already part of the format key, so a league that isn't 12 teams gets a new snapshot, from its first sync after this.
  The old 12-team one isn't carried over: comparing two sizes would read as market moves. It goes when its ranking set is replaced.
- `MARKET_SETS_MAX` is 12, was 6: 19 real leagues play 10 formats now (7 before), and flipping through them would fetch over and over.
- The start card's "Use market rankings" still makes one set per scoring format, at the most common size (U2a's choice), now from real sizes.

**How much it matters** (FantasyCalc, Superflex dynasty, Dec 26, top 150): the median value moves 2% in 8 and 10 teams and under 1% in 14. The most is
about 10% for mid-range quarterbacks in 10 teams, enough to turn Prescott for Hubbard from "Favors You" into "Fair Trade".

**Benton's decision (2026-12-26).** The line under a trade's verdict names the size (`verdict.js`).

**/code-review.** One finding, fixed: with "Auto-fetch market values" off, another size's values were used with no notice. The "Fetched for ...;
this league is ..." line now counts size too.

**Tests.** `tests/mls-fantasycalc.spec.mjs` (four failed on main). Specs on the 2-team fixture league now expect 8 teams. No screenshots change.

## S42 — Draft Strategist's Dashboard: your drafts and a line per setup step

2026-12-26, branch `claude/project-thread-nd9pdr`.

**Benton's picks** (2026-12-25, all five suggestions): one list of drafts with setup as folded lines beside it (not a card per draft); every
Sleeper draft coming or running lists itself, not only rookie drafts; amber stays at 14 days for rankings and 3 for ADP, with a date per
draft; drafts found by Sleeper username; finished drafts folded, with a "Delete drafts" button. The start card (U2b) stays.

- `draftsCard.js` (was `rookieDraftsCard.js`) and `draftRows.js` (was `rookieDrafts.js`): S74's list for every draft. A Sleeper row knows
  whether it's a rookie draft (`rookie`); rows cached before S42 don't say and count as one. Saved drafts Sleeper doesn't list come from
  `savedDrafts.js`. Drafts still waiting in a league whose season is on are left out (the league drafted elsewhere). An auction shows
  players bought. With a pick clock under 10 minutes it asks Sleeper every 30 s, not every 2 min.
- `setupSteps.js`: the lines, which one opens by itself, and Fetch again. It replaces 8A's Setup Progress and the pulsing cards.
- `#draftForm` is one form with two homes: a setup step until there's a draft to list, then "Add a draft" in the list (`placeDraftForm`).
- Each draft carries `rankingsMeta` and `adpMeta` (state.js, WHEN THE LIST IS FROM). The shared keys hold the open draft's. Several drafts
  saved before S42: no date, because one shared date could be another draft's. Lists copied between drafts take their dates along.
- `mds-loading` on `<html>` (index.html's inline script, new hash in `_headers`) keeps what's under the logo unseen until it's filled in.
  Layout shift on a slow visit with drafts saved: 0.14 on a phone and 0.08 on a computer before, 0 now.
- The two banners moved under the cards. No new storage key: folds aren't remembered.
- Specs: `openApp` opens every step's form and shows all the draft form's fields; `{ setupFolds: 'default' }` gives what a person sees.

**Screenshots re-taken** (by CI, on top of M6's): `mds-forms-setup` on
both sizes (the setup lines instead of the forms), `mds-empty-guide-part1` on both and `-part2` on phones (steps 1 to 5 rewritten).

**From the user pass** (2026-12-26), all four picked: optional lines show a dot and "optional", not an empty circle; Quick-Start is green
as on the start card; Aggregate Rankings has room under its text; and an older bug, Save Settings replacing a by-hand draft's "Manual"
username with the Sleeper one.

**On phones** (his question, then his pick over a folded list): the list shows the three soonest, the open draft and any where you're on the
clock (`.is-short`); the rest, Finished and Delete drafts wait behind one button, Add sits by the title, and an amber line on the open
draft jumps to old lists. With eight drafts the setup starts at 645 px, not 890. Fixed with it: a draft not started, where you pick
1.01, counted as "on the clock" (green Open).

**/code-review.** Ten findings, all fixed, with tests. Mostly about whose drafts are listed: `mds_username` is now written only by a find or a
sync (`saveSleeperLogin`), never by Save Settings or by opening a draft synced as someone else. Also: Sync with no Sleeper draft open says
so; a saved draft opens when Sleeper doesn't answer; the form stays put while you type; call outs count what's saved.

**Not checked:** real drafts running (none until spring). S79's look at S74 in late April covers this list too.

## M7 — A type scale and sentence case, for Draft Strategist and T-Score

2026-12-26, branch `claude/project-thread-h4wevb`.

**Benton's pick** (2026-12-26): "Yes, as shown": 11px floor (not 12), each size to the nearer step, Outfit throughout, every label on the list
in sentence case. He was told Lineup Strategist wouldn't change, so it doesn't. After the user pass, "Do all four": T-Score's article headings
on the scale's line heights, its intro balanced and in lower case, "Draft board grid" now "Draft board" with a plainer line, and the
Board's "Auto-Sync" called Live Sync, as on the Tracker.

- `css/base.css`, TYPE SCALE: Material's sizes and line heights as `--type-…` and `--type-…-line`. 26 sizes on screen became nine.
- **Lineup Strategist is pixel-identical.** Shared rules read `var(--ls-size-…, var(--type-…))`, and only `css/mls.css` sets those. **M8** deletes
  that block and the wrappers.
- Line heights: `mds.css` and `tscore.css` use the `-line` tokens where they set one for wrapping text. Single-line rows, `base.css`'s text and T-Score's
  article text (1.7) keep theirs, so lists are no longer.
- Sentence case in `index.html`, `t-score/index.html` and `js/mds/`. Kept: product and tab names, Live Sync, Quick-Start, Buy/Sell,
  T-Score's tier labels, small all-caps styling (TIER 1), "Main Draft" (a saved name). Saved ADP dates keep the old spelling; `cardFacts.js`
  reads both.
- With larger text on a phone (110% to 200%, 320px up), the Tracker, the Guide and T-Score no longer scroll sideways. The Tracker's top
  row wraps when its narrowest forms don't fit (Safari draws it wider: widths set by hand from Chromium failed there). At 320px and 200% three tabs are still 4 to 11px over, as before.
- Not tokens: the queue's star and grip (icons), the one-time code (sized to fit) and the weekly bars' words (px, in a fixed-width drawing).
- **`/code-review`** found four, all fixed: the Tracker's top row was too wide at 110% to 150% text, and at 320px with "Pick: 12.12" or "Draft
  complete"; the weekly bars' numbers ran together with larger text; the Board's initials were cut off on phones (circle 22 to 28px).

**Tests.** `tests/unit/typeScale.test.mjs`, `tests/type-scale.spec.mjs` (no text under 11px; no sideways scroll at 110% to 200%). Specs' labels updated.

**Screenshots re-taken** on CI (35): every `mds-*` and `tscore-*` PNG on both sizes: sizes and labels. No `mls-*` one.

## M5 — Dialogs that name things, full-screen preview, errors under fields, search bars

2026-12-27, branch `claude/project-thread-csfnyo`, built on M7's.

**Benton's pick** (2026-12-26): "Build all with your picks", from sketches: the preview's buttons stay at the bottom (not Material's ✕ and
action in the title row); no toast when the error is under the field; search bars with the site's corners, not round.

- **Confirms.** Every one already had its own headline, so the card's "Are you sure?" was out of date. Now the headline names the league,
  player, draft or set. `tests/unit/confirmTitles.test.mjs` fails on a `showConfirm` without a title.
- **Upload previews and the league picker** fill the window under 600px (`.preview-modal`, `css/base.css`). Confirms and prompts don't.
- **`js/shared/ui/fieldError.js`** (`showFieldError`, `clearFieldError`): used by Add/Sync League, Import All, and Draft Strategist's link form
  and Find my drafts. It returns false when the field isn't on screen, and the caller falls back to a toast. Only errors about a field go
  there: `noSuchUser`, and `noSuchLeague` / `noSuchDraft` (a 404). The start card keeps its own line, which has no icon.
- **Search.** `.search-wrapper`, `.search-icon`, `.search-input`, `.search-clear` in `css/base.css`; `attachPlayerAutocomplete`'s `searchBar`
  option adds them. Every list's rows changed: photo or initials, name, team and tag, position badge. The arrows move the highlight without
  redrawing, which used to jump the list back to the top.

- **After the user pass** Benton said "Do both": Add Player Manually's name has its own row under 600px (position and team were cut off), and a
  failed answer that isn't a 404 says "Sleeper isn't answering right now" (`NOT_ANSWERING`, `sleeper.js`), not that the name or ID is wrong.
- **`/code-review`** found two, both fixed: no message at all if the card was folded while Sleeper answered, and a name or ID corrected
  meanwhile was marked wrong (`asked`). Both now show the toast.

**Tests.** `tests/dialogs-fields-search.spec.mjs`; older specs' texts updated.

**Screenshots re-taken** on CI: `mds-draft-tracker` and `mds-empty-tracker` (search 48px tall), `mls-league-lineup` (the
Simulator's search) and `mls-league-scout` (the two trade searches), both sizes (8 PNGs).

## S80 — Weekly rankings on the Dashboard

2026-12-27, branch `claude/project-thread-mn7y9y`. Benton's idea: Weekly rankings are mostly shared across leagues, so the
Sunday upload shouldn't need the Lineup tab.

**Benton's pick** (2026-12-27), from sketches: a row with an Upload button, not a small text line. ROS and dynasty uploads stay on
the Roster tab. He uses one file for every league; several sets (PPR, Half PPR) and none are covered for others.

- **The row** (`#dashWeekly`, under Last synced): a line per Weekly set in use, most leagues first.
  `js/mls/rankings/dashWeekly.js`; the rules are in `weeklySets.js` (pure).
- **"Save as" in the upload preview**, only for an upload from there: update a set, or a new one its leagues move to, with the leagues in a
  fold. A set named for a week ("Week 16") gets a new one, named "Week 17", once that week is over; any other name is updated in place.
- **No active league.** `saveDashboardWeekly` (`sets.js`) takes its set and leagues from the preview. The Lineup tab's upload is unchanged.
- Saving doesn't redo lineups; the toast's button does (below). "What changed" shows on the Lineup tab only if the open league uses the set.
- **League cards' Rankings chip** (and the All leagues panel's) shows only when rankings are from an earlier week or missing.
- **After the user pass** Benton said "Do all 3": a Sync All button in the "saved" toast (Optimize All with only manual leagues); amber once a
  new rankings week starts, Tuesday morning, not after 6 days (`isThisWeeks`: the row, the chips and the Lineup tab's card header); a file
  can be dropped on the row. The starter alerts' "old Weekly rankings" option still means over 6 days.
- One file per position, renaming and deleting stay on the Lineup tab.

**Tests.** `tests/mls-dash-weekly.spec.mjs`, `tests/unit/weeklySets.test.mjs`; the league card and panel specs' chips updated.

**Fresh review**, all fixed: a set uploaded on the Monday before stays this week's through Sunday; last season's "Week 5" gets a new set, not
Replace; a save during Sync All waits for the run to end (`waitForBatch`); the Lineup tab's age is redrawn once the week is known
(`refreshCurrentNflWeek`); another set's upload leaves the open league's "What changed" card; league choices survive switching "Save as".

**Screenshots re-taken** (CI), both sizes: `mls-league-setup` (the row) and `mls-league-guide-part*` (3 desktop, 5 phone: the Guide's text on
the row, the amber rule and the Rankings chip, which moves everything below it).

## M8 — The type scale and sentence case, for Lineup Strategist

2026-12-27, branch `claude/project-thread-crawkm`, built on S80's.

**Benton's pick** (2026-12-27): "Yes, as shown": M7's 11px floor and nearest step, every label in sentence case, and the tools' names keep
their capitals (the list is in `docs/TESTING.md`, "Text sizes and labels"), because the Guide sends people to them by name.

- `css/mls.css`, `lineup/index.html` and `js/mls/` use only `--type-…` tokens; 32 sizes became nine, six of them on screen. The `--ls-size-…`
  block and its wrappers in `css/base.css` are gone.
- **What gave at the floor on phones:** the initials in a row's photo circle sit 5px higher, clear of the position badge; the Scoreboard's
  title has its own line above the year; Top available's rows are 1.6px tighter; Trade Finder's source line is 12px. A Lineup row is about 3px taller.
- **User pass, all three picked** (2026-12-27): on phones, "Next lock" and the Roster record's PF and PA are 12px, so each fits one line again; the Roster's
  Power Rankings tiles read "Start", "Ovr" and "Future" (FUTURE touched its tile's edges).
- **Saved or compared names keep their old spelling:** "Unknown Team", "My League", "Drafted Team", new ranking sets' default names
  ("Weekly Rankings – 9/15/2026") and export file names.
- **Larger text** (110% to 200%, 320px up): the Dashboard's two buttons, the Power Rankings table (the manager gets a line of its own, by a
  container query), the Lineup header, the trade verdict and the Guide's links no longer push the page sideways. Most did before M8.
- **Left over:** at 320px and 200%, the Dashboard and Settings are still up to 9px over, and the Guide 44px. (`overflow-wrap: anywhere` on the
  whole Guide fixes it, but Chromium then takes 6 s to paint 8,000px of it, so only its links and bold words have it.)
- **Review, one finding, fixed:** the Power Rankings table's wrapper is its own layer now (container query), so an open tooltip in a trade lay
  under the other team's table. The wrapper comes to the front while one is open.
- **Coming back to the Dashboard** on a phone: parts of it aren't whole pixels tall now, so Chromium's scroll anchoring landed 1px off, and
  `holdSpot` (`js/mls/nav.js`) took that for someone scrolling and stopped holding your place. It now puts 1px right and goes on.
- **Safari's engine** (CI only) found three more: the ROS switch's 48px tap area met Edit's below it, the Power Rankings table needed its
  two-line rows from 16rem, and WebKit counts a long `<select>` choice as page width. How to reproduce these in a cloud
  session: `docs/TESTING.md`, "Safari's engine".
- `visual.spec.mjs` gives Lineup Strategist's tabs 60 s: S80's CI run took 29.9 s of the default 30.

**Tests.** `typeScale.test.mjs` covers `css/mls.css`, `lineup/` and `js/mls/`; `type-scale.spec.mjs` covers Lineup Strategist's tabs. Labels updated in
about 90 specs.

**Screenshots.** Re-taken by CI: all 24 of Lineup Strategist's (`desktop/mls-*` 11, `phone/mls-*` 13), since every tab's sizes and labels change.
Draft Strategist's and T-Score's are identical.

## M4 — Connected option buttons, a check on picked filters, bigger switches

2026-12-27, branch `claude/project-thread-f230ie`, built on M8's.

**Benton's pick** (2026-12-27, from mock-ups): look A: the picked option button soft green (not solid, which competes with a card's main
button) and round, with no check (it pushed "Top available" onto two lines at 375px); position filters keep their colors and get a check **after**
the name ("RB ✓", his change; Material puts it before); switches at Material's size with a check when on.

- **One group:** `.segmented` / `.segmented-btn` in `css/base.css` (was `.mls-segmented`, Lineup Strategist only), used by T-Score's pairs too:
  40px tall, 2px apart, 8px inner corners (4px pressed), 20px ends. Colors are `--control-…` in `:root`, for M14 to fold in.
- **The check:** `.pick-check` on a chip's words, drawn by CSS from `aria-pressed="true"` (`.is-picked` for the Guide's samples). A button's own
  `::before` and `::after` are the state layer and the touch area, so the words need their own span. With All picked every chip is lit but only All
  has the check.
- A ranking set's ownership chips have it after the count: "Other teams" fills its chip on a phone.
- **Switch:** 52x32; the handle is drawn at 24px and scaled (16 off, 28 pressed), so only its transform moves. No slide with Reduce Motion.
- "Buy & Sell only" is a filter chip (8px corners), no longer a pill.
- **User pass, both picked:** on a computer Scout's option buttons stop at 28rem instead of filling the card; on phones the Scoreboard's
  view buttons sit clear of the record line.
- `touch-targets.spec.mjs`: option buttons, Scout's and the Tracker's chips now have full 48px targets. The Roster's counts stay on `ALLOW` (columns 3px apart).

- **Fresh review**, all fixed: a ranking set's chips cut the check off ("FLEX"), so on phones they're 3px apart and a check that doesn't fit goes under
  the name; at 200% text Scout's and the Roster's picked chips spilled over, the FAAB style buttons ran off the side, and T-Score's pair broke words.

**Tests.** `tests/option-buttons.spec.mjs`.

**Screenshots re-taken** (CI), 37: every tab with a switch, an option button or a position filter. `mds-*` 14 (Board, Tracker, Settings, setup forms, and
the Guide's sample), `mls-*` 13 (`-lineup`, `-roster`, `-scout`, `-settings`, `-setup`, and the Guide from its sample down), `tscore-*` 10 (all but the
research and 2024 tabs). Only these controls changed; what's below them on a tab moves by 6 to 22px.

## M14 — Surface tones, corners and colors on tokens

2026-12-28, branch `claude/project-thread-5neslv`.

**Benton's pick** (2026-12-27, from mock-ups): A + C. Each tab's main card is a lighter navy (not B, a faint green one), cards keep a thin line and
lose the shadow, and buttons get 12px corners, 8px pressed (not D, 8 and 4). After the user pass: 8px on small buttons
(`.btn-sm`, `.mds-btn-sm`, `.mls-btn-sm`, Choose File), 4 pressed, since 12px made them look like pills.

- **Tokens** in `css/base.css`: COLOR (`--c-…`, written as channels so one entry gives the color and its tints; `color-mix()` isn't used because
  html2canvas can't read it), SURFACES and CORNERS. Every color and radius in the stylesheets, markup and scripts uses them. A light theme (M19) is a
  second set of the `--c-…` values. M17's `--surface-inset` / `--divider` and M4's `--control-…` are part of the set.
- **Main card:** `.main-card` moves the surfaces inside it one step up (was `.highlight-card`, a shadow only). T-Score has none: one card a tab.
- **Fields and boxes** that sit on any surface use `--surface-raise`, a tint, in place of black overlays and faint white.
- **Shadows** only on what lies over the page. The hover lifts on player cards and the guide banner are gone (M2's item in `docs/TESTING.md`).
- **Readable text** on the lighter card: position names use lighter steps (`--pos-…-text`), and faded rows are at 0.87 (was 0.85).
- **Shared images** take their background from the tokens with `surfaceColor()` (`js/shared/ui/exportImage.js`) and look like a main card.
- Left as they were: `js/boot.js`'s error banner (it must work without the stylesheet), the football easter egg and the theme-color metas.

**Tests.** `tests/unit/colorTokens.test.mjs`, `tests/surfaces.spec.mjs`.

**Screenshots:** all 59 change (every page has the header, buttons or cards). No page changes height.

**Fresh review:** nothing to fix. The full suite ran on the pull request only, not in the session (Benton, 2026-12-27).

## M9 — One green main button per area, Sync and optimize, Share

2026-12-28, branch `claude/project-thread-aep159`.

**Benton's picks** (from mock-ups): the soft fill (not outlines); "Sync and optimize" plus a small "Optimize only"; on phones one Share icon beside
Optimize, not below it. He taps Sync all far more than Optimize all, and suggested every export be a Share button.

- **Emphasis:** `.btn-primary` (green) is the one main action of an area. `.btn-blue`, `.btn-purple`, `.btn-warning` and `.btn-danger` are a tint of
  their color with its light text and no border (`css/base.css`). Now green: Sync and optimize, Run simulation, waiver scan, Analyze trade, ADP fetch.
- **Sync and optimize** is a new name only: Sync all already optimized every league it reached (`processSleeperData`), keeping locks and swaps.
- **Share on the Lineup card:** `#shareLineupBtn` opens `#shareLineupMenu` (`#exportBtn`, `#copyLineupBtn`). Both report on the button, so its resting
  HTML is kept once (`resetShareButton`, `js/mls/trade/export.js`). The menu itself is shared: `js/shared/ui/menu.js`, `.m3-menu`.
- **Share team, trade, recap** are one tap, the image only. File names are unchanged.
- The image choice says "Share image" where the share sheet opens and "Save image" elsewhere (`opensShareSheet`).
- **User pass, both picked:** "Create manual" is gray, so purple only means share (Scout's "Fetch market value" too), and the Dashboard's two
  buttons stay on one line at 320px.

**Tests.** `tests/mls-share-menu.spec.mjs`; helper `shareLineup(page)`.

**Screenshots re-taken** (CI), 35: every tab with a colored button, and the Guide. `mds-*` 15 (Team, Tracker, Settings, setup forms, Guide),
`mls-*` 20 (`-lineup`, `-roster`, `-scout`, `-settings`, `-setup`, `mls-forms-setup`, all the Guide's parts).

**Fresh review**, fixed: on a playoff bye Optimize is hidden, so Share sat at the left and its menu opened off the screen; it now stays at the right.

## F72 — Back keeps your place with Reduce Motion on

2026-12-28, branch `claude/project-thread-6mejfp`. Found by W14; Benton: "fix the bug". No runbook card yet.

**The bug.** Lineup Strategist with Reduce Motion: scroll the Scoreboard, tap a league, press the browser's Back, and the Scoreboard opened at the top,
not at that league (F36). The Dashboard (F22) did the same. Browsers without View Transitions take the same path.

**Cause.** `applyTab` (`js/mls/nav.js`) pushes the new tab's history entry after scrolling it to the top, so the browser saved 0 as the old entry's place.
Without a view transition the tab changes inside `popstate`, and the browser's restore came after the app's. With one, the app's came last.

**Fix.** Without a view transition, the tab changes a frame later on Back and Forward, after the browser's restore, as it already does with a view transition.

- Checked at 375 and 1280, old and new: reloading, and going to T-Score and back, keep the place as before.
- With Reduce Motion, Back to a tab with no remembered place now starts at the top, as it already did with animations on.

**Fresh review**, fixed: the first version set `history.scrollRestoration = 'manual'`, which also took away the browser's own restoring on loads where
the app has no saved place (an earlier visit to Lineup in the same browser tab). Switching it on and off around `popstate` or `pagehide` is too late.

**Tests.** One in `mls-past-lineup.spec.mjs` (Scoreboard) and two in `league-switch.spec.mjs` (Dashboard; an earlier visit to the page).

**Screenshots:** none change.

**Left over:** W14's `emulateMedia` line in `mls-past-lineup.spec.mjs` (the F36 test) can go once both are on `main`.

## W14 — A faster test run, and the full one only on GitHub

2026-12-27, branch `claude/project-thread-q01p2v`. Tests, CI and docs only: nothing the site serves, so no `CACHE_NAME`.

**Why.** 2,878 tests at about 2.7 s each, spread evenly (the slowest 100 are 12%). A session's full run had reached about an hour, and
CI's slowest shard went from about 10 minutes (Dec 13) to 20 (Dec 27).

**Benton's pick** (2026-12-27): make the tests faster, and drop the session's own full run. Sessions run the specs for what they changed; CI
runs everything (CLAUDE.md, "Before pushing"; `docs/TESTING.md`, "While iterating").

- **Four workers, not two** (`playwright.config.mjs`). Playwright's default is half the cores. 114 desktop tests: 178 s, then 110.
- **Reduce Motion by default**: 110 s, then about 84. Specs about motion opt back in (`MOTION` in `helpers.mjs`). CI's run on `main` and the
  WebKit checks keep the animations on (`TEST_MOTION`).
- The whole suite in a cloud session: 31 minutes. In CI, its first run: 8.6 to 11.3 minutes a shard (was 14 to 21).
- **Tests made steady** (quicker runs showed races they'd always had: a redraw, a late request, the mouse left over a card, a toast half
  faded): `export-hangs`, `tooltips-onscreen`, `one-time-tips`, `surfaces`, `sw-fewer-checks`, `mls-week-watch`, `mls-season-rankings`, `contrast`.
  `serve.mjs` no longer drops idle connections. To look for more, run with `--workers 8`: that found 2 in the whole suite.
- No gain, so not done: shorter waits for the network to go quiet, Chromium's `--disable-gpu` flags.

**Fresh review:** no important findings.

**Left over, found on the way:**
- Back lost your place with Reduce Motion on: fixed in F72.
- T-Score, phones, Reduce Motion: Chrome logs "ResizeObserver loop completed with undelivered notifications" (three `tscore-*` specs use `MOTION`
  for it). Nothing visible.

## M12 — Two columns on a computer

2026-12-28, branch `claude/project-thread-pe2kla`, v3.1.18, built on M9's branch. From 1200px Lineup Strategist's Lineup, Roster and Scout tabs run
two even columns, and the Dashboard lists its leagues two across. Nothing changes below 1200px.

- `css/mls.css`, TWO COLUMNS. Lineup: the lineup and the Simulator on the left; weekly rankings, the bench and early games on the right. Roster:
  the list beside Power Rankings and SoS. Scout: waivers beside the two trade cards. The page's order is still the phone's.
- Lineup floats its cards (`.pane-left`, `.pane-right`), because its order is right, left, right, right, left: a grid would leave a gap above the
  Simulator under a long bench. Roster and Scout are grids with the right column in one `.pane-group` (`display: contents` below 1200px).
- From 1600px the page grows to 1440px (every tab) and the leagues go three across.
- All leagues (M20) open: one column from 1200 to 1599px, still two from 1600px.
- Inside a column the trade ideas and "To make it fair" lists are one across, and the draft-pick menus may wrap. The roster strip's link drops
  "below ↓" there (`.mls-below`).
- A past week on the Lineup tab: starters beside the bench (`.mls-past-cols`).
- `/code-review` found one bug, fixed: "What changed" (after Replace set) floated by itself and pushed the lineup down. It shares a `.pane-group` with
  Weekly rankings now.
- No `[style…]` selectors in the CSS: with one anywhere, every image export of the lineup took 10 s instead of 1 in Safari's engine (Chromium didn't
  show it), because it is re-checked on each inline style html2canvas writes. `colorTokens.test.mjs` fails on one now.
- `motionTokens.test.mjs` allows `max-width: 1599.98px`.

**Sizes.** 1200 and not Material's 840, which leaves 744px beside the rail, too little for two.

**Benton's decisions (2026-12-28), from mock-ups with his leagues.** Even columns, not a wide one with a 360px pane (bench names wrapped there and
Power Rankings' table didn't fit); setup cards under the leagues, not beside them; the page grows to 1440px. From the user pass, both fixes: the
past week's two columns, and shorter hints in the trade search boxes ("Add a player…", "Your roster…"; on phones too).

**Tests.** `tests/mls-two-columns.spec.mjs`. `mls-league-cards.spec.mjs`: its wide-card test uses 1100px now, where a league still has the row.
`mls-who-to-drop.spec.mjs`: its scroll check allows for the shorter Scout tab.
Re-taken: `desktop/mls-league-{lineup,roster,scout,setup}.png` (two columns) and `phone/mls-league-scout.png` (the new hints).

## F73 — Larger text on a small phone: nothing slides sideways

2026-12-28, branch `claude/project-thread-4e06gg`, v3.1.19. M7's and M8's leftover: at 320px and 200% text, seven spots were 4 to 40px too wide.

- **Rows that wrap when the text is large** (each has a `rem` basis, so nothing moves at normal size): `.toggle-row` (every switch, and Settings'
  "Show again"), Draft Strategist's Team rows, the Roster's Share and Badges row, and the auto-fetch settings' summary.
- **The Guide:** on phones its indents stay at their normal size (`min(2.2rem, 35.2px)`). They took half the width.
- Smaller ones: the Dashboard banners' gaps, the folded "Add/sync league" line, "Sync and optimize" above "Optimize only".
- **Found on the way, fixed:** with a tab's sections opened, more was too wide (switches, the slot boxes, Settings' "Judge on" menu, up to 132px).
  So were FantasyCalc's credit and two T-Score lines in Safari's wider stand-in font (checked here with DejaVu Sans, not in WebKit).
- **Don't use `vw` in the Guide's list rules, or `overflow-wrap` over it.** With `vw`, `visual.spec.mjs`'s Guide shots passed their 5 s limit in
  nearly every run on a busy machine, even with the rules in a media query that didn't apply; with px, none, as on `main`. One run at a time
  doesn't show it: `npx playwright test visual.spec.mjs -g "MLS synced" --repeat-each=8 --workers=4`.

**Tests.** `type-scale.spec.mjs`: 320px at 200%, and every tab again with its sections open. Both apps failed on `main`.

**Screenshots:** none change (59 PNGs from `main` and the branch, rendered in the same container, are identical).

**User pass, all three picked** (Benton, 2026-12-28), all for larger text on a phone:
- The bottom bar's names stop growing where the longest one fills its tab (`--nav-label-max`: 3.3vw, 4.4vw with Draft Strategist's four tabs;
  never under 12px). They ran into each other before. The computer's rail still grows to 200%, on two lines.
- The Dashboard's weekly rankings line: Upload goes under the words, which broke letter by letter.
- "FLEX kickoff optimization" no longer breaks inside a word: the boxes' side padding is capped, and the switch goes under it.
- `type-scale.spec.mjs` covers all three, at 125% to 200%.

**`/code-review`** found two, both fixed, with a test: at normal text size the TE premium switches (half a phone wide) and the SoS card's
"1 = hardest" switch (its row had no `.toggle-info`) had dropped under their words. No screenshot shows either.

## M16 — Room for 48px taps in the last crowded spots

2026-12-28, branch `claude/project-thread-03n9ua`, v3.1.20. The spots M2 left on `touch-targets.spec.mjs`'s `ALLOW`.

- **Where:** `css/mls.css` "ROOM FOR 48PX TAPS", a short one in `css/mds.css`, and TOUCH TARGETS in `css/base.css`. All under
  `(max-width: 599.98px), (pointer: coarse)`: phones, and touch screens of any width. A computer with a mouse doesn't change.
- **Now 48px:** the phone header's menu button (8px before the league arrow or draft menu), the Scoreboard's fold headings, "i" and Refresh, the
  Command Center's Edit, Fold all and first card, "This lineup needs you" and each fix button, the Trade Analyzer's Clear, the
  "i" beside Badges, "Powered by FantasyCalc", and Undo under "Other drafted". Best available's View got 6px more under "Restore".
- **A phone on its side** (844x390) keeps the computer's Lineup row, with swap and lock 48px apart.
- An `::after` is placed from inside its control's border, so a bordered 18px "i" needs 1px more on each side.

**Benton's decision (2026-12-28), from before and after pictures:** everything but the Scoreboard's player rows, which stay 40 to 44px tall and 2px
apart. Left on `ALLOW` beside those: the Tracker's Badges link (6px from the filters) and a dynasty Roster row's two rank badges (each only
explains itself; full room would add about 30px a row), plus earlier owner calls (T-Score's column headers, a Lineup row's points, players' names).
Also still there, outside this card's list: text fields, league status chips, Power Rankings cells, the Live Sync switches.

**Tests.** `touch-targets.spec.mjs` measures both ways of holding a phone. A control passes if any 48px square on it is all its own (it tries quarter
steps), sampled a pixel in, since Chromium rounds a tap to a whole pixel. A tap on a league card's header around its name counts for
the name, since both open the league. The credit links' `ALLOW` entry was redundant with `[data-inline-link]` and is gone.

**Screenshots re-taken** (phone only; no desktop PNG changes). The header's 8px: `mds-draft-{board,tracker}`, `mds-empty-{board,guide-part1,settings,setup,team,tracker}`,
`mds-forms-setup`, `mls-empty-setup`, `mls-forms-setup`, `mls-league-guide-part1`, `mls-league-settings`. The header and a spot above: `mds-draft-team`,
`mls-league-{lineup,roster,scoreboard,scout,setup}`.

**`/code-review`** found four, all fixed, the first three with tests: Scout's "i" took the right edge of Clear in its Auto-Find and Check a list modes; the
Trade Analyzer's two sides were 18px out of line side by side on a touch screen; a taxi row's points hung 12px past the row; and the
Scoreboard's "i" could reach over the next week's arrow on a very narrow phone (the arrows now lie on top).

**Safari's engine** (CI's check) found two on a sideways phone: the Tracker's queue star reached under the player's name, and a Lineup row's swap
1px over the points. Fixed with a 32px button row and 1px of gap; reproduced and checked with `WebKitWebDriver` (`docs/TESTING.md`).
Chromium in CI's fonts drew the Trade Analyzer's Clear 1px shorter, so its second side sits 4px lower than first built.

**User pass** (his own leagues, 375 and 1280px): one fix, room inside a Scoreboard heading whose words wrap onto two lines. Nothing else to pick.

## W15 — Test tidy-ups after W14 and F72

2026-12-28, branch `claude/project-thread-zse3p1`, v3.1.21.

- **F72's leftover:** W14's `emulateMedia` line in `mls-past-lineup.spec.mjs` was already gone on `main`. The F36 tests pass with and without motion.
  The one `emulateMedia` line left there belongs to F72's own test and stays: it needs Reduce Motion in `TEST_MOTION` runs too.
- **W14's leftover:** `tscore-tabs`, `tscore-table-phone` and `tscore-sort-filter` run with Reduce Motion like the rest (no `MOTION`).

**Cause of the "ResizeObserver loop" notice.** Two observers met on T-Score's tab strip: `js/tscore/main.js` resized the green line inside its own
observer, and `scrollShadows.js` watches everything in the strip, the line included. With animations on, the line's width changes later, so
nothing was logged. Now the line is placed a frame later.

**Benton's decision** (2026-12-28): yes to that one-line app change; the card had been described to him as tests only.

**Visible effect:** none. The line sits under its tab at 375 and 1280px, at normal and larger text. **Screenshots:** none should change.

**Fresh review:** no important findings.

**Left over:** nothing.

## W16 — Three unsteady tests

2026-12-28, branch `claude/project-thread-9mkniv`. Tests and docs only: no `CACHE_NAME`, nothing on the site changes. Provisional ID, no
runbook card yet. Benton picked it from W15's leftovers.

- **`mls-root-for.spec.mjs`, "mid-Sunday"** (failed once on PR 409). The Scoreboard redraws about three times as it opens (the matchups, the
  win chances, the Final Window's stakes), and the test measured a player's row while a redraw was replacing it. `setup()` now waits for the
  last of those (`settled`), and `tapRow` measures again if the row goes away. "A past week" in the same file failed once in Safari's engine
  with its tap on the week arrow ignored, most likely the same cause; the same wait covers it.
- **`headshot-block.spec.mjs`, "photos get another try"** (20 to 30 s of its 30 s in Safari's engine). It scrolled to all 28 photo spots six
  times, also when no photo was left on the page to ask for. It now scrolls the Roster only when there are photos: 9 s to about 4.5 s in Chromium.
- **`sw-fewer-checks.spec.mjs`, `/t-score/`** (a required check; failed on `main` three times and twice on this pull request, never in a session).
  Benton's OK to fix it here (2026-12-28). Recorded on CI: Chrome itself asked for the page's module scripts twice in 20 of 90 loads, and the
  service worker checked each time, as it should. The test now fails only if the worker asks more often than the page did. W14's wait for
  the old worker stays. For visitors it's at most three small extra checks, on the once-a-day load.

**Checked.** With the last redraw delayed at random, the old tests gave PR 409's exact error once in 96 runs, the new ones none in 96. The photo test
still fails when the photo guard is broken in three ways (never blocks, no retry when the connection is back, a retry on every return).
In Safari's engine it took 15.6 s, on a run about as slow as the 30 s one. The saved-files test passed its repeats on CI (30 per page and
machine), and still fails with a worker made to check twice.

**Fresh review** found three, and nothing in the saved-files change. Fixed: a photo asked for late could land in the next count, and the wait for the stakes had less time (5 s) than
the page allows itself (10 s). Not a problem here: playoff chances redraw the Scoreboard too, but never ran with these leagues (12 runs).

**Left over:** `contrast.spec.mjs:65` ("Lineup Strategist: every tab") took 27.0 and 25.8 of its 30 s on two slow Safari runs, usually 16 to 21.

## W17 — The last two Safari tests

2026-12-28, branch `claude/project-thread-90nip4`. Tests and docs only: no `CACHE_NAME`, nothing on the site changes. W16's leftovers.

- **`type-scale.spec.mjs`, Draft Strategist "with larger text a phone's page doesn't scroll sideways"** (11px too wide on the Tracker, 320px at
  200%). Not the redraw W16 guessed at. Seeding leaves the test's mouse on a player's row, and a hovered row drops `content-visibility`
  (`css/mds.css`), so what sticks out of it counts toward the page's width. At 200% a row's buttons stick out in Safari's stand-in font on CI.
  When the text size changes, the hover moves on a moment late in WebKit, so it depended on timing. The mouse now moves off the rows first.
- **Is the page really too wide in Safari?** Not in the site's own font: the buttons end about 15px inside the screen. A new test hovers a row in
  that font at 150% and 200%, and passes in WebKit.
- **`contrast.spec.mjs`, "Lineup Strategist: every tab"** is now two tests, by tab, with the same checks. Its limit was always 90 s, not the 30 s W16
  wrote (`test.slow()` triples it), so it was slow but not about to fail.

**Measured in WebKit on CI** (a temporary workflow, removed)
- The Tracker's width, same steps as the old test: 35 of 100 runs failed, all by 11px, back to 0 within 0.15 s. The fixed test: none in 36.
  Hovering a row on purpose in the stand-in font gave 11px every time.
- Contrast: 13 to 23 s before (up to 27 on a pull request), 8 to 16 s for each half.

**Left over, for W7's question on Jan 6:** now and then WebKit's first page on a CI machine never finishes loading (`webkit.config.mjs` notes it), and
the test passes on its second try. It hit 5 of the first tests in these runs, which had no second try.

**Fresh review:** nothing to fix.

## M19 — A light theme

2026-12-28, branch `claude/project-thread-vxgp2n`.

**Benton's picks** (2026-12-28, from mock-ups): A, near-white cards on a soft blue-gray page with the main card white (not B, tinted cards on a white
page). Shared images follow the theme in use. One choice for the whole site. Light screenshots at phone width only. Dark stays the default
(2026-12-25). From the user pass: a real amber for tight ends, and a brighter green on the main buttons only (small green words stay dark).

- **Setting:** Dark / Light / System at the top of both apps' Settings (`js/shared/ui/themeSetting.js`). Saved as `shared_theme` (none = dark), in
  neither app's backup and kept by both resets. T-Score has no Settings page and follows it.
- **No flash:** `js/theme.js`, a plain script in each `<head>` ahead of the stylesheets, sets `data-theme="light"` and the `theme-color` meta. It
  follows the device (System), other tabs and a page brought back by Back. The card's `prefers-color-scheme` media query isn't used: with dark as the
  default the script has to decide anyway, and one block of colors is enough.
- **Colors:** LIGHT THEME in `css/base.css`. Strong hues are dark steps that read as words and carry white words as fills. M14's `--c-white` was both a
  tint and true white, so tints are now `--c-tint`. New: `--c-menu`, `--scrim`, `--icon-select`, `--cell-hover`, `--sos-word` / `--sos-fill`.
- **Only in light:** faded words fade less (4.5:1), DEF's name is rust, position badges over a photo are opaque. TE's box and border are a
  real amber (`--c-te`, `--c-te-edge`) and filled buttons a brighter green (`--c-green-button`). Flex borders pick up that amber; the Team tab's flex
  words keep the darker one, to be readable (`--flex-words`). Both logos have a light copy with black arrows (Benton's pick;
  `images/mds-logo-light.webp`, `images/mls-logo-light.svg`). Draft Strategist's is also solid, without the shadow: it looked washed out on a light page.
- Dark is pixel-identical, but for the new row on the two Settings pages.

**Tests.** `tests/theme.spec.mjs`, `tests/unit/theme.test.mjs`; `contrast.spec.mjs` and `visual.spec.mjs` run light too.

**Left over:** `404.html` stays dark (it has no scripts). `tscore-inSeasonTab.png` now and then comes out with its table rows
rounded a pixel differently, in dark too (3 of 80 repeats on CI): `docs/TESTING.md`, Open follow-ups. The strip behind an installed iPhone app's clock (below) was tried with
emulated safe areas, not on a real iPhone.

**Fresh review** (fixed): a choice that couldn't be saved turned back when another tab saved anything; and white clock text (`black-translucent`, fixed
at install) over the light header, which now has a dark strip behind it.

**Screenshots:** 31 new `phone/light-*.png`; `mds-empty-settings.png` and `mls-league-settings.png` re-taken at both widths for the Theme row.

## W18 — Four more unsteady tests

2026-12-28, branch `claude/project-thread-p8qihr`. Tests and docs only: no `CACHE_NAME`, nothing on the site changes, no PNG re-taken. The two that
failed at random on M19's pull request. W18 is a provisional id.

- **`tscore-inSeasonTab.png`** (phone, dark and light). On a phone the table's rows sit on a half pixel. Chrome draws the frozen Player column as a
  layer of its own, and in about 1 page load in 40 rounds it down instead of up, for as long as that page is open. Only that column moved. The page
  growing from 2194 to 2195px between shots, which M19 noticed, happens on every run and is harmless: the header row gains a pixel.
  `tests/hide-transient.css` now lets the column scroll with the table in screenshots.
- **`tooltip-closed-space.spec.mjs`, "looks like Material 3's rich tooltip".** It found the tooltip, then read its styles after the Scoreboard had
  redrawn; a replaced element's styles are all empty. It now uses `toHaveCSS`, which looks again.
- **Same file, "a tap opens it with its fade"**, met along the way: on a busy machine the fade could be over before the test looked. It now notes the
  fade as it starts.
- **`mls-past-lineup.spec.mjs`, "back from a past week's lineup"**, which failed on this pull request's own checks. After Back it waited for a title
  that was already right while the Scoreboard was hidden, so it could open the Lineup tab before Back had changed tabs (a frame later since F72). It
  now waits for the tab. With that frame held back 150 ms, the old test fails every time and the new one passes.

**Measured** (temporary workflow, removed)
- Screenshot, on CI: 14 of 600 phone page loads came out the other way before; 0 of 480 after (240 dark, 240 light), and 0 of 60 at desktop width.
- Tooltip look, in a busy cloud session: 18 of 80 failed before, 0 of 80 after. CI's machines didn't show it in 120 tries.
- The fade: 3 of 30 before, 0 of 40 after, in the same kind of session. The whole file then passed 170 of 170 on CI.

**Not used:** redrawing the table, resizing the window or waiting longer before the shot (each still failed), and whole-pixel rows (steady, but the
PNGs would change).

**Fresh review:** nothing to fix.

## S4 — What changed after replacing rankings, Draft Strategist

2026-12-29, branch `claude/project-thread-qol65b`. Lineup Strategist has had this since S3.

**Visible effect.** After you upload or paste rankings over the ones you had, a "What changed" card shows under the Dashboard's Rankings line: up, down,
new, off your list, new position. Five of each show (three on phones), the rest behind "N more". ✕ or a reload ends it. The Tracker's cards and the queue
get a chip ("up 10", "New") beside the position, until a reload or the next list. The Guide's Rankings step and legend say so.

**Owner's choice** (2026-12-29, from three sketches): once a draft has picks, players still available come first and the drafted ones fold below. Not
picked: available only; everyone in one list with a "Drafted" tag. From the user pass he took all three fixes: the Tracker's chips, a line saying when the
list replaced was Quick-Start's, and three names a group on phones.

**How**
- `js/mds/rankingChanges.js` (pure) uses S3's `compare.js` unchanged. It counts position ranks by the list's order, since the ones shown can come from
  the file or be left over from before a blend, and it pairs players with F69's `finder`, so other spellings match and two players with one name don't.
- `js/mds/whatChanged.js` draws the card from `renderSetupSteps`, so a pick that comes in moves that player to the fold.
- The changes aren't saved: no new storage key. A blend and Quick-Start show nothing. `rankingsMeta.quickStart` (in the existing key) marks a list from
  Quick-Start; one loaded before this release isn't marked. Your own list over it gets the card but no chips, since nearly everyone would have one.
- The chip isn't a button, unlike Lineup Strategist's: it sits beside the star, Taken and Pick.

**Tests.** `tests/mds-what-changed.spec.mjs`, `tests/unit/rankingChanges.test.mjs`.

**Screenshots re-taken**, for the Guide's new sentence and legend line: `mds-empty-guide-part1.png` (both widths), and on phones
`mds-empty-guide-part2.png` and `light-mds-empty-guide-part1.png` / `-part2.png`.

**Fresh review** (fixed): two players with the same name and position were taken for one; and the card could say no one joined or left when the changes
were only too far down to list (S3's ranges). It now counts those.

## M15 — The menu open beside the page on very wide windows

2026-12-29, branch `claude/project-thread-n7huid`. Both apps. S26's open follow-up (its line is gone from `docs/TESTING.md`).

**Visible effect.** From 1600px the menu (280px, Material 3's standard expanded rail) sits open beside the page. Its button collapses it to S26's
rail, and each app remembers that. Under 1600px the menu opens over the page as before. Report a bug is one row in the menu that opens its form,
on all three pages and at every width.

**Benton's choices** (2026-12-29, from 1600 and 1920px pictures)
- Open at first, and it can collapse. Not picked: closed until opened; always open.
- One Report a bug row instead of the whole form, then his idea to do the same on phones and narrower windows.
- From the user pass, both fixes: the menu's button rows used the browser's own font instead of Outfit (as old as the menu), and the row's arrow.
- His idea: while All leagues (M20) is open and the window is too tight for both, the menu collapses, instead of the page going to one column.

**How**
- `js/menuState.js`, a plain script in both apps' head, sets `html.menu-collapsed` before the first paint, from the key on its tag
  (`mds_menu_collapsed`, `mls_menu_collapsed`: '1' or unset; in backups, left out of Send to another device).
- The menu is the same drawer, laid out by css/base.css (THE OPEN MENU BESIDE THE PAGE) and `--rail-inset`. `toggleMenuBeside`
  (`js/shared/ui/navMenu.js`) runs first in both apps' menu toggles. No backdrop, focus trap or history entry; Escape and Back leave it alone.
- `yieldMenu`: All leagues takes the menu's room under 1784px (two columns of about 510px between them) and gives it back when it closes or on the
  Dashboard. That isn't saved. Opening the menu yourself meanwhile closes All leagues.

**Tests.** `tests/menu-beside.spec.mjs`, `tests/unit/menuState.test.mjs`. `mls-two-columns.spec.mjs` collapses the menu before measuring the 1440px page.

**The site's font everywhere** (Benton: do all of it now). Browsers give buttons and fields Arial, and 40-odd rules put Outfit back one by one;
the tab bar, the rail, the menu, Draft Strategist's Sync and a few more were missed. One rule in css/base.css now does it for all
(`tests/fonts.spec.mjs` checks). In the real font Lineup Strategist's five tab names fit a 360px phone, which they didn't quite before.

**Screenshots:** none change. The visual spec blocks Outfit, and CI's stand-in is the font browsers give buttons, so CI's re-take run found nothing
(a cloud session, whose stand-in differs, shows 57). On the site the tab names change, and the Tracker's stars and the Roster's ✕ sit 1px lower.

**Fresh review**, three fixes: Escape while typing a bug report closed All leagues; focus was lost when the menu and the rail swapped for All leagues;
the skip link was painted under the open menu.

## F74 — Projected points left blank on the Lineup tab

2026-12-29, branch `claude/project-thread-g8ttss`. Lineup Strategist. Found while PR 415 (M15) was in review; Benton chose its own small card.

**The bug.** Open the Lineup tab while the projections and the game times are both loading. If the projections came first, by the start-up's own
request, and the game times then failed, the points stayed a dash (blank for a player typed into a manual league) until the tab was drawn again. The
same way, if both failed, the note that says projections aren't in never showed.

**Why.** `refreshLineupStats` (`js/mls/lineup/gameInfo.js`) redrew the tab only for projections it fetched itself. It now compares the projections, and
whether they're missing, with what the tab was drawn with.

**Tests.** Two in `tests/mls-shared-projections.spec.mjs`, both failing on main. The bug also made `mls-manual-scoring.spec.mjs` fail now and then on
GitHub (its reload races the same two requests).

**Screenshots:** none change.

**Fresh review:** nothing to fix.

## S71 — The Commissioner page: the rookie draft order

2026-12-29, branch `claude/project-thread-8j6muv`. Lineup Strategist. Benton asked for it before S20.

**What it is.** A page in the menu, plus one line on the Dashboard, only for someone who runs a dynasty league on Sleeper (`is_owner`, co-commissioners
included). It lists next season's rookie draft order for each league you run, to check, copy as text or share as an image.

**Benton's decisions (the four questions).**
1. Four rules, chosen per league: Max PF with the finalists last (the default), Max PF for teams that missed the playoffs then by when a team went
   out, Max PF for everyone, reverse standings.
2. The choice is saved on the league (`league.draftOrder`, so it's in backups; no new key).
3. House rules by hand: arrows move a team in every round, an extra pick can go at the end of a round, one Undo clears it all.
4. Later traded picks are listed on the page, not in what's shared.

**After the user pass he took all three fixes:** the page opens on the league picked at the top and follows it; shared text and images say "with
commissioner edits"; the Dashboard line shows only from a league's playoffs until its rookie draft (the menu item stays all year). He noted that later
tools may want that line all season: S70's weekly lineup check should. The rule is `orderInSeason` (`orderData.js`), used only in `renderCommishLinks`.

**How**
- `js/shared/rookieOrder.js` has the rules, with no app state in it, so S74's draft list can use them.
- `js/mls/commish/`: `orderData.js` (four requests when a league is opened, kept ten minutes; a renewed league reads last season's by
  `previous_league_id`), `page.js`, `share.js` (draws with Share roster's `drawShareCard`).
- Season Max PF stops at the regular season, so only the finalists' picks are open during the title round. Sleeper's bracket gets its winners hours
  late, so a finished round is read from its scores (both weeks of a two-week final).
- Checked against 12 real 2026 rookie drafts: the default rule matched four exactly. Leagues that seed playoff teams by round break ties within a round
  differently; this uses the worse record first, and the arrows cover the rest.
- `commish` is set by sync, so a league needs one sync before the page shows.

**For S20.** This adds to `js/mls/main.js` one import and two spreads (`commishActions` in `clickActions`, `commishChangeActions` in `changeActions`);
to `nav.js`, `'commish'` in `TAB_ORDER` (between scout and guide) and a `renderCommishPage()` call in `applyTab`; to `render/leagueCards.js` and `week/thisWeek.js`,
`renderCommishLinks()`; to `leagues/sync.js`'s `applyActiveLeague`, `renderCommishPage()`. The menu button is hidden in `lineup/index.html` until a synced league is yours. The tab isn't in `MLS_TABS`
(`tests/helpers.mjs`), so it has no screenshot; `tests/mls-commish.spec.mjs` covers it. S70 adds its card to `#commishTab`.

**Screenshots re-taken by CI:** the Guide's Sharing step has a new paragraph, so everything below it moves: `mls-league-guide-part2` and `-part3`
(desktop), `-part4` and `-part5` (phone, dark and light).

**Fresh review:** nine findings, all fixed with tests. The ones a user would have met: an order kept for ten minutes after a sync, finished games shown
as unplayed when the app opens straight on the page or a scores request fails, "Final" on a season whose bracket never came, and a saved move lost while
its team was in the title game.

**Found, not fixed (F75):** in a dynasty league the Roster tab scrolls sideways by 9px on a 375px phone with text at 130%: Positional Power
Rankings' Future column (`.mls-power-table`), which redraft leagues don't have. The tests' league is a redraft one, so none fails; make it dynasty
(`settings.type` 2) in `type-scale.spec.mjs`'s larger-text test to see it.

## F75 — Dynasty leagues: the Roster and Scout tabs fit a phone with larger text

2026-12-29, branch `claude/project-thread-kmb4jg`. Lineup Strategist, Roster tab, dynasty and keeper leagues on a phone. Found during S71.

**The bug, wider than reported.** S71 measured 9px at 375px and 130% text. The table with Future (`.mls-power-table`) needs about 18.6rem, but it only
stacked under 16rem, so each phone width had its own band of text sizes that slid sideways (320px at 105 to 110%, 360 at 125, 390 at 135, 412 at 145,
430 at 150 to 155). Above that band the stacked grid had six places for seven ranks, so Future dropped to a second line under Start.

**The fix.** The table gets `.mls-power-has-future` when it has the column (`js/mls/power/rosterCard.js`). In `css/mls.css` it stacks from 19rem with a
seventh place. Under 12.5rem (nearly twice the text size) seven headings don't fit on a line, so Future sits beside the manager.

**Visible effect at normal text size:** only on phones about 330px wide or less, where the table stuck out of its card. 375 and 1280 are identical.

**Tests.** Two in `type-scale.spec.mjs`, on a dynasty league: the Roster table and the Scout tab, at several phone widths and text sizes. Both fail on main.

**Screenshots:** none change (the tests' league is a redraft one).

**Also here, Benton's pick:** the Scout tab slid sideways in the same leagues (up to 164px at 320px and 200%). The Trade Analyzer's draft pick row
(`.mls-trade-pick-row`) now wraps at every width, as it already did on a computer. Identical at normal text size, 320 to 1700px.

**Fresh review:** one finding, fixed. On wider windows, which keep roomier cells, seven ranks on a line ran past the card at 190% text and up. Under
23.5rem the table now gets the phone's tighter cells at any window width, which also stops an overflow `main` has there from about 130%.

**Left over:** the trade result's own table (`.mls-trade-impact-table`) still drops Future under Start with larger text, and can run past its card at
any size when most ranks change in double digits. It needs its own layout: seven places on a line makes that worse. The header at 840px and 200%: fixed in F77.

## F77 — The header fits tablet and computer windows with larger text

2026-12-29, branch `claude/project-thread-nklyaw`. Draft Strategist and Lineup Strategist, `css/base.css` (HEADER PICKER). F75's leftover.
(F76 is kept for the trade result's Future column.)

**The bug, wider than reported.** F75 saw 42px at 840px and 200% text. The cup is only the last thing in the row: from 840px the draft or league
picker couldn't narrow, as F27 lets it on tablets. With a long league name Lineup Strategist slid 28px at 840px and 125% text, and 426px at 200%;
Draft Strategist, with a long draft name and Live Sync's "stalled" label, at least 110px and 565px.
On tablets, that label did the same at 600px from 175%.

**The fix.** F27's narrowing applies from 600px up; a computer's picker still takes only the width its longest name needs. Narrowing alone took the
picker to nothing at 200%, so when the header is under 32rem the app's name beside the logo hides, as on phones (their font size goes to 0, from the window's width).

**Visible effect at normal text size:** one case, a Draft Strategist window of 840px or a little more with Live Sync's "stalled" label and a very long
draft name: the picker is narrower and keeps a gap from the app's name. T-Score never had the bug.

**Also here, Benton's pick:** with larger text the "…" of a cut-off name ran into the picker's arrow, on phones too. The label's right side was in px while
the arrow grows with the text; now it stays 5px clear. Identical at normal text size.

**Fresh review:** one finding, fixed. Stalled Live Sync's "Last pick sync: 12:45 PM" is longer than the label first tested, and at 175 to 200% text left
the draft picker no width. Under 32rem that time hides too; the button's tooltip has it.

**Safari's engine (CI):** a container query did this at first, but with the header a size container, coming back to the Dashboard landed 8px off,
on phones and tablets. `league-switch.spec.mjs` now checks that at 700px too.

**Unsteady test met, not fixed:** `mls-tab-redraws.spec.mjs:41` reads the cards before the frame in which `tooltips.js` adds its attributes. Fixed in W19.

**Tests.** `type-scale.spec.mjs`, "stays clear of the menu's arrow" and "the header fits a tablet's or computer's window", for each page. The two apps' fail on main.

**Screenshots:** none change.

## F78 — Rookie draft order: playoff picks wait for their place games

2026-12-30, branch `claude/project-thread-ymb0cc`. Lineup Strategist, Commissioner page, "Max PF, then playoff teams" only.

**The bug.** Teams out in the same round were ordered by worse record, so 1.05 to 1.08 of a ten-team league named teams before the 5th and 3rd
place games were played, and could be wrong after them.

**Benton's decision (replaces S71's worse record first):** playoff teams pick by final place. With six: 6th, 5th, 4th, 3rd, runner-up, champion.

**The fix.** `finalPlaces` (`js/shared/rookieOrder.js`) reads the place games in Sleeper's bracket (`p`, its winner's place). Picks count back from the
league's last one, so any league size and number of playoff teams works. An undecided game's two picks are open slots, drawn by the title game's own
code (`candidateText`, who holds each pick included). Open slots now say which `game` they wait for, and the note above the order names each game.
`orderData.js` also reads a finished place game's winner from its scores while Sleeper's bracket is late.

**Worse record first is still used** where no game settles a place: a bracket without that place game, or a season that ended with it tied.

**Checked** on Benton's ten-team league with live data: 1.05 and 1.06 set (5th place game over), 1.07 and 1.08 open, 1.09 and 1.10 as before.

**Tests.** `rookieOrder.test.mjs` (none, only 5th, all games over; 4, 5, 6 and 7 playoff teams; the other three rules unchanged) and one flow in
`mls-commish.spec.mjs`. **Screenshots:** none change (the tab has none).

**Fresh review:** no findings.

## W19 — One unsteady Dashboard cards test

2026-12-30, branch `claude/project-thread-2npaxk`. Tests and docs only: no `CACHE_NAME`, nothing on the site changes, no PNG re-taken. Benton
picked it from F77's leftovers. W19 is a provisional id.

- **`mls-tab-redraws.spec.mjs`, "a Lineup render leaves the hidden Dashboard alone"** failed once on PR 419 (phone). F77's guess was right: CI's log
  shows the same card twice, the second time with `tooltips.js`'s attributes on its status chip. Showing the Dashboard redraws the card, and
  those attributes come a frame later. The test usually read it about 10 ms after that, now and then just before.
- **The fix:** the file's `cardHTML` waits until every tooltip in the cards has been set up, then reads. Both tests use it.
- **Not a site bug:** the card itself was right both times.

**Measured** (in a cloud session). A busy machine alone didn't show it: 0 of 80 runs of that test. With the tooltip step held back by a random 0 to
150 ms, the old test failed 16 of 40, the new one 0 of 40.

**Still catches what it's for:** it fails when every render rebuilds the cards, and when showing the Dashboard doesn't redraw them.

**Fresh review:** nothing to fix.

## F76 — A trade's new ranks fit their card, one per line where they don't

2026-12-30, branch `claude/project-thread-qoq0db`. Lineup Strategist, Scout tab, the Trade Analyzer's "Power Rankings after the trade". F75's leftover.

**The bug, wider than reported.** Not only Future dropping under Start with larger text: in a dynasty league at 375px and normal text, mostly
double-digit ranks ("10→12") ran into each other, and a 1280px window ran past the card from 110% text. Redraft leagues (six ranks) had it at 320px,
at 375px from 110%, and at 1280px from 120%.

**The fix, in `css/mls.css`, by the table's own width.** First the phone's tighter cells, then one rank per line. With Future
(`.mls-trade-impact-future`, set in `js/mls/trade/lineupSection.js`) those start under 29.5rem and 24rem, which covers every phone; without it under
27rem and 19.1rem, so a 375px phone at normal text keeps one line. The two sets of list rules are the same (a container query can't take its width
from a class): change both. A long partner name shortens first, by itself
(its column takes up to 28% and needs nothing: CI's text is about 12px wider in all, so sums in rem didn't hold). The table roles are spelled out for screen readers.

**Benton's picks:** one rank per line, over two lines of ranks (sketches in project files `f76/`); redraft leagues in the same card.

**Tests.** Two in `type-scale.spec.mjs` (dynasty, redraft): nine widths by seven text sizes, both teams, a long partner name. Both fail on main.

**Screenshots:** none change. The shared image keeps one line at normal text size, and gets the lines when the sharer's text is larger.

**Fresh review:** two findings: partner names were cut with room to spare (fixed), and this entry was wrong about the shared image (corrected).

**Also here:** a room's "Leaving:" names wrap; they ran out of their box.

**Seen once, not from this:** `tooltips-onscreen` (Lineup Strategist, phone) failed on a Scoreboard tooltip redrawn mid-check, and passed on a re-run.

## S70 — The Commissioner page: a weekly lineup check

2026-12-30, branch `claude/project-thread-wxvk91`. Lineup Strategist. Q3's tool 1, on S71's page.

**What it is.** For any week, every league you run (redraft and keeper too, never Best Ball): the teams that left a slot empty or started a player on
bye, with a season count per team, a ✕ to dismiss one (Put back undoes the week's), and Copy post per league. So the menu item now shows for any
commissioner, not only of dynasty leagues; the draft order's card stays dynasty only.

**Benton's decisions (all five as suggested).**
1. "Worth a look", never "penalty".
2. In a league with auto-subs, inactive starters go in "Check in Sleeper", out of the counts and the post. Without auto-subs they count.
3. The post names teams and players, not the season counts. He asked to see the text first, so Copy post opens it in a sheet, where it can be changed.
4. The Dashboard line shows all season with the latest finished week's count, then the draft order from a dynasty league's playoffs (S71's rule).
5. The week being played opens too, marked "Lineups can still change", byes and empty slots only, not counted.

After the user pass he took: a blank line between teams in the post, WR/TE for W/T there, and the two buttons at the top. Then, from a sketch,
a check on the leagues whose post you've copied that week, kept after a reload (`league.lineupCopied`).

Also: season counts stop at the playoffs, and a team with no game that week is skipped (13 of week 15's 14 empty slots were such teams').

**How**
- `js/mls/commish/lineupCheck.js`: the rules and the post, pure. `checkPage.js`: loading, the card, the Dashboard line's words (`checkSummary`).
- Dismissed ones are on the league, `league.lineupDismissed` (`{ season, keys }`), carried over by sync; no new key.
- Requests: a week is one per league plus the stats. Season counts ask for earlier weeks only for leagues with something to show; finished weeks come
  from `finishedWeeks.js` and `sleeperStats.js`'s kept copies. The Dashboard asks for the latest finished week, once a visit.
- A bye goes by a player's team today, but someone active that week is never on bye. The page says the rest can be wrong.
- With both tools, two buttons at the top show one at a time: the check, or from the playoffs the draft order (`view.tool`, `page.js`).

**Checked** on seven real leagues, weeks 1 to 17: week 11 and the season counts match a separate script.

**Fresh review:** six findings, fixed. A week whose stats fail leaves the counts out (page and Dashboard). Answers from while a week was being played
aren't used once it's over. `getPastWeekStats` no longer keeps Sleeper's empty answer for an unplayed week (`js/shared/api/sleeperStats.js`). The copied
mark survives a sync while the post is open, and focus returns to its button. The card follows Sleeper's week (`state.js`), and a tap keeps the week on screen.

**Screenshots re-taken by CI:** the Guide's Commissioner paragraph (Sharing) is longer, so everything below it moves: `mls-league-guide-part2` and
`-part3` (desktop), `-part4` and `-part5` (phone, dark and light).

## S20 — Scout and the Simulator load when they're first needed

2026-12-30, branch `claude/project-thread-tenrr4`. Lineup Strategist. Benton tried the preview and dropped the wait for his title games, so it merges before
PR 420 (content rules), which then needs a higher `CACHE_NAME`. S20's specs pass with those rules enforced (`CSP=enforce`).

**What loads when.** `js/mls/lazy.js` has two groups, each one shared `import()`:
- `scout` (`js/mls/scout/tab.js`): scout/ engine, waivers, topAvailable, allLeaguesSearch, marketDisconnect; trade/ picker, verdict, fairSection, makeFair,
  ideas, ideasSection, ideasState, openedIdea, lineupSection, lineupImpact, waiverValue.
- `simulator` (`js/mls/sim/tab.js`): sim/ui, sim/matchup, scout/waiverInsights.

Start-up code reaches them only through those groups; a direct import puts the file back in start-up (`tests/mls-load-on-open.spec.mjs` fails).

**Untangled first, as its own commit.** What other tabs use moved, unchanged, to `scout/waiverShared.js`, `scout/marketValues.js`, `rankings/fileCheck.js`,
`trade/fairness.js`, `leagues/picks.js`, `helpers.js` and `badges.js`. The trade form's team and draft-pick menus went to `trade/form.js`, so a slow first open doesn't
show an empty year menu.

**How it behaves.** A tap waits for the code, then runs once and in order. After 0.3 s of waiting a "Loading…" line shows. A failed download shows a toast with Retry; when
that can't help (it failed twice, or the site changed under an open page) it offers Reload page. Offline works, as every file stays precached;
`check-precache.mjs` now follows `import('./x.js')`. Not fetched in the background when the device asks to save data.

**Numbers** (`performance.md`): 120 KB (13%) less start-up code, ready about 1 to 1.5 s sooner on slow 4G; the first paint doesn't change.

**Benton's decisions (2026-12-30):** fetch both in the background once the page has painted. A slow first open shows a
small "Loading…" line (over nothing new, or buttons off until ready).

**Fresh review:** six findings, all about using Scout while it loads, fixed with a test each. A league switch drops taps made for the old league, Retry's too
(`run`'s `league: true`). A button elsewhere that sets Scout up (`setWaiverScan`) wins over an earlier filter tap. A draft pick is the one shown when you
tapped. The Trade Finder's gap resets with its menus, not later. After a failed download, using the trade search or Trade ideas tries again (`loadOnUse`).

**Found by CI:** Retry did nothing in Chrome 153, which (like Safari) never asks again for a module address that failed; each new try now asks for
`tab.js?retry=1`. Local runs missed it: the cloud image's headless shell is really Chrome 159, whatever its folder (1243) says. CI's 153 is in
`/opt/pw-browsers/headless_shell_as_downloaded`; pass it as `launchOptions.executablePath` to test what CI runs.

**Screenshots:** none change (90 Lineup Strategist renders identical to main in one container).

**Left over:** Power Rankings, Best Available and the rankings upload could load later too (TESTING.md, "Open follow-ups"). PageSpeed on the preview: `/lineup/` 98 on phones, 100 on desktop (his runs).

## Q4e — Simulator: a QB moves with his own receivers as measured

2026-12-30, branch `claude/project-thread-mkr4ew`. From Q4's research (`simulator.md`, card 5; numbers in its new section 6).

**What changed.** One rule in `sim/stats.js` (`QB_LINK`: WR 0.32, TE 0.27; `qbLinks`, `linkQbs`) replaces three copies of the 0.35 shared
factor: `week/lastWindow.js` (the Final Window), `sim/playoffStrength.js` with `sim/playoffs.js` (playoff chances), and `sim/worker.js`, which keeps its own copy
as with the draw. The QB is built from his receivers' draws, so they stay unlinked from each other. He takes a share of each one's normal part and
sometimes one's whole "big game", so every player keeps his own mean, spread and curve (Q4a untouched).

**Found on the way.** Since Q4a the old 0.35 came out as about 0.18 in the scores, as only the normal part carried it: QBs were linked too little, and
two WRs of one team too much. The figures come from 2024 to 2026 (3,999 QB-WR pairs), not only Q4's 11 weeks (0.30 and 0.26); they agree.

**Win chances:** same accuracy (Brier 0.1842 before and after at kickoff, 803 games). The card hoped for a truer range of scores, but no
screen shows a team's range, so the visible effect is a chance moving by about half a point.

**Benton's decision (2026-12-30):** no links for your DEF against their QB or the two QBs of one game (tried, section 6). Then, in the pull
request: a QB and his own receiver stay linked when they start on opposite sides, so the Simulator matches the Final Window. 45% of
matchups have such a pair; the chance moves about 0.3 points at kickoff, 0.9 on a Monday, with the same accuracy.

**Fresh review:** two findings, both in the Final Window. Four or more receivers of one NFL team across your leagues weakened a QB's link in all of them:
fixed (up to about five keep the full figure). It also tied your QB to his WR on the other side, which the Simulator didn't: now both do.

**Left as is.** The playoff chances draw each fantasy team by itself, so a pair on opposite sides isn't linked there.

**Tests.** `qbLinks.test.mjs` (new): pairs come out within 0.02 of the figures in both copies, and all three simulations use them.
Scripts: `simulator-backtest/links.mjs` (new), `s55-live.mjs` follows the app's rule.

## U5 — The occasional tools fold to one line

2026-12-31, branch `claude/project-thread-m7coz0`. From U1's option 1. Lineup Strategist.

**What changed.** The Matchup Simulator (Lineup), the Trade Finder (Scout) and the SoS card (Roster) are one line until tapped, and stay as you left them.
`js/mls/toolFolds.js` (new) with one key, `mls_tool_folds`, holding only the open ones; it stays on its own device (S69). The animation is the
Scoreboard's, moved from `week/thisWeek.js` to `js/mls/foldMotion.js` (new), which both use. Closed, a few grey words beside
the title say what's inside (Benton's pick, in place of one-time tips); open, they go and the Simulator has its subtitle back. The Guide's steps 3, 6 and 10 say the cards open with a tap.

**Benton's picks (2026-12-31, both offered after the user pass).** An opened tool slides up until it all shows, or as much as fits under its title
(`scrollIntoView` nearest, once the fold has finished), as all three end their tab. "Trade Finder" in the Trade Analyzer's results is a link
(`TRADE_FINDER_LINK`, `openTradeFinder`) that opens it with Market source; plain words in the shared image and in tooltips.

**Loading (S20).** Opening the Simulator fetches its code if the background download hasn't. The Trade Finder's still comes with the Scout tab: the Trade
Analyzer and Trade ideas import `scout/marketDisconnect.js` too, so waiting for the fold would save almost nothing.

**Umami.** The two `Section` attributes A2 left for this card: `simulator` and `trade-finder`. README's list says so.

**Tests.** `mls-tool-folds.spec.mjs` (new). `preparePage` opens the three for other specs, as it does U4's folds (`{ setupFolds: 'default' }` leaves them closed).

**Fresh review:** two findings, both about the link, fixed. In a tooltip it couldn't be tapped (tooltips pass taps through), so it's plain words there; and its
invisible 48px tap area reached over FantasyCalc's link on the line above.

**Screenshots re-taken** (the league Roster, Lineup and Scout, whose cards fold, and the Guide, whose steps 3, 6 and 10 grew): in `desktop/`,
`mls-league-` roster, lineup, scout and guide-part1 to 3; in `phone/`, dark and `light-`, roster, lineup, scout and guide-part2 to 5.

**Bug fixed on the way (Benton's yes).** `trade/verdict.js`: a stray `;` before `+ fail` dropped the "Market values couldn't load" line when a trade had no rankings
and the market fetch failed (since #376). Test in `mls-trade-picks-market.spec.mjs`.

## U6 — Jump links on Lineup and Scout

2026-12-31, branch `claude/project-thread-9y5e48`. From U1's option 1. Lineup Strategist.

**What changed.** A row of links at the top of both tabs: Lineup · Bench · Early games · Simulator, and Waivers · Trade Analyzer · Trade Finder. A tap
scrolls there, opens the Simulator or the Trade Finder if it's folded (and, as with a tap on its title, it stays open), and moves focus to the section's
title. The section you're in is marked. `js/mls/jumpRow.js` (new; not `js/shared/`, as only this app has one), the rows in `lineup/index.html`, JUMP ROW in
`css/mls.css`. The Guide's Lineup and Waiver Wire steps mention it. No legend line: a link says only its own name.

**Benton's picks (2026-12-31, from sketches of his leagues).** The row stays under the header as you scroll (over only at the top). Hidden where the
tab has two columns (over shown at every width); it comes back when All leagues takes the second column.
After trying the preview: on Lineup the row sits above the matchup strip, right under the header, as on Scout (it was below the strip).

**How it works.**
- The marked link comes from the scroll position, not an IntersectionObserver as the card said: the last sections are too short to reach the top, so the foot of the
  page marks the last one, and a tapped link stays marked until you scroll by yourself.
- The row's height is added to `<html>`'s `scroll-padding-top` (inline, unset while hidden), so everything that scrolls a part of these tabs into view
  clears the row. Not through a custom property on `<html>`: every element inherits it, and tests that resize Lineup Strategist took up to 1.8 times
  as long in Safari's engine on CI. In pixels, as that engine keeps a `rem` on `<html>` at the old size when the text grows (the section went under the row).
- The row starts 1px under the header: on his phone the header is a fraction of a pixel shorter than `offsetHeight` says, and a line of the page showed
  between them. Playwright's `deviceScaleFactor` hides it; Chromium with `--force-device-scale-factor=3.5` shows it.
- The links narrow on small phones, so four fit across 360px. With larger text the row scrolls sideways; only then does a swipe on it not change tab.

**Tests.** `mls-jump-row.spec.mjs` (new).

**Fresh review:** three findings, fixed. The row's room was cleared after a Guide section's address had scrolled (it is now cleared first, `nav.js`); Ctrl or Cmd
with a click opens a new tab; a scroll with no touch on the page (the top of an iPhone's screen) releases a tapped link's mark.

**Screenshots re-taken:** `phone/` and `phone/light-`: lineup and scout (the row), guide-part3 to 5; `desktop/`: guide-part2 and 3 (two sentences in the Guide).

## F15 — Draft Strategist polish before draft season

2026-12-31, branch `claude/project-thread-gc2pi4`. Each of the card's five items was checked on v3.1.42 first.

1. **The error after saving a file with an unclosed quote: fixed.** `applyRankings` (`js/mds/import.js`) says only "Loaded N players"; the preview has
   already listed the lost rows, and nothing with a quote problem skips the preview.
2. **Draft picks listed as unmatched names: fixed.** `js/mds/uploadPreview.js` skips them with Lineup Strategist's `isDraftPickName`, now in
   `js/shared/names.js` (`js/mls/trade/valueCurve.js` still exports it). Picks still load and still count in "N players parsed".
   Also "1 of 4 name" in that line now reads "1 of 4 names", in Lineup Strategist too (Benton's yes).
3. **The header's draft name on first paint: skipped, with numbers** (`performance.md`). The largest paint now comes with the first one.
4. **T-Score badges frozen on the preseason numbers: fetched from the sheets** (Benton's pick, 2026-12-31, over updating them by hand each
   preseason or leaving them). `js/mds/tscoreSheets.js` (new) reads the two published sheets the T-Score page's old Sync button read, the first
   time a visit shows a T-Score (labels on, or a player's card); otherwise Google isn't asked. A copy under 12 hours old will do unless the page was
   reloaded, as on the In-Season tab (Q2f). Both sheets or neither; an unreachable or half-edited sheet (a column gone, under 20 players with a score
   and a known label) leaves the last numbers, silently. New key `tscore_cache_fetched_at`. Benton checked it with the real sheets on the preview.
   **Left over, for when the 2027 numbers are in:** the T-Score page's preseason tables are in its HTML under "2026" headings and still need a release;
   then retire `tscore_page_cache` too, or a browser that pressed the old Sync button keeps its old tables.
5. **The Guide naming the Settings page: already done** (steps 4 and 9).

**Tests.** Two in `mds-upload-preview.spec.mjs`, which failed on main; `mds-tscore-sheets.spec.mjs` and `tscoreSheets.test.mjs` (new); one in
`mls-rankings.spec.mjs`. No screenshots change.

**Fresh review:** three findings, fixed. Draft Strategist no longer saves the T-Score page's tables (2027 numbers would have shown under "2026" headings, and an
old copy would have hidden newer released tables), and a row whose label is empty or a formula error is skipped.

## W20 — Three unsteady tests, and CI's browser in cloud sessions

2026-12-31, branch `claude/project-thread-3jea6o`. Tests and docs only: no `CACHE_NAME`, nothing on the site changes, no PNG re-taken. All three were the
tests' timing, not the app.

- **`tooltips-onscreen.spec.mjs`, Lineup Strategist.** The Scoreboard redrew between the tap and the check, and a replaced tooltip has empty styles. A
  redraw could also swap in triggers the test never looked at, so a tooltip off the screen could pass unseen. It now looks again until every trigger on
  screen has been checked. With a tooltip pushed off the screen and the redraws on, it fails 20 of 20.
- **`mls-shared-projections.spec.mjs`, "they failed: the note that says so".** The test ended while `seedSimRandom` was still fetching the Simulator's worker
  file, which S20 downloads in the background. It now reads the file from disk, for the four specs that use it.
- **`mls-freshness.spec.mjs:10` in Safari's engine.** Not the same helper, but the same download: the test's second reload cut it off, and that engine logs
  "Monte Carlo worker error" on the page going away. It now waits for the file before reloading again.

**Measured**, with five redraws forced as the Scoreboard opens, or the worker file held back 2.5 s:

| Test | Engine | Before | After |
|---|---|---|---|
| Tooltips | Chromium 153 | 14 of 40 failed | 0 of 40 |
| Tooltips | Safari's (on CI) | 2 of 10 failed | 0 of 10 |
| Projections | Chromium 153 | 15 errors in 16 runs | 0 in 40 |
| Freshness | Safari's (on CI) | 9 of 12 failed | 0 of 12 |

**CI's browser.** The cloud image's folder for Chromium 153 holds Chrome 159. `tests/browser.mjs` now asks the browsers their version and launches the 153 the
image keeps beside it; `render-env.mjs` reports and checks the real version. `CLAUDE.md` and `docs/TESTING.md` say so.

**Found on the way.** With that browser and CI's font rules, all the screenshots match in a cloud session, so a visual change can be checked here before CI.
The three commands are in `docs/TESTING.md`, "When your machine can't reproduce the baselines".

**Benton's decision** (2026-12-31): the tests pick 153 by themselves, over only correcting the notes.

**Fresh review:** three findings, fixed. The reported version could be another browser's than the one launched; a version check that failed put the tests back on
159 without a word (it now stops and says so, and is made once for all workers); and the freshness test's wait could be met by the page being left.

## Q4d — Simulator: steadier spreads for Boom/Bust and bench calls

2026-12-31, branch `claude/project-thread-ns0wn4`. From Q4's research (`simulator.md`, card 4; numbers in its new section 7).

**What changed.** `steadySpread` in `sim/stats.js`, used by `getPlayerVarianceProfile`: a player's own spread is blended with the typical one for his
projection (2.5 + 0.35 x it), his own games weighing n/(n+6). A mean of 0 or less keeps his own, so someone with nothing known stays at a plain 0.

**Found.** Starters shown under 5% bust really busted 13%; blended, half as many are, and they busted 8%. Boom/Bust and bench calls were truer on the owner's leagues and on
2023-2025, which played no part in choosing the blend. Bench calls move under a point in the middle, and the swaps suggested are no better.

**Benton's decision (2026-12-31):** ship it, after seeing before and after for his own players.

**User-visible.** Boom/Bust for players with a projection, player ranges, and the bench and waiver percentages; matchup chances by about half a point, just as accurate.

**Playoff chances.** The week being played follows the Simulator, as before (Q4a's choice), with the same accuracy. The weeks ahead keep 40% of the projection
(`FALLBACK_CV`, now read directly in `playoffStrength.js`), as their scale was measured on it; their numbers don't change.

**Left over.** Bust is still too low for WR and TE (WR said 29%, was 37%): the curve's shape, not the spread. Weighing his own games less, n/(n+12), did very slightly better.

**Fresh review:** two findings, fixed. Someone projected for almost nothing scored about a point in the runs: the typical spread is now at most twice his
projection. And tests in `mls-this-week` and `mls-mvp-lvp.spec.mjs` counted on the old narrow spread.

**Benton's pick after the user pass:** don't round the Simulator's numbers.

**Tests.** `statsEngine.test.mjs` (`steadySpread`, new); pinned numbers re-taken there, in `playoffs.test.mjs`, `mls-sim.spec.mjs` and `mls-waiver-insights.spec.mjs`. Scripts: `spread.mjs`, `spread-matchups.mjs` (new).

## Q4g — Simulator: truer bust chances for WRs and TEs

2026-12-31, branch `claude/project-thread-34acnz`. Q4d's leftover (numbers in `simulator.md`, section 8).

**What changed.** `steadySpread` in `sim/stats.js`: the typical spread is 1.3 times as wide for WRs and TEs (`WIDER`), and a player's own games weigh n/(n+12), not n/(n+6), at
every position. `getPlayerVarianceProfile` takes his `pos`, and a unit test fails if a caller leaves it out. The curve and `worker.js` are untouched.

**Found.** The card blamed the curve's shape; it's mostly the spread. Bust in the owner's leagues, said before, now, and what happened: WR 29%, 32%, 37%; TE 21%, 25%, 33%. Chosen on
2023-24 and checked on 2025 and 2026. Boom is truer or the same. TE bust in 2023-24 goes from 1 point low to 2 high.

**Benton's decision (2026-12-31):** fix it everywhere, not only in the Boom/Bust numbers. To merge after his title games end on Jan 4.

**User-visible.** Boom/Bust, ranges, bench and waiver percentages, win chances (about 1 point at kickoff, as accurate), the Final Window and the playoff chances' week being played.

**Left over, not carded.** What's left for TEs is mostly Sleeper's projections running high (0.9 to 1.6 points in 2026; the other way in 2023-24), so it isn't corrected. For WRs about a third is
that and the rest the curve's shape; a more skewed curve adds under a point. QB bust read 7 to 9 points low in 2023-2025 for the projections' sake, and is right in 2026.

**Fresh review:** two findings. Fixed: mid-game, a WR's or TE's extra width now shrinks with the share of the game left, so his last minutes aren't drawn too high. Kept, with numbers in section 8:
one projected 2 to 4 averages 0.2 more in the runs, but the wider spread still predicts him better.

**Tests.** `statsEngine.test.mjs` (typical WR and TE bust against the measured rate fails on main); pinned numbers re-taken there, in `playoffs.test.mjs`, `mls-sim`, `mls-waiver-insights` and
`mls-final-window-lines.spec.mjs`. No screenshots expected to change. Scripts: `bust.mjs` (new), `spread-matchups.mjs`.
On the pull request `mls-mvp-lvp.spec.mjs` ("at 375px") failed once, on timing, not this change: the Scoreboard redrew between finding the rows and measuring them, so they
measured 0. It now does both in one step. With redraws forced, the old test fails 10 of 10 the same way and the new one 0 of 10.

## S43 — Faster tab switches with many leagues

2027-01-01, branch `claude/project-thread-nczvjl`. From S17's leftover. Numbers in `performance.md` (last section).

**User-visible.** With 21 leagues on a slowed CPU, a tab switch's longest pause is about 30 to 45% shorter on a phone and 20 to 55% on a computer, and league switches are faster
too. Draft Strategist's Dashboard reopens in about a third of the time. Nothing looks different.

**What changed.**
- **The bigger cause, not in the card:** four `:has()` rules in `css/mls.css` ended in a bare `svg`, `span` or `*`, so any change near any `:has()` restyled most of the page,
  several times per switch. "Matches Sleeper" in the lineup box is now a class (`.lineup-needs-title.has-match`), and the past week's card names its two parts.
  `hasSubjects.test.mjs` (new) stops the next one.
- **The card's idea:** hidden tabs in both apps use `content-visibility: hidden` (`css/base.css`), with `display: none` where a browser doesn't have it. T-Score keeps `display: none`.
- **What that needed** (`js/shared/ui/hiddenTabs.js`, new): `isShown()` replaces checks by size or `offsetParent`, which a hidden tab now passes (jump links, tips, focus after a
  redraw, card transitions). `settleTab()` ends transitions as a tab opens: a switch changed while its tab was hidden would otherwise have slid.

**Checked.** Every element on every tab sits where it did, in both apps at 375, 700, 1280 and 1700px. All screenshots match main's baselines; none re-taken. A hidden tab can't be focused, takes
no room, and isn't in the accessibility tree (`hidden-tabs.spec.mjs`, new).

**Tests changed, not the app:** `tooltips-onscreen`, `mls-jump-row`, `tap-feedback`, `contrast` and `touch-targets` judged "on screen" by size, or waited for animations in hidden tabs.

**Fresh review** (with F79, one pull request): code that scrolls to a card after waiting on a fetch now checks that its tab is open (the setup steps, trade ideas, the drop and
all-leagues searches). Chrome ignores a scroll into a hidden tab anyway; other browsers might not.

**Safari.** CI's WebKit run found a real one: a Tracker card's own `content-visibility: auto` wins over the hidden tab around it there, so Tab and VoiceOver reached 114 hidden
controls from the other tabs. `css/mds.css` hides them for Safari only. The speed-up hasn't been measured in Safari.

**Left over.** In Safari, market values that arrive while you're scrolled down the Tracker send the page to the top; main does it too, not fixed here. The Lineup tab is still the slowest to open, as it redraws each time.

## F79 — Lineup tab: Optimize stays, gray, when you have no game

2027-01-01, on S43's branch for one pull request (Benton's choice, to save usage). He saw it on S43's preview, but main has it too: S64 hid Optimize on purpose on a playoff bye or
once your season is over (the only two cases), which left a gap beside Share that looked broken.

**User-visible.** Optimize stays, gray, and a tap says why: "Your season in this league is over. If a new one has started, sync to catch up." with a Sync button, or "You're on a
playoff bye, so there's nothing to optimize. Back next week." The rest of S64's quiet tab is as it was.

**Benton's decisions.** The gray button, his idea, over moving Share into the heading or letting it fill the row (sketches: project files f79/). He wanted the sync part for
someone who comes back next season without syncing.

**Found while checking that.** With a 2026 league saved and the 2027 season on, the tab isn't resting in weeks 1 to 14: Optimize was green and set a lineup from last season's roster
without a word. Only the old league's playoff weeks rest, by last season's bracket. So in the regular season, Optimize on a league from an earlier season now works and then says "This lineup uses last
season's roster. Sync to catch up.", with Sync; in those old playoff weeks it gives the season-over message, never the bye one. Not before the season: the league may not be renewed yet.

**Where.** `tapOptimize` and `syncForNewSeason` in `js/mls/render/lineup.js`; `lineupRestKind` and the button's `aria-disabled` (not `disabled`, so a tap still works) in
`week/thisWeek.js`. Sync finds a renewed league and asks to move it (F35), or says there's no new season yet; `syncActiveLeague` now returns its promise.

**Tests.** `mls-playoff-weeks.spec.mjs` (bye, season over, next season, preseason) and `mls-league-renewal.spec.mjs` (Sync from the message moves the league). Playwright needs `force` to tap an
`aria-disabled` button. No screenshots changed.

**Fresh review:** three findings, fixed. Sync in the message synced whichever league was active by then, not the one it named. After a switch to a league with no players,
or during a load, Optimize went by the league you left. And "Sleeper has no new season for it yet" also showed when Sleeper hadn't answered, or when the new season was already in
your leagues: each has its own words now (`newSeasonAnswer` in `leagues/renewal.js`).

**Left over.** A redraft league whose commissioner starts a new league instead of renewing can't be found by a sync; it has to be added.

## R1 — The parked items sorted, and five small ones built

2027-01-01, branch `claude/project-thread-f59phu`. Every item parked in R1, with Benton's decision (he took all the suggestions).

**Built (Lineup Strategist).**
- **Final Window in playoff weeks** (S64's leftover). Each matchup has its round's chip, and when every matchup at stake is a final, the section counts titles, not wins
  (`stakesTitles` in `week/thisWeek.js`, `decidesTitle` in `week/playoffStatus.js`; not in a two-week final). His pick, from a sketch, over the chips alone.
- **Chances when the scores feed fails or stops mid-game** (F45's leftover). `shareLeftOf` (`sim/stats.js`) goes by the time since kickoff, 195 minutes a game, where it said none was
  left. The Scoreboard still can't tell a finished game from a live one then, so the Final Window doesn't show.
- **Overtime with no clock** (Q1's leftover): half of overtime left (5 minutes), not half a game.
- **The BYE badge on Top Available and Auto-Find rows** follows the week their verdicts are about: the coming one from Tuesday (S52's leftover).
- **Finished weeks' matchups** on the Scoreboard's arrows and the Lineup tab's past weeks are kept in the browser (Q2b's `leagueMatchups`). Refresh asks again.

**To be a card:** Best Available picks whom to drop by rank, the Roster tab's Drop 1 by `dropPicksFor`, which scores only the active league (F33's leftover). Before next season.

**Keep waiting:** IDP Boom/Bust floor (9B), one title-row finder (2C), a stat line for manual players (with S67), the photo test's time limit (F53). In `docs/TESTING.md`, but the third, which goes to S67.

**Dropped:** a build step (S17; PageSpeed was 98 and 100 in S20), Umami on U6's jump links, loading Power Rankings, Best Available and the upload later (S20), saving the name to position lookup (3G),
Contender / Retool and points for on league cards (S51), a Don't start button on unmarked bench rows (S56), Bye Crunch for Best Ball (S52), yardage bonuses in projections (S49), fields 48px tall
(M2; they're 46px), renaming `weekly-success-feedback` and Draft Strategist's info banner (8A, 8B), a shorter Player Scoreboard on a thin night (S36), a faster Lineup tab (S43).

**Already done by others:** manual league types (S58), league scoring in the Simulator (S49), `analyzeRankingsFile`'s move (S20), Umami on the Simulator and Trade Finder folds (U5).

**Tests.** New cases in `mls-final-window`, `mls-finished-weeks` and `mls-bye-crunch.spec.mjs` (they fail on main), and in `statsEngine`, `sleeperScores` and `playoffStatus.test.mjs`.

**Fresh review:** two findings, fixed. In the last week of a two-week final the title chance ignored the first week's score, so those keep counting wins. And an Out starter still on 0 after
kickoff got part of his projection in the Scoreboard's chances and the playoff odds (also with the feed up); now he's left out, as the Simulator does (`sim/winChance.js`, `playoffStrength.js`).

**Screenshots re-taken:** the Lineup Guide's, one sentence and two legend lines longer: `mls-league-guide-part1` to `3` (desktop), `part1` to `5` (phone, and `light-`).

## N8 — Research: a notification center

2027-01-01, branch `claude/project-thread-k2pnxe`. Research only, no app code. The proposal is the last part of
`docs/improvements/notifications.md`.

**Found.** Only a sync's roster changes are both lost and worth rereading: each Sync All replaces the log, also the starter
alert's quiet one, and one with no changes empties it. Starter alerts live on the Dashboard, which clears as you fix them;
"on the clock" expires with the pick. On a phone a bell would cut 17 of Benton's 19 league names in the header (7 today).

**Recommended.** No bell. N9: keep two weeks of roster changes behind one Dashboard line, in place of "Recent sync logs".
N5 to N7 don't change that.

**Benton's decision (2027-01-01):** no bell, keep the roster changes. N9 is the card to add. The bell's line is out of `docs/TESTING.md`.

## N9 — Lineup Strategist: two weeks of roster changes

2027-01-01, branch `claude/project-thread-k2pnxe` (it also carries N8's and S48's research notes). From N8: Benton chose this over a bell.

**User-visible effect.** A Dashboard line under the week's matchups, "3 leagues changed 2:00 PM", while a sync of the last two weeks
changed something. It opens a sheet: each sync, newest first, with the players newly Out, then each league's adds and drops. The "Recent sync
logs" fold under the league cards is gone. One more sentence in the Guide.

**How.** `leagues/rosterChanges.js` has the rules (two weeks, 30 syncs, nothing for a sync without changes), `render/rosterChanges.js`
stores and draws them. Same key, `KEYS.mls.syncLogs`, new shape (`[{ at, leagues }]`); the old log had no time, so it's dropped.
Sync All (the quiet one too), a single league's sync and Import all record their changes: `processSleeperData` now returns them
whether or not it shows a message. Leagues you removed are left out when it's drawn.

**Benton's picks from the user pass (all three offered).** A player newly Out is one row with every league you have him in; the line fits one
row on a phone ("See all", and only the day once it isn't today); tapping a league's name opens it on the Roster tab.

**Tests.** New `mls-roster-changes.spec.mjs` and `rosterChanges.test.mjs`.

**Fresh review:** four findings, fixed. Changes are recorded only once the rosters are saved (a full browser listed them again at each sync); a league
synced under another username isn't compared with the old team; a sheet reopened while closing had dead league buttons; the line's day was cut from
localized text, wrong in some languages (now `syncTimeText`'s `dayOnly`).

**Screenshots re-taken:** the Lineup Guide's, one sentence longer: `mls-league-guide-part1` to `3` (desktop), `part1` to `5` (phone, and `light-`).

## W21, W22 — Steady Safari checks and menu test, and a review line about failed saves

2027-01-02, branch `claude/project-thread-lpb7uv`. Tests and docs only: nothing served changes, so no `CACHE_NAME`. Benton picked these
(1, 2 and 5) from the January 1 look-back.

**W21, the cause.** The page did load. Playwright's `'networkidle'` wait is what never ended: when a page is quiet for half a second while
still loading, Playwright counts it as idle, drops that again at `load`, and never looks again (1.63, and still in 1.66.1's code). The first
time a CI machine runs Safari's engine, Draft Strategist's page has such a pause. Not the four tests at a time: it hung with 2 and with 1 as
well, four at a time only means four tests open that first page. Shard 2 is the one that starts with Draft Strategist's tests.

**W21, the fix.** `openApp()` waits by itself (`gotoAndSettle`, `tests/helpers.mjs`): loaded, nothing open, and half a second without a
request. After 20 s it fails naming the request still open. All 101 hangs in the recent logs read were in `openApp()`; the other specs'
`'networkidle'` waits are unchanged.

**W21, checked on GitHub.** The same tests on five fresh machines, no retries: 65 of 65 passed, though 17 pages had the pause that used to hang them. All of shard 2, twice:
372 of 372 both times, nothing needing its second try.

**Fresh review:** two findings, both reproduced and fixed. The half second now counts from `load`, and a later `'networkidle'` wait on the same page
(`keep-storage.spec.mjs` has one) no longer inherits the stuck state. New `open-app.spec.mjs` covers both and the hang
itself; both its tests fail with main's `openApp()`.

**W22.** `menu-beside.spec.mjs` measured the menu once while it slid; it now waits for it to arrive. With animations on, 3 of 16 runs failed
before, 0 of 16 after. The Scoreboard MVP test (`mls-mvp-lvp.spec.mjs`, "at 375px") had already been fixed in PR 432 (`b38606e`).

**Review checklist.** `REVIEW.md`, under Storage: if a save fails, say so, and don't record it as done.

**Left over, for the January 6 question.** On PR 434 a Safari job spent its whole 25 minutes downloading Ubuntu packages for the browser from a slow
mirror, and no test ran (PRs 411 and 414 look the same). Nothing here changes that; Playwright's ready-made image, which has WebKit and its packages,
would avoid the download.
