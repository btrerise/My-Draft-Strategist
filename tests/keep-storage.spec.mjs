// The site asks the browser to keep its saved data (improvements F55): quietly, once something is saved, once a visit.
import { test, expect } from '@playwright/test';
import { expectClean, openApp, seedMds, seedMls, showTab } from './helpers.mjs';

// Counts the requests, across reloads.
const stub = (answer) => async (page) => {
    await page.addInitScript((yes) => {
        const count = () => Number(sessionStorage.getItem('test_asks') || 0);
        // On the prototype: WebKit loses what's set on navigator.storage itself before the page's scripts run.
        StorageManager.prototype.persisted = async () => yes && count() > 0;
        StorageManager.prototype.persist = async () => { sessionStorage.setItem('test_asks', count() + 1); return yes; };
    }, answer);
};
const asks = (page) => page.evaluate(() => Number(sessionStorage.getItem('test_asks') || 0));
// What this browser has, for the failure message.
const browserStorage = (page) => page.evaluate(() => `secure ${isSecureContext}, storage ${typeof navigator.storage}, stub ${/test_asks/.test(String(navigator.storage?.persist))}, ${navigator.userAgent}`);

for (const [name, path, tab, seed] of [['Lineup Strategist', '/lineup/', 'roster', seedMls], ['Draft Strategist', '/', 'board', seedMds]]) {
    test.describe(name, () => {
        test('never asks on an empty first visit', async ({ page }) => {
            const state = await openApp(page, path, { beforeGoto: stub(false) });
            await showTab(page, tab);
            await page.waitForLoadState('networkidle');
            expect(await asks(page)).toBe(0);
            await expectClean(page, state);
        });

        test('asks once a visit after a save, and again on the next one if the browser said no', async ({ page }) => {
            const state = await openApp(page, path, { beforeGoto: stub(false) });
            await seed(page);
            await expect.poll(() => asks(page), await browserStorage(page)).toBe(1);
            await page.reload();
            await expect.poll(() => asks(page)).toBe(2);
            await expectClean(page, state);
        });

        test('stops asking once the browser said yes', async ({ page }) => {
            await openApp(page, path, { beforeGoto: stub(true) });
            await seed(page);
            await expect.poll(() => asks(page), await browserStorage(page)).toBe(1);
            await page.reload();
            await page.waitForLoadState('networkidle');
            expect(await asks(page)).toBe(1);
        });
    });
}
