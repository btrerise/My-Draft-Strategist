// The menu open beside the page on very wide windows (improvements M15, css/base.css THE OPEN MENU BESIDE THE PAGE): open at
// first from 1600px, collapses to the rail, remembered per app; under 1600px nothing changes (tests/nav-rail.spec.mjs).
import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { openApp, expectClean, seedMds, seedMls, showTab, transitionsDone } from './helpers.mjs';

const APPS = [
    { name: 'Draft Strategist', path: '/', tabs: ['setup', 'tracker', 'team', 'board', 'guide', 'settings'], seed: seedMds, key: 'mds_menu_collapsed' },
    { name: 'Lineup Strategist', path: '/lineup/', tabs: ['setup', 'roster', 'lineup', 'scoreboard', 'scout', 'guide', 'settings'], seed: seedMls, key: 'mls_menu_collapsed' },
];

test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop', 'sets its own window size'));

const wide = (page, width = 1600) => page.setViewportSize({ width, height: 900 });
const at = (page) => page.evaluate(() => {
    const r = (s) => document.querySelector(s).getBoundingClientRect();
    return { menu: Math.round(r('.hamburger-menu').right), header: r('.header').left, main: parseFloat(getComputedStyle(document.body).paddingLeft), sideways: document.documentElement.scrollWidth > innerWidth };
});
const BESIDE = { menu: 280, header: 280, main: 280, sideways: false };
const RAIL = { menu: 96, header: 96, main: 96, sideways: false };

