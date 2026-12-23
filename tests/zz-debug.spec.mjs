import { test } from '@playwright/test';
import { openApp, seedMds, showTab } from './helpers.mjs';
test('tracker width with the real font', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await openApp(page, '/', { beforeGoto: async (p) => { await p.route(/\/fonts\//, r => r.continue()); } }); await seedMds(page); await showTab(page, 'tracker');
    await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(500);
    console.log('DBG|' + JSON.stringify(await page.evaluate(() => ({ page: document.documentElement.scrollWidth, anchor: CSS.supports('overflow-anchor', 'auto'), fam: getComputedStyle(document.querySelector('[data-action="resetPicksOnly"]')).fontFamily, st: [...document.fonts].map(f => f.family + f.status) }))));
});
