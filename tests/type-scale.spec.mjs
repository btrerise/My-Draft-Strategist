// The type scale on screen (improvements M7): on every tab of Draft Strategist and T-Score no text is under 11px, and with
// larger text, up to twice its size (WCAG 1.4.4), a phone's page still doesn't scroll sideways.
// tests/unit/typeScale.test.mjs checks the stylesheets.
import { test, expect } from '@playwright/test';
import { openApp, seedMds, showTab, showTScoreTab, stubInSeasonSheets, MDS_TABS, TSCORE_TABS } from './helpers.mjs';

const PAGES = [
    { name: 'Draft Strategist', path: '/', tabs: MDS_TABS, show: showTab },
    { name: 'T-Score', path: '/t-score/', tabs: TSCORE_TABS, show: showTScoreTab },
];

/** How many px wider than a phone of this width the page is, with its text at `size`%. */
async function overflowAt(page, size, width) {
    await page.setViewportSize({ width, height: 812 });
    return page.evaluate(async (pct) => {
        document.documentElement.style.fontSize = `${pct}%`;
        await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
        return document.documentElement.scrollWidth - document.documentElement.clientWidth;
    }, size);
}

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

    test(`${name}: with larger text a phone's page doesn't scroll sideways`, async ({ page }) => {
        await page.setViewportSize({ width: 375, height: 812 });
        await open(page);
        for (const tab of tabs) {
            await show(page, tab);
            for (const [size, width] of [[110, 375], [125, 375], [130, 375], [150, 375], [200, 375], [110, 320], [150, 320]]) {
                expect(await overflowAt(page, size, width), `${tab}, ${width}px at ${size}%`).toBeLessThanOrEqual(0);
            }
        }
    });
}

test("The Tracker's top row fits a phone with its longest badges", async ({ page }) => {
    await openApp(page, '/', { setupFolds: 'default' });
    await seedMds(page);
    await showTab(page, 'tracker');
    for (const badge of ['Pick: 12.12', 'Draft complete']) {
        await page.locator('#pickTracker').evaluate((el, text) => {
            el.textContent = text;
            el.classList.toggle('is-complete', text === 'Draft complete'); // as js/mds/tracker.js sets it
        }, badge);
        for (const width of [320, 344, 360, 375, 390, 412]) {
            for (const size of [100, 110, 125, 150]) {
                expect(await overflowAt(page, size, width), `${badge}, ${width}px at ${size}%`).toBeLessThanOrEqual(0);
            }
        }
    }
});
