// A return visit uses the site's saved files without asking the network about each one (improvements Q2d). It used to ask
// for every file on every load, 211 on /lineup/. Now a file is checked once a day (owner's choice); a deploy still
// arrives through the new service worker (release-label.spec.mjs), and its files are checked on every load until one
// check comes 10 minutes after it installed.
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
    let last = Date.now();
    const note = (r) => {
        if (!r.serviceWorker() || !r.url().startsWith('http://localhost')) return;
        asked.push(new URL(r.url()).pathname);
        last = Date.now();
    };
    page.context().on('request', note);
    await action();
    await page.waitForLoadState('networkidle');
    // The page's idle doesn't wait for the service worker's own checks, and a late one would count in the next load.
    await expect.poll(() => Date.now() - last, { timeout: 10_000 }).toBeGreaterThan(500);
    page.context().off('request', note);
    return asked;
}

for (const path of ['/', '/lineup/', '/t-score/']) {
    test(`${path}: files are asked for until the install has settled, then once a day`, async ({ page }) => {
        const state = await visit(page, path);
        const reload = () => askedDuring(page, () => page.reload());

        // Just installed: an old file from an edge still on the previous deploy must be replaced on the next load.
        for (let i = 0; i < 2; i++) expect(await reload()).toContain('/css/base.css');

        await ageSavedFiles(page);
        const raw = []; const t0 = Date.now(); const ids = new Map();
        page.on('framenavigated', (f) => raw.push([Date.now() - t0, 'NAV ' + f.url()]));
        page.context().on('serviceworker', () => raw.push([Date.now() - t0, 'NEW WORKER']));
        page.context().on('request', (r) => { if (!r.url().startsWith('http://localhost')) return; const w = r.serviceWorker(); if (w && !ids.has(w)) ids.set(w, ids.size); const h = r.headers(); raw.push([Date.now() - t0, new URL(r.url()).pathname, w ? 'sw' + ids.get(w) : 'page', r.resourceType(), h['purpose'] || h['sec-purpose'] || '', h['cache-control'] || '']); });
        page.context().on('requestfailed', (r) => raw.push([Date.now() - t0, 'FAILED ' + r.url().slice(21), r.serviceWorker() ? 'sw' : 'page', r.failure()?.errorText]));
        const daily = (await reload()).filter((p) => CODE.test(p));
        const dups = daily.filter((p, i) => daily.indexOf(p) !== i); console.log((dups.length ? 'DUP ' + dups + '\n   ' + raw.map((x) => x.join(' ')).join('\n   ') : 'NODUP ' + path));
        expect(daily).toContain('/css/base.css');
        expect(daily).toContain('/js/shared/globals.js');
        expect(daily.filter((p, i) => daily.indexOf(p) !== i), 'asked for twice').toEqual([]);

        const settled = await reload();
        expect(settled).toContain(path); // the page itself always comes fresh
        expect(settled.filter((p) => CODE.test(p))).toEqual([]);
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
