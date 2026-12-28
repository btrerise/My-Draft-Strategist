// The image exports survive the colors html2canvas can't read (improvements F60, round 2). html2canvas 1.4.1 throws on a computed
// color-mix() ("color(srgb …)") anywhere in the element, hidden or not. The dotted line under a lineup's opponent, shown once a
// Weekly file has Opp and Matchup columns, ended every Export Lineup with "Export failed". drawImage (js/shared/ui/exportImage.js)
// rewrites such colors in the copy.
import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { openApp, expectClean, showTab, callApp, seedMds, seedMls, loadMlsRankings, shareLineup } from './helpers.mjs';

const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

async function open(page, path) {
    return openApp(page, path, { beforeGoto: () => page.route(/\/html2canvas\.min\.js$/, (route) => route.fulfill({
        contentType: 'text/javascript', body: read('./node_modules/html2canvas/dist/html2canvas.min.js'),
    })) });
}
async function openLineup(page) {
    const state = await open(page, '/lineup/');
    await seedMls(page);
    await loadMlsRankings(page);
    return state;
}
// Every element gets one, in a property that changes nothing on screen.
const mixEverywhere = (page) => page.addStyleTag({ content: '* { text-decoration-color: color-mix(in srgb, red 50%, transparent) !important; }' });

async function exports(page, selector) {
    const download = page.waitForEvent('download', { timeout: 12_000 });
    await (selector === '#exportBtn' ? shareLineup(page) : page.click(selector));
    expect((await download).suggestedFilename()).toMatch(/\.png$/);
    await expect(page.locator('.mds-toast.toast-error.show')).toHaveCount(0);
}

test("Export Lineup works with this week's opponents on the rows", async ({ page }) => {
    const state = await openLineup(page);
    await page.setInputFiles('#weeklyFileInput', { name: 'week2.csv', mimeType: 'text/csv', buffer: Buffer.from(read('./fixtures/rankings-weekly-opponents.csv')) });
    await expect(page.locator('#rankingsPreviewOverlay')).toBeVisible();
    await callApp(page, 'confirmRankingsPreview');
    await showTab(page, 'lineup');
    await expect(page.locator('#optimalLineupContainer .opp-rank-badge').first()).toBeVisible();
    await exports(page, '#exportBtn');
    await expectClean(page, state);
});

test('Export trade works with a mixed color in it', async ({ page }) => {
    const state = await openLineup(page);
    await showTab(page, 'scout');
    await callApp(page, 'setTradePlayers', 'get', ['Bijan Robinson']);
    await callApp(page, 'setTradePlayers', 'give', ['Derrick Henry']);
    await page.locator('[data-action="runScout"][data-scout-type="trade"]').click();
    await expect(page.locator('#exportTradeBtn')).toBeVisible();
    await mixEverywhere(page);
    await exports(page, '#exportTradeBtn');
    await expectClean(page, state);
});

test("Draft Strategist's Export works with a mixed color in it", async ({ page }) => {
    const state = await open(page, '/');
    await seedMds(page);
    await showTab(page, 'team');
    await mixEverywhere(page);
    await exports(page, '#exportTeamBtn');
    await expectClean(page, state);
});

test('the image shows a mixed color as the page does', async ({ page }) => {
    await openLineup(page);
    const pixels = await page.evaluate(async () => {
        const { drawImage } = await import('/js/shared/ui/exportImage.js');
        const { ensureHtml2Canvas } = await import('/js/shared/ui/scriptLoader.js');
        await ensureHtml2Canvas();
        const box = document.createElement('div');
        box.innerHTML = `<div style="height:20px;background:color-mix(in srgb, #ff0000 50%, #0000ff)"></div>
            <div style="height:20px;background:linear-gradient(color-mix(in srgb, #00ff00 50%, #000000), color-mix(in srgb, #00ff00 50%, #000000))"></div>
            <div style="height:20px;background:color-mix(in srgb, #ffffff 50%, transparent);transition:background-color 5s"></div>`;
        box.style.cssText = 'position:fixed;top:0;left:0;width:20px;height:60px;';
        document.body.appendChild(box);
        const ctx = (await drawImage(box, { scale: 1, backgroundColor: '#000000' })).getContext('2d');
        return [10, 30, 50].map(y => [...ctx.getImageData(10, y, 1, 1).data]);
    });
    [[128, 0, 128], [0, 128, 0], [128, 128, 128]].forEach((want, i) => want.forEach((v, c) => {
        expect(Math.abs(pixels[i][c] - v), `band ${i + 1}: ${pixels[i]}`).toBeLessThanOrEqual(3);
    }));
});
