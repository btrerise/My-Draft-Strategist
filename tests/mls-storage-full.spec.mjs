// A save that doesn't fit in the browser's storage says so (improvements F40). Before, only Sync All did: every other
// change looked saved until the next reload.
import { test, expect } from '@playwright/test';
import { openApp, seedMls, loadMlsRankings, showTab, RANKINGS_CSV } from './helpers.mjs';

const fullToast = (page) => page.locator('.toast-message').filter({ hasText: 'browser storage' });

// Takes every character that's left, so the next save that grows fails as it does in a full browser.
const fillStorage = (page) => page.evaluate(() => {
    let filler = '';
    for (let step = 1 << 22; step >= 1; step >>= 1) {
        try { while (true) { localStorage.setItem('zz_filler', filler + 'x'.repeat(step)); filler += 'x'.repeat(step); } } catch { /* a smaller step */ }
    }
});

// Only the leagues key fails: the actions that save nothing else.
const blockLeagues = (page) => page.evaluate(() => {
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
        if (k === 'mls_leagues') throw new DOMException('full', 'QuotaExceededError');
        return setItem.call(this, k, v);
    };
});

test.describe('storage is full', () => {
    test.beforeEach(async ({ page }) => {
        await openApp(page, '/lineup/');
        await seedMls(page);
        await loadMlsRankings(page);
        await expect(page.locator('.toast-message').filter({ hasText: 'Weekly Rankings loaded' })).toBeVisible();
    });

    test('saving lineup requirements says it was not saved', async ({ page }) => {
        await blockLeagues(page);
        await page.locator('[data-action="saveRequirements"]').click();
        await expect(fullToast(page)).toBeVisible();
    });

    test('a rankings upload says it was not saved, and its window closes', async ({ page }) => {
        await showTab(page, 'roster');
        await fillStorage(page);
        if (!await page.locator('#rosRankingSetSelect').isVisible()) await page.locator('#rosRankingsCard .rankings-card-toggle').click();
        await page.selectOption('#rosRankingSetSelect', '__new__');
        await page.setInputFiles('#rosFileInput', { name: 'new.csv', mimeType: 'text/csv', buffer: Buffer.from(RANKINGS_CSV) });
        await expect(page.locator('#rankingsPreviewOverlay')).toContainText('24 players parsed');
        await page.locator('#rankingsPreviewConfirmBtn').click();
        await expect(page.locator('#rankingsPreviewOverlay')).toBeHidden();
        await expect(fullToast(page)).toBeVisible();
    });

    test('a lineup change says it was not saved', async ({ page }) => {
        await showTab(page, 'lineup');
        await fillStorage(page);
        await page.locator('#lineupTab [data-action="toggleLock"]:visible').first().click();
        await expect(fullToast(page)).toBeVisible();
    });
});
