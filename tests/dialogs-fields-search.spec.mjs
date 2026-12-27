// Improvements M5: confirm windows that name what they act on, the upload preview filling a phone's screen, errors under the
// field they're about, and search fields with a clear button and results with photo, name, team and position.
import { test, expect } from '@playwright/test';
import { FIXTURE_LEAGUE_ID, RANKINGS_CSV, expectClean, loadMlsRankings, openApp, openForms, seedMds, seedMls, showTab } from './helpers.mjs';

const isPhone = (info) => info.project.name === 'phone';
const title = (page) => page.locator('#mds-confirm-title');
const cancel = (page) => page.locator('[data-confirm-action="cancel"]').click();
const toasts = (page) => page.locator('.toast-message');
const json = (route, body, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
// Under its field, tied to it for a screen reader, with the focus on it.
async function says(page, id, text) {
    const input = page.locator(`#${id}`), error = page.locator(`#${id}-error`);
    await expect(error).toHaveText(text);
    await expect(input).toHaveAttribute('aria-invalid', 'true');
    await expect(input).toHaveAttribute('aria-describedby', new RegExp(`(^| )${id}-error$`));
    const [i, e] = [await input.boundingBox(), await error.boundingBox()];
    expect(e.y - (i.y + i.height)).toBeLessThan(12);
}
async function gone(page, id) {
    await expect(page.locator(`#${id}-error`)).toHaveCount(0);
    await expect(page.locator(`#${id}`)).not.toHaveAttribute('aria-invalid');
}

test.describe('confirm windows name what they act on', () => {
    test('a league and a player', async ({ page }) => {
        const state = await openApp(page, '/lineup/');
        await seedMls(page);
        await page.evaluate((id) => { import('/js/mls/leagues/sync.js').then(m => m.deleteLeagueManager(id)); }, FIXTURE_LEAGUE_ID);
        await expect(title(page)).toHaveText('Remove Fixture League?');
        await cancel(page);
        await page.evaluate(async () => {
            const { State } = await import('/js/mls/state.js');
            const { deletePlayer } = await import('/js/mls/leagues/addPlayer.js');
            deletePlayer(State.leagues[0].roster.find(p => p.name === 'Josh Allen').id);
        });
        await expect(title(page)).toHaveText('Remove Josh Allen?');
        await cancel(page);
        await expectClean(page, state);
    });

    test('a draft: resetting its picks, and deleting it; a long name wraps, and markup in it is only text', async ({ page }) => {
        const state = await openApp(page, '/');
        await seedMds(page);
        const name = `<b>Work</b> ${'x'.repeat(60)}`;
        const id = await page.evaluate(async (name) => {
            const { getActiveDraft } = await import('/js/mds/state.js');
            getActiveDraft().name = name;
            return getActiveDraft().draftId;
        }, name);
        await page.locator('#trackerTab [data-action="resetPicksOnly"]').click();
        await expect(title(page)).toHaveText(`Reset picks in ${name}?`);
        expect(await title(page).evaluate(t => t.scrollWidth - t.clientWidth)).toBeLessThanOrEqual(0);
        await cancel(page);
        await page.evaluate((id) => { import('/js/mds/savedDrafts.js').then(m => m.deleteDraft(id)); }, id);
        await expect(title(page)).toHaveText(`Delete ${name}?`);
        await cancel(page);
        await expectClean(page, state);
    });
});

for (const [app, path] of [['Draft', '/'], ['Lineup', '/lineup/']]) {
    test(`${app} Strategist's upload preview fills a phone's screen, with its buttons at the bottom`, async ({ page }, info) => {
        const state = await openApp(page, path);
        if (path === '/') {
            await openForms(page);
            await page.fill('#csvPasteArea', RANKINGS_CSV);
            await page.locator('[data-action="processPaste"]').click();
        } else {
            await seedMls(page);
            await showTab(page, 'roster');
            const toggle = page.locator('#rosRankingsCard .rankings-card-toggle');
            if (await toggle.getAttribute('aria-expanded') !== 'true') await toggle.click();
            await page.setInputFiles('#rosFileInput', { name: 'rankings.csv', mimeType: 'text/csv', buffer: Buffer.from(RANKINGS_CSV) });
        }
        const modal = page.locator('#rankingsPreviewOverlay .preview-modal');
        await expect(modal).toBeVisible();
        const box = await modal.boundingBox(), view = page.viewportSize();
        const button = await page.locator('#rankingsPreviewConfirmBtn').boundingBox();
        if (isPhone(info)) {
            expect(box).toEqual({ x: 0, y: 0, width: view.width, height: view.height });
            expect(view.height - (button.y + button.height)).toBeLessThan(24);
        } else {
            expect(box.width).toBeLessThanOrEqual(520);
            expect(box.height).toBeLessThan(view.height);
        }
        await page.keyboard.press('Escape');
        await expect(modal).toBeHidden();
        await expectClean(page, state);
    });
}

test.describe('errors under the field', () => {
    test('Add/Sync League: empty fields, a wrong username, a wrong ID; typing clears each', async ({ page }) => {
        const state = await openApp(page, '/lineup/');
        await openForms(page);
        await page.click('#mainSyncBtn');
        await says(page, 'sleeperUsername', 'Type your Sleeper username first.');
        await says(page, 'sleeperLeagueId', 'Type the league ID, or use Import All My Leagues below.');
        await expect(page.locator('#sleeperUsername')).toBeFocused();

        await page.route(/\/v1\/user\/<i>nobody$|\/v1\/user\/%3Ci%3Enobody$/, (r) => json(r, null));
        await page.route(/\/v1\/league\/999(\/.*)?$/, (r) => json(r, null, 404));
        await page.locator('#sleeperUsername').fill('<i>nobody');
        await gone(page, 'sleeperUsername');
        await page.locator('#sleeperLeagueId').fill('999');
        await page.click('#mainSyncBtn');
        await says(page, 'sleeperUsername', 'No Sleeper user named "<i>nobody".');

        await page.locator('#sleeperUsername').fill('mds_test');
        await page.click('#mainSyncBtn');
        await says(page, 'sleeperLeagueId', 'Sleeper has no league with this ID.');
        await expect(page.locator('#sleeperLeagueId')).toBeFocused();
        await gone(page, 'sleeperUsername');
        await expect(toasts(page)).toHaveCount(0);

        // Import All needs only the username, so the ID's error goes.
        await page.click('#importAllLeaguesBtn');
        await gone(page, 'sleeperLeagueId');
        await expect(toasts(page).filter({ hasText: 'Imported 1 league!' })).toBeVisible();
        state.errors.length = 0; // the refused syncs, logged on purpose
        await expectClean(page, state);
    });

    test("Draft Strategist: the step folded while Sleeper answered: the error is a message", async ({ page }) => {
        const state = await openApp(page, '/', { setupFolds: 'default' }); // the default opens a closed step again
        await openForms(page);
        await page.locator('#setupDraftCard').evaluate((el) => { el.open = true; });
        await page.getByRole('button', { name: 'Use a draft link or ID' }).click();
        await page.locator('#sleeperUsername').fill('nobody');
        await page.locator('#sleeperDraftId').fill('999');
        let answer;
        await page.route(/\/v1\/user\/nobody$/, (r) => { answer = () => json(r, null); });
        await page.click('#syncBtn');
        await expect.poll(() => !!answer).toBe(true);
        await page.locator('#sleeperUsername').evaluate((el) => { el.closest('details').open = false; });
        await answer();
        await expect(toasts(page).filter({ hasText: 'No Sleeper user named "nobody".' })).toBeVisible();
        state.errors.length = 0;
        await expectClean(page, state);
    });

    test('Add Player Manually: the name, position and team all fit', async ({ page }) => {
        await openApp(page, '/lineup/');
        await openForms(page);
        await page.locator('#newLeagueName').fill('Office');
        await page.locator('[data-action="createManualLeague"]').click();
        await page.locator('#manualAddCard summary').click();
        await page.locator('#manualPos').selectOption('DEF');
        const cut = await page.evaluate(() => ['manualName', 'manualPos', 'manualTeam'].filter((id) => {
            const el = document.getElementById(id), css = getComputedStyle(el), pen = document.createElement('canvas').getContext('2d');
            pen.font = css.font;
            const room = el.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight);
            return pen.measureText(el.placeholder || 'DEF').width > room;
        }));
        expect(cut).toEqual([]);
    });

    test('Sleeper not answering stays a message, and so does an error whose field is no longer on screen', async ({ page }) => {
        const state = await openApp(page, '/lineup/');
        await openForms(page);
        await page.locator('#sleeperUsername').fill('nobody');
        await page.locator('#sleeperLeagueId').fill('999');
        await page.route(/\/v1\/league\/999(\/.*)?$/, (r) => json(r, null, 404));
        await page.route(/\/v1\/user\/nobody$/, (r) => json(r, {}, 500));
        await page.click('#mainSyncBtn');
        await expect(toasts(page).filter({ hasText: "Sleeper isn't answering right now." })).toBeVisible();
        await gone(page, 'sleeperUsername');
        // The league's answer failing says the same, not that its ID is wrong.
        await page.evaluate(() => document.querySelectorAll('.mds-toast').forEach((t) => t.remove()));
        await page.route(/\/v1\/user\/nobody$/, (r) => json(r, { user_id: '1', username: 'nobody', display_name: 'nobody' }));
        await page.route(/\/v1\/league\/999(\/.*)?$/, (r) => json(r, {}, 500));
        await page.click('#mainSyncBtn');
        await expect(toasts(page).filter({ hasText: "Sleeper isn't answering right now." })).toBeVisible();
        await gone(page, 'sleeperLeagueId');
        await page.route(/\/v1\/league\/999(\/.*)?$/, (r) => json(r, null, 404));

        let answer;
        await page.route(/\/v1\/user\/nobody$/, (r) => { answer = () => json(r, null); });
        await page.click('#mainSyncBtn');
        await expect.poll(() => !!answer).toBe(true);
        await showTab(page, 'roster');
        await answer();
        await expect(toasts(page).filter({ hasText: 'No Sleeper user named "nobody".' })).toBeVisible();

        // Corrected while Sleeper answered: the right name isn't marked wrong.
        await page.evaluate(() => document.querySelectorAll('.mds-toast').forEach((t) => t.remove()));
        await showTab(page, 'setup');
        answer = null;
        await page.click('#mainSyncBtn');
        await expect.poll(() => !!answer).toBe(true);
        await page.locator('#sleeperUsername').fill('somebody');
        await answer();
        await expect(toasts(page).filter({ hasText: 'No Sleeper user named "nobody".' })).toBeVisible();
        await gone(page, 'sleeperUsername');
        state.errors.length = 0;
        await expectClean(page, state);
    });

    test("Draft Strategist: a draft's link", async ({ page }) => {
        const state = await openApp(page, '/');
        await openForms(page);
        await page.locator('#sleeperUsername').fill('');
        await page.locator('#sleeperDraftId').fill('');
        await page.click('#syncBtn');
        await says(page, 'sleeperUsername', 'Type your Sleeper username first.');
        await says(page, 'sleeperDraftId', "Paste the draft's link or ID.");

        await page.route(/\/v1\/user\/nobody$/, (r) => json(r, null));
        await page.route(/\/v1\/draft\/999$/, (r) => json(r, null, 404));
        await page.locator('#sleeperUsername').fill('nobody');
        await page.locator('#sleeperDraftId').fill('https://sleeper.com/draft/nfl/999');
        await page.click('#syncBtn');
        await says(page, 'sleeperUsername', 'No Sleeper user named "nobody".');
        await page.locator('#sleeperUsername').fill('mds_test');
        await page.click('#syncBtn');
        await says(page, 'sleeperDraftId', 'Sleeper has no draft with this link or ID.');
        await expect(toasts(page)).toHaveCount(0);
        state.errors.length = 0;
        await expectClean(page, state);
    });
});

