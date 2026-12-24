// Send to another device (improvements S69) from one browser to another, through the real Pages Function with its storage
// in memory: the two sheets, the link, a device that already has data, a first visit, and what goes wrong.
// The code, the lock and which keys go: tests/unit/sendDevice.test.mjs.
import { test, expect } from '@playwright/test';
import { onRequest } from '../functions/api/send.js';
import { memoryKv } from './unit/helpers/memoryKv.mjs';
import { expectClean, loadMlsRankings, openApp, seedMds, seedMls, showTab } from './helpers.mjs';

const button = (page, name) => page.getByRole('button', { name, exact: true });
const sheet = (page) => page.locator('.send-sheet');
const stored = (page, key) => page.evaluate((k) => localStorage.getItem(k), key);

const serve = (page, kv) => page.route('**/api/send', async (route) => {
    const req = route.request();
    const body = req.method() === 'PUT' ? req.postDataBuffer() : undefined;
    const res = await onRequest({ env: { FFC_LISTS: kv }, request: new Request('https://x.test/api/send', { method: req.method(), headers: { 'x-send-id': req.headers()['x-send-id'] }, body }) });
    await route.fulfill({ status: res.status, headers: Object.fromEntries(res.headers), body: Buffer.from(await res.arrayBuffer()) });
});

/** Another device: its own storage, the same mailbox. */
async function device(browser, info, path, kv, opts = {}) {
    const { baseURL, viewport, deviceScaleFactor, isMobile, hasTouch } = info.project.use;
    const context = await browser.newContext({ baseURL, viewport, deviceScaleFactor, isMobile, hasTouch, serviceWorkers: 'block' });
    const page = await context.newPage();
    const state = await openApp(page, path, { ...opts, beforeGoto: (p) => serve(p, kv) });
    return { page, state, context };
}

async function getCode(page, what = 'Everything') {
    await showTab(page, 'settings');
    await button(page, 'Send to another device').click();
    await sheet(page).getByRole('radio', { name: what }).check();
    await button(page, 'Get a code').click();
    await expect(page.locator('.send-code')).toHaveText(/^[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}$/);
    return page.locator('.send-code').textContent();
}
async function typeCode(page, code) {
    await sheet(page).getByLabel('Code').fill(code);
    await button(page, 'Find my data').click();
}
const saveAndReload = (page, name) => Promise.all([page.waitForEvent('load'), button(page, name).click()]);

test('Lineup Strategist: everything, to a first visit, once', async ({ page, browser }, info) => {
    const kv = memoryKv();
    const state = await openApp(page, '/lineup/', { beforeGoto: (p) => serve(p, kv) });
    await seedMls(page);
    await loadMlsRankings(page);
    await showTab(page, 'settings');
    await button(page, 'Send to another device').click();
    await expect(sheet(page)).toContainText(/1 league, \d ranking sets? and your settings\./);
    await button(page, 'Close').click();
    await expect(sheet(page)).toHaveCount(0);
    const code = await getCode(page);
    await expect(sheet(page)).toContainText('Works once, until');
    // Nothing readable is kept.
    const [kept] = [...kv.data.values()];
    expect(Buffer.from(kept).toString('latin1')).not.toContain('Fixture');

    const other = await device(browser, info, '/lineup/', kv, { setupFolds: 'default' });
    await button(other.page, 'Have a code from another device?').click();
    await expect(sheet(other.page).getByLabel('Code')).toBeFocused();
    await typeCode(other.page, code.toLowerCase().replace(/-/g, ' '));
    await expect(sheet(other.page)).toContainText('Ready to add');
    await expect(sheet(other.page).getByRole('heading')).toBeFocused();
    await expect(sheet(other.page)).not.toContainText('This replaces');
    // Looking doesn't use it up.
    expect(kv.data.size).toBe(1);
    await saveAndReload(other.page, 'Add to this device');
    await expect(other.page.locator('#headerLeagueSelect')).toContainText('Fixture League');
    expect(await stored(other.page, 'mls_leagues')).toBe(await stored(page, 'mls_leagues'));
    await expect.poll(() => kv.data.size).toBe(0);
    // Said once, and nobody who just brought their leagues over is asked if they're new.
    await expect(other.page.locator('.toast-message')).toHaveText(/^1 league and \d ranking sets? added\.$/);
    await expect(other.page.locator('#guideBanner')).toBeHidden();
    await expect(other.page.locator('#draftBanner')).toBeHidden();
    await other.page.reload();
    await expect(other.page.locator('#headerLeagueSelect')).toContainText('Fixture League');
    await expect(other.page.locator('#guideBanner')).toBeHidden();
    await expect(other.page.locator('.toast-message')).toHaveCount(0);
    await expectClean(other.page, other.state);
    await other.context.close();
    await expectClean(page, state);
});

