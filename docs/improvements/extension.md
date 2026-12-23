# A Chrome extension, and what it could do that the site can't (improvements X1, research)

From the owner, 2026-11-12: "Should we create a Chrome extension? Would it provide any benefits?" and "ways to have rosters
inputted quickly for Yahoo/ESPN/etc. leagues without accessing their APIs". Written 2026-12-22. No app code changed. Runs
beside P1 (`platforms.md`), which covers Yahoo's and ESPN's own APIs.

## The short version

**Recommendation: not now. Build P1's paste import first, and look at an extension again in June, only for live draft sync.**
You chose this on 2026-12-23.

- **For Sleeper leagues it adds almost nothing.** Sleeper's API already gives the site everything it reads.
- **For Yahoo and ESPN rosters it saves a few seconds over pasting.** Copy the rosters page, paste it into Lineup
  Strategist: that needs no install and no store, and it can work on phones, where Chrome extensions don't run.
- **Its one real advantage is a live Yahoo or ESPN draft**: picks marked as they happen, which pasting can't do. Yahoo's
  own API may cover Yahoo drafts if they approve the site, which leaves ESPN. It is also the costliest version,
  and FantasyPros already offers it to about 500,000 users.
- **The terms are the biggest risk.** Yahoo and Disney (ESPN) both bar collecting data by script. You dropped ESPN's
  scoreboard on Dec 14 over Disney's terms, and an extension reading ESPN's pages meets the same ones.

## What each option could do

| Job | Site today | Paste a copied page | Bookmarklet | Extension |
|---|---|---|---|---|
| Sleeper leagues and drafts | Yes | Not needed | Not needed | Nothing to add |
| Yahoo or ESPN roster into Lineup Strategist | Typed player by player | Yes; the whole league if the page lists it | Same, one click | Same, one click |
| Refresh those rosters each week | Typed | Paste again | Click again | Click, or by itself with a wider permission |
| Live Yahoo or ESPN draft into Draft Strategist | Marked by hand | No (a paste per pick) | Poor: stops when the page reloads | **Yes, the one real gain** |
| Draft Strategist beside the draft room | Yes: two windows, or Chrome's own split view | Same | Same | A side panel, but it can't hold our site (below) |
| Alerts with the site closed | No (N5 to N7 plan web push) | No | No | Only while Chrome is running; web push also reaches phones |
| A count on a toolbar icon | No | No | No | Yes, small value |
| Works on phones | Yes | Yes, if the page's text copies cleanly | Awkward | Not in Chrome |

**What the options cost** (sizes are my estimates, in runbook cards)

