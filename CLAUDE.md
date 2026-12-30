# My Draft Strategist

Fantasy football tools at mydraftstrategist.com: a static site on Cloudflare Pages with **no build step**.
Every file is served as it is in the repo (including tests/ and docs/, which is fine).

## The three pages

- `/` (`index.html`): **Draft Strategist** (MDS), the draft companion. Code in `js/mds/`, styles in `css/mds.css`.
- `/lineup/` (`lineup/index.html`): **Lineup Strategist** (MLS), in-season lineups, waivers, trades, simulator.
  Code in `js/mls/`, styles in `css/mls.css`.
- `/t-score/` (`t-score/index.html`): the **T-Score** page. Code in `js/tscore/main.js`, styles in `css/tscore.css`.

All three share one origin, so one localStorage and one service worker (`sw.js`, at the site root).

## Layout

- `js/boot.js`: plain script, first on every page (safe storage reads, fatal-error banner, rescue backup).
- `js/shared/`: code more than one page uses (ES modules): `api/` (Sleeper, FantasyCalc, FFC), `rankings/`
  (parser, upload preview), `storage/` (`keys.js`, `idb.js`, `keyMigration.js`), `ui/` (toasts, dialogs,
  `delegate.js`), `data/` (T-Score data, bye weeks), `globals.js` (loaded second on every page).
- `js/mds/`, `js/mls/`: one module per area; `main.js` is each app's entry point. In MLS, `main.js`'s import list
  sets the load order. Scout's and the Simulator's modules load on first use: reach them only through `js/mls/lazy.js` (S20).
- `css/base.css` (shared) plus one file per page. `functions/api/ffc/`: a Pages Function (FFC proxy).
- `tests/`: Playwright specs, `tests/unit/` (node --test), fixtures, screenshot baselines, opt-in tools.
- `scripts/`: `check-precache.mjs`, `check-cache-name.mjs`, `update-byes.mjs`. `docs/TESTING.md`: the testing and conventions guide.
- `CHANGELOG.md`: user-visible changes. `docs/refactor/LOG.md`: history of the module-structure refactor.
- `docs/improvements/LOG.md`: the improvements cards. Read its standing rules (first 20 lines) and grep its index for a
  card ID; **never read the whole file or `docs/improvements/log/`** (the archive of older entries). `docs/TESTING.md`
  starts with "Start here": which sections each kind of card needs.

## Before pushing

While iterating, run only what you touched (a minute or two), and push:

```sh
cd tests && node ../scripts/check-precache.mjs && node --test --test-reporter=dot && npx playwright test <spec> …
```

Don't run the full suite in a session, not even before the pull request (owner's decision, 2026-12-27): CI runs it on every
pull request, and nothing merges until it passes there. Before opening one, run the checks above with the specs for
everything the branch changed; for a change every page shares (`css/base.css`, `js/shared/`), add a spec or two for each
page. Then watch CI and fix what it finds. See "While iterating" in `docs/TESTING.md`.

CI (`.github/workflows/check.yml`) runs `npm run check`'s steps (check-precache, unit tests, every Playwright spec) on every pull request. Screenshots must stay pixel-identical
unless the change is meant to be visible; see "Accepting an intended visual change" in `docs/TESTING.md`.
In cloud sessions Chromium is preinstalled at `/opt/pw-browsers`: don't run `playwright install`. The pinned Playwright
(1.63.0, Chromium 153, revision 1243) matches the image's build since 2026-11-05, so specs run on the same browser as CI.
If the image moves ahead again, the tests launch the preinstalled one by themselves (`tests/browser.mjs`). Screenshots
still can't match in a cloud session: the image adds font rules CI doesn't have, and `visual.spec.mjs` fails with one
message saying so. Compare main and your branch in the same container ("When your machine can't reproduce the
baselines" in `docs/TESTING.md`), then have CI re-take the changed ones before the pull request: a commit message
containing `[update screenshots: desktop/x.png phone/x.png]` (the PNGs you predicted) starts
`.github/workflows/update-screenshots.yml`, which commits them to your branch, or fails and commits nothing if any
other screenshot changed ("Cloud sessions: let CI re-take them" in `docs/TESTING.md`). `cd tests && node render-env.mjs` shows the browser and fonts.
Baselines are tied to Playwright 1.63.0 on Ubuntu 24.04 with CI's fonts (`tests/render-env.mjs`); upgrading either means
re-taking all of them ("Upgrading Playwright or the CI runner" in `docs/TESTING.md`).

When a card changes anything users see, do the user pass before asking about the pull request: the `verify` skill
(`.claude/skills/verify/`) has the screenshots, the checklist and how to report.

Before opening the pull request, run `/code-review` on the branch's diff (a fresh reviewer that didn't write the code).
`REVIEW.md` says what to look for. Fix the real findings and note them in your LOG entry.

## Rules that bite

- Add, rename or delete a JS or CSS file → update `PRECACHE_ASSETS` in `sw.js` in the same commit.
- Bump `CACHE_NAME` in `sw.js` (last number, above main's) whenever a file the site serves changes. CI fails
  the pull request otherwise; `git fetch origin main && node scripts/check-cache-name.mjs` checks it before you push.
- Every storage key is spelled only in `js/shared/storage/keys.js`, with its app's prefix (`mds_` / `mls_`).
- No inline `on*=` handlers: use `data-action` and `delegate()`.
- Icons are inline SVG (`aria-hidden="true"`, `stroke="currentColor"`), never emoji, in anything users see (owner's rule).
- Transitions and animations take their curve and time from the `--motion-*` tokens in `css/base.css`; media queries use
  599.98 / 600 and 839.98 / 840 (Material 3's window sizes). `tests/unit/motionTokens.test.mjs` fails otherwise.
- Colors and corners come from the `--c-…` / surface and `--corner-…` tokens in `css/base.css`; `tests/unit/colorTokens.test.mjs` fails
  otherwise. A new `--c-…` needs a light value too (LIGHT THEME, just below `:root`; `tests/unit/theme.test.mjs`).
- Keep your `docs/improvements/LOG.md` entry short: about 40 lines (3 KB) at most, however long the session ran. Leave
  out the step-by-step story, test output, and anything the code, commit messages or `CHANGELOG.md` already say. If you
  add to an entry over several rounds, edit it down rather than appending a section each round.
- User-visible change → a line under the app's "Unreleased" in `CHANGELOG.md`.
- New badge, chip, pill or symbol → a line in that app's Guide legend (`js/mls/legend.js` or `js/mds/legend.js`) in the
  same change, drawn with the same markup (`tests/unit/badgeLegend.test.mjs` fails on a badge class it doesn't list).
- Keep the public URLs (`/`, `/lineup/`, `/t-score/`) and `sw.js` at the root.
- Old key names (pre-6B `ds_*`, `mds_season_*`): each page copies its own to the new names, then deletes them
  (`js/shared/storage/keyMigration.js`; marker `*_key_names_version` = `'1'` copied, `'2'` deleted). Keep the OLD
  NAMES table, `renameLegacyKeys` and the `*OrLegacy` filters for good (old browsers, old backup files). A key nothing
  uses any more goes in `RETIRED_KEYS` (`keys.js`), not just deleted. Tests: `tests/unit/keyMigration.test.mjs`,
  `tests/key-migration.spec.mjs`.

Details and the reasons for each rule: `docs/TESTING.md`.

Optional work nobody has scheduled is under "Open follow-ups" in `docs/TESTING.md`. If your change touches one of
those areas, mention the item to the owner; remove an item's line when it's done or dropped.
