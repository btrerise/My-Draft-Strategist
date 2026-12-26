// Draft Strategist's start card (improvements U2b, js/mds/setupGuide.js): what a new visitor sees in place of the full
// Dashboard. Two taps from an empty browser to the Tracker; anyone with something set up sees the Dashboard as before.
import { test, expect } from '@playwright/test';
import { openApp, expectClean, showTab, seedMds, confirmMdsPreview, RANKINGS_CSV } from './helpers.mjs';

const PLAYERS = [
    { name: "Ja'Marr Chase", position: 'WR', team: 'CIN', bye: 6, adp: 1.4 },
    { name: 'Bijan Robinson', position: 'RB', team: 'ATL', bye: 5, adp: 2.1 },
    { name: 'Josh Allen', position: 'QB', team: 'BUF', bye: 7, adp: 22.8 },
];
const FORMS = ['#setupRankingsCard', '#setupDraftCard', '#setupAdpCard'];
const CHECKLIST = '#setupStepsCount'; // "1 of 3 done"

/** Opens / with nothing saved. Returns { state, asked: the FFC formats requested }. */
async function openEmpty(page, reply = (r) => r.fulfill({ json: { source: 'live', short: false, savedAt: '2026-09-15T00:00:00Z', liveCount: 3, meta: {}, players: PLAYERS } })) {
    const asked = [];
    const state = await openApp(page, '/', { setupFolds: 'default', beforeGoto: (p) => p.route(/\/api\/ffc\//, (r) => {
        asked.push(new URL(r.request().url()).pathname.split('/').pop());
        return reply(r);
    }) });
    return { state, asked };
}
const load = (page) => page.locator('.start-load');
const ready = (page) => page.locator('.start-ready');
async function expectForms(page, visible) {
    for (const sel of FORMS) await expect(page.locator(sel)).toBeVisible({ visible });
}

for (const width of [375, 1280]) {
    test.describe(`${width}px`, () => {
        test.use({ viewport: { width, height: 812 } });

        test('an empty browser gets to the Tracker in two taps, without scrolling', async ({ page }) => {
            const { state, asked } = await openEmpty(page);
            await expect(load(page)).toBeVisible();
            await expectForms(page, false);
            for (const sel of [CHECKLIST, '#guideBanner', '#mlsBanner', '#restoreCard']) await expect(page.locator(sel)).toBeHidden();
            const quick = page.getByRole('button', { name: 'Quick-Start', exact: true });
            await expect(quick).toBeInViewport({ ratio: 1 });

            await quick.click();
            await expect(ready(page)).toBeVisible();
            await expect(load(page)).toBeHidden();
            await expect(ready(page)).toContainText('3 players loaded');
            await expect(ready(page)).toContainText('Redraft - 1QB (PPR), from Fantasy Football Calculator.');
            expect(asked).toEqual(['ppr']);
            await expectForms(page, true); // the setup steps are back, below it
            const open = page.getByRole('button', { name: 'Open the Tracker' });
            await expect(open).toBeFocused();
            await expect(open).toBeInViewport({ ratio: 1 });
            await expect(page.locator('.toast-message')).toHaveCount(0); // the card says it

            await open.click();
            await expect(page.locator('#trackerTab')).toHaveClass(/\bactive\b/);
            await expect(page.locator('#playerPool .player-card')).toHaveCount(3);

            // From then on, the Dashboard as it was.
            await showTab(page, 'setup');
            await expect(page.locator('#startCard')).toBeHidden();
            await expect(page.locator(CHECKLIST)).toBeVisible();
            await expectClean(page, state);
        });
    });
}

test('Quick-Start loads the format picked beside it', async ({ page }) => {
    const { state, asked } = await openEmpty(page);
    await page.getByRole('combobox', { name: "Your league's format" }).selectOption({ label: 'Redraft - 2QB/Superflex' });
    await page.getByRole('button', { name: 'Quick-Start', exact: true }).click();
    await expect(ready(page)).toContainText('Redraft - 2QB/Superflex, from');
    expect(asked).toEqual(['2qb']);
    await expect(page.locator('#adpFormatSelect')).toHaveValue('ffc|2qb');
    await expectClean(page, state);
});

