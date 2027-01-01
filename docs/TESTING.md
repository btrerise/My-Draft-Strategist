# Testing and working in this repo

How to run the checks, how they work, and the conventions that keep the three pages working. Written in
refactor chunk 10A (updated for 6C in 10B) from the lasting parts of [`docs/refactor/LOG.md`](refactor/LOG.md),
which still has the full history (look up an entry by its chunk ID when this guide points to one).

## Start here

Read only what your kind of card needs (this guide is 50 KB; don't read it whole). `grep '^#' docs/TESTING.md` lists the headings.

- **Every card:** "The checks" (what to run, and when the full suite runs) and "Conventions". Open `docs/improvements/LOG.md`
  for its standing rules (first 20 lines) and **grep its index for your card ID and the cards you build on**; never read
  the file or `docs/improvements/log/` whole. Your own entry is short: about 40 lines (3 KB).
- **Bug fix:** the test that shows the bug first ("How the tests work"), then the spec or unit test for the area.
- **Visual card:** "Screenshots", "Accepting an intended visual change", and "Cloud sessions: let CI re-take them".
- **Research card:** no code. Conventions only if you propose one; the answer goes in LOG (short) and the runbook page.
- **Docs-only card:** nothing else. Docs-only pull requests pass CI in seconds (see "CI, docs-only pull requests").

## The checks

All dev tooling lives in `tests/` (its own `package.json`, so the site's root never has one). From the repo root:

```sh
node scripts/check-precache.mjs              # sw.js PRECACHE_ASSETS vs. what the pages load
node scripts/check-cache-name.mjs            # sw.js CACHE_NAME vs. origin/main's (fetch first; only if served files changed)
node --test                                  # unit tests in tests/unit/ (Node 22+)
cd tests && npm ci && npm run check          # all of it: precache + unit tests + Playwright
```

| Command (in `tests/`) | Runs | In CI |
|---|---|---|
| `npm run check` | check-precache, `node --test`, then every Playwright spec | yes |
| `npm test` | Playwright only (smoke, feature specs, screenshots) | via `check` |
| `npm run unit` | unit tests only | via `check` |
| `npm run precache` | check-precache only | via `check` |
| `npm run test:update` | Playwright, rewriting screenshots that fail | no |
| `npx playwright test -c webkit.config.mjs` | the phone specs in Safari's engine (see "Safari's engine") | yes, not required yet |
| `npm run compare-css` | computed-style comparison against `origin/main` (~7 min) | no, opt-in |
| `npm run pxdiff` | pixel comparison of PNG folders, or of repeated screenshot runs | no, opt-in |
| `npm run perf` | Lighthouse load numbers for the three pages, PageSpeed's mobile setup (~15 s a run) | no, opt-in |
| `npm run perf:tabs` | tab-switch timing with 21 leagues on a 4x-slowed CPU | no, opt-in |
| `npm run perf:leagues` | league-switch timing on each tab, and what a switch rewrites, the same way | no, opt-in |
| `npm run og-images` | redraws the link-preview PNGs (`images/og-*-N.png`, improvements K3; see the tool's header) | no, opt-in |

- **CI:** `.github/workflows/check.yml` runs the same checks as `npm run check` on every pull request and every push
  to `main` (ubuntu-24.04, Node 22, Playwright's own Chromium), in parallel jobs (improvements W6; was one job of 25 to
  31 minutes): `changes` (the docs-only test below), then `playwright`, a matrix of 4 shards
  (`npx playwright test --shard=N/4`, each with its own checkout, `npm ci`, browser install and rendering-environment
  step; shard 1 also runs check-precache and `node --test`), then `check`, which waits for both and passes only if
  every shard passed (or the pull request was docs-only). **`check` is the one required status**, so branch protection
  never needs to list the shards; keep that job's name. Playwright splits the tests evenly by count, so the shards
  come out within about two minutes of each other; if one grows past about 10 minutes, add a shard (the matrix list,
  the `/4` in two places and the job's name). When a shard fails, its `playwright-results-shard-N` artifact has the
  HTML report and `test-results/`, which holds each failed screenshot's expected, actual and diff PNGs. No secrets are
  needed: the tests stub every outside request.
- **CI, docs-only pull requests** (improvements W1, owner's list, 2026-11-12): `check`'s first step lists what the
  pull request changes (`git diff --name-only --no-renames` between main's tip and GitHub's merge commit). When every
  changed path is under `docs/`, or ends in `.md` and isn't under `tests/`, `scripts/` or `.github/`, it sets
  `docs_only=true`, every later step is skipped, and `check` passes in seconds. Anything else runs the full suite as
  before: an app file, `llms.txt`, `robots.txt` or `sitemap.xml` (the site serves them), a rename or deletion whose
  old or new path isn't docs, or anything the step can't tell (no merge commit, a failed diff, a path with unusual
  characters). **Pushes to `main` always run the full suite** (owner's choice). The run's summary says which way it
  went and why, with the changed files. **Never use `[skip ci]` or `paths-ignore`** for this: branch protection
  requires `check`, and a workflow that doesn't run never reports it, so the pull request would wait forever. The
  `changes` job does the test; the shards skip when it says docs-only, and `check` (`if: always()`) still reports. A
  new job in `check.yml` needs the same `if: needs.changes.outputs.docs_only != 'true'` and a place in `check`'s
  `needs`.
- **CI, CACHE_NAME** (improvements W11): when a pull request changes a file the site serves, shard 1 also runs
  `scripts/check-cache-name.mjs`, which fails unless the branch's `CACHE_NAME` is higher than `main`'s at that moment.
  Served means anything except docs (the list above), `tests/`, `scripts/`, `functions/` and dotfiles; the `changes`
  job decides, in the same `case` as the docs-only list. It isn't part of `npm run check`, since a branch that changes
  nothing served would fail it. A green pull request isn't checked again when another one merges: if both raised
  `CACHE_NAME` to the same number, update the second to the latest main, raise it again and push.
- **CI, screenshots only:** `.github/workflows/update-screenshots.yml` (improvements S38) re-takes the baselines a
  change is meant to touch on CI's renderer and commits them to the branch, before the pull request. It must be told
  which PNGs to expect and fails, committing nothing, if any other screenshot changed. It doesn't replace `check`.
  Steps: "Cloud sessions: let CI re-take them before the pull request", below.
- **While iterating, and before a pull request: only what you touched. The full suite runs in CI** (owner's decision,
  2026-12-27, improvements W14; it used to run once in the session too, which had grown to about an hour).
  - **Every push:** check-precache, `node --test --test-reporter=dot` and
    the specs for the code you changed (`npx playwright test <spec> …`, a minute or two). Outside CI, output is quiet
    (improvements W3): `node --test --test-reporter=dot` prints a row of dots and then nothing but its summary (a bare
    `node --test` prints about 165 KB of TAP when piped, so use the flag), and Playwright's config uses the dot
    reporter, so a passing run is the dots plus `N passed (time)`. A failure still prints in full, with its error and
    the trace paths. Run `npm ci` in `tests/` first: without it `tscoreInSeason.test.mjs` fails on `papaparse`.
  - **When the owner asks for the pull request:** the same, with the specs for everything the branch changed. For a change
    every page shares (`css/base.css`, `js/shared/`), add a spec or two for each page. Say in your summary that CI has
    the full run, watch it, and fix what it finds.
  - `npm run check` still runs everything (about half an hour in a cloud session), if the owner asks for it.
- **Node 22 or newer**, and run `node --test` with no arguments (from the repo root or `tests/`). The tests import
  the app's `.js` ES modules directly, and with no root package.json Node has to detect module syntax itself.
  `node --test tests/unit/` doesn't work (Node 22 treats a directory argument as a file); for one suite use
  `node --test tests/unit/rankingsParser.test.mjs`. One Playwright spec: `npx playwright test mls-sim.spec.mjs`.
- **Chromium:** Claude Code cloud sessions have it preinstalled at `/opt/pw-browsers`; don't run
  `playwright install` there. Elsewhere (CI, a laptop): `npx playwright install --with-deps chromium`. The pinned
  `@playwright/test` (1.63.0) uses Chromium 153, revision 1243, and so does CI. **The cloud image's folder for 1243 holds Chrome
  159**, which hid a bug only 153 has (improvements S20). The image keeps the 153 build in
  `/opt/pw-browsers/headless_shell_as_downloaded`, so `tests/browser.mjs` asks each browser its version and launches that one
  (improvements W20). The image can change again: `cd tests && node render-env.mjs` says which version the tests launch and whether
  it's CI's (or run the browser with `--version`; never trust the folder's name). If the image has no 153, the tests run on what's there
  (S23). `visual.spec.mjs` fails with one message rather than 42 diffs when the browser or the fonts differ, and in a cloud session the fonts do (below).
  Compare main and your branch for screenshots (below) and treat a failure that main shows in the same container as
  the container's, not yours.
- **check-precache** (`scripts/check-precache.mjs`) walks the import graph from each page's scripts, adds
  `new Worker()` targets, and diffs the result against `PRECACHE_ASSETS` in `sw.js`.

## How the tests work

- **Server:** `tests/serve.mjs` serves the repo root with real 404s (the body is `404.html`, as Cloudflare Pages serves
  it; `not-found.spec.mjs`) and the site's own `_headers`. Playwright starts it on port 4173
  (`reuseExistingServer`, so a server already on that port is reused).
- **Stubs** (`tests/helpers.mjs`): every request that leaves localhost is intercepted.
  - PapaParse, html2canvas and SheetJS are the site's own files (`js/vendor/`), so they load as they do for users. Specs that
    look inside an image export serve html2canvas with a recording wrapper, from `tests/node_modules` (the same 1.4.1).
  - Sleeper API calls are answered from `tests/fixtures/sleeper/*.json`, generated by
    `node tests/fixtures/sleeper/make-fixtures.mjs`: a 2-team "Fixture League" for user `mds_test`, 2026 week 2,
    with six free agents and week-2 matchups (0 points: before kickoff). Since improvements S21 it also writes a second,
    dynasty league ("Second Fixture League", id …021, its own `league2*.json` routes) and mid-Sunday and final matchups
    (`league-matchups-live.json`, `-final.json`) that `mls-this-week.spec.mjs` serves. **Edit the generator, not the JSON.** A Sleeper URL with no fixture
    gets a 404 and is recorded in `unmocked`; the MLS sync test asserts that list is empty, so a new endpoint fails
    loudly until you add a route in `SLEEPER_FIXTURES` and a file in the generator.
  - Everything else (MathJax, Ko-fi, FantasyCalc, Google Sheets, headshots) is aborted, and so is the site's own font
    (`fonts/*.woff2`, self-hosted since improvements S17, as Google Fonts was blocked before it). `fonts.spec.mjs` lets
    it load and checks it.
    `/api/ffc/*` (the Pages Function in `functions/`) isn't run by `serve.mjs`, so it 404s unless a spec stubs it
    (`stubFfc` in `mds-sync.spec.mjs`).
    `/api/fantasycalc` (the other Pages Function) is aborted unless a spec stubs it with `page.route()`: Analyze Trade
    fetches market values by itself (improvements S38), so an unstubbed test sees the "couldn't load" line.
- **Readable text:** `contrast.spec.mjs` (improvements M6) fails on words under 4.5:1 on any tab. For words in a strong hue use
  `--red-text`, `--purple-text`, `--blue-text` or `--pos-def-text` (css/base.css), not the fill and border colors.
- **Fixed clock:** 2026-09-15T16:00Z, so "Updated 3 days ago" labels and season logic don't drift.
- **What fails a test:** any uncaught exception, any `console.error`, any local HTTP status ≥ 400, or the fatal
  boot banner (`#mds-boot-error`). `openApp()` checks right after load, so a broken import names the missing file.
- **Seeded states:** `seedMds()` pastes `fixtures/rankings.csv` (24 players), saves it from the upload preview and
  makes 5 picks. `seedMls()` syncs the fixture league. `loadMlsRankings` uploads MLS rankings; `seedSimRandom`
  seeds `Math.random` so simulator numbers can be pinned. Pre-change storage snapshots live in
  `tests/fixtures/pre-6b/` and `tests/fixtures/pre-9a/` (each spec's header says how they were made).
- **`callApp(page, name, ...args)`** calls a function the page's entry module exports (`js/mds/main.js` on `/`,
  `js/mls/main.js` on `/lineup/`). It `import()`s the same URL the page loaded, so it gets the page's own module
  instance and runs exactly what the buttons run; nothing needs to be on `window`. To call a new function from a
  test, export it from that `main.js`. `showTab(page, id)` uses it. On T-Score, `showTScoreTab` clicks the tab's
  nav button.
- **View transitions** (improvements S16): a tab switch, your own league switch and a League Command Center fold or
  move can animate (`js/shared/ui/viewTransition.js`), so the DOM changes a frame after the tap and `<html>` carries
  `data-vt-busy` until the animation ends. `transitionsDone(page)` waits for that: `showTab()` and the screenshots'
  `shot()` call it; call it yourself before reading the DOM synchronously (an `evaluate`, not an auto-waiting
  `expect`) after a tap or key that switches. Don't turn transitions off for a spec to get around it.
  `view-transitions.spec.mjs` covers the transitions themselves.
- **Smooth scrolls** (improvements F62): when a tap makes the page glide, wrap it in `afterGlide(page, action)`
  (`helpers.mjs`) before you scroll, tap or measure. In Chrome a jump made mid-glide can end a few pixels off.
- **Waiting for a layout** (improvements F66): don't count `requestAnimationFrame` calls. On a busy computer Chrome can run
  five before it lays the page out, so a `ResizeObserver` in the app hasn't run yet. Wait for one of your own on the same
  element (`fillIn` in `league-switch.spec.mjs`), or poll.
- **The mouse stays where a test last clicked** (improvements W17): what's under it is hovered, and in Safari's engine the hover
  moves on a moment after the page has. Before measuring a page's width, `page.mouse.move(0, 0)`.
- **Holding on to an element after a sync** (improvements F68): `seedMls()` can return before the week's scores are in, and
  they redraw the League Command Center once. Locators find the new element by themselves; a DevTools node id or an
  element handle doesn't. Wait for `mls:playoff-brackets` first, as `tap-feedback.spec.mjs` does.
- **Lineup Strategist downloads Scout and the Simulator in the background** after it has painted (improvements S20), so a test can end, or
  reload, in the middle of it (improvements W20). A route handler that waits for the network (`route.fetch()`) can then fail a test that had
  passed: answer from disk, as `seedSimRandom` does. In Safari's engine a reload that cuts the Simulator's worker file off logs "Monte Carlo
  worker error": before a second reload, wait for that file, as `mls-freshness.spec.mjs` does.
- **Page changes** (improvements S18): `/`, `/lineup/` and `/t-score/` fade into each other (cross-document view
  transitions). Three things to keep: (1) the opt-in, `@view-transition { navigation: auto; }`, is an **inline
  `<style>` in each page's head**, not in `css/base.css`: in Chromium a stylesheet's opt-in was lost on pages that load
  module scripts (no transition ever started), an inline one is kept. (2) Chrome takes the new page's first picture
  at its first render, but the apps fill in the header's name and the Dashboard from their startup (MLS at `load`,
  MDS at DOMContentLoaded). So a head script on `index.html` and `lineup/index.html` loads the app as a
  render-blocking module when `navigation.activation` says the visit came from another page of the site (not a reload,
  not a first visit, motion allowed); MLS also sets `__vtEarly`, which runs its startup as soon as `main.js` has
  loaded (`js/mls/main.js`, last lines). That costs about 0.5 s (1 s at a 4x slowdown) before the new page appears,
  with the old one still showing; direct visits start as before. T-Score's data comes from the network and isn't
  waited for. (3) Specs read the transition from a `pagereveal` listener added by an init script
  (`viewTransition` is null without motion or without the opt-in); see `view-transitions.spec.mjs`, "Between the three
  pages". A page wider than the screen aborts the transition on phones: every page's tabs are checked at 320 and 390px.
- **Unit tests** (`tests/unit/`) import app modules by relative path. MLS modules that pull in the whole page can
  be loaded with the resolve-hook stubs in `tests/unit/helpers/playersEnv.mjs` (LOG 9C).
- **Another week on the Scoreboard** (improvements S21, S28): the Scoreboard's arrows (‹ Week 7 Recap ›) step back to
  earlier weeks, each with its own scoreboard and matchups (the rest of the app stays on Sleeper's week). Opening
  `/lineup/?week=6` starts it on week 6, with a notice saying so; the tests use it. `mls-this-week.spec.mjs` covers both.
- **Animations** (improvements W14): on a pull request and in a session, specs run with Reduce Motion, because drawing the
  animations took about a third of the processor time. A spec about how something moves says `test.use(MOTION)` at its
  top (`helpers.mjs`), or `page.emulateMedia({ reducedMotion: 'no-preference' })` in one test; so does one that Reduce
  Motion itself would change. On `main`, after each merge, CI runs every spec with the animations on (`TEST_MOTION=1`, which
  works in a session too), and so do the WebKit checks. If `main` goes red on something the pull request passed, try that first.
- **Four tests at a time** (`workers` in `playwright.config.mjs`), so a page can be slow to fill in. An element read once can be
  replaced by a redraw before you tap it: wait for one that stays (`exportsOnce` in `export-hangs.spec.mjs`). The Scoreboard redraws
  about three times as it opens: wait for the last (without playoff chances, `settled` in `mls-root-for.spec.mjs`, improvements W16).
  To read its styles, use `toHaveCSS`, which finds the element again on each try: a replaced element's `getComputedStyle` is all
  empty (improvements W18).
- **Widths:** every Playwright test runs twice, as `desktop` (1280×900) and `phone` (390×844, touch).

### Safari's engine (WebKit)

- **What runs** (improvements W7, owner's choice 2026-12-23): every spec but the screenshots, at phone width with an iPhone's
  settings, in Playwright's WebKit, the engine of every browser on an iPhone or iPad. On each pull request `check.yml`'s
  `webkit` job runs it in 4 shards ("Safari's engine (shard N of 4)"). It isn't in `check`'s `needs`, so a failure shows
  but doesn't block a merge. **After two steady weeks, make it required:** add it to `check`'s `needs` and its result test.
- **Config:** `tests/webkit.config.mjs`. Its project is called `phone` too, so a spec's phone branches apply. For what
  WebKit really can't do, `test.skip(browserName === 'webkit', 'the reason')` (DevTools, a mouse wheel, a service worker's own
  requests). One retry: a test that passes the second time is listed as flaky.
- **Cloud sessions have no WebKit**, and `playwright install` isn't for them: `npx playwright test -c webkit.config.mjs` says
  so and stops. A WebKit failure is worked on through CI (its `webkit-results-shard-N` artifact).
  To look into a layout failure there, `apt-get install webkit2gtk-driver` gives a close relative: save the tab's HTML from Chromium (scripts
  out, a `<base>` in), open it through `WebKitWebDriver`, and set `font-family: 'DejaVu Sans'`, CI's fallback font in that engine (M8).
  A Chromium failure that only CI shows is often its fonts, too: run the spec with CI's font rules ("When your machine can't reproduce the
  baselines", below).
- **It isn't an iPhone.** Outside services are stubbed, the site's fonts are blocked as in the other specs (Linux's stand-in is
  wider), and the on-screen keyboard and VoiceOver aren't there. So, by hand, now and then:

**By hand, with VoiceOver** (improvements W7; write what you find in the W7 entry of `docs/improvements/LOG.md`). On an iPhone:
Settings > Accessibility > VoiceOver. On a Mac: Cmd+F5. On a Windows PC, NVDA is the free one. Swipe right (or press the down
arrow) to move, double-tap (or Enter) to open.

1. **Snackbar.** Lineup Strategist, load rankings: "Rankings loaded" is read out without moving you, and its ✕ can be reached.
2. **Sync All's progress bar.** Dashboard, Sync and optimize: it says it's syncing and how far now and then, not at every step.
3. **A tooltip with bullets.** Any "i" with a list: the text is read as a list, and you can leave it.
4. **A sheet.** Lineup tab, tap a player's name: the title is read first, you can't swipe out to the page behind, and closing puts
   you back on the name.
5. **The Guide's contents.** Tap a section: you land on its heading. "Back to contents" takes you back.
6. **Page to page, VoiceOver off** (Safari 18.2 or later). Menu, from Draft Strategist to Lineup Strategist to T-Score and Back: each
   page fades into the next, with no white flash.

### Screenshots

- **The light theme** is shot at phone width only (`phone/light-….png`, the owner's choice in improvements M19: it changes colors, not layout).
  A change that shows in a phone screenshot usually changes its light twin too: name both for `[update screenshots: …]`.
- `visual.spec.mjs` takes 21 screenshots per width (42 PNGs) into `tests/baselines/linux/{desktop,phone}/`. Except the Guides, which are shot in parts of 8,000px
  (`<name>-part1.png`, ...; improvements G1): one full-page capture of the phone Guide painted only its first 16,464px. A Guide that
  grows past a part boundary gets a new `-partN.png`, so name it in the `[update screenshots: ...]` list.
- **Tolerance** (owner's decision after 0C, in `playwright.config.mjs`): any colour change counts
  (`threshold: 0`) and at most 10 pixels may differ per PNG (`maxDiffPixels: 10`). Don't loosen it without the
  owner.
- **Repeatable rendering:** every screenshot is pixel-identical from run to run, thanks to two things. Keep both in
  any new screenshot code:
  - **Full raster:** `visual.spec.mjs` launches Chromium with `--disable-partial-raster` (0C). Partial raster
    left tiles of a page half-drawn on some runs.
  - **Parked mouse:** `shot()` moves the mouse to (0, 0) before each capture (8D). After a click, a re-render can
    put a new element under the pointer, and whether its `:hover` style makes it into the PNG depends on timing.
  - `tests/hide-transient.css` hides what depends on timing rather than on the code (the toast); animations are
    disabled and the caret hidden.
- **Baselines are Linux only.** The site's font (Outfit) is blocked, so text uses the OS's fallback fonts, and only the Linux
  ones are committed (`baselines/linux/`). On Windows (or macOS), Playwright finds no baselines for that OS: run
  `npx playwright test --ignore-snapshots` there, which still runs every test and skips only the pixel comparisons,
  and leave screenshots to CI and the cloud sessions. A plain run fails and writes `baselines/win32/` (or
  `darwin/`); `.gitignore` keeps those out of commits. CI runs on
  ubuntu-24.04 with Playwright's `--with-deps` font set; the cloud sessions have the same plus extra fonts and rules (below).
- **The rendering environment is checked** (`tests/render-env.mjs`, 10A). `BASELINE_ENV` there records what the
  Linux baselines were made with: Playwright 1.63.0 (Chromium revision 1243) on Ubuntu 24.04 with CI's fonts (no
  `56-prefer-inter.conf` or `12-unhinted-grayscale.conf` in `/etc/fonts/conf.d`, which the cloud image has had since
  2026-10-03; checked since 2026-11-05, so a cloud session gets one message instead of 42 diffs). On Linux,
  `visual.spec.mjs` fails before taking any screenshot if this machine differs, naming what changed, and CI checks
  it in its own step ("Rendering environment matches the baselines", which also prints both, plus the runner
  image). `cd tests && node render-env.mjs` shows the same locally. The runner image's weekly version isn't
  checked; if CI's screenshots ever fail with the check green, compare the fonts first.

### Upgrading Playwright or the CI runner

A new Playwright version brings a new Chromium, and a new Ubuntu brings other fonts, so either changes how text
renders. Do it as its own PR, with no app changes in it:

1. Change the version (`@playwright/test` in `tests/package.json`, then `npm install` to update the lockfile) or
   the runner (`runs-on` in `.github/workflows/check.yml`).
2. Update `BASELINE_ENV` in `tests/render-env.mjs` to match.
3. Re-take every baseline in a cloud session: `npx playwright test visual.spec.mjs --update-snapshots=all`. First
   check that `/opt/pw-browsers` has the new Playwright's Chromium revision (`ls /opt/pw-browsers`); if it doesn't,
   the cloud sessions can't render the new baselines yet, and upgrading would leave them unable to run the
   screenshot tests. For a runner change, the cloud sessions must run the same Ubuntu, or the two will disagree.
4. Check the PNGs by eye (`npm run pxdiff -- <old> <new> --crops <dir>` against a copy of the old ones): only
   text and anti-aliasing should move. Then `npm run pxdiff -- --runs 5` to confirm the new renders repeat.
5. Push and make sure CI's screenshots pass too before merging.

### Accepting an intended visual change

A change that isn't meant to be visible must leave every screenshot identical. If yours *is* meant to change how
something looks:

1. `cd tests && npm run test:update`. It rewrites only PNGs whose comparison fails, so a change of 10 pixels or fewer
   can be left out. If yours might be that small, run
   `npx playwright test visual.spec.mjs --update-snapshots=all` and keep only the PNGs your change explains
   (`git checkout -- <png>` for the rest).
2. `npm run pxdiff -- --runs 1 --crops <dir>` lists exactly the PNGs your change touches, with side-by-side crops.
   Anything else it lists means rendering has become unrepeatable again: that's a bug to fix, not drift to accept.
3. Look at each changed PNG, then list them (and why) in your commit message or PR.

**Cloud sessions: let CI re-take them before the pull request** (improvements S38, 2026-11-11; before it, every
visual change cost a red CI run just to get CI's pixels). `.github/workflows/update-screenshots.yml` runs
`visual.spec.mjs` on CI's renderer with `--update-snapshots=changed` and commits the PNGs that changed to your branch.
1. Find the PNGs your change touches, as below (main and your branch rendered in the same container, `npm run pxdiff`).
2. Start the workflow on your branch once the code is final, **naming those PNGs** (paths under
   `tests/baselines/linux/`): push a commit whose message contains, on one line,
   `[update screenshots: desktop/mls-league-scout.png phone/mls-league-scout.png]` (your last real commit, never an
   empty one), or run "Update screenshots" from the Actions tab for the branch with the same list (needs the file on
   main).
3. **The list is the guard.** If any screenshot you didn't name changed, the job fails and commits nothing: that's an
   unintended visual change (or a wrong prediction) to find and explain, not a baseline to accept. Its PNGs are in the
   run's `retaken-screenshots` artifact. Never add a name to the list just to get past it.
4. When it succeeds, `git pull` and open each PNG in its commit: different only where your change is. List them in LOG.
5. Then open the pull request: `check` runs on the new baselines and should be green the first time. Do it in this
   order: a commit the workflow pushes doesn't start `check`, so on a pull request that's already open, push one more
   real commit afterwards.
It never runs on main, and it doesn't replace looking at the images.

**When your machine can't reproduce the baselines** (Claude Code cloud sessions since 2026-10-03, whose image adds
font rules CI doesn't have; see docs/improvements/LOG.md, F1 and S9). First try CI's font rules. With them and CI's Chromium
(`browser.mjs`), every baseline matched in a cloud session on 2026-12-31 (improvements W20):

```sh
cp -rL /etc/fonts /tmp/cifonts && rm /tmp/cifonts/conf.d/{12-unhinted-grayscale,56-prefer-inter}.conf
sed -i 's#>conf.d<#>/tmp/cifonts/conf.d<#' /tmp/cifonts/fonts.conf
cd tests && FONTCONFIG_FILE=/tmp/cifonts/fonts.conf RENDER_ENV=any npx playwright test visual.spec.mjs
```

Then the PNGs that fail are the ones your change touches. The same `FONTCONFIG_FILE` helps any spec that fails only on CI because of
how wide its text is. If main's own PNGs fail there too, the image has changed:
render main and your branch the same way there and compare them with `npm run pxdiff` to find the PNGs your change
touches. For main, a worktree works: `git worktree add <scratch dir> origin/main`, `npm ci` in its `tests/`, then
`RENDER_ENV=any npx playwright test visual.spec.mjs --update-snapshots=all` there and in yours, one at a time (both
use port 4173; `RENDER_ENV=any` skips the environment check, outside CI only),
and compare the two `baselines/linux` folders; put your own back with `git checkout -- tests/baselines`. Then have CI
re-take them (above). The older way still works if the workflow can't be used: push without re-taking them, and
let the PR's CI fail on exactly those. Then take CI's renders from the run's `playwright-results` artifact:
`gh run download <run-id> -R btrerise/My-Draft-Strategist -p 'playwright-results-shard-*' -D <new empty folder>` works from
cloud sessions. Before committing an `-actual.png` as the baseline, check that its `-expected.png` is identical to the
committed baseline, and that the new image differs only where your change is. `visual.spec.mjs` checks each screenshot
with `expect.soft` (since improvements S16), so a test that fails on one tab still renders the rest: one run gives every
changed PNG, and the next run, with them committed, should be green. (Before that, a test stopped at its first failing
shot and S10 took four runs for 14.)

### The opt-in tools

- **`npm run compare-css`** (`tests/tools/css-compare.tool.mjs`, 4D): renders the pages in several states from
  `origin/main` (or `COMPARE_REF=<ref>`, which must be from after refactor 5D) and from the working tree, and
  compares every element's computed style. Use it for any CSS change that must not be visible (moving or deleting
  rules, renaming classes): it catches differences a screenshot can't show, such as a hover or focus style.
- **`npm run pxdiff`** (`tests/tools/pxdiff.mjs`, 0C): `npm run pxdiff -- <dirA> <dirB> [--crops <out>]` counts
  the pixels whose RGB differs between two folders of PNGs, with the bounding box. `npm run pxdiff -- --runs 5`
  renders `visual.spec.mjs` five times, keeps each run's PNGs, puts the baselines back, and reports any run that
  differs. Use it when a screenshot fails unexpectedly, to tell a real change from flakiness.
- **`npm run perf`** (`tests/tools/perf.mjs`, improvements S17): Lighthouse 13.5 (PageSpeed's version) on `/`, `/lineup/`
  and `/t-score/` in PageSpeed's mobile setup (slow 4G, 4x CPU), for a first visit (simulated, as PageSpeed does), a
  cold visit (real throttling, with the filmstrip) and a repeat visit (service worker in control), served like
  tests/serve.mjs and like Cloudflare (brotli, its default caching, the repo's `_headers` if any). `--ref <git ref>` or
  `--root <dir>` measures something other than the working tree; `--server`, `--visit`, `--pages` and `--runs` narrow
  it; `--mathjax` answers MathJax too, which is blocked otherwise (T2). Prints the median per page. **`npm run perf:tabs`** (`tests/tools/tab-switch.tool.mjs`): the fixture league cloned
  to 21, the CPU slowed 4x, each tab switch timed five times; `PERF_REF=<ref>` for another commit, `PERF_PROFILE=1` for
  the functions that took the time. **`npm run perf:leagues`** (`tests/tools/league-switch.tool.mjs`, improvements F22):
  the same setup, the header's arrow on each tab five times, with the elements each switch adds by tab (what it
  redrew); same variables. The tools share `tests/tools/perf-helpers.mjs`. All three are how `docs/improvements/performance.md` was measured: rerun them the same
  way for a before/after.
- **Backup timing** (`tests/tools/backup-perf.tool.mjs`, improvements F25): `PERF_BACKUP=<a Lineup Strategist backup
  file> npx playwright test -c tools/playwright.config.mjs backup-perf --project phone` loads that backup, slows the CPU 4x
  and times switches to the Dashboard and Sync All: long tasks, the 4 s after, requests, and Chrome's own style, layout
  and script time. Every request leaving localhost is recorded the first time and replayed after (`perf-net.json` beside
  the backup), so `PERF_REF=<git ref>` compares commits on the same data; `PERF_PROFILE=1` adds the busiest functions;
  `PERF_RTT_MS=150 PERF_KBPS=1250` delays each answer like a phone network (F26). Record Sleeper's scores (`api.sleeper.app/scores/nfl/regular/<season>/<week>`) by hand if a
  cloud container is refused it (LOG F25): without kickoff times several features do no work.
  A backup holds the owner's data: keep it and its `perf-net.json` out of the repo.
- **`npm run network`** (`tests/tools/network.tool.mjs`, improvements Q2): every request the three pages make, per step
  (first visit, reload, each tab, Sync All with 1 and 20 leagues, a week-14 league, T-Score, Draft Strategist), with the
  module that asked; offline on the fixtures, written to `tests/tools/.network/`. How `docs/improvements/network.md` was
  measured: rerun it after a fix to show the count drop.
- `tests/tools/playwright.config.mjs` matches `*.tool.mjs`, so the default config never runs these (each `npm run`
  script names its own file).

## Conventions

- **Service worker cache** (`sw.js`, its header has the rules):
  - Every JS and CSS file and picture (`<img>`) the pages load must be in `PRECACHE_ASSETS`. Adding, renaming or deleting one means
    updating the list in the same commit; `cache.addAll` fails all-or-nothing and silently. check-precache catches
    a mismatch.
  - Bump `CACHE_NAME` on every deploy that changes a file the site serves. Last number for every deploy, once per
    branch and above `main`'s (update to the latest main right before pushing); middle number only when the service
    worker's own behavior changes. A change only to tests, docs or tooling needs no bump. CI checks it
    ("CI, CACHE_NAME" above).
  - A precached file is asked for again only once a day (improvements Q2d; on every load for the first 10 minutes
    after a release installs), so a served change without a bump can take a day to
    reach someone who has been before. Branch previews (`*.pages.dev`) still check on every load. In a spec, `ageSavedFiles`
    (`helpers.mjs`) makes the daily check due.
  - `sw.js` stays at the site root, and the public URLs `/`, `/lineup/` and `/t-score/` don't change.
  - The service worker never stores or serves an HTML page as a script, stylesheet, image or font (`isHtmlForAsset`,
    improvements A1 follow-up). Before the site had a `404.html`, Cloudflare Pages answered a path it didn't have (a new file
    requested mid-deploy) with `index.html` and status 200, and the browser kept that for hours. The specs that run with
    service workers allowed are the `sw-*.spec.mjs` ones and part of `release-label.spec.mjs`; `playwright.config.mjs` sets `PW_EXPERIMENTAL_SERVICE_WORKER_NETWORK_EVENTS` so `context.route()` sees
    the service worker's own requests.
- **Response headers** (`_headers` at the root, improvements W9): Cloudflare Pages adds these to every static file (not to
  Pages Functions) and doesn't serve the file itself. Security headers only, no caching. `tests/serve.mjs` sends them too;
  after a change also check a deployed preview with `curl -I`. A feature that needs the camera, microphone or location
  has to be allowed there first, and so does showing one of our pages in a frame (`X-Frame-Options: DENY`).
- **Content rules** (the `Content-Security-Policy-Report-Only` line in `_headers`, improvements W12): the outside services
  a page may load from. **A new outside service needs its host added there**, only in the directive it needs, and a changed
  or new inline script needs its hash (`securityHeaders.test.mjs` prints it). They're on trial: a break is only logged in the
  browser's console. In the tests it's an error (`preparePage`), so a missing host fails the spec that uses it, stubbed
  or not, except from inside a Web Worker, whose reports Playwright doesn't show: a worker that calls an outside service gets a
  line in `content-rules.spec.mjs`. `CSP=enforce npx playwright test …` blocks for real. MathJax, the one library still
  on another host, is allowed by folder and exact version, since anyone can publish there: upgrading it means editing its path
  here, and its URL and hash in `js/tscore/main.js`.
- **Libraries** (improvements Q2e): PapaParse, html2canvas and SheetJS are the publishers' files in `js/vendor/`, precached. Its
  README has the versions and how to upgrade one; `vendorLibraries.test.mjs` checks each file's hash. `loadScriptOnce('/js/…')` loads
  one on first use, and check-precache reads those calls.
- **Script order:** every page loads `js/boot.js` first (a plain script), then `js/shared/globals.js`, then its
  entry module. Last comes `js/shared/analytics.js` (improvements A1), which adds Umami's visitor
  counter on mydraftstrategist.com only; the tests run on localhost, so it adds nothing there (`analytics.spec.mjs`
  serves the pages under the live hostname to test it). In MLS, `js/mls/main.js`'s import list sets the module load order (LOG 3F); code that runs at a
  module's top level must not use names from modules that evaluate later.
- **Where CSS goes** (4D): one app only → `css/mds.css` or `css/mls.css` (T-Score: `css/tscore.css`); both apps,
  or a feature meant to be shared → `css/base.css`. An app-feature rule that has to beat earlier shared rules goes at
  the end of base.css. Before moving or deleting rules, run `npm run compare-css`.
- **No inline handlers** (5A): markup uses `data-action="name"` plus `data-*` attributes for arguments, and the
  page's entry module handles it with `delegate()` from `js/shared/ui/delegate.js`. Read that file's header before
  using it (capture phase, `event.currentTarget` is the container, detached elements).
- **Storage keys** (6A): every localStorage key and IndexedDB database is spelled only in
  `js/shared/storage/keys.js`; code reads it from `KEYS`. A new key starts with its app's prefix (`mds_` for Draft
  Strategist, `mls_` for Lineup Strategist) or it silently drops out of that app's backups. Never rename or remove a
  key casually: users' saved data lives under those exact strings. `js/boot.js` keeps its own copy of the
  ownership filters (checked by `tests/unit/bootKeyFilters.test.mjs`).
- **Old key names** (6B, 6C): before 6B, MDS's keys started with `ds_` and MLS's with `mds_season_`. On every load
  each page runs `migrateKeyNames(page)` then `deleteOldKeyNames(page)` (`js/shared/storage/keyMigration.js`, called
  from `js/mds/migrateKeys.js`, `js/mls/migrateKeys.js` and `js/tscore/main.js`, the first thing each page does).
  The first copies that page's old keys to their new names, the second deletes the old copies. Each page's marker
  (`KEYS.<page>.keyNamesVersion`) says how far it got: unset = not renamed yet (or deferred, storage full), `'1'` =
  copied (6B), `'2'` = old copies deleted (6C). A page only touches its own old keys, so the other app's stay until
  that app is opened. Restore wraps its clear-and-write in `keepKeyNamesMarker` so this browser's marker survives,
  and `renameLegacyKeys` gives an old backup file today's names. **Keep all of it, permanently:** the OLD NAMES
  table in `keys.js`, `renameLegacyKeys`, the `*OrLegacy` filters and boot.js's old-name clauses. A browser not
  opened since before 6B, or an old backup file, can turn up at any time.
  Tests: `tests/unit/keyMigration.test.mjs` (copy, delete, markers, the other app's keys, storage full),
  `tests/key-migration.spec.mjs` (opens the three pages on the pre-6B snapshot in `tests/fixtures/pre-6b/`),
  `backup.spec.mjs` (old-format restores) and `bootKeyFilters.test.mjs`.
- **Retiring a key:** when nothing reads or writes a key any more, remove it from `KEYS` and list it in
  `RETIRED_KEYS` (`keys.js`). The owning app removes the leftover copy on load (MLS: `js/mls/init.js`, STARTUP
  CLEANUP; MDS has no such loop yet). Renaming a key means a new copy-then-delete migration like 6B/6C's, with its
  own marker value, plus an entry in the OLD NAMES table so old backups still restore.
- **Bye weeks** (7C): only from `getByeWeek` in `js/shared/data/byes.js`, regenerated each May with
  `node scripts/update-byes.mjs <season>` (see the README).
- **Icons are SVG, never emoji** (owner's rule, improvements S1): any icon users see is an inline `<svg
  aria-hidden="true">` drawn with `stroke="currentColor"` (the existing icons are Feather-style, 24×24 viewBox), so it
  follows the theme and renders the same on every OS. Plain text symbols already used as glyphs (✕ on close buttons, ★)
  are fine; emoji (🔥, 🎉, 🔴) are not. `tests/unit/noEmoji.test.mjs` scans every served file (pages, `js/`, `css/`,
  `functions/`, comments included) for characters that render as emoji and fails naming the file and line.
- **Badge legend** (improvements S10): each app's Guide tab has "What the badges mean", built by `js/mls/legend.js`
  and `js/mds/legend.js`. A new badge, chip, pill or symbol gets a line there in the same change. Draw its sample
  with the same markup the rows use: if the badge has a helper or inline styles, put its markup in the app's
  `badges.js` (`js/mls/badges.js`, `js/mds/badges.js`, no app state) and call it from both, so a later style change
  shows in the legend too. Samples aren't interactive (`{ sample: true }` gives a `<span>` with no `data-action`).
  `tests/unit/badgeLegend.test.mjs` collects the badge classes each app uses (class attributes with a badge-like
  class, the pill helpers' classes, and CSS compounds such as `.slot-badge.slot-FLEX`) and fails naming any the
  legend's HTML lacks; a class that isn't a symbol of its own (layout, sizing, filter state) goes in its `ALLOWED`.
- **Tooltips** (improvements S19, round 7): any `.tooltip-text` opened by `js/shared/ui/tooltips.js` (tap, hover, keyboard)
  is slid back inside the window (`place`, CSS `translate: var(--tt-dx)`), and capped at the window's width. Don't
  give a tooltip its own `translate`. `tooltips-onscreen.spec.mjs` taps every tooltip on both apps' tabs at 375px and
  1280px and fails on any that crosses an edge; a new tooltip in a state it doesn't reach should get a line there.
  A closed tooltip is `display: none` (improvements F16), so it takes no room; its open states set `display: block`
  with an `@starting-style` for the fade, and `place` measures it after it opens. A rule that opens a tooltip some new
  way needs both. `tooltip-closed-space.spec.mjs` measures every tab of the three pages with and without tooltips.
  A tooltip the mouse opened lingers 1.5s after the pointer leaves (`tt-linger`, Material 3), ended at once by another
  tooltip, a click or Escape; a rule that hides a tooltip with its own `display`/`visibility` needs a `.tt-linger` line.
  T-Score's column headers (`.table-header-tooltip`) show theirs on hover and Tab; a tap or Enter sorts (T4). `place` keeps
  a tooltip inside the window and inside the nearest box that scrolls sideways around it (T-Score's tables).
- **Touch targets, focus and press feedback** (improvements M2, Material 3): `css/base.css`'s last section gives every
  button, link, summary and `role=button` an invisible `::after` that grows it to 48x48px where it's smaller, one
  `:focus-visible` ring (2px green, 2px gap; text fields on their own border), and a `::before` state layer for hover
  and press (no lifts, shrinks or brightness filters). **No browser tap flash** (improvements F23): `:root` sets
  `-webkit-tap-highlight-color: transparent`, inherited by everything, so don't set it per component; the press tint is
  the only feedback. Folds (`summary`), the rankings card toggles (on their `::after`), the banner links and the menu's
  links get the press tint too (press only, no hover); links inside a sentence get none. `tap-feedback.spec.mjs` checks
  both on all three pages (it forces `:active` with DevTools' `CSS.forcePseudoState`). Something new that opens
  something without being a button should join that list. All at zero specificity (`:where()`), so a component's own rule
  wins. Don't give a control its own focus outline, hover tint or press transform; don't put `overflow: hidden` on a
  group of buttons (it clips their areas; round the end buttons instead, as `.segmented` does). Where two controls
  sit closer than 48px, they split the gap (rules after the shared one). `touch-targets.spec.mjs` hit-tests every
  tab at 375px and at 844x390 (a phone on its side) and fails on a control under 48px that isn't on its `ALLOW` list (with a reason), on a hit area that
  covers part of a neighbour, or on a page that scrolls sideways; `focus-ring.spec.mjs` tabs through every tab and
  fails on a focused control without a 2px outline. A hit area that reaches up out of the Lineup tab's matchup strip, or
  past a switch drawn with `transform: scale()`, changed a few anti-aliased pixels in the screenshots: if a new area
  moves pixels, aim it elsewhere. **Links inside a sentence** (directly in a `<p>` or `<li>`) keep their text's size
  (`inset: 0`, improvements F20: WCAG 2.5.8's inline exception; on wrapped lines one link's area covered the link
  above). So a link meant to stand alone goes in a `div` or `span`, not directly in a `<p>` or `<li>`, or it loses its
  area (the spec then reports it as short). The spec waits for every animation that ends before it measures: a tab
  measured on the first frame of its fade-in is at opacity 0, and `checkVisibility()` drops all of its controls (that
  was why T-Score's tabs were measured only now and then).
- **Motion and window sizes** (improvements M18, Material 3 Expressive): every `transition` and `animation` takes its curve
  and time from the `--motion-*` tokens in `css/base.css`'s `:root` (springs as `linear()` easings: spatial for what moves,
  effects for colour and opacity; emphasized decelerate / accelerate for what enters or leaves past the screen's edge).
  Media queries use Material's window sizes, `max-width: 599.98px` / `min-width: 600px` and `839.98px` / `840px`, plus
  the few content tweaks listed in `tests/unit/motionTokens.test.mjs`, which fails on anything else. Material values
  come from `docs/improvements/material3-review-3.md`, which names the source files.
- **Text sizes and labels** (improvements M7 and M8, Material 3): every `font-size` in the stylesheets and the pages' markup is a
  `--type-…` token (`css/base.css`, TYPE SCALE; 11px is the floor). `tests/unit/typeScale.test.mjs` fails otherwise. Headings, buttons and
  labels are in sentence case; names keep capitals (products, tabs, Live Sync, Quick-Start, T-Score's tier labels, and Lineup Strategist's
  tools: Trade Analyzer, Trade Finder, Waiver Wire Assistant, Matchup Simulator, Power Rankings, League Command Center, Lineup Optimizer,
  Final Window, Clinch Watch, Bye Crunch, League Scoreboard, Player Scoreboard).
- **The light theme** (improvements M19): `<html data-theme="light">`, set by `js/theme.js` in each page's `<head>` before the first paint, swaps
  the `--c-…` values (css/base.css, LIGHT THEME). Dark is the default. A new color token needs a value in both. `--c-tint` is a hover tint or
  hairline (white on dark, navy on light), `--c-white` true white for words on strong fills, `--c-on-accent` words on a green, blue or amber fill
  (dark on dark's bright fills, white on light's deep ones). `openApp(page, path, { theme: 'light' })` opens a page in it; `contrast.spec.mjs`
  runs both.
- **Colors, surfaces and corners** (improvements M14, Material 3): every color is a `--c-…` token and every corner a `--corner-…` one
  (`css/base.css`, COLOR, SURFACES and CORNERS), in the stylesheets, the pages' markup and the scripts' markup;
  `tests/unit/colorTokens.test.mjs` fails otherwise. Lighter navy means nested or more important: page, card, a tab's one `.main-card`, the blocks
  inside. A field or box that can sit on any of them takes `--surface-raise`, never black. A shadow is only for what lies over the page.
- **A new image export** draws with `drawImage(element, options)` (`js/shared/ui/exportImage.js`, improvements F60), never
  `html2canvas()` itself: that copies the whole page, waits for every player photo, and throws on a `color-mix()` anywhere in
  the element, hidden or not. Its `onclone` finds nothing outside the element.
- **Image exports** (improvements S19, round 12): html2canvas draws text without the page's `tabular-nums`, so a new
  export calls `useProportionalDigits(clonedRoot)` (`js/shared/ui/exportImage.js`) in its `onclone`;
  `export-numerals.spec.mjs` checks three exports' clones; the Scoreboard's Export (improvements S22) is checked in
  `mls-mvp-lvp.spec.mjs`, which needs the Scoreboard's live fixtures.
- **User-visible changes** (8A): add a plain-language line under the app's **Unreleased** section in
  `CHANGELOG.md`. The version line on the Setup tab fills itself in from `CACHE_NAME` (F61); `openApp` gives it a fixed
  release, so a deploy doesn't change the screenshots.

## Open follow-ups

Optional work that sessions found but nothing has scheduled. None is a bug that hurts users today. **Sessions:**
when your change touches one of these areas, mention the item to the owner (don't build it unasked). When one is
done or dropped, remove its line here in the same change. Background for each is in the LOG entry named in brackets.

**On a date**
- **After NFL week 17 (about January 6, 2027):** check what Sleeper's `/v1/state/nfl` reports once the championship week is over, to confirm the Lineup Strategist's Full season button (`FULL_FROM = 18` in `js/mls/week/seasonView.js`) appears; if the week resets or `display_week` stops at 17, change the rule. Also look at Rock Steady, Steals of your drafts and Decisive starts on a finished season (improvements S47, round 11).
- **May 2027:** run `node scripts/update-byes.mjs 2027` once the NFL schedule is out (7C). Until then 2027 has no
  byes. Draft Strategist uses the calendar year for byes, not the draft's season.
- **After the NFL regular season (early January 2027):** value draft picks by their slot. In season FantasyCalc
  prices a plain "2027 1st" plus Early / Mid / Late versions; once the season ends it prices specific picks (check the names
  in its API then, probably like "2027 Pick 1.05"), which `pickKey` in `js/mls/leagues/picks.js` doesn't recognize yet. Then give each synced pick its
  slot (Sleeper's draft order, or the final standings until it's set) and look up that pick's market value, in the
  Trade Analyzer, "To make it fair" and the Future column. Not needed in season (improvements S19, round 4).
- **When U5 or U6 lands:** add Umami `Section` attributes (`data-umami-event="Section"` plus `data-umami-event-section`) to the
  Matchup Simulator and Trade Finder fold toggles (`simulator`, `trade-finder`) and to U6's chips (A2; same markup as the
  Scoreboard folds in `js/mls/week/thisWeek.js`). Remove this line then.

**Needs the owner's decision first**
- Practice reports for the Simulator's play chance (Q4b): a Questionable player counts at the same 71% (Doubtful 7%)
  whatever his week of practice looked like, though one who practised in full is likelier to play than one who
  didn't. Owner left it: not clear how to fold the reports in, and not worth it yet. Would need a practice-status
  source and a rate per level (`PLAY_RATES` and `playChance` in `js/mls/sim/stats.js` are the one place to change).
- Draft Strategist's T-Score badges are frozen (T3): the T-Score page's Sync button, the only thing that wrote
  `tscore_cache` from the preseason sheets, is gone, so draft cards show the last copy a browser saved or the bundled
  `js/shared/data/tscore.js`. Before next draft season, either update the bundled data when the preseason model is
  reworked, or fetch the preseason sheets quietly on the T-Score page's (or Draft Strategist's) load.
- A "Show drop badges" switch (S54): if the Roster tab's Drop 1-3 badges start to feel like clutter, a Settings switch
  beside the FAAB-bid one, on by default, hiding only the badges (Auto-Find keeps its pick); one `mls_` key in `keys.js`.
- Who to drop's weights are fixed (S54): rankings 50, depth 20, Power Rankings place 15, upside 15, constants in
  `js/mls/scout/droppable.js`. If the order feels off after a few weeks of use, offer three presets (Balanced /
  Rankings first / Need first) rather than sliders: one `mls_` key in `keys.js`, read by `dropPicks.js`.
- Merge `dropTitleRows` and `findHeaderRowIndex` in `js/shared/rankings/parse.js` into one title-row finder. That
  changes how some rankings files are read, so do it only if a file parses wrong (2C).
- IDP positions (LB, DL, DB) get K/DEF's Boom/Bust floor of 4. Owner chose to leave it until IDP leagues matter (9B).
- The Matchup Simulator plays one fixed lineup, so in Best Ball (where the bench can still replace a starter's
  score) its chance can be well off. Simulating the whole roster and keeping the best lineup in each run would fix it
  (the worker picks per iteration); until then the Scoreboard shows no chance for Best Ball (S21, mid-game replay).
- Save the name → position lookup (`window.sleeperPosByName`) so a new page doesn't rebuild it from the player map.
  Only a speed-up, and it needs a new storage key (3G).

**Handed on by S36 for the owner to decide: a lighter Scoreboard on phones** (owner, 2026-11-13, after a review as
a user of the whole Scoreboard on a Monday night; details in docs/improvements/LOG.md, S36 round 8). Not built; the card
named reviews it with the owner.
- **Review in S37 (the stat lines for the last game): Player Scoreboard on a thin night.** With one or two players
  still to play, Who to root for's three boxes are mostly empty states ("6 finished", "All 2 have finished.") and the
  list by kickoff names the same players again, about a phone screen and a half. It could shrink to one line ("Root for
  Justin Jefferson · Against Harrison Butker", tap for the boxes) when few players are left. S37 adds a per-player view
  of the same night to the Final Window, so decide there whether both are needed (S27, S33's `rootHTML` in
  js/mls/week/thisWeek.js).

**Handed on by M2 to later Material 3 cards** (the owner's decision, after M2; details in docs/improvements/LOG.md, M2).
The card named does the item in its own session; remove the line when it's done.
- **M5 (text fields): every text field and drop-down 48px tall.** Today `.form-input` fields and selects are 44 to 45px
  (Material 3's touch minimum is 48px; its own text field is 56px, which M2 suggested is too bulky on phones, and the
  owner sent 48px here). Give `.form-input` inputs and selects `min-height: 48px` in css/base.css. Both
  header pickers follow (css/base.css, HEADER PICKER: Lineup Strategist's league menu, Draft Strategist's draft menu),
  so bring the buttons beside them to 48px too, keeping the header even: the league arrows on phones
  (`.league-nav-btn`, css/base.css's phone block, 44px today) and Draft Strategist's Sync (`#headerSyncBtn`,
  css/mds.css, `min-width: 44px`). Then remove the `input:not([type=checkbox]), select, textarea` entry from `ALLOW`
  in tests/touch-targets.spec.mjs (the spec must still pass), and re-take the screenshots this changes (most of both
  apps': every form and the header).

**From the starter alert (improvements N2)**
- **M10 (nav badges): one count for the badge and the title.** N2's alerts flash the tab title while it's hidden
  ("(1) Starter alert", `flashTitle` in js/shared/ui/notify.js); M10's badges sit on the nav bar and rail, seen while
  the tab is in view. Count both from the same rule (`leagueNeeds` in js/mls/lineup/issues.js), so the title and the
  Dashboard's badge never disagree; the flash keeps its job for hidden tabs.
- A notification center (a bell in the header with an unread badge and a history; owner's idea in N2 round 3), once
  there are several kinds of message worth keeping: sync results (today the Sync Logs accordion), the closed-site
  alerts (N5–N7). Research first: what goes in it, where the bell sits on phones (the header row is full), how its
  badge relates to M10's nav badges, and its storage (`keys.js`). Until then alerts use notify.js's card, which goes
  12 seconds after you're back on the page.

**Speed (improvements S17, details in docs/improvements/performance.md)**
- What's left of a Dashboard switch with 21 leagues (~100 ms on a slow phone) is the browser laying out cards that
  `display: none` dropped. Hiding inactive tabs with `content-visibility: hidden` would keep their layout; it changes
  how every tab is hidden in both apps, so it needs its own careful card.
- On Draft Strategist's `/`, PageSpeed's largest paint is the header's draft drop-down text, which the app's script
  fills in about 2.3 s after the first paint on slow 4G. A name in the HTML would paint it sooner but flash "Main Draft"
  for anyone whose draft is named otherwise; it would need the saved name before the script runs.
- Lineup Strategist's Scout tab and Simulator load on first use since S20 (`js/mls/lazy.js`). Power Rankings, Best Available and the rankings
  upload could too (about 30, 14 and 20 KB of 837), but the first tabs you see use parts of each, so each needs untangling first.
- Minifying (no build step, owner's choice in S17) would cut the JS from 498 to 220 KB after brotli and Lineup's
  time-to-interactive by about 0.7 s on slow 4G, if a build step is ever wanted.

**Small polish, one session each**
- After saving from Draft Strategist's upload preview, the unclosed-quote error toast still shows, though the
  preview already listed the lost rows (a one-line change in `applyRankings`). Draft Strategist's preview also lists
  draft-pick rows ("2026 1st") as unmatched names, which Lineup Strategist's skips (8C).
- The shared info banner (4C feature 6) was never built for Draft Strategist; build it if an MDS message needs it,
  with a `keys.js` key if it can be dismissed (8A).
- `weekly-success-feedback` keeps its Lineup Strategist name; rename it if Draft Strategist ever uses the blue
  variant (8B). `analyzeRankingsFile` lives in `js/mls/scout/waivers.js`; if Draft Strategist needs it, pass in
  MLS's inputs rather than importing `js/mls/` from `js/shared/` (8C).
