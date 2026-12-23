// The Dashboard's end-of-season backup banner (improvements F55): from week 18 through March, once a season.
import { test, expect } from '@playwright/test';
import { expectClean, openApp, seedMls, showTab } from './helpers.mjs';

const banner = (page) => page.locator('#seasonBackupBanner');
const answered = (page) => page.evaluate(() => localStorage.getItem('mls_season_backup'));

// Syncs the fixture league in September, then comes back on `date` with Sleeper in `week`.
async function comeBack(page, { date = '2027-01-06T18:00:00Z', week = 18, type = 'regular', kept = false } = {}) {
    await page.clock.setFixedTime(new Date(date));
    await page.addInitScript((yes) => {
        navigator.storage.persisted = async () => yes;
        navigator.storage.persist = async () => yes;
    }, kept);
    await page.route(/\/v1\/state\/nfl/, (r) => r.fulfill({ json: { week, leg: week, display_week: week, season: '2026', league_season: '2026', season_type: type } }));
    await page.route(/\/projections\/nfl\//, (r) => r.fulfill({ json: [] }));
    const state = page.waitForResponse(/\/v1\/state\/nfl/);
    await page.reload();
    await state;
    await page.waitForLoadState('networkidle');
}

test.describe('with a league', () => {
    let state;
    test.beforeEach(async ({ page }) => {
        state = await openApp(page, '/lineup/');
        await seedMls(page);
        await expect(banner(page)).toBeHidden();
    });

    test('shows once the season is over, and a backup answers it for the season', async ({ page }) => {
        await comeBack(page);
        await expect(banner(page)).toContainText("Season's over. Save a backup?");
        await expect(banner(page)).toContainText(/(Safari|Your browser) can delete this site's saved data/);
        const [download] = await Promise.all([page.waitForEvent('download'), banner(page).getByRole('button', { name: 'Export Backup' }).click()]);
        expect(download.suggestedFilename()).toMatch(/\.json$/);
        await expect(banner(page)).toBeHidden();
        await page.reload();
        await page.waitForLoadState('networkidle');
        await expect(banner(page)).toBeHidden();
        expect(await answered(page)).toBe('2026');
        await expectClean(page, state);
    });

    test('✕ answers it for the season, and the next season asks again', async ({ page }) => {
        await comeBack(page);
        await banner(page).getByRole('button', { name: 'Dismiss' }).click();
        await showTab(page, 'roster');
        await showTab(page, 'setup');
        await expect(banner(page)).toBeHidden();
        await comeBack(page, { date: '2028-02-01T18:00:00Z', type: 'off', week: 0 });
        await expect(banner(page)).toBeVisible();
    });

    test('a backup from Settings answers it too', async ({ page }) => {
        await comeBack(page);
        await expect(banner(page)).toBeVisible();
        await showTab(page, 'settings');
        await Promise.all([page.waitForEvent('download'), page.locator('#settingsTab [data-action="exportMlsSettings"]').click()]);
        await showTab(page, 'setup');
        await expect(banner(page)).toBeHidden();
    });

    test('stays away in week 17 and while the browser keeps the data', async ({ page }) => {
        await comeBack(page, { date: '2027-01-04T18:00:00Z', week: 17 });
        await expect(banner(page)).toBeHidden();
        await comeBack(page, { kept: true });
        await expect(banner(page)).toBeHidden();
    });
});

test('with no league there is nothing to back up', async ({ page }) => {
    await openApp(page, '/lineup/');
    await comeBack(page);
    await expect(banner(page)).toBeHidden();
});
