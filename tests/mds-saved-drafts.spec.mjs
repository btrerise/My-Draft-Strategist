// The Saved drafts list under Add / Sync Draft, and deleting a draft (improvements F59).
import { test, expect } from '@playwright/test';
import { openApp, seedMds, showTab, expectClean } from './helpers.mjs';

const box = (page) => page.locator('#savedDrafts');
const row = (page, name) => page.locator('#savedDraftsList li').filter({ hasText: name });
const add = async (page, name) => {
    await showTab(page, 'setup');
    await page.fill('#newDraftName', name);
    await page.locator('[data-action="createManualDraft"]').click();
    await expect(page.locator('#draftProfileLabel')).toHaveText(name);
};
const remove = async (page, name, answer = 'Delete Draft') => {
    await row(page, name).getByRole('button', { name: `Delete ${name}` }).click();
    await page.locator('#mds-confirm-overlay').getByRole('button', { name: answer }).click();
};
// The Tracker can draw a player in more than one place.
const available = (page) => page.evaluate(() => new Set([...document.querySelectorAll('#trackerTab .btn-mine')].map(b => b.dataset.id)).size);
const keys = (page) => page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('mds_players_')).sort());

test.describe('Saved drafts', () => {
    test('the list waits for a first draft, then names each with its picks', async ({ page }) => {
        const state = await openApp(page, '/');
        await seedMds(page);
        await showTab(page, 'setup');
        await expect(box(page)).toBeHidden();
        await add(page, 'Office <b>League</b>');
        await expect(box(page)).toBeVisible();
        await expect(page.locator('#savedDraftsTitle')).toHaveText('Saved drafts (2)');
        await box(page).locator('summary').click();
        await expect(row(page, 'Main Draft')).toContainText('Manual, 5 picks');
        await expect(row(page, 'Office <b>League</b>')).toContainText('Manual, 0 picks, open now');
        await expectClean(page, state);
    });

    test('deleting another draft keeps the open one, and frees its rankings', async ({ page }) => {
        const state = await openApp(page, '/');
        await seedMds(page);
        await add(page, 'Mock');
        await box(page).locator('summary').click();
        await remove(page, 'Main Draft', 'Cancel');
        await expect(row(page, 'Main Draft')).toHaveCount(1);
        const before = await keys(page);
        await remove(page, 'Main Draft');
        await expect(row(page, 'Main Draft')).toHaveCount(0);
        await expect(page.locator('#draftProfileLabel')).toHaveText('Mock');
        await expect(row(page, 'Mock').getByRole('button')).toBeFocused();
        expect(await keys(page)).toEqual(before.filter(k => k !== 'mds_players_draft_default'));
        await page.reload();
        await expect(page.locator('#draftProfileSelect option')).toHaveText(['Mock']);
        await expectClean(page, state);
    });

    test('deleting the open draft opens another, with its own picks', async ({ page }) => {
        const state = await openApp(page, '/');
        await seedMds(page);
        await add(page, 'Mock');
        await box(page).locator('summary').click();
        await remove(page, 'Mock');
        await expect(page.locator('#draftProfileLabel')).toHaveText('Main Draft');
        await expect(box(page)).toBeHidden();
        await showTab(page, 'tracker');
        await expect.poll(() => available(page)).toBe(19);
        await expectClean(page, state);
    });

    test('deleting the last draft leaves an empty Main Draft and your rankings', async ({ page }) => {
        const state = await openApp(page, '/');
        await seedMds(page);
        // Picks from before there were several drafts, which a new Main Draft would start from.
        await page.evaluate(() => localStorage.setItem('mds_drafted', '[1,2,3]'));
        await add(page, 'Mock');
        await box(page).locator('summary').click();
        await remove(page, 'Main Draft');
        await remove(page, 'Mock');
        await expect(page.locator('#draftProfileLabel')).toHaveText('Main Draft');
        await page.reload();
        await showTab(page, 'tracker');
        await expect.poll(() => available(page)).toBe(24);
        await expectClean(page, state);
    });

    test('with storage full, deleting a draft makes room for the pick that did not fit', async ({ page }) => {
        await openApp(page, '/');
        await seedMds(page);
        await add(page, 'Mock');
        await page.evaluate(() => {
            let filler = '';
            for (let step = 1 << 22; step >= 1; step >>= 1) {
                try { while (true) { localStorage.setItem('zz_filler', filler + 'x'.repeat(step)); filler += 'x'.repeat(step); } } catch { /* a smaller step */ }
            }
        });
        await showTab(page, 'tracker');
        await page.locator('#trackerTab .btn-draft').first().click();
        const full = page.locator('.toast-message').filter({ hasText: "browser's storage is full" });
        await expect(full).toContainText('Delete an old draft to make room');
        await page.locator('.toast-action-btn').click();
        await expect(page.locator('#setupTab')).toBeVisible();
        await expect(box(page).locator('summary')).toBeFocused();
        await expect(box(page).locator('summary')).toBeInViewport();
        await remove(page, 'Main Draft');
        await expect(page.locator('.toast-message')).toHaveText('Main Draft deleted');
        await page.reload();
        await showTab(page, 'tracker');
        await expect.poll(() => available(page)).toBe(23);
    });
});
