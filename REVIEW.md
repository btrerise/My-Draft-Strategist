# Review guide

Read by `/code-review` (and any fresh reviewer) before a card's pull request is opened (improvements W10). The project's
rules are in `CLAUDE.md` ("Rules that bite"), with the reasons in `docs/TESTING.md`; this file doesn't repeat them. It
says what "broken" means for this app, so the review looks there first.

## How to report

- Every finding names `file:line` and quotes or describes the line. No evidence, no finding.
- A pattern is one finding: name it once and list every place it occurs, so all of them get fixed together.
- Skip PNGs (screenshot baselines are judged by CI, not by reading), `tests/fixtures/`, `js/shared/data/` tables,
  `CHANGELOG.md` and `docs/` wording.
- At most five style nits, after the real findings. Correctness and the rules below come first.
- Say what a user would see when the bug hits ("the Dashboard shows last season's record"), not only what the code does.

## What breaks this app

1. **Stale caches.** Any change to a served file (JS, CSS, HTML, JSON, images) without `CACHE_NAME` in `sw.js` going
   up leaves users on the old files. A new, renamed or deleted JS or CSS file missing from `PRECACHE_ASSETS` breaks the
   app offline. Check both on every diff.
2. **Storage.** A key spelled anywhere but `js/shared/storage/keys.js`, a key without its `mds_` / `mls_` prefix, or a
   renamed key (users lose their saved data: a rename needs the owner's yes and a migration). A key nothing reads any
   more belongs in `RETIRED_KEYS`. Reading `localStorage` JSON without a fallback for missing or corrupt data.
   **A save can fail** (full or blocked storage): if it does, say so, and don't record it as done. Look for a success
   message, a "last synced" time, a "don't show again" mark or a deleted old copy that goes ahead when the write threw.
3. **Sleeper data is not always there.** Missing or `null` fields (`settings`, `metadata`, `players`, `starters`,
   `points`), a league in the off-season (`pre_draft`, `drafting`, `complete`), a renewed league (new id,
   `previous_league_id`), playoff weeks (byes, consolation and place games, bracket `p` values), week 18 and
   `display_week` past the last week, empty rosters, an empty or failed response. Code that assumes the regular-season
   shape of a full league is the most common bug here.
4. **The phone layout.** Most users are on a 375 px phone. New rows, chips or buttons that overflow, wrap badly or
   push content sideways below 600 px; fixed widths; text that only fits on desktop. Media queries use 599.98 / 600
   and 839.98 / 840 only.
5. **Unintended screenshot changes.** A diff that changes markup, CSS or copy on a screen the card isn't about will
   change baselines in `tests/baselines/`. Flag it unless the LOG entry lists the PNG and why.
6. **Event handling.** Inline `on*=` handlers instead of `data-action` plus `delegate()` (`js/shared/ui/delegate.js`);
   a handler bound per render that stacks up on re-render.
7. **Icons and badges.** Emoji in anything users see (inline SVG only, `aria-hidden="true"`, `stroke="currentColor"`).
   A new badge, chip or pill without its line in the app's Guide legend.
8. **Motion.** A transition or animation with its own curve or time instead of a `--motion-*` token.
9. **Untrusted text.** Team names, league names and player names from Sleeper go into HTML through `escapeHtml` (`js/shared/html.js`) or
   `textContent`, never raw into `innerHTML`.
10. **Tests.** A bug fix with no test that fails on main; a feature without its empty and error states covered; a test
    skipped, loosened or given a longer timeout to pass.
