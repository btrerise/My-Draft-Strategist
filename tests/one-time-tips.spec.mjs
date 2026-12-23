// The one-time tip under the first player's name (improvements U3c, js/shared/ui/tips.js), in both apps: gone for good after
// a tap on it or on any name, and never in the way of the row's buttons. Every other spec has it hidden (helpers.mjs).
import { test, expect } from '@playwright/test';
import { openApp, expectClean, showTab, seedMds, seedMls } from './helpers.mjs';

const tip = (page) => page.getByRole('button', { name: /^Tap a name for his stats/ });
const APPS = {
    mds: { path: '/', tab: 'tracker', seed: seedMds, key: 'mds_tips_seen', row: '#playerPool .player-card' },
    mls: { path: '/lineup/', tab: 'lineup', seed: seedMls, key: 'mls_tips_seen', row: '#optimalLineupContainer .lineup-slot' },
};

for (const [app, { path, tab, seed, key, row }] of Object.entries(APPS)) {
    test.describe(app, () => {
        const start = async (page) => {
            const state = await openApp(page, path, { tips: true });
            await expect(tip(page)).toHaveCount(0); // no players yet
            await seed(page);
            await showTab(page, tab);
            return state;
        };
        const seen = (page) => page.evaluate((k) => localStorage.getItem(k), key);

        test('under the first name; a tap on it puts it away for good', async ({ page }) => {
            const state = await start(page);
            await expect(tip(page)).toHaveCount(1);
            const first = page.locator(row).first();
            const [name, box] = [await first.locator('.player-name-btn').boundingBox(), await first.locator('.one-tip').boundingBox()];
            expect(box.y).toBeGreaterThanOrEqual(name.y + name.height);
            expect(box.height).toBeGreaterThanOrEqual(44);
            expect(await seen(page)).toBeNull();
            await tip(page).click();
            await expect(tip(page)).toHaveCount(0);
            await expect(page.locator('.sheet-host')).toHaveCount(0); // the tip, not the name behind it
            expect(await seen(page)).toBe('["names"]');
            await page.reload();
            await showTab(page, tab);
            await expect(page.locator(row).first()).toBeVisible();
            await expect(tip(page)).toHaveCount(0);
            await expectClean(page, state);
        });

        test('opening a card puts it away too; by keyboard the focus goes to the name', async ({ page }) => {
            const state = await start(page);
            await page.locator(`${row} .player-name-btn`).nth(1).click();
            await expect(page.locator('.pcard')).toBeVisible();
            await expect(tip(page)).toHaveCount(0);
            expect(await seen(page)).toBe('["names"]');
            await page.evaluate((k) => localStorage.removeItem(k), key);
            await page.reload();
            await showTab(page, tab);
            await tip(page).focus();
            await page.keyboard.press('Enter');
            await expect(tip(page)).toHaveCount(0);
            await expect(page.locator(`${row} .player-name-btn`).first()).toBeFocused();
            await expectClean(page, state);
        });
    });
}

test('it stays on the first player as the draft moves, and off during Live Sync', async ({ page }) => {
    await openApp(page, '/', { tips: true });
    await seedMds(page);
    const first = page.locator('#playerPool .player-card').first();
    const name = await first.locator('.player-name-btn').textContent();
    await first.locator('.btn-draft').first().click();
    await expect(first.locator('.player-name-btn')).not.toHaveText(name);
    await expect(first.locator('.one-tip')).toBeVisible();
    await page.evaluate(async () => {
        const { State } = await import('/js/mds/state.js');
        State.autoSyncTimer = 1;
        (await import('/js/mds/tracker.js')).renderBoard();
        State.autoSyncTimer = null;
    });
    await expect(tip(page)).toHaveCount(0);
});
