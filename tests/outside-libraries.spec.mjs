// The libraries come from the site itself (improvements Q2e): PapaParse, html2canvas and SheetJS used to load from
// cdnjs, which the service worker doesn't save, so rankings uploads and image exports failed offline. Excel uploads had
// no spec with a real workbook: these use one written by another program (tests/fixtures/rankings.xlsx, .xls).
import { test, expect } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { preparePage, openApp, expectClean, confirmMdsPreview, callApp, seedMds, showTab, RANKINGS_CSV } from './helpers.mjs';

const fixture = (name) => fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url));
const CSV = { name: 'rankings.csv', mimeType: 'text/csv', buffer: Buffer.from(RANKINGS_CSV) };
const FILES = { '.csv': CSV, '.xlsx': fixture('rankings.xlsx'), '.xls': fixture('rankings.xls') };
const toast = (page, text) => page.locator('.mds-toast', { hasText: text });

async function uploadToDraft(page, file) {
    await page.setInputFiles('#fileInput', file);
    await expect(page.locator('#rankingsPreviewCount')).toHaveText('24 players parsed');
    await expect(page.locator('#rankingsPreviewList li').first()).toHaveText("#1 Ja'Marr Chase WR1 · CIN");
    await confirmMdsPreview(page);
    await expect(toast(page, 'Loaded 24 players')).toBeVisible();
}

async function uploadToLineup(page, file) {
    await page.setInputFiles('#rosFileInput', file);
    await expect(page.locator('#rankingsPreviewCount')).toHaveText('24 players parsed');
    await expect(page.locator('#rankingsPreviewList li').first()).toContainText("Ja'Marr Chase");
    await callApp(page, 'confirmRankingsPreview');
}

test.describe('uploads', () => {
    for (const ext of ['.xlsx', '.xls']) {
        test(`Draft Strategist reads a real ${ext} file`, async ({ page }) => {
            const state = await openApp(page, '/');
            await uploadToDraft(page, FILES[ext]);
            await expectClean(page, state);
        });
        test(`Lineup Strategist reads a real ${ext} file`, async ({ page }) => {
            const state = await openApp(page, '/lineup/');
            await uploadToLineup(page, FILES[ext]);
            await expectClean(page, state);
        });
    }

    test('an Excel file whose reader fails to load says so, without the "app didn\'t load" banner', async ({ page }) => {
        await openApp(page, '/');
        const reader = /\/js\/vendor\/xlsx\.full\.min\.js$/;
        await page.route(reader, (route) => route.abort());
        await page.setInputFiles('#fileInput', FILES['.xlsx']);
        await expect(toast(page, "Couldn't load the Excel file reader")).toBeVisible();
        await expect(page.locator('#mds-boot-error')).toHaveCount(0);
        await page.unroute(reader);
        await uploadToDraft(page, FILES['.xlsx']); // the message says to try again: the same file counts as a new pick
    });

    test('a market file whose Excel reader fails to load can be picked again', async ({ page }) => {
        await openApp(page, '/lineup/');
        await showTab(page, 'scout');
        const reader = /\/js\/vendor\/xlsx\.full\.min\.js$/;
        await page.route(reader, (route) => route.abort());
        await page.setInputFiles('#marketFileInput', FILES['.xlsx']);
        await expect(toast(page, "Couldn't load the Excel file reader")).toBeVisible();
        await page.unroute(reader);
        await page.setInputFiles('#marketFileInput', FILES['.xlsx']);
        await expect.poll(() => page.evaluate(() => typeof window.XLSX)).toBe('object');
    });
});

for (const path of ['/', '/lineup/', '/t-score/']) {
    test(`${path} asks no library host for anything`, async ({ page }) => {
        const asked = [];
        page.on('request', (r) => { if (/cdnjs|jsdelivr|unpkg|sheetjs/.test(new URL(r.url()).hostname)) asked.push(r.url()); });
        const state = await openApp(page, path);
        expect(await page.evaluate(() => typeof window.Papa?.parse)).toBe('function');
        expect(asked).toEqual([]);
        await expectClean(page, state);
    });
}

test.describe('offline', () => {
    test.use({ serviceWorkers: 'allow' });
    test.skip(({ browserName }) => browserName === 'webkit', "Playwright can stub a service worker's own requests only in Chromium");

    async function openOffline(page, path) {
        await preparePage(page);
        await page.goto(path);
        await page.evaluate(() => navigator.serviceWorker.ready);
        await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
        await page.context().route(/^http:\/\/localhost/, (route) => route.abort('internetdisconnected'));
        await page.reload();
        await page.waitForLoadState('networkidle');
    }

    for (const ext of Object.keys(FILES)) {
        test(`a ${ext} upload works in both apps`, async ({ page }) => {
            await openOffline(page, '/');
            await uploadToDraft(page, FILES[ext]);
            await page.goto('/lineup/');
            await uploadToLineup(page, FILES[ext]);
        });
    }

    test('Export Team saves its image', async ({ page }) => {
        await openOffline(page, '/');
        await seedMds(page);
        await showTab(page, 'team');
        const download = page.waitForEvent('download');
        await page.locator('#exportTeamBtn').click();
        expect((await download).suggestedFilename()).toMatch(/\.png$/);
    });
});
