// "I'm competing this year" in more places (improvements S53): a Dashboard card's Edit mode, the Settings page, and a link
// in the Roster tab's power strip. One setting (league.powerCompeting); each place follows the others without a reload.
import { test, expect } from '@playwright/test';
import { openApp, expectClean, seedMls, showTab, callApp, RANKINGS_CSV } from './helpers.mjs';

async function patch(page, changes) {
    await page.evaluate(async (changes) => {
        const { State } = await import('/js/mls/state.js');
        const main = await import('/js/mls/main.js');
        Object.assign(State.leagues[0], changes);
        localStorage.setItem('mls_leagues', JSON.stringify(State.leagues));
        main.renderLeagueCards();
    }, changes);
}
const stored = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('mls_leagues'))[0].powerCompeting);
const card = (page) => page.locator('#leagueCards > .mls-lc-card').first();

test.describe('Competing / Rebuilding switch placement', () => {
    test('Edit mode on the card flips it; the badge follows; none for redraft', async ({ page }) => {
        const state = await openApp(page, '/lineup/');
        await seedMls(page);
        await patch(page, { leagueType: 'redraft' });
        await page.locator('[data-action="toggleLeagueReorder"]').first().click();
        await expect(card(page).locator('.mls-lc-paid').first()).toBeVisible();
        await expect(card(page).locator('.mls-lc-competing')).toHaveCount(0);
        await patch(page, { leagueType: 'dynasty', powerCompeting: false });
        const btn = card(page).locator('.mls-lc-competing');
        await expect(btn).toHaveAttribute('aria-pressed', 'false');
        await btn.click();
        await expect(card(page).locator('.mls-lc-competing')).toHaveAttribute('aria-pressed', 'true');
        await expect(card(page).locator('.mls-direction-badge')).toHaveText('Competing');
        expect(await stored(page)).toBe(true);
        await expectClean(page, state);
    });

    test('Settings page: a fold, one switch per dynasty or keeper league; empty note for redraft; Roster tab follows', async ({ page }) => {
        const state = await openApp(page, '/lineup/');
        await seedMls(page);
        await patch(page, { leagueType: 'redraft' });
        await showTab(page, 'settings');
        await page.locator('.competing-settings > summary').click();
        await expect(page.locator('#competingSettingsList .toggle-switch')).toHaveCount(0);
        await expect(page.locator('#competingSettingsNone')).toBeVisible();
        await patch(page, { leagueType: 'dynasty', powerCompeting: false });
        await expect(page.locator('#competingSettingsNone')).toBeHidden();
        const sw = page.locator('#competingSettingsList .toggle-switch');
        await expect(sw).toHaveCount(1);
        await expect(sw).not.toBeChecked();
        await sw.check();
        expect(await stored(page)).toBe(true);
        await expect(sw).toBeFocused();
        await showTab(page, 'roster');
        await expect(page.locator('#powerCompeting')).toBeChecked();
        await expectClean(page, state);
    });

    test('Roster tab: its switch updates the Settings list; the strip link jumps to the switch', async ({ page }) => {
        const state = await openApp(page, '/lineup/');
        await seedMls(page);
        await patch(page, { leagueType: 'dynasty', powerCompeting: false });
        // The strip needs your rankings: upload the fixture set to this league's ROS slot.
        await showTab(page, 'roster');
        const toggle = page.locator('#rosRankingsCard .rankings-card-toggle');
        if (await toggle.getAttribute('aria-expanded') !== 'true') await toggle.click();
        await page.locator('#rosRankingSetSelect').selectOption('__new__');
        await page.fill('#rosNewSetName', 'Mine');
        await page.setInputFiles('#rosFileInput', { name: 'rankings.csv', mimeType: 'text/csv', buffer: Buffer.from(RANKINGS_CSV) });
        await expect(page.locator('#rankingsPreviewOverlay')).toBeVisible();
        await callApp(page, 'confirmRankingsPreview');
        await expect(page.locator('#rankingsPreviewOverlay')).toBeHidden();
        const plan = page.locator('#rosterPowerStrip .mls-direction-badge');
        await expect(plan).toHaveText('Rebuilding');
        await plan.click();
        await expect(page.locator('#powerCompeting')).toBeFocused();
        await page.locator('#powerCompeting').check();
        await expect(plan).toHaveText('Competing');
        await showTab(page, 'settings');
        await page.locator('.competing-settings > summary').click();
        await expect(page.locator('#competingSettingsList .toggle-switch')).toBeChecked();
        await expectClean(page, state);
    });
});

test('Settings page: Paid Leagues fold, one switch per Sleeper league, same setting as Edit mode', async ({ page }) => {
    const state = await openApp(page, '/lineup/');
    await seedMls(page);
    await showTab(page, 'settings');
    await page.locator('.paid-settings > summary').click();
    const sw = page.locator('#paidSettingsList .toggle-switch');
    await expect(sw).toHaveCount(1);
    await expect(sw).not.toBeChecked();
    await sw.check();
    await expect(sw).toBeFocused();
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('mls_leagues'))[0].paid)).toBe(true);
    await expect(card(page).locator('.mls-lc-name .badge')).toHaveCount(1);
    await sw.uncheck();
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('mls_leagues'))[0].paid)).toBeFalsy();
    await expectClean(page, state);
});
