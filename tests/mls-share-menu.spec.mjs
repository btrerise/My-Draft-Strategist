// Clearer main buttons (improvements M9): one filled green button per area, and the Lineup card's Share button with its
// menu (js/shared/ui/menu.js, openLineupShare in js/mls/trade/export.js) in place of Copy and PNG.
import { test, expect } from '@playwright/test';
import { openApp, expectClean, showTab, seedMds, seedMls, loadMlsRankings, shareLineup, useSiteFont } from './helpers.mjs';

const button = (page) => page.locator('#shareLineupBtn');
const menu = (page) => page.locator('#shareLineupMenu');

async function openLineup(page) {
    const state = await openApp(page, '/lineup/');
    await seedMls(page);
    await loadMlsRankings(page);
    await showTab(page, 'lineup');
    return state;
}

test('Share opens a menu inside the window; Escape, a tap elsewhere and a second tap close it', async ({ page }) => {
    const state = await openLineup(page);
    await expect(menu(page)).toBeHidden();
    await expect(button(page)).toHaveAttribute('aria-expanded', 'false');

    await button(page).click();
    await expect(button(page)).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByRole('menuitem')).toHaveText(['Save image', 'Copy as text']);
    const box = await menu(page).boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize().width);

    await page.keyboard.press('Escape');
    await expect(menu(page)).toBeHidden();
    await expect(button(page)).toBeFocused();

    await button(page).click();
    await page.locator('#lineupTab h3').first().click();
    await expect(menu(page)).toBeHidden();

    await button(page).click();
    await button(page).click();
    await expect(menu(page)).toBeHidden();
    await expect(button(page)).toHaveAttribute('aria-expanded', 'false');
    await expectClean(page, state);
});

test('the keyboard: Enter opens it on the first choice, arrows wrap, Tab leaves', async ({ page }) => {
    const state = await openLineup(page);
    const [image, text] = [page.locator('#exportBtn'), page.locator('#copyLineupBtn')];
    await button(page).focus();
    await page.keyboard.press('Enter');
    await expect(image).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(text).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(image).toBeFocused();
    await page.keyboard.press('ArrowUp');
    await expect(text).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(menu(page)).toBeHidden();
    // On to whatever comes next on the page, not back to its top.
    expect(await page.evaluate(() => { const a = document.activeElement, b = document.getElementById('shareLineupBtn'); return a !== b && !!(b.compareDocumentPosition(a) & Node.DOCUMENT_POSITION_FOLLOWING); })).toBe(true);
    await expectClean(page, state);
});

test('Copy as text copies the lineup and says so on the button, then the button is itself again', async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => { window.__copied = t; } } }));
    const state = await openLineup(page);
    const before = await button(page).innerHTML();
    await shareLineup(page, '#copyLineupBtn');
    await expect(menu(page)).toBeHidden();
    await expect(page.locator('.toast-message').filter({ hasText: 'Lineup copied' })).toBeVisible();
    expect(await page.evaluate(() => window.__copied)).toContain('QB: Josh Allen (BUF)');
    await expect(button(page)).toContainText('Copied!');
    // Again while it still says so: it must not keep "Copied!" or its green for good.
    await shareLineup(page, '#copyLineupBtn');
    await expect(button(page)).not.toContainText('Copied!', { timeout: 6000 });
    expect(await button(page).innerHTML()).toBe(before);
    expect(await button(page).evaluate(el => el.style.backgroundColor)).toBe('');
    await expectClean(page, state);
});

test('an empty lineup: Copy as text says there is nothing to copy', async ({ page }) => {
    const state = await openLineup(page);
    await page.evaluate(async () => { const { State } = await import('/js/mls/state.js'); State.manualStartersMap[State.activeLeagueId] = []; });
    await shareLineup(page, '#copyLineupBtn');
    await expect(page.locator('.toast-message').filter({ hasText: 'No players in lineup to copy.' })).toBeVisible();
    await expect(button(page)).not.toContainText('Copied!');
    await expectClean(page, state);
});

const fill = (page, sel) => page.locator(sel).evaluate(el => getComputedStyle(el).backgroundColor);
const GREEN = 'rgb(16, 185, 129)';

test("the Roster's remove buttons have no browser outline", async ({ page }) => {
    const state = await openLineup(page);
    await showTab(page, 'roster');
    const remove = page.locator('#rosterTab button.btn-danger:visible').first(); // not a .btn, so .btn's reset misses it
    await expect(remove).toHaveCSS('border-top-width', '0px');
    await expectClean(page, state);
});

test('one filled green button per area in Lineup Strategist', async ({ page }) => {
    const state = await openLineup(page);
    expect(await fill(page, '[data-action="optimizeLineup"]')).toBe(GREEN);
    expect(await fill(page, '#shareLineupBtn')).not.toBe(GREEN);
    expect(await fill(page, '#run-sim-btn')).toBe(GREEN);
    await showTab(page, 'scout');
    expect(await fill(page, '#analyzeTradeBtn')).toBe(GREEN);
    await showTab(page, 'setup');
    await expect(page.locator('#syncAllBtn')).toHaveText('Sync and optimize');
    await expect(page.locator('#optimizeAllBtn')).toHaveText('Optimize only');
    expect(await fill(page, '#syncAllBtn')).toBe(GREEN);
    expect(await fill(page, '#optimizeAllBtn')).not.toBe(GREEN);
    // Side by side, the main one wider.
    const [sync, optimize] = [await page.locator('#syncAllBtn').boundingBox(), await page.locator('#optimizeAllBtn').boundingBox()];
    expect(sync.y).toBe(optimize.y);
    expect(sync.width).toBeGreaterThan(optimize.width);
    await expectClean(page, state);
});

test('one filled green button per area in Draft Strategist', async ({ page }) => {
    const state = await openApp(page, '/');
    await seedMds(page);
    await showTab(page, 'setup');
    expect(await fill(page, '#quickStartBtn')).toBe(GREEN);
    expect(await fill(page, '[data-action="processPaste"]')).not.toBe(GREEN);
    await showTab(page, 'team');
    await expect(page.locator('#exportTeamBtn')).toHaveText('Share team');
    expect(await fill(page, '#exportTeamBtn')).not.toBe(GREEN);
    await expectClean(page, state);
});

test('the Dashboard buttons keep their names on one line on the smallest phones', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    const state = await openLineup(page);
    await useSiteFont(page); // whether a name fits depends on the font, and WebKit's fallback is a wide one
    await showTab(page, 'setup');
    for (const id of ['#syncAllBtn', '#optimizeAllBtn']) {
        const [lines, fits] = await page.locator(id).evaluate((el) => {
            const range = document.createRange();
            range.selectNodeContents([...el.childNodes].find(n => n.nodeType === 3 && n.textContent.trim()));
            return [range.getClientRects().length, el.scrollWidth <= el.clientWidth];
        });
        expect([lines, fits], id).toEqual([1, true]);
    }
    await expectClean(page, state);
});
