// The image exports on a phone open the share sheet with the finished PNG, as Share roster does; on a computer they save it
// (improvements F60, shareOrSaveImage in js/shared/ui/exportImage.js). navigator.share is stubbed. And Export Lineup leaves
// out what's only for you: the "Next lock" countdown and the "Bench in Sleeper" badges.
import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { openApp, expectClean, showTab, callApp, seedMds, seedMls, loadMlsRankings } from './helpers.mjs';

const HTML2CANVAS = readFileSync(new URL('./node_modules/html2canvas/dist/html2canvas.min.js', import.meta.url), 'utf8');

// window.__failShare: the names of the errors the next shares end with. phone: what the page is told about the pointer.
const stub = (phone) => `
    window.__shared = []; window.__failShare = [];
    navigator.canShare = (data) => !!data;
    navigator.share = async (data) => {
        const name = window.__failShare.shift();
        window.__shared.push(name || data.files.map(f => f.name + ' ' + f.type + ' ' + (f.size > 1000)).join());
        if (name) throw new DOMException('stub', name);
    };
    const real = window.matchMedia.bind(window);
    window.matchMedia = (q) => q === '(hover: none) and (pointer: coarse)' ? { matches: ${phone}, addEventListener() {}, removeEventListener() {} } : real(q);
`;

const FONTS = /^http:\/\/localhost(:\d+)?\/fonts\/[^/]+\.woff2$/; // aborted by preparePage, as in fonts.spec.mjs

async function open(page, path, phone, { fonts = false } = {}) {
    const downloads = [];
    page.on('download', (d) => downloads.push(d.suggestedFilename()));
    const state = await openApp(page, path, { beforeGoto: async () => {
        await page.addInitScript(stub(phone));
        if (fonts) await page.unroute(FONTS);
        await page.route(/\/html2canvas\.min\.js$/, (route) => route.fulfill({ contentType: 'text/javascript', body: HTML2CANVAS }));
    } });
    return { state, downloads };
}
async function openLineup(page, phone = true, options) {
    const opened = await open(page, '/lineup/', phone, options);
    await seedMls(page);
    await loadMlsRankings(page);
    await showTab(page, 'lineup');
    return opened;
}
const shared = (page) => page.evaluate(() => window.__shared);
const LINEUP = 'Fixture_League_Week_2_Lineup_MLS.png';

test.describe('on a phone', () => {
    test('Export Lineup and Export Trade open the share sheet with the image, and save nothing', async ({ page }) => {
        const { state, downloads } = await openLineup(page);
        await page.click('#exportBtn');
        await expect.poll(() => shared(page)).toEqual([`${LINEUP} image/png true`]);
        await showTab(page, 'scout');
        await callApp(page, 'setTradePlayers', 'get', ['Bijan Robinson']);
        await callApp(page, 'setTradePlayers', 'give', ['Derrick Henry']);
        await page.locator('[data-action="runScout"][data-scout-type="trade"]').click();
        await page.click('#exportTradeBtn');
        await expect.poll(async () => (await shared(page))[1]).toBe('Fixture_League_Week_2_Trade_MLS.png image/png true');
        expect(downloads).toEqual([]);
        await expectClean(page, state);
    });

    test("Draft Strategist's Export opens it too", async ({ page }) => {
        const { state, downloads } = await open(page, '/', true);
        await seedMds(page);
        await showTab(page, 'team');
        await page.click('#exportTeamBtn');
        await expect.poll(async () => (await shared(page))[0]).toMatch(/_Team_MDS\.png image\/png true$/);
        expect(downloads).toEqual([]);
        await expectClean(page, state);
    });

    test('closing it saves nothing; when the tap has run out, a toast offers Share; anything else saves the file', async ({ page }) => {
        const { state, downloads } = await openLineup(page);
        const btn = page.locator('#exportBtn'), toastShare = page.locator('.toast-action-btn', { hasText: 'Share' });
        const fail = (...names) => page.evaluate((n) => { window.__shared = []; window.__failShare = n; }, names);

        await fail('AbortError');
        await btn.click();
        await expect.poll(() => shared(page)).toEqual(['AbortError']);
        await expect(btn).not.toContainText('Capturing');
        await expect(toastShare).toBeHidden();

        await fail('NotAllowedError');
        await btn.click();
        await expect(toastShare).toBeVisible();
        await toastShare.click();
        await expect.poll(() => shared(page)).toEqual(['NotAllowedError', `${LINEUP} image/png true`]);
        expect(downloads).toEqual([]);

        await fail('DataError');
        await btn.click();
        await expect.poll(() => downloads).toEqual([LINEUP]);
        await expectClean(page, state);
    });
});

