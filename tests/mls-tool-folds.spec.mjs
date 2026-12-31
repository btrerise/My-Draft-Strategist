// improvements U5: the Matchup Simulator (Lineup), the Trade Finder (Scout) and the SoS card (Roster) are one line until
// you open them, and stay as you left them (js/mls/toolFolds.js).
import { test, expect } from '@playwright/test';
import { openApp, expectClean, showTab, seedMls, loadMlsRankings, callApp, transitionsDone, MOTION } from './helpers.mjs';

const TOOLS = [
    { which: 'sos', tab: 'roster', inside: '#sosFileInput' },
    { which: 'sim', tab: 'lineup', inside: '#run-sim-btn' },
    { which: 'finder', tab: 'scout', inside: '#findTradeTargetsBtn' },
];
const card = (page, which) => page.locator(`[data-tool-fold="${which}"]`);
const toggle = (page, which) => card(page, which).locator('.mls-tool-fold-toggle');
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('mls_tool_folds')));
// The fold and then the slide into view are over (with the site's animations on, as in Safari's run): the page holds still.
async function still(page) {
    await transitionsDone(page);
    await page.evaluate(() => new Promise((done) => {
        let y = -1, same = 0;
        const step = () => { same = window.scrollY === y ? same + 1 : 0; y = window.scrollY; if (same >= 20) done(); else requestAnimationFrame(step); };
        step();
    }));
}
const open = (page) => openApp(page, '/lineup/', { setupFolds: 'default' });

// Playwright's WebKit runs with a wider stand-in for the site's font, which takes the SoS title to a second line.
const oneMoreLine = 20;
test('closed by default, open on tap, and remembered across a reload', async ({ page, browserName }) => {
    const titleRoom = browserName === 'webkit' ? oneMoreLine : 0;
    const state = await open(page);
    await seedMls(page);
    for (const { which, tab, inside } of TOOLS) {
        await showTab(page, tab);
        await expect(toggle(page, which)).toHaveAttribute('aria-expanded', 'false');
        await expect(page.locator(inside)).toBeHidden();
        expect((await card(page, which).boundingBox()).height, `${which} is one line`).toBeLessThan(90);
        await expect(card(page, which).locator('.mls-tool-fold-hint'), 'says what is inside').toBeVisible();
        expect((await toggle(page, which).boundingBox()).height, `${which}: the title, and at most its few words under it`).toBeLessThan(48 + titleRoom);
        await toggle(page, which).click();
        await expect(toggle(page, which)).toHaveAttribute('aria-expanded', 'true');
        await expect(page.locator(inside)).toBeVisible();
        await expect(card(page, which).locator('.mls-tool-fold-hint')).toBeHidden();
    }
    expect(await saved(page)).toEqual({ sos: true, sim: true, finder: true });

    await page.reload();
    await page.waitForLoadState('networkidle');
    for (const { which, tab, inside } of TOOLS) {
        await showTab(page, tab);
        await expect(page.locator(inside)).toBeVisible();
        await toggle(page, which).click();
        await expect(page.locator(inside)).toBeHidden();
    }
    expect(await saved(page)).toBeNull(); // closed is the default, so nothing is kept for it
    await expectClean(page, state);
});

test('the keyboard opens and closes one, and focus stays on its title', async ({ page }) => {
    const state = await open(page);
    await seedMls(page);
    await showTab(page, 'lineup');
    await toggle(page, 'sim').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#run-sim-btn')).toBeVisible();
    await expect(toggle(page, 'sim')).toBeFocused();
    await page.keyboard.press('Space');
    await expect(page.locator('#run-sim-btn')).toBeHidden();
    await expect(toggle(page, 'sim')).toBeFocused();
    await expectClean(page, state);
});

test('each opens with no league yet, and a damaged saved value counts as closed', async ({ page }) => {
    const state = await openApp(page, '/lineup/', { setupFolds: 'default', beforeGoto: (p) => p.addInitScript(() => localStorage.setItem('mls_tool_folds', '[oops')) });
    for (const { which, tab, inside } of TOOLS) {
        await showTab(page, tab);
        await expect(page.locator(inside)).toBeHidden();
        await toggle(page, which).click();
        await expect(page.locator(inside)).toBeVisible();
    }
    expect(await saved(page)).toEqual({ sos: true, sim: true, finder: true });
    await expectClean(page, state);
});

