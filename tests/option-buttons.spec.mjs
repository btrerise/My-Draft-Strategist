// Option buttons, picked filters and switches (improvements M4): one connected button group on all three pages, a check after
// the picked position, and Material 3's 52x32 switch.
import { test, expect } from '@playwright/test';
import { loadMlsRankings, openApp, seedMds, seedMls, showTab, showTScoreTab, stubInSeasonSheets, useSiteFont, MOTION } from './helpers.mjs';

test.use(MOTION);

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

// Every chip of a row picked in turn: how far (a word wider than its chip may use the chip's padding) its words or its check reach past the chip's own box, by its words.
async function spills(page, chips) {
    const out = [];
    for (let i = 0; i < await chips.count(); i++) {
        const c = chips.nth(i);
        if (await c.isDisabled()) continue;
        await c.click();
        out.push(...await c.evaluate(e => {
            const box = e.getBoundingClientRect(), w = e.querySelector('.pick-check'), r = document.createRange();
            r.selectNodeContents(w);
            const right = Math.max(w.getBoundingClientRect().right, ...[...r.getClientRects()].map(x => x.right));
            return right > box.right + 0.5 || w.scrollWidth > w.clientWidth + 8 ? [`${w.textContent}: ${Math.round(right - box.right)}px`] : [];
        }));
    }
    return out;
}

for (const [size, scale] of [['normal text', 1], ['text at 200%', 2]]) {
    test(`a phone, ${size}: the words and the check stay inside every chip and nothing scrolls sideways`, async ({ page }) => {
        await page.setViewportSize({ width: 375, height: 812 });
        await openApp(page, '/lineup/');
        await seedMls(page);
        await loadMlsRankings(page);
        await useSiteFont(page);
        await page.addStyleTag({ content: `:root { font-size: ${16 * scale}px !important; }` });
        const sideways = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        await showTab(page, 'scout');
        expect(await spills(page, page.locator('#waiverPosChips .pos-filter'))).toEqual([]);
        expect(await sideways()).toBeLessThanOrEqual(0);
        await showTab(page, 'roster');
        expect(await spills(page, page.locator('.mls-roster-poscounts .pos-filter'))).toEqual([]);
        await showTab(page, 'settings');
        await page.locator('#faabBidsToggle').evaluate(e => { e.disabled = false; });
        await page.evaluate(() => { document.getElementById('faabStyleOptions').hidden = false; });
        expect(await page.locator('#faabStyleOptions .segmented-btn').last().evaluate(e => e.getBoundingClientRect().right <= innerWidth)).toBe(true);

        await openApp(page, '/t-score/', { beforeGoto: stubInSeasonSheets });
        await showTScoreTab(page, 'top50Tab');
        await page.addStyleTag({ content: `:root { font-size: ${16 * scale}px !important; }` });
        // Each button holds whole words: as wide as its longest one, or more.
        const cut = await page.locator('#top50Tab .segmented-btn').evaluateAll(els => els.filter(e => e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().right > innerWidth).length);
        expect(cut).toBe(0);
    });
}

test('a phone: a ranking set\'s eight position chips fit their names and the check on one line', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await openApp(page, '/lineup/');
    await seedMls(page);
    await loadMlsRankings(page);
    await useSiteFont(page);
    await showTab(page, 'lineup');
    await page.evaluate(() => { document.querySelector('[data-action="viewRankingSet"][data-type="weekly"]').click(); });
    const row = page.locator('.rset-chips:not(.rset-owner-chips)');
    await expect(row).toBeVisible();
    // Eight chips (the fixture's file has five positions), each picked in turn.
    const tall = await row.evaluate(el => {
        const first = el.querySelector('.pos-filter'), names = ['All', 'QB', 'RB', 'WR', 'TE', 'K', 'DEF', 'FLEX'];
        el.replaceChildren(...names.map(n => {
            const c = first.cloneNode(true);
            c.setAttribute('aria-pressed', 'false');
            c.querySelector('.mls-poscount-name').textContent = n;
            return c;
        }));
        const height = (c) => c.querySelector('.pick-check').getBoundingClientRect().height;
        return [...el.children].filter(c => {
            const plain = height(c);
            c.setAttribute('aria-pressed', 'true');
            const picked = height(c), wide = c.querySelector('.pick-check').getBoundingClientRect().width > c.clientWidth;
            c.setAttribute('aria-pressed', 'false');
            return wide || picked > plain + 2;
        }).map(c => c.textContent);
    });
    expect(tall).toEqual([]);
});