for (const app of APPS) {
    test.describe(app.name, () => {
        const menu = (page) => page.locator('.hamburger-menu');
        const rail = (page) => page.locator('.nav-bar .nav-rail-menu');
        const collapse = (page) => page.locator('.close-menu-btn');

        test('open at first: the page sits beside it, every tab switches from it and it stays open', async ({ page }) => {
            await wide(page);
            const state = await openApp(page, app.path);
            await app.seed(page);
            await expect(menu(page)).toBeVisible();
            await expect(rail(page)).toBeHidden();
            await expect(page.locator('.menu-overlay')).toBeHidden();
            const before = await page.evaluate(() => history.length);
            for (const tab of app.tabs) {
                await menu(page).locator(`.nav-btn[data-tab="${tab}"]`).click();
                await transitionsDone(page);
                await expect(page.locator(`#${tab}Tab`)).toHaveClass(/\bactive\b/);
                await expect(menu(page).locator('.nav-btn[aria-current="page"]')).toHaveAttribute('data-tab', tab);
                expect(await at(page), tab).toEqual(BESIDE);
                expect(await page.locator(`#${tab}Tab`).evaluate(t => t.getBoundingClientRect().left), tab).toBeGreaterThanOrEqual(272); // the Board breaks out of its padding
            }
            // Tabs only: the menu adds no history entry of its own.
            expect(await page.evaluate(() => history.length)).toBeLessThanOrEqual(before + app.tabs.length);
            // Escape leaves it alone.
            await page.keyboard.press('Escape');
            await expect(menu(page)).toBeVisible();
            await expectClean(page, state);
        });

        test('the skip link, the first Tab stop, shows over it', async ({ page }) => {
            await wide(page);
            await openApp(page, app.path);
            await page.keyboard.press('Tab');
            const skip = page.locator('.skip-link');
            await expect(skip).toBeFocused();
            await expect.poll(() => skip.evaluate(el => {
                const r = el.getBoundingClientRect();
                return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === el;
            })).toBe(true);
        });

        test('its button collapses it to the rail and opens it again; a reload keeps your choice', async ({ page }) => {
            await wide(page);
            await openApp(page, app.path);
            await expect(rail(page)).toHaveAttribute('aria-expanded', 'true');
            await collapse(page).click();
            await expect.poll(() => at(page)).toEqual(RAIL);
            await expect(menu(page)).toBeHidden();
            await expect(rail(page)).toBeFocused();
            await expect(rail(page)).toHaveAttribute('aria-expanded', 'false');
            expect(await page.evaluate(k => localStorage.getItem(k), app.key)).toBe('1');

            // Collapsed before the first paint, not after the app loads.
            await page.route(/\/js\/m[dl]s\/main\.js$/, (r) => r.abort());
            await page.goto(app.path, { waitUntil: 'commit' });
            await expect(page.locator('.nav-bar')).toBeAttached();
            expect((await at(page)).main).toBe(96);
            await page.unroute(/\/js\/m[dl]s\/main\.js$/);
            await page.reload();
            await page.waitForLoadState('networkidle');
            expect(await at(page)).toEqual(RAIL);

            await rail(page).focus();
            await page.keyboard.press('Enter');
            await expect.poll(() => at(page)).toEqual(BESIDE);
            await expect(collapse(page)).toBeFocused();
            expect(await page.evaluate(k => localStorage.getItem(k), app.key)).toBe(null);
        });

        test('1599px keeps the rail and the drawer over the page; crossing 1600px with the drawer open closes it', async ({ page }) => {
            await wide(page, 1599);
            await openApp(page, app.path);
            expect(await at(page)).toEqual(RAIL);
            await expect(menu(page)).toBeHidden();
            await rail(page).click();
            await expect(page.locator('.menu-overlay')).toBeVisible();
            await wide(page);
            await expect(page.locator('.menu-overlay')).toBeHidden();
            await expect.poll(() => at(page)).toEqual(BESIDE);
            await expect.poll(() => page.evaluate(() => !!history.state?.menu)).toBe(false);
            await wide(page, 1599);
            await expect.poll(() => at(page)).toEqual(RAIL);
            await expect(rail(page)).toHaveAttribute('aria-expanded', 'false');
        });

        test('Report a bug is one row that opens the form', async ({ page }) => {
            await wide(page);
            await openApp(page, app.path);
            const row = menu(page).locator('.feedback-row'), message = menu(page).locator('.feedback-form textarea');
            await expect(message).toBeHidden();
            await row.click();
            await expect(message).toBeFocused();
            await expect(message).toBeInViewport();
            await expect(row).toHaveAttribute('aria-expanded', 'true');
            await row.click();
            await expect(message).toBeHidden();
        });

        test('dialogs centre on the page beside it; Reduce Motion moves nothing', async ({ page }) => {
            await page.emulateMedia({ reducedMotion: 'reduce' });
            await wide(page);
            await openApp(page, app.path);
            const inset = await page.evaluate(() => {
                const o = document.createElement('div'); o.className = 'mds-modal-overlay'; document.body.append(o);
                const p = getComputedStyle(o).paddingLeft; o.remove(); return p;
            });
            expect(inset).toBe('304px'); // 1.5rem + the menu
            await collapse(page).click();
            expect(await at(page)).toEqual(RAIL);
        });
    });
}

