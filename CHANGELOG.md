# Changelog

What changed for users in each version of the two apps, in plain language. Newest first.

- **When to add an entry:** whenever a change is something a user can see or notice, add a line under the app's
  **Unreleased** section.
- **Versions:** since F61 (2026-12-23) both apps show the site's release at the foot of the Dashboard: `CACHE_NAME` in
  `sw.js`, raised by every deploy. It starts at v3.0.0, above both. The versions below (Draft v2.7, Lineup v2.15.0 and
  earlier) are each app's own old numbers, which were typed by hand.
- **Not here:** how the code changed. That's in `docs/refactor/LOG.md` (the refactor's session log) and the commit
  history.
- This record starts on 2026-09-27. Earlier versions aren't covered.

## Draft Strategist

### Unreleased

- **The Tracker stays where you are in Safari and on iPhones.** When a pick came in from Live Sync, when you marked a player Pick, Taken or Queue, or when market values or T-Scores
  arrived, a list you had scrolled down jumped back to the top. Now it stays at the same player, or the next one if he was just taken.
  In Chrome it could slip a few players, far down a long list; that's fixed too.
- **Tabs open faster on slower phones,** most of all the Dashboard once you've been to it. Nothing looks different.
- **T-Scores stay current by themselves.** The T-Score labels on draft cards now come straight from the site's own T-Score sheets, checked about twice a day, so new
  preseason numbers show up without an update. If the sheets can't be reached, you keep the last ones.
- **Fewer false alarms when you upload rankings.** Draft picks in your file ("2027 1st") no longer count as names that didn't match a Sleeper player. If a
  file has a stray quote mark, the preview still lists the rows it lost, and saving no longer shows the same thing again as an error.
- **With larger text, the top bar fits a tablet or computer window.** The draft menu or the Ko-fi cup could run off the side and make the whole page slide.
  Now the draft menu narrows to fit, and if the text is very large the app's name makes room, leaving its logo. A name
  that's cut off no longer touches the menu's arrow, on phones too.
- **The menu stays open on very wide windows.** From 1600 pixels wide, the menu sits open beside the page instead of over it. The button at its top
  collapses it to the narrow bar, and Draft Strategist remembers which you like.
- **Report a bug is one row in the menu**, at every size and on T-Score too. Click it and the form opens under it.
- **The site's own font everywhere.** The tab names, the menu and a few buttons were in your browser's plain font.
- **What changed, after you replace your rankings.** Under Rankings on the Dashboard: who moved 3 or more spots at their position, who's new and who's off
  your list. Mid-draft, players still available come first and the drafted ones fold below. The Tracker shows the same moves as a small chip on each
  player. Close the list when you've read it; both go when you reload.
- **A light theme.** Settings has Dark, Light and System (which follows your device). Dark is still what you get unless you pick another. One choice covers
  both apps and T-Score, and the images you share match the theme you're using.
- **More room around small buttons on phones.** The menu button no longer touches the draft menu, and the Undo buttons beside other teams' picks
  are further apart, so a tap lands where you meant.
- **The largest text size fits the smallest phones.** With your phone's text at twice its size, the Dashboard, Team and Settings no longer slide
  sideways. Buttons and switches go under their words when there's no room beside them, and the bottom bar's names no longer run into each other.
- **The main button on each screen stands out.** It's the green one; the others, Reset included, are now a soft tint of their color. The Team tab's
  Export button is now "Share team" and does the same thing: your phone's share sheet, or a saved image on a computer.
- **A cleaner look: lighter main cards, rounder buttons.** The card that matters most on each tab is a lighter navy, so it stands out from the ones
  around it. Buttons and fields have rounder corners, and cards lose their shadows and no longer jump when you point at them. T-Score gets the
  same buttons and flat cards. Position names in red, blue and brown are a little lighter, so they're easier to read.
- **Option buttons, filters and switches are easier to read.** The position you've picked on the Tracker has a check after its name, "All"
  included. Switches are bigger, with a check when they're on. T-Score's Wide receivers / Running backs and its position buttons are one
  joined set, the picked one filled in soft green, and "Buy & Sell only" has a check when it's on.
- **Clearer windows, errors and search.** Questions name the draft they're about ("Reset picks in Main Draft?"). On phones the rankings
  preview fills the screen. A wrong username or draft link says so right under the field, not in a pop-up over the button. The Tracker's search
  is a little taller, with a clear button in every browser.
- **One set of text sizes.** Draft Strategist and T-Score used 26 text sizes, some too small to read comfortably; now there are nine, and
  nothing is under 11 pixels. The Draft Board's pick numbers and the small badges gain the most. With your phone's text set very large, the pages
  no longer run off the side of the screen.
- **Labels in plain sentence case,** so "Reset Picks" is now "Reset picks". Names such as Live Sync and T-Score's tiers keep their capitals.
  The Draft Board's "Auto-Sync" switch is now called Live Sync, as on the Tracker: it was always the same switch.
- **A new Dashboard.** All your drafts are in one list at the top: every one your Sleeper leagues have coming or running, whose turn it
  is and your next picks, plus the ones you track by hand. Finished drafts fold away, and "Delete drafts" clears out old ones. Setup is
  now one line per step, beside the list on a computer, and a line opens to its form. Phones scroll less than half as far. On a phone the list keeps to the drafts that need
  you soonest, so the setup is in view, and the open draft's row says when its rankings or ADP are old.
- **Find your drafts by Sleeper username.** Type it once and pick from the list. A link, a draft ID or tracking by hand still work.
- **Each draft says how old its own rankings and ADP are.** One date used to be shared by all your drafts. Rankings over 14 days old and
  ADP over 3 turn amber, with Replace or Fetch again beside them. Drafts from before this update show no date until you load new ones.
- **Fixed:** saving settings on a draft you track by hand no longer marks it as your Sleeper username's.
- **Small text is easier to read.** Labels and badges that were hard to make out on the dark background are lighter: T-Score's labels, injury
  badges, Stack, DEF, the LIVE button, the Board's empty pick numbers, the Team tab's empty spots, the hints in empty fields, and the
  position buttons you haven't picked. Colors keep their meanings.
- **T-Score's sections are tabs.** They have a green line under the open one, like the apps' own tabs, and the arrow keys move between them.
  "Skip to content" there no longer leaves the page blank.
- **Rankings uploads and image exports work offline.** The parts that read CSV and Excel files and draw the exported images now come
  from the site itself, not another company's server. The Excel reader is also a newer version with two security fixes.
- **An alert when your pick is near.** With Live Sync on, Draft Strategist can alert you 2 picks before yours and again when you're on
  the clock, while you're in another tab or window: a notification, the tab's name flashing, and a card on the page. Turn it on
  with "Alert me" on the Tracker (on a computer) or in Settings, where you can choose 1 or 3 picks instead, or only your own. It's off until you do, and
  needs the page open on a computer. While it's on, Live Sync keeps checking when the page is hidden. Auctions don't have it.
- **Your team beside the Tracker.** On a computer (windows 1,200 pixels and wider), your lineup now stays in view next to the player
  list and fills in with every pick. Counts at the top outline the starting spots you still need, and each player has an Undo. In a
  rookie draft it shows your picks, then your whole dynasty roster with its league ranks, and in an auction what each player cost.
  Phones and the Team tab are unchanged. Reset Picks is a normal button on wider screens, not a bar across the Tracker.
- **W/R and W/T spots fill up properly.** In leagues with those spots, an extra receiver could take one and leave a running back or
  tight end on the bench with a spot open. The Team tab now fits both in.
- **Lighter on your phone's data, and better offline.** The site re-checks its own files once a day instead of on every visit; updates
  still arrive right away. With no connection, a shared link opens the page it's for (it could only open Draft Strategist), and the logos show.
- **Your dynasty team, beside the rookies.** In a synced Sleeper rookie draft, the Team tab shows your whole roster by position with
  the rookies you've picked, which also have a card of their own at the top. It ranks your QBs, RBs, WRs and TEs in the league,
  using your dynasty rankings from Lineup Strategist, else FantasyCalc's; tap a rank to see those players. A position in the
  bottom third is marked Thin, on the Tracker's position buttons too.
- **Who'll still be there at your next pick.** In a synced rookie draft or redraft the Tracker shows your next picks above the list,
  traded ones included, and on each player the chance he lasts until then ("25% at 2.07"), from his place on your list and the
  picks in between. In a redraft, ADP counts too once you fetch Market Value. On the clock, it's for the pick after this one.
  It never reorders your list. Dynasty startups and auctions don't have it.
- **Drafts you add by their ID keep their own rankings.** Loading other rankings in another draft could change the list in one you had
  added by its ID, and show the wrong players as taken there. Each now has its own copy.
- **The Board shows auction drafts as auctions.** A synced Sleeper auction was drawn as a snake draft, with players under the wrong
  teams. Each team's column now has the players it bought, what each one cost, the money it has left and the most it can bid, with
  names and money in view as you scroll. The Tracker shows your money and max bid in place of the pick number, and the Team tab what
  each player cost. Value, Reach and the Draft Recap, which go by pick number, are off in auctions. Tap Sync on an auction you've
  already synced to see the money left.
- **New rankings keep your picks.** Loading rankings in the middle of a draft marked the wrong players as taken, and could put the
  wrong ones on your team and in your queue. The same players now stay taken, on your team and in your queue. A picked player the new
  list doesn't have goes on the end of it.
- **Your rookie drafts, in one list.** While your Sleeper dynasty leagues have rookie drafts coming or running, the Dashboard
  lists them all, the ones waiting on you first: the time left, how many picks until yours, and your picks, traded ones
  included. Open syncs one without its draft ID.
- **One list of rankings for all your rookie drafts of a kind.** Load rankings with a rookie draft open and you can use them for
  your others with the same quarterbacks, Superflex or 1QB, picks and queues kept. A rookie draft you open for the first time
  takes the list of one of its kind.
- **One-time tips for new users.** The Tracker says what Pick and Taken do, and the Board, in a Sleeper draft, points at Auto-Sync.
  Each shows until you tap Got it or do what it says, one at a time, never during Live Sync. If you already have rankings or a
  draft, they stay off. Settings can show them again.
- **T-Score opens without re-downloading its rankings.** The In-Season tab uses the copy saved in your browser for up to 12 hours.
  Tap Refresh beside "Updated today", or reload the page, to get the latest right away.
- **T-Score's tables sort, and the In-Season one filters.** Tap any column's header to sort by it, highest or best first, and
  again to reverse it. In-Season adds All positions, a player search and a team menu, which work together with Buy & Sell
  only. How it's projected opens as a panel that starts with what each column means; on a phone a tap on a header now sorts
  instead of explaining it.
- **The preseason T-Score tables fit phones.** Top-50, Values, Avoids and Sleepers show short names with the rank and label
  under them ("P. Nacua, WR1 · Elite"), so the numbers show without swiping, as the In-Season table does.
- **The Board is right for rookie drafts.** Rounds 2 and 4 were drawn back to front, as in a snake draft. A traded pick now names
  the team that has it, before and after it's made, in any league draft, and only your own column is highlighted as yours. Drafts
  you've already synced get the right order by themselves; tap Sync for the traded picks.
- **Same Order Every Round, for manual drafts.** A switch in Roster Limits & Settings, for a rookie draft you track by hand.
- **Total Rounds stays as you saved it.** It went back to your roster size on every reload.
- **Your picks are easier to find on the Board.** The ones you have coming are highlighted, traded for or your own, and on a phone the
  Board opens at your column.
- **The T-Score page responds sooner.** On a phone it ignored taps for about a second while it opened, and downloaded over 1 MB
  for one equation in The Research's Appendix. That now loads only when you scroll near the equation.
- **Send to another device.** In Settings, get a 12-character code, type it under Have a code? on your other phone or computer,
  check what's coming, and tap Replace. Send everything, or only your rankings, which leaves the other device's drafts and
  settings alone. The code works once and stops after an hour. Your data is locked with it first, so the site never holds a
  copy it can read. There's a link to copy too.
- **A faster first visit, and a proper app icon.** The logos were two large files (292 KB); they're now 33 KB and look the same,
  on the T-Score page too. Installed on Android, the icon fills its shape, where it could sit small inside a white circle, and the
  opening screen is the same near-black as the app.
- **The version at the bottom of the Dashboard is the real one.** It's the update your browser is running, it changes with
  every update, and both apps show the same number, starting at v3.0.0. It used to stay at v2.7.
- **A new visitor starts with one card.** What the app does, your format beside Quick-Start, then a button to the Tracker: two
  taps, with no scrolling. Uploading your own rankings, restoring a backup and the Guide are links on it. The full setup forms
  come back once something is loaded, and nothing changes if you already have rankings or a draft.
- **Quick-Start has its format picker beside it.** In Load Rankings it used the format picked further down, in Live Market Value.
- **A draft that can't be saved says so.** When the browser's storage was full, tapping Pick or Taken did nothing you could see,
  and Live Sync left the board out of date. The board now follows every pick, and a message says it wasn't saved.
  Rankings, market values, settings and Send to Lineup Strategist say so too.
- **Delete drafts you're done with.** Saved drafts, under Add / Sync Draft on the Dashboard, lists every draft you've added with a
  delete button, and a Sleeper draft's season. Old drafts are most of what Draft Strategist keeps in your browser's storage.
- **Sleeper ADP is for the season you're drafting.** Fetch Market Value always used 2026's. A synced draft now gets its own
  season's, and anything else next season's as soon as Sleeper opens it (2027 today). The ADP line says which season it is, and
  players nobody drafts show no ADP, not 999.
- **Rookie ADP is always this year's class.** From January until rookie mock drafts start, Fantasy Football Calculator has no new
  rookie list. The app says so, where it could have shown last year's rookies, and Fetch Market Value keeps the values you have.
- **Live Sync follows a draft more closely.** A pick undone in Sleeper goes back to the pool here too, and switching drafts
  while Live Sync is on no longer jumps you back. It rests while the page is hidden, and never asks Sleeper twice at once.
  When the draft is complete, it turns itself off and says so, and the Tracker reads "Draft complete" instead of naming one more
  pick.
- **Export draws its image right away and no longer gets stuck.** It could take many seconds on a phone, and stay at
  "Capturing…" for good when a player photo didn't load. The button also keeps its camera icon afterwards.
- **On a phone, Export opens your share sheet.** Send the image straight to a chat. Computers still save a file.
- **Tap a player's name for his card.** On the Tracker, Team tab and Board, a name opens his age, depth chart and injury, your
  rank beside ADP and his T-Score, whether he's a value or a reach at this pick, and his last season: points a game, finish, a
  bar for each week and his totals. Pick, Taken and Queue work from the card, during a live draft too. A rookie shows a tag and
  his college. The first time the Tracker has players, a small tip says so.
- **The site asks your browser to keep your drafts and rankings.** Browsers can clear a site you haven't opened for a while.
  Nothing pops up, and the browser can still say no.
- **Reloading the page keeps your place on iPhones.** Every tab used to go back to the top, so a reload in the middle of a
  draft lost your spot in the Tracker.
- **The Tracker's position filter stays on when you reload.** It used to go back to All, on every device.
- **Send to Lineup Strategist brings your Sleeper league, not a manual copy.** A draft synced from a Sleeper league arrives
  there as that league. Mock and manual drafts go over as before.
- **The rankings preview opens at the top on iPhones.** It could open scrolled down to its first button.
- **A few hidden surprises.**
- **A restore can't leave you with half your data.** If a backup doesn't fit in the browser's storage, Restore now puts
  everything back as it was and says so. It also writes only this app's data, and turns away a file with none in it.
- **Drafting a team you co-manage works with Sleeper sync.** Its picks now show as yours, whichever manager made them.
  Before, a co-manager's My Team stayed empty. A Sleeper username nobody has is now named in the
  error, instead of a code error.
- **Slot boxes show their whole number.** In Roster Limits & Settings the numbers were cut in half in a narrow computer window. They're
  centered now, without the small up and down arrows (the arrow keys still work).
- **The page stays put on a computer.** The header and cards no longer move about 15px sideways between a tab that scrolls
  and one that doesn't.
- **T-Score's tabs fade at the edge.** On a narrow screen the row of tabs fades out while there are more to the right,
  instead of showing a scrollbar. The open tab's button comes into view, and a mouse wheel over the
  tabs moves them sideways.
- **Moving between the three pages fades instead of flashing.** Going from Draft Strategist to Lineup Strategist or
  T-Score, or back (the menu, the logos, the "My Lineup Strategist" links, Back), now fades the old page out and the new
  one in with a small rise, at the same speed as a tab change, and the new page already shows your draft's name. In
  Chrome the new page appears about half a second after the tap. Browsers that can't do it (older Safari and Firefox)
  load the page as before; with Reduce Motion nothing moves.
- **Switching drafts rolls the name.** Choosing another draft in the header's drop-down changes the screen at once and the
  draft's name rolls up in the header, as a league switch does in Lineup Strategist.
- **The tracker fits a 320px phone.** Pick, Live Sync and Reset Picks were wider than the screen; on the narrowest
  phones the space between them now closes up.

- **The Guide has a table of contents.** A list of the Guide's sections at the top, each tapping to its section (focus
  moves to its heading), and a "Back to contents" link after each section (on a phone the list shows six rows, with "Show all" for the rest; on a tablet it is two columns). On a computer the list stays beside the Guide
  and marks the section you're reading. A section has its own address (for example `#guide-the-tracker`), so you can share it
  or come back to it with Back, and "What do these mean?" opens the Guide at the badge legend by the same address.
- **Shorter tooltips.** The Draft Recap's "i" now opens a one-line lead and three bullets instead of a paragraph, with
  the same three explanations.

- **A new loading shape.** While Sync with Sleeper or a rankings or market-value fetch runs, a small shape that changes
  form as it turns replaces the spinning arrow (Material 3's loading indicator). It only appears if the wait lasts
  longer than 0.2 seconds, so quick actions don't flash, and it holds still when your device is set to Reduce Motion.

- **Exported files have one name pattern.** Export Team saves `<draft name>_Team_MDS.png` (for example
  `Dynasty_Mock_Team_MDS.png`) and the backup `MDS_Backup_2026_12_01.json`: letters, digits and underscores only.
  Restore still accepts backups saved under the old names.

- **A Settings page.** The set-once switches and the backup and reset buttons moved off the Dashboard to a new
  **Settings** page in the menu, below the Guide and T-Score: Highlight Stacks, Bye Week Warnings, T-Score Analytics, Collapse
  Player Cards, Show Player Headshots, Backup & Restore and Reset Controls. The Dashboard is shorter; the roster limits,
  teams, rounds and Third Round Reversal stay on it. The Highlight Stacks and Bye Week Warnings switches now save as you
  flip them.

- **Tabs and buttons are counted.** The visitor counter now also notes which tabs and main buttons are tapped (just the
  name, never your drafts), so the tools people use can be told apart from the ones they don't. The Guide's Visitor Counts line says so.
- **Sleeper's player list is lighter.** The app keeps only the parts it uses (a tenth of the 15 MB), unpacks it in the
  background, and downloads it again only when Sleeper has changed it.
- **Motion follows Material 3 Expressive.** Everything that moves now uses Material's own motion: things that move
  (a chevron turning, a switch's handle, a pressed button's corners, the phone tab slide) settle with a slight spring,
  and fades and colour changes are quicker and smooth. Tab and league fades on wider screens take 300 ms instead of
  half a second, and the tab bar's marker moves in 200 ms. With Reduce Motion nothing moves, and the sync spinner fades
  softly instead of turning.
- **Toasts behave like Material 3's snackbar.** They sit centred at the bottom of the page (clear of the rail on a
  computer, above the tab bar on a phone), grow up into place instead of bouncing in, and never cover an open dialog:
  one that arrives while a dialog is open waits until it closes. A message stays longer the longer it is (4 to 8
  seconds), and an error stays until you close it with ✕.
- **A bolder keyboard focus ring.** The green ring around whatever has keyboard focus is 3px, Material 3's size, on
  every page (text fields keep their 2px outline).