| Option | Size | Upkeep | Main risks |
|---|---|---|---|
| Paste import (P1's) | 1 to 2 | A parser per page layout; a miss shows in the preview | Names that don't match; copying is manual |
| Bookmarklet | 1 more | A reader per site; each user re-adds it when it changes | Terms; hard to explain and install |
| Extension, rosters only | 3 to 4 | A second codebase, a store listing, a review for each update | Terms; pages change; few users to repay it |
| Extension, live drafts | 4 to 6 | The same, and it can only be tested against real or mock drafts | All of those, and failing in the middle of a draft |

## How an extension would work

**Permissions.** The mildest version asks for `activeTab` and `scripting`: it reads the page you're on only when you click its
icon, with no warning at install [1][2]. A live draft must read without a click each time, so it needs standing access to
Yahoo's or ESPN's address, which shows a warning. That access can be requested later instead of at install [2].

**Running in the background.** Chrome stops an extension's background worker after 30 seconds idle, and timers fire at most
every 30 seconds [3][4]. A draft reader would therefore live in the draft page itself, not in the background.

**Reaching the apps.** Tested on 2026-12-22 with a throwaway extension in Chromium against this repo's site, with W12's content
rules enforced:

| Route | Result |
|---|---|
| Extension reads a page's table and puts it in an open `/lineup/` tab's storage | Works |
| A page opens `/lineup/#<data>` (what a bookmarklet would do), from a page with a strict policy | Works up to 1.5 MB; blocked at 2.1 MB |
| The same page sends the data to our site with `fetch` | Blocked by that page's policy |
| Our site inside an extension's page (as a side panel would) | **Blocked** by W9's and W12's framing rules, which you chose |

- So a paste, a bookmarklet and an extension can all hand over the same plain text, and **one importer can serve all three**.
  This answers P1's question. Today the app replaces a hash it doesn't know with `#setup`, so the importer must read it first.
- Chrome and Safari also let a site message an extension directly (`externally_connectable`); Firefox doesn't [5]. Writing
  into the tab avoids that difference.
- Storage: the hand-off can follow `KEYS.shared.handoffRoster`, which Draft Strategist already uses, with a banner to confirm.
  That format holds one roster, so whole-league data would need a new key in `keys.js`.

**Stores**

| Store | Cost | Notes |
|---|---|---|
| Chrome Web Store | One-time fee, widely reported as $5 [6] | Review usually takes a few days, up to a few weeks; new developers and wide permissions take longer [7]. Unlisted and private items get the same review [8] |
| Edge Add-ons | Free [9] | Same code |
| Firefox | Not checked | Mostly the same code, tested separately |
| Safari | $99 a year [10] | Needs Xcode on a Mac |

Chrome's store also requires a privacy policy, even for data that stays on your device, plus a statement on the site that we
follow its Limited Use rules [11]. You must declare whether you're a trader; a trader's contact details are shown publicly [12].

## The bookmarklet

A bookmark holding a small script: on the rosters page you click it, it reads the page and opens Lineup Strategist with the
result. It needs no store, no review and no install.

- It can't run by itself, keep going after a page reload, or read ESPN's login cookie. (Not needing that cookie is a plus.)
- Chrome is reported to run bookmarklets whatever the page's policy, while Firefox blocks them on strict pages [13]. I couldn't
  check Yahoo's or ESPN's policies.
- On phones it means typing the bookmark's name in the address bar.
- It reads the page by script, so the terms below apply to it too.

## Privacy and terms

- **Privacy.** An extension with standing access to Yahoo or ESPN can see whatever those pages show, including league mates'
  names and chat. If we built one, it should read players, teams and slots only, send nothing to a server, and never touch
  login cookies. Several small "ESPN connector" extensions exist only to pass on that cookie, which works like a password.
- **Yahoo.** Its Terms of Service bar collecting data "using any automated means, devices, programs, algorithms or
  methodologies" for any purpose without permission [14].
- **ESPN.** Disney's Terms of Use bar accessing, copying or extracting content with a script or other automated means [15].
- Neither has an exception I could find for reading your own league. Yahoo and ESPN could object to us or limit an account; I
  found no case of a user being penalised, and extensions like FantasyPros' have run for years. This isn't legal advice.
- **Copying and pasting by hand** isn't a script on their site, so it's the cleanest of these. An older Disney text (2020) also
  mentions a "manual process", so it isn't zero risk on ESPN.

## What others do

- **FantasyPros:** about 500,000 users, rated 4.6, updated Sept 2, 2026 [16]. Its draft sync needs the extension on ESPN; on
  Yahoo and Sleeper it's optional [17].
- **Draft Hero Live Sync:** about 10,000 users, rated 2.2 [18]. Sync that fails on draft day gets punished.
- **Draft Sharks:** also uses an extension, and says ESPN won't allow its draft room and their tool open together [19].

## When to look again

In **June**, so a store review and mock-draft testing fit before August. Build one only if all three are true:

1. Yahoo or ESPN users are really using the paste import, or asking for live drafts. The site had under 100 users on Dec 14.
2. Yahoo's own API is ruled out, or it's ESPN drafts people want. P1 found Yahoo's API lists a league's draft picks, and one
   project that polls it reports running a few seconds behind the draft room (not tested by us). It needs Yahoo's approval
   (3 to 8 weeks reported) and a Pages Function for sign-in, but no extension, so for Yahoo it's the route to try first.
3. You accept the terms risk above.

## P1 and X1 together

- **P1 owns the paste import**, its player matching and its preview. X1 proposes no card of its own now.
- **X1 needs from P1** one importer that takes plain text and doesn't care where it came from. A bookmarklet or an extension
  could then be added without touching it.

## Not checked

This session couldn't open Yahoo, ESPN, Disney's terms, or Google's store and developer sites. Those points come from search
results that quote the pages, except [2], [3], [5] and the fee's existence in [6], read in the documentation's source files. How Yahoo's
and ESPN's roster and draft pages are built, and whether their text copies cleanly on a phone, needs someone signed in to look.

## Sources

1. https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/activeTab_permission
2. The same page, and https://developer.chrome.com/docs/extensions/develop/concepts/declare-permissions (requesting access later; search result)
3. https://developer.chrome.com/docs/extensions/develop/concepts/service-workers/lifecycle (read as the 2023 source file)
4. https://developer.chrome.com/blog/chrome-120-beta-whats-new-for-extensions
5. https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/manifest.json/externally_connectable
6. https://developer.chrome.com/docs/webstore/register (the fee; the $5 is from Google's community forum)
7. https://developer.chrome.com/docs/webstore/review-process
8. https://developer.chrome.com/docs/webstore/cws-dashboard-distribution
9. https://learn.microsoft.com/en-us/microsoft-edge/extensions/publish/create-dev-account
10. https://www.macrumors.com/2020/08/28/safari-web-extensions (2020)
11. https://developer.chrome.com/docs/webstore/program-policies/user-data-faq/ and `/limited-use/`
12. https://developer.chrome.com/docs/webstore/program-policies/trader-disclosure
13. https://bugzilla.mozilla.org/show_bug.cgi?id=866522 and https://www.github.com/mems/bookmarklets-context-menu/wiki
14. https://legal.yahoo.com/us/en/yahoo/terms/otos/index.html
15. https://disneytermsofuse.com/english/ and https://www.disneyplus.com/legal/disney-terms-of-use
16. https://chromewebstore.google.com/detail/fantasypros-win-your-fant/gfbepnlhpkbgbkcebjnfhgjckibfdfkc
17. https://support.fantasypros.com/hc/en-us/articles/115001362308
18. https://chromewebstore.google.com/detail/bedajlgghndfjocdbmhmkcdlpljaakad
19. https://www.draftsharks.com/kb/sync-troubleshooting

Phones: https://support.google.com/chrome/thread/469081090/extensions (Chrome on Android, Sept 2026). Edge and Firefox on Android do run
some extensions. Split view: https://developer.chrome.com/blog/split-view-api-extensions (built into Chrome since 145, Feb 2026).
