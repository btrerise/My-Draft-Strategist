// Visitor counts (improvements A1): js/shared/analytics.js adds Umami Cloud's script on the live site only, and a
// browser can opt out with ?nocount=1 (?nocount=0 undoes it).
//
// The live hostname is simulated: every request to https://mydraftstrategist.com/ is answered from the local test
// server (tests/serve.mjs), so the pages run exactly as served, under the production hostname. Umami's own script
// (cloud.umami.is) is aborted like every other outside request (helpers.mjs), so these tests also cover a blocked or
// offline script: nothing may log a console.error.
import { test, expect } from '@playwright/test';
import { preparePage, expectClean, openApp, openForms } from './helpers.mjs';

const UMAMI = 'https://cloud.umami.is/script.js';
const WEBSITE_ID = '9cf14075-37fe-4528-bd9c-a596c26c0671';
const PAGES = ['/', '/lineup/', '/t-score/'];

// Serves the repo under another origin. Registered after preparePage, so it wins over its catch-all abort.
async function serveAs(page, origin, baseURL) {
    const bad = [];
    await page.route((url) => url.origin === origin, async (route) => {
        const url = new URL(route.request().url());
        const response = await route.fetch({ url: baseURL + url.pathname + url.search });
        if (response.status() >= 400) bad.push(`HTTP ${response.status()}: ${url.pathname}`);
        await route.fulfill({ response });
    });
    return bad;
}

async function openAs(page, origin, path, baseURL, { fakeUmami = false } = {}) {
    const state = await preparePage(page);
    const bad = await serveAs(page, origin, baseURL);
    if (fakeUmami) await serveFakeUmami(page);
    const umamiRequests = [];
    page.on('request', (req) => { if (req.url().startsWith('https://cloud.umami.is/')) umamiRequests.push(req.url()); });
    await page.goto(origin + path);
    await page.waitForLoadState('networkidle');
    await expectClean(page, state);
    expect(bad, 'local files missing').toEqual([]);
    return { state, umamiRequests };
}

// A stand-in for Umami's script (improvements K3): like the real one, it defines window.umami when it runs, and its
// track() calls are kept in window.__umamiCalls for the test to read. It only runs if the page adds the script tag.
async function serveFakeUmami(page) {
    await page.route(UMAMI, (route) => route.fulfill({
        contentType: 'text/javascript',
        body: 'window.__umamiCalls = window.__umamiCalls || []; window.umami = { track: (...args) => window.__umamiCalls.push(args) };',
    }));
}
const umamiCalls = (page) => page.evaluate(() => window.__umamiCalls || null);

const umamiTag = (page) => page.locator(`script[src="${UMAMI}"]`);
const toast = (page) => page.locator('#mds-toast .toast-message');
const optOut = (page) => page.evaluate(() => localStorage.getItem('shared_analytics_optout'));

for (const path of PAGES) {
    test(`${path} on mydraftstrategist.com adds Umami's script once, deferred, for this site only`, async ({ page, baseURL }) => {
        const { umamiRequests } = await openAs(page, 'https://mydraftstrategist.com', path, baseURL);
        await expect(umamiTag(page)).toHaveCount(1);
        const attrs = await umamiTag(page).evaluate((s) => ({
            defer: s.defer, id: s.dataset.websiteId, domains: s.dataset.domains,
            hash: s.dataset.excludeHash, search: s.dataset.excludeSearch,
        }));
        expect(attrs).toEqual({
            defer: true, id: WEBSITE_ID, domains: 'mydraftstrategist.com,www.mydraftstrategist.com',
            hash: 'true', search: 'true',
        });
        // The browser asked for it (and the test aborted it, which logged nothing: expectClean above).
        expect(umamiRequests).toEqual([UMAMI]);
    });

    test(`${path} never loads Umami on localhost or a branch preview`, async ({ page, baseURL }) => {
        const requests = [];
        page.on('request', (req) => { if (req.url().includes('umami')) requests.push(req.url()); });
        await openApp(page, path);
        await expect(umamiTag(page)).toHaveCount(0);

        const { umamiRequests } = await openAs(page, 'https://a1-test.my-draft-strategist.pages.dev', path, baseURL);
        await expect(umamiTag(page)).toHaveCount(0);
        expect([...requests, ...umamiRequests]).toEqual([]);
    });
}