- **Easier reading on wide screens.** The Guide is a centred column about 70 characters wide, and long explanations
  (the setup steps, and T-Score's Research and notes) stop at that width instead of running across the whole window.
- **Tablets and narrow windows (600 to 839 pixels wide)** show the app's name and a league picker of normal width in the
  header, with comfortable margins, instead of the phone header stretched across the screen; a window exactly 600
  pixels wide gets one layout instead of a mix of two.
- **No flash when you tap on a phone.** The grey-blue box the phone's browser drew over whatever you tapped is gone,
  here and on the T-Score page. A tap still answers with the app's own light tint while your finger is down, and now
  folds (T-Score's "How it's projected" and the like), the "Switch to My Lineup Strategist" banner and the menu's links
  answer the same way. Links inside a sentence don't.

- **Tooltips follow Material 3.** On a computer a tooltip you hovered stays 1.5 seconds after the mouse moves off, so
  you can finish reading it; opening another one, a click or Escape closes it at once. Tooltips have rounder corners,
  a little more room at the sides, a solid background and a softer shadow.
- **T-Score's column headers.** The short explanations under a column's name (RZ TGTS: "Red Zone Targets") are a small
  light label with dark text, as Material 3 draws a short tooltip, and stay 1.5 seconds after the mouse moves off.
- **T-Score's column headers work on phones and the keyboard.** Tap a column's name to see what it means, tap again to
  close; with a keyboard, Tab to it to see it and Escape to hide it. Before, only a mouse could open them. One near the
  table's edge opens inside the table instead of being cut off.
- **No empty space under short pages.** A closed tooltip (the (i) notes and badge explanations) no longer takes room
  on the page, so a short page ends where its content does. Tooltips look and open as before.

- **More room on phones.** On a phone the Tracker's players are list rows across the screen with a divider between
  them, instead of separate cards with gaps, and every section runs to the screen's edges with 16px margins (an 8px
  band of the page colour between sections). The Tracker is about 260px shorter, and the Draft Board's grid still runs to
  the screen's edge. Tablets and computers keep their cards. Export Team now draws the same image on a phone as on a
  computer. T-Score's folded sections are a lighter shade with no border, like the apps'. On the Team tab the lineup
  runs to the screen's edges like the sections around it, and the Dashboard's settings are one list with dividers. The
  Tracker fits more players on a phone screen, and empty states are plain text instead of dashed boxes.

- **T-Score: expected points beside points so far.** The In-Season tab adds XFP/G (expected fantasy points per game
  from a player's usage) and FPOE/G (how far above or below that he has scored) after FP/G, once the sheet carries
  them. The Research's "Reading the In-Season Tab" says what they mean.
- **T-Score's In-Season table fits a phone.** The player column is narrower (P. Nacua, with WR1 · LA under it in place
  of the ROS and Team columns), the Label moves after the stats, and column names wrap, so at 360px you see the name and
  four stat columns; swipe the table for the rest. Wider screens are unchanged.
- **The T-Score page uses a phone's whole width,** like the two apps: sections run to the screen's edges with 16px
  margins, and the tables run edge to edge instead of sitting in a box inside a box.
- **T-Score's column explanations open below the column names.** They used to open over the bottom of the header row,
  partly hidden behind the neighbouring column names (on phones, behind the Player column).
- **T-Score's Buy/Sell explanation says what decides it**: outside the top 48 WRs (36 RBs, 18 TEs) so far but projected
  inside them is a Buy; the reverse is a Sell. It names the line for the position on screen.
- **No more Sync button on the T-Score page.** The in-season rankings already load on every visit; the preseason tables
  are final for the season and stay as they are.
- **A link in a sentence opens only from its own words.** Links inside running text (the T-Score page's The Research
  and In-Season notes, "Don't count this device" in the Guide) no longer take taps a little above and below them. In
  The Research's "The Data", a tap on the lower half of "CC BY 4.0" opened "ffopportunity" on the line below; now it
  opens the link you tapped. Buttons and links that stand on their own keep their larger tap area.
- **T-Score: in-season rankings.** The T-Score page now opens on a new **In-Season** tab: rest-of-season points per
  game for WRs, RBs and (new) TEs, with team, points per game so far, target share, how far each player is projected
  to move from his rank so far, Buy and Sell calls and the preseason tabs' labels (Elite, High-End Starter, Strong
  Starter, Quality Contributor, Flex Play, Depth Player, each earned by reaching a projected-points cutoff, so how
  many players reach a tier changes with the season), plus a "Buy & Sell only" switch. "How it's projected" shows the
  formula and this week's weights. The rankings update from the sheet each time the page opens, and offline it shows
  the last ones that loaded. The preseason tabs (The Research, 2026 Top-50 and the rest) are one tap away, and Draft
  Strategist's T-Score badges still use the preseason model. The Research opens with a new section, "The In-Season
  Model", on what changed from the preseason T-Score and why (linked from the In-Season tab).
- **Every chevron turns as its section opens.** My Queue's chevron on the Tracker, a player card's on phones and the
  Recap's "Show Value Breakdown" now turn smoothly, at the same speed as Lineup Strategist's Dashboard cards. On the
  T-Score page, the appendix's triangle is now the site's chevron, and it turns too. With Reduce Motion on, they
  switch without moving.

- **Shared links show a picture.** A link to Draft Strategist or the T-Score page sent in a group chat, or posted on
  Facebook, Slack, Discord or X, now previews with the site's logo, a line about the page and "free, no ads" (it showed
  no picture before). Opening a link shared with the Share button counts once as a shared visit, and `?ref=share` is
  taken out of the address bar.
- **Support on Ko-fi, and Share this site.** Ko-fi's image badge is gone (it loaded from Ko-fi's server and was named
  after another service); in its place is a green **Support on Ko-fi** button at the foot of the menu and of the
  Dashboard. On a computer, a small cup at the right end of the header does the same. The Guide opens with a short
  "About this project" note, and **Share this site** in the menu (and "Share with your league" in the Guide and at the
  Dashboard's foot) opens your phone's share sheet, or copies the link where there isn't one. Taps on these buttons are
  counted (only the tap and where); the Guide's Visitor Counts line says so.
- **"What do these mean?" opens the badge legend over the Tracker, so you keep your place.** It used to switch to the
  Guide tab. Now the legend slides in from the right on a computer, or up from the bottom on a phone (half height;
  drag the handle up for more, swipe it down or tap outside to close). Escape and Back close it too, and "Open the
  Guide" at its foot still takes you to the Guide.

- **"Updated today" means today where you are, and the time is shown.** The rankings and ADP lines counted 24-hour
  periods, so rankings loaded at 9 PM said "today" until 9 PM the next day. They now count calendar days in your time
  zone, and give the time: "Updated today at 9:12 AM", "Fetched yesterday at 9:49 PM", "Updated 3 days ago (Tue,
  Nov 3 at 9:49 PM)". The same goes for the T-Score page's "Sheet data" line.
