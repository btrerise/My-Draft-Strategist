// Reloading Draft Strategist keeps your place in the page (improvements F57, as W7 did for Lineup Strategist). Safari left a
// reloaded page at the top, on every tab. So this mostly matters in the WebKit run (webkit.config.mjs); Chrome puts the
// page back by itself once it has loaded.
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

test('the place is kept when the page goes to the background, too', async ({ page }) => {
    const state = await openApp(page, '/');
    await seedMds(page);
    await page.evaluate(() => {
        window.scrollTo({ top: 400, behavior: 'instant' });
        Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
        document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(await page.evaluate(() => JSON.parse(sessionStorage.getItem('mds_reload_spot')))).toMatchObject({ tab: 'tracker', y: 400 });
    await expectClean(page, state);
});

const picked = (page) => page.locator('#trackerTab .pos-filter[aria-pressed="true"]').evaluateAll(els => els.map(e => e.dataset.pos));

test("the Tracker's position filter comes back on a reload, not on a fresh visit or after a Hard Reset", async ({ page }) => {
    const state = await openApp(page, '/');
    await seedMds(page);
    for (const pos of ['RB', 'WR']) await page.locator(`#trackerTab .pos-filter[data-pos="${pos}"]`).click();
    const names = () => page.locator('#trackerTab .player-card').evaluateAll(els => els.map(e => e.id || e.innerText));
    const before = await names();
    await page.reload();
    await expect.poll(() => picked(page)).toEqual(['RB', 'WR']);
    expect(await names()).toEqual(before);
    // From another tab, too
    await showTab(page, 'board');
    await page.reload();
    await showTab(page, 'tracker');
    expect(await picked(page)).toEqual(['RB', 'WR']);
    await page.goto('/t-score/');
    await page.goto('/#tracker');
    await expect.poll(() => picked(page)).toEqual(['ALL']);

    await page.locator('#trackerTab .pos-filter[data-pos="TE"]').click();
    await showTab(page, 'settings');
    await page.locator('[data-action="hardReset"]').click();
    await Promise.all([page.waitForEvent('load'), page.getByRole('button', { name: 'Delete Everything' }).click()]);
    await showTab(page, 'setup');
    await seedMds(page);
    expect(await picked(page)).toEqual(['ALL']);
    await expectClean(page, state);
});
