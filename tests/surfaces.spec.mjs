// Surfaces and corners (improvements M14): each tab's main card is a lighter navy, nothing on the page has a shadow, buttons have
// 12px corners (8px pressed; 8px on small ones), and a card changes tone instead of lifting under the pointer.
import { test, expect } from '@playwright/test';
import { loadMlsRankings, openApp, seedMds, seedMls, showTab } from './helpers.mjs';

const CARD = 'rgb(19, 27, 44)', MAIN = 'rgb(24, 34, 55)', INSET = 'rgb(24, 34, 55)';
// The background of every card showing, as a set, and any card with a shadow.
const cards = (page) => page.locator('.tab-content.active .settings-card:visible').evaluateAll(els => ({
    main: [...new Set(els.filter(e => e.matches('.main-card')).map(e => getComputedStyle(e).backgroundColor))],
    other: [...new Set(els.filter(e => !e.matches('.main-card')).map(e => getComputedStyle(e).backgroundColor))],
    shadows: els.filter(e => getComputedStyle(e).boxShadow !== 'none').length,
}));

test('Lineup Strategist: one lighter card on every tab, no shadows', async ({ page }) => {
    await openApp(page, '/lineup/');
    await seedMls(page);
    await loadMlsRankings(page);
    for (const tab of ['setup', 'lineup', 'roster', 'scoreboard', 'scout']) {
        await showTab(page, tab);
        const seen = await cards(page);
        expect(seen.main, tab).toEqual([MAIN]);
        expect(seen.other.filter(c => c !== CARD), tab).toEqual([]);
        expect(seen.shadows, tab).toBe(0);
    }
});

test('buttons: 12px corners, 8px while pressed', async ({ page }) => {
    await openApp(page, '/lineup/');
    await seedMls(page);
    await loadMlsRankings(page);
    await showTab(page, 'lineup');
    const button = page.locator('.tab-content.active .main-card .btn-primary:visible').first();
    await expect(button).toHaveCSS('border-top-left-radius', '12px');
    await button.hover();
    await page.mouse.down();
    await expect(button).toHaveCSS('border-top-left-radius', '8px');
    await page.mouse.move(0, 0);
    await page.mouse.up();
});

test('small buttons: 8px corners', async ({ page }) => {
    await openApp(page, '/');
    await seedMds(page);
    await showTab(page, 'tracker');
    await expect(page.locator('#playerPool .btn-mine').first()).toHaveCSS('border-top-left-radius', '8px');
});

test('Draft Strategist: a player card changes tone under the pointer, without moving', async ({ page }) => {
    await openApp(page, '/');
    test.skip(await page.evaluate(() => !matchMedia('(hover: hover)').matches), 'no pointer');
    await seedMds(page);
    await showTab(page, 'tracker');
    const card = page.locator('#playerPool .player-card').first();
    await page.mouse.move(0, 0); // the last tap can have left it over a card
    await expect(card).toHaveCSS('background-color', CARD);
    await card.hover();
    await expect(card).toHaveCSS('background-color', INSET);
    await expect(card).toHaveCSS('transform', 'none');
    await expect(card).toHaveCSS('box-shadow', 'none');
});