- **Easier to tap, clearer to tab, and every tap answers (here and on the T-Score page).** Small buttons keep their look
  but take a tap anywhere in a 48px square around them (Material 3's size): Taken and Pick, the "i" icons, the queue
  star and colour dot, the toast's close button, text buttons like Badges. Pressing a button now shades it a little and
  tightens its corners while your finger is down, instead of shrinking it; hovering with a mouse shades it too, instead
  of lifting it. Tabbing with a keyboard shows the same green ring with a small gap on every control, and a text field
  you're typing in gets a green outline instead of a faint glow.
- **The header matches Lineup Strategist's.** The draft menu is as tall as Lineup Strategist's league menu and, on a
  phone, takes the whole row beside the menu button (the logo makes room, as it does in Lineup Strategist; the
  Dashboard tab is in the bottom bar). A long draft name ends in "…" instead of a cut-off letter. Sync is as tall as
  the menu and easier to tap.
- **Fixed: "Something went wrong loading the app" after the last update.** During a deploy, a phone could be handed
  the home page in place of a new file, keep it for hours, and show the full-screen error banner on every load until
  its cache was cleared. The app no longer keeps a page where a script or stylesheet belongs, and the optional visitor
  counter can never raise that banner.
- **A "Page not found" page.** A mistyped or old address now says so, with links to Draft Strategist, Lineup
  Strategist and T-Score, instead of quietly showing Draft Strategist.
- **Visitor counts, without cookies.** The site now counts how many people use each page with Umami (umami.is), so
  the owner can tell real visitors from bots. No cookies and nothing that identifies you: the page opened, the site
  that linked to it, the browser, device type, screen size, language and rough location. Your drafts, rankings and
  Sleeper username are never sent. The Guide's "Backup, Restore & Reset" step says so, and its **Don't count this
  device** link stops counting this browser or installed app (it then reads "Count this device again").
- **Long tooltips fit the screen.** A long tooltip opens wider (up to the screen's width) so you can read all of it; if
  it still doesn't fit, it scrolls inside.
- **The upload preview's buttons stay in reach.** When the rankings preview is taller than the screen, its middle
  scrolls and Cancel and Save stay at the bottom of the window, with a line above them while there's more below (and
  one under the title once you've scrolled). The same goes for every confirm and rename window.
- **The upload preview says what saving does first**, right under the player count, and its buttons are shorter
  ("Save", "Replace") so they fit on one line on a phone. On a computer the preview is a little wider.
- **A navigation rail on computers.** On a window 840px or wider, the tabs sit in a column at the left edge (icons with
  their names underneath) instead of a bar along the bottom, and the green bar beside the active tab slides up and
  down. The menu button moves to the top of the rail; it opens the full menu (every tab by name, then the Guide,
  T-Score and Lineup Strategist under "More") over the page. On tablets (600 to 839px) the bottom bar shows each icon
  beside its name. Phones keep the bottom bar as before.
- **The tab bar and menu follow Material 3 more closely.** Slightly larger tab icons with more room around them,
  and a slightly slimmer bottom bar on phones; the active tab's icon no longer lifts. The bar and the rail
  now use the header's darker navy. The menu uses the tabs' short names (Guide, T-Score, Board), with roomier rows. On a computer the expanded menu grows smoothly
  out of the rail, its icons staying where they were, and the page behind it dims gradually instead of all at once. With the menu open, the browser's Back button closes it instead of
  leaving the tab. The arrow keys move between tabs in the bar, the rail and the menu (Home and End jump to the ends).
  With larger text the rail's names break onto a second line instead of being cut off.
- **Setup is now the Dashboard, and it's in the tab bar.** The first tab, with your rankings, drafts, settings and
  Backup & Restore, is called Dashboard (as in Lineup Strategist) and sits first in the tab bar on every screen, so you
  can tap or swipe to it. Number key 1 still opens it.

- **A clearer tab bar.** The tab you're on now has a bold name and a heavier icon, with the green bar above it as
  before.
- **No console errors when switching tabs quickly in Chrome 153.** A tab switch cut short by the next one no longer
  logs an "unhandled promise rejection".
- **A faster first visit.** The page's font now comes from this site instead of Google Fonts, so on a phone's first
  visit the page appears about a second sooner (blank for less time). The logos download smaller and look the same.
- **Export Team draws numbers without gaps.** Numbers in the exported image could be followed by a stray space
  ("RB1 " or "Bye: 8 "); they now read as on the page.
- **Tooltips stay on the screen.** A tooltip opened near the edge of a phone screen now slides back inside it instead of
  running off the side.
- **Smooth tab changes.** Switching tabs (tapping the tab bar, swiping, the menu, number keys, Back and Forward) now
  slides the page in the direction you're going on a phone, and fades softly (the new page rising a little) on a wider
  screen, while the header and tab bar stay put. A green bar above the tab bar's active tab slides to the new one. Browsers without View
  Transitions (older Safari and Firefox) switch as before, and with Reduce Motion turned on nothing moves.
- **Toasts respect Reduce Motion:** with it on they appear and go without sliding.
- **What the badges mean, in the Guide.** A new last step in the Guide tab shows every badge, label and color the app
  uses (positions and their colors, the Tracker's tier chips, the Team tab's flex labels, the Board's pick colors,
  Value and Reach, T-Score labels, rookie, injury, Stack, the bye-week warning, the pick counter and the LIVE pill),
  each as it looks in the app, with a sentence on what it means. "What do these mean?" above the Tracker's position
  chips opens it.
- **Export Team shows the flex slot labels again.** In the exported image, filled FLX, SFLX, W/T and W/R labels
  came out as solid color bars with no letters. They're now readable, in the same blended colors as on the Team tab.
- **Flex slot labels on the Team tab run through all their colors.** The blend used to stretch over the label's
  whole width, so the letters only showed its first half: FLX never reached the TE yellow, and W/T faded to gray. Now
  the first letter has the first position's color and the last letter the last's (FLX: RB green to TE yellow).
- **Player initials when a photo doesn't load,** as in Lineup Strategist. On the Draft Board and the Team tab, a
  player whose Sleeper photo is missing (no photo, offline, a custom player from your file) now shows a circle with
  their initials, or the team code for a defense, instead of nothing. Photos that do load cover the circle, and
  names on the Team tab stay lined up either way. Show Player Headshots off still hides the board's circles.
- **W/T and W/R slots from Sleeper leagues are counted.** Syncing a draft whose Sleeper league has a WR/TE or WR/RB
  flex slot used to leave that slot out of your roster limits. They now show on the Team tab as W/T and W/R, count in
  the roster-limits FLX column under My Team (which only counted plain FLEX before), and carry over to Lineup Strategist with Send to
  Lineup Strategist.
- **Flex slot labels on the Team tab show the positions they take:** a filled FLX label runs green-blue-yellow
  (RB/WR/TE), SFLX red-green-blue-yellow, and W/T blue-yellow, instead of borrowing one position's color.
- **The Team tab's roster-limits row lines up before rankings are loaded.** It was missing its K and DEF cells, so
  the total showed under K.
- **The bye-week warning on the Team tab uses a warning icon** instead of the ⚠️ emoji, so it looks the same on
  every device and matches the rest of the site.
- **Rankings and ADP say how old they are.** The status line in Load Rankings reads "Loaded: 220 players • Updated
  3 days ago" instead of a fixed date, and turns amber with "consider refreshing" after 14 days. The ADP line reads
  "FFC: Redraft - 1QB (PPR) • Fetched today" and turns amber with "fetch again before you draft" after 3 days.
  Rankings and ADP loaded before this update keep their dated line until they're next loaded.
- **Loading rankings or fetching ADP shows a spinner line** ("Processing players and building database…",
  "Fetching market value…") while it works, then a green "Rankings loaded successfully!" or "Market value updated!"
  for a few seconds.
- **Rankings uploads ask before they replace anything.** Picking or dropping a file, or pasting rankings, opens a
  preview first: how many players were read, the top five, rows lost to a broken quote, names that didn't match a
  Sleeper player, a note when the file has no positions, and what saving will do to the rankings you already have
  (load, blend, or replace in red). "Looks Good, Save It" (or "Replace Rankings") loads them; Cancel or Escape
  leaves everything as it was. Quick-Start still loads at once.

### v2.7 — 2026-10-05

- **Setup Progress checklist** at the top of the Setup tab: Load rankings, Add or sync your draft, and Load ADP,
  each ticked off as it's done, with a sentence of instructions and a "Show me ↓" link that jumps to the right card.
  It hides once all three are done.
- **The next setup step pulses**, so it's clear what to do next. While no rankings are loaded, the logo pulses
  when you're on another tab. With reduced motion turned on, these are a steady highlight instead.
- **Reset Controls** is styled as a danger zone (red dashed border, red title).
- **Dismissing the "New here? Read the User Guide" banner now sticks** after a reload.
- **Quick-Start and Fetch Market Value use Fantasy Football Calculator's mock-draft ADP** (Redraft PPR, Half-PPR,
  Standard, 2QB/Superflex, and Dynasty rookie drafts), replacing LeagueLogs, whose API was retired. Out of season,
  when Fantasy Football Calculator's list is thin, Quick-Start uses the last full list and says how old it is.
- **Two-way players** (like Travis Hunter) match at their fantasy position when you load rankings.
- **Faster rankings loads:** Sleeper's player list is kept for a day (shared with Lineup Strategist) instead of
  being downloaded on every upload, paste and Quick-Start, and loads work offline once it's saved. An error reply
  from Sleeper is never saved as that list.
- **Accessibility:** form controls are labelled, menus keep keyboard focus inside while open, live-sync status is
  announced, and decorative icons are hidden from screen readers.
- **Faster Tracker** on large player pools, and keyboard focus stays put when the pool or queue redraws.

## Lineup Strategist

### Unreleased

- **Roster changes stay for two weeks.** A new line on the Dashboard says how many leagues changed at your last sync. Tap it to see who was added, dropped or
  newly out in every sync of the last two weeks. It replaces "Recent sync logs" under your leagues, which only had the latest sync.
- **The Final Window knows it's the playoffs.** Each matchup has its round's tag (Semifinal, Final), and when every matchup still at stake is a final, it counts titles
  instead of wins.
- **Chances to win hold up when live scores don't load.** A team whose game had started counted as finished, so a chance could look nearly certain mid-game. Now the time
  since kickoff says about how much is left. In overtime without a clock, half of overtime is left, not half the game.
  And an Out player left in a lineup adds nothing once his game starts.
- **On Tuesdays, BYE in Top Available and Auto-Find is about the coming week,** like their verdicts. It still marked the week that had just ended.
- **Finished weeks are saved on your device,** so the Scoreboard and the Lineup tab don't download them again on each visit. Refresh still does.
- **Faster tab and league switches, above all with many leagues.** Changing tabs or leagues pauses less, which shows most on a slower phone. Nothing looks different.
- **Optimize stays put when you have no game.** In a league where your season is over, or you're on a playoff bye, the Lineup tab had a gap where Optimize was. Now it's
  there in gray, and a tap says why. Back for a new season without syncing? Optimize now tells you it used last season's roster, with a Sync button.
- **Truer bust chances for WRs and TEs in the Matchup Simulator.** Real receiver and tight end scores land further from their projections than the Simulator allowed, so their bust
  chances read too low. Their ranges are now wider, which raises Bust by a few points and Boom a little. Win chances, the Final Window and this week's playoff chances use the
  same ranges and move by about a point.
- **Steadier Boom and Bust percentages in the Matchup Simulator.** A player who happened to have a few alike weeks could show almost no chance of a bust. His
  spread now also counts what's typical for a player projected like him. Player ranges and the bench and waiver percentages use it too, and win
  chances move slightly.
- **Jump links on Lineup and Scout.** On phones and tablets, a row under the header takes you straight to a section: Lineup, Bench, Early games or
  Simulator, and Waivers, Trade Analyzer or Trade Finder. It stays in view as you scroll, marks the section you're in, and opens the Simulator or the
  Trade Finder if it's closed. With two columns on a computer, it isn't there.
- **The tools you open now and then fold to one line.** The Matchup Simulator, the Trade Finder and the strength of schedule card are closed until you
  tap them, so the Lineup, Scout and Roster tabs are shorter, with a few words on what each is for. One you open slides into view and stays open until you close it, also after a reload. In the Trade Analyzer's
  results, "Trade Finder" is a link that opens it.
- **Fixed:** with no rankings loaded, the Trade Analyzer didn't say when market values couldn't load. Now it does.
- **The Matchup Simulator links a quarterback with his own receivers as real games do.** A QB's simulated score now rises and falls with his own
  wide receivers and tight end about as much as it has since 2024, also when one of them starts for your opponent. Two receivers on one NFL team no longer rise together, since they split the
  targets. The Final Window now uses the same links, and the playoff chances use them within each team. Chances to win barely move, usually by less than a point.
- **Less to download on a first visit.** The Scout tab's tools and the Matchup Simulator now load after the page has appeared, or the moment you open
  them, instead of before it's ready. On a very slow connection the first open may say "Loading…" for a moment, and if the download fails you
  can tap Retry. Both still work offline once the site is saved on your device.
- **A weekly lineup check for commissioners.** If you run a league on Sleeper, the Commissioner page now lists, for any week, each team that left a slot
  empty or started a player on bye, with a count for the season. Dismiss what doesn't matter, then tap Copy post to read the message, change it and
  paste it in your league chat; a check marks the leagues you've copied. Inactive starters an auto-sub may have covered are listed apart. During the season the Dashboard's Commissioner line
  shows the latest week. The page is for redraft and keeper leagues too now.
- **Playoff picks wait for the games that decide them.** On the Commissioner page, "Max PF, then playoff teams" now follows where each playoff
  team finishes, the champion last. Until a place game is over, its two picks show both teams, as the title game's already did.
- **A trade's new Power Rankings are easier to read on a phone.** Under Scout, dynasty and keeper leagues show each rank on its own line, with Future
  last. Before, double-digit ranks ran into each other, and with larger text Future dropped below the rest. Tap a line to see that group of players.
  Other leagues, and computers with much larger text, do the same where the ranks don't fit. The players leaving no longer run out of their box.
- **With larger text, the top bar fits a tablet or computer window.** The league menu or the Ko-fi cup could run off the side and make the whole page slide.
  Now the league menu narrows to fit, and if the text is very large the app's name makes room, leaving its logo. A name
  that's cut off no longer touches the menu's arrow, on phones too.
- **Power Rankings fits a phone in dynasty and keeper leagues.** With larger text, the Future column ran off the side of the Roster tab or dropped to a
  line of its own. Each manager now gets a line above the ranks a little sooner, and Future stays with the other ranks. On the
  Scout tab, the + Draft pick button no longer runs off the side either.
- **Your league's rookie draft order, worked out for you.** If you run a dynasty league on Sleeper, a Commissioner page now shows in the menu
  after your next sync (and on the Dashboard from the playoffs until your rookie draft), with next season's order for each one: who picks where, and who holds the picks that were traded.
  Pick your league's rule, move teams or add a pick for house rules, then share it as an image or copy it as text. Nobody else sees the page.
- **Projected points no longer stay blank on the Lineup tab.** Opening it right after the app starts could leave dashes where the points go, if the
  week's game times didn't load. They fill in now, and if the projections didn't load either, the tab says so.
- **The menu stays open on very wide windows.** From 1600 pixels wide, the menu sits open beside the page instead of over it. The button at its top
  collapses it to the narrow bar, and Lineup Strategist remembers which you like.
  Up to about 1780 pixels it makes room while All leagues is open, and comes back after.
- **Report a bug is one row in the menu**, at every size. Click it and the form opens under it.
- **The site's own font everywhere.** The tab names, the menu and a few buttons were in your browser's plain font.
- **A light theme.** Settings has Dark, Light and System (which follows your device). Dark is still what you get unless you pick another. One choice covers
  both apps and T-Score, and the images you share match the theme you're using.
- **More room around small buttons on phones.** The menu button, the Scoreboard's headings, "This lineup needs you" and its fix buttons, the
  Dashboard's "Edit" and "Fold all", and the Trade Analyzer's "Clear" are easier to hit. With your phone on its side, a Lineup row's swap and
  lock buttons are further apart too.
- **The largest text size fits the smallest phones.** With your phone's text at twice its size, no tab slides sideways any more, with its
  sections folded or open. Buttons and switches go under their words when there's no room beside them, and the Guide's lists are indented less. The bottom bar's
  names no longer run into each other, and the weekly rankings line keeps its words whole.
- **Two columns on a computer.** Your lineup sits beside your bench, your roster beside Power Rankings, and waivers beside trades, so there's
  half as much scrolling. The Dashboard lists your leagues two across, with the setup cards side by side under them. On a big monitor
  the page is wider and leagues go three across. Phones and tablets don't change.
- **Back keeps your place with Reduce Motion on.** With your device set to reduce motion, or in an older browser, going Back to the Scoreboard or
  the Dashboard put you at the top. Now you land at the league you tapped, or where you left the Dashboard.
- **"Sync and optimize" is the Dashboard's main button.** It's the old Sync all, which already redid every lineup after syncing, with a name that says
  so. "Optimize only" beside it is for when you've just uploaded new rankings.
- **One Share button on the Lineup tab,** in place of the two small icons: share or save the image, or copy the lineup as text. The trade and
  recap Export buttons now say Share too. They still give you the same image.
- **The main button on each screen stands out.** It's the green one; the others are now a soft tint of their color.
- **A cleaner look: lighter main cards, rounder buttons.** The card that matters most on each tab is a lighter navy, so it stands out from the ones
  around it, and the images you share match. Buttons and fields have rounder corners, and cards lose their shadows. Position names in red, blue
  and brown are a little lighter, so they're easier to read.
- **Option buttons, filters and switches are easier to read.** Choices such as Top available / Auto-Find / Check a list, Dynasty / In-Season
  and Week / Playoffs are one joined set of taller buttons, the picked one filled in soft green. The position you've picked on Scout, the
  Roster and a ranking set's list has a check. Switches are bigger, with a check when they're on.
- **One set of text sizes, as in Draft Strategist.** Lineup Strategist used 32 text sizes; now there are six on screen, and nothing is under
  11 pixels. Position badges, "proj", the Power Rankings table and the small print under scores gain the most. With your phone's text set very
  large, the pages no longer run off the side of the screen.
- **Labels in plain sentence case,** so "Sync All Leagues" is now "Sync all leagues". Tools such as the Trade Analyzer, Power Rankings and
  Final Window keep their names' capitals.
- **Upload Weekly rankings on the Dashboard.** A line under Sync all shows each Weekly set your leagues use, how many use it and its age.
  Upload one file there for all of them, as an update or as a new set for the new week. The league cards' Rankings chip now shows only when a
  league's rankings are from an earlier week or missing. Weekly rankings turn amber when a new week starts, not after 6 days.
- **Player searches show who's who.** Results have a photo, the team and a position badge, in the Trade Analyzer, the Simulator, Add Player and
  the Scoreboard's Find a player. The Trade Analyzer's and Simulator's fields also have a search icon and a button to clear them.
- **Questions name what they're about:** "Remove Fixture League?", not "Remove this league?".
- **The rankings preview and the league picker fill a phone's screen,** so most of your leagues show without scrolling.
- **A wrong Sleeper username or league ID says so right under the field** until you change it. It was a pop-up that covered the Sync button.
- **When Sleeper is down, a sync says so.** It used to say the league ID or username wasn't found.
- **Add player manually fits a phone:** the name has its own row, so the position and team aren't cut off.
- **Small text is easier to read.** Injury badges, the up and down chips, losses, DEF, the hints in empty fields and the position counts you haven't
  picked stand out more on the dark background. Colors keep their meanings. Rows that no longer count
  (finished players, free agents who are too late, Don't start) fade less. Arrows with nowhere to go (one league, the last week) are
  dimmed the same way everywhere.
- **Trade ideas for this season go by your In-Season rankings.** When you're Competing and still in it, an idea now has to be fair or better by
  your In-Season rankings, and your starters have to be worth more after it. Before, only your dynasty rankings had to call it fair, so it could
  offer a trade that hurt you this season. Each idea shows both numbers, and you choose Fair both ways (never lopsided against you long-term) or
  This season first. It also says when a league has no In-Season rankings.
- **Market values for your league's size.** FantasyCalc's values were always for a 12-team league, whatever yours was. They're now for
  your league's own size (8, 10, 12 or 14 teams, whichever is nearest), in the Trade Analyzer, Trade ideas, the Trade Finder, "Mkt" chips and
  Auto-Fetch ROS Rankings. Leagues you already have change at their next sync, and in those that aren't 12 teams the "Mkt" chips start
  counting again from that day. The line under a trade's verdict says which size: "Market values from FantasyCalc for 10 teams".
- **Trade ideas.** Open "Trade ideas" at the top of the Trade Analyzer for up to five offers in that league, each to a different
  team: what you'd give and get, why it helps you, and why it helps them. They're 1-for-1 or 2-for-1, fair by the market, and follow
  your plan: a better lineup this season if you're Competing and still in it, next season's if you're out of the playoffs, and future
  value if you're Rebuilding. Players you've locked or marked Don't start are left out, and it says so when trades are closed. Tap
  Open to see one in the Trade Analyzer. Nothing is sent to Sleeper.
- **Rankings uploads and image exports work offline.** The parts that read CSV and Excel files and draw the exported images now come
  from the site itself, not another company's server. The Excel reader is also a newer version with two security fixes.
- **What the dynasty market did since your rankings.** In dynasty and keeper leagues, a player whose FantasyCalc market rank has moved
  far since you saved your dynasty rankings gets a chip on the Roster tab and in the Trade Analyzer ("Mkt" with an arrow and how many
  spots), and a line above your roster names them. Tap a chip for from where to where. Only big moves show, and your rankings never
  change. Rankings you'd already saved count from the first time you open this version.
- **Lighter on your phone's data, and better offline.** The site re-checks its own files once a day instead of on every visit; updates
  still arrive right away. With no connection, a shared link opens the page it's for (a Lineup Strategist link used to open Draft Strategist), and the logos show.
- **One-time tips for new users.** The Lineup tab says how to swap two players, and Scout points at Auto-Find. Each shows until you tap
  Got it or do what it says. If you already have leagues, they stay off. Settings can show them again.
- **Your place is kept when a phone drops the page.** Phones, iPhones above all, often unload a page you've left in the background.
  Coming back then opened the tab you were on at its top; it now opens where you were. Reloading the Lineup tab on an
  iPhone no longer lands a little further down, either.
- **Send to another device.** In Settings, get a 12-character code, type it under Have a code? on your other phone or computer,
  check what's coming, and tap Replace. Send everything, or only your rankings, which leaves the other device's leagues and
  settings alone. The code works once and stops after an hour. Your data is locked with it first, so the site never holds a
  copy it can read. There's a link to copy too.
- **All your leagues beside the page, on a computer.** An All leagues button beside the league picker (or the L key) opens a
  panel with every league's record and status, on any tab but the Dashboard. Leagues that need you come first and say what for,
  and the button counts them. Click a league to switch to it on the tab you're on. In a wide window the panel stays open while
  you go through them; in a narrower one it opens over the page and closes when you pick.
- **The Guide's keyboard list is right again.** 4 is the Scoreboard, 5 is Scout and 6 is the Guide.
- **A new visitor starts with one card.** Type your Sleeper username, tap Find my leagues, then Use market rankings, then Open
  my lineup: three taps, with no scrolling. A league that isn't on Sleeper, restoring a backup and the Guide are links on it.
  Nothing changes if you already have a league.
- **Market rankings for every league at once, each in its own format.** From that card, a dynasty league gets dynasty values, plus
  redraft ones for this season's lineups, and a superflex or half-PPR league gets its own.
- **The Scoreboard and Scout have an Add my leagues button while they're empty.** It goes straight to the username field.
- **See your leagues' earlier seasons.** When a league was renewed on Sleeper, the Scoreboard has a year menu under the
  week's title, as far back as Sleeper goes. It shows that year's matchups, past lineups and MVP recaps, to look at only.
  Moving a league to its new season no longer hides last season.
- **Add leagues you've left to past seasons.** Add leagues you've left, in the Scoreboard's year menu, lists the other
  leagues Sleeper has for you. Check one and it shows in every year you were in it.
- **A league saved for two seasons can be one again.** After a sync the app asks once whether to keep one, on the new season,
  with your older copy's rankings, $ Paid and League style.
- **The Scoreboard works with only manual leagues.** It used to ask you to sync a Sleeper league. Now each manual league has
  Won / Lost / Tied there once the week's games are final, and the arrows step back to earlier weeks. The
  Dashboard's week line shows too, with how many results are left to enter.
- **Export Recap shows your manual leagues.** Their record sits beside the others and the last line counts them. As before, the
  image names none of your leagues. With only manual leagues you can export a recap too.
- **Suggested FAAB bids count every week of the season.** Opening the app in the preseason, or with a league already renewed for
  next year, could leave its first weeks' winning bids out of the suggestions all season.
- **The version at the bottom of the Dashboard is the real one.** It's the update your browser is running, it changes with
  every update, and both apps show the same number, starting at v3.0.0. It used to stay at v2.15.0.
- **Settings and market values say when they can't be saved.** With the browser's storage full, they looked saved until the next
  reload, as leagues and lineups once did.
- **A counted auto-sub shows on this week's lineup.** Once a starter with an auto-sub you named is ruled out, his row on the
  Lineup tab names the sub and shows the sub's points, as past weeks do, instead of his own 0.0. Before that, his row says
  who you named, "if he sits".
- **Share any team's roster.** Each team in Power Rankings (Roster tab) has a share icon that sends that team's roster as
  the same image or text as your own, fresh from Sleeper. Your ranks stay out unless you switch on Show my ranks.
- **Export Lineup works again when your weekly rankings include opponents.** With opponents like "vs CIN 8" on the rows, it
  always ended in "Export failed".
- **Every image is drawn right away and no longer gets stuck.** Share roster, Export Lineup, Export Trade and Export Recap could
  take many seconds on a phone with many leagues, and stay at "Capturing…" for good when a player photo didn't load or you
  tapped twice.
- **On a phone, Export Lineup, Export Trade and Export Recap open your share sheet.** Send the image straight to a chat, as with
  Share roster. Computers still save a file.
- **Export Lineup's image leaves out your own notes.** The "Next lock" countdown and "Bench in Sleeper" badges stay on the page.
- **A tip shows that names open.** The first time the Lineup tab has players, a small tip under the first name says you can tap
  it. It's gone for good after one tap.
- **A reminder to save a backup when your season is over.** Safari can delete a site's saved data if you don't open it for a
  while. Once you're out of the running in every league, the Dashboard offers Export Backup, once a season. The site now also
  asks your browser to keep its data, and the reminder stays away if the browser agrees.
- **A player's card shows his season.** His points in the last eight weeks as bars with his average, his season totals
  and position rank, his share of his team's targets, and All games with every game's line. Points are in your league's scoring every week, even from
  before he was on your team. The list of his last three games is gone, since All games has them.
- **You're told when your browser's storage is full.** If a change to your leagues, lineups or rankings doesn't fit, a
  message says it wasn't saved and what to delete to make room. A rankings upload that doesn't fit leaves your old
  rankings as they were. Before, only Sync All said anything.
- **Your first league leaves you on the next step.** After adding it, the Dashboard jumped to the bottom of the page. Now it goes
  to the top, where Setup Progress shows what to do next.
- **Setup Progress no longer says the Lineup tab needs Weekly rankings.** They're optional: without them, it uses your ROS
  rankings. The list now counts only the two steps you need, and goes away once they're done.
- **Manual leagues show projections.** The players you type in are matched to Sleeper by name, so each one now has his
  projected points on the Lineup tab instead of a dash, and his real points once his game is final. His team and position
  come from Sleeper too, so a trade doesn't leave him on his old team.
- **Set a manual league's scoring.** Three drop-downs in League Setup: receptions (Standard, Half PPR or PPR), TE premium and
  points for a passing touchdown. A manual league counts as PPR until you change it.
- **Projections follow each Sleeper league's own scoring.** Six-point passing touchdowns, TE premium and defense or kicker
  rules now count on the Lineup tab, waivers, the Scoreboard, the Simulator and playoff chances. Before, only the league's
  points per reception did.
- **A Sleeper draft sent from Draft Strategist arrives as its real league.** Add League in the banner syncs it from Sleeper:
  your whole roster, everyone else's, matchups and waivers. If the league is already here, it opens and syncs instead of
  adding a copy, and you can add one whose draft is still going. Mock and manual drafts still become manual leagues. The
  banner also fits phones now.
- **Tap a player's name for his card.** Anywhere in the app: his game this week with his projection or box score, his injury
  and depth chart spot, your ranks and FantasyCalc's, his last three games, and where he stands in each of your leagues.
  From it you can lock him, shop him, trade for him or check him on waivers. It replaces the two sheets a Lineup row
  opened; his points there open the card too.
- **Fixes for iPhones.** Coming back to the Dashboard, or from a lineup to the Scoreboard, keeps your place on the page, and so does reloading it.
  Tapping the Scoreboard's player search selects the last name, so typing replaces it. The rankings preview opens at the top.
- **Win your league and the Scoreboard celebrates.** Once your title game is final, a banner at the top names every league
  you won.
- **A few hidden surprises.**
- **The Dashboard names your next playoff round without waiting for Sleeper's bracket.** Once the app moves to the new
  week, a league you just won shows Semifinal or Final, and one you lost shows its place game or Season over. Before, there
  was no tag until Sleeper updated its bracket, hours later. Leagues you can still win come first; the ones where you missed
  the playoffs go below them.
- **A seven-team playoff no longer says you're out when you still play for 5th.** After a first-round loss, your playoff
  picture said Out until Sleeper updated its bracket.
- **A place game's tag says "For 5th", not "5th place".** The old wording read as if you'd already finished there.
- **Your playoff picture says how your round went as soon as its games are Final.** It used to show the round you'd just
  played until Sleeper updated its bracket, often a day later. Now your line says you won the Quarterfinal, went out in the
  Semifinal or are the Champion, with your next opponent to be decided until Sleeper names one.
- **"Season over" waits until your season is over.** After a playoff round's last game, the Dashboard and the Lineup tab said
  Season over, and hid Optimize and your to-dos, in every league you'd played in, even ones you'd won, until Sleeper updated
  its bracket. Now they stay as they are until Sleeper says who won.
- **Seven-team playoffs: a losers' game no longer reads "Semifinal".** If you lost in round 1 of a seven-team bracket, your
  round 2 game now says it's for 5th place, on the Scoreboard, the Dashboard and Your playoff picture.
- **The Scoreboard remembers the week while you check lineups.** Step back to an earlier week, open a league's lineup, and
  the Scoreboard is still on that week when you return, so you can go through every league without stepping back each
  time. You come back to the league you tapped, not the top of the page. Opening any other tab returns it to this week.
- **The Scoreboard's first view button names the week on screen.** It kept saying this week while you looked at an
  earlier one.
- **The auto-sub tip stays off past weeks' lineups.** It could cover an earlier week's read-only lineup.
- **A restore can't leave you with half your data.** If a backup doesn't fit in the browser's storage, Restore now puts
  everything back as it was and says so. It also writes only this app's data, and turns away a file with none in it.
- **Teams you co-manage sync from Sleeper.** Add League said "Could not find your team in this league", and Import All
  added the league with an empty roster. Your co-managed team is now yours everywhere in the app; sync the league again
  to fill it in.
- **Import All and single-league syncs are much faster.** Import All took about 10 seconds with 20 leagues on a phone-like
  connection and now takes about 2; adding or syncing one league went from 0.6 seconds to 0.2.
- **A mistyped Sleeper username is named in the error:** `No Sleeper user named "fantasy guru".` It used to show a code
  error.
- **Optimize says what's missing.** With no league, or a league with no players, tapping Optimize did nothing; now it says
  what to do first.
- **The welcome lists tick what's done.** On the Roster and Lineup tabs of a league with no players, the steps you've
  finished are ticked, as in Setup Progress, and step 1 reads "Sync or create a league". New Set Name also has space above it.
- **Slot boxes show their whole number.** In Active League Requirements the numbers were cut in half in a narrow computer window. They're
  centered now, without the small up and down arrows (the arrow keys still work).
- **The page stays put on a computer.** The header and cards no longer move about 15px sideways between a tab that scrolls
  and one that doesn't.
- **Every projection opens a player's earlier games.** On the Lineup tab you could tap a player's points only once his
  game had started. Now every starter's and bench player's number opens his sheet: before his game it shows his kickoff
  and projection above his last three games, and it says when he's on a bye, has no team or has no earlier games.
  On a phone, tapping his name opens it too: the stats now sit above his lock buttons and badges, in one sheet.
  (Players typed into a manual league have no Sleeper stats, so theirs still don't open.)
- **Auto-sub choices no longer miss bench players.** A player on your bench here could be missing from a starter's
  auto-sub list when the app still had him starting in Sleeper. He's now listed, unless his game had already begun.
- **Far fewer requests to Sleeper in playoff weeks.** With many leagues in their playoffs, the Dashboard asked Sleeper for
  the same playoff brackets over and over while the first answers were still on their way: thousands of requests in half
  a minute with 19 leagues, which slowed everything else loading. Each league's brackets are now asked for once.
- **After Monday night, an open page moves on to next week.** If you kept Lineup Strategist open through the week's
  last game, Optimize and Best Available went on using the finished week's projections until a reload. Now, once every
  game is Final and Sleeper has moved to the next week, your next tap switches the page and a message says so. The
  Scoreboard keeps showing the week that ended. If Sleeper's projections for the week aren't in yet, the Lineup tab and
  Best Available say so.
- **A new week starts with a fresh lineup.** Last week's lineup used to stay until you tapped Optimize, synced or
  uploaded rankings. Now each league's lineup is optimized again when the NFL week changes, and the heading says which
  week it's for ("Optimal Lineup · Week 16").
- **With nobody ranked at a position, the higher projection starts.** When your rankings left out every player you
  have at QB, RB, WR, TE, K or DEF (a Weekly set that stops short, say), the optimizer started whoever came first on
  your roster, even a backup projected for half the points. It now starts the one Sleeper projects higher, as FLEX
  already did; a ranked player still starts over an unranked one. Its "start X instead?" suggestions and Best
  Available follow the same rule.
- **The Simulator no longer leaves out a starter who has played.** When Sleeper's player list still had someone as Out
  after his game (Mike Evans, 15.6 points in week 16), the Simulator dropped him, so that side was short a player and
  the chance was off (87% where the Dashboard said 50%). Anyone whose game has started now counts at his real points.
  If a side's points so far still don't match Sleeper's, a line under the chance says so and names who wasn't counted.
- **Players whose game just kicked off no longer read "Final" on 0 points.** For the first few minutes after a listed
  kickoff, Sleeper's scores can still say the game hasn't started; the Simulator showed those players as Final with
  their 0 points, and the win chances (Simulator, Scoreboard, playoff odds) counted them as done. They now count as
  in progress, with the whole game still to play.

- **Sunday night to Tuesday, the Lineup tab's playoff note follows this week.** Coming off a playoff bye, this week's
  game gets its rankings upload and Optimize back right away instead of on Wednesday, and if last week's loss ended your
  season, the to-dos for this week go away at once.
- **The Lineup tab's matchup strip knows playoff weeks.** It shows the round (Semifinal, Final), Consolation or a
  place game beside your opponent, as the Scoreboard's tiles do, and in a league where you're on a playoff bye or your
  season is over it says so instead of disappearing. That league's Lineup tab also stops asking for this week's
  rankings, Optimize and lineup fixes, with one line saying your lineup doesn't count this week.
- **The Playoffs view counts only games that could win the title.** A 3rd- or 5th-place game is no longer counted as a
  playoff week, so a semifinal loss ends your Playoffs there. The Guide now explains Your playoff picture.
- **Next year's rookie picks stay until your rookie draft.** From March 1 the Trade Analyzer, "To make it fair", the
  pick picker and the Power Rankings' Future column jumped to the year after, so 2027's picks vanished in the weeks
  they trade most. A Sleeper league now keeps its season's picks until Sleeper says that season's draft is done; with
  no Sleeper league to ask, the switch waits until September 1.
- **A league renewed on Sleeper carries over.** Renewing gives the league a new id on Sleeper, and the app kept syncing
  last season's, so offseason trades, rosters and picks stopped updating, and Import All for the new season would have
  added each league a second time. Once a season is complete, a sync now finds the renewed leagues and asks in one
  window (each league checked) whether to move them. Move selected moves your saved league to the new season, with its
  rankings sets, $ Paid, League style and place in your list; Not now asks again on a later sync. Last season's weeks
  aren't viewable after a move.

- **The season recaps open as soon as week 14 is Final.** The Scoreboard's Regular season and Playoffs buttons now
  appear once Monday night's game ends, instead of waiting for Sleeper to move to week 15 on Wednesday.
- **Your playoff picture.** The Scoreboard's Playoffs view now opens with one line per league: whether you made the
  playoffs, your seed, a bye or your first-round opponent, and through the playoffs the round you're in and who's next,
  or how it ended (Champion, 3rd place, Out). Leagues you missed share one line. Until the first playoff kickoff, the
  Dashboard's Scoreboard line has a Playoff picture tag that opens it.
- **Playoff weeks on the Scoreboard.** From a league's first playoff week, each matchup says which round of the title
  run it is (Quarterfinal, Semifinal, Final), and those come first. Consolation and place games (3rd, 5th) sit
  below, dimmed, under their own headings, each with its own record beside the week's Playoffs record; the Final Window
  follows only the games that can still win something. Leagues where you're on a bye or your season is
  over are named under the tiles instead of "No matchup this week", the median line is gone (Sleeper plays none in the
  playoffs), and Who to root for leaves out bye and season-over leagues and counts a consolation game half.
- **Playoff weeks on the Dashboard.** Each league card shows its playoff round, Consolation, Bye or Season over. Leagues
  that can still win the title come first, then consolation games, byes and finished seasons (Edit keeps your own
  order). A league where you're on a bye or out lists no lineup to-dos and doesn't count in "lineups need you". A
  season that's over shows only its chip, folded, without the Rankings and Lineup warnings or Best available.
- **Kickoff times and game states now come from Sleeper only.** Kickoff order, the kickoff badges, Early Games,
  auto-lock and the Simulator's players mid-game read Sleeper's scores; ESPN's unofficial scoreboard is no longer used.
  Nothing looks different. If Sleeper's scores can't be read, kickoff times are unknown for that visit (the app keeps
  the last ones it saved), as it did when ESPN's couldn't be read.
- **A W-L record for manual leagues.** Once a week is Final, the Scoreboard shows each manual league with Won / Lost /
  Tied; one tap enters the result, and tapping it again clears it. Any week can be entered or fixed in the new Results
  grid on the Dashboard (under League type). The record then shows where a Sleeper league's does: the league's card,
  the Roster tab, the Scoreboard's Record and its splits, and the Competing suggestion. Playoff weeks (from week 15
  unless you pick another) don't count. The record on a manual league's card (or "Enter results" before there is one)
  and "Past weeks" on its Scoreboard tile both open the grid. Manual leagues can now be marked $ Paid too.
- **Share your whole roster.** The Roster tab has a Share roster button: your players grouped by position, with each
  one's team, bye week and injury, and taxi and IR marked. Share it as an image (straight to your phone's share sheet,
  or saved on a computer) or as text for a group chat. "Show my ranks" adds your own position ranks and tiers; it's off
  unless you turn it on. Both name the league and its format, and carry My Lineup Strategist's name and link.
- **See a past week's lineup.** On the Scoreboard, a tile for an earlier week now opens that league's lineup as it was
  that week: the starters and bench Sleeper had, each player's points and box score, the result, and "Week 6 · final"
  with a way back to this week, plus the best score your roster could have put up and how much was left on the bench.
  On the Lineup tab, "‹ Last week" in the corner of your matchup gets there too, and ‹ › step a week at a time. Nothing
  there can be changed, and an auto-sub you named counts as it does on the Scoreboard.
- **More of your lineup on the first screen.** The top of the Lineup tab is tighter: the folded Weekly Rankings card is
  one line ("Weekly Rankings · Week 14 · Updated today"), Lineup settings open from a gear beside "Optimal Lineup",
  "Matches Sleeper" sits in the "Nothing needs you" bar instead of a line of its own (on a line under its title), and on phones Copy and PNG are
  icons beside a wider Optimize. On a phone the first starter moves up about 100px.
- **A player's range in the Simulator is where 2 weeks in 3 land.** The range beside each starter (and in Look Up a
  Specific Player) is now the middle two-thirds of the weeks the Simulator plays for him, instead of his average plus
  and minus his spread. Most numbers move by under a point: a 15-point WR with a 6-point spread reads 9.31–20.57
  instead of 9–21. For a player whose game is on, the low end never goes under his points so far. The "i" says so.
