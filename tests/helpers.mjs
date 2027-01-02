// Shared setup for the smoke and visual specs.
//
// Every request that leaves localhost is intercepted, so the tests run offline and render the
// same thing every time:
//   * Sleeper API calls are answered from tests/fixtures/sleeper/ (see SLEEPER_FIXTURES);
//     any Sleeper URL without a fixture gets a 404 and is recorded in `unmocked`.
//   * Sleeper's /scores/nfl/... (kickoffs and game states) is refused with a 404, so kickoffs are unknown, unless a spec serves
//     it: routeScoreboard() below takes the ESPN-shaped boards the specs were written with (improvements Q1 moved the app to Sleeper's);
//   * Everything else (MathJax, Ko-fi image, FantasyCalc, Google Sheets) is aborted.
//   * The site's own font (fonts/*.woff2, self-hosted since improvements S17) is aborted too, as Google Fonts was
//     before it: the screenshots are drawn in the OS's fallback fonts. fonts.spec.mjs checks the font itself.
//     /api/ffc/ (a Cloudflare Pages Function, not run by serve.mjs) 404s unless a spec stubs it.
//     /api/fantasycalc (the other one) is aborted unless a spec stubs it: Analyze Trade fetches it by itself (S38).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, test as diagTest } from '@playwright/test';
const test_id = () => 'w' + process.env.TEST_WORKER_INDEX + ' ' + diagTest.info().title.slice(0, 30);

const here = (p) => fileURLToPath(new URL(p, import.meta.url));

// Fixed clock for anything date-dependent (season week, "updated X ago" labels).
export const FIXED_NOW = new Date('2026-09-15T16:00:00Z');

// [regex on the URL path, fixture file name or (match) => name]. First match wins.
const SLEEPER_FIXTURES = [
    [/^\/v1\/state\/nfl$/, 'state-nfl.json'],
    [/^\/v1\/players\/nfl$/, 'players-nfl.json'],
    [/^\/v1\/players\/nfl\/trending\/add$/, 'trending-add.json'],
    // The second league (dynasty, improvements S21's This week card): its own league and matchups, the same teams.
    [/^\/v1\/league\/1000000000000000021$/, 'league2.json'],
    [/^\/v1\/league\/1000000000000000021\/matchups\/\d+$/, 'league2-matchups.json'],
    // The third league (improvements S27's Who to root for): Allen and Lamar swapped between the two teams.
    [/^\/v1\/league\/1000000000000000031$/, 'league3.json'],
    [/^\/v1\/league\/1000000000000000031\/rosters$/, 'league3-rosters.json'],
    [/^\/v1\/league\/1000000000000000031\/matchups\/\d+$/, 'league3-matchups.json'],
    [/^\/v1\/league\/\d+$/, 'league.json'],
    [/^\/v1\/league\/\d+\/users$/, 'league-users.json'],
    [/^\/v1\/league\/\d+\/rosters$/, 'league-rosters.json'],
    [/^\/v1\/league\/\d+\/matchups\/\d+$/, 'league-matchups.json'],
    // Playoff brackets (improvements S62's playoff weeks, S47's Playoffs view): none by default; specs serve their own.
    [/^\/v1\/league\/\d+\/(winners|losers)_bracket$/, 'bracket-empty.json'],
    [/^\/v1\/league\/\d+\/traded_picks$/, 'league-traded-picks.json'],
    // Each week's moves (improvements S29: the Roster tab's past trade). None by default; mls-past-trade.spec.mjs serves a trade.
    [/^\/v1\/league\/\d+\/transactions\/\d+$/, 'league-transactions.json'],
    [/^\/v1\/user\/\d+\/leagues\/nfl\/\d+$/, 'user-leagues.json'],
    // Draft Strategist's rookie drafts (improvements S74): none by default; mds-drafts-list.spec.mjs serves its own.
    [/^\/v1\/user\/\d+\/drafts\/nfl\/\d+$/, 'user-drafts.json'],
    [/^\/v1\/user\/[^/]+$/, 'user.json'],
    [/^\/v1\/projections\/nfl\/regular\/2026\/2$/, 'projections-2026-2.json'],
    [/^\/v1\/stats\/nfl\/regular\/(2025|2026)\/(\d+)$/, (m) => `stats-${m[1]}-${m[2]}.json`],
];

