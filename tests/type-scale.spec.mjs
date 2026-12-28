// The type scale on screen (improvements M7, M8): on every tab of the three pages no text is under 11px, and with
// larger text, up to twice its size (WCAG 1.4.4), a phone's page still doesn't scroll sideways.
// tests/unit/typeScale.test.mjs checks the stylesheets.
import { test, expect } from '@playwright/test';
import { openApp, seedMds, seedMls, loadMlsRankings, showTab, showTScoreTab, stubInSeasonSheets, MDS_TABS, MLS_TABS, TSCORE_TABS } from './helpers.mjs';

const PAGES = [
    { name: 'Draft Strategist', path: '/', tabs: MDS_TABS, show: showTab },
    { name: 'Lineup Strategist', path: '/lineup/', tabs: MLS_TABS, show: showTab },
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
        if (path === '/lineup/') { await seedMls(page); await loadMlsRankings(page); }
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
            for (const [size, width] of [[110, 375], [125, 375], [130, 375], [150, 375], [200, 375], [110, 320], [150, 320], [200, 320]]) {
                expect(await overflowAt(page, size, width), `${tab}, ${width}px at ${size}%`).toBeLessThanOrEqual(0);
            }
            // With every section on the tab open (improvements F73): folded ones hid more that was too wide.
            await page.evaluate(() => {
                for (const d of document.querySelectorAll('details')) d.open = true;
                for (const b of document.querySelectorAll('[data-action="toggleSetupFold"][aria-expanded="false"]')) b.click();
            });
            for (const [size, width] of [[150, 320], [200, 320]]) {
                expect(await overflowAt(page, size, width), `${tab} opened, ${width}px at ${size}%`).toBeLessThanOrEqual(0);
            }
        }
    });
}

test("The Tracker's top row fits a phone with its longest badges", async ({ page }) => {
    await openApp(page, '/', { setupFolds: 'default' });
    await seedMds(page);
    await showTab(page, 'tracker');
    for (const badge of ['Pick: 12.12', 'Draft complete']) {
        await page.locator('#pickTracker').evaluate((el, text) => { el.textContent = text; }, badge);
        for (const width of [320, 344, 360, 375, 390, 412]) {
            for (const size of [100, 110, 125, 150]) {
                expect(await overflowAt(page, size, width), `${badge}, ${width}px at ${size}%`).toBeLessThanOrEqual(0);
            }
        }
    }
});