- **Tap anywhere on a league's header to open it.** On the Dashboard, the empty space beside a league's name and
  its second line now switches to that league again, not just the words themselves; on a mouse the area tints as you
  point at it. The fold chevron, the Competing / Rebuilding badge and Edit mode's buttons still do their own thing.
- **Who to drop: a player your rankings leave out comes first.** On the Roster tab's Drop 1/2/3 and in Auto-Find's Whole Roster, an unranked player on your team is now offered before the ranked players at his position, not tied with the deepest of them. Among unranked players a Weekly breakout, then trending adds, then a dynasty rookie keep him longer.
- **A page left open picks up the new NFL week.** When you come back to Lineup Strategist after it was hidden for an hour
  or more (a tab left open over Monday night, a phone locked for a day) and Sleeper has moved to a new week, it switches as
  a reload would: the week, kickoffs, byes and locks, and the starter alert plans from the new week's games. Nothing changes if it's still the same
  week. If you're in the middle of a trade or a Simulator run, it waits until you're done. The starter alerts line no longer asks you to reload for next week.

- **Moving between the three pages fades instead of flashing.** Going from Lineup Strategist to Draft Strategist or
  T-Score, or back (the menu, the logos, Back), now fades the old page out and the new one in with a small rise, at the
  same speed as a tab change, and the new page already shows your league and its Dashboard. In Chrome the new page
  appears about half a second after the tap. Browsers that can't do it (older Safari and Firefox) load the page as
  before; with Reduce Motion nothing moves.

- **Questionable starters count at 71% in the Simulator.** A starter listed Questionable now plays in 71% of simulated
  weeks (else he scores 0), and a Doubtful one in 7% (the share of players with those listings on the final injury
  report who played, 2016-2025), until his game starts or Sleeper drops his projection. Before, Questionable counted as
  certain to play and Doubtful was left out. The chance reads lower, truer, from Wednesday to Sunday morning; the results
  say "1 Questionable player counted at 71%" under it and tag the player's row (Q 71%, explained in the Guide's badge
  list). The bench and waiver suggestions weigh them the same way, and This week's chances on the Dashboard and the playoff chances count them too. Out and IR stay left out.
- **Clinch Watch.** In the last two weeks of the regular season, a new Scoreboard section lists each league where a
  playoff spot (or, once that's safe, the bye) is still open: what has to happen, one line per result ("Lose: you're in if
  Gridiron Gang loses."), with any points-for gaps on one line, your chance if you win and if you lose, and up to two other games to root for
  with their live scores. In the last week it's worked out from the records, with points for named when it breaks a tie,
  and leagues with a median game get three branches (win both, split, lose both), with a rival's whole week named when
  it decides yours ("Split: yours if SHARKBOY doesn't win both").
  Settled leagues fold into one line. The Dashboard's league card gets a short line that opens it, a Final Window
  matchup that decides a race gets a chip and a line, and when a week ends a pop-up sums up where you stand across your
  leagues.
- **Team names.** Every team is now called by its Sleeper team name, falling back to the manager's name when there
  isn't one: the Scoreboard, the Playoff Picture, Clinch Watch, trades, draft picks and who has a player (each league
  after its next sync), as the Draft Strategist's draft board already did.

- **Late-week chances allow for one big game.** Each player's simulated score now has room for a breakout week (and
  still for a dud) instead of a symmetric bell curve. On Sunday evening and Monday night, when one or two players are
  left, the Simulator, This week's chances, the Final Window and the playoff chances no longer read 99.9% when a single
  big game can still flip a matchup. Boom/Bust and "bench beats starter" use the same curve, so those percentages move a
  few points (fewer busts for solid starters, a little more boom for low projections). Chances before kickoff barely
  change.
- **A starter with no game history now counts in the Simulator.** A rookie, a call-up or a player back from a lost season used to be left out (counted as 0 points) in the Matchup Simulator and in This week's chances; now he counts at Sleeper's projection with a wide range, as the Final Window already did. The "excluded from the simulation" note names only players with neither history nor a projection, and bench and waiver comparisons include them too.
- **The Guide has a table of contents.** A list of its sections at the top, each tapping to its section (focus moves to
  its heading), and a "Back to contents" link after each section (on a phone the list shows six rows, with "Show all" for the rest; on a tablet it is two columns). On a computer the list stays beside the Guide and marks the
  section you're reading. A section has its own address (for example `#guide-scout-trade-analyzer`), so you can share it
  or come back to it with Back, and "What do these mean?" opens the Guide at the badge legend by the same address.
- **A Settings section in the Guide.** It lists what's on the Settings page (Lineup, Paid Leagues, Competing or
  Rebuilding, Notifications, FAAB Bids, MVP / LVP Lines, Backup & Restore); the badge legend is now section 14.
- **"About this project" fills its box.** Its lines now run to the box's edge instead of breaking early (both apps).
- **A gap between the Guide's paragraphs.** The second paragraph of a Guide section sat flush against the first.
- **Shorter tooltips, with bullets where they list things.** The "i" tooltips on the Dashboard, Scout, Roster, Lineup
  and Scoreboard are shorter: one line saying what it is, then up to four bullets (or a couple of sentences when it's
  one idea). The longest (the Waiver Wire Assistant, League Command Center and Scoreboard ones) end with "More in the
  Guide", which opens the matching Guide step; the details they used to carry (trending, upgrades, Best available)
  now live there. No fact changed.

- **A progress bar for long syncs.** Sync All Leagues, Import All My Leagues and the Matchup Simulator show a thin
  green bar that fills as each league (or the simulation) finishes, under the button or the "Simulating matchups…"
  line. Until the count is known (while the player list downloads), a short segment slides along it. The count stays
  in the label. Other waits show a small shape that changes form as it turns, in place of the spinning arrow, and only
  after 0.2 seconds, so quick actions don't flash; it keeps turning while the page is busy. With Reduce Motion the
  shape holds still and the bar doesn't animate. Screen readers hear the progress ("1 of 2 leagues") on the button too.
- **Import All My Leagues keeps its icon.** After an import the button came back without its people icon.

- **Season and Playoffs MVPs and LVPs.** From week 15, the Scoreboard has Week, Regular season and Playoffs choices (and, once the championship week is over, Full season: the regular season plus your playoff games; weeks 12 to 14 say when they open) under its
  title. Season adds up weeks 1 to the end of each league's regular season; Playoffs, the weeks you were still alive in
  each league's winners' bracket (out in round 1 is one week; a first-round bye isn't a game), marked Provisional until
  your last bracket game is final. Players are ranked by points added: his points above a typical start at his position,
  summed over every league and week you started him, so it measures how much he moved your results. MVPs added points and
  boomed in a quarter of the weeks; LVPs lost points and busted in a quarter; Rock Steady is the steady player (points added
  without the boom weeks, started in half the weeks, almost never a bust); Boom or bust is a player who did both a lot
  (a quarter of the weeks each, within 2:1; not in the Playoffs, which are too short). The top names each and the biggest
  boom; each row says "Boomed in 8 of 11 started weeks, across 2 leagues" and tapping shows the weeks in each league.
  MVPs and LVPs sit side by side on a wide screen and show five rows, then ten more at a time. Benchings that cost you a
  game and Decisive starts (the starter who won you a game) are listed, the regular season adds Steals of your drafts and Fell short (what each pick cost in his own position against where he finished), and Export Recap saves the view as an image.

- **The Dashboard remembers where you were.** Coming back to it from another tab returns you to the same spot instead
  of the top. If you switched league while away, or switch with the header's arrows while on it, the new league's card
  scrolls into view when it's off screen, only as far as needed to show it.
- **Switching leagues is instant again, and quick taps count.** The page no longer fades out and back in: the new
  league's content shows at once on every tab, and only the league's name rolls up in the header (on the Dashboard,
  the green edge moves to the new league's card). Tapping the ‹ › arrows quickly to flip through leagues now moves one
  league per tap; before, a tap during the fade was lost. With many leagues a switch is also about twice as fast.
- **The Final Window's optimal stat lines.** Each open matchup's card now says, in football terms and in that league's
  own scoring, the full-game line that flips it for each live player, with everyone else at his projection. Each
  player's name line says what he must do ("Derrick Henry needs", "Lamar Jackson keep him under"); under it, the row
  for his projected TDs ("with 1 TD  **71 rush yds**"), or the nearest row he can still turn it in. Tap his name for no TD,
  1 and 2 TDs. Mid-game, his name line says what he has so far ("3 rec 40 yds so far") and the row says "full game". Three players show per card,
  the rest behind "Show all". Lines go up to twice a player's projection; past that they read "out of reach". When a
  player has a stat line it replaces the points What if… table, and the points sentence shrinks to "Down 6.0 now · up 2.3
  at projection · 2 to play" ("Down 2.0 now and at projection" when they match). When every player in a card swings the same number of your matchups, one line says so
  ("Every player here swings all 3 of your live matchups"; once for the section when every card agrees, with "Each line has everyone else at his projection"); otherwise each
  gets a "swings 2 W" chip. A receiver's yards and TDs count
  for his QB when both are in the matchup. Kickers and defenses are in points ("**2.3 pts** (no FG; 2 XPs are fine)", "**5.5 pts** (1 FG and 2 XPs at most)"). Players who
  swing nothing share one line. If the live stats don't load, the lines are in points, a note under "What each matchup
  needs" says so, and the tables stay. Leagues now keep
  their scoring settings when synced, so sync once for custom scoring.
- **The Final Window on Sunday night.** Best Ball leagues and leagues with no opponent no longer keep it off: it shows
  for Sunday night whenever nobody in your counted head-to-head matchups plays Monday.

- **Manual leagues can be Keeper or Dynasty.** A league you added by hand used to count as redraft. The Setup tab now has
  a **League type** choice (Redraft, Keeper, Dynasty). Keeper and Dynasty give it the second rankings slot, In-Season,
  beside the ROS one, and the Competing / Rebuilding labels; a Keeper league also shows League style, as a Sleeper keeper
  league does. The Roster tab's ROS card says what the league counts as, with a link to the choice. Back to Redraft hides the
  In-Season slot but keeps its set, so switching again brings it back. Draft picks in trades still need a Sleeper league. A Sleeper league's type still comes from Sleeper.

- **Auto-subs count on the Scoreboard.** Sleeper swaps in the auto-sub you set when your starter is inactive, but the
  scores it shares don't show the swap, so the Scoreboard counted your inactive starter's 0 and could show a loss you'd
  won. In a league with auto-subs on, a starter with an injury tag (or one who didn't play) now has a short **Auto-sub**
  list in the sheet that opens from his points on the Lineup tab (on a phone, also in his details, the button after his
  name), before his game too: pick the same player you set in
  Sleeper. The Scoreboard counts him once your starter is ruled out or his game ends without him, with **AUTO-SUB** after
  the league's name, and the Roster tab's playoff picture counts him too. A one-time tip says where. Before kickoff, "This
  lineup needs you" reminds you to set an auto-sub in Sleeper for a starter who may sit (Questionable, or an injured one
  you kept in). Your opponents' auto-subs can't be counted: Sleeper doesn't share them.

- **A small, polite ask once a season.** After the second week you've seen go Final (the third from 2027), from week 4
  to the end of your season, a card under the Scoreboard's recap says "Week 9 is final. Glad it helped." (or "On to next
  week.") with Support on Ko-fi, Share with your league, Maybe later and I already chipped in. It shows once a season,
  never while the week is Provisional, never from 3 hours before a kickoff of one of your starters until that game is
  over, and never for a past week. Maybe later (or the ×) keeps it away for 30 days; I already chipped in, for good on
  this device. One thank-you follows your championship week. It's a card in the page, never a pop-up. The Guide's
  "About this project" says so; Backup carries the answer and Factory Reset clears it.
- **Exported files have one name pattern.** Export Lineup saves `<league>_Week_9_Lineup_MLS.png`, Export Trade
  `<league>_Week_9_Trade_MLS.png`, the Scoreboard's image `Week_9_Recap_MLS.png` and the backup
  `MLS_Backup_2026_12_01.json`: letters, digits and underscores only. Restore still accepts backups saved under the old names.
- **Export Trade credits FantasyCalc.** When the image shows market values fetched from FantasyCalc, "Market values:
  FantasyCalc" sits at its foot.
- **"To make it fair" rows are two lines on a phone.** A long name such as "Rhamondre Stevenson" stays whole on the
  first line; "Fair · 2% their way", the value and Add share the second.

- **Players' stat lines.** A short box score in football terms: "22/31, 268 yds, 2 TD, 1 INT · 4 rush, 18 yds" for a QB,
  "7 rec, 94 yds, 1 TD (9 tgt)" for a pass catcher, field goals and extra points for a kicker, takeaways and points allowed
  for a defense. On the Scoreboard's Player rows it sits under the points. On the Lineup tab, tap a player's points (a small
  arrow marks them) to open his stat sheet: his points beside this week's box score (with when it was loaded and, until his game is final, a Refresh of its own), then his last three games played, with his points
  in that league's own scoring. They update with the Scoreboard's Refresh while games are on and are final once the
  games end. Nothing before a player's game, and nothing if Sleeper's stats don't load. The same line in every league.

- **Don't start.** Keep a player on your bench this week without locking everyone who'd start in his place. Press and hold a
  player's photo (on a computer, right-click his lock) to mark him; a toast names who takes his slot and has an Undo. The first time you lock someone, the toast adds a one-time tip about it. A tap on the lock still just locks
  or unlocks, and the Lineup details sheet has Lock, Don't start and Let him start as buttons. The optimizer, Optimize All, the Dashboard's to-dos and Sleeper changes, the Waiver Wire's checks and Best
  Available, the swap suggestions and the Matchup Simulator's bench picks all leave him out, and his slot goes to the next
  best. His bench row is muted with a DON'T START badge and a crossed circle; tap it to let him start. Marks clear when a new NFL week starts,
  with the locks, and a player who leaves your roster loses his. Locking him ends the mark, and marking him ends the lock.

- **"I'm competing this year" is easier to find.** A dynasty or keeper league's Competing / Rebuilding switch is now also
  under **Edit** on its Dashboard card (beside "$ Paid") and in a new **Competing or Rebuilding** section of the
  Settings page (a fold, with one switch per league). On the Roster tab, the badge at the top of the Power Rankings strip now shows your
  plan, Competing or Rebuilding, in the Dashboard's colours; tap it to jump to the switch (the Contender / Retool / Rebuild
  label stays in the Your Team card, beside the suggestion; redraft leagues keep theirs in the strip). The "$ Paid"
  switch is also on the Settings page, in a new **Paid Leagues** fold. All of them are the same setting: Power Rankings and the Scoreboard follow without a reload.

- **Your record and plan on each league's card.** On the Dashboard, each Sleeper league's card shows your record and
  place on its second line ("7–3 · 2nd of 12", or your seed in a league with divisions, "Out of playoffs (8th)" below
  the line), as of your last sync. A dynasty or keeper league also ends that line with **Competing** or **Rebuilding**, from your
  "I'm competing this year" switch; tap it to change it on the Roster tab. The card's format is shortened ("Dyn SF ½ PPR TEP", no TEP number; hold it for the full
  text, or see the Roster tab). Nothing shows for a manual league or before
  anyone has played.