test('?nocount=1 stops the count in this browser, on every page, until ?nocount=0', async ({ page, baseURL }) => {
    const site = 'https://mydraftstrategist.com';

    // Opt out: no script, a toast that says so, the key saved, and the parameter gone from the address bar
    // (other parameters and the hash kept).
    await openAs(page, site, '/t-score/?foo=bar&nocount=1#top50Tab', baseURL);
    await expect(umamiTag(page)).toHaveCount(0);
    await expect(toast(page)).toContainText("won't be counted");
    expect(await optOut(page)).toBe('1');
    expect(new URL(page.url()).search).toBe('?foo=bar');
    expect(new URL(page.url()).hash).toBe('#top50Tab');

    // It holds on the other pages, with no toast.
    for (const path of ['/', '/lineup/']) {
        const { umamiRequests } = await openAs(page, site, path, baseURL);
        await expect(umamiTag(page)).toHaveCount(0);
        expect(umamiRequests).toEqual([]);
    }

    // Opt back in: counted again, the key removed, a toast that says so.
    const { umamiRequests } = await openAs(page, site, '/?nocount=0', baseURL);
    await expect(umamiTag(page)).toHaveCount(1);
    expect(umamiRequests).toEqual([UMAMI]);
    await expect(toast(page)).toContainText('counted in the site');
    expect(await optOut(page)).toBeNull();
    expect(new URL(page.url()).search).toBe('');
});

test('the opt-out is in neither app\'s backup', async ({ page, baseURL }) => {
    await openAs(page, 'https://mydraftstrategist.com', '/?nocount=1', baseURL);
    const owned = await page.evaluate(async () => {
        const { isMdsOwnedKey, isMlsOwnedKey, KEYS } = await import('/js/shared/storage/keys.js');
        const k = KEYS.shared.analyticsOptOut;
        return { mds: isMdsOwnedKey(k), mls: isMlsOwnedKey(k), stored: localStorage.getItem(k) };
    });
    expect(owned).toEqual({ mds: false, mls: false, stored: '1' });
});

// Shared links (improvements K3): the Share buttons send links ending in ?ref=share. The loader takes it out of the
// address bar and, when the visit is counted, sends one "Shared link opened" event with the page, after Umami's script
// has loaded (Umami can't see query strings: data-exclude-search).
for (const path of PAGES) {
    test(`${path}?ref=share sends one "Shared link opened" event and leaves the address bar`, async ({ page, baseURL }) => {
        await openAs(page, 'https://mydraftstrategist.com', `${path}?ref=share`, baseURL, { fakeUmami: true });
        await expect.poll(() => umamiCalls(page)).toEqual([['Shared link opened', { page: path }]]);
        expect(new URL(page.url()).search).toBe('');
        expect(new URL(page.url()).pathname).toBe(path);
        // A1's setting stays: Umami never records query strings.
        await expect(umamiTag(page)).toHaveAttribute('data-exclude-search', 'true');

        // A reload (the parameter is gone) doesn't count it again.
        await page.reload();
        await page.waitForLoadState('networkidle');
        await expect(umamiTag(page)).toHaveCount(1);
        expect(await umamiCalls(page)).toEqual([]);
    });
}

test('?ref=share keeps the other parameters and the hash', async ({ page, baseURL }) => {
    await openAs(page, 'https://mydraftstrategist.com', '/t-score/?foo=bar&ref=share#top50Tab', baseURL, { fakeUmami: true });
    await expect.poll(() => umamiCalls(page)).toEqual([['Shared link opened', { page: '/t-score/' }]]);
    expect(new URL(page.url()).search).toBe('?foo=bar');
    expect(new URL(page.url()).hash).toBe('#top50Tab');
});

