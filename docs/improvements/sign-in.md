# Sign-in and syncing your phone and computer (improvements L1, research)

From the owner, 2026-11-08: consider a login, and look into its pros and cons. Written 2026-12-23. No app code changed.

## The short version

**Recommendation: no accounts. Build one small feature instead: send your setup from one device to another with a code.**
You chose this on 2026-12-23.

- **What it is.** On your computer you tap **Send to another device** and get a 12-character code. On your phone you type it
  (or open the link), check what's coming, and tap Replace. The code works once and stops after an hour.
- **Why it's enough.** Sleeper already keeps your leagues, and Import All brings them back from your username. What doesn't
  travel is what you add: rankings, manual leagues, settings and drafts. That's a hand-off now and then, not a constant sync.
- **What it keeps.** Nothing to sign up for, no emails or passwords for you to protect, and no monthly cost. Your data is
  locked on your device before it leaves, so the site stores only a scrambled copy it can't read.
- **What it doesn't do.** It isn't automatic: change your rankings on the computer and you send them again.

**One thing to fix sooner:** Safari can delete everything the site saved if someone goes seven days of using Safari without
tapping on the site [1]. In the off-season that could be most iPhone visitors who use the site in a Safari tab. A small card
below covers it.

## The problems a sign-in would solve

| Problem | Today | Does it need an account? |
|---|---|---|
| Rankings loaded on the computer aren't on the phone | Export a file, get it to the phone, import it; or upload the rankings twice | No, a code does it |
| New phone, or a cleared browser | Lost unless you exported a backup. Sleeper leagues come back with Import All | Only an account or a saved copy fixes it with nothing done beforehand |
| Safari clears an unused site | Same | Mostly no: a reminder to back up, or the Home Screen app |
| Changes appear on both devices by themselves | No | An account, or two devices linked once |
| Push alerts with the site closed (N5 to N7) | Planned | No: each browser signs up for its own alerts |
| Supporter perks (K7) | An honor switch, only if you start a membership | No |
| Yahoo leagues | Waiting on your mid-May decision (P1) | Yahoo's own sign-in, which wouldn't sync anything |

So nothing on the runbook is waiting for accounts.

## The options

Sizes are my estimates. "Cards" are runbook cards.

| Option | What you get | Build | Monthly cost | What you'd be holding | Verdict |
|---|---|---|---|---|---|
| **A. Send with a code** | A copy, when you ask for it | **1 card** (~14k) | $0 | Scrambled copies, for an hour | **Build** |
| **A2. Linked devices** | Link once with a code, then changes sync by themselves | 3 more cards | $0 | Scrambled copies, kept for as long as devices are linked | Later, if A gets real use |
| **B. Passkey or email link** | Automatic sync, and your data back on a new phone | 5 to 6 cards | $0 with passkeys only; $5 once it sends email | Accounts, and an email address for each | No |
| **C. Sign in with Google** | Same as B, familiar button | 4 to 5 cards | $0 | Accounts tied to Google identities | No |
| C, with Apple too | Same | 1 more | About $8 ($99 a year) [2] | Same | No |
| **D. Sleeper username as the login** | Looks free | n/a | n/a | Data anyone could open | **Never** |
| **E. Your own Google Drive** | The site saves a backup file to your Drive | 3 cards | $0 | Nothing | No, but the best of the rest |
| Keep today's backup file | What you have now | 0 | $0 | Nothing | Stays, as the safety net |

**A2, linked devices.** The hard part is deciding who wins when both devices changed. Rankings, locks, leagues and drafts would
each need a rule, and a wrong one silently loses someone's work on a Sunday morning. Losing every linked device loses the data.

**B, passkeys or email.** Passkeys have no password to steal, but moving between an iPhone and a Windows computer still trips
people up, and someone who loses theirs needs a way back in, which means email. Cloudflare's free plan sends email only to
addresses you've verified yourself; anyone else needs the $5 plan [3]. You'd also take on account recovery, deleting accounts on
request, a real privacy policy, and support questions.

**C, Google or Apple.** Google handles passwords and recovery. You'd register the site with Google, and still run the database,
the sync rules and the privacy side of B. It also changes a site that tells people nothing identifies them.

**D, the Sleeper username.** Sleeper's API has no sign-in: "We do not perform authentication" [4]. League mates can see your
username, so any of them could open or overwrite your data.

**E, Google Drive.** Google offers a hidden folder for an app's own data, in its lightest permission group [5]. But a browser-only
site's access runs out after about an hour [6], so it would keep asking, and it only helps people with Google accounts.

## What would travel, and how big it is

I measured this on 2026-12-23 in Chromium: Lineup Strategist with 20 synced 12-team leagues (made-up teams, Sleeper's real player
list) and a 400-player ranking list.

| What | Size in the browser | Compressed and locked |
|---|---|---|
| Everything in Lineup Strategist | 855 KB | **116 KB** |
| The saved rankings alone | 139 KB | 28 KB |

Locking and unlocking it gave back exactly the same data. More ranking sets add roughly 28 KB each at most. Your real backup
will differ, and I didn't measure Draft Strategist's drafts.

