// A draft that doesn't fit in the browser's storage says so, and the board still shows it (improvements F59). Before, the
// save threw ahead of the redraw: a tapped pick changed nothing on screen, and Live Sync left the board a pick behind.
import { test, expect } from '@playwright/test';
import { openApp, seedMds, seedMls, showTab, FIXTURE_LEAGUE_ID, RANKINGS_CSV, confirmMdsPreview } from './helpers.mjs';

const fullToast = (page) => page.locator('.toast-message').filter({ hasText: "browser's storage is full" });

// Takes every character that's left, so the next save that grows fails as it does in a full browser.
const fillStorage = (page) => page.evaluate(() => {
    let filler = '';
    for (let step = 1 << 22; step >= 1; step >>= 1) {
        try { while (true) { localStorage.setItem('zz_filler', filler + 'x'.repeat(step)); filler += 'x'.repeat(step); } } catch { /* a smaller step */ }
    }
});
const makeRoom = (page) => page.evaluate(() => localStorage.removeItem('zz_filler'));
const savedDrafts = (page) => page.evaluate(() => localStorage.getItem('mds_drafts'));
const savedTaken = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('mds_drafts'))[0].draftedPlayers.length);
const uncaught = (page) => { const seen = []; page.on('pageerror', (e) => seen.push(String(e))); return seen; };

test.describe('storage is full', () => {
    test('a pick is marked on screen and says it was not saved', async ({ page }) => {
        await openApp(page, '/');
        await seedMds(page);
        const errors = uncaught(page);
        const before = await savedDrafts(page);
        await fillStorage(page);
        const first = page.locator('#trackerTab .btn-mine').first();
        const id = await first.getAttribute('data-id');
        await first.click();
        await expect(fullToast(page)).toContainText("that change wasn't saved");
        // No draft to delete yet, so no button for it.
        await expect(fullToast(page)).toContainText('Make room in Lineup Strategist');
        await expect(page.locator('.toast-action-btn')).toBeHidden();
        await expect(page.locator(`#trackerTab .btn-mine[data-id="${id}"]`)).toHaveCount(0);
        expect(await savedDrafts(page), 'what was saved is still whole').toBe(before);
        expect(errors).toEqual([]);
    });

    test('with room again, the next pick saves the one before it too', async ({ page }) => {
        await openApp(page, '/');
        await seedMds(page);
        await fillStorage(page);
        await page.locator('#trackerTab .btn-draft').first().click();
        await expect(fullToast(page)).toBeVisible();
        await makeRoom(page);
        await page.locator('#trackerTab .btn-draft').first().click();
        await expect.poll(() => savedTaken(page)).toBe(7);
    });

    test('Live Sync keeps the board up to date, says so once, and is not called stalled', async ({ page }) => {
        const DRAFT_ID = '1100000000000000001', ME = '900001', RIVAL = '900002';
        const pick = (pick_no, player_id, picked_by, first_name, last_name, position, team) =>
            ({ pick_no, round: Math.ceil(pick_no / 2), draft_slot: picked_by === ME ? 1 : 2, player_id, picked_by, metadata: { first_name, last_name, position, team } });
        const picks = [pick(1, '9509', ME, 'Bijan', 'Robinson', 'RB', 'ATL')];
        await openApp(page, '/');
        await page.fill('#csvPasteArea', RANKINGS_CSV);
        await page.getByRole('button', { name: 'Process Pasted Data' }).click();
        await confirmMdsPreview(page);
        await page.waitForLoadState('networkidle');
        await page.route(new RegExp(`api\\.sleeper\\.app/v1/draft/${DRAFT_ID}(/picks)?$`), (route) => route.fulfill({
            json: route.request().url().endsWith('/picks') ? picks
                : { draft_id: DRAFT_ID, league_id: FIXTURE_LEAGUE_ID, status: 'drafting', settings: { teams: 2, rounds: 15 }, draft_order: { [ME]: 1, [RIVAL]: 2 }, metadata: {} },
        }));
        await page.clock.install();
        await page.fill('#sleeperUsername', 'mds_test');
        await page.fill('#sleeperDraftId', DRAFT_ID);
        await page.evaluate(() => { const el = document.getElementById('autoSyncToggle'); el.checked = true; el.dispatchEvent(new Event('change')); });
        await expect.poll(() => page.evaluate(() => localStorage.getItem('mds_active_draft_id'))).toBe(DRAFT_ID);
        await showTab(page, 'tracker');
        await fillStorage(page);
        const tick = async () => { await page.clock.runFor(3000); await page.waitForTimeout(150); };
        const available = (name) => page.locator('#trackerTab .btn-mine[aria-label*="' + name + '"]');

        await expect(available('Josh Allen')).toHaveCount(1);
        picks.push(pick(2, '4984', RIVAL, 'Josh', 'Allen', 'QB', 'BUF'));
        await tick();
        await expect(available('Josh Allen'), 'the board has the pick').toHaveCount(0);
        await expect(fullToast(page)).toBeVisible();
        await expect(page.locator('#headerSyncBtn')).toHaveClass(/is-live/);

        // The next pick doesn't bring the message back over the board.
        await page.locator('.toast-dismiss-btn').click();
        picks.push(pick(3, '4866', RIVAL, "Ja'Marr", 'Chase', 'WR', 'CIN'));
        await tick();
        await expect(available('Chase')).toHaveCount(0);
        await tick();
        await expect(page.locator('#headerSyncBtn')).not.toHaveClass(/is-stalled/);
        await expect(fullToast(page)).toBeHidden();
    });

    test('a new draft that does not fit is still opened, and says it was not saved', async ({ page }) => {
        await openApp(page, '/');
        await seedMds(page);
        await showTab(page, 'setup');
        await fillStorage(page);
        await page.fill('#newDraftName', 'Office league');
        await page.locator('[data-action="createManualDraft"]').click();
        await expect(page.locator('#draftProfileLabel')).toHaveText('Office league');
        await expect(fullToast(page)).toBeVisible();
    });
});