test('a page opened without ?ref=share (or with another ref) sends no event', async ({ page, baseURL }) => {
    await openAs(page, 'https://mydraftstrategist.com', '/lineup/?ref=other', baseURL, { fakeUmami: true });
    await expect(umamiTag(page)).toHaveCount(1);
    await expect.poll(() => umamiCalls(page)).toEqual([]);
    expect(new URL(page.url()).search).toBe('?ref=other');
});

test('?ref=share off the live site, or on an opted-out device: removed from the address bar, nothing sent', async ({ page, baseURL }) => {
    // A branch preview: no script at all.
    const preview = await openAs(page, 'https://a1-test.my-draft-strategist.pages.dev', '/?ref=share#guide', baseURL, { fakeUmami: true });
    expect(preview.umamiRequests).toEqual([]);
    expect(new URL(page.url()).search).toBe('');
    expect(new URL(page.url()).hash).toBe('#guide');
    expect(await umamiCalls(page)).toBeNull();

    // The live site, opted out: no script, no event; and opting back in on that page doesn't send it later.
    await openAs(page, 'https://mydraftstrategist.com', '/?nocount=1', baseURL, { fakeUmami: true });
    const optedOut = await openAs(page, 'https://mydraftstrategist.com', '/lineup/?ref=share', baseURL, { fakeUmami: true });
    expect(optedOut.umamiRequests).toEqual([]);
    expect(new URL(page.url()).search).toBe('');
    await page.locator('a[data-nocount-link]').evaluate((a) => a.click());
    await expect(umamiTag(page)).toHaveCount(1);
    await expect.poll(() => page.evaluate(() => typeof window.umami)).toBe('object');
    expect(await umamiCalls(page)).toEqual([]);
});

test('?nocount=0&ref=share: counted again from this visit, and the shared link counted once', async ({ page, baseURL }) => {
    await openAs(page, 'https://mydraftstrategist.com', '/?nocount=1', baseURL);
    await openAs(page, 'https://mydraftstrategist.com', '/?nocount=0&ref=share', baseURL, { fakeUmami: true });
    await expect(umamiTag(page)).toHaveCount(1);
    await expect.poll(() => umamiCalls(page)).toEqual([['Shared link opened', { page: '/' }]]);
    expect(new URL(page.url()).search).toBe('');
});

test('?ref=share with Umami blocked: no error, and the parameter still goes', async ({ page, baseURL }) => {
    // openAs lets helpers.mjs abort cloud.umami.is (a blocker); expectClean inside it checks for console errors.
    const { umamiRequests } = await openAs(page, 'https://mydraftstrategist.com', '/t-score/?ref=share', baseURL);
    expect(umamiRequests).toEqual([UMAMI]);
    expect(new URL(page.url()).search).toBe('');
    expect(await umamiCalls(page)).toBeNull();
});