- **Goes:** what Export Backup saves today, minus the per-device things below.
- **Stays:** the "don't count this device" choice, the T-Score cache, saved Sleeper responses (IndexedDB), and small per-device
  things such as folded sections, dismissed tips, sync logs and alerts already sent. Export Backup includes those last ones, so
  S69 needs its own list of per-device keys in `keys.js`, left out of what's sent and kept as they are on the receiving device.
- **Worth knowing:** a backup holds your Sleeper username, league mates' team names and rankings you may have paid an analyst for.
  That's the reason for a one-time code instead of a link that stays up: it's for your own devices, not for passing rankings around.

## How the code would work

1. Your browser makes a random 12-character code (no look-alike letters) and derives two things from it: a lookup name and a key.
2. It compresses and locks the data with that key, then sends the lookup name and the locked data to a small Pages Function.
   The code itself never leaves your device.
3. The Function stores it in Cloudflare KV, set to delete itself after an hour. The site already uses KV for the ADP lists.
4. The other device derives the same two things from the code, fetches the data, unlocks it and shows what's in it: "20 leagues,
   3 ranking sets, from Dec 23". Replace builds on F39's restore, which puts the old data back if anything fails.

**Security, sized for a one-person project**

| Risk | Answer |
|---|---|
| Someone guesses a code | 12 characters from 32 is about a billion billion combinations, for one hour |
| Cloudflare or a leak exposes the stored copy | It's locked, and the key isn't there. Deriving the key is made slow on purpose, so guessing offline isn't practical either |
| Someone uses it as free file storage | A size cap (about 1 MB), one hour, one use, and Cloudflare's one free rate-limit rule [7] |
| Someone floods it | The free plan stops at its daily limit and doesn't bill: 1,000 saves a day [8], shared with the ADP lists, which would then keep their last saved copy |
| The code in a link reaches visitor counts | The link carries it after `#`, which browsers don't send, and the site already tells Umami to leave that part out (`excludeHash`) |
| Tampered code on our own site | Not solved by this, or by any sign-in: whoever can change the site can read what it shows. W13's content rules help |

**Things the card has to handle**
- **Replace must clear only what was sent.** F39's `replaceOwnedKeys` deletes every key the app owns first, so a rankings-only send
  through it as it is would wipe the phone's leagues and settings. It needs a narrower key filter: the ranking keys for
  rankings only, and everything except the per-device keys for a full send. Which leagues use which ranking set is saved on
  each league, so rankings only also has to match those up. Test both on a device that already has data.
- **An iPhone's Home Screen app has its own storage, apart from Safari** (found in A1). A link opens in Safari, so the installed app
  needs the typed code. For the same reason I'd leave out a QR code at first.
- KV can take up to a minute to show a new entry elsewhere in the world [9], so a miss should say "try again in a moment".
- The app replaces an address ending it doesn't know with `#setup` (X1), so the link has to be read before that.
- Both Guides' privacy lines need a sentence on what's sent, that it's locked, and when it's deleted.

## Cards I'd propose

IDs are the next free ones after P1's S67 and S68; the coordinator can renumber.

1. **S69, Send to another device** (~14k). Both apps, under Backup & Restore, plus "Have a code?" on the first-visit
   screen. After F40, which touches the same saves. **Land by mid-July**, before drafts. Asks you: everything, or a choice of
   rankings only (my suggestion: offer both, since rankings are the weekly case). You'd add the rate-limit rule in Cloudflare.
2. **F55, Keep saved data from being cleared** (~4k). Ask the browser to protect the site's storage (one built-in request, which it
   may refuse), and suggest a backup when the season ends, worded for Safari. **Land in January**, before the quiet months.

**When to look at A2 again:** next October, if Umami shows people sending more than once or twice a season, or people ask for it.
**When to look at accounts again:** only if you start a paid membership or something people share between them, such as Q3's
commissioner tools.

## Not checked

- Nothing was tried on a real iPhone. MDN describes Safari's seven-day rule; I couldn't open WebKit's own page. Home Screen apps are
  reported to be safe from it in practice [10], and nothing I found promises that. No one has reported losing data here.
- Google's pages were blocked, so [5] and [6] come from search results.
- How many visitors use two devices. Umami doesn't track people across devices, so there's no number to go on.
- Not legal advice on privacy rules.

## Sources

Cloudflare, MDN and Sleeper pages were read on 2026-12-23. The rest are search results.

1. https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria ("Proactive eviction")
2. https://discussions.apple.com/thread/254664133 and https://developer.apple.com/forums/thread/731600 (search results)
3. https://developers.cloudflare.com/email-service/platform/pricing/
4. https://docs.sleeper.com/
5. https://developers.google.com/workspace/drive/api/guides/api-specific-auth (search result)
6. https://docs.cloud.google.com/docs/authentication/token-types (search result: user tokens last an hour)
7. https://developers.cloudflare.com/waf/rate-limiting-rules/ (free: one rule, counted per IP over 10 seconds)
8. https://developers.cloudflare.com/kv/platform/pricing/ and `/kv/platform/limits/` (free: 1,000 writes and 100,000 reads a day, 1 GB,
   25 MB an entry); https://developers.cloudflare.com/pages/functions/pricing/ (100,000 Function requests a day)
9. https://developers.cloudflare.com/kv/concepts/how-kv-works/
10. https://www.theregister.com/2020/03/26/apple_relax_were_not_totally/ and https://developer.apple.com/forums/thread/710157 (search
    results; the second is one developer reporting a loss anyway)
