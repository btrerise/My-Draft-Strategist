// T-Score's sections are tabs (improvements M6): the roles, one Tab stop with arrow keys inside, and the green line under
// the active one's words. How the strip scrolls and fades on a phone: phone-polish.spec.mjs.
import { test, expect } from '@playwright/test';
import { openApp, expectClean, stubInSeasonSheets, TSCORE_TABS, MOTION } from './helpers.mjs';

// With Reduce Motion Chrome logs a harmless "ResizeObserver loop" notice here, which the tests count as an error.
test.use(MOTION);

const open = (page, path = '/t-score/') => openApp(page, path, { beforeGoto: (p) => stubInSeasonSheets(p) });

// How far the line's ends are from the ends of the active tab's words.
const markerOff = (page) => page.evaluate(() => {
    const line = document.querySelector('.tscore-nav-marker').getBoundingClientRect();
    const range = document.createRange();
    range.selectNodeContents(document.querySelector('.tscore-nav-btn.active'));
    const words = range.getBoundingClientRect();
    return Math.max(Math.abs(line.left - words.left), Math.abs(line.right - words.right));
});

test('each section is a tab with its panel, and only the open one is selected', async ({ page }) => {
    const state = await open(page);
    const tabs = page.getByRole('tablist', { name: 'T-Score sections' }).getByRole('tab');
    await expect(tabs).toHaveCount(TSCORE_TABS.length);
    await page.getByRole('tab', { name: '2026 Top-50' }).click();
    await expect(page.getByRole('tab', { selected: true })).toHaveText('2026 Top-50');
    await expect(page.getByRole('tabpanel', { name: '2026 Top-50' })).toBeVisible();
    await expect(page.getByRole('tabpanel')).toHaveCount(1);
    await expect(page.locator('.tscore-nav-btn[tabindex="0"]')).toHaveCount(1);
    await expectClean(page, state);
});

test('the arrow keys, Home and End move between the tabs', async ({ page }) => {
    const state = await open(page);
    const press = async (key, tab) => {
        await page.keyboard.press(key);
        await expect(page.locator(`.tscore-nav-btn[data-tab="${tab}"]`)).toBeFocused();
        await expect(page.locator(`#${tab}`)).toHaveClass(/\bactive\b/);
        // Not 1: Safari's engine scrolls in whole pixels, so the last tab keeps a 0.3px sliver of its padding out.
        await expect(page.locator(`.tscore-nav-btn[data-tab="${tab}"]`)).toBeInViewport({ ratio: 0.99 });
    };
    await page.locator('.tscore-nav-btn.active').focus();
    await press('ArrowRight', 'researchTab');
    await press('ArrowLeft', 'inSeasonTab');
    await press('ArrowLeft', 'tab-2024');
    await press('ArrowRight', 'inSeasonTab');
    await press('End', 'tab-2024');
    await press('Home', 'inSeasonTab');
    await expectClean(page, state);
});

test('the green line sits under the open tab, after a tap, a link and a bigger text size', async ({ page }) => {
    const state = await open(page, '/t-score/#valuesTab');
    await expect.poll(() => markerOff(page)).toBeLessThanOrEqual(1);
    await page.locator('.tscore-nav-btn[data-tab="researchTab"]').click();
    await expect.poll(() => markerOff(page)).toBeLessThanOrEqual(1);
    await page.addStyleTag({ content: 'html { font-size: 32px; }' });
    await expect.poll(() => markerOff(page)).toBeLessThanOrEqual(1);
    expect(await page.locator('.tscore-nav-marker').evaluate((el) => el.offsetHeight)).toBe(3);
    await expectClean(page, state);
});

test('"Skip to content" keeps the open tab', async ({ page }) => {
    const state = await open(page, '/t-score/#top50Tab');
    await page.locator('.skip-link').focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#main$/);
    await expect(page.locator('#top50Tab')).toBeVisible();
    await expect(page.locator('.tscore-nav-btn[tabindex="0"]')).toHaveText('2026 Top-50');
    await expectClean(page, state);
});