test('Lineup Strategist: the menu gives way to All leagues while the window is too narrow for both', async ({ page }) => {
    const league = JSON.parse(readFileSync(new URL('./fixtures/sleeper/league.json', import.meta.url), 'utf8'));
    await wide(page);
    await openApp(page, '/lineup/');
    await seedMls(page);
    await page.route(/sleeper\.app\/v1\/league\/1000000000000000002$/, (r) => r.fulfill({ json: { ...league, league_id: '1000000000000000002', name: 'League 2' } }));
    await page.fill('#sleeperLeagueId', '1000000000000000002');
    await page.click('#mainSyncBtn');
    await expect(page.locator('#headerLeagueSelect option[value="1000000000000000002"]')).toBeAttached();
    await showTab(page, 'roster');
    const columns = () => page.locator('#rosterTab').evaluate(t => getComputedStyle(t).display === 'grid' ? 2 : 1);
    const saved = () => page.evaluate(() => localStorage.getItem('mls_menu_collapsed'));
    const panel = page.locator('#leaguePanel'), all = page.locator('#allLeaguesBtn');

    // Open: the menu goes to the rail, two columns stay, and nothing is saved. Closed: the menu is back.
    await all.click();
    await expect.poll(() => at(page)).toEqual(RAIL);
    expect([await columns(), await saved()]).toEqual([2, null]);
    await all.click();
    await expect.poll(() => at(page)).toEqual(BESIDE);
    // The Dashboard has no panel, so the menu is there, and gives way again on the next tab.
    await all.click();
    await showTab(page, 'setup');
    await expect.poll(() => at(page)).toEqual(BESIDE);
    await showTab(page, 'roster');
    await expect.poll(() => at(page)).toEqual(RAIL);
    // From the keyboard, focus stays on the tab you chose as the two swap.
    await page.locator('.nav-bar .nav-btn[data-tab="setup"]').focus();
    await page.keyboard.press('Enter');
    await expect.poll(() => at(page)).toEqual(BESIDE);
    await expect(page.locator('.hamburger-menu .nav-btn[data-tab="setup"]')).toBeFocused();
    await page.locator('.hamburger-menu .nav-btn[data-tab="roster"]').focus();
    await page.keyboard.press('Enter');
    await expect.poll(() => at(page)).toEqual(RAIL);
    await expect(page.locator('.nav-bar .nav-btn[data-tab="roster"]')).toBeFocused();
    // Opening the menu yourself closes All leagues instead.
    await page.locator('.nav-rail-menu').click();
    await expect.poll(() => at(page)).toEqual(BESIDE);
    await expect(panel).not.toHaveClass(/is-open/);
    await expect(page.locator('.close-menu-btn')).toBeFocused();
    expect(await saved()).toBe(null);
    // Room for both.
    await page.setViewportSize({ width: 1784, height: 900 });
    await all.click();
    await expect(panel).toHaveClass(/is-open/);
    expect(await at(page)).toEqual(BESIDE);
    expect(await columns()).toBe(2);
    // Escape in the bug report leaves All leagues open; on a tab in the menu it closes it, as on the rail.
    await page.locator('.feedback-row').click();
    await page.keyboard.press('Escape');
    await expect(panel).toHaveClass(/is-open/);
    await page.locator('.hamburger-menu .nav-btn[data-tab="roster"]').focus();
    await page.keyboard.press('Escape');
    await expect(panel).not.toHaveClass(/is-open/);
    await all.click();
    // A menu you collapsed stays collapsed after the panel.
    await wide(page);
    await expect.poll(() => at(page)).toEqual(RAIL);
    await all.click();
    await page.locator('.close-menu-btn').click();
    await all.click();
    await all.click();
    await expect.poll(() => at(page)).toEqual(RAIL);
    expect(await saved()).toBe('1');
});

for (const path of ['/', '/lineup/', '/t-score/']) {
    test(`${path} at 375px: Report a bug is one row in the menu that opens the form`, async ({ page }) => {
        await page.setViewportSize({ width: 375, height: 700 });
        const state = await openApp(page, path);
        await page.locator('.header .hamburger-btn').click();
        const row = page.locator('.feedback-row'), form = page.locator('#feedbackForm');
        await expect(form).toBeHidden();
        // Every row in the site's font, buttons and links alike.
        expect(await page.locator('.hamburger-menu .nav-btn').evaluateAll(l => [...new Set(l.map(e => getComputedStyle(e).fontFamily))])).toEqual([expect.stringMatching(/^"?Outfit/)]);
        await row.click();
        await expect(form.locator('textarea')).toBeVisible();
        await expect(form.locator('textarea')).toBeInViewport();
        await expect(form.locator('form')).toHaveAttribute('action', /formspree/);
        await row.click();
        await expect(form).toBeHidden();
        await expectClean(page, state);
    });
}
