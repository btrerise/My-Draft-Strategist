// Option buttons, picked filters and switches (improvements M4): one connected button group on all three pages, a check after
// the picked position, and Material 3's 52x32 switch.
import { test, expect } from '@playwright/test';
import { loadMlsRankings, openApp, seedMds, seedMls, showTab, showTScoreTab, stubInSeasonSheets } from './helpers.mjs';

// The corners (top left, top right), gap to the next button and height of each button in a group, at rest.
const group = (loc) => loc.evaluate(async (el) => {
    const btns = [...el.querySelectorAll('.segmented-btn')];
    await Promise.all(btns.flatMap(b => b.getAnimations()).map(a => a.finished.catch(() => {})));
    return btns.map((b, i) => {
        const c = getComputedStyle(b), r = b.getBoundingClientRect();
        return {
            on: b.getAttribute('aria-pressed'), corners: [c.borderTopLeftRadius, c.borderTopRightRadius], height: r.height,
            gap: btns[i + 1] ? Math.round(btns[i + 1].getBoundingClientRect().left - r.right) : null, bg: c.backgroundColor,
        };
    });
});
// Whether each chip draws its check, by its words.
const checks = (loc) => loc.evaluateAll(els => els.map(e => [
    e.textContent.trim(), getComputedStyle(e.querySelector('.pick-check'), '::after').content !== 'none']));
const checked = async (loc) => (await checks(loc)).filter(([, on]) => on).map(([t]) => t);

const ON = 'rgb(19, 78, 69)', OFF = 'rgb(34, 48, 74)';

test('a group: 2px apart, 40px tall, the picked one soft green and round, on Lineup Strategist and T-Score', async ({ page }) => {
    await openApp(page, '/lineup/');
    await seedMls(page);
    await loadMlsRankings(page);
    await showTab(page, 'scout');
    const modes = page.locator('#waiverModeToggle');
    const before = await group(modes);
    expect(before.map(b => b.corners)).toEqual([['20px', '20px'], ['8px', '8px'], ['8px', '20px']]);
    expect(before.map(b => b.bg)).toEqual([ON, OFF, OFF]);
    expect(before.map(b => b.gap)).toEqual([2, 2, null]);
    for (const b of before) expect(b.height).toBeGreaterThanOrEqual(40);
    await modes.getByRole('button', { name: 'Auto-Find' }).click();
    const after = await group(modes);
    expect(after.map(b => b.on)).toEqual(['false', 'true', 'false']);
    expect(after.map(b => b.corners)).toEqual([['20px', '8px'], ['20px', '20px'], ['8px', '20px']]);

    await openApp(page, '/t-score/', { beforeGoto: stubInSeasonSheets });
    await showTScoreTab(page, 'top50Tab');
    const pair = page.locator('#top50Tab .segmented');
    await pair.getByRole('button', { name: 'Running backs' }).click();
    const rb = await group(pair);
    expect(rb.map(b => b.bg)).toEqual([OFF, ON]);
    expect(rb.map(b => b.corners)).toEqual([['20px', '8px'], ['20px', '20px']]);
});

test('Draft Strategist: only the picked positions have a check, after the name', async ({ page }) => {
    await openApp(page, '/');
    await seedMds(page);
    await showTab(page, 'tracker');
    const chips = page.locator('#tierTracker .pos-filter');
    expect(await checked(chips)).toEqual(['ALL']); // every chip is lit, but only All is picked
    await chips.filter({ hasText: 'RB' }).click();
    await chips.filter({ hasText: 'WR' }).click();
    const on = await checked(chips);
    expect(on.map(t => t.slice(0, 2))).toEqual(['RB', 'WR']);
});

test('Lineup Strategist: Scout, the Roster and the ranking set list mark the picked position, and it fits', async ({ page }) => {
    await openApp(page, '/lineup/');
    await seedMls(page);
    await loadMlsRankings(page);
    await showTab(page, 'scout');
    const scout = page.locator('#waiverPosChips .pos-filter');
    expect(await checked(scout)).toEqual(['ALL']);
    await scout.filter({ hasText: 'FLEX' }).click();
    expect(await checked(scout)).toEqual(['FLEX']);

    await showTab(page, 'roster');
    const roster = page.locator('.mls-roster-poscounts .pos-filter');
    for (const pos of ['QB', 'DEF']) {
        const chip = page.locator(`.mls-roster-poscounts [data-pos="${pos}"]`);
        await chip.click();
        expect((await checked(roster)).map(t => t.replace(/\d.*/, ''))).toEqual([pos]);
        // The name and its check stay on one line inside the chip.
        const fit = await chip.evaluate(e => { const n = e.querySelector('.pick-check').getBoundingClientRect(), b = e.getBoundingClientRect(); return { inside: n.left >= b.left && n.right <= b.right, h: n.height }; });
        expect(fit.inside).toBe(true);
        expect(fit.h).toBeLessThan(22);
    }

    // A ranking set's list: positions as above; the ownership chips have it after the count ("Other teams" fills its chip).
    await page.evaluate(() => { document.querySelector('#rosterTab .rankings-card-toggle[aria-expanded="false"]')?.click(); });
    await page.locator('#rosterTab .mls-view-set-btn').filter({ visible: true }).first().click();
    const others = page.locator('.rset-owner-chips [data-key="OTHERS"]');
    await others.click();
    expect(await checked(page.locator('.rset-owner-chips .pos-filter'))).toHaveLength(1);
    await expect(others.locator('.mls-poscount-num.pick-check')).toBeVisible();
    expect(await checked(page.locator('[data-action="rsetList"]'))).toHaveLength(1);
});

test('a switch: 52x32 with a check when on, by click and keyboard; no slide with Reduce Motion', async ({ page }) => {
    await openApp(page, '/');
    await showTab(page, 'settings');
    const sw = page.locator('#stackToggle');
    const box = await sw.boundingBox();
    expect([Math.round(box.width), Math.round(box.height)]).toEqual([52, 32]);
    const handle = () => sw.evaluate(async (e) => {
        await Promise.all(e.getAnimations({ subtree: true }).map(a => a.finished.catch(() => {})));
        const c = getComputedStyle(e, '::after');
        return { check: c.backgroundImage !== 'none', transform: new DOMMatrix(c.transform).toString() };
    });
    await sw.setChecked(false);
    expect((await handle()).check).toBe(false);
    await sw.click();
    await expect(sw).toBeChecked();
    expect(await handle()).toEqual({ check: true, transform: 'matrix(1, 0, 0, 1, 20, 0)' });
    await sw.press('Space');
    await expect(sw).not.toBeChecked();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    expect(await sw.evaluate(e => getComputedStyle(e, '::after').transitionDuration)).toBe('0s');
});

test('Buy & Sell only is a filter chip with the check', async ({ page }) => {
    await openApp(page, '/t-score/', { beforeGoto: stubInSeasonSheets });
    await showTScoreTab(page, 'inSeasonTab');
    const chip = page.locator('#inSeasonBuySell');
    expect(await checked(chip)).toEqual([]);
    await chip.click();
    expect(await checked(chip)).toEqual(['Buy & Sell only']);
});
