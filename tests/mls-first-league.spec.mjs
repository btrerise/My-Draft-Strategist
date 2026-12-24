// A new user's first league (improvements F56, from U2's walk through a first visit). Adding it folds Add/Sync League, and
// the shorter page used to end up at its bottom, on the Ko-fi buttons, with the leagues and the next step out of sight. And
// the checklist said Weekly rankings were "needed for the Lineup tab", which uses the ROS rankings without them.
import { test, expect } from '@playwright/test';
import { openApp, expectClean, showTab, callApp, openForms, afterGlide, RANKINGS_CSV, FIXTURE_LEAGUE_ID, FIXTURE_LEAGUE2_ID } from './helpers.mjs';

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
        await openForms(page); // past the start card (U2a), which has its own spec
        await afterGlide(page, () => page.locator('#setupStepLeagues .setup-step-go').click()); // "Show me"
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
    await openForms(page); // past the start card (U2a), which has its own spec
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
    await openForms(page); // past the start card (U2a), which has its own spec
    await expect(page.locator('#setupStepWeekly')).toContainText('Weekly rankings (optional)');
    await showTab(page, 'lineup');
    await expect(page.locator('#optimalLineupContainer')).toContainText('Upload Weekly Rankings (Above, optional)');
    await showTab(page, 'setup');
    await WAYS['Sync Sleeper'](page);
    await expect(page.locator('#setupStepWeekly .setup-step-how')).toContainText('the Lineup tab uses your ROS rankings');
    await expect(page.locator('#setupChecklist')).not.toContainText('needed');
    await expectClean(page, state);
});

async function upload(page, inputId) {
    await page.setInputFiles(inputId, { name: 'rankings.csv', mimeType: 'text/csv', buffer: Buffer.from(RANKINGS_CSV) });
    await expect(page.locator('#rankingsPreviewOverlay')).toContainText('24 players parsed');
    await callApp(page, 'confirmRankingsPreview');
    await expect(page.locator('#rankingsPreviewOverlay')).toBeHidden();
}

test('Setup Progress counts a league and ROS rankings, and goes away with both', async ({ page }) => {
    const state = await openApp(page, '/lineup/', { setupFolds: 'default' });
    await openForms(page); // past the start card (U2a), which has its own spec
    const title = page.locator('#setupChecklistTitle');
    await expect(title).toHaveText('Setup Progress · 0 of 2 done');
    await WAYS['Sync Sleeper'](page);
    await expect(title).toHaveText('Setup Progress · 1 of 2 done');

    // No rankings at all: the Lineup tab offers both, and outlines its own card.
    await showTab(page, 'lineup');
    await expect(page.locator('#setupStepRos')).toBeVisible();
    await expect(page.locator('#setupStepWeekly')).toBeVisible();
    await expect(page.locator('#weeklyRankingsCard')).toHaveClass(/pulse-border/);

    await showTab(page, 'roster');
    await upload(page, '#rosFileInput');
    for (const tab of ['roster', 'lineup', 'setup']) {
        await showTab(page, tab);
        await expect(page.locator('#setupChecklist')).toBeHidden();
    }
    await expect(page.locator('#weeklyRankingsCard')).not.toHaveClass(/pulse-border/);
    await expectClean(page, state);
});

test('Weekly rankings alone leave the ROS step', async ({ page }) => {
    const state = await openApp(page, '/lineup/', { setupFolds: 'default' });
    await openForms(page); // past the start card (U2a), which has its own spec
    await WAYS['Sync Sleeper'](page);
    await expect(page.locator('#setupChecklistTitle')).toHaveText('Setup Progress · 1 of 2 done');
    await showTab(page, 'lineup');
    await upload(page, '#weeklyFileInput');
    await expect(page.locator('#setupChecklist')).toBeHidden();
    await showTab(page, 'setup');
    await expect(page.locator('#setupChecklistTitle')).toHaveText('Setup Progress · 1 of 2 done');
    await expect(page.locator('#setupStepRos .setup-step-go')).toBeVisible();
    await expectClean(page, state);
});
