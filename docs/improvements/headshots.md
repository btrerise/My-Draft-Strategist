# Player headshots: a backup plan and the legal side (improvements H1)

Research only, 2026-12-14. I'm not a lawyer: this is what the sources say and where they're unclear, so you can
decide how much risk you're comfortable with. Sources are linked; anything I couldn't open from this session is
marked.

## In short

- **What the apps do today.** Both apps put a circle with the player's initials on screen and lay Sleeper's thumbnail
  (`https://sleepercdn.com/content/nfl/players/thumb/<sleeper id>.jpg`) on top (`js/mds/headshots.js`,
  `js/mls/lineup/headshots.js`). The browser fetches each photo straight from Sleeper: nothing is downloaded, stored
  or re-hosted (sw.js skips cross-origin requests), and exported images leave the photos out
  (`js/mls/trade/export.js`). A photo that fails removes itself and the initials show. Both apps already have a
  "Show Player Headshots" switch in Settings (`mds_show_headshots`, `mls_show_headshots`), on by default.
- **Backup.** If Sleeper blocks or moves the thumbnails, every circle turns to initials at once. Nothing breaks, but
  each row still asks Sleeper for a photo that will fail. There's no clean second source: ESPN's photos are under
  stricter terms than Sleeper's, and Sleeper's player map has an ESPN id for only **57 of the top 200** fantasy players.
- **Legal.** The realistic risk for a small, free site that only links to Sleeper's own copies is low, and the
  realistic worst case is an email asking you to stop, which a settings default can answer in minutes. The grey
  areas are real, though: the photos are someone's copyright, the players' likenesses are licensed as a group through
  the NFLPA, and Sleeper hasn't published terms for its image CDN.
- **Recommendation:** keep hotlinking Sleeper, add a small "stop asking after a block" guard, and send Sleeper the
  short email below (it already covers the tip-jar question from K1). Details and the other options are at the end.

## 1. Who owns what