test('a second tap, or another format, while it loads changes nothing', async ({ page }) => {
    let release;
    const held = new Promise((done) => { release = done; });
    const { state, asked } = await openEmpty(page, async (r) => { await held; await r.fulfill({ json: { source: 'live', short: false, savedAt: null, liveCount: 3, meta: {}, players: PLAYERS } }); });
    await page.locator('#startQuickBtn').click();
    await page.locator('#startQuickBtn').click();
    await expect(page.locator('#startFormat')).toBeDisabled();
    release();
    await expect(ready(page)).toContainText('Redraft - 1QB (PPR), from');
    await expect(page.locator('#rankingsProcessingStatus')).toBeHidden();
    await expect(ready(page)).toBeVisible();
    await expect(page.locator('#startFormat')).toBeEnabled();
    expect(asked).toEqual(['ppr']);
    await expectClean(page, state);
});

test('a list with something to know about it still says so in a pop-up', async ({ page }) => {
    const { state } = await openEmpty(page, (r) => r.fulfill({ json: { source: 'saved', short: false, savedAt: '2026-09-01T00:00:00Z', liveCount: 12, meta: {}, players: PLAYERS } }));
    await page.getByRole('button', { name: 'Quick-Start', exact: true }).click();
    await expect(ready(page)).toBeVisible();
    await expect(page.locator('.toast-message')).toContainText('last full PPR list');
    await expectClean(page, state);
});

test('uploading rankings below the card ends it: it no longer says what is loaded', async ({ page }) => {
    const { state } = await openEmpty(page);
    await page.getByRole('button', { name: 'Quick-Start', exact: true }).click();
    await expect(ready(page)).toBeVisible();
    await page.locator('#setupRankingsCard > summary').click();
    await page.fill('#csvPasteArea', RANKINGS_CSV);
    await page.getByRole('button', { name: 'Process Pasted Data' }).click();
    await confirmMdsPreview(page);
    await expect(page.locator('.toast-message').filter({ hasText: 'Loaded 24 players' })).toBeVisible();
    await expect(page.locator('#startCard')).toBeHidden();
    await expect(page.locator(CHECKLIST)).toBeVisible();
    await expectClean(page, state);
});

test('the three format pickers list the same Quick-Start formats', async ({ page }) => {
    await openEmpty(page);
    const options = (sel) => page.locator(sel).evaluateAll((els) => els.map((o) => [o.value, o.textContent.trim()]));
    expect(await options('#quickFormat option')).toEqual(await options('#startFormat option'));
    expect(await options('#startFormat option')).toEqual(await options('#adpFormatSelect option[value^="ffc|"]'));
});

for (const width of [375, 390, 430, 600, 1280]) test(`${width}px: the longest format fits in both pickers`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await openEmpty(page);
    const room = (sel) => page.locator(sel).evaluate((el) => {
        const cs = getComputedStyle(el);
        const ctx = document.createElement('canvas').getContext('2d');
        ctx.font = cs.font;
        const longest = Math.max(...[...el.options].map((o) => ctx.measureText(o.text).width));
        return el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - longest;
    });
    expect(await room('#startFormat')).toBeGreaterThanOrEqual(0);
    await page.getByRole('button', { name: 'Upload or paste my own rankings' }).click();
    expect(await room('#quickFormat')).toBeGreaterThanOrEqual(0);
});