- **A shorter Dashboard and Scout.** Once you have a league, **Add/Sync League** and **Active League Requirements**
  are one line each (the requirements line shows the league's slots); tap one to open it, and it stays as you leave it.
  With no league they are open, as before. The two cards that only said where a feature moved (the Global Injury
  Auditor and Positional Power Rankings) are gone; the Guide says where both are. Scout's "Sleeper Sync Required" note
  now shows only while no Sleeper league is synced.

- **A Settings page.** Advanced Settings moved off the Dashboard to a new **Settings** page in the menu, below the
  Guide and T-Score. Show Player Headshots, Lineup, Notifications, FAAB Bids and Backup & Restore sit open under headings; the
  long MVP / LVP Lines form and the Danger Zone stay folded. The Dashboard is shorter. **Add Player Manually** stays
  on the Dashboard, at the foot of Active League Requirements, and shows only while a manual league is open (a Sleeper
  league's players come from Sleeper, and a sync replaces them). A starter alert's card also has an **Alert settings**
  link that opens the Notifications section there. On computers Settings is also at the foot of the side rail. With
  nothing added yet, the Dashboard offers **Import Backup** for anyone who already has a backup file. FAAB Bids is
  always on the page, greyed out and saying why until a league uses FAAB, and the MVP / LVP Lines and Danger Zone
  folds say what they do without opening.

- **Tabs and buttons are counted.** The visitor counter now also notes which tabs and main buttons are tapped (just the
  name, never your leagues), so the tools people use can be told apart from the ones they don't. The Guide's Visitor Counts line says so.
- **Who should I drop?** On the Roster tab, your three most droppable players carry a "Drop 1", "Drop 2" or "Drop 3"
  badge. Tap one for why, in plain words ("Your 7th WR, so he won't start for you; ranked outside the league's starting
  WRs; your WR room is the league's best"), the facts behind it, your top five drops, and a **Find his replacement**
  button that opens Auto-Find at his position. It weighs your ROS rankings most (this week's rank a quarter of that; a starter on bye is judged by ROS),
  then your depth and Power Rankings place at the position, and upside: Sleeper trending adds, tier, and age in
  dynasty. Players on IR, on the taxi squad or locked by you are never suggested, and the sheet names them (grouped by
  reason). A player with no NFL team says so first. A rookie keeps some upside (more in
  dynasty), a player far better in this week's rankings than ROS isn't treated as a drop, dynasty leagues read your
  In-Season rankings, and Best Ball leagues say "his points rarely count". "Find his replacement" scrolls straight to the results.
  Auto-Find's Whole Roster lens now picks its drop candidate the same way ("Drop first at WR", or "If you need a spot
  at TE" when the pick is a starter or having a big week), with the same sentence under it, and counts Out players
  again (judged by ROS, so an Out star is never the drop).
- **The suggested FAAB bid reads in dollars.** Every amount in the bid chip and its pop-out now has a $ (Bid $13–$21,
  of your $63 left), so a bid can't be mistaken for a rank or a percent. The pop-out's sentences are shorter, and the
  teams with more FAAB left are a short list.
- **Playoff chances.** In the last weeks of the regular season (five or fewer left), each Sleeper league's chance to
  make the playoffs, get a first-round bye and win the title, from 10,000 runs of the weeks left and the bracket with
  Sleeper's projections: on the Dashboard's league card ("Playoffs 72% · Bye 18% · Title 9%"; a folded card leaves it
  out once you're eliminated), beside your record on the Roster tab, and for every team in a Playoff picture table
  under Power Rankings, in seeding order with a dashed playoff line. Green when you're favored, red when not; "Clinched" and
  "Eliminated" once the records make it certain. Divisions and the league median count. Shows after your next sync.
  Calibrated on real results: a team that keeps beating (or missing) its projections is allowed for, so long shots
  aren't written off too soon. Once the week's games start, its scores so far count, and the chances move with them.
  The card shows Bye and Title only when they're 1% or more. The bracket follows each league's own rules: re-seeding
  after every round, and two-week rounds or a two-week final. In a league with divisions, a ★ marks each division's
  leader, and the note under the table explains the star and the league's bracket rules. "Playoffs 72%" beside your
  record on the Roster tab takes you to the table. On a slow phone the chances show within about two seconds of the
  Dashboard. A week that's over counts at once, even before Sleeper updates the records on Tuesday.
- **Auto-Find no longer picks a star on bye as the player to drop.** With Rank By set to Weekly, a rostered player
  missing from the weekly rankings (on bye, or not ranked this week) is now judged by his ROS rank when the league has
  ROS rankings, and the drop-candidate line says why ("On bye: ranked by ROS"). Without ROS rankings it works as before
  and notes that he's on bye.
- **The median and guillotine places never read past last.** During live games a league could show "Median: L (13th of
  12)" (or "3rd of 2 alive" on a guillotine line): your own score was counted as a team above you when it had two
  decimals, as Best Ball scores often do. Your place is now among the other teams, so last is "12th of 12", and a
  guillotine line's margin is against the next team up.
- **The Dashboard knows which games have started as soon as it opens.** A starter ruled Out after his game kicked off
  (Sleeper has locked him in, so there's nothing to do) no longer reads "1 to fix" on the first Dashboard after opening
  the app until you Sync All. The week's kickoff times are kept from your last visit, and the Dashboard redraws when
  the latest ones arrive.
- **Dashboard cards fold and move quicker.** Folding a league card (or Fold all) settles in 0.3 seconds instead of 0.5,
  and a tap right after it no longer goes unanswered.
- **Sync All uses a fraction of the data, and doesn't wait on each league in turn.** Your leagues are fetched side by
  side instead of one after another, your Sleeper account is looked up once instead of once per league, and last week's
  waiver moves once a visit. Sleeper's 15 MB player list (where injury news comes from) is only downloaded again when
  Sleeper has changed it, and it's unpacked in the background, so the screen no longer freezes for a moment. A Sync All
  you tap always checks Sleeper for the latest injury news; the starter alert's background check reuses a copy under
  10 minutes old (Sleeper itself updates that list every 10 minutes). On a phone network with 20 leagues a sync takes
  about 4 seconds and, when the player list hasn't changed, about 0.1 MB instead of 2.3 MB.
- **A toast never covers a newer one.** One that waited for a dialog to close could come out after, and over, a later
  message (the summary of a sync for a trade, for example).
- **Much faster on phones with many leagues.** Opening the Dashboard took over 3 seconds with 20 leagues, and Sync All
  over a minute on a phone, since the waiver chips (Free agent / On waivers) arrived; both are back to a fraction of a
  second and a few seconds. Sync All also no longer redraws every tab for each league it syncs: it draws once, at the
  end. The starter alert's background check, which runs a sync before each kickoff window, is just as quick now.
- **Motion follows Material 3 Expressive.** Everything that moves now uses Material's own motion: things that move
  (a chevron turning, a switch's handle, a pressed button's corners, the phone tab slide) settle with a slight spring,
  and fades and colour changes are quicker and smooth. Tab and league fades on wider screens take 300 ms instead of
  half a second, and the tab bar's marker moves in 200 ms. With Reduce Motion nothing moves, and the sync spinner fades
  softly instead of turning.
- **Toasts behave like Material 3's snackbar.** They sit centred at the bottom of the page (clear of the rail on a
  computer, above the tab bar on a phone), grow up into place instead of bouncing in, and never cover an open dialog:
  one that arrives while a dialog is open waits until it closes. A message stays longer the longer it is (4 to 8
  seconds), and an error stays until you close it with ✕.
- **A bolder keyboard focus ring.** The green ring around whatever has keyboard focus is 3px, Material 3's size, on
  every page (text fields keep their 2px outline).
- **Easier reading on wide screens.** The Guide is a centred column about 70 characters wide, and long explanations
  (the setup steps) stop at that width instead of running across the whole window.
- **Tablets and narrow windows (600 to 839 pixels wide)** show the app's name and a league picker of normal width in the
  header, with comfortable margins, instead of the phone header stretched across the screen; a window exactly 600
  pixels wide gets one layout instead of a mix of two.
- **Bye Crunch: a heads-up two weeks ahead.** When byes in one of the next 2 weeks leave a starting spot nobody on your
  roster can fill, the league's Dashboard card and the Lineup tab's box show one line per week, "Bye Crunch · Week 13: 2
  starters short". Tap it to see each position ("RB: 1 short · 3 of 4 on bye") with a Find button that opens Top
  Available on that position, and a bullet per player, including anyone Out or on IR now (assumed still out). A FLEX
  line lists only players not already named above it. Kickers and defenses aren't checked. It's a note, not counted in
  "N lineups need you". Its Find opens Top Available for that week: players on bye then are left out (Show all brings
  them back), and Starts, which is about this week, is hidden. **Got it** hides a week's note for that league. It's on
  unless you turn it off, in the Lineup tab's Lineup settings or in the Dashboard's Advanced Settings (Lineup).
- **Early Games' "Fill in from the schedule" is in Advanced Settings too** (Lineup), beside Bye Crunch, so it's found from
  the Dashboard as well as the Early Games card.
- **Tuesday's waiver checks use next week's byes.** Once the week's games are over, Best available, Auto-Find and Check
  a List ask about next week, and now that includes its byes: a free agent on bye next week isn't an upgrade, and
  Auto-Find says "On bye next week".
- **Early Games fills itself in.** Each week the Lineup tab's Early Games list picks up every team playing before
  Sunday 1:00 PM Eastern (Thursday, Friday, Saturday and the international morning games), so the EARLY badges and the
  Dashboard's EARLY chip appear on their own. The card lists the teams by kickoff, in your time, then the ones you
  added.
  You can still add a team or remove one for that week (with Put back), and the list clears when a new NFL week starts,
  so last Thursday's teams no longer stay picked. Turn off "Fill in from the schedule" on the card to pick the teams
  yourself.
- **Early-game swaps in "This lineup needs you".** The Early Game Reminder banner is gone. When an early player sits in
  a FLEX-type slot and a later player at his position could take it, the box above your lineup gets one line, "Early
  games: 1 swap on Sleeper", that opens to the swap ("Swap Justin Jefferson (FLEX, Sun 6:30 AM) with Ja'Marr Chase (WR,
  Sun 10:00 AM)"). In a synced league it reads your Sleeper lineup as of your last sync, so it catches what still needs
  changing there. Got it hides it for the week. The Dashboard's league card names the swap too, so one look covers
  every league. It's a suggestion, so it doesn't add to the lineups that need you. While one is waiting on Sleeper the
  lineup says "Same starters as your Sleeper lineup" rather than "Matches". A player's EARLY badge goes once his game
  starts, as on the Dashboard.

- **No flash when you tap on a phone.** The grey-blue box the phone's browser drew over whatever you tapped is gone. A
  tap still answers with the app's own light tint while your finger is down, and now things that open something
  without being a button answer the same way: every fold (Recent Sync Logs, Notifications, Danger Zone, Lineup
  settings, Best available, the rankings changes), the ROS and Weekly rankings cards' headers, Auto-Find's sections,
  the "Try My Draft Strategist" banner and the menu's links. Links inside a sentence don't.

- **A suggested FAAB bid, if you want one.** Turn on **FAAB Bids** in the Dashboard's Advanced Settings (it's off, and
  shows only if you have a FAAB league), and choose **Conservative** (a lower bid, usually enough when no other team
  wants him) or **Aggressive** (for a player who'd start for you, a higher bid that wins more often when other teams
  bid too). The first time Auto-Find or Check a List finds a player on waivers in a FAAB league, a toast offers it,
  with a **Turn on** button. In Sleeper FAAB leagues, a player on waivers then shows a bid range such as **Bid 13–21
  (of your 63 left)**: on the Dashboard's Best available for an upgrade, and on Auto-Find's cards and Check a List's
  free agents. It comes from the league's winning bids this season at his position, those for players ranked near him
  today and recent ones counting most; it's higher when he'd start for you or fill an empty spot, lower (a stash) when
  he wouldn't, it weighs what you have left against the league's average and, outside dynasty, the weeks left, and its
  top end is kept to about twice the bottom. With too few bids at his position it's a rough guess from every bid,
  shown greyed as **≈ Bid 2–5**. Tap it for a sheet that names the player and league and says what it's based on, what
  the two ends mean, how often others bid at his position (and what the winner paid then), what raised or lowered it,
  and who has the most left. What you and the other teams have left is read fresh from Sleeper on each visit, not from
  your last sync. Nothing shows until the league has a winning bid this season.
- **Phone lineup rows show less at once.** On a phone, a player's slot (or, on the Roster tab, position) badge sits on
  the bottom edge of his photo, so his name gets more of the row. A Lineup row shows his slot, photo, name, position,
  team, rank, kickoff and opponent, points and swap, plus what needs you (injury, bye, the IR slot, Bench or Starting
  in Sleeper, EARLY). LOCKED, TAXI and the rank-change chip wait behind a tap on his name ("+2" says how many); the tap
  opens a sheet listing every badge on his row with what it means for him ("Questionable on Sleeper.", "Kicks off
  Thursday at 8:15 PM.") and the Guide's explanation, and a Lock button. Tap his photo or slot badge to
  lock or unlock him: a small padlock on the photo is green when you locked him and blue once his game has started.
  Swap is a bigger target, and while you swap it turns into an ✕ in the same place. Starter rows are about 78px tall
  instead of 95 to 125. Tablets, computers and the exported lineup image are unchanged. The Guide's badge list explains
  the padlock and the "+2".
- **Swapping and locking, on every screen size.** While you swap, "Tap another player's ⇄ to swap with …" is a bar at
  the bottom of the screen with a Cancel button (bottom left on tablets and computers, clear of the swap buttons), so you
  see it even when you start from the bench, instead of a line above the lineup. The row you tap no longer jumps when "Unlock All" appears above the lineup, and with a keyboard, focus stays on the
  button you used instead of going back to the top of the page. A row whose game has
  started (auto-locked) has a blue edge like its padlock; one you locked stays green. Export Lineup made during a swap no longer shows the swapping row's highlight.

- **Tooltips follow Material 3.** On a computer a tooltip you hovered stays 1.5 seconds after the mouse moves off, so
  you can finish reading it; opening another one, a click or Escape closes it at once. Tooltips have rounder corners,
  a little more room at the sides, a solid background and a softer shadow.
- **No empty space under short pages.** A closed tooltip (the (i) notes and badge explanations) no longer takes room
  on the page, so a short page ends where its content does: before kickoff the Scoreboard on a computer lost about
  116px of blank space at the bottom. Tooltips look and open as before.
- **Free agent or waivers.** In Sleeper leagues, every player on the Dashboard's Best available, Auto-Find's cards and
  Check a List's free agents now says **FA** (add him now, until his game starts) or **W** (on waivers: dropped in the
  last day or two, cut in a guillotine league, his game has started, or it's a waiver day in that league's Custom
  Daily Waivers). Tap it for when the claim runs, in your time zone ("On waivers until Wed 12 AM (FAAB). His game has
  started."). On Weekly, an upgrade who's on waivers and plays before the claim runs is greyed with "too late for this
  week", no longer counts toward the card's "1 upgrade" (the card reads "No upgrade this week · 1 too late"), and the
  next free agent at his position is checked instead; players who can't play for you this week drop off the line.
  Auto-Find and Check a List agree: such a player reads **Too Late** instead of Would Start. An upgrade on waivers
  says until when on its own line ("over Derrick Henry RB8 · waivers until about Thu 10 PM"). Manual leagues show
  neither chip, and no chip shows while the week's kickoff times haven't loaded. A league synced before this change
  gets the chips at its next sync.
- **Tuesday's upgrades are next week's.** Once the week's last game is over, the Dashboard's Weekly upgrades and
  Auto-Find's Would Start stop treating every player as already played, so on Tuesday, when you set waiver claims, the
  card shows the upgrade ("1 upgrade · over Derrick Henry RB8 · waivers until Wed 3 AM") instead of "No upgrade this
  week". One line says "Everyone who played this week is on waivers until Wed 3 AM" instead of a W on each of them,
  and a line left empty because everyone else has played says so (it used to say they were all rostered).
- **More room on phones, and nothing boxed inside a card.** Inside a card, rows (lineup, roster, waiver results, league
  cards) are plain list rows with a divider instead of boxes in the box; folded sections, toggle rows and the "needs
  you" boxes are a lighter shade with no border. The colours that mean something stay as a 3px edge: the league card's
  amber "needs you" and green "active", the locked and swapping lineup rows, a waiver pick marked Start, the Danger
  Zone. On a phone every section runs to the screen's edges with 16px margins (an 8px band between sections), so a
  lineup row gets 343px of the 375 instead of 319, and the Lineup and Roster tabs are about 230 to 260px shorter.
  Tablets and computers keep their cards. Export Lineup, Export Trade and Export Recap now draw the same image on a
  phone as on a computer, in the site's current look. Advanced Settings is one list with dividers instead of separate
  strips, and the Danger Zone's red edge is a straight stripe. On phones Setup Progress runs to the screen's edges like a
  section; banners and the matchup strip keep their frame. A locked or swapping lineup row's content now lines up with the rows around it
  (its coloured edge sits outside the content), and rows show a clearer tone under the mouse. The Matchup Simulator's
  results and the Trade Analyzer's "To make it fair" and "Power Rankings after the trade" are a lighter shade instead of
  boxes in the card, and the trade verdict is a green, red or blue tint without a frame (Export Trade too).

- **A chance to win is red when you're not favored.** On the Scoreboard's league tiles, Still in play, the Final
  Window and the Lineup tab's matchup line, "74% to win" stays green and "26% to win" is now red. Before, every chance
  was green, so a 3% long shot on a losing matchup read like good news.
- **The Final Window, on the Scoreboard.** When the week is down to its last night games (Sunday night, or Monday's one
  or two games) and every player still to play in your matchups is in them, a section above League Scoreboard shows
  what rides on them: matchups at stake, expected wins, and a row of bars for how many of them you win (0 up to a clean
  sweep), each the share of runs that ended that way. One simulation covers every matchup at once, so a player in
  several of them moves them all together.
  - What each matchup needs, in points ("Down 2.0. Your Justin Jefferson needs 2.0+ more than their Harrison
    Butker"), with a win-chance bar, and a What if… table when two players decide it (open on the first matchup): what
    one needs if the other goes quiet, hits his projection or has a big night. Five matchups, then Show all; a name
    opens its lineup.
  - Settled matchups share one line; with one matchup at stake, or none, one line replaces the tiles. Games under way
    read "live", and "as of 9:12 PM" says how fresh the scores are.
  - While it's open: League Scoreboard and Player Scoreboard start folded to one line each (a tap opens them; your own
    folds are kept for the rest of the week), Still in play points to it, the league tiles, Still in play and the
    Lineup tab use its chance to win so each matchup has one number, and the Dashboard's week line says "Final Window:
    2 at stake".
  - Inspired by FF Historian (ffhistorian.com), credited in the Guide and on one line with Sleepy under the Scoreboard.

- **When you last synced, on the Dashboard.** Under Sync All Leagues and Optimize All Lineups, a line now says when
  you last synced your Sleeper leagues: "Last synced 9:42 AM", "yesterday 8:15 PM", "Sun 8:15 PM" or "Nov 9". It turns
  amber once that's over a day ago, or when a kickoff is less than 3 hours away and you haven't synced since 6 AM that
  day, so before Optimize All you can tell whether the injury news is fresh. A league whose last sync failed is named
  after it in red. Manual and Draft Strategist hand-off leagues don't count; with no synced Sleeper league there's no
  line.
- **A link in a sentence opens only from its own words.** Links inside running text (the Scoreboard's and the Guide's
  Sleepy credit, "Don't count this device" in the Guide) no longer take taps a little above and below them, so one
  can't take a tap meant for a link on the line above. Buttons and links that stand on their own keep their larger tap
  area.
- **2-QB leagues: the QBs follow kickoff order.** With FLEX Kickoff Optimization on, a league with two QB slots
  (no superflex) now shows the QB whose game kicks off first in the top QB slot, as the RB and WR slots already do.
  Who starts doesn't change, and it never shows as a change to set on Sleeper. Superflex and 1-QB lineups are as
  before.
- **A league sync no longer takes you back to that league.** If you tapped "Sync Sleeper Waivers & Trades" and switched
  to another league before it finished, the app went back to the synced league while the header still named the one
  you'd picked, so the Lineup and Roster tabs could show one league's players under the other's name. Now the synced
  league is saved and you stay where you are; its summary names the league.
- **What a trade did to your Power Rankings.** On the Roster tab of a Sleeper league, a box under the Positional Power
  Rankings table shows your newest trade this season (a drop-down picks an earlier one): a sentence on your starting
  lineup ("Your starting lineup went 6th → 3rd of 12 and got stronger (96% → 108% of league average)"), then each
  team's ranks that moved, right before → right after the trade (Start, Ovr, QB, RB, WR, TE and, in dynasty and keeper
  leagues, Future; green better, red worse; the other team's line muted), then who got whom. It uses today's rankings
  and leaves out moves made after the trade, so the numbers are what the Trade Analyzer showed for it beforehand. The
  strip's link mentions the box ("See the full breakdown and your last trade below"). If you've traded since the
  league's last sync, opening the Roster tab syncs the league by itself, once, as the "Sync Sleeper Waivers & Trades"
  button does (its spinner, the lineup re-optimized, and a summary saying why: "Synced for your trade on Sep 8: Added:
  …"). Nothing shows in a manual league, in a league where you
  haven't traded, or when Sleeper doesn't answer.

- **Starter alerts before kickoff (off until you turn them on).** Under Advanced Settings, a new **Notifications** section (its title says On or
  Off) holds **Starter Alerts**; once on, it shows when the next check is. It sends an
  alert before each kickoff window (Thursday, Sunday 1:00, the late games, Sunday and Monday night) when a starter in
  the lineup you set on Sleeper is Out, Doubtful or on IR, is on bye or has no game, or when a starting slot is empty.
  Questionable doesn't count, and a player you locked in here is left out. Choose how long before kickoff, from 15
  minutes to 2 hours (1 hour to start; inactives come out 90 minutes before kickoff). Just before each check the app
  runs Sync All by itself, for the latest injury news and your Sleeper lineups. Each problem is named once a week. The
  alert can also name leagues whose Weekly rankings are over 6 days old (a second switch, on to start). It works while
  /lineup/ is open on a computer, even in a background tab; the notification carries Lineup Strategist's icon, and
  tapping it brings that tab forward. If you're already
  looking at the page, you get only the card below, not a system notification too. Every alert shows on the page as a card, with what to fix and a button to the Dashboard. It waits while you're in another tab and
  goes 12 seconds after you're back in the browser (longer while your mouse is on it), so it's there when you return;
  its problems are listed under each league's name. The Guide (Lineups that need you) explains it. If notifications are blocked, or the browser has none (an iPhone or iPad tab), the card is
  the alert, and the name on your browser tab flashes "(1) Starter alert" while you're in another tab. **Send a test
  alert** shows a sample in 5 seconds, so you can check that alerts reach you before game day.
- **Trade Analyzer: the same draft pick twice, and market values by themselves.** A draft pick can now be on a side
  more than once: add "2027 1st" again and it shows as "2027 1st (2)", with its own token, its own row and its own
  value in the verdict; each row says whether that team holds that many. Players still can't repeat. **Analyze Trade
  now fetches FantasyCalc's market values by itself** when none are loaded for the league or they're more than three
  hours old, so the market verdict is there without a trip to Trade Finder. Turn it off with **Auto-fetch market
  values** under Value settings. A market file you uploaded is never replaced. If the values can't load (no
  connection), the trade is still analyzed by your rankings and a line says so. A trade with a draft pick that has
  no value now says **Incomplete** instead of giving a verdict that leaves the pick out. Trade Finder's **Find Trade Targets**
  fetches them the same way. Its market file, format and Fetch Market Value are now folded under
  **Market source**, so the card opens on the filters and the button. Values from a file (or fetched before this version) aren't refreshed by themselves: once
  they're a day old, the line under the verdicts says so and points to Fetch Market Value. **Each league keeps its own market
  values**, fetched for its format (redraft or dynasty, 1QB or Superflex, PPR, TE premium, league size): switching
  leagues brings that league's values back, in the Trade Analyzer and Trade Finder, instead of a warning that they
  were fetched for another format.
- **Player Scoreboard: players by kickoff, and a way to find one.** While games are left, Root for, Against you and
  Both sides list players by kickoff, the earliest game first, so Thursday night's players are on top until that game
  ends. A small label ("Thu 8:15 PM · Live") starts each kickoff time; inside one, the players that matter most come
  first, as before. Players whose games are over fold into an "N finished" line at the bottom of each box (tap to open).
  A past week keeps its order. A new **Find a player** field above the boxes searches this week's starters, yours and
  your opponents': pick one and his row appears right under the field with his leagues open (which box, which leagues,
  his points and the win chance in each). Escape or ✕ clears it. Enter takes the top suggestion. Every player search on the site now
  shows "WR · DAL" with a space before the team.
- **Every chevron turns as its section opens, at the Dashboard's speed.** The Dashboard's league cards and the
  Scoreboard's folds already did; now the Lineup tab's "This lineup needs you" box and the next-lock line, the
  rankings cards, the Waiver Wire's position groups, Best Available, the Sleeper differences and "What
  changed?" turn the same way (some used to turn faster, some jumped). The folds that showed a small triangle (Add Player
  Manually, MVP / LVP Lines, Backup & Restore, Danger Zone, Recent Sync Logs, Edit Manual SoS Grid, Lineup settings,
  Value settings, Auto-Fetch's Settings, the upload preview's "Why?" and the Trade Analyzer's "Their team") show the
  site's chevron instead, which turns as well. With Reduce Motion on, they switch without moving.

- **Players you lock still follow kickoff order.** With FLEX Kickoff Optimization on, a player you locked is placed by
  his game time like everyone else: a locked Monday-night WR now takes FLEX instead of staying in a WR slot while FLEX
  holds a 1 pm game. He still starts. A player whose game has started stays where Sleeper has him, locked or not.
- **A lineup you still have to set on Sleeper needs you.** When your rankings now prefer another starter, that league
  counts as needing you, and the words say what kind of attention each needs: "3 lineups need you · 1 to fix · 2 to set
  on Sleeper" on the Dashboard (it read "2 lineups to set on Sleeper" as a separate, quieter count, or "Nothing needs you
  before kickoff" when a league also had notes). Each league card says "Needs you", with "1 to fix" or "1 to set" in
  amber and its changes as "Set on Sleeper: Start … · Bench …", and the Lineup tab's box reads "This lineup needs you:
  set it on Sleeper" instead of "Nothing needs you before kickoff". Optimize All and Sync All say the same ("Optimized 5
  lineups · 3 need you · 1 to fix · 2 to set on Sleeper"). A change involving a player whose game has started still
  never counts, and Best Ball leagues never need you.
- **See a ranking set you uploaded.** A **View players** link under each set's drop-down (the Roster
  tab's ROS and In-Season pickers, the Lineup tab's Weekly picker) opens the set: its name, the date it was saved,
  and every player with his rank, NFL team, position and position rank, and his SoS badge (in a Weekly set with
  opponents, an **Opp** column instead: this week's opponent and how tough the matchup is), with who has him in this
  league (your players' rank in a blue chip; pick **Other teams** to see whose team each of the rest is on) and a labelled line where
  each tier starts. A weekly sheet
  of separate lists (QB, RB, WR, TE, K, DEF and FLEX columns) shows each list on its own, FLEX first; a single ranked
  list shows All. Search by name or team; one row of chips picks the position or list, a second (Everyone, Yours, Free
  agents, Other teams, counted within the list on screen) narrows it, so RB plus Free agents is the best available RBs. Names that didn't match a Sleeper
  player are flagged, listed with **Show** on the one-line notice, and can be corrected with **Fix name**, which says as you type
  whether the new spelling matches and saves it into the set. A drop-down inside switches to any other saved set without
  changing which one a league uses. Full height on phones, a panel from the right on computers; Escape, Back and ✕
  close it.
- **Shared links show a picture and the right title.** A link to Lineup Strategist sent in a group chat, or posted on
  Facebook, Slack, Discord or X, now previews with the Lineup Strategist logo and a line about it, under the title "My
  Lineup Strategist" (it used to show a cropped app icon, and some apps took it for the Draft Strategist page). Opening a
  link shared with the Share button counts once as a shared visit, and `?ref=share` is taken out of the address bar.
- **Support on Ko-fi, and Share this site.** Ko-fi's image badge is gone (it loaded from Ko-fi's server and was named
  after another service); in its place is a green **Support on Ko-fi** button at the foot of the menu and of the
  Dashboard. On a computer, a small cup at the right end of the header does the same. The Guide now has a short
  "About this project" note, and **Share this site** in the menu (and "Share with your league" in the Guide and at the
  Dashboard's foot) opens your phone's share sheet, or copies the link where there isn't one. Taps on these buttons are
  counted (only the tap and where); the Guide's Visitor Counts line says so.
- **Market values now come through the site, and TE Premium works.** Fetch Market Value (Trade Finder) and Auto-Fetch
  ROS Rankings used to ask FantasyCalc from your browser; they now get one copy the site keeps for everyone and
  refreshes at most every three hours, as FantasyCalc's terms ask (it's also a much smaller download). The TE Premium
  switch never changed anything, because FantasyCalc ignored the setting the app sent; with it on, values now use
  FantasyCalc's TE premium, so TEs rank higher. League sizes FantasyCalc doesn't offer use the nearest one (16 teams as
  14). The Trade Analyzer's line under the verdicts now says "Market values from FantasyCalc" with a link, and Auto-Fetch
  ROS Rankings shows "Powered by FantasyCalc" like Trade Finder.
- **"What do these mean?" opens the badge legend over the tab you're on, so you keep your place.** On the Lineup,
  Roster and Scout tabs it used to switch to the Guide. Now the legend slides in from the right on a computer, or up
  from the bottom on a phone (half height; drag the handle up for more, swipe it down or tap outside to close),
  scrolled to the badges of the card you came from. Escape and Back close it too, and "Open the Guide" at its foot
  still takes you to the Guide.

- **"Updated today" means today where you are, and the time is shown.** Every "Updated / Synced … ago" label counted
  24-hour periods, so Weekly rankings uploaded at 9 PM said "today" until 9 PM the next day. They now count calendar
  days in your time zone, and the "likely stale" warnings go by the same days. A card's status line gives the time
  ("Updated today at 9:12 AM", "Updated 3 days ago (Tue, Nov 3 at 9:49 PM)"), so you can tell a Sunday-morning
  re-upload from the first one; the short label in a card's header and a league card's sync note show the full date
  and time when you hover over them. So do market values, SoS, and the Trade tab's market line.
- **Your standing on the Roster tab, and a shorter record line.** Beside your record: your place in the league, and
  in a league with divisions your place in your division and your playoff seed instead (division winners take the top
  seeds, then the best of the rest, as Sleeper seeds them), or "Out of playoffs" below the line: "6–2 · 2nd in Troop
  269 · 4th seed of 6 · PF 5th (1152.4) · PA 10th (1027.8)". Places go by record, then points for, then points
  against. Points for and against are now PF and PA, and stay together when the line wraps on a phone. Shows after
  the league's next sync.
- **Easier to tap, clearer to tab, and every tap answers.** Small buttons keep their look but take a tap anywhere in a
  48px square around them (Material 3's size): the "i" icons, the toast's close button, the league arrows, the
  Dashboard's fold buttons and links, the Scoreboard's Refresh. Pressing a button now shades it a little and tightens its corners
  while your finger is down, instead of shrinking it; hovering with a mouse shades it too, instead of lifting it.
  Tabbing with a keyboard shows the same green ring with a small gap on every control, and a text field you're typing
  in gets a green outline instead of a faint glow. (The Lineup row's swap and lock come with the phone row redesign.)
- **This week's matchup on the Lineup tab.** When your Weekly rankings file has a matchup rank (Matchup, Opp Rank or
  OPRK, or "WR Matchup" in a side-by-side file; 1 = easiest, 32 = hardest), the opponent after each player's kickoff
  time is shown in color with the rank, such as "@ MIN 32": green for an easy matchup, red for a tough one. Tap it for
  what it means ("one of the toughest matchups for QBs"). Auto-Find's cards show it too when Rank By is Weekly, for the
  free agent and for your player he's measured against. It
  shows only while those Weekly rankings are this week's. If your file ranks 1 = hardest, turn on "My matchup files
  rank 1 = hardest" in Lineup settings. It's separate from the Roster tab's SoS switch, so the two sources can rank
  opposite ways (if you had that one on, matchups start flipped too).
- **Lineup settings.** FLEX Kickoff Optimization moved into a folded "Lineup settings" section under the Optimize
  button, with the matchup switch when your Weekly rankings have matchup ranks. Both are toggles, and so is the
  Roster tab's "My SoS files rank 1 = hardest".
- **Fixed: a Weekly rankings file could overwrite your season strength of schedule.** A Weekly file with a Matchup
  (or SoS, Schedule or ROS) column replaced the Roster tab's season SoS with that one week's numbers. Weekly files no
  longer change season SoS; SoS files, ROS rankings files and the manual grid still do.
- **Fixed: "Something went wrong loading the app" after the last update.** During a deploy, a phone could be handed
  the home page in place of a new file, keep it for hours, and show the full-screen error banner on every load until
  its cache was cleared. The app no longer keeps a page where a script or stylesheet belongs, and the optional visitor
  counter can never raise that banner.
- **A "Page not found" page.** A mistyped or old address now says so, with links to Draft Strategist, Lineup
  Strategist and T-Score, instead of quietly showing Draft Strategist.
- **Visitor counts, without cookies.** The site now counts how many people use each page with Umami (umami.is), so
  the owner can tell real visitors from bots. No cookies and nothing that identifies you: the page opened, the site
  that linked to it, the browser, device type, screen size, language and rough location. Your leagues, rankings and
  Sleeper username are never sent. The Guide's "Backup, Restore & Reset" step says so, and its **Don't count this
  device** link stops counting this browser or installed app (it then reads "Count this device again").
- **Who to root for, across your leagues.** The Scoreboard is now two halves you can fold (remembered): League
  Scoreboard, the matchups as before, and Player Scoreboard, which opens with Who to root for and then MVPs & LVPs. Who
  to root for lists every starter in your Sleeper matchups this week. On top are the players in 2 or more of them: Root
  for (yours, never against you), Against you, and Both sides ("3 of 4 yours": in 4 of your matchups, yours in 3; tap him for your
  stake, how much of his weight is in your leagues, which orders each group). 75% or more of a player's leagues yours
  puts him in Root for, 25% or less in Against you. While games are left, the groups show only players still to play,
  and one whose every matchup is already decided is dimmed at the bottom. Leagues are weighted: a paid league counts 1.5 times, a close matchup more than a lopsided one, and a player more the bigger his share of his side's
  points still to come. Below that, every starter by kickoff window, yours beside theirs, with finished games folded into
  one line. Tap a player to see which leagues are on each side. Earlier weeks show final points. The idea came from
  Sleepy (sleepy-football.vercel.app), credited in the Guide and under the Scoreboard.
- **Show less on the Scoreboard.** Every "Show all N" (Still in play, MVPs, LVPs, Who to root for) turns into "Show
  less" once opened, to fold the list back.
- **Long tooltips fit the screen.** A long tooltip, like the Scoreboard's (i), opens wider (up to the screen's width) so
  you can read all of it; if it still doesn't fit, it scrolls inside.
- **A tidier Scoreboard.** MVPs & LVPs no longer repeat the Provisional / Final pill the header already shows, and the
  hint about marking paid leagues no longer splits "$ Paid" across two lines on phones.
- **Look back at earlier weeks on the Scoreboard.** Arrows beside the title (‹ Week 7 Recap ›) step back a week at a
  time, down to week 1, and forward again to this week. An earlier week shows its own matchups, scores and MVPs & LVPs,
  and reads Final. "Back to week N" beside the title returns in one tap, and so does leaving the Scoreboard; the
  Dashboard's line and the Lineup tab's matchup stay on this week throughout. While a week loads, the last one stays
  on screen, dimmed, instead of the card shrinking and growing back. An earlier week shows results only: its tiles and
  biggest win / worst loss don't open a lineup (the Lineup tab is this week's). On Tuesday, while the recap is still on
  last week, › also shows next week's matchups.
- **Competing / Rebuilding in the Scoreboard's record.** Beside Redraft / Dynasty, your dynasty and keeper leagues are
  split by the Roster tab's "I'm competing this year" switch (off counts as Rebuilding; both halves always show, 0–0
  included), in the record line and in
  Export Recap's image. The switch now shows in every dynasty and keeper league so each one can be set, and its line
  says what it means there ("On: Competing on the Scoreboard. Off: Rebuilding.").