test('once opened, the Simulator runs, the Trade Finder answers and an SoS file loads', async ({ page }) => {
    const state = await open(page);
    await seedMls(page);
    await loadMlsRankings(page);
    await showTab(page, 'lineup');
    await toggle(page, 'sim').click();
    await page.click('#run-sim-btn');
    const result = page.locator('#monte-carlo-results .simulation-card');
    await expect(result).toBeVisible({ timeout: 20000 });
    // Closing and opening again keeps the result.
    await toggle(page, 'sim').click();
    await expect(result).toBeHidden();
    await toggle(page, 'sim').click();
    await expect(result).toBeVisible();

    await showTab(page, 'scout');
    await toggle(page, 'finder').click();
    await page.click('#findTradeTargetsBtn');
    await expect(page.locator('#marketDisconnectOutput')).not.toBeEmpty();

    await showTab(page, 'roster');
    await toggle(page, 'sos').click();
    await page.setInputFiles('#sosFileInput', { name: 'sos.csv', mimeType: 'text/csv', buffer: Buffer.from('Team,QB,RB,WR,TE\nBUF,1,2,3,4\n') });
    await expect(page.locator('#sosStatus')).toContainText('from sos.csv');
    state.errors = state.errors.filter((e) => !/fantasycalc|market/i.test(e)); // market values are offline in the tests
    await expectClean(page, state);
});

test.describe('with animations on', () => {
    test.use(MOTION);
    test('two quick taps end closed, and no transition name is left behind', async ({ page }) => {
        const state = await open(page);
        await seedMls(page);
        await showTab(page, 'lineup');
        await toggle(page, 'sim').scrollIntoViewIfNeeded();
        await toggle(page, 'sim').evaluate((b) => { b.click(); b.click(); });
        await page.waitForFunction(() => !document.documentElement.hasAttribute('data-vt-busy'));
        await expect(toggle(page, 'sim')).toHaveAttribute('aria-expanded', 'false');
        expect(await saved(page)).toBeNull();
        await expect(page.locator('#lineupTab [style*="view-transition"]')).toHaveCount(0);
        await expectClean(page, state);
    });
});

test("on a phone, opening a tool at the foot of its tab brings it into view; one already in view doesn't move the page", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    const state = await open(page);
    await seedMls(page);
    for (const { which, tab, inside } of TOOLS) {
        await showTab(page, tab);
        await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
        await toggle(page, which).click();
        await still(page);
        await expect(page.locator(inside)).toBeInViewport({ ratio: 1 });
        const bar = (await page.locator('.nav-btn:visible').first().boundingBox()).y;
        const main = await page.locator(inside).boundingBox();
        expect(main.y + main.height, `${which} is above the tab bar`).toBeLessThanOrEqual(bar);
        const title = await toggle(page, which).boundingBox();
        expect(title.y, `${which}'s title is below the header`).toBeGreaterThanOrEqual(62);
        // Open again from here: all of it that fits shows already.
        const y = () => page.evaluate(() => window.scrollY);
        const before = await y();
        await toggle(page, which).click();
        await still(page);
        const closed = await y(); // the page is shorter, so it may have moved up
        await toggle(page, which).click();
        await still(page);
        await expect(page.locator(inside)).toBeInViewport({ ratio: 1 });
        expect(await y()).toBeGreaterThanOrEqual(closed);
        expect(await y()).toBeLessThanOrEqual(before);
    }
    await expectClean(page, state);
});

test("the Trade Analyzer's results name the Trade Finder as a link that opens it at Market source", async ({ page }) => {
    const state = await open(page);
    await seedMls(page);
    await showTab(page, 'scout'); // no rankings and no market values: the results say where to get them
    await page.evaluate(async () => { (await import('/js/mls/state.js')).State.tradeSettings.autoMarket = false; });
    await callApp(page, 'setTradePlayers', 'get', ['Bijan Robinson']);
    await callApp(page, 'setTradePlayers', 'give', ["Ja'Marr Chase"]);
    await page.click('#analyzeTradeBtn');
    const link = page.locator('#tradeOutput').getByRole('button', { name: 'Trade Finder' }).first();
    await expect(link).toBeVisible();
    // Its tap area is its own words: 48px of it would cover the lines and links around it.
    expect(await link.evaluate((el) => { const a = getComputedStyle(el, '::after'); return [a.top, a.bottom, a.left, a.right]; })).toEqual(['0px', '0px', '0px', '0px']);
    await expect(page.locator('#fetchMarketValueBtn')).toBeHidden();
    await link.click();
    await expect(page.locator('#fetchMarketValueBtn')).toBeVisible();
    await expect(toggle(page, 'finder')).toBeInViewport();
    await expect(toggle(page, 'finder')).toBeFocused();
    await expect(toggle(page, 'finder')).toHaveAttribute('aria-expanded', 'true');
    await expectClean(page, state);
});
