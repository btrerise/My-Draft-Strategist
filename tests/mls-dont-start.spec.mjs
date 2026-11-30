// Don't start (improvements S56): keep a player on the bench this NFL week without locking everyone who'd start in his
// place. The lead icon rotates unlocked > locked > Don't start > unlocked (owner's choice); the details sheet has all three
// as buttons. Marks clear with the locks when a new NFL week starts (clearLocksForNewWeek, js/mls/render/lineup.js).
import { test, expect } from '@playwright/test';
import { openApp, expectClean, showTab, seedMls, loadMlsRankings } from './helpers.mjs';

const starters = (page) => page.locator('#optimalLineupContainer');
const bench = (page) => page.locator('#benchContainer');
const control = (page, label) => page.locator(`#lineupTab [data-action="toggleLock"][aria-label^="${label}"]:visible`).first();
const stored = (page) => page.evaluate(() => ({ week: localStorage.getItem('mls_locks_week'), marks: JSON.parse(localStorage.getItem('mls_dont_start_map') || '{}'), locks: JSON.parse(localStorage.getItem('mls_locks_map') || '{}') }));
const count = (map) => Object.values(map).reduce((n, ids) => n + ids.length, 0);

async function openLineup(page) {
    const phone = test.info().project.name === 'phone';
    if (phone) await page.setViewportSize({ width: 375, height: 844 });
    const state = await openApp(page, '/lineup/');
    await seedMls(page);
    await loadMlsRankings(page);
    await showTab(page, 'lineup');
    await expect(starters(page).getByText('Josh Allen')).toBeVisible();
    return state;
}

// Josh Allen starts at QB. Two taps on his lock: locked, then Don't start.
async function markAllen(page) {
    await control(page, 'Lock Josh Allen').click();
    await expect(starters(page).locator('.mls-lock-badge')).toHaveCount(1);
    await control(page, 'Lock Josh Allen').click();
}

test('the lock rotates to Don\'t start: he leaves the lineup, his slot goes to the next best, a tap on his row undoes it', async ({ page }) => {
    const state = await openLineup(page);
    // CeeDee Lamb holds FLEX; Puka Nacua is the best WR on the bench. Two taps: locked, then Don't start.
    await control(page, 'Lock CeeDee Lamb').click();
    await expect(starters(page).locator('.mls-lock-badge')).toHaveCount(1);
    await control(page, 'Lock CeeDee Lamb').click();

    await expect(starters(page).getByText('CeeDee Lamb')).toHaveCount(0);
    const row = bench(page).locator('.lineup-slot').filter({ hasText: 'CeeDee Lamb' });
    await expect(row).toHaveClass(/dont-start/);
    await expect(row.locator('.mls-dontstart-badge')).toHaveCount(1);
    // FLEX went to the next best, with no lock on anyone.
    await expect(starters(page).locator('.lineup-slot').filter({ hasText: 'FLEX' }).getByText('Puka Nacua')).toBeVisible();
    await expect(starters(page).locator('.mls-lock-badge')).toHaveCount(0);
    const saved = await stored(page);
    expect(count(saved.marks)).toBe(1);
    expect(count(saved.locks)).toBe(0);

    // Optimize doesn't bring him back, and neither does a reload.
    await page.locator('[data-action="optimizeLineup"]:visible').first().click();
    await expect(starters(page).getByText('CeeDee Lamb')).toHaveCount(0);
    await page.reload();
    await page.waitForLoadState('networkidle');
    await showTab(page, 'lineup');
    await expect(bench(page).locator('.lineup-slot.dont-start').filter({ hasText: 'CeeDee Lamb' })).toHaveCount(1);
    await expect(starters(page).getByText('CeeDee Lamb')).toHaveCount(0);

    // Tap him on the bench: he can start again (and the next tap would lock him).
    await control(page, 'CeeDee Lamb won\'t start').click();
    await expect(starters(page).getByText('CeeDee Lamb')).toBeVisible();
    await expect(bench(page).locator('.dont-start')).toHaveCount(0);
    expect(count((await stored(page)).marks)).toBe(0);
    await expectClean(page, state);
});