test('Lineup Strategist: rankings only, by link, to a device with its own data', async ({ page, browser }, info) => {
    const kv = memoryKv();
    await openApp(page, '/lineup/', { beforeGoto: (p) => serve(p, kv) });
    await seedMls(page);
    await loadMlsRankings(page);
    const code = await getCode(page, 'Rankings only');

    const other = await device(browser, info, '/lineup/', kv);
    await seedMls(other.page);
    await other.page.evaluate(() => {
        const leagues = JSON.parse(localStorage.getItem('mls_leagues'));
        leagues[0].name = 'My phone name';
        localStorage.setItem('mls_leagues', JSON.stringify(leagues));
        localStorage.setItem('mls_trade_settings', '{"phone":1}');
    });
    // A new visit on the link; the address doesn't keep the code.
    await other.page.goto('about:blank');
    await other.page.goto(`/lineup/#code=${code}`);
    await expect(sheet(other.page)).toContainText('Ranking sets');
    expect(other.page.url()).not.toContain('code');
    // A sync still under way can't write the old data back before the reload.
    await other.page.evaluate(() => { const old = localStorage.getItem('mls_leagues'); setInterval(() => localStorage.setItem('mls_leagues', old), 1); });
    await other.page.route('**/lineup/', async (route) => { await new Promise((done) => setTimeout(done, 300)); await route.fallback(); });
    await saveAndReload(other.page, /Add to this device|Replace my data/);
    const [league] = JSON.parse(await stored(other.page, 'mls_leagues'));
    const [sent] = JSON.parse(await stored(page, 'mls_leagues'));
    expect(league.name).toBe('My phone name');
    expect(league.rosRankingSetId).toBe(sent.rosRankingSetId);
    expect(await stored(other.page, 'mls_trade_settings')).toBe('{"phone":1}');
    expect(await stored(other.page, 'mls_ranking_sets_ros')).toBe(await stored(page, 'mls_ranking_sets_ros'));
    await showTab(other.page, 'roster');
    await expectClean(other.page, other.state);
    await other.context.close();
});

test('Draft Strategist: everything replaces what is here; its code in Lineup Strategist leads back', async ({ page, browser }, info) => {
    const kv = memoryKv();
    await openApp(page, '/', { beforeGoto: (p) => serve(p, kv) });
    await seedMds(page);
    const code = await getCode(page);

    const other = await device(browser, info, '/lineup/', kv, { setupFolds: 'default' });
    await button(other.page, 'Have a code from another device?').click();
    await typeCode(other.page, code);
    await expect(sheet(other.page)).toContainText("That's from Draft Strategist");
    await other.page.getByRole('link', { name: 'Open Draft Strategist' }).click();
    await expect(sheet(other.page)).toContainText('Ranked players');
    await expect(other.page).toHaveURL(/\/$/);
    await saveAndReload(other.page, 'Add to this device');
    expect(await stored(other.page, 'mds_drafts')).toBe(await stored(page, 'mds_drafts'));
    await expect(other.page.locator('.toast-message')).toHaveText(/ranked players added\.$/);
    await expect(other.page.locator('#guideBanner')).toBeHidden();
    await showTab(other.page, 'tracker');
    await expectClean(other.page, other.state);

    // Sent again, onto data this time; and Cancel changes nothing.
    await button(page, 'Close').click();
    await expect(sheet(page)).toHaveCount(0);
    const again = await getCode(page);
    await showTab(other.page, 'settings');
    await button(other.page, 'Have a code?').last().click();
    await typeCode(other.page, again);
    await expect(sheet(other.page)).toContainText('This replaces the 1 draft and rankings saved on this device.');
    await button(other.page, 'Cancel').click();
    await expect(sheet(other.page)).toHaveCount(0);
    expect(kv.data.size).toBe(1);
    await other.context.close();
});

