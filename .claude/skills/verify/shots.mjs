// Screenshots for the user pass (improvements W11): the chosen tabs at 375 and 1280 px, at 2x.
//
//   node .claude/skills/verify/shots.mjs --out /mnt/project-files/<card> --tabs lineup,roster
//
//   --page /lineup/     the page: / , /lineup/ (default) or /t-score/
//   --tabs a,b          tab ids (MDS_TABS, MLS_TABS, TSCORE_TABS in tests/helpers.mjs)
//   --name pass         file name prefix: <name>-<tab>-375.png and <name>-<tab>-1280.png
//   --empty             a first visit, with nothing set up (default: the tests' fixture league or draft)
//   --backup file.json  the owner's Lineup Strategist backup, with live Sleeper data and today's clock
//   --league "Name"     with --backup: the league to open
//   --steps file.mjs    default export async (page, { width, helpers }): runs on each tab before its shot
//   --full              the whole page, not just the first screen
//                       (toasts are hidden: to show one, take that shot in --steps)
//
// Tests' fixtures run offline on a fixed clock (tests/helpers.mjs). Exits 1 if a page logged an error.
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { createRequire } from 'node:module';
import * as helpers from '../../../tests/helpers.mjs';
import { chromiumLaunchOptions } from '../../../tests/browser.mjs';

const TESTS = fileURLToPath(new URL('../../../tests/', import.meta.url));
const { chromium } = createRequire(`${TESTS}package.json`)('@playwright/test');

const { values: opt } = parseArgs({ options: {
    out: { type: 'string' }, page: { type: 'string', default: '/lineup/' }, tabs: { type: 'string' },
    name: { type: 'string', default: 'pass' }, empty: { type: 'boolean' }, backup: { type: 'string' },
    league: { type: 'string' }, steps: { type: 'string' }, full: { type: 'boolean' },
} });
if (!opt.out || !opt.tabs) throw new Error('Needs --out <folder> and --tabs <a,b>');
if (opt.backup && opt.page !== '/lineup/') throw new Error('--backup is for /lineup/');
const hideToasts = readFileSync(`${TESTS}hide-transient.css`, 'utf8');
const steps = opt.steps ? (await import(pathToFileURL(resolve(opt.steps)))).default : null;
mkdirSync(opt.out, { recursive: true });

// Waits until nothing has been in flight for 500 ms. Playwright's 'networkidle' fires once per page load, so it returns
// at once after a tab or league switch. Live data (score refreshes) may never go quiet, so this gives up after 25 s and says so.
const inFlight = new Set();
function trackRequests(page) {
    inFlight.clear();
    page.on('request', (r) => inFlight.add(r));
    for (const done of ['requestfinished', 'requestfailed']) page.on(done, (r) => inFlight.delete(r));
}
async function settle(page) {
    const end = Date.now() + 25_000;
    for (let quiet = 0; quiet < 500 && Date.now() < end;) {
        await page.waitForTimeout(100);
        quiet = inFlight.size ? 0 : quiet + 100;
    }
    if (inFlight.size) console.log(`! still loading after 25 s: ${[...inFlight].slice(0, 3).map((r) => r.url()).join(', ')}`);
}

async function open(page) {
    if (opt.backup) {
        const errors = [];
        page.on('pageerror', (e) => errors.push(`uncaught: ${e.message}`));
        page.on('console', (m) => {
            // Blocked photos and /api/ (Pages Functions, which serve.mjs doesn't run) only log a failed load.
            if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) errors.push(`console.error: ${m.text()}`);
        });
        // Live data: only PapaParse is served locally (cdnjs is blocked in cloud sessions).
        await page.route(/cdnjs\.cloudflare\.com\/.*PapaParse/, (r) => r.fulfill({ path: `${TESTS}node_modules/papaparse/papaparse.min.js` }));
        await page.goto(opt.page);
        await page.setInputFiles('#mlsImportFileInput', opt.backup);
        await Promise.all([page.waitForEvent('load'), page.getByRole('button', { name: 'Replace My Data' }).click()]);
        await settle(page);
        if (opt.league) {
            await page.locator('#headerLeagueSelect').selectOption({ label: opt.league }, { force: true });
            await settle(page);
        }
        return { errors };
    }
    const tscore = opt.page === '/t-score/';
    const state = await helpers.openApp(page, opt.page, {
        setupFolds: 'default',
        beforeGoto: async (p) => {
            await p.route(/\/fonts\/[^/]+\.woff2$/, (r) => r.continue()); // the tests block the site's font; a user sees it
            if (tscore) await helpers.stubInSeasonSheets(p);
        },
    });
    if (!opt.empty && opt.page === '/') await helpers.seedMds(page);
    if (!opt.empty && opt.page === '/lineup/') {
        await helpers.seedMls(page);
        await helpers.loadMlsRankings(page);
    }
    return state;
}

// Its own server on a free port: a test run's server on 4173 may be another checkout's.
const port = await new Promise((done) => { const s = createServer().listen(0, () => { const p = s.address().port; s.close(() => done(p)); }); });
const server = spawn(process.execPath, ['serve.mjs'], { cwd: TESTS, env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise((ready, fail) => { server.stdout.once('data', ready); server.once('exit', () => fail(new Error('serve.mjs stopped'))); });
let browser;
try {
    browser = await chromium.launch(chromiumLaunchOptions());
    for (const [width, height] of [[375, 812], [1280, 900]]) {
        const phone = width < 600;
        const context = await browser.newContext({
            baseURL: `http://localhost:${port}`, viewport: { width, height }, deviceScaleFactor: 2,
            isMobile: phone, hasTouch: phone, serviceWorkers: 'block',
        });
        const page = await context.newPage();
        trackRequests(page);
        const state = await open(page);
        for (const tab of opt.tabs.split(',')) {
            await (opt.page === '/t-score/' ? helpers.showTScoreTab : helpers.showTab)(page, tab);
            await settle(page);
            if (steps) {
                await steps(page, { width, helpers });
                await settle(page);
            }
            const sideways = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
            if (sideways > 0) console.log(`! ${tab} at ${width}px scrolls sideways by ${sideways}px`);
            const path = resolve(opt.out, `${opt.name}-${tab}-${width}.png`);
            await page.screenshot({ path, fullPage: opt.full, style: hideToasts });
            console.log(path);
        }
        if (state.errors.length) { console.error(`Page errors at ${width}px:\n  ${state.errors.join('\n  ')}`); process.exitCode = 1; }
        await context.close();
    }
} finally {
    await browser?.close();
    server.kill();
}