test('nobody left to start in his slot: the slot is empty, and Optimize leaves it so', async ({ page }) => {
    const state = await openLineup(page);
    await markAllen(page); // the fixture roster has no other QB
    await expect(starters(page).locator('.lineup-slot.empty')).toHaveCount(2); // QB, and the RB slot the roster already lacks
    await page.locator('[data-action="optimizeLineup"]:visible').first().click();
    await expect(starters(page).getByText('Josh Allen')).toHaveCount(0);
    await expect(bench(page).locator('.lineup-slot.dont-start').filter({ hasText: 'Josh Allen' })).toHaveCount(1);
    await expectClean(page, state);
});

test('Undo restores the lineup and the mark together', async ({ page }) => {
    const state = await openLineup(page);
    await control(page, 'Lock Josh Allen').click();
    await control(page, 'Lock Josh Allen').click();
    await expect(starters(page).getByText('Josh Allen')).toHaveCount(0);
    await page.keyboard.press('Control+z');
    await expect(starters(page).getByText('Josh Allen')).toBeVisible();
    expect(count((await stored(page)).marks)).toBe(0);
    await expectClean(page, state);
});

test('a lock ends the mark and a mark ends the lock: never both', async ({ page }) => {
    const state = await openLineup(page);
    await markAllen(page);
    // Back to unlocked, then to locked: the mark is gone, the lock is there.
    await control(page, 'Josh Allen won\'t start').click();
    await control(page, 'Lock Josh Allen').click();
    let saved = await stored(page);
    expect(count(saved.marks)).toBe(0);
    expect(count(saved.locks)).toBe(1);
    await control(page, 'Lock Josh Allen').click(); // locked > Don't start
    saved = await stored(page);
    expect(count(saved.marks)).toBe(1);
    expect(count(saved.locks)).toBe(0);
    await expectClean(page, state);
});

test('a new NFL week clears the mark, with the locks and a toast', async ({ page }) => {
    const state = await openLineup(page);
    await markAllen(page);
    expect((await stored(page)).week).toBe('2026-2');

    await page.evaluate(() => localStorage.setItem('mls_locks_week', '2026-1')); // as if set in week 1
    await page.reload();
    await page.waitForLoadState('networkidle');
    await expect(page.locator('.toast-message').filter({ hasText: 'New NFL week: cleared 1 Don\'t start mark from last week.' })).toBeVisible();
    expect(count((await stored(page)).marks)).toBe(0);
    await showTab(page, 'lineup');
    await expect(starters(page).getByText('Josh Allen')).toBeVisible();
    await expect(bench(page).locator('.dont-start')).toHaveCount(0);
    await expectClean(page, state);
});

test('a player who leaves the roster loses the mark', async ({ page }) => {
    const state = await openLineup(page);
    await markAllen(page);
    await page.evaluate(() => {
        const key = 'mls_dont_start_map';
        const map = JSON.parse(localStorage.getItem(key));
        // A player id the roster doesn't hold, next to Allen's.
        Object.keys(map).forEach(id => map[id].push('99999999'));
        localStorage.setItem(key, JSON.stringify(map));
    });
    await page.reload();
    await page.waitForLoadState('networkidle');
    await showTab(page, 'lineup');
    await page.locator('[data-action="optimizeLineup"]:visible').first().click();
    await expect(starters(page).getByText('Josh Allen')).toHaveCount(0);
    const ids = Object.values((await stored(page)).marks).flat();
    expect(ids).toHaveLength(1);
    expect(ids).not.toContain('99999999');
    await expectClean(page, state);
});

test('the details sheet offers Lock and Don\'t start, and Let him start', async ({ page }, info) => {
    test.skip(info.project.name !== 'phone', 'the details sheet is the phone row\'s');
    const state = await openLineup(page);
    const row = starters(page).locator('.lineup-slot').filter({ hasText: 'Josh Allen' });
    await row.locator('[data-action="openLineupDetails"]').click();
    const sheet = page.locator('.mls-details-sheet');
    await expect(sheet.locator('.mls-details-lock')).toHaveText(['Lock in this spot', 'Don\'t start']);
    await sheet.getByRole('button', { name: 'Don\'t start' }).click();
    await expect(starters(page).getByText('Josh Allen')).toHaveCount(0);
    const benched = bench(page).locator('.lineup-slot').filter({ hasText: 'Josh Allen' });
    await benched.locator('[data-action="openLineupDetails"]').click();
    await expect(sheet.locator('.mls-details-lock')).toHaveText(['Let him start', 'Lock him in a spot']);
    await sheet.getByRole('button', { name: 'Let him start' }).click();
    await expect(starters(page).getByText('Josh Allen')).toBeVisible();
    await expectClean(page, state);
});
