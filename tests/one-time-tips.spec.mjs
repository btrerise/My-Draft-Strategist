// The one-time tips (improvements U3c and U2c, js/shared/ui/tips.js), in both apps. Every other spec has them hidden
// (helpers.mjs). seedMds taps Pick and Taken and leaves the Tracker open, so its own tip is done with by then.
import { test, expect } from '@playwright/test';
import { openApp, expectClean, showTab, seedMds, seedMls, loadMlsRankings, callApp, openForms, confirmMdsPreview, RANKINGS_CSV } from './helpers.mjs';

const nameTip = (page) => page.getByRole('button', { name: /^Tap a name for his stats/ });
const anyTip = (page) => page.locator('.one-tip');
const box = (page, id) => page.locator(`.one-tip-box[data-tip="${id}"]`);
const APPS = {
    mds: { path: '/', tab: 'tracker', other: 'team', seed: seedMds, key: 'mds_tips_seen', row: '#playerPool .player-card' },
    mls: { path: '/lineup/', tab: 'lineup', other: 'roster', seed: seedMls, key: 'mls_tips_seen', row: '#optimalLineupContainer .lineup-slot' },
};
const seen = (page, key) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);
const setSeen = (page, key, ids) => page.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [key, ids]);
// Rankings loaded, nothing tapped yet.
async function loadMds(page) {
    await openForms(page);
    await page.fill('#csvPasteArea', RANKINGS_CSV);
    await page.getByRole('button', { name: 'Process pasted data' }).click();
    await confirmMdsPreview(page);
}
async function loadMls(page) {
    await seedMls(page);
    await loadMlsRankings(page);
}
// Straight under what it's about, on the screen, both buttons big enough, and nothing covered.
async function expectPlaced(page, tip, point) {
    const [t, p] = [await tip.boundingBox(), await point.boundingBox()];
    expect(t.y).toBeGreaterThanOrEqual(p.y + p.height);
    expect(t.x).toBeGreaterThanOrEqual(0);
    expect(t.x + t.width).toBeLessThanOrEqual(page.viewportSize().width);
    const arrow = await tip.locator('.one-tip-arrow').boundingBox();
    expect(Math.abs(arrow.x + arrow.width / 2 - (p.x + p.width / 2))).toBeLessThan(14);
    for (const b of await tip.getByRole('button').all()) expect((await b.boundingBox()).height).toBeGreaterThanOrEqual(44);
}

for (const [app, { path, tab, other, seed, key, row }] of Object.entries(APPS)) {
    test.describe(`${app}: the name tip`, () => {
        const start = async (page) => {
            const state = await openApp(page, path, { tips: true });
            await expect(anyTip(page)).toHaveCount(0); // no players yet
            await seed(page);
            await setSeen(page, key, ['known']); // someone who had the app before the other tips came
            await page.reload();
            await showTab(page, tab);
            return state;
        };

        test('under the first name; a tap on it puts it away for good', async ({ page }) => {
            const state = await start(page);
            await expect(nameTip(page)).toHaveCount(1);
            const first = page.locator(row).first();
            // Again if a redraw (the week's numbers coming in) took the row away between the two.
            await expect(async () => {
                const [name, tip] = [await first.locator('.player-name-btn').boundingBox(), await first.locator('.one-tip').boundingBox()];
                expect(tip.y).toBeGreaterThanOrEqual(name.y + name.height);
                expect(tip.height).toBeGreaterThanOrEqual(44);
            }).toPass({ timeout: 5000 });
            await nameTip(page).click();
            await expect(anyTip(page)).toHaveCount(0);
            await expect(page.locator('.sheet-host')).toHaveCount(0); // the tip, not the name behind it
            expect(await seen(page, key)).toEqual(['known', 'names']);
            await page.reload();
            await showTab(page, tab);
            await expect(page.locator(row).first()).toBeVisible();
            await expect(anyTip(page)).toHaveCount(0);
            await expectClean(page, state);
        });

        test('opening a card puts it away too; by keyboard the focus goes to the name', async ({ page }) => {
            const state = await start(page);
            await page.locator(`${row} .player-name-btn`).nth(1).click();
            await expect(page.locator('.pcard')).toBeVisible();
            await expect(anyTip(page)).toHaveCount(0);
            expect(await seen(page, key)).toEqual(['known', 'names']);
            await setSeen(page, key, ['known']);
            await page.reload();
            await showTab(page, tab);
            await nameTip(page).focus();
            await page.keyboard.press('Enter');
            await expect(anyTip(page)).toHaveCount(0);
            await expect(page.locator(`${row} .player-name-btn`).first()).toBeFocused();
            await expectClean(page, state);
        });
    });

    test(`${app}: someone who already had data gets only the name tip`, async ({ page }) => {
        await openApp(page, path, { tips: true });
        expect(await seen(page, key)).toEqual(['new']);
        await (app === 'mds' ? loadMds : loadMls)(page);
        await page.evaluate((k) => localStorage.removeItem(k), key); // as it was before the tips came
        await page.reload();
        expect(await seen(page, key)).toEqual(['known']);
        await showTab(page, tab);
        await expect(nameTip(page)).toBeVisible();
        await expect(page.locator('.one-tip-box')).toHaveCount(0);
    });

    test(`${app}: Turn off tips, then Show again in Settings`, async ({ page }) => {
        const state = await openApp(page, path, { tips: true });
        await (app === 'mds' ? loadMds : loadMls)(page);
        await showTab(page, tab);
        const tip = page.locator('.one-tip-box');
        await tip.getByRole('button', { name: 'Turn off tips' }).click();
        await expect(anyTip(page)).toHaveCount(0);
        await page.reload();
        for (const t of [tab, other, tab]) await showTab(page, t);
        await expect(anyTip(page)).toHaveCount(0);
        await showTab(page, 'settings');
        await page.getByRole('button', { name: 'Show again' }).click();
        await expect(page.locator('.toast-message').filter({ hasText: 'Tips are back on' })).toBeVisible();
        await showTab(page, tab);
        await expect(tip).toBeVisible();
        await expectClean(page, state);
    });
}

