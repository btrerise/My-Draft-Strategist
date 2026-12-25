// A return visit uses the site's saved files without asking the network about each one (improvements Q2d). It used to ask
// for every file on every load, 211 on /lineup/. Now a file is checked once a day (owner's choice); a deploy still
// arrives through the new service worker (release-label.spec.mjs).
import { test, expect } from '@playwright/test';
import { ageSavedFiles, preparePage, expectClean } from './helpers.mjs';

test.use({ serviceWorkers: 'allow' });
test.skip(({ browserName }) => browserName === 'webkit', "Playwright sees a service worker's own requests only in Chromium");

const CODE = /\.(js|css|woff2)$/;

async function visit(page, path) {
    const state = await preparePage(page);
    await page.goto(path);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    await page.waitForLoadState('networkidle');
    return state;
}

/** The paths the service worker asks the network for while `action` runs and the page settles. */
async function askedDuring(page, action) {
    const asked = [];
    const note = (r) => { if (r.serviceWorker() && r.url().startsWith('http://localhost')) asked.push(new URL(r.url()).pathname); };
    page.context().on('request', note);
    await action();
    await page.waitForLoadState('networkidle');
    page.context().off('request', note);
    return asked;
}

for (const path of ['/', '/lineup/', '/t-score/']) {
    test(`${path}: a reload asks only for the page, and once a day for its files`, async ({ page }) => {
        const state = await visit(page, path);
        const reload = () => askedDuring(page, () => page.reload());

        const first = await reload();
        expect(first).toContain(path); // the page itself always comes fresh
        expect(first.filter((p) => CODE.test(p))).toEqual([]);

        await ageSavedFiles(page);
        const daily = (await reload()).filter((p) => CODE.test(p));
        expect(daily).toContain('/css/base.css');
        expect(daily).toContain('/js/shared/globals.js');
        expect(new Set(daily).size).toBe(daily.length); // each once

        expect((await reload()).filter((p) => CODE.test(p))).toEqual([]);
        await expectClean(page, state);
    });
}

test('a file that was saved wrong is put right by the daily check', async ({ page }) => {
    await visit(page, '/t-score/');
    const saved = () => page.evaluate(async () => (await (await caches.match('/css/tscore.css')).text()).slice(0, 20));
    const real = await saved();
    await page.evaluate(async () => {
        const cache = await caches.open((await caches.keys())[0]);
        await cache.put('/css/tscore.css', new Response('/* an old file */', { headers: { 'content-type': 'text/css' } }));
    });
    await ageSavedFiles(page);
    await page.reload();
    await expect.poll(saved).toBe(real);
});

test('a daily check that gets no answer keeps the saved file, and tries again next time', async ({ page }) => {
    await visit(page, '/t-score/');
    await ageSavedFiles(page);
    const css = /\/css\/tscore\.css$/;
    await page.context().route(css, (route) => route.abort());
    for (let i = 0; i < 2; i++) {
        expect(await askedDuring(page, () => page.reload())).toContain('/css/tscore.css');
        expect(await page.evaluate(() => [...document.styleSheets].some((s) => s.href?.endsWith('/css/tscore.css') && s.cssRules.length > 0))).toBe(true);
    }
});
