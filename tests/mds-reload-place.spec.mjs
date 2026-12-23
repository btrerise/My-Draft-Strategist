// Reloading Draft Strategist keeps your place in the page (improvements F57, as W7 did for Lineup Strategist). Safari puts a
// reloaded page back before the app has drawn anything, and the app then scrolled to the top. So this mostly matters in
// the WebKit run (webkit.config.mjs); Chrome puts the page back once it has loaded.
import { test, expect } from '@playwright/test';
import { openApp, expectClean, seedMds, showTab } from './helpers.mjs';

const scrollY = (page) => page.evaluate(() => Math.round(window.scrollY));

for (const tab of ['setup', 'tracker', 'team', 'board', 'guide', 'settings']) {
    test(`reloading keeps your place on the ${tab} tab; a fresh visit starts at the top`, async ({ page }) => {
        const state = await openApp(page, '/');
        await seedMds(page);
        await showTab(page, tab);
        await page.waitForLoadState('networkidle');
        const before = await page.evaluate(() => {
            window.scrollTo({ top: Math.min(600, document.documentElement.scrollHeight - innerHeight), behavior: 'instant' });
            return Math.round(window.scrollY);
        });
        test.skip(before < 50, 'nothing to scroll at this width');
        await page.reload();
        await page.waitForLoadState('networkidle');
        await expect(page.locator(`#${tab}Tab`)).toHaveClass(/\bactive\b/);
        // Chrome's own restore can land a card's fade-in or two (8 to 22px) off.
        await expect.poll(async () => Math.abs(await scrollY(page) - before)).toBeLessThanOrEqual(30);
        // Another visit in the same browser tab, by a link: the top.
        await page.goto('/t-score/');
        await page.goto(`/#${tab}`);
        await page.waitForLoadState('networkidle');
        await expect(page.locator(`#${tab}Tab`)).toHaveClass(/\bactive\b/);
        expect(await scrollY(page)).toBe(0);
        await expectClean(page, state);
    });
}
