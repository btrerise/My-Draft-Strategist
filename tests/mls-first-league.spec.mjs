// A new user's first league (improvements F55, from U2's walk through a first visit). Adding it folds Add/Sync League, and
// the shorter page used to end up at its bottom, on the Ko-fi buttons, with the leagues and the next step out of sight. And
// the checklist said Weekly rankings were "needed for the Lineup tab", which uses the ROS rankings without them.
import { test, expect } from '@playwright/test';
import { openApp, expectClean, showTab, FIXTURE_LEAGUE_ID, FIXTURE_LEAGUE2_ID } from './helpers.mjs';

const WAYS = {
    'Import All My Leagues': async (page) => {
        await page.fill('#sleeperUsername', 'mds_test');
        await page.click('#importAllLeaguesBtn');
    },
    'Sync Sleeper': async (page) => {
        await page.fill('#sleeperUsername', 'mds_test');
        await page.fill('#sleeperLeagueId', FIXTURE_LEAGUE_ID);
        await page.click('#mainSyncBtn');
    },
    'Create Manual': async (page) => {
        await page.fill('#newLeagueName', 'Office league');
        await page.getByRole('button', { name: 'Create Manual' }).click();
    },
};
const scrollY = (page) => page.evaluate(() => Math.round(window.scrollY));

for (const [name, add] of Object.entries(WAYS)) {
    test(`${name}: the first league leaves the page at the top, on the next step`, async ({ page }) => {
        const state = await openApp(page, '/lineup/', { setupFolds: 'default' });
        await page.locator('#setupStepLeagues .setup-step-go').click(); // "Show me"
        await add(page);
        await expect(page.locator('#setupSyncCard')).toHaveClass(/is-folded/);
        await page.waitForLoadState('networkidle');
        await expect.poll(() => scrollY(page)).toBe(0);
        await expect(page.locator('#setupStepRos .setup-step-go')).toBeInViewport();
        await expectClean(page, state);
    });
}

test('a later league, and a reload, leave the page where it was', async ({ page }) => {
    const state = await openApp(page, '/lineup/', { setupFolds: 'default' });
    await WAYS['Sync Sleeper'](page);
    await expect(page.locator('#setupSyncCard')).toHaveClass(/is-folded/);
    await page.locator('#setupSyncCard .setup-fold-toggle').click();
    await page.fill('#sleeperUsername', 'mds_test');
    await page.fill('#sleeperLeagueId', FIXTURE_LEAGUE2_ID);
    await page.locator('#mainSyncBtn').click();
    await expect(page.locator('#setupSyncCard .setup-fold-summary')).toHaveText('2 leagues');
    await page.waitForLoadState('networkidle');
    expect(await scrollY(page)).toBeGreaterThan(0);

    await page.evaluate(() => window.scrollTo(0, 300));
    await page.reload();
    await page.waitForLoadState('networkidle');
    expect(await scrollY(page)).toBeGreaterThan(0);
    await expectClean(page, state);
});

test('Weekly rankings are optional: the checklist says so, and the lineup uses the ROS rankings', async ({ page }) => {
    const state = await openApp(page, '/lineup/', { setupFolds: 'default' });
    await expect(page.locator('#setupStepWeekly')).toContainText('Weekly rankings (optional)');
    await showTab(page, 'lineup');
    await expect(page.locator('#optimalLineupContainer')).toContainText('Upload Weekly Rankings (Above, optional)');
    await showTab(page, 'setup');
    await WAYS['Sync Sleeper'](page);
    await expect(page.locator('#setupStepWeekly .setup-step-how')).toContainText('the Lineup tab uses your ROS rankings');
    await expect(page.locator('#setupChecklist')).not.toContainText('needed');
    await expectClean(page, state);
});