test('Tracker: Pick and Taken, one tip a visit, and either button puts it away', async ({ page }) => {
    const state = await openApp(page, '/', { tips: true });
    await loadMds(page);
    await showTab(page, 'tracker');
    const tip = box(page, 'pick');
    await expect(tip).toHaveText(/Pick puts a player on your team\. Taken crosses off someone another team drafted\./);
    await expectPlaced(page, tip, page.locator('#playerPool .btn-mine').first());
    await expect(page.getByRole('status').filter({ hasText: 'Tip: Pick puts a player' })).toHaveCount(1);
    await expect(tip).not.toContainText('*');
    expect(await page.evaluate(() => document.activeElement.closest('.one-tip'))).toBeNull();
    await expect(anyTip(page)).toHaveCount(1); // not the name tip as well
    await page.locator('#playerPool .btn-draft').first().click();
    await expect(anyTip(page)).toHaveCount(0); // nor straight after it
    expect(await seen(page, 'mds_tips_seen')).toEqual(['new', 'pick']);
    await showTab(page, 'team');
    await showTab(page, 'tracker');
    await expect(nameTip(page)).toBeVisible();
    await expectClean(page, state);
});

test('Tracker: a tap on the tip picks nobody; Escape in it closes it and the focus moves on', async ({ page }) => {
    await openApp(page, '/', { tips: true });
    await loadMds(page);
    await showTab(page, 'tracker');
    const tip = box(page, 'pick');
    await tip.locator('p').click();
    await expect(tip).toBeVisible();
    await tip.getByRole('button', { name: 'Got it' }).focus();
    await page.keyboard.press('Escape');
    await expect(anyTip(page)).toHaveCount(0);
    await expect(page.locator('#playerPool .btn-mine').first()).toBeFocused();
    expect(await page.evaluate(async () => (await import('/js/mds/state.js')).getActiveDraft().draftedPlayers.length)).toBe(0);
});

test('Tracker: it moves with the list, and none shows during Live Sync', async ({ page }) => {
    await openApp(page, '/', { tips: true });
    await loadMds(page);
    await showTab(page, 'tracker');
    const gotIt = box(page, 'pick').getByRole('button', { name: 'Got it' });
    await gotIt.focus();
    const draw = (live) => page.evaluate(async (on) => {
        const { State } = await import('/js/mds/state.js');
        State.autoSyncTimer = on ? 1 : null;
        (await import('/js/mds/tracker.js')).renderBoard();
        State.autoSyncTimer = null;
    }, live);
    await draw(false);
    await expect(gotIt).toBeFocused(); // not the card's Pick
    await draw(true);
    await expect(anyTip(page)).toHaveCount(0);
    await draw(false);
    await expect(page.locator('#playerPool .player-card').first().locator('.one-tip-box')).toBeVisible();
});