test.describe('search', () => {
    test("the Tracker's: the button clears it and brings every player back, and shows only while there's text", async ({ page }) => {
        const state = await openApp(page, '/');
        await seedMds(page);
        const field = page.locator('#searchBar'), clear = page.locator('#trackerTab .search-clear');
        const cards = page.locator('#playerPool .player-name-btn');
        const all = await cards.count();
        await expect(clear).toBeHidden();
        await field.fill('lamar');
        await expect(cards).toHaveCount(1);
        await clear.click();
        await expect(cards).toHaveCount(all);
        await expect(field).toHaveValue('');
        await expect(field).toBeFocused();
        await expect(clear).toBeHidden();
        await expectClean(page, state);
    });

    test('a trade: rows with initials, name, team and position; arrows keep the row in view; clear offers the list again', async ({ page }) => {
        const state = await openApp(page, '/lineup/');
        await seedMls(page);
        await loadMlsRankings(page);
        await showTab(page, 'scout');
        const field = page.locator('#tradeGiveSearch');
        const side = page.locator('[data-side="give"]');
        const rows = side.locator('.autocomplete-item');
        await field.click();
        await expect(rows).toHaveCount(14);
        const first = rows.first();
        await expect(first.locator('.mls-headshot-initials')).toHaveText('JC');
        await expect(first.locator('.autocomplete-name')).toHaveText("Ja'Marr Chase");
        await expect(first.locator('.autocomplete-meta')).toHaveText('CIN · Yours · ROS 1');
        await expect(first.locator('.pos-badge')).toHaveText('WR');
        expect((await first.boundingBox()).height).toBeGreaterThanOrEqual(48);

        for (let i = 0; i < 12; i++) await page.keyboard.press('ArrowDown');
        const inList = () => side.locator('.autocomplete-dropdown').evaluate((list) => {
            const l = list.getBoundingClientRect(), r = list.querySelector('.highlighted').getBoundingClientRect();
            return r.top >= l.top && r.bottom <= l.bottom;
        });
        expect(await inList()).toBe(true);
        await expect(rows.nth(11)).toHaveAttribute('aria-selected', 'true');
        for (let i = 0; i < 11; i++) await page.keyboard.press('ArrowUp');
        expect(await inList()).toBe(true);
        await page.keyboard.press('Enter');
        await expect(page.locator('#tradeGiveTokens li')).toContainText("Ja'Marr Chase");

        await field.fill('zzz');
        await expect(rows).toHaveCount(0);
        await side.locator('.search-clear').click();
        await expect(rows).toHaveCount(14);
        await expect(field).toBeFocused();
        await expectClean(page, state);
    });
});
