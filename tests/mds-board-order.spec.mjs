// The Board's pick order and traded picks (improvements F65): a rookie draft is linear, so every round runs the same way,
// and a pick that was traded says who has it. Snake drafts keep turning around.
import { test, expect } from '@playwright/test';
import { openApp, expectClean, showTab, RANKINGS_CSV, FIXTURE_LEAGUE_ID, confirmMdsPreview } from './helpers.mjs';

const DRAFT_ID = '1100000000000000001';
const ME = '900001', RIVAL = '900002';
const NAMES = { 9509: ['Bijan', 'Robinson', 'RB', 'ATL'], 4866: ["Ja'Marr", 'Chase', 'WR', 'CIN'], 4984: ['Josh', 'Allen', 'QB', 'BUF'] };
// Slot 1 is roster 7 (me), slot 2 is roster 4 (Rival Team): a roster's number says nothing about its slot.
const pick = (pick_no, draft_slot, roster_id, player_id) => {
    const [first_name, last_name, position, team] = NAMES[player_id];
    return { pick_no, round: Math.ceil(pick_no / 2), draft_slot, roster_id, picked_by: roster_id === 7 ? ME : RIVAL, player_id: String(player_id), metadata: { first_name, last_name, position, team } };
};
const trade = (round, roster_id, owner_id, season = '2026') => ({ round, roster_id, owner_id, previous_owner_id: roster_id, season });

async function syncDraft(page, { type = 'linear', settings = {}, picks = [], trades = [], draft = {} } = {}) {
    const state = await openApp(page, '/');
    await page.fill('#csvPasteArea', RANKINGS_CSV);
    await page.getByRole('button', { name: 'Process Pasted Data' }).click();
    await confirmMdsPreview(page);
    await page.waitForLoadState('networkidle');
    const sleeper = {
        '': { draft_id: DRAFT_ID, league_id: FIXTURE_LEAGUE_ID, status: 'drafting', season: '2026', type, settings: { teams: 2, rounds: 4, ...settings },
            draft_order: { [ME]: 1, [RIVAL]: 2 }, slot_to_roster_id: { 1: 7, 2: 4 }, metadata: {}, ...draft },
        '/picks': picks, '/traded_picks': trades,
    };
    await page.route(new RegExp(`api\\.sleeper\\.app/v1/draft/${DRAFT_ID}(/[a-z_]+)?$`), (route) => {
        const body = sleeper[new URL(route.request().url()).pathname.split(DRAFT_ID)[1]];
        return body === null ? route.fulfill({ status: 500, json: null }) : route.fulfill({ json: body });
    });
    await page.fill('#sleeperUsername', 'mds_test');
    await page.fill('#sleeperDraftId', DRAFT_ID);
    await page.click('#syncBtn');
    await expect(page.locator('#syncBtn')).toContainText('Sync Complete!');
    await showTab(page, 'board');
    return { state, sleeper };
}

/** Each round's cells, left to right: the pick's number or the player's last name, then who has it if it was traded. */
const rows = (page) => page.locator('#draftMatrixContainer').evaluate((el) => {
    const cells = [...el.querySelectorAll('.draft-cell')].map((c) => {
        const owner = c.querySelector('.draft-cell-owner');
        const what = c.querySelector('.draft-cell-last') || c.querySelector('span');
        return what.textContent.trim() + (owner ? ` > ${owner.textContent.replace('Traded to', '').trim()}` : '');
    });
    const n = el.querySelectorAll('.draft-col-header').length;
    return Array.from({ length: cells.length / n }, (_, r) => cells.slice(r * n, (r + 1) * n));
});

/**
 * Runs the page's clock on, a Live Sync check at a time, until `read()` gives `expected` (Sleeper's draft is asked for again
 * once a minute). Each check's answers are in before the next 3 seconds: the clock also runs the 12-second limit on a
 * request (js/shared/net.js), so one long jump cuts off whatever is still on its way.
 */
async function checksUntil(page, read, expected) {
    let waiting = 0;
    const isSleeper = (req) => req.url().includes('api.sleeper.app');
    page.on('request', (req) => { if (isSleeper(req)) waiting++; });
    for (const done of ['requestfinished', 'requestfailed']) page.on(done, (req) => { if (isSleeper(req)) waiting--; });
    for (let i = 0; i < 25 && JSON.stringify(await read()) !== JSON.stringify(expected); i++) {
        await page.clock.runFor(3000);
        await page.waitForTimeout(50);
        await expect.poll(() => waiting).toBeLessThanOrEqual(0);
    }
    expect(await read()).toEqual(expected);
}

