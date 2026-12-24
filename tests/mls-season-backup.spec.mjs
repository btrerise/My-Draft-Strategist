// The Dashboard's end-of-season backup banner (improvements F55): once no title is left to
// win, through March, once a season.
import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { expectClean, openApp, seedMls, showTab, FIXTURE_LEAGUE_ID } from './helpers.mjs';

// You are roster 1. A semifinal in week 16 and the final in week 17.
const bracket = (semi, final = null) => [
    { r: 1, m: 1, t1: 1, t2: 2, w: semi, l: semi && 3 - semi }, { r: 1, m: 2, t1: 3, t2: 4, w: 3, l: 4 },
    { r: 2, m: 3, p: 1, t1: semi, t2: 3, w: final, l: final && (final === 3 ? semi : 3) }, ...(semi === 2 ? [{ r: 2, m: 4, p: 3, t1: 1, t2: 4, w: null, l: null }] : []),
];

const banner = (page) => page.locator('#seasonBackupBanner');
const answered = (page) => page.evaluate(() => localStorage.getItem('mls_season_backup'));

// Syncs the fixture league in September, then comes back on `date` with Sleeper in `week`.
async function comeBack(page, { date = '2027-01-06T18:00:00Z', week = 18, type = 'regular', kept = false, winners = bracket(1, 1) } = {}) {
    await page.clock.setFixedTime(new Date(date));
    await page.addInitScript((yes) => {
        StorageManager.prototype.persisted = async () => yes;
        StorageManager.prototype.persist = async () => yes;
    }, kept);
    await page.route(/\/v1\/state\/nfl/, (r) => r.fulfill({ json: { week, leg: week, display_week: week, season: '2026', league_season: '2026', season_type: type } }));
    await page.route(/\/projections\/nfl\//, (r) => r.fulfill({ json: [] }));
    await page.unroute(/winners_bracket$/);
    await page.route(/winners_bracket$/, (r) => r.fulfill({ json: winners }));
    const state = page.waitForResponse(/\/v1\/state\/nfl/);
    await page.reload();
    await state;
    await page.waitForLoadState('networkidle');
}

test.describe('with a league', () => {
    let state;
    test.beforeEach(async ({ page }) => {
        state = await openApp(page, '/lineup/');
        await page.route(new RegExp(`/v1/league/${FIXTURE_LEAGUE_ID}$`), (r) => {
            const l = JSON.parse(readFileSync(new URL('./fixtures/sleeper/league.json', import.meta.url), 'utf8'));
            return r.fulfill({ json: { ...l, settings: { ...l.settings, playoff_week_start: 16, playoff_round_type: 0 } } });
        });
        await seedMls(page);
        await expect(banner(page)).toBeHidden();
    });

    test('shows once the season is over, and a backup answers it for the season', async ({ page }) => {
        await comeBack(page);
        await expect(banner(page)).toContainText("Done for the season? Save a backup.");
        await expect(banner(page)).toContainText(/(Safari|Your browser) can delete this site's saved data/);
        const [download] = await Promise.all([page.waitForEvent('download'), banner(page).getByRole('button', { name: 'Export Backup' }).click()]);
        expect(download.suggestedFilename()).toMatch(/\.json$/);
        // The file carries the answer, so restoring it doesn't ask again.
        expect(JSON.parse(readFileSync(await download.path(), 'utf8')).data.mls_season_backup).toBe('2026');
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

    test('✕ holds for the visit when storage is full', async ({ page }) => {
        await comeBack(page);
        await page.evaluate(() => {
            const setItem = Storage.prototype.setItem;
            Storage.prototype.setItem = function (k, v) {
                if (k === 'mls_season_backup') throw new DOMException('full', 'QuotaExceededError');
                return setItem.call(this, k, v);
            };
        });
        await banner(page).getByRole('button', { name: 'Dismiss' }).click();
        await showTab(page, 'roster');
        await showTab(page, 'setup');
        await expect(banner(page)).toBeHidden();
    });

    test('a backup from Settings answers it too', async ({ page }) => {
        await comeBack(page);
        await expect(banner(page)).toBeVisible();
        await showTab(page, 'settings');
        await Promise.all([page.waitForEvent('download'), page.locator('#settingsTab [data-action="exportMlsSettings"]').click()]);
        await showTab(page, 'setup');
        await expect(banner(page)).toBeHidden();
    });

    test('shows the week after you lose your semifinal, with a 3rd-place game left', async ({ page }) => {
        await comeBack(page, { date: '2026-12-31T18:00:00Z', week: 17, winners: bracket(2) });
        await expect(page.locator('#leagueCards .mls-po-chip')).toHaveText('For 3rd');
        await expect(banner(page)).toBeVisible();
    });

    test('stays away in your title week and while the browser keeps the data', async ({ page }) => {
        await comeBack(page, { date: '2027-01-04T18:00:00Z', week: 17, winners: bracket(1) });
        await expect(page.locator('#leagueCards .mls-po-chip')).toHaveText('Final');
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