test('a Quick-Start that fails says so and leaves the card to try again', async ({ page }) => {
    await openEmpty(page, (r) => r.fulfill({ json: { source: 'live', short: true, savedAt: null, liveCount: 0, meta: {}, players: [] } }));
    await page.getByRole('button', { name: 'Quick-Start', exact: true }).click();
    await expect(page.locator('.toast-message').filter({ hasText: 'Failed to load Quick-Start' })).toBeVisible();
    await expect(load(page)).toBeVisible();
    await expectForms(page, false);

    // The error doesn't stay over a try that works.
    await page.route(/\/api\/ffc\//, (r) => r.fulfill({ json: { source: 'live', short: false, savedAt: null, liveCount: 3, meta: {}, players: PLAYERS } }));
    await expect(page.getByRole('button', { name: 'Quick-Start', exact: true })).toBeVisible(); // "Fetch Error" is over
    await page.getByRole('button', { name: 'Quick-Start', exact: true }).click();
    await expect(ready(page)).toBeVisible();
    await expect(page.locator('.toast-message')).toContainText('Quick-Start loaded 3 players');
});

test('Upload or paste opens the full forms at the file picker', async ({ page }) => {
    const { state } = await openEmpty(page);
    await page.getByRole('button', { name: 'Upload or paste my own rankings' }).click();
    await expect(page.locator('#startCard')).toBeHidden();
    await expectForms(page, true);
    await expect(page.locator(CHECKLIST)).toBeVisible();
    await expect(page.locator('#fileInput')).toBeFocused();
    await expect(page.locator('#fileInput')).toBeInViewport();
    await expect(page.locator('#csvPasteArea')).toBeInViewport();
    // Quick-Start, which they just passed up, is under the header.
    await expect.poll(() => page.evaluate(() => document.querySelector('.header').getBoundingClientRect().bottom
        - document.getElementById('quickStartBtn').getBoundingClientRect().bottom)).toBeGreaterThanOrEqual(0);
    // The divider they came for isn't.
    expect(await page.evaluate(() => document.getElementById('uploadOwn').getBoundingClientRect().top
        - document.querySelector('.header').getBoundingClientRect().bottom)).toBeGreaterThanOrEqual(0);
    // Not for good: nothing was loaded, so the next visit starts with the card.
    await page.reload();
    await expect(load(page)).toBeVisible();
    await expectForms(page, false);
    await expectClean(page, state);
});

test('Restore, the Guide and Lineup Strategist are links on the card', async ({ page }) => {
    const { state } = await openEmpty(page);
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Restore a backup' }).click();
    await chooser;
    await expect(page.getByRole('link', { name: 'In season? Lineup Strategist' })).toHaveAttribute('href', './lineup/');
    await page.getByRole('button', { name: 'Read the Guide' }).click();
    await expect(page.locator('#guideTab')).toHaveClass(/\bactive\b/);
    await showTab(page, 'setup');
    await expect(load(page)).toBeVisible();
    await expectClean(page, state);
});

test('Sync in the header, with nothing entered, opens the fields it asks for', async ({ page }) => {
    await openEmpty(page);
    await page.locator('#headerSyncBtn').click();
    await expect(page.locator('#setupDraftCard')).toBeVisible();
    await expect(page.locator('#sleeperUsername')).toBeFocused();
});

test('Live Sync on the Tracker, with nothing entered, opens them too', async ({ page }) => {
    await openEmpty(page);
    await showTab(page, 'tracker');
    await page.locator('#trackerTab .sync-toggle').click();
    await expect(page.locator('#sleeperUsername')).toBeFocused();
    await expect(page.locator('#setupDraftCard')).toBeVisible();
});

test('Add my draft opens the step for it, and adding one ends the card', async ({ page }) => {
    const { state } = await openEmpty(page);
    await page.getByRole('button', { name: 'Quick-Start', exact: true }).click();
    await page.getByRole('button', { name: 'Add my draft' }).click();
    await expect(page.locator('#sleeperUsername')).toBeFocused();
    await page.getByRole('button', { name: 'Track one by hand' }).click();
    await page.fill('#newDraftName', 'Mock');
    await page.getByRole('button', { name: 'Create Manual Draft' }).click();
    await expect(page.locator('#startCard')).toBeHidden();
    await expectClean(page, state);
});

test('a returning visitor never sees the card', async ({ page }) => {
    const state = await openApp(page, '/');
    await seedMds(page);
    // What <html> says before the app has run: held back, as on a slow connection.
    await page.route(/\/js\/mds\/main\.js/, async (r) => { await new Promise((done) => setTimeout(done, 700)); await r.continue(); });
    await page.goto('/', { waitUntil: 'commit' });
    await expect(page.locator('.setup-hero')).toBeVisible();
    // The rest waits, unseen and in place, so nothing jumps (improvements S42).
    await expect(page.locator('html')).toHaveClass('mds-loading');
    await expect(page.locator('#setupRankingsCard')).toBeHidden();
    await page.waitForLoadState('networkidle');
    await expect(page.locator('#startCard')).toBeHidden();
    await expectForms(page, true);
    await expectClean(page, state);
});

for (const again of [false, true]) test(`${again ? 'a later visit with nothing set up' : 'a first visit'} draws the card before the app has loaded`, async ({ page }) => {
    if (again) await openEmpty(page);
    let release;
    const held = new Promise((done) => { release = done; });
    await page.route(/\/js\/mds\/main\.js/, async (r) => { await held; await r.continue(); });
    const opening = openEmpty(page);
    await expect(load(page)).toBeVisible();
    await expectForms(page, false);
    release();
    await opening;
    await expect(load(page)).toBeVisible();
});
