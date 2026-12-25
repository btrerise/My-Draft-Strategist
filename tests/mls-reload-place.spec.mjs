// A phone can drop a page in the background without telling it (no `pagehide`), and load it again when you come back.
// Lineup Strategist keeps your place then too (improvements F64, as F57 did for Draft Strategist): it's saved when the
// page is hidden. A reload that does send `pagehide` is in league-switch.spec.mjs.
import { test, expect } from '@playwright/test';
import { openApp, expectClean, seedMls, showTab } from './helpers.mjs';

const scrollY = (page) => page.evaluate(() => Math.round(window.scrollY));

// The app never hears `pagehide` (this listener is on the page before its own), and the browser puts nothing back by
// itself, as in Safari.
async function openDroppable(page) {
    await page.addInitScript(() => {
        window.addEventListener('pagehide', e => e.stopImmediatePropagation(), true);
        history.scrollRestoration = 'manual';
    });
    const state = await openApp(page, '/lineup/');
    await seedMls(page);
    return state;
}

async function scrollDown(page) {
    await page.waitForLoadState('networkidle');
    await page.evaluate(() => window.scrollTo({ top: 250, behavior: 'instant' }));
    await expect.poll(() => scrollY(page)).toBeGreaterThan(50);
}

const setVisibility = (page, value) => page.evaluate((v) => {
    Object.defineProperty(document, 'visibilityState', { value: v, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
}, value);

// Leaving a page also hides it, after `pagehide`. A dropped page gets neither, so the reload here is one the app never
// hears about: only what it saved before counts.
async function dropAndReload(page) {
    await page.evaluate(() => window.addEventListener('visibilitychange', e => e.stopImmediatePropagation(), true));
    await page.reload();
    await page.waitForLoadState('networkidle');
}

for (const [tab, sel] of [['setup', '#leagueCards > .mls-lc-card'], ['lineup', '#optimalLineupContainer']]) {
    test(`a page dropped in the background comes back to your place on the ${tab} tab`, async ({ page }) => {
        const state = await openDroppable(page);
        await showTab(page, tab);
        // The week's bar fills in a moment after the tab shows, and pushes the lineup down.
        if (tab === 'lineup') await expect(page.locator('.mls-lineup-weekbar')).toBeVisible();
        await scrollDown(page);
        // By what's on screen, not the offset: parts above can come back a little taller, and the page moves with them.
        const top = () => page.evaluate((s) => Math.round(document.querySelector(s)?.getBoundingClientRect().top ?? 9999), sel);
        const before = await top();
        await setVisibility(page, 'hidden');
        await dropAndReload(page);
        await expect(page.locator(`#${tab}Tab`)).toHaveClass(/\bactive\b/);
        await expect.poll(async () => Math.abs(await top() - before)).toBeLessThanOrEqual(30);
        expect(await scrollY(page)).toBeGreaterThan(50);
        await expectClean(page, state);
    });
}

test("the place saved on one tab isn't used on another", async ({ page }) => {
    const state = await openDroppable(page);
    await showTab(page, 'setup');
    await scrollDown(page);
    await setVisibility(page, 'hidden');
    await setVisibility(page, 'visible');
    await showTab(page, 'lineup');
    await dropAndReload(page);
    await expect(page.locator('#lineupTab')).toHaveClass(/\bactive\b/);
    expect(await scrollY(page)).toBe(0);
    await expectClean(page, state);
});

test('back on the Lineup tab, a line added above the rows, or a jump to the top, is left alone', async ({ page }) => {
    const state = await openDroppable(page);
    await showTab(page, 'lineup');
    await expect(page.locator('.mls-lineup-weekbar')).toBeVisible();
    await scrollDown(page);
    const row = () => page.evaluate(() => Math.round(document.querySelector('#optimalLineupContainer .lineup-slot').getBoundingClientRect().top));
    const before = await row();
    await setVisibility(page, 'hidden');
    await dropAndReload(page);
    await expect.poll(async () => Math.abs(await row() - before)).toBeLessThanOrEqual(1);
    const addAbove = (px) => page.evaluate(async (h) => {
        const el = document.createElement('div');
        el.style.height = `${h}px`;
        // As the app does when it redraws the lineup (keepLineupAnchor, js/mls/render/lineup.js): the rows stay put.
        const first = document.querySelector('#optimalLineupContainer .lineup-slot');
        const was = first.getBoundingClientRect().top;
        document.getElementById('optimalLineupContainer').before(el);
        if (window.scrollY > 0) window.scrollBy(0, first.getBoundingClientRect().top - was);
        for (let i = 0; i < 4; i++) await new Promise(r => requestAnimationFrame(r));
    }, px);
    await addAbove(40);
    expect(Math.abs(await row() - before)).toBeLessThanOrEqual(1);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await addAbove(600);
    expect(await scrollY(page)).toBe(0);
    await expectClean(page, state);
});
