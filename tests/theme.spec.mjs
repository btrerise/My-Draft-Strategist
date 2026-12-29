// The light theme and its setting (improvements M19). Its colors are checked by contrast.spec.mjs and visual.spec.mjs.
import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { openApp, expectClean, showTab, seedMls, loadMlsRankings, shareLineup } from './helpers.mjs';

const DARK = 'rgb(10, 14, 23)', LIGHT = 'rgb(232, 237, 245)';
const pageColor = (page) => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
const barColor = (page) => page.evaluate(() => document.querySelector('meta[name="theme-color"]').content);
const pick = (page, name) => page.locator('.theme-setting').getByRole('button', { name, exact: true }).click();
const picked = (page) => page.locator('.theme-setting [aria-pressed="true"]');

test('dark unless you pick otherwise, even on a device set to light', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    for (const path of ['/', '/lineup/', '/t-score/']) {
        await openApp(page, path);
        expect(await pageColor(page), path).toBe(DARK);
    }
});

test('one choice covers both apps and T-Score, and lasts', async ({ page }) => {
    const state = await openApp(page, '/');
    await showTab(page, 'settings');
    await expect(picked(page)).toHaveText('Dark');
    await pick(page, 'Light');
    await expect(picked(page)).toHaveText('Light');
    expect([await pageColor(page), await barColor(page)]).toEqual([LIGHT, '#e8edf5']);
    await page.goto('/t-score/');
    expect(await pageColor(page)).toBe(LIGHT);
    await page.goto('/lineup/');
    await showTab(page, 'settings');
    expect(await pageColor(page)).toBe(LIGHT);
    await expect(picked(page)).toHaveText('Light');
    await pick(page, 'Dark');
    expect([await pageColor(page), await barColor(page)]).toEqual([DARK, '#0a0e17']);
    expect(await page.evaluate(() => localStorage.getItem('shared_theme'))).toBeNull();
    await expectClean(page, state);
});

test('System follows the device, as it changes too', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await openApp(page, '/lineup/');
    await showTab(page, 'settings');
    await pick(page, 'System');
    expect(await pageColor(page)).toBe(LIGHT);
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect.poll(() => pageColor(page)).toBe(DARK);
    await page.reload();
    await expect(picked(page)).toHaveText('System');
});

test('another open tab changes too', async ({ page, context }) => {
    await openApp(page, '/');
    const other = await context.newPage();
    await openApp(other, '/lineup/');
    await showTab(page, 'settings');
    await pick(page, 'Light');
    await expect.poll(() => pageColor(other)).toBe(LIGHT);
    await expect(picked(other)).toHaveText('Light');
});

test('light is there before the app loads', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('shared_theme', 'light'));
    await page.route(/\/js\/(mds|mls|tscore|shared)\/|\/js\/boot\.js/, (route) => route.fulfill({ contentType: 'text/javascript', body: '' }));
    for (const path of ['/', '/lineup/', '/t-score/']) {
        await page.goto(path);
        await page.screenshot(); // WebKit draws Draft Strategist right, but gives its body no color when asked before it has drawn
        expect(await pageColor(page), path).toBe(LIGHT);
    }
});

test('with storage blocked the choice still works on this page', async ({ page }) => {
    await openApp(page, '/');
    await showTab(page, 'settings');
    await page.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); }; });
    await pick(page, 'Light');
    expect(await pageColor(page)).toBe(LIGHT);
    await expect(page.locator('.mds-toast.show')).toContainText("Couldn't save the theme");
    // It holds when another tab saves something else, and System still follows the device.
    const otherKey = () => page.evaluate(() => dispatchEvent(new StorageEvent('storage', { key: 'mds_x' })));
    await otherKey();
    expect(await pageColor(page)).toBe(LIGHT);
    await expect(picked(page)).toHaveText('Light');
    await page.emulateMedia({ colorScheme: 'dark' });
    await pick(page, 'System');
    expect(await pageColor(page)).toBe(DARK);
    await page.emulateMedia({ colorScheme: 'light' });
    await expect.poll(() => pageColor(page)).toBe(LIGHT);
    await otherKey();
    await expect(picked(page)).toHaveText('System');
});

for (const [theme, corner] of [['light', [255, 255, 255]], ['dark', [24, 34, 55]]]) test(`a shared lineup is ${theme} in ${theme}`, async ({ page }) => {
    await openApp(page, '/lineup/', { theme });
    await seedMls(page);
    await loadMlsRankings(page);
    await showTab(page, 'lineup');
    const download = page.waitForEvent('download');
    await shareLineup(page);
    const png = readFileSync(await (await download).path()).toString('base64');
    const at = await page.evaluate(async (data) => {
        const img = new Image();
        img.src = `data:image/png;base64,${data}`;
        await img.decode();
        const c = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height }).getContext('2d');
        c.drawImage(img, 0, 0);
        return [...c.getImageData(img.width / 2, 12, 1, 1).data.slice(0, 3)];
    }, png);
    expect(at).toEqual(corner);
});
