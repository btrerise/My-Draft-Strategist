// Screenshot baselines for every tab, at desktop and phone width (see playwright.config.mjs).
// A chunk that only moves code must leave all of these identical. To accept an intended
// visual change: `npm run test:update`, then review the changed PNGs in the diff.
import { test, expect } from '@playwright/test';
import {
    callApp, openApp, showTab, showTScoreTab, seedMds, seedMls, transitionsDone, stubInSeasonSheets,
    MDS_TABS, MLS_TABS, TSCORE_TABS,
    MOTION,
} from './helpers.mjs';
import { renderEnvProblems, renderEnvError } from './render-env.mjs';
import { chromiumLaunchOptions } from './browser.mjs';

test.use(MOTION);

// The baselines only hold for the Playwright version and OS they were rendered with (render-env.mjs).
// Elsewhere every screenshot would fail by a few pixels; fail once instead, naming what changed.
// RENDER_ENV=any skips the check, for rendering main and a branch in the same mismatched container to compare
// them with pxdiff (docs/TESTING.md, "When your machine can't reproduce the baselines"); never in CI.
test.beforeAll(() => {
    if (process.env.RENDER_ENV === 'any' && !process.env.CI) return;
    const problems = renderEnvProblems();
    if (problems.length) throw new Error(renderEnvError(problems));
});

// Repeatable rendering (refactor 0C). By default Chromium re-rasters only the changed rectangle of a
// tile and keeps the rest, so anti-aliased edges near earlier changes (tab switches, the full-page
// capture's own resize) came out a few pixels different depending on what the page did before. Some
// MDS, MLS and T-Score PNGs varied from run to run (7C saw up to 56,654 px), within the tolerance.
// Full raster gives the same pixels every time. Only this spec takes screenshots, so it's set here.
test.use({ launchOptions: { ...chromiumLaunchOptions(), args: ['--disable-partial-raster'] } });

// Park the mouse before each shot. A click leaves the pointer over whatever the page re-renders under it
// (seedMds's last "Taken" click lands on the next card's "Taken" button once the pool redraws), and
// whether Chromium applies :hover to the new element before the capture depends on timing: desktop
// mds-draft-tracker came out with or without the card's hover lift about 1 run in 4 (49,500 px).
// (0, 0) is where compare-css parks it too.
const shot = async (page, name) => {
    await transitionsDone(page); // a tab switch can still be animating (improvements S16)
    await page.mouse.move(0, 0);
    // Soft (improvements S16): a mismatch still fails the test, but the test goes on and renders its other shots, so one CI
    // run produces every changed PNG instead of only each test's first.
    await expect.soft(page).toHaveScreenshot(`${name}.png`, { fullPage: true });
};

// The Guide is shot in parts (improvements G1). Since M17 its phone page is taller than Chromium paints in one full-page
// capture (about 16,400px of 24,000 came out, the rest blank), so the badge legend at its foot wasn't checked. Each part
// is a clip of the full page at most PART_HEIGHT tall; the last one is whatever is left. A guard fails if the page is
// taller than the parts cover, or if a part comes out blank. A Guide that grows past a part boundary gets a new baseline.
const PART_HEIGHT = 8000;
const shotInParts = async (page, name) => {
    await transitionsDone(page);
    await page.mouse.move(0, 0);
    const { width, height } = await page.evaluate(() => ({ width: document.documentElement.clientWidth, height: document.documentElement.scrollHeight }));
    for (let i = 0, y = 0; y < height; i++, y += PART_HEIGHT) {
        await expect.soft(page).toHaveScreenshot(`${name}-part${i + 1}.png`, {
            fullPage: true, clip: { x: 0, y, width, height: Math.min(PART_HEIGHT, height - y) },
        });
    }
};
const shotTab = (page, tab, name) => (tab === 'guide' ? shotInParts : shot)(page, name);

// Light at phone width only (owner's choice, improvements M19): it changes colors, not layout, which the dark ones cover at both.
const onlyAt = (theme) => test.skip(theme === 'light' && test.info().project.name !== 'phone', 'light is shot at phone width only');

for (const theme of ['dark', 'light']) {
    const [label, pre] = theme === 'light' ? [', light', 'light-'] : ['', ''];

    test(`MDS empty tabs${label}`, async ({ page }) => {
        onlyAt(theme);
        await openApp(page, '/', { setupFolds: 'default', theme }); // the Dashboard is its start card (improvements U2b)
        for (const tab of MDS_TABS) {
            await showTab(page, tab);
            await shotTab(page, tab, `${pre}mds-empty-${tab}`);
        }
        await callApp(page, 'showSetupForms');
        await showTab(page, 'setup');
        await shot(page, `${pre}mds-forms-setup`);
    });

    test(`MDS mid-draft tabs${label}`, async ({ page }) => {
        onlyAt(theme);
        await openApp(page, '/', { theme });
        await seedMds(page);
        for (const tab of ['tracker', 'team', 'board']) {
            await showTab(page, tab);
            await shot(page, `${pre}mds-draft-${tab}`);
        }
    });

    test(`MLS empty setup${label}`, async ({ page }) => {
        onlyAt(theme);
        await openApp(page, '/lineup/', { setupFolds: 'default', theme });
        await shot(page, `${pre}mls-empty-setup`); // the start card (U2a)
        await callApp(page, 'showSetupForms');
        await shot(page, `${pre}mls-forms-setup`);
    });

    test(`MLS synced league tabs${label}`, async ({ page }) => {
        onlyAt(theme);
        test.setTimeout(60_000); // seven tabs, the Guide in parts: 29.9 s of the default 30 s in CI before M8, and one run went over
        await openApp(page, '/lineup/', { setupFolds: 'default', theme });
        // Sync's button reads "Synced Successfully" for 2.5s (flashButton), then goes back to "Sync Sleeper". The Dashboard
        // baseline has the flash, so hold it: cancel the reset timer the moment the flash text is set (improvements W2).
        await page.evaluate(() => {
            const btn = document.getElementById('mainSyncBtn');
            new MutationObserver(() => { if (btn.textContent.includes('Synced successfully')) clearTimeout(btn.flashTimeout); })
                .observe(btn, { childList: true, characterData: true, subtree: true });
        });
        await seedMls(page);
        await expect(page.locator('#mainSyncBtn')).toHaveText('Synced successfully');
        for (const tab of MLS_TABS) {
            await showTab(page, tab);
            await shotTab(page, tab, `${pre}mls-league-${tab}`);
        }
    });

    test(`T-Score tabs${label}`, async ({ page }) => {
        onlyAt(theme);
        // The In-Season tab draws tests/fixtures/tscore-inseason/ (improvements T1); the preseason tables are the page's own.
        await openApp(page, '/t-score/', { theme, beforeGoto: (p) => stubInSeasonSheets(p) });
        for (const tab of TSCORE_TABS) {
            await showTScoreTab(page, tab);
            await shot(page, `${pre}tscore-${tab}`);
        }
    });
}