- **Replace Set without scrolling.** In the rankings upload preview, the middle scrolls (one scroll: the "Also use
  this set in" list no longer scrolls on its own inside it), and Cancel and Replace Set stay at the bottom of the
  window, so on a phone with many leagues you no longer scroll the whole list to reach them. Lines above the buttons
  and under the title show while there's more to scroll. The league picker, confirm and rename windows work the same
  way, and they fit above the phone's keyboard and toolbars.
- **The upload preview reads in order of importance.** What saving does (the red "Replaces…" box, or "Saves as a new
  set") comes right under the player count. The "Position ranks will be derived" note is one line, with the full
  explanation behind "Why?". The buttons fit on one line on a phone ("Save Set" instead of "Looks Good, Save It"), and
  on a computer the preview and the league picker are wider.
- **The ROS and Weekly rankings cards.** With "+ Create New Set" picked, a line says the league keeps its current set
  until your next upload saves the new one. On a phone, Rename is just its pencil, so the set's name has room in the
  drop-down. Auto-Fetch's four settings are folded behind one line naming them ("Settings FantasyCalc · Redraft · 1QB
  · Full PPR"); tap it to change them.
- **The red box counts every league a replace changes.** Replacing a rankings set now also counts the dynasty and
  keeper leagues using it as In-Season rankings, which change too: "Used by 4 leagues, and as In-Season rankings in 2
  dynasty leagues." A dynasty set says so ("Used as dynasty rankings in 3 dynasty leagues"), and a group with a keeper
  league says "dynasty or keeper". Auto-Fetch's Replace confirm says the same.
- **The "Also use this set in" list says when a dynasty league already uses the set as In-Season rankings**
  ("In-Season already · dynasty: Dynasty SF"), so checking it, which makes the set its dynasty rankings too, isn't a
  surprise.
- **A navigation rail on computers.** On a window 840px or wider, the five tabs sit in a column at the left edge (icons
  with their names underneath) instead of a bar along the bottom, and the green bar beside the active tab slides up and
  down. The menu button moves to the top of the rail; it opens the full menu (every tab by name, then the Guide,
  T-Score and Draft Strategist under "More") over the page, with the tab you're on marked. On tablets (600 to 839px)
  the bottom bar shows each icon beside its name. Phones keep the bottom bar as before.
- **The tab bar and menu follow Material 3 more closely.** Slightly larger tab icons with more room around them,
  and a slightly slimmer bottom bar on phones; the active tab's icon no longer lifts. The bar and the rail
  now use the header's darker navy. The menu uses the tabs' short names (Roster, Lineup, Scout, Guide, T-Score), with roomier rows. On a computer the expanded menu grows smoothly
  out of the rail, its icons staying where they were, and the page behind it dims gradually instead of all at once. With the menu open, the browser's Back button closes it instead of
  leaving the tab. The arrow keys move between tabs in the bar, the rail and the menu (Home and End jump to the ends).
  With larger text the rail's names break onto a second line instead of being cut off.

- **Trade Analyzer: the players come right under the verdict**, with To make it fair and Power Rankings after the trade
  below them under "More analysis". On a phone the players used to sit over a screen below the verdict.
- **Lineup rows on phones give names more room**: the projection, swap and lock buttons stack in a narrow column on the
  right, so names like "Rhamondre Stevenson (11)" stay on one line.
- **Leagues that start two QBs read "2QB"** in their format label (it said "1QB"; only a superflex slot counted).
  Re-sync a league to update its label.
- **Power Rankings after the trade reads shorter** in every league: Lineup, Rooms and Future as short labeled lines
  instead of sentences, with which rankings were used under "How this is worked out".
- **Dynasty leagues: now and long-term side by side.** In a dynasty or keeper league with In-Season rankings, the
  Trade Analyzer gives each player two values ("Dyn", with "Now" for In-Season under it) and two verdict tiles, **Now**
  (In-Season) and **Long-term** (dynasty), side by side on wider screens and stacked on phones, with Market Consensus as
  one line under them. A **Value by: Dynasty | In-Season** switch under "More analysis" picks the set To make it fair
  and Power Rankings' Ovr and position rooms read (In-Season to start when "I'm competing" is on, with a line saying so);
  Power Rankings after the trade pairs the In-Season value with your lineup, and Export Trade shows both. On the Roster
  tab each player shows both position ranks in one badge ("In-Season WR22 | Dyn WR40"; tap or hover it for the
  overall ranks), a **Sort by: Dynasty |
  In-Season** switch picks the order (remembered per league), and a chip marks players your two sets rank 12 or more
  spots apart: **Now > long-term** (sell-high) or **Long-term > now** (buy-low or hold). A player one set leaves out
  counts as far below it, so a startable player missing from the other set gets the chip too. A dynasty or keeper
  league with no In-Season rankings says so on the Roster tab and in the Trade Analyzer, with a **Use it here** for
  the set your redraft leagues use, and a button to the In-Season picker. In a superflex league whose In-Season set
  looks like a 1QB list, QBs keep their In-Season order but are valued at your dynasty rankings' superflex QB prices
  (Power Rankings' Start, the trade's Now values, To make it fair), with a note saying so. A superflex league whose
  own rankings look 1QB (a redraft league's ROS set, say) gets a note in trades with a QB and under Power Rankings,
  with a way to change them and a switch, **Price QBs by Market Consensus (superflex)**, that keeps your QB order but
  uses the market's superflex QB prices in that league (it waits for superflex market values of the league's type). Redraft leagues are unchanged.
- **The Scout tab follows a league switch made there.** Switching between a redraft and a dynasty league on the Scout
  tab left the Waiver Wire's Rank By on the old league's choices (ROS Rank, or Dynasty and In-Season Rank) until you
  left the tab and came back. Market Disconnect's report is also re-run for the new league, so who rosters each player
  is that league's.
- **A warning when market values don't match the league.** Market values are one set, from your last fetch. When the
  league you're in plays a different format (redraft or dynasty, 1QB or Superflex, PPR, TE premium), the Market
  Consensus line and the Trade Analyzer say so, for example "Fetched for redraft; this league is dynasty."
- **The Week Recap lasts through Tuesday.** Sleeper moves to the next week as soon as Monday night's game ends, and the
  Scoreboard, the Dashboard's line and the Lineup tab's strip went with it, so last week's recap was gone within an hour.
  They now follow the week Sleeper's own app shows, which changes on Wednesday when waivers run. Lineups, projections
  and kickoffs still move to the new week right away.
- **MVPs and LVPs on the Scoreboard.** Under the league tiles, a section that opens with a tap lists the players who won
  and lost your week across your Sleeper leagues, from your weekly recap: MVPs (at or above their position's Boom line
  in at least one league) and LVPs (under the Bust line once their game is final), each with how many of your leagues
  own him ("26% (5)"), his points as a range, and how often you started him. Then one line each for started zeros,
  dead weight on your benches, players whose games aren't final yet, and your benched booms, each with what it cost where a starter you could
  have swapped in scored far less (outside Best Ball). With one league, the tables leave out Own and Started.
  Provisional until the week's last game is final. An MVP has to have boomed in a league where you started him, and
  Started shows the share of the leagues that own him where he started ("67% (4)"); a boom only on your bench gets its
  own line. An LVP has to have busted in a league where you started him (bench zeros are dead weight), and Boomed counts
  the leagues where you started him and he boomed. What the columns mean is in the (i) beside MVPs. In Best Ball, Started is the lineup Best Ball would pick from the points so far, since Sleeper sets it after
  the games. Injured players aren't counted as dead weight. The section and "Still in play" fold with a tap, and their
  arrows turn like the Dashboard's.
- **One fair Boom / Bust line.** A player is now judged once for the week, on his half-PPR points from Sleeper's stats,
  the same in every league, so full PPR, TE premium or 6-point passing TDs no longer make a line easier to reach in some
  leagues. The MVP and LVP tables show that number beside each league's own points, and MVP / LVP Lines in Advanced
  Settings can switch it to Full PPR or Standard.
- **Best Ball scores that count.** During the week Sleeper shows a Best Ball team's score as the lineup it was left
  with, though the best lineup is what will count. The Scoreboard now scores both sides of a Best Ball matchup by the
  lineup Best Ball would pick from the points so far (after the league's next sync).
- **Biggest win and worst loss.** Under the Scoreboard's record, with two or more leagues, the week's biggest win and
  worst loss among the matchups already settled, each opening that league's lineup.
- **No empty splits.** The record's Paid / Free and Redraft / Dynasty groups leave out a kind you have no league of
  (no more "Dynasty 0–0" without a dynasty league).
- **Share your week.** Export Recap at the bottom of the Scoreboard saves one summary image for a group chat, however
  many leagues you're in: your record and splits and the top three MVPs and LVPs, without naming your leagues.
- **Your own Boom / Bust lines.** Advanced Settings on the Dashboard has "MVP / LVP Lines" (QB 24 / 12, RB 20 / 7,
  WR 20 / 7.5, TE 15 / 5.5 to start), with Reset. They're only for the Scoreboard's MVPs and LVPs.
- **The Matchup Simulator during games.** A player whose game is still being played used to count as finished on the
  points he had so far (a receiver on 3 in the first quarter counted as 3), so win chances during games were badly
  off. He now counts as his points so far plus his usual output for the part of the game that's left (from the
  quarter and clock), and as a fixed score once his game is final. On the Lineup tab, his range reads "(3 so far)".
- **The Matchup Simulator leaves out players on a bye.** Sleeper gives them no projection, so they counted at their
  season average: a lineup with Josh Allen on Buffalo's bye got about 27 points he couldn't score. They're now left
  out like a player listed Out, and the toast says how many.
- **A Scoreboard tab: every league's matchup, live.** A new tab (a scoreboard icon in the tab bar, between Lineup and Scout)
  shows this week's score in every Sleeper league ("Week 7 Recap", with an info tip): your record as it stands (a
  matchup joins it once at least 4 players a side have played; before that it's "too early to call"), split
  paid / free and redraft / dynasty, each pair grouped (keeper leagues count with redraft; a guillotine league, with no opponent, isn't in the record), plus your record
  against the median in the leagues that play one, the matchups still in play first
  (both scores, the margin, your win chance from the Matchup Simulator, and who's still to play on each side: names
  once it's down to 4 or fewer, a count before), the
  most uncertain five ("Show all" for the rest), the effectively decided ones on one line (a matchup the Simulator
  gives under 1% either way counts as decided, once nobody on either side is mid-game), then a
  tile for every league, closest first while games are on and in your league order before and after (up to four across,
  one per row on phones), with your score and your opponent's, the result and margin, the win chance while it's in play (none for Best Ball, where the bench can still
  count), and "Median: W (3rd
  of 12)" where it applies. Tap a tile to open that league's lineup.
  It says Provisional until every game of the week is final, then Final. A guillotine league's tile shows your score
  against the chop line and your place among the teams still alive; a league that also plays the median says where you
  stand against it; a league whose matchups didn't load is named, with the rest still shown. It loads when you open
  the Scoreboard, the Dashboard or the Lineup tab and when you tap Refresh (before SNF, before MNF, after MNF), never in
  the background. The "mark the leagues you pay for" hint can be closed with its ✕. The User Guide explains it.
- **The week on the Dashboard and the Lineup tab.** Above your league cards, one line ("Week 7 Recap · Record 9–6 · 4
  still live") opens the Scoreboard. Above the lineup, the league's own matchup: your opponent, both scores, the
  margin, your win chance (or Final) beside the score (under it on phones), and who's still to play.
- **A clearer tab bar.** With five tabs, the tab you're on has a bold name and a heavier icon (with the green bar
  above it, as before), and every tab keeps its name. Number keys on a computer: 4 is now the Scoreboard, 5 Scout and 6
  the Guide.
- **Edit instead of Reorder.** The League Command Center's Reorder button is now Edit: it moves leagues, marks the ones
  you pay for ("$ Paid") and removes them.
- **Mark the leagues you pay for.** Reorder on the League Command Center now has a "$ Paid" switch on each Sleeper
  league. A paid league shows a "$" badge on its card and in This week, and a sync or a backup keeps it.
- **Your record on the Roster tab.** With the league's name, above the header's line: your record this season and where
  your points for and against rank in the league ("Points for 3rd of 12"), as of your last sync. A league shows it after
  its next sync. On phones the league's name now gets the card's full width, with its format on the line below.
- **In-Season rankings in dynasty and keeper leagues.** In these leagues the Roster tab's ROS card is now "Dynasty &
  In-Season Rankings" (its header names both sets): its set is "Dynasty rankings for this league", and a new
  **In-Season rankings** picker at the bottom of the card takes any saved ROS set, usually the one your redraft leagues use (it offers that one, with a button, and then asks
  whether to use it in your other dynasty leagues too). "Choose leagues…" sets it for many leagues at once. With an
  In-Season set, Power Rankings' **Start** column and the Contender / Retool / Rebuild labels follow it, while **Future**
  stays on your dynasty rankings, and a line under the table (and the power strip at the top of the tab) says which set gave each column. A new **I'm competing
  this year** switch on the Power Rankings card moves Ovr and the position rooms to In-Season too, and a Contender
  whose dynasty rankings are two weeks old gets a hint about it. The lineup uses the In-Season set when no Weekly set is
  loaded; the Waiver Wire's Rank By reads **Dynasty Rank** in these leagues and adds **In-Season Rank**; and the
  Dashboard's best available on **ROS** uses a dynasty league's In-Season set ("In-Season · …"). The Guide explains it.
  A **Suggested** line (Competing, Retool or Rebuilding) in the Your Team card starts from your label and lets your
  record and points for move it one step, naming bad luck when your points against is among the league's highest; the
  switch points to it, and the power strip at the top of the Roster tab shows it when it differs from your label. Player
  rows on the Roster tab say which rankings their ranks come from. With no
  In-Season set, and in redraft leagues, nothing changes.
- **No console errors when switching tabs quickly in Chrome 153.** A tab switch cut short by the next one no longer
  logs an "unhandled promise rejection".
- **The Trade Analyzer's two sides line up on wider screens.** Side by side (tablets and computers), Players You
  Receive and Players You Give Up now keep their search boxes, players and draft-pick rows level, even when one side
  has more players. In Sleeper leagues, Give has its own From line ("From  You (your username)") across from Receive's
  team drop-down. Phones look as before.
- **"Not in Flex list" instead of "unranked".** When your Weekly rankings rank a player at his position but leave him
  out of their FLEX list, the Waiver Wire Assistant's FLEX comparisons now say so and still show his rank ("Wk Flex:
  Douglas #98, Burks not in Flex list (WR69 T13)"), in Auto-Find and Check a List, and in Whole Roster's "Your weakest"
  line ("Wk Flex: not in list · WR69 · T13"). "Unranked" now means he's in none of your lists. The verdicts are
  unchanged: a FLEX rank still beats none.
- **No tier gap between two different lists.** A FLEX comparison no longer reads "· 6 tiers up" for a TE against a WR
  when neither is in the FLEX list: that compared his TE tier with the other's WR tier. The tier gap now shows only
  when both numbers come from the same list.
- **No more "Set on Sleeper" for players whose game has started.** Once a player's game kicks off, Sleeper won't let
  you move him, so the League Command Center no longer asks you to start or bench him: not in the card's Sleeper
  changes, its red Lineup chip, "1 to set", the count at the top, or the Lineup tab's "Differs from your Sleeper
  lineup". A league whose only differences are locked ones now reads as matching Sleeper. A lineup saved before a
  kickoff (say, at Optimize All on Sunday morning) is re-optimized when you look at it, so the card names the best
  change still allowed. That includes a player you locked in: if his game started while he was on your Sleeper bench,
  he's benched, and a note says your lock no longer applies (sync again if your Sleeper lineup says otherwise). An Out
  player still in your Sleeper lineup stops counting as urgent once his game has started, and the EARLY chip goes once
  the early game has started.
- **A faster first visit.** The page's font now comes from this site instead of Google Fonts, so on a phone's first
  visit the page appears about a second sooner (blank for less time). It's on T-Score too.
- **Quicker tab switches with many leagues.** Switching to the Lineup tab no longer redraws the Dashboard behind it,
  and the Dashboard keeps its league cards when nothing on them changed, so the pause before the slide is shorter.
- **The SoS grid shows when there's more to scroll.** Opened from "Edit Manual SoS Grid" on a phone, the grid now has
  the shadow on its right edge that tells you it scrolls sideways (it only appeared after you'd scrolled).
- **The Trade Analyzer says what would make a trade fair.** When a trade is outside the fair band, a box under the
  verdict says who would have to add and how much ("To make it fair, they'd add 3,460–5,450", the range that keeps it
  within 10%), by your ROS
  rankings (Market Consensus if you have none), and lists up to three players from that team's roster, or from yours,
  whose value would bring it within 10%, from the one closest to even down to the least they'd have to give (and a pick
  in dynasty leagues), each with its value (and the market's under it, when loaded), saying where it lands the trade
  ("Fair · 2% your way"), and with an Add button that puts him
  on the trade and re-runs it. Below them, "Or take off your side" (or "Or ask for less") lists the pieces whose
  removal alone would make it fair, with Remove. After an Add or Remove, an Undo puts the trade back. When Market
  Consensus disagrees with your rankings, one line says how the market sees the trade ("By Market Consensus this
  favors you (15%): they may ask you to add about 1,500.").
- **The two trade verdicts side by side on wider screens.** By Your Rankings and By Market Consensus now sit next to
  each other from tablet width up instead of stacking; phones are unchanged. In dynasty and keeper leagues that team's draft picks can be suggested too (market value). When no
  single player is enough, it suggests pairs ("Add both"); when nothing fits, it says so in one line. The waiver
  adjustment is counted as it would be after the add. In a manual league it suggests only what you'd add. It isn't
  part of Export Trade's image.
- **Fixed: tooltips ran off the screen on phones.** An (i) near the left edge (the Lineup tab's optimizer settings, the
  Trade Analyzer's Value settings and notes) opened its tooltip partly off-screen, so it couldn't be read. Every
  tooltip on the site now slides back inside the screen when it opens.
- **The Trade Analyzer's fair-trade box works from the keyboard.** After Add, Remove or Undo, focus stays with the
  box (on Undo, or the first suggestion) instead of jumping to the top of the page. The Guide's Trade Analyzer step
  describes the range, Remove, Undo and the market line.
- **Fixed: stray gaps after numbers in exported images.** Export Trade read "(0- 10,000 )" and "(- 868 pts, 9%)", and
  Export Lineup had the same gaps after ranks; numbers in both images now read as on the page.
- **Fixed: trade verdicts on a wrong total.** A misspelled name counted as 0, so the Trade Analyzer could still say
  "Fair Trade" (or "Favors Them, 100%" by the market). Now a name that matches no player gets one "No verdict yet" banner
  naming it, and the verdict comes once it's fixed (Did you mean is right below). A real player the market data doesn't
  have makes its banner say "Incomplete" and who's missing, and a player missing from your ROS rankings is said to count
  as 0 instead of "not found".
- **Fixed: a capital "I" on some info icons.** The (i) beside the Trade Analyzer's "By Your Rankings" and "By Market
  Consensus" read "I", because the label around it is in capitals. Info icons are now always a lowercase i.
- **Traded draft picks from Sleeper.** Syncing a dynasty or keeper league now reads which team holds each rookie pick
  for the next three drafts, traded ones included. The Trade Analyzer suggests only picks the team really holds
  (marked "via Rival" when it came in a trade), and a pick's row says "Yours", "Rival's", "Not yours (you don't hold
  it)" or "Rival doesn't hold it". Sync the league once to pick this up.
- **Draft picks count in the Future column.** In dynasty and keeper leagues, the Power Rankings' Future column (Roster
  tab, and "Power Rankings after the trade") now adds the picks each team holds, valued by dynasty Market Consensus when
  you've pulled it, else by a set table (a 1st counts like the 48th-ranked player, a 2nd the 100th, a 3rd the 160th, a
  4th the 230th, later drafts a little less). The Future tooltip names a team's picks, and a trade's picks move between
  the teams, so a trade of picks only now shows how it changes your Future rank.
- **Fewer notes under "Power Rankings after the trade".** The explanations (what Future means, picks, injuries left out)
  are behind one "How this is worked out" (i); notes that need you, like a name that didn't match, stay as they were.
- **Fixed: every draft pick of a round had the same market value.** A 2029 1st was valued like a 2027 1st (and every
  2nd like each other), whatever the market said. Each pick now gets its own year's value.
- **The Trade Analyzer shows how your team changes.** Under the trade verdict, "Power Rankings after the trade"
  shows your Positional Power Rankings (Start, Ovr, QB, RB, WR, TE) before and after the trade, by your ROS rankings
  (Market Consensus if you have none). A headline puts value and lineup together ("You pay in value (−4,389 pts) to
  make your starting lineup stronger (96% → 108% of league average)."), then a sentence such as "Starting lineup 5th
  → 3rd of 12. Stronger at WR (8th → 4th); weaker at RB (2nd → 7th)." The percent of league average shows a change
  even when your rank doesn't move, and a line under the table says 1 = strongest. Hover or tap a number to see that room after the trade, with the players
  coming in marked and the ones leaving listed. When everyone you'd get comes from one team, their change is under
  "Their team", folded. In dynasty and keeper leagues a Future column (roster value adjusted for age, as on the
  Roster tab) shows too, with each player's age in its tooltip. It says when the trade leaves a starting slot empty, and names draft picks, unranked players
  and names it can't match. In a manual league, where the app only knows your roster, it lists the starters who
  change instead (slot, who goes out, who comes in), by the Lineup tab's rules. Injuries and byes are left out, and
  nothing is saved: your Lineup tab doesn't change. The Guide's Trade Analyzer step describes it.
- **Pick players for a trade instead of typing them.** Each side of the Trade Analyzer has a search (the same one as
  Add Player Manually): tap a name and it's added as a token with its position and team, which you remove with ✕. In a
  Sleeper league a "From" drop-down above Players You Receive lists every team: choose one and tapping the search
  shows that team's roster, or pick any player and the drop-down follows his manager. Switching to a different team
  clears the players you'd receive from the old one (Any team keeps them). Players You Give Up shows your roster when
  you tap it. Every suggestion says who has the player ("Yours", the manager, "Free agent") and your ROS rank for him.
  Dynasty and keeper leagues get a draft-pick row (year and round). Typing a name and pressing Enter, or pasting a
  list, still works. Once a trade is analyzed, changing it updates the results in place. The results list each player
  on one compact line (position, name, injury, ROS and weekly rank, who has him, and his value), with Receive and Give
  side by side on wider screens, and Waiver Adjustment now sits in a "Value settings" fold under Analyze Trade.
- **Trade values say how old the market data is.** Under the verdict, "Market values: Updated 3 days ago", in amber
  with a nudge to refresh once it's more than a day old. A draft pick with no market value says so ("has no value
  without Market Consensus data") instead of "1 player not found".
- **Export Trade.** At the bottom of the Trade Analyzer, a button saves the trade as an image for your league chat,
  like the Lineup tab's PNG: the league, each player or pick you'd get and give with its value (by your rankings, and
  the market's when loaded), and the value verdict. Turn on "Include Power Rankings" beside it to add the Power
  Rankings change too (off by default; the switch is remembered).
- **Smooth tab and league changes.** Switching tabs (tapping the tab bar, swiping, the menu, number keys, Back and
  Forward) now slides the page in the direction you're going on a phone, and fades softly (the new page rising a
  little) on a wider screen, while the header and tab bar stay put. A green bar above the tab bar's active tab slides to the new one. Switching league
  yourself (the header's drop-down or arrows, a league's name on the Dashboard, Switch on a Scout result) fades softly
  to the new league, with its name sliding up in the header. Browsers without View Transitions (older Safari and
  Firefox) switch as before, and with Reduce Motion turned on nothing moves.
- **The league's name fits in the header on phones.** The league picker now takes the room beside the menu button
  (the small logo hides on phones; the tab bar's Dashboard does the same), so "Dynasty Champs 2026" shows whole on most
  phones, and a name too long to fit ends in "…" instead of a cut-off letter, on phones and desktop alike.
- **The Lineup tab fits a phone screen.** Its Optimize / Copy / PNG row ran 8px past the edge on a 390px phone, so
  the page could shift sideways on that tab. The buttons now fit, down to a 320px screen.
- **League cards fold and move in place.** On the Dashboard, folding or unfolding a league card, Fold all / Unfold all,
  Reorder and the ▲ ▼ arrows now grow, shrink and slide the cards into their new places instead of jumping, and the
  card's chevron turns at the same pace.
- **Toasts respect Reduce Motion:** with it on they appear and go without sliding.

### v2.15.0 — 2026-10-11

- **FLEX picks follow your rankings when there's no FLEX rank.** With Weekly rankings by position (separate
  QB/RB/WR/TE files, no FLEX list), the optimizer filled FLEX and SFLEX by Sleeper's projections alone. So it could
  start your WR55 over your WR53 because he projected higher, or an unranked player over ranked ones. Now a FLEX rank
  still comes first. Then a ranked player beats an unranked one, and at one position the better rank wins.
  Projections only decide between positions (a TE24 isn't necessarily better than a WR50), or between unranked
  players. The Waiver Wire Assistant, the Dashboard's best available and the "start X instead?" suggestions judge
  the same way.
- **Optimize All and Sync All use this week's projections and kickoff times.** Projections used to load only with
  the Lineup tab, so optimizing from the Dashboard right after opening the app chose FLEX players between positions
  by rank alone. Both now load them first, and if they arrive late, every league optimized without them is redone,
  not just the one you have open. They also wait for the kickoff times, so a player who already played (Thursday
  night) stays locked in even when your updated rankings leave him out. The Dashboard's best available waits for
  both too, so its first answer no longer changes after a tap that changed nothing else. Optimize All's message also
  says how many lineups to set on Sleeper ("Optimized 14 lineups · 1 needs you · 10 to set on Sleeper").
- **SFLEX is never left empty** when you have someone who can play there: with nobody ranked left, it takes the
  higher projection, as FLEX does. A healthy ranked RB, WR or TE now also beats an injured ranked QB there.
- **A benched player whose game has started stays benched.** Once his game kicks off, Sleeper won't let you start
  him, so the optimizer no longer does. The Dashboard's best available also no longer counts him as one of your
  starters. That made it compare a free agent with the wrong player ("over Zay Flowers" where Auto-Find rightly said
  he'd replace George Kittle). Not in Best Ball, where nobody sets a lineup: there every player still counts.
- **"Start X instead?" follows the lineup's rule.** For an injured or bye starter, the suggestion is whoever the
  optimizer would put in that slot from your healthy bench (projections included), not "his own position first".
- **One card per league on the Dashboard.** The League Command Center now lists your leagues as cards, one per league,
  in your order (tap Reorder above the cards for ▲ ▼ to move them and ✕ to remove one; tap a name to switch to that
  league). Each card holds everything about that league: whether its Weekly rankings are fresh and whether its lineup
  matches Sleeper (chips with a word on them; tap one for the details), its format, what its lineup needs from you
  before kickoff and what to set on Sleeper ("Start X · Bench Y"), with the buttons that fix it, and its
  best available free agents. It replaces the table, the separate "lineups need you" box and the Best Available card,
  so each league shows once, and on a phone nothing is squeezed: names are whole and nothing runs past the edge.
  - A card with nothing to do (no to-dos, no Sleeper changes, no upgrade) starts folded to its header. Tap a card's
    chevron to fold or open it; that's remembered, and "Fold all" does every card. A folded card still says "2 to do"
    (in amber, for what needs you before kickoff: only those cards get the amber border), "1 to set" (lineup changes
    to make on Sleeper) or "1 upgrade". A player who's injured or on bye but still in your Sleeper lineup needs you:
    "Bench D'Andre Swift (Out)" is amber and counted, not a routine "1 to set". A routine change says why when it isn't
    just a lower rank: "Bench Ashton Jeanty (Q · not in Wk5)", in muted text. In a card open for its to-dos, best
    available shows only when it has an upgrade.
  - After Sync All, each league's card says what changed on its roster ("Synced: + Mike Washington · − Chris
    Godwin"), folded too, until you leave the page. The Sync Logs under the cards keep them as before.
  - A line under Sync All and Optimize All counts the lineups that need you and says the next step ("Set the lineups
    on Sleeper, then Sync All again to clear them"): its "Show" scrolls to that league's card ("Show next" steps
    through several), and its ✕ hides the to-dos until another league needs you.
  - The last sync shows only when it's old or failed. Best available names your rankings set ("Wk5") without
    repeating "Weekly". Free agents who'd all replace the same player count as one upgrade, and the line says so ("3
    options for one spot: each over Kenny Gainwell").
  - On a wide screen each card puts its to-dos and best available side by side.
  - A league with no Sleeper lineup on record yet shows an amber Lineup chip ("No Sleeper lineup to compare yet")
    instead of the red "differs" icon.
- **The Dashboard names the lineups that need you.** Each league's card lists what its lineup needs before kickoff,
  with the time of the first of those games (amber within a day). It covers:
  - a starter in your Sleeper IR slot ("Activate Ja'Marr Chase from IR on Sleeper");
  - an injured or bye starter ("Justin Jefferson is Doubtful: start Puka Nacua instead?", or "Derrick Henry is Out:
    no healthy RB on your bench");
  - an empty starting slot;
  - an injured bench player your league's IR slot takes, while a slot is open ("Move Trey McBride to IR to free a
    spot"; a tip, so it doesn't count toward "need you");
  - an IR-slot player who isn't eligible there any more (Sleeper blocks adds and drops until he's out).

  Activations say when your roster is full. Each league has the buttons that fix it (on phones, in a row under its
  items): Open lineup, or Find RB (any position) for Top Available. A starter you locked in is shown greyed out and not counted. The card
  also says how the lineup differs from the one on Sleeper, with who to start and bench there; injured ones are
  marked. The list follows your lineups: fix one and it drops off. The ✕ on the line under the buttons hides the
  to-dos until another league needs you or you run Optimize All or Sync All again, and both say how many lineups need
  you.
- **One box above the Lineup tab's lineup.** "This lineup needs you" lists the same items for the league you have
  open, one per line, with Swap in and Find buttons. Tap its title to fold it to one line (with the count); it stays
  folded until you open it again. It replaces the red injury warning, the purple IR-slot line and
  the amber "Differs from Sleeper lineup" line. Statuses are spelled out ("Doubtful", not "D"), and a starter who's
  injured and in your IR slot is named once, as injured.
- **Locks last one week.** A lock (or a swap, which locks) now means "start him this week": when a new NFL week
  starts, last week's manual locks clear in every league, with a message saying how many. Game-time locks are
  unchanged. A lock now also shows after a reload (the padlock used to read unlocked until the lineup was next
  rebuilt).
- **Sync All checks injuries everywhere; the Global Injury Auditor is gone.** Sync All (or "Sync All again" in
  the box) gets the latest injury news for every league. It also looks up your manual leagues' players by name, so
  their lineups bench Out players too. A name Sleeper doesn't know shows as a note ("No injury news for Zack Nobody:
  name not found on Sleeper"). Sync All's message is now one short line ("Synced 2 leagues · 1 with roster changes ·
  2 lineups need you"). The Auditor's card on the Lineup tab now points to the Dashboard. The League
  Command Center's (i) explains the box.

- **What the badges mean, in the Guide.** A new step in the Guide tab lists every badge, chip, pill and color the app
  shows, grouped by kind (positions and slots, ranks and tiers, changes and trends, availability and status,
  schedule), each drawn as it looks on your rows, with a sentence on what it means and which ones explain themselves
  when you tap them. "What do these mean?" ("Badges" on phones) on the Waiver Wire Assistant, the Optimal Lineup and
  the Active Roster opens the Guide right at it.
- **The Guide says which end of SoS is easy.** Its SoS lines now say 1 = easiest, 32 = hardest, and mention the SoS
  card's "My SoS files rank 1 = hardest" switch.
- **Position counts on the Roster tab.** A row of chips above your roster says how many players you have at each
  position ("All 14 · QB 1 · RB 1 · WR 7 · TE 3 · K 1 · DEF 1"), in the same colors as the list. Taxi and IR players
  count, with a note under the number ("1 IR", "1 taxi"); IR means in your Sleeper IR slot or on NFL injured reserve.
  Tap a chip to show only that position; tap it again, or
  All, to show everyone. A position you have none of shows as 0 when your league starts one, and is left out when it
  doesn't (no K in a league without kickers). The counts follow every add, remove, sync and league switch.
- **An IR badge for players in your Sleeper IR slot** on the Roster and Lineup tabs, styled like TAXI. Hover over it,
  or tap it on a phone, for what it means. On the Lineup tab they sit at the bottom of the bench under an "Injured
  Reserve" divider, above the taxi squad, as in Sleeper. If the optimal lineup starts a healthy player who's still in
  your IR slot, a line above the lineup reminds you to move him to your active roster on Sleeper before kickoff.
  Sleeper syncs now record who's in your IR slot (until a league's next sync, only NFL IR status counts).
- **The Lineup tab's PNG export leaves out the warnings above the lineup** (an injured starter, or a starter in your IR
  slot). They're reminders for you, not for the league chat the image goes to. The players' badges stay in the image.
- **The Lineup and Roster tabs show real position ranks with a single rankings file.** With one overall list (a Pos
  column but no Pos Rank column, the most common upload), both tabs printed each player's overall rank as his
  position and FLEX rank: Derrick Henry, 15th overall and the 5th RB, read "Pos: #15", while the Waiver Wire
  Assistant said RB5. They now show the same numbers as the Waiver Wire: "Ovr: #15 (T3) | Pos: #5 (T3)" on the
  Roster tab, "Pos: #5 (T3) | Flex: #13 (T3)" on the Lineup tab. A file with a Pos Rank column keeps its position
  ranks; its Flex number, which was also the overall rank, is fixed the same way. Who starts doesn't change.
- **The Lineup tab's rank badge fits on phones.** "Pos: #5 (T3) | Flex: #13 (T3)" was wider than the space beside the
  projection and buttons, so the end was cut off ("Flex: #13 (T"). When it doesn't fit, it now shows on two lines,
  "Pos: #5 (T3)" above "Flex: #13 (T3)", in a box just wide enough for them, often beside the team badge. Where it
  fits, as on a computer, it looks as before.
- **Trade Finder's Positional Rank basis works with a single rankings file.** It compared your overall rank with the
  market's position rank (Henry "RB #15" against the market's "RB #5"), so most of your list showed up as
  disconnects. It now uses the same position ranks as the Waiver Wire.
- **The Waiver Wire Assistant keeps your files' position ranks with per-position uploads.** When your rankings
  came as one file per position and the app couldn't match one player's name to a position, it renumbered that
  position without him, so everyone below him read a spot too high ("RB6" for your RB7). That could also turn a
  3-spot upgrade into "Ranked ahead of". It now shows the numbers your files give, as the Lineup and Roster tabs do.
  Top Available and the Dashboard's Best Available read the same numbers.
- **Your player's tier in the Waiver Wire Assistant.** When your rankings have tiers, the player a free agent is
  measured against now shows his, like the free agent does: Auto-Find's "Your weakest RB is Derrick Henry (ROS RB8
  · T4)" and its "Next weakest" list, and the two numbers under every verdict ("ROS Pos: Cook RB5 (T3), Henry RB8
  (T4)"). The verdict also says it in words: "Upgrade over Derrick Henry · 1 tier up" (in green), "· 1 tier down",
  and a free agent ranked ahead of your player in the same tier reads "Ranked ahead of Derrick Henry · same tier"
  rather than "Upgrade over". Rankings without tiers show none.
- **"Upgrade" means the same thing everywhere.** Auto-Find and Check a List now use the Dashboard's rule: when
  your rankings have tiers, a free agent is an upgrade only when he's in a better tier than your player; without
  tiers, only when he's at least 3 spots better. Everyone ranked ahead is still listed, but only upgrades are
  counted ("RB · 1 upgrade · 2 same tier", "RB · no upgrades · 1 within 2 spots") and sorted first in Check a List.
  The rest read "Ranked ahead of".
- **Tiers on every rank from a single rankings file.** With one file and one Tier column, the Waiver Wire
  Assistant and Top Available showed the tier only beside overall ranks, and the Lineup and Roster tabs dropped it
  from position ranks when the file had a Pos Rank column. Position and FLEX ranks now show the file's overall tier
  too, so a single tiered file shows tiers everywhere in Lineup Strategist. Files with their own position or FLEX
  tiers (per-position uploads, a Weekly FLEX file) still show those.
- **"Next weakest" keeps each name with his rank** on a phone, instead of leaving the rank at the start of the next
  line.
- **Strength of schedule in the Waiver Wire Assistant.** When you've loaded SoS (the upload or the manual grid on
  the Roster tab), the Scout tab's Auto-Find and Check a List cards show the same "SoS: 7" badge as the Roster tab,
  and so does the player each free agent is compared with ("Would need to pass Josh Allen SoS: 2", your weakest
  player), so the two schedules sit side by side. It doesn't change any rank, order or verdict, and without SoS
  loaded nothing changes.
- **The SoS badge explains itself, everywhere.** On the Roster tab and in the Waiver Wire Assistant, hover or tap
  the badge for what the number means (1 = easiest, 32 = hardest). On phones it's a calendar icon and the number,
  so it stays short and doesn't read as another rank. Desktop still shows "SoS: 7".
- **The SoS card says which end is easy, how old your SoS is, and can flip it.** Once SoS is loaded, the Roster
  tab's SoS card shows "1 = easiest, 32 = hardest" and when and where it last came from ("SoS updated 3 days ago from
  your ROS rankings (rankings.csv)", amber after a week); the badge's tap text ends with the date too. If your source
  ranks 1 = hardest, turn on "My SoS files rank 1 = hardest": it flips what's saved now and every later SoS file, or
  SoS column in a ROS or Weekly rankings file. If you've edited the manual grid since your last upload, it asks before
  flipping what's saved. An upload whose numbers only go up to 5 (ratings, not 1-32 ranks) gets a warning.
- **Cancelling a rankings upload no longer changes your SoS.** A rankings file with an SoS column used to update the
  SoS on screen even if you cancelled its preview; now it's saved only with the rankings. Uploading an SoS file on
  the Roster tab now updates the badges right away.
- **Export Lineup keeps the FLEX badge's blended border.** In the exported image, the FLEX, SFLEX, W/T and W/R slot
  badges lost their colored border and showed as plain dark boxes. They now look as they do on the Lineup tab.
- **What changed after you replace a ranking set.** When an upload's Replace Set (or the ROS Auto-Fetch's Replace
  Set) overwrites a saved set, a "What changed" card now shows under that rankings card, saying what it's compared
  with. It leads with your players' moves (the 5 biggest, with Show all for the rest) and who came into and went out
  of this league's lineup (Weekly). League-wide risers, fallers, added and dropped players are under Details. Players
  whose rank moved, or who are new in the rankings, also get a small up/down/New chip: your players beside their rank
  on the Lineup and Roster tabs, free agents on the Scout tab's Top Available rows. Tap a chip to see what it means.
  Only moves of 3 or more spots for players in a useful range (top 24 QB/TE, 48 RB/WR, 16 K/DEF) count. Weekly sets
  are compared with the week's first upload (the week runs Tuesday to Monday): that first upload shows no card, and
  later updates that week show changes since it. Weekly chips go away when the week ends, ROS chips after 7 days, and
  either sooner at the set's next upload. Dismiss the card with ✕; it isn't kept after a reload.
- **Rename a ranking set.** A saved Weekly set (Lineup tab) or ROS set (Roster tab) now has a Rename button next to
  Delete. Every league using the set keeps it, and the new name shows everywhere the set is named. Before, the only
  way to change a name was to delete the set and upload it again, which also took it away from every league using it.
  Names can be up to 60 characters (the New Set Name field now stops there too); you're warned, but not stopped, when
  another set of the same type already has the name.
- **A new league starts with no rankings.** Creating a manual league, syncing a Sleeper league for the first time,
  Import All and importing a roster from Draft Strategist used to keep the rankings of the league you were on. The new
  league's lineup used them, and its first rankings upload saved them into it as "Unassigned Upload (legacy)". After
  a reload, any league with no rankings of its own picked up your latest upload from another league the same way. A
  league now has no rankings until you upload or pick a set for it, as when you switch to it. A league that already
  got another league's rankings this way still shows them as "Unassigned Upload (legacy)": pick a set in that
  dropdown, or upload new rankings, to replace them.
- **Sleeper trending adds in Top Available** (Scout tab, Waiver Wire Assistant). A player among Sleeper's 50
  most-added of the last 24 hours gets a small green trending-up icon in his row; hover it for how many leagues added him.
  A new **Show: Your rankings | Trending** switch lists those trending players who are still available in your league,
  most adds first, each with your position rank or "UR" when your rankings leave him out, so you can see when the
  crowd is chasing someone your rankings don't like, or skipping someone they do. The position buttons filter it too.
  Your rankings' order never changes. If Sleeper can't be reached, the icon and the switch just don't show.
- **Best available in your leagues, on the Dashboard:** each league's card shows, for every
  league synced from Sleeper, its top 3 available RBs, WRs and TEs with their position ranks and injury badges
  ("James Cook RB8"), ranked by that league's own Weekly or ROS rankings. A Weekly | ROS switch picks which; it's the
  same Rank By as the Scout tab's Waiver Wire Assistant, so the two always agree. Free agents worth a roster spot over
  a player of yours are marked as upgrades ("James Cook RB5 over Derrick Henry RB8"). On Weekly that means he'd start
  over someone in your best lineup this week (or fill an empty starting spot); on ROS, that he beats your weakest
  rostered player at his position. He must be in a better tier when your rankings have tiers (otherwise at least 3
  spots better), but any ranked player can count. A league with an upgrade shows its line open, and the card counts
  them ("1 upgrade"); the rest are folded. View opens that
  league's Top Available on the Scout tab, filtered to RB/WR/TE like the line. On a computer, a Sleeper link opens the
  league on sleeper.com. A one-line summary above the cards reads "Upgrades in 2 of 5 leagues". Manual leagues get
  none, since the app only knows your own roster there. A league with no rankings yet says where to upload them. Tap × on a player
  you're not interested in to hide him from that league's line for the week; "Restore" brings him back, and
  dismissals clear themselves when the NFL week changes.
- **"Your weakest player" skips IR, Out and taxi players.** Check a List and Auto-Find's Whole Roster comparison (and
  the Dashboard's Best Available card) used to name an injured star on IR, an Out player or a taxi-squad stash as
  your drop candidate, since Weekly rankings leave those players out, so every free agent "beat" him. They now
  compare against your weakest active player (PUP, NFI and suspended players are skipped too) and say who wasn't
  counted.
- **Top Available in the Waiver Wire Assistant:** the Scout tab's waiver card now has three modes, Top Available,
  Auto-Find and Check a List, sharing one Rank By, one row of position chips and one results area. Top Available (the
  default) is a compact list of the best-ranked players nobody in your league has rostered, with rank chips in the
  usual position colors: All (now the default position, for Auto-Find too) shows the top 5 at each position side by
  side, one position or FLEX shows 15 at a time with Show 15 more, and "Starts" marks anyone who'd make your lineup
  this week. The position buttons look and light up like Draft Strategist's Tracker filters. In Check a List with Whole Roster, the chips appear as "Compare Within": FLEX weighs a pasted RB, WR or
  TE against your weakest of all three, any other choice against his own position. It redraws when you come back to the Scout tab after uploading rankings or
  syncing, and when you switch leagues. In a manual league it lists players not on your roster and says so.
- **No emoji in the "Lineup Optimized!" message** at the end of setup.
- **W/T and W/R slots are their own slots.** Sleeper's WR/TE-only and WR/RB-only flex slots used to be read as a
  regular FLEX, so the optimizer could start an RB in a W/T slot or a TE in a W/R slot, a lineup Sleeper won't
  take. They now sync as W/T and W/R (new boxes under Active League Requirements), are filled only with eligible
  players, and show as W/T and W/R on the Lineup tab, in Copy as Text and in Power Rankings. Run Sync All once to
  update leagues synced before this. A roster sent from Draft Strategist keeps its W/T and W/R slots too.
- **FLEX and SFLEX badges show the positions they take:** the Lineup tab's FLEX slot badge has a green-blue-yellow
  (RB/WR/TE) border and SFLEX a red-green-blue-yellow (QB/RB/WR/TE) one, instead of the shared violet. The Scout tab's
  FLEX button and heading match.
- **FLEX Kickoff Optimization covers SFLEX.** In superflex leagues, SFLEX used to keep whoever rank put there, even
  when your QB-slot QB or a FLEX starter played later. Now SFLEX holds the latest-kickoff starter it can take (a QB
  who plays after your other QB, or an RB/WR/TE), then FLEX, so you keep the most room for a late swap. W/T and W/R
  slots get the same treatment within the positions they take. Who starts doesn't change.
- **The Sync All Leagues spinner keeps spinning.** It used to jump back to the start of its turn each time the
  count moved on to the next league ("Syncing 2/5…"). It now turns smoothly for the whole sync while the count still
  updates. The Combine & Process Files button on the rankings upload ("Processing 2/3…") does the same.
- **No more letters behind player photos.** On the Roster and Lineup tabs, a player's initials used to show through
  the see-through parts of their headshot, and while it loaded. Now a photo covers them completely (the circle stays
  plain until it appears). Players without a photo, and DEF rows, still show their initials or team code.

### v2.14.0 — 2026-10-05

- **Bye weeks follow the 2026 schedule.** They were 2024's, wrong for 29 of 32 teams, so BYE badges, the "(##)"
  bye after names, the optimizer and the "on bye this week" waiver verdicts were wrong. Opening the app straight
  onto the Roster or Lineup tab now shows byes as soon as Sleeper answers, without switching tabs.
- **Shared names find the right player:** the simulator's player lookup (Josh Allen, DJ Moore, Kenneth Walker III…),
  the Scout tab's position badges (Justin Jefferson no longer shows as LB) and Waiver Insights. Two-way players
  like Travis Hunter start at their fantasy position.
- **Waiver Insights compares free agents on a fresh page load** (it used to need a Scout action first), and says
  so when none of your unrostered ranked players could be matched to a position.
- **Simulator Boom/Bust:** kickers and defenses averaging under 4 points get sensible splits (never both bust and
  boom), and a week exactly on a line counts for every position.
- **Rankings uploads:** a Pos Rank written like `WR2`, FantasyPros' RK and TIERS columns, FantasyPros' own position
  ranks (`WR12` in the Pos column), and files headed "Quarterback" / "Running Back" / "Flex" are read correctly.
  Strength-of-schedule values like 4.5 or -2 are kept as written, on both SoS uploads.
- **Market data comes from FantasyCalc only** (LeagueLogs' API was retired).
- **Style fixes:** smaller ✕ on banners, pulsing setup cards keep their rounded corners, and the Danger Zone
  (Factory Reset) gets its red style.
- **Fewer "unknown player" problems:** an error reply from Sleeper is no longer saved as the player list for a day.
- **Accessibility:** form controls and the lock, swap and delete buttons are labelled, live regions announce
  changes, and decorative icons are hidden from screen readers.

### v2.13.0 — 2026-09-28

- **Player headshots.**

### v2.12.0 — 2026-09-28

- **Its own branding:** a new favicon, hero wordmark and app icon, and its own install manifest, so it installs as
  a separate app.