function sleeperFixture(pathname) {
    for (const [re, file] of SLEEPER_FIXTURES) {
        const m = pathname.match(re);
        if (!m) continue;
        const name = typeof file === 'function' ? file(m) : file;
        try { return readFileSync(here(`./fixtures/sleeper/${name}`), 'utf8'); } catch { return null; }
    }
    return null;
}

/**
 * What api.sleeper.com/stats/nfl/player/<id> answers (improvements U3b), made from the weekly fixtures: a week he has stats
 * in is a game he played. weeks: { week: stats } laid over them; null empties one.
 */
export function playerSeasonFixture(id, season, grouping = 'week', weeks = {}) {
    if (grouping === 'season') return { stats: { pos_rank_ppr: 4, pos_rank_half_ppr: 5, pos_rank_std: 6 } };
    return Object.fromEntries(Array.from({ length: 18 }, (_, i) => {
        const week = i + 1;
        let stats = weeks[week];
        if (stats === undefined) {
            const all = sleeperFixture(`/v1/stats/nfl/regular/${season}/${week}`);
            stats = all && JSON.parse(all)[id];
        }
        const date = new Date(Date.UTC(Number(season), 8, 13 + i * 7)).toISOString().slice(0, 10);
        return [week, stats ? { week, season, date, opponent: 'NYJ', team: 'CIN', is_away_team: week % 2 === 0, stats: { gp: 1, ...stats } } : null];
    }));
}

/**
 * For a spec about how something moves: `test.use(MOTION)` at its top. The others run with Reduce Motion
 * (playwright.config.mjs), except on main, where CI runs every spec with the animations on.
 */
export const MOTION = { contextOptions: { reducedMotion: 'no-preference' } };

/**
 * Installs routing, a fixed clock and error collection on a page. Call before page.goto().
 * Returns { errors, unmocked } -- arrays filled in as the page runs. Use expectClean() to
 * assert on them.
 */
