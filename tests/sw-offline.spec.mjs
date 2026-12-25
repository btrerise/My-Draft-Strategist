// Offline, a page opens as itself (improvements Q2d, from the 2026-12-18 code review's bug 8). A navigation with a query
// string (a shared /lineup/?ref=share link, ?nocount=1) didn't match the cached page, and the fallback was always the
// home page, so an offline Lineup Strategist link opened Draft Strategist.
import { test, expect } from '@playwright/test';
import { preparePage } from './helpers.mjs';

test.use({ serviceWorkers: 'allow' });
test.skip(({ browserName }) => browserName === 'webkit', "Playwright can stub a service worker's own requests only in Chromium");

const TITLES = { '/': /^My Draft Strategist$/, '/lineup/': /Lineup Strategist/, '/t-score/': /T-Score/ };

/** Visits `path` with the network up until the service worker is in control, then cuts the site off, the worker's requests too. */
async function visitThenGoOffline(page, path) {
    await preparePage(page);
    await page.goto(path);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    await page.context().route(/^http:\/\/localhost/, (route) => route.abort('internetdisconnected'));
}

for (const [path, title] of Object.entries(TITLES)) {
    test(`offline, ${path} with a query string opens that page`, async ({ page }) => {
        await visitThenGoOffline(page, '/t-score/'); // the other pages are only precached, never opened
        await page.goto(`${path}?ref=share`);
        await expect(page).toHaveTitle(title);
        // Its logos too, though it was never opened: they used to show as broken pictures.
        await page.waitForLoadState('networkidle');
        const pictures = await page.evaluate(() => [...document.images]
            .filter((img) => new URL(img.src).origin === location.origin)
            .map((img) => ({ src: new URL(img.src).pathname, drawn: img.complete && img.naturalWidth > 0 })));
        expect(pictures.length).toBeGreaterThan(0);
        expect(pictures.filter((img) => !img.drawn)).toEqual([]);
    });
}

test('offline, an address under a page that was never saved opens that page, not the home page', async ({ page }) => {
    await visitThenGoOffline(page, '/');
    for (const [address, title] of [['/lineup', TITLES['/lineup/']], ['/t-score/old-link', TITLES['/t-score/']], ['/nowhere', TITLES['/']]]) {
        await page.goto(address);
        await expect(page).toHaveTitle(title);
    }
});

test('a page opened with a query string is saved once, as the page itself', async ({ page }) => {
    await preparePage(page);
    await page.goto('/t-score/');
    await page.evaluate(() => navigator.serviceWorker.ready);
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    // A newer page comes back for a shared link: offline, the plain address must show that one too.
    await page.context().route(/\/t-score\/\?ref=share$/, async (route) => {
        const res = await route.fetch();
        await route.fulfill({ response: res, body: (await res.text()).replace(/<title>[^<]*/, '<title>Newer T-Score') });
    });
    await page.goto('/t-score/?ref=share');
    await expect(page).toHaveTitle('Newer T-Score');
    const saved = () => page.evaluate(async () => {
        const cache = await caches.open((await caches.keys())[0]);
        const urls = (await cache.keys()).map((r) => new URL(r.url)).filter((u) => u.pathname === '/t-score/').map((u) => u.search);
        return { urls, newer: (await (await cache.match('/t-score/')).text()).includes('Newer T-Score') };
    });
    await expect.poll(saved).toEqual({ urls: [''], newer: true });
});