// The link at the end of each Visitor Counts line (each Guide, T-Score's The Research): it toggles in place, with no
// reload, so it also works in an installed app (no address bar).
for (const path of PAGES) {
    test(`${path}: "Don't count this device" toggles in place, and back`, async ({ page, baseURL }) => {
        const { umamiRequests } = await openAs(page, 'https://mydraftstrategist.com', path, baseURL);
        expect(umamiRequests).toEqual([UMAMI]);
        const link = page.locator('a[data-nocount-link]');
        await expect(link).toHaveCount(1);
        const before = page.url();

        await expect(link).toHaveText("Don't count this device");
        await link.evaluate((a) => a.click()); // the Guide may be on a hidden tab; the click is what's tested
        await expect(toast(page)).toContainText("won't be counted");
        await expect(link).toHaveText('Count this device again');
        await expect(link).toHaveAttribute('href', '?nocount=0');
        expect(await optOut(page)).toBe('1');
        expect(page.url()).toBe(before); // no navigation

        await link.evaluate((a) => a.click());
        await expect(toast(page)).toContainText('counted in the site');
        await expect(link).toHaveText("Don't count this device");
        expect(await optOut(page)).toBeNull();
        await expect(umamiTag(page)).toHaveCount(1); // still the one tag

        // Opted out, a fresh load shows the other choice and loads nothing; opting back in loads the script then.
        await link.evaluate((a) => a.click());
        const again = await openAs(page, 'https://mydraftstrategist.com', path, baseURL);
        expect(again.umamiRequests).toEqual([]);
        await expect(link).toHaveText('Count this device again');
        await link.evaluate((a) => a.click());
        await expect(umamiTag(page)).toHaveCount(1);
    });
}

test('the link works off the live site too (it only saves the choice)', async ({ page }) => {
    await openApp(page, '/t-score/');
    await page.locator('a[data-nocount-link]').evaluate((a) => a.click());
    expect(await optOut(page)).toBe('1');
    await expect(umamiTag(page)).toHaveCount(0);
});

// Owner's report after A1 deployed (2026-11-03): on a phone, the fatal "Something went wrong loading the app" banner
// named js/shared/analytics.js, over a Lineup Strategist that had loaded fine. boot.js treats any same-origin script that
// fails to load as fatal; this one is optional (visitor counts only). Whatever stops it (a blocker that matches the
// file, one failed request, a challenge), the app must carry on with no banner and no console.error.
for (const path of PAGES) {
    test(`${path}: if the visitor-count loader itself can't load, the app carries on with no error banner`, async ({ page }) => {
        const state = await preparePage(page);
        const blocked = [];
        await page.route(/\/js\/shared\/analytics\.js$/, (route) => { blocked.push(route.request().url()); return route.abort('blockedbyclient'); });
        await page.goto(path);
        await page.waitForLoadState('networkidle');
        expect(blocked.length).toBe(1);
        await expectClean(page, state);
    });
}

test('a real app file that fails to load still raises the error banner (only the visitor counter is optional)', async ({ page }) => {
    await preparePage(page);
    await page.route(/\/js\/mls\/main\.js$/, (route) => route.abort('failed'));
    await page.goto('/lineup/');
    await expect(page.locator('#mds-boot-error')).toBeVisible();
    await expect(page.locator('#mds-boot-error')).toContainText('js/mls/main.js');
});

for (const field of ['#startUsername', '#sleeperUsername']) test(`typing the owner's Sleeper username in ${field} switches this device to not counted; any other name does not`, async ({ page }) => {
    await preparePage(page);
    await page.goto('/lineup/');
    await page.waitForLoadState('networkidle');
    if (field === '#sleeperUsername') await openForms(page); // past Lineup Strategist's start card (U2a)
    await page.fill(field, 'mds_test');
    await page.locator(field).blur();
    expect(await optOut(page)).toBeNull();
    await page.fill(field, 'BTrerise');
    await page.locator(field).blur();
    await expect.poll(() => optOut(page)).toBe('1');
    await expect(page.locator('.toast-message').filter({ hasText: "won't be counted" })).toBeVisible();
});

test('the Umami script asks before every send, and the answer is no once this device is opted out', async ({ page, baseURL }) => {
    await openAs(page, 'https://mydraftstrategist.com', '/lineup/', baseURL);
    expect(await umamiTag(page).evaluate((s) => s.dataset.beforeSend)).toBe('__mdsUmamiBeforeSend');
    const ask = () => page.evaluate(() => window.__mdsUmamiBeforeSend('event', { name: 'Tool' }));
    expect(await ask()).toEqual({ name: 'Tool' });
    await page.evaluate(() => localStorage.setItem('shared_analytics_optout', '1'));
    expect(await ask()).toBeNull();
});