test('what goes wrong is said in the sheet', async ({ page }) => {
    const kv = memoryKv();
    const state = await openApp(page, '/lineup/', { beforeGoto: (p) => serve(p, kv) });
    await showTab(page, 'settings');
    await button(page, 'Send to another device').click();
    await expect(sheet(page)).toContainText("There's nothing saved here to send yet.");
    await button(page, 'Close').click();
    await expect(sheet(page)).toHaveCount(0);

    await button(page, 'Have a code?').last().click();
    await typeCode(page, 'K7QM');
    await expect(sheet(page).getByRole('alert')).toHaveText('A code is 12 letters and numbers, like K7QM-2XRP-9DFT.');
    await page.route('**/api/send', (route) => route.abort());
    await typeCode(page, 'K7QM-2XRP-9DFT');
    await expect(sheet(page).getByRole('alert')).toHaveText("Couldn't look up that code. Check your connection and try again.");
    await page.unroute('**/api/send');
    await page.route('**/api/send', (route) => route.fulfill({ status: 200, body: 'not a parcel, but long enough to look like one' }));
    await button(page, 'Find my data').click();
    await expect(sheet(page).getByRole('alert')).toContainText("Found it, but this browser couldn't open it.");
    await expect(button(page, 'Find my data')).toBeEnabled();
    await expectClean(page, state);
});

test('Copy a link says so in the sheet, and shows the link when it can\'t', async ({ page }) => {
    await openApp(page, '/lineup/', { beforeGoto: (p) => serve(p, memoryKv()) });
    await seedMls(page);
    const code = await getCode(page);
    await page.evaluate(() => { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: (t) => { window.copied = t; return window.refuse ? Promise.reject(new Error('no')) : Promise.resolve(); } } }); });
    await button(page, 'Copy a link instead').click();
    await expect(sheet(page).getByRole('status')).toHaveText('Open it on your other device. It works once.');
    expect(await page.evaluate(() => window.copied)).toMatch(new RegExp(`/lineup/#code=${code}$`));
    await page.evaluate(() => { window.refuse = true; });
    await button(page, 'Link copied').click();
    await expect(sheet(page).getByRole('status')).toContainText(`/lineup/#code=${code}`);
});

test('the code box puts its dashes in', async ({ page }) => {
    await openApp(page, '/lineup/', { setupFolds: 'default' });
    await button(page, 'Have a code from another device?').click();
    const box = sheet(page).getByLabel('Code');
    await box.pressSequentially('k7qm2');
    await expect(box).toHaveValue('k7qm-2');
    // Deleting goes back through a dash without a fight, and one typed by hand isn't doubled.
    await box.press('Backspace');
    await box.press('Backspace');
    await expect(box).toHaveValue('k7qm');
    await box.pressSequentially('-2xrp9dft');
    await expect(box).toHaveValue('k7qm-2xrp-9dft');
    // A fix in the middle leaves the cursor where it was.
    await box.press('Home');
    await box.press('Delete');
    await box.pressSequentially('a');
    await expect(box).toHaveValue('a7qm-2xrp-9dft');
    expect(await box.evaluate((el) => el.selectionStart)).toBe(1);
});

test('a code nobody made', async ({ page }) => {
    // The Function's 404 is an answer, not a page error: served as one here, past expectClean's check for missing files.
    await openApp(page, '/lineup/', { beforeGoto: (p) => serve(p, memoryKv()) });
    await showTab(page, 'settings');
    await button(page, 'Have a code?').last().click();
    await typeCode(page, 'K7QM-2XRP-9DFT');
    await expect(sheet(page).getByRole('alert')).toContainText('Nothing found for that code.');
    // It's about the last code, so it goes when the next one is typed.
    await sheet(page).getByLabel('Code').fill('K7QM');
    await expect(sheet(page).getByRole('alert')).toHaveCount(0);
});

test('storage full: the data here stays, and the code still works', async ({ page }) => {
    const kv = memoryKv();
    await openApp(page, '/lineup/', { beforeGoto: (p) => serve(p, kv) });
    await seedMls(page);
    const code = await getCode(page);
    const before = await stored(page, 'mls_leagues');
    await button(page, 'Close').click();
    await expect(sheet(page)).toHaveCount(0);
    await button(page, 'Have a code?').last().click();
    await typeCode(page, code);
    await expect(sheet(page)).toContainText('This replaces the 1 league');
    await page.evaluate(() => {
        const real = Storage.prototype.setItem;
        let failed = false;
        Storage.prototype.setItem = function (k, v) {
            if (!failed && k === 'mls_leagues') { failed = true; throw new DOMException('full', 'QuotaExceededError'); }
            return real.call(this, k, v);
        };
    });
    await button(page, 'Replace my data').click();
    await expect(sheet(page).getByRole('alert')).toContainText('Your data is as it was.');
    expect(await stored(page, 'mls_leagues')).toBe(before);
    expect(kv.data.size).toBe(1);
});
