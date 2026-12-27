// The type scale on screen (improvements M7): on every tab of Draft Strategist and T-Score no text is under 11px, and with
// the text at twice its size (WCAG 1.4.4) a phone's page still doesn't scroll sideways.
// tests/unit/typeScale.test.mjs checks the stylesheets.
import { test, expect } from '@playwright/test';
import { openApp, seedMds, showTab, showTScoreTab, stubInSeasonSheets, MDS_TABS, TSCORE_TABS } from './helpers.mjs';

const PAGES = [
    { name: 'Draft Strategist', path: '/', tabs: MDS_TABS, show: showTab },
    { name: 'T-Score', path: '/t-score/', tabs: TSCORE_TABS, show: showTScoreTab },
];

for (const { name, path, tabs, show } of PAGES) {
    const open = async (page) => {
        await openApp(page, path, { setupFolds: 'default', beforeGoto: path === '/t-score/' ? (p) => stubInSeasonSheets(p) : undefined });
        if (path === '/') await seedMds(page);
    };

    test(`${name}: no text under 11px`, async ({ page }) => {
        await open(page);
        for (const tab of tabs) {
            await show(page, tab);
            const small = await page.evaluate(() => [...document.querySelectorAll('body *')]
                .filter(e => !e.closest('svg') && e.checkVisibility() && [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim()))
                .filter(e => parseFloat(getComputedStyle(e).fontSize) < 10.99)
                .map(e => `${e.className}: ${e.textContent.trim().slice(0, 30)} (${getComputedStyle(e).fontSize})`));
            expect(small, tab).toEqual([]);
        }
    });

    test(`${name}: at 2x text a phone's page doesn't scroll sideways`, async ({ page }) => {
        await page.setViewportSize({ width: 375, height: 812 });
        await open(page);
        await page.addStyleTag({ content: 'html { font-size: 200%; }' });
        for (const tab of tabs) {
            await show(page, tab);
            await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), tab).toBeLessThanOrEqual(0);
        }
    });
}