**The photo itself (copyright).** A headshot belongs to whoever took it or bought the rights: the league, a team, an
agency such as Getty or AP, or a freelance photographer. Who owns NFL photos is contested even among those parties:
freelancers sued the NFL, Getty and AP over game photos, and the Second Circuit revived part of that case in 2018
([Spinelli v. NFL, 2d Cir. 2018](https://law.justia.com/cases/federal/appellate-courts/ca2/17-0673/17-0673-2018-09-11.html)).
I found nothing saying where Sleeper's thumbnails come from or under what licence it shows them.

**Linking to a photo versus copying it.** The site never holds a copy: the `<img>` tag tells the visitor's browser
to fetch it from Sleeper. Courts disagree on whether that counts as "displaying" the photo:
- The **Ninth Circuit** (which includes Arizona and California) uses the "server test": a site that doesn't store a
  copy doesn't display it. Set in *Perfect 10 v. Amazon* (2007) and reaffirmed in *Hunley v. Instagram* on 17 July
  2023 ([Venable summary](https://www.venable.com/insights/publications/2023/07/embedded-instagram-content-passes-the-server),
  [Copyright Lately](https://copyrightlately.com/ninth-circuit-affirms-server-test-in-instagram-embedding-case)). The
  court also noted the host "retains control over the image and is able to allow or disallow embedding", which is the
  backup question below in a sentence.
- A New York federal court rejected the server test in *Goldman v. Breitbart* (2018); it settled before appeal, so it
  binds no one, but it shows the rule isn't national
  ([Proskauer](https://newmedialaw.proskauer.com/2018/03/02/new-york-court-rebuffs-ninth-circuits-copyright-server-test-finds-embedded-tweet-displaying-copyrighted-image-to-be-infringement/)).

**The player's face (likeness / right of publicity).** Players assign their group licensing rights to the NFLPA:
any use of **six or more** current players' names or images on products, explicitly including fantasy games, goes
through NFL Players Inc., which has 65+ licensees (trading cards, video games, fantasy football)
([CBA Art. 47 via Over the Cap](https://Overthecap.com/collective-bargaining-agreement/article/47/section/4),
[NFL Players Inc.](https://Www.Wikipedia.org/wiki/NFL_Players_Inc.); nflpa.com itself isn't reachable from this
session). The CBA's wording is about products "sold at retail" and "promotional or premium items"; a free web tool
isn't clearly either, and nothing I found defines "commercial" for a free site with a tip jar.

**Names and stats are a different matter.** In *C.B.C. Distribution v. MLB Advanced Media* (8th Cir. 2007; the
Supreme Court declined to hear it) the court held the First Amendment lets a paid fantasy game use players' names and
statistics without a licence, because that information is public
([opinion](https://law.justia.com/cases/federal/appellate-courts/ca8/06-3358/063357p-2011-02-25.html),
[Loeb summary](https://www.loeb.com/en/insights/publications/2007/10/cbc-distribution--marketing-inc-v-major-league-b__)).
That covers the apps' text. It says nothing about photos, which are a likeness and less clearly protected. **The
initials fallback is therefore on the firmest ground of anything here.**

**Who has actually been pursued.** The NFLPA's suit against DraftKings (2024, about $65M) was a contract fight over
an NFT licence it had already signed
([NBC Sports](https://www.nbcsports.com/nfl/profootballtalk/rumor-mill/news/nflpa-sues-draftkings-for-roughly-65-million)).
The MLB players' union sued DraftKings and FanDuel for using player images to promote betting; both settled
([Front Office Sports](https://frontofficesports.com/mlbpa-draftkings-nil-lawsuit/)). Those are billion-dollar
companies using images to sell. I found no case against a free fan tool; that's absence of evidence, not a promise.

**How other free tools do it.** I couldn't verify this: their sites aren't reachable from this session, and the
searches returned nothing on their image sources. If you want this filled in, open a couple of free Sleeper tools,
right-click a player photo, and "Copy image address": a `sleepercdn.com` address means they hotlink the same way.

## 2. Sleeper

- **API** ([docs.sleeper.com](https://docs.sleeper.com/), re-read today): "free to use for non-commercial purposes";
  commercial use means contacting them about licensing; stay under 1,000 calls a minute. The docs **do** document
  image URLs on the same CDN, for user and league avatars (`sleepercdn.com/avatars/<id>`, `/avatars/thumbs/<id>`),
  which reads as an invitation to show those. **Player photos aren't mentioned.**
- **sleepercdn.com:** still no published terms. Its photos can't be read into a canvas from another site (F3 found no
  CORS header), so Sleeper allows showing them but not copying them in the browser.
- **Terms of use:** sleeper.com/terms redirects to `support.sleeper.app`, which this session can't reach. Worth a
  look from your own browser for any "framing", "scraping" or "content" clause; I can't quote it.
- **The tip jar.** Unchanged from K1: unclear, and only Sleeper can say. One email covers the API, the photos and
  the tips.

**Email to Sleeper** (to the address on docs.sleeper.com; it's hidden from scripts, so copy it from the page):

> Subject: Free fan site using the Sleeper API: non-commercial question
>
> Hi, I run mydraftstrategist.com, a free fantasy football companion for Sleeper users (a draft board and an
> in-season lineup helper). There are no ads, no accounts and nothing paid or locked; there's an optional Ko-fi tip
> jar. It reads your public API within your rate limits, and shows player photos by linking to your thumbnails
> (sleepercdn.com/content/nfl/players/thumb/<id>.jpg). Nothing is downloaded or re-hosted, and the photos are left
> out of any image people export. Two questions: (1) does an optional tip jar keep this non-commercial, and (2) are
> you fine with the photo links, or would you prefer we turn them off? Happy to change anything you ask.
> Thanks, [your name]

## 3. Other photo sources

| Source | What it is | Terms | Ids | Fits? |
|---|---|---|---|---|
| **ESPN** (`a.espncdn.com/i/headshots/nfl/players/full/<espn id>.png`, checked live via `site.api.espn.com`'s team roster JSON, which gives each player's id and photo URL) | 350x254 transparent PNGs | Disney's terms: personal, non-commercial; no automated access (support.md). **Stricter than Sleeper's.** | Sleeper's map has `espn_id` for 57 of the top 200 players (checked today: Bijan Robinson, Gibbs, Chase, Nacua all lack one). Full mapping means 32 roster calls a week and name+team matching. | **No.** Trades one unlicensed source for a worse one, for a large card. |
| **NFL.com / team sites** | Official headshots | NFL terms; no API | `gsis_id` (42 of top 200) | No. |
| **SportsDataIO and similar** | Licensed headshots (likeness cleared) | Paid, by quote | Their own ids (Sleeper carries `fantasy_data_id` for most players) | Only if the site ever goes commercial. |
| **Wikimedia Commons** | Free-licence photos | CC BY-SA etc., attribution each | None; by name | No: patchy, old, inconsistent. |

Ids Sleeper's player map carries (active QB/RB/WR/TE/K, 3,201 players, today): `sportradar_id` 3,178,
`rotowire_id` 2,955, `fantasy_data_id` 2,488, `yahoo_id` 1,549, `espn_id` 1,471, `gsis_id` 1,011. Coverage is worst
for exactly the players people look at most, so no id-based fallback works without name matching.

## 4. Risk today, and a sudden block

**A takedown, realistically.** The most likely forms, from most to least likely: Sleeper silently blocks other sites
(answers 403, or checks the referrer), which the apps already survive; an email from Sleeper, the NFLPA or a photo
owner asking you to stop; a DMCA notice to Cloudflare. A DMCA notice needs a copy on Cloudflare's servers to take
down, and there isn't one (Cloudflare forwards notices about content it doesn't host to the site owner;
[Red Points](https://www.redpoints.com/blog/cloudflare-dmca-takedown), a vendor blog). In every case the fix is the same
and quick: switch photos off by default (or remove the `<img>`), and reply that you have.

**What we should not do on a block:** work around it (strip the referrer, proxy or copy the photos). A block is
Sleeper saying no; respecting it is what keeps this low-risk.

**What the apps do on a sudden block today.** Each circle tries its photo, gets an error, and shows initials. On the
Lineup and Roster tabs or the Draft Board that's dozens of failing requests per screen, repeated on every redraw.
Harmless to users but wasteful, and it keeps knocking on a door Sleeper closed.

**Proposed guard (small):** count photo loads and errors for the visit; after, say, 8 errors with no successful load,
stop putting `<img>` tags on the page until the next visit (in memory, nothing stored). A single missing photo (a new
rookie) never trips it, because some photos still load.

## 5. Options (for your decision)

| Option | Risk | Cost | What users see |
|---|---|---|---|
| **A. Keep hotlinking Sleeper, add the block guard, send the email** (recommended) | Low; unchanged until Sleeper answers. If they say no, fall to C or D the same day. | ~3k card (guard + spec); email is yours to send | Nothing changes. On a block: initials, with no wasted requests. |
| **B. Add ESPN as a fallback** | Higher: adds Disney's stricter terms, and photos keep showing after Sleeper has said no. | ~15k: roster sync, name matching, a cache, a second style (ESPN's are wide PNGs) | Photos survive a Sleeper block, in a slightly different crop. |
| **C. Photos off by default** | Lower: fewer people request them; those who switch them on still hotlink | ~2k: flip two defaults, keep anyone's saved choice | Initials until someone turns photos on in Settings |
| **D. Replace photos with team-colored initials** | Lowest: no third-party images at all (team colors alone aren't logos) | ~6k: a 32-team color table, contrast-checked, legend line, screenshots re-taken | Colored circles with initials; no faces, more uniform rows |

**My recommendation: A.** The risk is low, the downside is quick to undo, and the guard plus Sleeper's answer turn
the open questions into known ones. Keep D on the shelf as the answer if Sleeper says no or a request arrives.