test.describe('storage is full: rankings, settings and the rest', () => {
    test('Save Settings and a switch say they were not saved', async ({ page }) => {
        await openApp(page, '/');
        await seedMds(page);
        await showTab(page, 'setup');
        await fillStorage(page);
        await page.fill('#targetList', 'Josh Allen, Bijan Robinson');
        const button = page.locator('[data-action="saveSettings"]').last();
        await button.click();
        await expect(button).toHaveText('Not Saved');
        await expect(fullToast(page)).toContainText("that change wasn't saved");
        await page.locator('.toast-dismiss-btn').click();
        await showTab(page, 'settings');
        await makeRoom(page);
        await page.evaluate(() => localStorage.removeItem('mds_show_headshots'));
        await fillStorage(page);
        await page.locator('#toggleHeadshots').click();
        await expect(fullToast(page)).toBeVisible();
    });

    test('new rankings say they were not saved, and the old ones and their date are kept together', async ({ page }) => {
        await openApp(page, '/');
        await seedMds(page);
        const stored = () => page.evaluate(() => ['mds_players', 'mds_players_draft_default', 'mds_meta', 'mds_drafts'].map(k => localStorage.getItem(k)));
        const before = await stored();
        await showTab(page, 'setup');
        await fillStorage(page);
        const extra = Array.from({ length: 40 }, (_, i) => `${i + 1},Test Player${i},WR,CIN,10,1`).join('\n');
        await page.fill('#csvPasteArea', 'Rank,Name,Pos,Team,Bye,Tier\n' + extra);
        await page.getByRole('button', { name: 'Process Pasted Data' }).click();
        await confirmMdsPreview(page);
        await expect(fullToast(page)).toContainText("these rankings weren't saved and nothing was changed");
        expect(await stored()).toEqual(before);
        // Picks are saved by a player's place in the list, so the list on screen has to be the saved one.
        await showTab(page, 'tracker');
        await expect(page.locator('#trackerTab')).not.toContainText('Test Player1');
        await expect(page.locator('#trackerTab')).toContainText('Puka Nacua');
    });

    test("a draft opened with a full storage keeps its own rankings after a reload", async ({ page }) => {
        await openApp(page, '/');
        await seedMds(page);
        await showTab(page, 'setup');
        await page.locator('[data-action="createManualDraft"]').click();
        await page.evaluate(() => {
            // The new draft's list is shorter than Main Draft's.
            const short = JSON.stringify(JSON.parse(localStorage.getItem('mds_players')).slice(0, 5));
            localStorage.setItem('mds_players', short);
            localStorage.setItem('mds_players_' + localStorage.getItem('mds_active_draft_id'), short);
        });
        await page.reload();
        await fillStorage(page);
        await page.selectOption('#draftProfileSelect', 'draft_default');
        await expect(page.locator('#draftProfileLabel')).toHaveText('Main Draft');
        await page.reload();
        await showTab(page, 'tracker');
        await expect(page.locator('#draftProfileLabel')).toHaveText('Main Draft');
        await expect(page.locator('#trackerTab')).toContainText('Malik Nabers');
    });

    test('a first visit with a full storage starts as usual, with no message', async ({ page }) => {
        await openApp(page, '/lineup/');
        await fillStorage(page);
        const errors = uncaught(page);
        await page.goto('/');
        await showTab(page, 'tracker');
        await expect(page.locator('#trackerTab')).toBeVisible();
        await expect(page.locator('.mds-toast.show')).toHaveCount(0);
        expect(errors).toEqual([]);
    });

    test("Lineup Strategist's settings and market values say so too", async ({ page }) => {
        await openApp(page, '/lineup/');
        await seedMls(page);
        const errors = uncaught(page);
        await page.evaluate(() => localStorage.removeItem('mls_show_headshots'));
        await fillStorage(page);
        await showTab(page, 'settings');
        await page.locator('#mlsHeadshotsToggle').click();
        await expect(fullToast(page)).toContainText("that change wasn't saved");
        await page.locator('.toast-dismiss-btn').click();
        await showTab(page, 'scout');
        await page.setInputFiles('#marketFileInput', { name: 'market.csv', mimeType: 'text/csv', buffer: Buffer.from('Player,Overall Rank\nBijan Robinson,1\n') });
        await expect(fullToast(page)).toContainText("these market values weren't saved");
        expect(await page.evaluate(() => [localStorage.getItem('mls_market'), localStorage.getItem('mls_market_updated')])).toEqual([null, null]);
        expect(errors).toEqual([]);
    });
});
