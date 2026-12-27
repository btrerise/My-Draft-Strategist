// Improvements F42: six small gaps found on the live pages. Scrollbars are on here (Playwright hides them by default),
// as in a computer's browser, where three of the six showed.
import { test, expect } from '@playwright/test';
import { openApp, expectClean, loadMlsRankings, seedMls, showTab, stubInSeasonSheets } from './helpers.mjs';
import { chromiumLaunchOptions } from './browser.mjs';

test.use({ launchOptions: { ...chromiumLaunchOptions(), ignoreDefaultArgs: ['--hide-scrollbars'] } }); // no effect in WebKit

const createManual = async (page, name) => {
    await showTab(page, 'setup');
    await page.fill('#newLeagueName', name);
    await page.getByRole('button', { name: 'Create manual' }).click();
    await expect(page.locator('#headerLeagueSelect option:checked')).toHaveText(name);
};

test('Optimize says why it can\'t run: no league, then a league with no players', async ({ page }) => {
    const state = await openApp(page, '/lineup/', { scrollbars: true });
    await showTab(page, 'lineup');
    const optimize = page.locator('#lineupTab [data-action="optimizeLineup"]');
    await expect(page.getByText('Please add or select a league first.')).toHaveCount(0); // opening the tab says nothing
    await optimize.click();
    await expect(page.getByText('Please add or select a league first.')).toBeVisible();

    await createManual(page, 'Empty League');
    await showTab(page, 'lineup');
    await optimize.click();
    await expect(page.getByText('This league has no players yet. Add them on the Dashboard.')).toBeVisible();
    await expectClean(page, state);
});

test('the welcome lists tick the steps Setup progress counts as done', async ({ page }) => {
    const state = await openApp(page, '/lineup/', { scrollbars: true });
    await showTab(page, 'roster');
    const roster = page.locator('#rosterList .welcome-step');
    await expect(roster).toHaveCount(3);
    await expect(roster.filter({ hasText: 'Done:' })).toHaveCount(0);
    await expect(roster.nth(0)).toContainText('Sync or create a league');

    await createManual(page, 'Empty League');
    await showTab(page, 'roster');
    await expect(roster.nth(0)).toContainText('Done:');
    await expect(roster.nth(1)).not.toContainText('Done:');

    await loadMlsRankings(page); // on the Roster tab: the list updates in place
    await expect(roster.nth(1)).toContainText('Done:');
    await expect(roster.nth(2)).not.toContainText('Done:');

    await showTab(page, 'lineup');
    const lineup = page.locator('#optimalLineupContainer .welcome-step');
    await expect(lineup.filter({ hasText: 'Done:' })).toHaveCount(2);

    // Deleting a set unticks its step, on the tab that's open.
    const weeklyCard = page.locator('#weeklyRankingsCard');
    if (!await page.locator('#weeklyDeleteSetBtn').isVisible()) await weeklyCard.locator('[aria-controls="weeklyRankingsBody"]').first().click();
    await page.click('#weeklyDeleteSetBtn');
    await page.getByRole('button', { name: 'Delete set' }).click();
    await expect(lineup.nth(1)).not.toContainText('Done:');
    await showTab(page, 'roster');
    if (!await page.locator('#rosDeleteSetBtn').isVisible()) await page.locator('#rosRankingsCard [aria-controls="rosRankingsBody"]').first().click();
    await page.click('#rosDeleteSetBtn');
    await page.getByRole('button', { name: 'Delete set' }).click();
    await expect(roster.nth(1)).not.toContainText('Done:');
    await expectClean(page, state);
});

test('slot boxes show their whole number, in both apps', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    for (const [path, tab, box] of [['/lineup/', 'setup', '#reqQB'], ['/', 'setup', '#limitBENCH']]) {
        const state = await openApp(page, path, { scrollbars: true });
        await showTab(page, tab);
        const input = page.locator(box);
        await expect(input).toBeVisible();
        const { room, appearance } = await input.evaluate((el) => {
            const s = getComputedStyle(el);
            return { room: el.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight), appearance: s.appearance };
        });
        expect(room, `${path} ${box}`).toBeGreaterThan(36); // two digits are about 20px
        expect(appearance).toBe('textfield'); // no up/down arrows taking that room
        await input.fill('9');
        await input.press('ArrowUp');
        await expect(input).toHaveValue('10');
        await expectClean(page, state);
    }
});

