// After a block, stop asking for photos (improvements H1a, js/shared/headshotGuard.js). Both apps hotlink Sleeper's
// thumbnails. If Sleeper blocks that, every photo fails, and each redraw used to ask for all of them again. After
// eight players' photos fail with none loaded, the apps leave the photos out until the next visit.
import { test, expect } from '@playwright/test';
import { openApp, expectClean, showTab, seedMds, seedMls } from './helpers.mjs';

const PNG_1PX = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const THUMBS = /^https:\/\/sleepercdn\.com\/content\/nfl\/players\/thumb\//;

// Answers every photo with a 403, except the ids in `served`. Returns the requested ids, in order.
async function routePhotos(page, served = []) {
    const asked = [];
    // Registered after helpers.mjs's catch-all, so it runs first for the CDN.
    await page.route(THUMBS, (route) => {
        const id = new URL(route.request().url()).pathname.match(/\/thumb\/([^/]+)\.jpg$/)?.[1];
        asked.push(id);
        return served.includes(id)
            ? route.fulfill({ status: 200, contentType: 'image/png', body: PNG_1PX })
            : route.fulfill({ status: 403, contentType: 'text/plain', body: 'Forbidden' });
    });
    return asked;
}

// Scrolls every avatar in the tab into view, so each lazy photo still on the page is asked for.
async function seeAll(page, avatars) {
    for (const avatar of await avatars.all()) await avatar.scrollIntoViewIfNeeded();
    await page.waitForLoadState('networkidle');
}

test('MLS: a block stops the photo requests; the initials stay', async ({ page }) => {
    const state = await openApp(page, '/lineup/');
    const asked = await routePhotos(page);
    await seedMls(page);

    await showTab(page, 'roster');
    const roster = page.locator('#rosterTab .mls-headshot');
    await seeAll(page, roster);
    await expect(page.locator('#rosterTab .mls-headshot-img')).toHaveCount(0);
    expect(new Set(asked).size, 'enough photos failed to count as a block').toBeGreaterThanOrEqual(8);
    const before = asked.length;

    for (const tab of ['lineup', 'roster', 'lineup']) {
        await showTab(page, tab);
        await seeAll(page, page.locator(`#${tab}Tab .mls-headshot`));
    }
    expect(asked.length - before, 'photo requests after the block').toBe(0);
    await expect(page.locator('#lineupTab .mls-headshot').filter({ hasText: 'JA' }).first()).toBeVisible();

    await expectClean(page, state);
});

test('MLS: with one photo loaded, missing ones are still asked for', async ({ page }) => {
    const state = await openApp(page, '/lineup/');
    const asked = await routePhotos(page, ['4984']); // Josh Allen
    await seedMls(page);

    await showTab(page, 'roster');
    await seeAll(page, page.locator('#rosterTab .mls-headshot'));
    const before = asked.length;
    await showTab(page, 'lineup');
    await seeAll(page, page.locator('#lineupTab .mls-headshot'));
    expect(asked.length).toBeGreaterThan(before);
    await expect(page.locator('#lineupTab .mls-headshot-img')).toHaveCount(1);

    await expectClean(page, state);
});

test('MDS: a block stops the photo requests on the board and the Team tab', async ({ page }) => {
    const state = await openApp(page, '/');
    const asked = await routePhotos(page);
    await seedMds(page); // five picks
    for (let i = 0; i < 5; i++) await page.locator('#trackerTab .btn-mine').first().click();

    await showTab(page, 'board');
    await seeAll(page, page.locator('#boardTab .mds-headshot'));
    await expect(page.locator('#boardTab .mds-headshot-img')).toHaveCount(0);
    expect(new Set(asked).size, 'enough photos failed to count as a block').toBeGreaterThanOrEqual(8);
    const before = asked.length;

    await showTab(page, 'tracker');
    await page.locator('#trackerTab .btn-mine').first().click(); // redraws the board and the team
    await showTab(page, 'team');
    await seeAll(page, page.locator('#teamTab .mds-headshot'));
    await showTab(page, 'board');
    await seeAll(page, page.locator('#boardTab .mds-headshot'));
    expect(asked.length - before, 'photo requests after the block').toBe(0);
    await expect(page.locator('#boardTab .draft-cell.picked').filter({ hasText: 'Jahmyr Gibbs' }).locator('.mds-headshot-initials')).toHaveText('JG');

    await expectClean(page, state);
});
