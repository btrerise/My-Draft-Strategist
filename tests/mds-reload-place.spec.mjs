// Reloading Draft Strategist keeps your place in the page (improvements F57, as W7 did for Lineup Strategist). Safari left a
// reloaded page at the top, on every tab. So this mostly matters in the WebKit run (webkit.config.mjs); Chrome puts the
// page back by itself once it has loaded.
import { test, expect } from '@playwright/test';
import { openApp, confirmMdsPreview, expectClean, seedMds, showTab } from './helpers.mjs';

const scrollY = (page) => page.evaluate(() => Math.round(window.scrollY));

for (const tab of ['setup', 'tracker', 'team', 'board', 'guide', 'settings']) {
    test(`reloading keeps your place on the ${tab} tab; a fresh visit starts at the top`, async ({ page }) => {
        const state = await openApp(page, '/');
        await seedMds(page);
        await showTab(page, tab);
        await page.waitForLoadState('networkidle');
        const before = await page.evaluate(() => {
            window.scrollTo({ top: Math.min(600, document.documentElement.scrollHeight - innerHeight), behavior: 'instant' });
            return Math.round(window.scrollY);
        });
        test.skip(before < 50, 'nothing to scroll at this width');
        await page.reload();
        await page.waitForLoadState('networkidle');
        await expect(page.locator(`#${tab}Tab`)).toHaveClass(/\bactive\b/);
        // Chrome's own restore can land a card's fade-in or two (8 to 22px) off.
        await expect.poll(async () => Math.abs(await scrollY(page) - before)).toBeLessThanOrEqual(30);
        // Another visit in the same browser tab, by a link: the top.
        await page.goto('/t-score/');
        await page.goto(`/#${tab}`);
        await page.waitForLoadState('networkidle');
        await expect(page.locator(`#${tab}Tab`)).toHaveClass(/\bactive\b/);
        expect(await scrollY(page)).toBe(0);
        await expectClean(page, state);
    });
}

test('the place is kept when the page goes to the background, too', async ({ page }) => {
    const state = await openApp(page, '/');
    await seedMds(page);
    await page.evaluate(() => {
        window.scrollTo({ top: 400, behavior: 'instant' });
        Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
        document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(await page.evaluate(() => JSON.parse(sessionStorage.getItem('mds_reload_spot')))).toMatchObject({ tab: 'tracker', y: 400 });
    await expectClean(page, state);
});

const picked = (page) => page.locator('#trackerTab .pos-filter[aria-pressed="true"]').evaluateAll(els => els.map(e => e.dataset.pos));

test("the Tracker's position filter comes back on a reload, not on a fresh visit or after a Hard Reset", async ({ page }) => {
    const state = await openApp(page, '/');
    await seedMds(page);
    for (const pos of ['RB', 'WR']) await page.locator(`#trackerTab .pos-filter[data-pos="${pos}"]`).click();
    // textContent: a card that was just drawn, or is off screen, has an empty innerText (content-visibility in css/mds.css).
    const names = () => page.locator('#trackerTab .player-card').evaluateAll(els => els.map(e => { const c = e.cloneNode(true); c.querySelector('.one-tip')?.remove(); return c.textContent.replace(/\s+/g, ' ').trim(); }));
    const before = await names();
    expect(before[0]).toContain('Saquon Barkley');
    await page.reload();
    await expect.poll(() => picked(page)).toEqual(['RB', 'WR']);
    expect(await names()).toEqual(before);
    // From another tab, too
    await showTab(page, 'board');
    await page.reload();
    await showTab(page, 'tracker');
    expect(await picked(page)).toEqual(['RB', 'WR']);
    await page.goto('/t-score/');
    await page.goto('/#tracker');
    await expect.poll(() => picked(page)).toEqual(['ALL']);

    await page.locator('#trackerTab .pos-filter[data-pos="TE"]').click();
    await showTab(page, 'settings');
    await page.locator('[data-action="hardReset"]').click();
    await Promise.all([page.waitForEvent('load'), page.getByRole('button', { name: 'Delete Everything' }).click()]);
    await showTab(page, 'setup');
    await seedMds(page);
    expect(await picked(page)).toEqual(['ALL']);
    await expectClean(page, state);
});

// The Tracker's cards off screen take a stand-in height until they've been seen (css/mds.css, content-visibility), and a reload
// forgets the real ones: deep in a long list the same scroll offset is another player. `manual`: the browser puts
// nothing back, as in Safari.
for (const restoration of ['auto', 'manual']) {
    test(`deep in a long Tracker a reload comes back to the same player (scroll restoration ${restoration})`, async ({ page }, info) => {
        const state = await openApp(page, '/');
        await page.evaluate((r) => { history.scrollRestoration = r; }, restoration);
        const rows = Array.from({ length: 300 }, (_, i) => `${i + 1},Player ${String.fromCharCode(65 + i % 26)}${String.fromCharCode(97 + Math.floor(i / 26))}son,${['WR', 'RB', 'QB', 'TE'][i % 4]},CIN,${1 + Math.floor(i / 12)},10`);
        await page.fill('#csvPasteArea', ['Rank,Player,Pos,Team,Tier,Bye', ...rows].join('\n'));
        await page.getByRole('button', { name: 'Process Pasted Data' }).click();
        await confirmMdsPreview(page);
        await showTab(page, 'tracker');
        // Opened cards are taller, and close on a reload (computers show the details always).
        if (info.project.name === 'phone') for (let i = 0; i < 6; i++) await page.locator('#playerPool .btn-expand').nth(i).click();
        // Down the list a screen at a time, so the cards passed get their real heights.
        await page.evaluate(async () => {
            for (let y = 0; y < 14000; y += 500) {
                window.scrollTo({ top: y, behavior: 'instant' });
                await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
            }
        });
        const topCard = () => page.evaluate(() => {
            const line = document.querySelector('.header').getBoundingClientRect().bottom;
            const card = [...document.querySelectorAll('#playerPool .player-card')].find(c => c.getBoundingClientRect().top >= line);
            return { rank: Number(card?.innerText.match(/\d+/)[0]), top: Math.round(card?.getBoundingClientRect().top) };
        });
        const before = await topCard();
        expect(before.rank).toBeGreaterThan(80);
        await page.reload();
        await expect.poll(async () => { const now = await topCard(); return now.rank === before.rank ? Math.abs(now.top - before.top) : `${now.rank}, was ${before.rank}`; }).toBeLessThanOrEqual(30);
        await expectClean(page, state);
    });
}