test('New set name keeps its distance from the drop-down above it', async ({ page }) => {
    const state = await openApp(page, '/lineup/', { scrollbars: true });
    await seedMls(page);
    for (const [tab, type] of [['roster', 'ros'], ['lineup', 'weekly']]) {
        await showTab(page, tab);
        const select = page.locator(`#${type}RankingSetSelect`);
        if (!await select.isVisible()) await page.locator(`#${type}RankingsCard [aria-controls="${type}RankingsBody"]`).first().click();
        await select.selectOption('__new__');
        const [above, label] = [await select.boundingBox(), await page.locator(`label[for="${type}NewSetName"]`).boundingBox()];
        expect(label.y - (above.y + above.height), type).toBeGreaterThanOrEqual(12);
    }
    await expectClean(page, state);
});

test('the header stays put between a tab that scrolls and one that doesn\'t', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 1100 });
    const state = await openApp(page, '/lineup/', { scrollbars: true });
    await seedMls(page);
    const picker = page.locator('#headerLeagueSelect');
    const at = async (tab) => {
        await showTab(page, tab);
        const scrolls = await page.evaluate(() => document.documentElement.scrollHeight > innerHeight);
        return { scrolls, x: (await picker.boundingBox()).x };
    };
    const long = await at('guide');
    const short = await at('scoreboard');
    expect([long.scrolls, short.scrolls]).toEqual([true, false]);
    expect(short.x).toBe(long.x);
    await expectClean(page, state);
});

test('T-Score\'s tabs: no scrollbar, and a fade until the last one is in view', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    // With Reduce Motion the strip jumps to a tapped tab. A glide still under way would carry it off the end again, below.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const state = await openApp(page, '/t-score/', { scrollbars: true, beforeGoto: (p) => stubInSeasonSheets(p) });
    const strip = page.locator('.tscore-nav-wrapper');
    const fade = () => strip.evaluate((el) => getComputedStyle(el, '::after').opacity);
    expect(await strip.evaluate((el) => el.offsetHeight - el.clientHeight)).toBeLessThanOrEqual(1); // its border only
    await expect.poll(fade).toBe('1');
    // The fade never takes a tap from the tab under it.
    await page.locator('.tscore-nav-btn[data-tab="top50Tab"]').click();
    await expect(page.locator('#top50Tab')).toHaveClass(/\bactive\b/);
    await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
    await strip.evaluate((el) => { el.scrollLeft = el.scrollWidth; });
    await expect.poll(fade).toBe('0');

    await page.setViewportSize({ width: 1280, height: 900 }); // every tab fits
    await expect.poll(fade).toBe('0');
    await expectClean(page, state);
});

test('T-Score: a link to a later tab, and Back, bring its button into view', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    const state = await openApp(page, '/t-score/#sleepersTab', { scrollbars: true, beforeGoto: (p) => stubInSeasonSheets(p) });
    const btn = (tab) => page.locator(`.tscore-nav-btn[data-tab="${tab}"]`);
    await expect(page.locator('#sleepersTab')).toHaveClass(/\bactive\b/);
    await expect(btn('sleepersTab')).toBeInViewport({ ratio: 1 });

    await btn('inSeasonTab').click();
    await expect(btn('sleepersTab')).not.toBeInViewport({ ratio: 1 });
    await page.goBack();
    await expect(page.locator('#sleepersTab')).toHaveClass(/\bactive\b/);
    await expect(btn('sleepersTab')).toBeInViewport({ ratio: 1 });

    // A tab that's only partly in view comes fully into view when tapped.
    await btn('sleepersTab').evaluate((el) => { el.parentElement.scrollLeft = 0; });
    await btn('top50Tab').click({ position: { x: 5, y: 10 } });
    await expect(btn('top50Tab')).toBeInViewport({ ratio: 1 });
    await expectClean(page, state);
});

test('T-Score: a mouse wheel over the tabs scrolls them sideways, then the page', async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'a phone has no wheel, and Playwright\'s mobile WebKit can\'t send one');
    await page.setViewportSize({ width: 600, height: 800 });
    const state = await openApp(page, '/t-score/', { scrollbars: true, beforeGoto: (p) => stubInSeasonSheets(p) });
    const strip = page.locator('.tscore-nav-wrapper');
    await strip.hover();
    await page.mouse.wheel(0, 2000);
    await expect.poll(() => strip.evaluate((el) => el.scrollLeft + el.clientWidth >= el.scrollWidth - 1)).toBe(true);
    expect(await page.evaluate(() => scrollY)).toBe(0);
    await page.mouse.wheel(0, 200);
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
    await expectClean(page, state);
});