test('on a computer that could share files, the image is still saved', async ({ page }) => {
    const { state, downloads } = await openLineup(page, false);
    await page.click('#exportBtn');
    await expect.poll(() => downloads).toEqual([LINEUP]);
    expect(await shared(page)).toEqual([]);
    await expectClean(page, state);
});

test("an image that can't be saved says so", async ({ page }) => {
    const { downloads } = await openLineup(page, false);
    await page.evaluate(() => { HTMLCanvasElement.prototype.toDataURL = () => { throw new Error('stub'); }; });
    await page.click('#exportBtn');
    await expect(page.locator('.toast-message')).toHaveText('Export failed. Please try again.');
    await expect(page.locator('#exportBtn')).not.toContainText('Capturing');
    expect(downloads).toEqual([]);
});

// Its text goes into html2canvas's copy at the last moment, so the copy has to wait for the site's font then.
test('Export Trade is laid out in the site\'s font', async ({ page }) => {
    const { state } = await openLineup(page, false, { fonts: true }); // from the start: Safari's engine remembers a failed font
    await showTab(page, 'scout');
    await callApp(page, 'setTradePlayers', 'get', ['Bijan Robinson']);
    await callApp(page, 'setTradePlayers', 'give', ['Derrick Henry']);
    await page.locator('[data-action="runScout"][data-scout-type="trade"]').click();
    await page.evaluate(async () => {
        const { ensureHtml2Canvas } = await import('/js/shared/ui/scriptLoader.js');
        await ensureHtml2Canvas();
        const draw = window.html2canvas;
        window.html2canvas = (el, options) => draw(el, { ...options, onclone: async (doc) => {
            await options.onclone(doc);
            window.__fonts = [...doc.fonts].filter(f => /Outfit/.test(f.family)).map(f => f.status);
        } });
    });
    const download = page.waitForEvent('download');
    await page.click('#exportTradeBtn');
    await download;
    expect(await page.evaluate(() => [...document.fonts].map(f => f.status)), 'on the page').toContain('loaded');
    const fonts = await page.evaluate(() => window.__fonts);
    expect(fonts, "in html2canvas's copy").toContain('loaded');
    expect(fonts).not.toContain('loading');
    await expectClean(page, state);
});

test('Export Lineup leaves out Next lock and Bench in Sleeper; the page keeps them', async ({ page }) => {
    const { state } = await openLineup(page, false);
    const NOTES = '.lineup-lock-countdown, .lineup-lock-countdown-collapsible, .mls-sleeper-lineup-badge';
    // The fixture has no kickoffs, so the notes go in as the page writes them.
    await page.evaluate(async () => {
        const { sleeperLineupBadgeMarkup } = await import('/js/mls/badges.js');
        const box = document.getElementById('optimalLineupContainer');
        box.insertAdjacentHTML('afterbegin', '<div class="lineup-lock-countdown">Next lock</div><div class="lineup-lock-countdown-collapsible">Next lock</div>');
        box.querySelector('.lineup-slot .mls-row-name-line').insertAdjacentHTML('afterend', sleeperLineupBadgeMarkup(false));
        await new Promise((resolve, reject) => { const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js'; s.onload = resolve; s.onerror = reject; document.head.append(s); });
        const draw = window.html2canvas;
        window.html2canvas = (el, options) => draw(el, { ...options, onclone: async (doc) => { await options.onclone(doc); window.__copy = doc.getElementById(el.id).innerHTML; } });
    });
    const onPage = await page.locator(`#optimalLineupContainer :is(${NOTES})`).count();
    expect(onPage).toBeGreaterThanOrEqual(3);
    const download = page.waitForEvent('download');
    await page.click('#exportBtn');
    await download;
    const copy = await page.evaluate((sel) => { const d = document.createElement('template'); d.innerHTML = window.__copy; return [d.content.querySelectorAll('.lineup-slot').length > 0, d.content.querySelectorAll(sel).length]; }, NOTES);
    expect(copy).toEqual([true, 0]);
    expect(await page.locator(`#optimalLineupContainer :is(${NOTES})`).count()).toBe(onPage);
    await expectClean(page, state);
});
