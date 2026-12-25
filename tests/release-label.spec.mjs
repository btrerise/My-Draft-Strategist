// The version line at the foot of the Setup tab names the release this browser is running (improvements F61). It used to
// be typed by hand and hadn't changed since October.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { ageSavedFiles, openApp, preparePage, expectClean, TEST_RELEASE } from './helpers.mjs';
import { releaseInSource } from '../js/shared/ui/releaseLabel.js';

const SW = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
const RELEASE = releaseInSource(SW);
const APPS = [{ path: '/', name: 'My Draft Strategist' }, { path: '/lineup/', name: 'My Lineup Strategist' }];
const line = (page) => page.locator('#setupTab [data-action="tapVersion"]');

for (const app of APPS) {
    test.describe(app.path, () => {
        test('a first visit shows the release in sw.js', async ({ page }) => {
            const state = await openApp(page, app.path);
            await expect(line(page)).toHaveText(`${app.name} ${TEST_RELEASE}`);
            await expectClean(page, state);
        });

        test('a release that can\'t be read leaves the app\'s name alone', async ({ page }) => {
            await preparePage(page);
            const asked = page.waitForRequest(/\/sw\.js$/);
            await page.route(/\/sw\.js$/, (route) => route.abort());
            await page.goto(app.path);
            await asked;
            await page.waitForLoadState('networkidle');
            await expect(line(page)).toHaveText(app.name);
        });
    });
}

// The site with a sw.js that can change, as a deploy does. Playwright can't stub the service worker's own script.
async function deployableSite(baseURL) {
    const site = { release: RELEASE, installs: true, reads: 0 }; // reads: how often the page's own sw.js was answered
    const server = createServer(async (req, res) => {
        const from = await fetch(baseURL + req.url);
        // `installs: false`: the browser's check for a new service worker still finds the old one.
        const release = req.headers['service-worker'] && !site.installs ? RELEASE : site.release;
        const body = req.url === '/sw.js' ? SW.replace(`draft-strategist-${RELEASE}`, `draft-strategist-${release}`) : Buffer.from(await from.arrayBuffer());
        res.writeHead(from.status, { 'content-type': from.headers.get('content-type'), 'cache-control': 'no-store' }).end(body, () => { if (req.url === '/sw.js' && !req.headers['service-worker']) site.reads++; });
    });
    await new Promise((done) => server.listen(0, 'localhost', done));
    site.url = `http://localhost:${server.address().port}`;
    site.close = () => { server.closeAllConnections(); server.close(); };
    return site;
}

test.describe('with the service worker', () => {
    test.use({ serviceWorkers: 'allow' });
    let site;
    test.beforeEach(async ({ baseURL }) => { site = await deployableSite(baseURL); });
    test.afterEach(() => site.close());

    for (const app of APPS) {
        test(`${app.path}: the old release while its files are still showing, the new one once they aren't`, async ({ page }) => {
            await preparePage(page);
            await page.goto(site.url + app.path);
            await expect(line(page)).toHaveText(`${app.name} ${RELEASE}`);
            await page.evaluate(async () => { await navigator.serviceWorker.ready; });
            const reads = site.reads;
            await page.reload();
            expect(await page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
            await expect(line(page)).toHaveText(`${app.name} ${RELEASE}`);
            // The line came from the cache. The install is minutes old, so the service worker is still checking its files (Q2d):
            // a deploy before its sw.js is answered would put the new release in the old cache a load early.
            await expect.poll(() => site.reads).toBeGreaterThan(reads);

            // A deploy. The next load still gets the old scripts from the cache, so it says the old release, even though
            // the site's sw.js already has the new one.
            site.release = 'v99.0.1';
            await page.reload();
            await expect(line(page)).toHaveText(`${app.name} ${RELEASE}`);

            // The new service worker finishes installing in the background; the load after that is the new release.
            await expect.poll(() => page.evaluate(() => caches.keys()), { timeout: 15_000 }).toEqual(['draft-strategist-v99.0.1']);
            await expect(line(page)).toHaveText(`${app.name} ${RELEASE}`);
            await page.reload();
            await expect(line(page)).toHaveText(`${app.name} v99.0.1`);
        });

        // /code-review: when the new service worker doesn't install, the old one's daily check (Q2d) still brings the new
        // scripts, into the old cache.
        test(`${app.path}: new scripts stored by the old service worker's daily check say the new release`, async ({ page, browserName }) => {
            test.skip(browserName === 'webkit', 'ageSavedFiles stops the service worker with DevTools');
            await preparePage(page);
            await page.goto(site.url + app.path);
            await page.evaluate(async () => { await navigator.serviceWorker.ready; });
            Object.assign(site, { release: 'v99.0.1', installs: false });
            await ageSavedFiles(page);
            await page.reload();
            await expect(line(page)).toHaveText(`${app.name} ${RELEASE}`);
            await page.waitForLoadState('networkidle');
            await page.reload();
            await expect(line(page)).toHaveText(`${app.name} v99.0.1`);
            expect(await page.evaluate(() => caches.keys())).toEqual([`draft-strategist-${RELEASE}`]);
        });
    }
});
