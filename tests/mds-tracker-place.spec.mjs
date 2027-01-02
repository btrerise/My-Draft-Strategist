// The Tracker keeps your place when it redraws (improvements F80). In Safari every redraw sent the page to the top: a pick from
// Live Sync, one you mark yourself, market values arriving. So this mostly matters in the WebKit run (webkit.config.mjs);
// Chrome keeps the place by itself.
import { test, expect } from '@playwright/test';
import { openApp, confirmMdsPreview, expectClean, showTab } from './helpers.mjs';

const ROWS = Array.from({ length: 300 }, (_, i) => `${i + 1},Player ${String.fromCharCode(65 + i % 26)}${String.fromCharCode(97 + Math.floor(i / 26))}son,${['WR', 'RB', 'QB', 'TE'][i % 4]},CIN,${1 + Math.floor(i / 12)},10`);

/** A few frames: what moves the page does it in the first few. */
const settle = (page) => page.evaluate(async () => { for (let i = 0; i < 15; i++) await new Promise(r => requestAnimationFrame(r)); });
/** The cards below the header, by rank, and where the first one is. */
const onScreen = (page) => page.evaluate(() => {
    const line = document.querySelector('.header').getBoundingClientRect().bottom;
    const cards = [...document.querySelectorAll('#playerPool .player-card')].filter(c => c.getBoundingClientRect().top >= line).slice(0, 4);
    return { ids: cards.map(c => c.dataset.playerId), top: cards.length ? Math.round(cards[0].getBoundingClientRect().top) : null, y: Math.round(window.scrollY) };
});
const redraw = (page) => page.evaluate(async () => (await import('/js/mds/tracker.js')).renderBoard());
const mark = (page, id) => page.evaluate(async (playerId) => {
    const { State, draftPlayer } = await import('/js/mds/state.js');
    draftPlayer(State.players.find(p => String(p.id) === playerId).id, false);
}, id);

async function downTheList(page) {
    const state = await openApp(page, '/');
    await page.fill('#csvPasteArea', ['Rank,Player,Pos,Team,Tier,Bye', ...ROWS].join('\n'));
    await page.getByRole('button', { name: 'Process pasted data' }).click();
    await confirmMdsPreview(page);
    await showTab(page, 'tracker');
    await scrollDown(page);
    return state;
}
async function scrollDown(page) {
    await page.evaluate(async () => {
        for (let y = 0; y <= 8000; y += 500) {
            window.scrollTo({ top: y, behavior: 'instant' });
            await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
        }
    });
    await settle(page);
}
// Chrome holds the offset, not the player, so there the first redraw can land a few cards off this deep in the list (the cards'
// stand-in heights): a screen at most. Safari is held at the player.
async function expectSamePlace(page, before, id = before.ids[0]) {
    await settle(page);
    const now = await onScreen(page);
    if (test.info().project.use.defaultBrowserType !== 'webkit') return expect(Math.abs(now.y - before.y)).toBeLessThan(500);
    expect(now.ids[0]).toBe(id);
    expect(Math.abs(now.top - before.top)).toBeLessThanOrEqual(12);
}

test('a redraw leaves you at the same player, and two in a row do', async ({ page }) => {
    const state = await downTheList(page);
    const before = await onScreen(page);
    expect(before.y).toBe(8000);
    await redraw(page);
    await expectSamePlace(page, before);
    await redraw(page);
    await redraw(page);
    await expectSamePlace(page, before);
    await expectClean(page, state);
});

test('a player taken further down leaves you where you were; the one at the top gives his place to the next', async ({ page }) => {
    const state = await downTheList(page);
    const before = await onScreen(page);
    await mark(page, before.ids[2]);
    await expectSamePlace(page, before);
    await mark(page, before.ids[0]);
    await expectSamePlace(page, before, before.ids[1]);
    await expectClean(page, state);
});

test('a pick coming in from Live Sync leaves you where you were', async ({ page }) => {
    const state = await downTheList(page);
    const draftId = '1100000000000000001';
    const pick = (pick_no, last_name) => ({ pick_no, round: 1, draft_slot: 2, player_id: `9${pick_no}`, picked_by: '900002', metadata: { first_name: 'Player', last_name, position: 'WR', team: 'CIN' } });
    const picks = [pick(1, 'Aason')];
    await page.route(new RegExp(`api\\.sleeper\\.app/v1/draft/${draftId}(/picks)?$`), (route) => route.fulfill({ json: route.request().url().endsWith('/picks') ? picks
        : { draft_id: draftId, status: 'drafting', season: '2026', settings: { teams: 12, rounds: 15 }, draft_order: { 900001: 1, 900002: 2 }, metadata: {} } }));
    await page.evaluate((id) => {
        document.getElementById('sleeperUsername').value = 'mds_test';
        document.getElementById('sleeperDraftId').value = id;
        const live = document.getElementById('autoSyncToggle');
        live.checked = true;
        live.dispatchEvent(new Event('change'));
    }, draftId);
    const cards = page.locator('#playerPool .player-card');
    await expect(cards).toHaveCount(299);
    await showTab(page, 'tracker');
    await scrollDown(page);
    const before = await onScreen(page);
    picks.push(pick(2, 'Eason')); // one above you
    await expect(cards).toHaveCount(298);
    await expectSamePlace(page, before);
    await expectClean(page, state);
});

test('tapping Taken leaves you where you were', async ({ page }) => {
    const state = await downTheList(page);
    const before = await onScreen(page);
    await page.locator(`#playerPool .player-card[data-player-id="${before.ids[2]}"] .btn-draft`).first().click();
    await expectSamePlace(page, before);
    await expectClean(page, state);
});

test('a player at the top who gets a much later rank is not followed down the list', async ({ page }) => {
    const state = await downTheList(page);
    const before = await onScreen(page);
    await page.evaluate(async (id) => {
        const { State } = await import('/js/mds/state.js');
        const from = State.players.findIndex(p => String(p.id) === id);
        State.players.splice(250, 0, ...State.players.splice(from, 1));
        (await import('/js/mds/tracker.js')).renderBoard();
    }, before.ids[0]);
    await settle(page);
    expect(Math.abs((await onScreen(page)).y - before.y)).toBeLessThan(400);
    if (test.info().project.use.defaultBrowserType === 'webkit') expect((await onScreen(page)).ids).toContain(before.ids[1]);
    await expectClean(page, state);
});

test('touching the page ends the hold, and a tab you come back to starts at its top', async ({ page }) => {
    const state = await downTheList(page);
    const y = await page.evaluate(async () => {
        (await import('/js/mds/tracker.js')).renderBoard();
        window.dispatchEvent(new Event('touchstart'));
        window.scrollBy({ top: -1000, behavior: 'instant' });
        return window.scrollY;
    });
    await settle(page);
    expect(Math.abs((await onScreen(page)).y - y)).toBeLessThan(200);
    await showTab(page, 'board');
    await showTab(page, 'tracker');
    await settle(page);
    expect((await onScreen(page)).y).toBe(0);
    await expectClean(page, state);
});

test('an empty list and a new filter still draw', async ({ page }) => {
    const state = await downTheList(page);
    await page.locator('#trackerTab .pos-filter[data-pos="TE"]').click();
    await expect(page.locator('#playerPool .player-card')).toHaveCount(75);
    await page.fill('#searchBar', 'nobody by this name');
    await expect(page.getByText('No players found')).toBeVisible();
    await redraw(page);
    await expect(page.getByText('No players found')).toBeVisible();
    await expectClean(page, state);
});
