// Hidden tabs keep their layout (`content-visibility: hidden`, css/base.css, improvements S43), so coming back to one is
// quick. They still have to be as gone as `display: none` made them: not seen, not focused, not in the accessibility tree,
// taking no room, and not taken for the tab on screen by code that looks at an element's size (js/shared/ui/hiddenTabs.js).
import { test, expect } from '@playwright/test';
import { openApp, callApp, seedMds, seedMls, loadMlsRankings, showTab, MDS_TABS, MLS_TABS, MOTION } from './helpers.mjs';

const APPS = [
    { name: 'Draft Strategist', path: '/', tabs: MDS_TABS, seed: seedMds, tab: 'tracker', control: '#trackerTab .btn-mine' },
    { name: 'Lineup Strategist', path: '/lineup/', tabs: MLS_TABS, seed: async (page) => { await seedMls(page); await loadMlsRankings(page); }, tab: 'setup', control: '#leagueCards .mls-lc-card button' },
];

for (const app of APPS) {
    test(`${app.name}: a hidden tab keeps its layout but is out of reach`, async ({ page }) => {
        await openApp(page, app.path);
        await app.seed(page);
        await showTab(page, app.tab);
        const control = page.locator(app.control).first();
        await expect(control).toBeVisible();
        const handle = await control.elementHandle();
        await control.focus();
        await showTab(page, 'guide');

        await expect(control).toBeHidden();
        const seen = await handle.evaluate(async (el, tab) => {
            const { isShown } = await import('/js/shared/ui/hiddenTabs.js');
            await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
            const before = document.activeElement === el;
            el.focus();
            return {
                connected: el.isConnected, keepsSize: el.getClientRects().length > 0, shown: isShown(el), focusKept: before,
                focused: document.activeElement === el, room: document.getElementById(`${tab}Tab`).getBoundingClientRect().height,
            };
        }, app.tab);
        expect(seen).toEqual({ connected: true, keepsSize: true, shown: false, focusKept: false, focused: false, room: 0 });

        // What a screen reader is given: nothing from the hidden tab.
        const cdp = await page.context().newCDPSession(page);
        const { nodes } = await cdp.send('Accessibility.getFullAXTree');
        const ids = await page.evaluate(() => document.querySelectorAll('.tab-content:not(.active) button').length);
        expect(ids).toBeGreaterThan(5);
        const buttons = nodes.filter(n => !n.ignored && n.role?.value === 'button').length;
        const onPage = await page.evaluate(() => [...document.querySelectorAll('button, summary, [role="button"]')].filter(b => b.checkVisibility({ visibilityProperty: true })).length);
        expect(buttons).toBeLessThanOrEqual(onPage);

        // Back on it, everything is where it was.
        await showTab(page, app.tab);
        await expect(page.locator(app.control).first()).toBeVisible();
    });

    test(`${app.name}: only the open tab shows, and the others take no room`, async ({ page }) => {
        await openApp(page, app.path);
        await app.seed(page);
        for (const tab of app.tabs) {
            await showTab(page, tab);
            const shown = await page.evaluate(() => [...document.querySelectorAll('.tab-content')].filter(t => t.getBoundingClientRect().height > 0).map(t => t.id));
            expect(shown).toEqual([`${tab}Tab`]);
        }
    });
}

test('Tab never stops in a hidden tab', async ({ page }) => {
    await openApp(page, '/lineup/');
    await seedMls(page);
    await showTab(page, 'roster');
    for (let i = 0; i < 40; i++) {
        await page.keyboard.press('Tab');
        expect(await page.evaluate(() => !!document.activeElement.closest('.tab-content:not(.active)'))).toBe(false);
    }
});

test.describe('with motion', () => {
    test.use(MOTION);
    for (const [name, path] of [['Draft Strategist', '/'], ['Lineup Strategist', '/lineup/']]) {
        test(`${name}: a switch changed while its tab was hidden doesn't slide when the tab opens`, async ({ page }) => {
            await openApp(page, path);
            await showTab(page, 'settings');
            await showTab(page, 'setup');
            const changed = await page.evaluate(() => {
                const boxes = [...document.querySelectorAll('#settingsTab .toggle-switch')].map(s => (s.matches('input') ? s : s.querySelector('input'))).filter(Boolean);
                boxes.forEach(b => { b.checked = !b.checked; });
                return boxes.length;
            });
            expect(changed).toBeGreaterThan(0);
            await callApp(page, 'showTab', 'settings');
            const playing = await page.evaluate(() => new Promise(r => requestAnimationFrame(() => r(document.getAnimations()
                .filter(a => a instanceof CSSTransition && a.effect.target.closest('#settingsTab')).length))));
            expect(playing).toBe(0);
        });
    }
});