export async function preparePage(page, { setupFolds = 'open', scrollbars = false, tips = false } = {}) {
    const errors = [];

    // Playwright's browser hides its scrollbars, but the page's `scrollbar-gutter: stable` (css/base.css, improvements F42)
    // would still keep their 15px, which no phone does. So no gutter here, unless the spec turned scrollbars on.
    if (!scrollbars) {
        await page.addInitScript(() => {
            const sheet = new CSSStyleSheet();
            sheet.replaceSync('html { scrollbar-gutter: auto; }');
            document.adoptedStyleSheets = [sheet];
        });
    }

    // The one-time tips (improvements U3c, js/shared/ui/tips.js) would sit under the first name in every spec and screenshot,
    // so they're hidden, unless the spec asks for them: { tips: true }.
    if (!tips) {
        await page.addInitScript(() => {
            const sheet = new CSSStyleSheet();
            sheet.replaceSync('.one-tip { display: none !important; }');
            document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
        });
    }

    // Lineup Strategist's Dashboard folds Add/Sync League and Active League Requirements once a league exists
    // (improvements U4). Most specs fill those fields after syncing, so by default the first load starts with both
    // opened, as a person would have left them; once per tab (sessionStorage), so a reload keeps what a spec then does.
    // { setupFolds: 'default' } leaves them alone: the fold's own spec and the screenshots.
    // So do the Matchup Simulator, the Trade Finder and the SoS card, closed until opened (improvements U5).
    // Draft Strategist's setup steps (improvements S42) the same way: every form open, and the draft form with all its fields.
    if (setupFolds === 'open') {
        await page.addInitScript(() => {
            const sheet = new CSSStyleSheet();
            sheet.replaceSync('#draftForm > [data-for] { display: revert !important; } #syncBtn { margin-bottom: 8px !important; } #addDraftSlot[hidden] { display: block !important; }');
            document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
            const open = () => document.querySelectorAll('.dash-step > details:not([open])').forEach(d => { d.open = true; });
            document.addEventListener('DOMContentLoaded', open);
            document.addEventListener('toggle', open, true); // toggle doesn't bubble
        });
        await page.addInitScript(() => {
            try {
                if (sessionStorage.getItem('test_setup_folds_seeded')) return;
                sessionStorage.setItem('test_setup_folds_seeded', '1');
                if (location.pathname.startsWith('/lineup') && localStorage.getItem('mls_setup_folds') === null) {
                    localStorage.setItem('mls_setup_folds', '{"sync":true,"reqs":true}');
                    localStorage.setItem('mls_tool_folds', '{"sim":true,"finder":true,"sos":true}');
                }
            } catch (e) { /* no storage */ }
        });
    }
    const unmocked = [];

    // The fixed clock swaps `performance` for one with no entries, which hides that a page was reloaded (T-Score asks,
    // improvements Q2f): keep the browser's own answer. Both scripts go on the context, where the clock's is: Safari's
    // engine runs the context's scripts before the page's. (??=: a spec may open two pages.)
    const context = page.context();
    await context.addInitScript(() => { window.realEntriesByType ??= window.performance.getEntriesByType.bind(window.performance); });
    await page.clock.setFixedTime(FIXED_NOW);
    await context.addInitScript(() => { window.performance.getEntriesByType = window.realEntriesByType; });

    await page.route(/^https?:\/\/(?!localhost[:/])/, (route) => {
        const url = new URL(route.request().url());
        if (/(^|\.)sleeper\.(app|com)$/.test(url.hostname)) {
            const player = url.pathname.match(/^\/stats\/nfl\/player\/(\w+)$/);
            if (player) return route.fulfill({ json: playerSeasonFixture(player[1], url.searchParams.get('season'), url.searchParams.get('grouping')) });
            const body = sleeperFixture(url.pathname);
            if (body !== null) return route.fulfill({ status: 200, contentType: 'application/json', body });
            // Sleeper's scores (kickoffs and game states, improvements Q1) are offline here unless a spec serves them: refused, so the
            // page falls back to ESPN's, which each spec stubs or leaves aborted. mls-sleeper-scores.spec.mjs serves them.
            if (/^\/scores\/nfl\//.test(url.pathname)) return route.fulfill({ status: 404, contentType: 'application/json', body: 'null' });
            unmocked.push(url.href);
            return route.fulfill({ status: 404, contentType: 'application/json', body: 'null' });
        }
        return route.abort();
    });

    await page.route(/^http:\/\/localhost(:\d+)?\/fonts\/[^/]+\.woff2$/, (route) => route.abort());
    // /api/fantasycalc is a Pages Function serve.mjs doesn't run. Analyze Trade asks it for market values by itself
    // (improvements S38), so it's aborted here like FantasyCalc itself: the tests are offline unless a spec stubs it
    // (a page.route() of the spec's, before or after this, wins over a context route), and the Trade Analyzer then
    // says the values couldn't load.
    await page.context().route(/^http:\/\/localhost(:\d+)?\/api\/fantasycalc\?/, (route) => route.abort());

    // WebKit reports the requests a reload or a link cut off (Chromium drops them silently), in these two wordings; the
    // Chromium run still fails on a request that really goes wrong (improvements W7).
    const webkit = page.context().browser()?.browserType().name() === 'webkit';
    const cutOff = (text) => webkit && /due to access control checks\.$|TypeError: Load failed$/.test(text);
    page.on('pageerror', (err) => { if (!cutOff(err.message)) errors.push(`uncaught: ${err.message}`); });
    page.on('console', (msg) => {
        if (cutOff(msg.text())) return;
        // Blocked external requests log "Failed to load resource"; local failures are caught
        // by the response listener below instead, with the URL attached.
        // A broken content rule (_headers, improvements W12) is only an info message while the rules are on trial.
        // The second wording is WebKit's (improvements W7).
        if (/violates the following Content Security Policy directive|does not appear in the \S+ directive of the Content Security Policy/.test(msg.text())) {
            errors.push(`content rules (_headers): ${msg.text()}`);
        } else if (msg.type() === 'error' && !msg.text().startsWith('Failed to load resource')) {
            errors.push(`console.error: ${msg.text()}`);
        }
    });
    page.on('response', (res) => {
        const url = new URL(res.url());
        if (url.hostname === 'localhost' && res.status() >= 400) errors.push(`HTTP ${res.status()}: ${url.pathname}`);
    });

    return { errors, unmocked };
}

/**
 * Fails if the page logged an error, hit a local 404, or showed the fatal boot banner
 * (#mds-boot-error, from js/utils.js -- js/boot.js after refactor chunk 1A). Errors are
 * checked first because they name the cause; the banner is only the symptom.
 */
export async function expectClean(page, { errors }) {
    expect(errors, 'page errors').toEqual([]);
    await expect(page.locator('#mds-boot-error'), 'fatal boot banner is showing').toHaveCount(0);
}

/** The release openApp's pages show in their version line. */
export const TEST_RELEASE = 'v1.2.3';

/**
 * Opens a page, waits for the network to go quiet, and fails straight away if loading
 * produced errors -- so a broken import reports the 404 rather than a confusing
 * "showTab is not a function" further down the test.
 */
export async function openApp(page, path, { beforeGoto, setupFolds, scrollbars, tips, theme } = {}) {
    const state = await preparePage(page, { setupFolds, scrollbars, tips });
    // The version line reads the release from sw.js (improvements F61): a fixed one, or the setup tab's screenshots would
    // change with every deploy.
    await page.route(/\/sw\.js$/, (route) => route.fulfill({ contentType: 'text/javascript', body: `const CACHE_NAME = 'draft-strategist-${TEST_RELEASE}';` }));
    // A spec's own routes for requests the page makes while it loads (T-Score's In-Season sheet, improvements T1):
    // added after preparePage's, so they win over its catch-all abort.
    if (beforeGoto) await beforeGoto(page);
    if (theme === 'light') await page.addInitScript(() => localStorage.setItem('shared_theme', 'light')); // improvements M19
    // W21-DIAG
    const t0 = Date.now(), seen = new Map();
    const mark = (k) => (r) => { const e = seen.get(r) || [r.resourceType() + ' ' + r.url().slice(0, 90)]; e.push(k + '@' + (Date.now() - t0)); seen.set(r, e); };
    page.on('request', mark('req')); page.on('response', (r) => mark('res')(r.request()));
    page.on('requestfinished', mark('fin')); page.on('requestfailed', (r) => mark('FAIL ' + r.failure()?.errorText)(r));
    for (const ev of ['domcontentloaded', 'load']) page.on(ev, () => console.log(`DIAG ${test_id()} ${ev}@${Date.now() - t0}`));
    const impl = page._toImpl ? page._toImpl() : page._connection.toImpl(page);
    const fm = impl.frameManager, log = [];
    const short = (r) => `${r.resourceType()}${r._isFavicon ? '(fav)' : ''} ${r.url().slice(-50)} id=${r._guid ?? r.guid}`;
    for (const m of ['_inflightRequestStarted', '_inflightRequestFinished', 'frameCommittedNewDocumentNavigation', 'frameRequestedNavigation']) {
        const orig = fm[m];
        fm[m] = function (...a) {
            const before = fm.mainFrame()._inflightRequests.size; const out = orig.apply(this, a); const f = fm.mainFrame();
            log.push(`${Date.now() - t0} ${m} ${m[1] === 'i' ? short(a[0]) : a.slice(0, 5).join(' | ')} ${before}->${f._inflightRequests.size} timer=${!!f._networkIdleTimer}`);
            return out;
        };
    }
    await page.goto(path);
    const dump = setTimeout(async () => {
        const open = [...seen.values()].filter(e => !/fin@|FAIL/.test(e.at(-1)));
        console.log(`DIAG ${test_id()} STUCK, ${seen.size} requests, open:\n` + open.map(e => '   DIAGOPEN ' + e.join(' ')).join('\n'));
        const show = (f) => `DIAGFRAME ${f.url()} size=${f._inflightRequests.size} [${[...f._inflightRequests].map(short)}] timer=${!!f._networkIdleTimer} self=${f._firedNetworkIdleSelf} fired=${[...f._firedLifecycleEvents]}`;
        console.log(fm.frames().map(show).join('\n'));
        console.log([...log.slice(0, 12), '...', ...log.slice(-25)].map(l => 'DIAGLOG ' + l).join('\n'));
        console.log('DIAG clientseen ' + [...seen.values()].slice(0, 3).concat([...seen.values()].slice(-6)).map(e => e.join(' ')).join('\nDIAG clientseen '));
        const inPage = await Promise.race([page.evaluate(() => ({ ready: document.readyState, imgs: [...document.images].filter(i => !i.complete).map(i => i.src), fonts: document.fonts.status, res: performance.getEntriesByType('resource').length })).catch(e => String(e)), new Promise(r => setTimeout(r, 5000, 'evaluate hangs'))]);
        console.log('DIAG page', JSON.stringify(inPage));
    }, 12000);
    await page.waitForLoadState('networkidle');
    clearTimeout(dump);
    console.log(`DIAG ${test_id()} idle@${Date.now() - t0}`);
    await expectClean(page, state);
    if (setupFolds !== 'default') await openForms(page); // { setupFolds: 'default' } leaves the start card
    return state;
}

/**
 * An empty Dashboard shows only its start card (MDS improvements U2b, MLS U2a). This swaps it for the full forms, as MDS's
 * "Upload or paste my own rankings" does; nothing happens anywhere else. openApp, seedMds and seedMls do it; needed after a
 * reload or a goto that leaves nothing set up.
 */
export async function openForms(page) {
    if (await page.locator('html.mds-starting, html.mls-starting').count()) await callApp(page, 'showSetupForms');
}

// Tab ids per page, in nav order. Kept here so a renamed tab fails loudly in every spec.
export const MDS_TABS = ['setup', 'tracker', 'team', 'board', 'guide', 'settings'];
export const MLS_TABS = ['setup', 'roster', 'lineup', 'scoreboard', 'scout', 'guide', 'settings'];
export const TSCORE_TABS = ['inSeasonTab', 'researchTab', 'top50Tab', 'valuesTab', 'avoidsTab', 'sleepersTab', 'tab-2024'];

/**
 * Calls a function the page's app module exports (js/mds/main.js on /, js/mls/main.js on /lineup/)
 * and returns its result. import() of the same URL returns the page's own module instance, so this
 * runs exactly the function the app's buttons run. Since refactor 5D tests don't need app functions on
 * window, so `npm run compare-css` with a COMPARE_REF from before 5D no longer works.
 */
// Two calls (improvements S12). The first only imports the module and keeps it on window. The second calls the
// function synchronously, so the evaluate isn't waiting on a promise while the app does its work. With one async
// call, Chrome's garbage collector could drop the promise Playwright was waiting on during a heavy tab switch, and
// Playwright reported that (the browser said "Promise was collected") as "Execution context was destroyed, most
// likely because of a navigation". S12's heavier tab switches made that fail mls-waiver-tiers.spec.mjs about 1 run
// in 20; on main it hadn't shown. A function that returns a promise is still awaited, as before.
export async function callApp(page, name, ...args) {
    await page.evaluate(async () => {
        const entry = location.pathname.startsWith('/lineup') ? '/js/mls/main.js' : '/js/mds/main.js';
        const modules = (window.__callAppModules ||= {});
        if (!modules[entry]) modules[entry] = await import(entry);
    });
    return page.evaluate(([fn, fnArgs]) => {
        const entry = location.pathname.startsWith('/lineup') ? '/js/mls/main.js' : '/js/mds/main.js';
        return window.__callAppModules[entry][fn](...fnArgs);
    }, [name, args]);
}

/**
 * Waits until no view transition is running (improvements S16). A tab or league switch can animate
 * (js/shared/ui/viewTransition.js): the DOM changes a frame after the tap, and <html> carries
 * data-vt-busy until the animation ends. Use it before reading the DOM synchronously after a switch
 * (an evaluate, not an auto-waiting expect) and before a screenshot.
 */
export async function transitionsDone(page) {
    await page.waitForFunction(() => !document.documentElement.hasAttribute('data-vt-busy'));
}

/** Shows a tab the way a user would on MDS or MLS: showTab, same as the nav buttons call. */
export async function showTab(page, tab) {
    await callApp(page, 'showTab', tab);
    await expect(page.locator(`#${tab}Tab`)).toHaveClass(/\bactive\b/);
    await transitionsDone(page);
    // MLS's Scout code loads the first time the tab opens (improvements S20): drawn once this returns, as before.
    if (tab === 'scout') await page.evaluate(async () => { await (await import('/js/mls/lazy.js')).scout.load(); });
}

/**
 * Runs `action`, which makes the page glide (a smooth scroll) to another place, and waits until it has arrived. Don't
 * scroll or measure during a glide: in Chrome a jump made then can end a few pixels off, as one more step of the glide
 * lands after it (improvements F62). A glide can also start late or slow down so much that the position looks settled
 * for several frames, so this waits for the browser's own `scrollend`. Without that event (older Safari), the page has
 * to have moved and then stayed still for 300 ms.
 */
export async function afterGlide(page, action) {
    await page.evaluate(() => {
        const from = window.scrollY;
        window.__glideOver = false;
        const over = () => {
            if (window.scrollY === from) return; // the end of an earlier jump, not this glide
            window.__glideOver = true;
            window.removeEventListener('scrollend', over);
        };
        if ('onscrollend' in window) { window.addEventListener('scrollend', over); return; }
        let timer;
        window.addEventListener('scroll', () => { clearTimeout(timer); timer = setTimeout(over, 300); });
    });
    await action();
    await page.waitForFunction(() => window.__glideOver, null, { timeout: 5000 });
}

export const RANKINGS_CSV = readFileSync(here('./fixtures/rankings.csv'), 'utf8');

// Unrostered free agents for Waiver Insights (refactor 3G): rankings.csv plus six players the
// fixture league's player map has but no roster holds (FREE_AGENTS in fixtures/sleeper/make-fixtures.mjs).
export const WAIVER_RANKINGS_CSV = readFileSync(here('./fixtures/rankings-waivers.csv'), 'utf8');

export const FIXTURE_LEAGUE_ID = '1000000000000000001';
export const FIXTURE_LEAGUE2_ID = '1000000000000000021';
export const FIXTURE_LEAGUE3_ID = '1000000000000000031';

/**
 * MDS (refactor 8C): a rankings upload or paste opens the upload preview and loads nothing until
 * its confirm button. This waits for the preview and saves it.
 */
export async function confirmMdsPreview(page) {
    const overlay = page.locator('#rankingsPreviewOverlay');
    await expect(overlay).toBeVisible();
    await page.locator('#rankingsPreviewConfirmBtn').click();
    await expect(overlay).toBeHidden();
}

/** MDS: loads the 24-player fixture through the paste box (and its preview), then makes five picks. */
export async function seedMds(page) {
    await openForms(page);
    await page.fill('#csvPasteArea', RANKINGS_CSV);
    await page.getByRole('button', { name: 'Process pasted data' }).click();
    await confirmMdsPreview(page);
    await expect(page.locator('.toast-message').filter({ hasText: 'Loaded 24 players' })).toBeVisible();
    await showTab(page, 'tracker');
    // Pick, Taken, Taken, Pick, Taken: two players on my team, three elsewhere.
    for (const mine of [true, false, false, true, false]) {
        await page.locator(mine ? '#trackerTab .btn-mine' : '#trackerTab .btn-draft').first().click();
    }
    await page.waitForLoadState('networkidle');
}

/** MLS: the Lineup card's Share menu (improvements M9): opens it and taps a choice, the image or '#copyLineupBtn'. */
export async function shareLineup(page, choice = '#exportBtn') {
    await page.click('#shareLineupBtn');
    await page.click(choice);
}

/** MLS: syncs the fixture Sleeper league (fixtures/sleeper/) as user mds_test. */
export async function seedMls(page) {
    await openForms(page);
    await page.fill('#sleeperUsername', 'mds_test');
    await page.fill('#sleeperLeagueId', FIXTURE_LEAGUE_ID);
    await page.click('#mainSyncBtn');
    await expect(page.locator('#leagueSelect, select').filter({ hasText: 'Fixture League' }).first()).toBeAttached();
    await page.waitForLoadState('networkidle');
}

/**
 * T-Score: clicks the tab's nav button (its data-action="switchTab" runs through the page's
 * delegated listener, js/tscore/main.js). dispatchEvent rather than click(), because a real click
 * first scrolls the button into view, and the nav row scrolls sideways on phones.
 */
export async function showTScoreTab(page, tab) {
    await page.locator(`.tscore-nav-btn[data-tab="${tab}"]`).dispatchEvent('click');
    await expect(page.locator(`#${tab}`)).toHaveClass(/\bactive\b/);
}

/**
 * MLS: uploads a rankings CSV as both ROS and Weekly rankings through the real file inputs and the
 * preview's Save (added in 3C's mls-scout.spec.mjs; shared since 3G).
 */
// Waits for the preview to be open, not just for its text: after one upload's preview closes, its "24 players parsed"
// stays in the hidden overlay, so the next upload's wait passed before its own parse had finished, and Save then did
// nothing (improvements S12: mls-sos-scale.spec.mjs failed this way about 1 in 80).
export async function loadMlsRankings(page, csv = RANKINGS_CSV, count = 24) {
    for (const inputId of ['rosFileInput', 'weeklyFileInput']) {
        await page.setInputFiles('#' + inputId, { name: 'rankings.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
        await expect(page.locator('#rankingsPreviewOverlay')).toBeVisible();
        await expect(page.locator('#rankingsPreviewOverlay')).toContainText(`${count} players parsed`);
        await callApp(page, 'confirmRankingsPreview');
        await expect(page.locator('#rankingsPreviewOverlay')).toBeHidden();
    }
}

// Seeded Math.random for the matchup simulator (added in 3F's mls-sim.spec.mjs; shared since 3G).
export const SIM_SEED = `(() => { let a = 0x9E3779B9; Math.random = function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })();\n`;

/**
 * Replaces Math.random with a seeded generator in the page (init script) and in the simulator's
 * Web Worker (the worker script is served with the seed in front). Call before page.goto(). Returns the
 * list of worker script paths the page loads, filled in as it runs.
 */
// The worker is read from disk, not fetched from the test server: the page downloads the Simulator in the background
// (improvements S20), so a test could end during that fetch and Playwright then failed it, "Response has been disposed" (W20).
const SIM_WORKER = new URL('../js/mls/sim/worker.js', import.meta.url);
export async function seedSimRandom(page) {
    const workerUrls = [];
    await page.addInitScript(SIM_SEED);
    await page.route(/\/js\/mls\/sim\/worker\.js$/, async (route) => {
        workerUrls.push(new URL(route.request().url()).pathname);
        await route.fulfill({ contentType: 'text/javascript', body: SIM_SEED + readFileSync(SIM_WORKER, 'utf8') });
    });
    return workerUrls;
}

/**
 * Trade Finder's market file, format controls and Fetch Market Value are folded under "Market source" (improvements
 * S38, round 4). Opens it if it's closed; fetchMarketValue() then taps Fetch Market Value.
 */
export async function openMarketSource(page) {
    const closed = page.locator('#marketSourceSettings:not([open]) > summary');
    if (await closed.count()) await closed.click();
}
export async function fetchMarketValue(page) {
    await openMarketSource(page);
    await page.click('#scoutTab #fetchMarketValueBtn');
}


// --- T-Score's In-Season sheet (improvements T1) ---
// The page fetches four published CSVs from one Google Sheet on load (js/tscore/inSeason.js, IN_SEASON_URLS): gid 0
// WR, 1 RB, 2 TE, 3 Model Weights. preparePage aborts them like every other outside request; stubInSeasonSheets
// answers them from tests/fixtures/tscore-inseason/ (a copy of the real sheet's format), or from `bodies` (a CSV
// string, or a number for an HTTP status) per tab. Pass it as openApp's beforeGoto.
export const IN_SEASON_SHEET_RE = /^https:\/\/docs\.google\.com\/spreadsheets\/d\/e\/2PACX-1vRr7BzWe[^/]*\/pub\?/;
const IN_SEASON_GIDS = { 0: 'wr', 1: 'rb', 2: 'te', 3: 'weights' };
export const inSeasonFixture = (tab) => readFileSync(new URL(`./fixtures/tscore-inseason/${tab}.csv`, import.meta.url), 'utf8');

export async function stubInSeasonSheets(page, bodies = {}) {
    const requested = [];
    await page.route(IN_SEASON_SHEET_RE, (route) => {
        const tab = IN_SEASON_GIDS[new URL(route.request().url()).searchParams.get('gid')];
        requested.push(tab);
        const body = tab in bodies ? bodies[tab] : inSeasonFixture(tab);
        if (body === null) return route.abort();
        if (typeof body === 'number') return route.fulfill({ status: body, body: '' });
        return route.fulfill({ status: 200, contentType: 'text/csv', body });
    });
    return requested;
}

// --- Kickoffs and game states: Sleeper's /scores (improvements Q1) ---------------------------------------------------
// The specs were written against ESPN's scoreboard, so they describe a week as an ESPN-shaped board ({ events: [{ date,
// status: { type: { state: 'pre' | 'in' | 'post' }, period, clock (seconds) }, competitions: [{ competitors: [{ team:
// { abbreviation }, homeAway }] }] }] }). routeScoreboard() serves that board as Sleeper's /scores answer, so a scenario
// reads the same as before. Any week of any season is matched; read the week from route.request().url() as before
// (it is shown as the old scoreboard URL, ?week=N).
export const SCORES_RE = /api\.sleeper\.(app|com)\/scores\/nfl\/regular\/\d+\/\d+/;

const clockText = (seconds) => (Number.isFinite(seconds) ? `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, '0')}` : null);

export function espnToScores(board) {
    if (!board || !Array.isArray(board.events)) return board;
    return board.events.map((e, i) => {
        const comp = e.competitions[0];
        const st = e.status && e.status.type ? e.status : (comp.status || {});
        const state = st.type && st.type.state;
        const away = comp.competitors.find(c => c.homeAway === 'away') || comp.competitors[0];
        const home = comp.competitors.find(c => c.homeAway === 'home') || comp.competitors[1];
        const period = Number(st.period);
        const over = state === 'post', live = state === 'in';
        return {
            status: over ? 'complete' : live ? 'in_game' : 'pre_game', start_time: Date.parse(e.date), game_id: `t${i}`,
            metadata: {
                away_team: away.team.abbreviation, home_team: home.team.abbreviation,
                is_over: over, is_in_progress: live, has_started: live || over,
                quarter: over ? 'F' : live && period >= 1 ? (period > 4 ? 'OT' : String(period)) : '',
                quarter_num: over ? 4 : live && period >= 1 ? period : '',
                is_overtime: live && period > 4,
                time_remaining: over ? '00:00' : live ? clockText(Number(st.clock)) : '15:00',
            },
        };
    });
}

/** Serves a spec's ESPN-shaped board handler as Sleeper's scores. handler(route): route.fulfill({ json: board }) or { status }. */
export function routeScoreboard(page, handler) {
    return page.route(SCORES_RE, route => {
        const m = /\/scores\/nfl\/regular\/(\d+)\/(\d+)/.exec(route.request().url());
        const oldUrl = `https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?week=${m[2]}&seasontype=2`;
        return handler({
            request: () => ({ url: () => oldUrl, method: () => route.request().method() }),
            fulfill: (o = {}) => route.fulfill(o.json !== undefined ? { ...o, json: espnToScores(o.json) } : o),
            abort: (code) => route.abort(code),
        });
    });
}

/**
 * Draws the page in the site's own font, for a test of what fits: openApp blocks the font files, and the fallback font can
 * be wider (Safari's engine in CI). Handed over as bytes, because Safari's engine remembers the blocked request.
 */
export async function useSiteFont(page) {
    const font = readFileSync(here('../fonts/outfit-latin.woff2')).toString('base64');
    await page.evaluate(async (b64) => {
        const face = new FontFace('Site Font', Uint8Array.from(atob(b64), c => c.charCodeAt(0)), { weight: '400 700' });
        document.fonts.add(await face.load());
        document.body.style.fontFamily = "'Site Font', sans-serif";
    }, font);
}

/**
 * Makes every file the service worker has saved look two days old, so its once-a-day check (sw.js, improvements Q2d)
 * is due on the next load. Chromium only (DevTools).
 */
export async function ageSavedFiles(page) {
    await page.evaluate(async () => {
        const old = new Date(performance.timeOrigin + performance.now() - 2 * 24 * 60 * 60 * 1000).toUTCString();
        for (const name of await caches.keys()) {
            const cache = await caches.open(name);
            await Promise.all((await cache.keys()).map(async (request) => {
                const res = await cache.match(request);
                const headers = new Headers(res.headers);
                headers.set('date', old);
                await cache.put(request, new Response(await res.blob(), { status: res.status, headers }));
            }));
        }
    });
    // The running worker remembers when it was installed: stop it, and the next load starts it afresh.
    const devtools = await page.context().newCDPSession(page);
    // The call returns while the worker is still stopping; a load that starts then can reach both the old one and the new.
    const running = new Map();
    devtools.on('ServiceWorker.workerVersionUpdated', ({ versions }) => versions.forEach((v) => running.set(v.versionId, v.runningStatus)));
    await devtools.send('ServiceWorker.enable');
    await devtools.send('ServiceWorker.stopAllWorkers');
    const deadline = Date.now() + 5000;
    while ([...running.values()].some((status) => status !== 'stopped') && Date.now() < deadline) await new Promise((done) => setTimeout(done, 20));
    await devtools.detach();
}
