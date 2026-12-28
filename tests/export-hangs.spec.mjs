// The image exports don't wait for the rest of the page (improvements F60). html2canvas copies the whole page before it
// draws one element, asks for every player photo on every tab again and waits for all of them with no time limit: with
// one that never answered, the button stayed at "Capturing…" and no image came. Each export now copies only what's in
// its image (drawImage, js/shared/ui/exportImage.js), so none asks for a photo. Share roster (S39, S66) too.
import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { openApp, expectClean, showTab, callApp, seedMds, seedMls, loadMlsRankings, routeScoreboard } from './helpers.mjs';

const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const PHOTOS = /^https:\/\/sleepercdn\.com\//;
const PIXEL = Buffer.from('R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==', 'base64');

// Photos load while the page is set up, then none answers. Returns what was asked for after that.
async function photosStopAnswering(page) {
    const asked = [];
    await page.unroute(PHOTOS);
    await page.route(PHOTOS, (route) => { asked.push(route.request().url()); });
    return asked;
}

async function open(page, path, options) {
    const state = await openApp(page, path, { ...options, beforeGoto: async () => {
        await page.route(PHOTOS, (route) => route.fulfill({ contentType: 'image/gif', body: PIXEL }));
        await page.route(/\/html2canvas\.min\.js$/, (route) => route.fulfill({ contentType: 'text/javascript', body: read('./node_modules/html2canvas/dist/html2canvas.min.js') }));
        if (options?.beforeGoto) await options.beforeGoto();
    } });
    return state;
}

async function openLineup(page, tab) {
    const state = await open(page, '/lineup/');
    await seedMls(page);
    await loadMlsRankings(page);
    await showTab(page, 'roster'); // draws the photos there, which the export's copy used to ask for again
    await showTab(page, tab);
    return state;
}

// Taps twice: the second tap, while the image is being made, neither makes another nor changes the button for good.
async function exportsOnce(page, state, selector, tapped = selector) { // tapped: the Share menu's choice (M9)
    const btn = page.locator(selector);
    // The week's scores can redraw the card, and the button with it, just after the tab opens: tap one that stays.
    await expect(async () => {
        const el = await btn.elementHandle({ timeout: 1000 });
        await page.waitForTimeout(400);
        expect(await el.evaluate((e) => e.isConnected)).toBe(true);
    }).toPass();
    const before = await btn.innerHTML();
    expect(await page.locator('img[src*="sleepercdn.com"]').count(), 'photos on the page').toBeGreaterThan(0);
    const downloads = [];
    page.on('download', (d) => downloads.push(d.suggestedFilename()));
    const asked = await photosStopAnswering(page);
    await page.locator(tapped).evaluate((el) => { el.click(); setTimeout(() => el.click(), 0); });
    await expect.poll(() => downloads.length, { timeout: 12_000, message: 'an image came' }).toBe(1);
    await expect(btn).not.toContainText('Capturing');
    expect(await btn.innerHTML(), 'the button, icon included').toBe(before);
    expect(downloads).toHaveLength(1);
    expect(asked, 'photos asked for by the export').toEqual([]);
    await expectClean(page, state);
}

test.describe('an image export finishes when player photos never answer', () => {
    test('Export Lineup', async ({ page }) => {
        const state = await openLineup(page, 'lineup');
        await exportsOnce(page, state, '#shareLineupBtn', '#exportBtn');
    });

    test('Export trade', async ({ page }) => {
        const state = await openLineup(page, 'scout');
        await callApp(page, 'setTradePlayers', 'get', ['Bijan Robinson']);
        await callApp(page, 'setTradePlayers', 'give', ['Derrick Henry']);
        await page.locator('[data-action="runScout"][data-scout-type="trade"]').click();
        await expect(page.locator('#exportTradeBtn')).toBeVisible();
        await exportsOnce(page, state, '#exportTradeBtn');
    });

    test('Export recap', async ({ page }) => {
        const state = await open(page, '/lineup/', { beforeGoto: async () => {
            await page.clock.setFixedTime(new Date('2026-09-20T22:00:00Z')); // Sunday of week 2
            await page.route(/sleeper\.app\/v1\/league\/\d+\/matchups\/\d+$/, (route) => route.fulfill({ contentType: 'application/json', body: read('./fixtures/sleeper/league-matchups-live.json') }));
            await routeScoreboard(page, (route) => route.fulfill({ json: { events: [['BUF', 'BAL'], ['CIN', 'DAL'], ['LV', 'ATL'], ['DET', 'NYG'], ['HOU', 'PHI']].map(([a, b]) => ({
                date: '2026-09-20T17:00:00Z', status: { type: { state: 'post' } },
                competitions: [{ competitors: [{ team: { abbreviation: a }, homeAway: 'away' }, { team: { abbreviation: b }, homeAway: 'home' }] }],
            })) } }));
        } });
        await seedMls(page);
        await showTab(page, 'roster');
        await showTab(page, 'scoreboard');
        await expect(page.locator('#exportScoreboardBtn')).toBeVisible();
        await exportsOnce(page, state, '#exportScoreboardBtn');
    });

    test("Export Team, and it still follows Include Draft Recap's switch", async ({ page }) => {
        const state = await open(page, '/');
        await seedMds(page);
        await showTab(page, 'team');
        await exportsOnce(page, state, '#exportTeamBtn');

        // The switch sits outside what's copied, so the export reads the page's own.
        await page.evaluate(() => {
            document.getElementById('draftRecapCard').style.display = 'block';
            const draw = window.html2canvas;
            window.html2canvas = (el, options) => draw(el, { ...options, onclone: async (doc) => {
                await options.onclone(doc);
                (window.__recap ||= []).push(doc.getElementById('draftRecapCard').style.display);
            } });
        });
        for (const on of [true, false]) {
            await page.locator('#includeRecapInExport').evaluate((el, checked) => { el.checked = checked; }, on);
            const download = page.waitForEvent('download');
            await page.click('#exportTeamBtn');
            await download;
        }
        expect(await page.evaluate(() => window.__recap)).toEqual(['block', 'none']);
    });
});