test.describe('Draft Strategist: the Board\'s pick order (F65)', () => {
    test('a rookie draft runs the same way every round, whatever its leftover third-round reversal says', async ({ page }) => {
        const { state } = await syncDraft(page, { settings: { reversal_round: 3 }, picks: [pick(1, 1, 7, 9509), pick(2, 2, 4, 4866), pick(3, 1, 7, 4984)] });
        expect(await rows(page)).toEqual([['Robinson', 'Chase'], ['Allen', '2.02'], ['3.01', '3.02'], ['4.01', '4.02']]);
        // Saving the settings form, which has no draft type, keeps it.
        await showTab(page, 'setup');
        await page.getByRole('button', { name: 'Save Settings' }).first().click();
        await showTab(page, 'board');
        expect((await rows(page))[1]).toEqual(['Allen', '2.02']);
        await expectClean(page, state);
    });

    test('a snake draft still turns around, and with third-round reversal', async ({ page }) => {
        const { state, sleeper } = await syncDraft(page, { type: 'snake' });
        expect(await rows(page)).toEqual([['1.01', '1.02'], ['2.02', '2.01'], ['3.01', '3.02'], ['4.02', '4.01']]);
        sleeper[''].settings.reversal_round = 3;
        await page.click('#headerSyncBtn');
        await expect.poll(() => rows(page)).toEqual([['1.01', '1.02'], ['2.02', '2.01'], ['3.02', '3.01'], ['4.01', '4.02']]);
        await expectClean(page, state);
    });

    test('a traded pick says who made it, or who will', async ({ page }) => {
        const { state, sleeper } = await syncDraft(page, {
            picks: [pick(1, 1, 4, 9509), pick(2, 2, 4, 4866)], // my first was Rival Team's
            trades: [trade(1, 7, 4), trade(3, 4, 7), trade(2, 7, 4, '2027')], // and I have their third; 2027's isn't this draft
        });
        const expected = [['Robinson > Rival Team', 'Chase'], ['2.01', '2.02'], ['3.01', '3.02 > You'], ['4.01', '4.02']];
        expect(await rows(page)).toEqual(expected);
        // Your column is your slot, not any column you picked in.
        await expect(page.locator('.draft-col-header.mine')).toHaveText(['mds_test Team']);

        // Sleeper not answering for the trades keeps the ones we knew.
        sleeper['/traded_picks'] = null;
        sleeper['/picks'] = [...sleeper['/picks'], pick(3, 1, 7, 4984)];
        await page.click('#headerSyncBtn');
        expected[1][0] = 'Allen';
        await expect.poll(() => rows(page)).toEqual(expected);
        state.errors.splice(0, state.errors.length, ...state.errors.filter(e => !e.includes('500')));
        await expectClean(page, state);
    });

    test('a pick traded during the draft shows up on its own while Live Sync is on', async ({ page }) => {
        const { state, sleeper } = await syncDraft(page, { picks: [pick(1, 1, 7, 9509)] });
        await page.clock.install();
        await page.evaluate(() => {
            const el = document.getElementById('autoSyncToggle');
            el.checked = true;
            el.dispatchEvent(new Event('change'));
        });
        await expect(page.locator('#headerSyncBtn')).toHaveClass(/is-live/);
        sleeper['/traded_picks'] = [trade(2, 4, 7)];
        await checksUntil(page, async () => (await rows(page))[1], ['2.01', '2.02 > You']);
        await expectClean(page, state);
    });

    test('a draft order or type set while Live Sync waits shows up before the first pick, and saving a setting keeps it', async ({ page }) => {
        const { state, sleeper } = await syncDraft(page, { type: 'snake' });
        await expect(page.locator('.draft-col-header.mine')).toHaveText(['mds_test Team']);
        await page.clock.install();
        await page.evaluate(() => {
            const el = document.getElementById('autoSyncToggle');
            el.checked = true;
            el.dispatchEvent(new Event('change'));
        });
        await expect(page.locator('#headerSyncBtn')).toHaveClass(/is-live/);
        Object.assign(sleeper[''], { type: 'linear', draft_order: { [ME]: 2, [RIVAL]: 1 }, slot_to_roster_id: { 1: 4, 2: 7 } });
        const headers = page.locator('.draft-col-header');
        await checksUntil(page, () => headers.allTextContents(), ['Rival Team', 'mds_test Team']);
        await expect(headers.nth(1)).toHaveClass(/mine/);
        await page.evaluate(() => { // any switch on the Settings page saves the whole form
            const el = document.getElementById('stackToggle');
            el.checked = !el.checked;
            el.dispatchEvent(new Event('change', { bubbles: true }));
        });
        expect((await rows(page))[1]).toEqual(['2.01', '2.02']);
        await expectClean(page, state);
    });

    test('a manual draft added with a rookie draft open is an ordinary one, unless you change the form', async ({ page }) => {
        const { state } = await syncDraft(page);
        const add = async () => {
            await showTab(page, 'setup');
            await page.evaluate(() => document.querySelector('[data-action="createManualDraft"]').click());
            await expect(page.locator('.toast-message').filter({ hasText: 'created!' }).last()).toBeVisible();
            return page.evaluate(() => JSON.parse(localStorage.getItem('mds_drafts')).at(-1).settings);
        };
        const total = await page.evaluate(() => ['QB', 'RB', 'WR', 'TE', 'FLEX', 'SFLEX', 'K', 'DEF', 'BENCH'].reduce((n, p) => n + Number(document.getElementById('limit' + p).value), 0));
        expect(await add()).toEqual({ teams: 2, rounds: total, is3RR: false, type: 'snake' });
        // With that one open, the form is yours: what it shows is what a new draft gets.
        await page.fill('#leagueRounds', '3');
        await page.locator('#linearDraftToggle').check();
        await page.waitForTimeout(5); // draft ids are the time in ms
        expect(await add()).toEqual({ teams: 2, rounds: 3, is3RR: false, type: 'linear' });
        await expectClean(page, state);
    });

    test('a rookie draft synced before this fix is right without syncing again', async ({ page }) => {
        const { state } = await syncDraft(page, { picks: [pick(1, 1, 7, 9509), pick(2, 2, 4, 4866), pick(3, 1, 7, 4984)] });
        await page.evaluate(() => {
            const drafts = JSON.parse(localStorage.getItem('mds_drafts'));
            drafts.forEach((d) => { delete d.settings.type; delete d.tradedPicks; delete d.mySlot; });
            localStorage.setItem('mds_drafts', JSON.stringify(drafts));
        });
        await page.reload();
        await showTab(page, 'board');
        expect((await rows(page))[1]).toEqual(['Allen', '2.02']);
        await expectClean(page, state);
    });

    test('your picks to come are highlighted, traded ones too, and a team name is only ever text', async ({ page }) => {
        const { state } = await syncDraft(page, {
            picks: [pick(1, 1, 7, 9509)], trades: [trade(2, 7, 4), trade(3, 4, 7)],
        });
        await expect(page.locator('.draft-cell.my-next > span')).toHaveText(['3.01', '3.02', '4.01']);

        await page.route(/\/v1\/league\/\d+\/users$/, (route) => route.fulfill({ json: [
            { user_id: ME, display_name: 'me', metadata: {} }, { user_id: RIVAL, display_name: 'r', metadata: { team_name: '<b class="oops">"Bold"</b>' } }] }));
        await page.click('#headerSyncBtn');
        await expect(page.locator('.draft-col-header').nth(1)).toHaveText('<b class="oops">"Bold"</b>');
        await expect(page.locator('.draft-col-header').nth(1)).toHaveAttribute('title', '<b class="oops">"Bold"</b>');
        await expect(page.locator('.draft-cell-owner-name').first()).toHaveText('<b class="oops">"Bold"</b>');
        await expect(page.locator('#boardTab .oops')).toHaveCount(0);
        await expectClean(page, state);
    });

    test('a manual draft can run the same way every round', async ({ page }) => {
        const state = await openApp(page, '/');
        await page.fill('#csvPasteArea', RANKINGS_CSV);
        await page.getByRole('button', { name: 'Process Pasted Data' }).click();
        await confirmMdsPreview(page);
        await page.fill('#leagueTeams', '2');
        await page.fill('#leagueRounds', '3');
        const linear = page.locator('#linearDraftToggle'), reversal = page.locator('#thirdRoundReversalToggle');
        await reversal.check();
        await linear.check();
        await expect(reversal).toBeDisabled();
        await expect(reversal).not.toBeChecked();
        const save = () => page.locator('[data-action="saveSettings"]').first().click();
        await save();
        await showTab(page, 'board');
        expect(await rows(page)).toEqual([['1.01', '1.02'], ['2.01', '2.02'], ['3.01', '3.02']]);

        await page.reload();
        await showTab(page, 'setup');
        await expect(page.locator('#leagueRounds'), 'not the roster size').toHaveValue('3');
        await expect(linear).toBeChecked();
        await expect(reversal).toBeDisabled();
        await linear.uncheck();
        await expect(reversal).toBeEnabled();
        await save();
        await showTab(page, 'board');
        expect(await rows(page)).toEqual([['1.01', '1.02'], ['2.02', '2.01'], ['3.01', '3.02']]);
        // Changing the roster still fills the rounds in.
        await showTab(page, 'setup');
        await page.fill('#limitBENCH', '9');
        await expect(page.locator('#leagueRounds')).toHaveValue('19');
        await expectClean(page, state);
    });

    test('on a phone the Board opens at your column, and a new pick leaves it where you scrolled', async ({ page }) => {
        test.skip(page.viewportSize().width >= 840, 'the whole grid fits on a computer');
        const { state, sleeper } = await syncDraft(page, {
            settings: { teams: 12 }, picks: [pick(1, 1, 4, 9509)],
            draft: { draft_order: { [RIVAL]: 1, [ME]: 8 }, slot_to_roster_id: { 1: 4, 8: 7 } },
        });
        const mine = page.locator('.draft-col-header.mine'), box = page.locator('#draftMatrixContainer');
        await expect(mine).toBeInViewport({ ratio: 1 });
        await box.evaluate((el) => el.scrollTo({ left: 30, behavior: 'instant' }));
        sleeper['/picks'] = [...sleeper['/picks'], { ...pick(2, 2, 5, 4866), round: 1 }];
        await page.click('#headerSyncBtn');
        await expect(page.locator('#boardTab')).toContainText('Chase');
        expect(await box.evaluate((el) => el.scrollLeft)).toBe(30);
        await showTab(page, 'team');
        await showTab(page, 'board');
        await expect(mine).toBeInViewport({ ratio: 1 });
        await expectClean(page, state);
    });
});