test('Board: Live Sync, only for a Sleeper draft that is still on', async ({ page }) => {
    const state = await openApp(page, '/', { tips: true });
    await loadMds(page);
    await showTab(page, 'board');
    await expect(page.locator('.draft-cell').first()).toBeVisible();
    await expect(anyTip(page)).toHaveCount(0); // a draft by hand
    const sleeper = (complete, draftId = '123') => page.evaluate(async ([over, id]) => {
        const d = (await import('/js/mds/state.js')).getActiveDraft();
        Object.assign(d, { username: 'mds_test', draftId: id, complete: over });
        (await import('/js/mds/state.js')).State.activeDraftId = id;
    }, [complete, draftId]);
    await sleeper(false, 'draft_default'); // a username saved, but no Sleeper draft
    await showTab(page, 'team');
    await showTab(page, 'board');
    await expect(anyTip(page)).toHaveCount(0);
    await sleeper(true);
    await showTab(page, 'team');
    await showTab(page, 'board');
    await expect(anyTip(page)).toHaveCount(0);
    await sleeper(false);
    await showTab(page, 'team');
    await showTab(page, 'board');
    await expectPlaced(page, box(page, 'autosync'), page.locator('#boardSyncToggle'));
    await box(page, 'autosync').getByRole('button', { name: 'Got it' }).click();
    await expect(anyTip(page)).toHaveCount(0);
    expect(await seen(page, 'mds_tips_seen')).toEqual(['new', 'autosync']);
    await expectClean(page, state);
});

test('Lineup: the arrows, put away by a finished swap', async ({ page }) => {
    const state = await openApp(page, '/lineup/', { tips: true });
    await loadMls(page);
    await showTab(page, 'lineup');
    const tip = box(page, 'swap'), arrows = page.locator('#lineupTab .swap-btn');
    await expectPlaced(page, tip, arrows.first());
    await arrows.first().click();
    await expect(tip).toBeVisible(); // halfway there: it says what's next
    await arrows.first().click(); // cancelled
    await expect(tip).toBeVisible();
    // A swap that doesn't fit (an RB in the QB's slot) isn't one.
    await arrows.first().click();
    await arrows.nth(1).click();
    await expect(page.locator('.toast-message').filter({ hasText: "Can't swap" })).toBeVisible();
    await expect(tip).toBeVisible();
    // Drawn again while a keyboard is on Turn off tips: it stays there.
    const off = tip.getByRole('button', { name: 'Turn off tips' });
    await off.focus();
    await page.evaluate(async () => (await import('/js/mls/render/lineup.js')).renderLineupUI());
    await expect(off).toBeFocused();
    await arrows.nth(2).click();
    await arrows.nth(3).click();
    await expect(anyTip(page)).toHaveCount(0);
    expect(await seen(page, 'mls_tips_seen')).toEqual(['new', 'swap']);
    await expectClean(page, state);
});

test('Scout: Auto-Find, once there are rankings; opening it puts the tip away', async ({ page }) => {
    const state = await openApp(page, '/lineup/', { tips: true });
    await seedMls(page);
    await showTab(page, 'scout');
    await expect(anyTip(page)).toHaveCount(0);
    await loadMlsRankings(page);
    await showTab(page, 'roster');
    await showTab(page, 'scout');
    const find = page.locator('#waiverModeToggle [data-mode="auto"]');
    await expectPlaced(page, box(page, 'autofind'), find);
    await find.click();
    await expect(anyTip(page)).toHaveCount(0);
    expect(await seen(page, 'mls_tips_seen')).toEqual(['new', 'autofind']);
    await expectClean(page, state);
});

test('none starts while a dialog is open', async ({ page }) => {
    await openApp(page, '/', { tips: true });
    await loadMds(page);
    await showTab(page, 'tracker');
    await callApp(page, 'showTab', 'team');
    await page.evaluate(() => { const d = document.createElement('div'); d.id = 'fake'; d.setAttribute('aria-modal', 'true'); d.textContent = 'x'; document.body.append(d); });
    await showTab(page, 'tracker');
    await expect(anyTip(page)).toHaveCount(0);
});
