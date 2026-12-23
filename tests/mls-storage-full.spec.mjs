// A save that doesn't fit in the browser's storage says so (improvements F40). Before, only Sync All did: every other
// change looked saved until the next reload.
import { test, expect } from '@playwright/test';
import { callApp, openApp, seedMls, loadMlsRankings, showTab, RANKINGS_CSV } from './helpers.mjs';

const fullToast = (page) => page.locator('.toast-message').filter({ hasText: "browser's storage is full" });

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
        const before = await page.evaluate(() => [localStorage.getItem('mls_ranking_sets_ros'), JSON.parse(localStorage.getItem('mls_leagues'))[0].rosRankingSetId]);
        await fillStorage(page);
        if (!await page.locator('#rosRankingSetSelect').isVisible()) await page.locator('#rosRankingsCard .rankings-card-toggle').click();
        await page.selectOption('#rosRankingSetSelect', '__new__');
        await page.setInputFiles('#rosFileInput', { name: 'new.csv', mimeType: 'text/csv', buffer: Buffer.from(RANKINGS_CSV) });
        await expect(page.locator('#rankingsPreviewOverlay')).toContainText('24 players parsed');
        await page.locator('#rankingsPreviewConfirmBtn').click();
        await expect(page.locator('#rankingsPreviewOverlay')).toBeHidden();
        await expect(fullToast(page)).toContainText("these rankings weren't saved and nothing was changed");
        await page.reload();
        await showTab(page, 'roster');
        await expect(page.locator('#rosHeaderSetName')).not.toHaveText('');
        expect(await page.evaluate(() => [localStorage.getItem('mls_ranking_sets_ros'), JSON.parse(localStorage.getItem('mls_leagues'))[0].rosRankingSetId])).toEqual(before);
    });

    test('a lineup change says it was not saved', async ({ page }) => {
        await showTab(page, 'lineup');
        await fillStorage(page);
        const lock = page.locator('#lineupTab [data-action="toggleLock"]:visible').first();
        await lock.click();
        await expect(fullToast(page)).toBeVisible();
        await expect(page.locator('#lineupTab [data-action="toggleLock"][aria-pressed="true"]:visible').first()).toBeVisible(); // it holds for this visit
        // The old lineup, its lock list and its stamp are still the saved ones, together.
        expect(await page.evaluate(() => localStorage.getItem('mls_locks_map') || '{}')).not.toContain('"4984"');
    });

    test('Sync All says the leagues it synced were not saved', async ({ page }) => {
        const before = await page.evaluate(() => localStorage.getItem('mls_leagues'));
        await blockLeagues(page); // a sync that changes nothing would still fit
        await page.click('#syncAllBtn');
        await expect(fullToast(page)).toContainText("the leagues you just synced weren't saved");
        await expect(page.locator('#syncAllBtn')).toBeEnabled();
        expect(await page.evaluate(() => localStorage.getItem('mls_leagues'))).toBe(before);
    });

    test('with room again, the next save keeps what the full one could not', async ({ page }) => {
        await showTab(page, 'lineup');
        await fillStorage(page);
        const locks = page.locator('#lineupTab [data-action="toggleLock"][aria-pressed="false"]:visible');
        await locks.first().click();
        await expect(fullToast(page)).toBeVisible();
        await page.evaluate(() => localStorage.removeItem('zz_filler'));
        await locks.first().click();
        const marked = page.locator('#lineupTab [data-action="toggleLock"][aria-pressed="true"]:visible');
        await expect(marked).toHaveCount(2);
        await page.reload();
        await showTab(page, 'lineup');
        await expect(marked).toHaveCount(2);
    });

    test('rankings that fit without their league are not kept: neither is saved', async ({ page }) => {
        await showTab(page, 'roster');
        const stored = () => page.evaluate(() => [localStorage.getItem('mls_ranking_sets_ros'), localStorage.getItem('mls_leagues')]);
        const before = await stored();
        await blockLeagues(page);
        await page.locator('#rosRankingsCard .rankings-card-toggle').click();
        await page.selectOption('#rosRankingSetSelect', '__new__');
        await page.setInputFiles('#rosFileInput', { name: 'new.csv', mimeType: 'text/csv', buffer: Buffer.from(RANKINGS_CSV) });
        await expect(page.locator('#rankingsPreviewOverlay')).toContainText('24 players parsed');
        await page.locator('#rankingsPreviewConfirmBtn').click();
        await expect(fullToast(page)).toContainText('nothing was changed');
        expect(await stored()).toEqual(before);
    });

    test('a hand-off whose league did not fit is offered again after a reload, on a league that is saved', async ({ page }) => {
        await page.evaluate(() => localStorage.setItem('shared_handoff_roster', JSON.stringify({
            sourceLeagueName: 'Mock Draft', players: [{ name: 'Bijan Robinson', pos: 'RB', team: 'ATL' }], reqs: null })));
        await page.reload();
        const banner = page.locator('#handoffBanner');
        await expect(banner).toBeVisible();
        await blockLeagues(page);
        await page.locator('#handoffBannerBtn').click();
        await expect(fullToast(page)).toBeVisible();
        await expect(banner).toBeHidden();
        await page.reload();
        await expect(banner).toBeVisible();
        await expect(page.locator('#headerLeagueLabel')).toHaveText('Fixture League');
        await showTab(page, 'roster');
        await expect(page.locator('#rosterTab')).toContainText('Josh Allen');
    });

    test("last week's locks clear even when the lineups do not fit", async ({ page }) => {
        await showTab(page, 'lineup');
        await page.locator('#lineupTab [data-action="toggleLock"]:visible').first().click();
        await page.evaluate(() => {
            localStorage.setItem('mls_locks_week', '2026-1');
            const setItem = Storage.prototype.setItem;
            Storage.prototype.setItem = function (k, v) {
                if (k === 'mls_manual_starters') throw new DOMException('full', 'QuotaExceededError');
                return setItem.call(this, k, v);
            };
        });
        await callApp(page, 'clearLocksForNewWeek', '2026', 2);
        expect(await page.evaluate(() => [localStorage.getItem('mls_locks_map'), localStorage.getItem('mls_locks_week')])).toEqual(['{}', '2026-2']);
    });
});
