// Auction drafts on the Board and the Tracker (improvements F67): each team's players with their prices and the money left,
// where a snake's made-up pick order used to be.
import { test, expect } from '@playwright/test';
import { openApp, expectClean, showTab, RANKINGS_CSV, FIXTURE_LEAGUE_ID, confirmMdsPreview } from './helpers.mjs';

const DRAFT_ID = '1100000000000000002';
const ME = '900001', RIVAL = '900002';
const NAMES = { 9509: ['Bijan', 'Robinson', 'RB', 'ATL'], 4866: ["Ja'Marr", 'Chase', 'WR', 'CIN'], 4984: ['Josh', 'Allen', 'QB', 'BUF'], 777: ['Kick', 'Er', 'K', 'DAL'] };
// As Sleeper sends them: `round` counts players sold, draft_slot is the team that bought him, the price is text.
const sale = (pick_no, draft_slot, player_id, amount) => {
    const [first_name, last_name, position, team] = NAMES[player_id];
    return { pick_no, round: Math.ceil(pick_no / 2), draft_slot, roster_id: draft_slot === 1 ? 7 : 4, picked_by: draft_slot === 1 ? ME : RIVAL, player_id: String(player_id),
        metadata: { first_name, last_name, position, team, amount, slot: String(draft_slot) } };
};

async function syncAuction(page, { settings = {}, picks = [], draft = {} } = {}) {
    const state = await openApp(page, '/');
    await page.fill('#csvPasteArea', RANKINGS_CSV);
    await page.getByRole('button', { name: 'Process Pasted Data' }).click();
    await confirmMdsPreview(page);
    await page.waitForLoadState('networkidle');
    const sleeper = {
        '': { draft_id: DRAFT_ID, league_id: FIXTURE_LEAGUE_ID, status: 'drafting', season: '2026', type: 'auction', settings: { teams: 2, rounds: 3, budget: 200, ...settings },
            draft_order: { [ME]: 1, [RIVAL]: 2 }, slot_to_roster_id: { 1: 7, 2: 4 }, metadata: {}, ...draft },
        '/picks': picks, '/traded_picks': [],
    };
    await page.route(new RegExp(`api\\.sleeper\\.app/v1/draft/${DRAFT_ID}(/[a-z_]+)?$`), (route) =>
        route.fulfill({ json: sleeper[new URL(route.request().url()).pathname.split(DRAFT_ID)[1]] }));
    await page.fill('#sleeperUsername', 'mds_test');
    await page.fill('#sleeperDraftId', DRAFT_ID);
    await page.click('#syncBtn');
    await expect(page.locator('#syncBtn')).toContainText('Sync Complete!');
    await showTab(page, 'board');
    return { state, sleeper };
}

/** Each team's column, top to bottom: its header's lines, then "Name $price", '' for an open spot. */
const columns = (page) => page.locator('#boardTab').evaluate((el) => {
    const heads = [...el.querySelectorAll('.draft-col-header')], cells = [...el.querySelectorAll('.draft-cell')];
    return heads.map((h, t) => [[...h.children].map(c => c.textContent).join(' | '),
        ...cells.filter((_, i) => i % heads.length === t).map(c => ['.draft-cell-last', '.draft-cell-price'].map(s => c.querySelector(s)?.textContent.trim()).filter(Boolean).join(' '))]);
});
const PICKS = [sale(1, 2, 4866, '64'), sale(2, 2, 777, '1'), sale(3, 1, 9509, '71')];
const inTracker = (page) => page.locator('#pickTracker').evaluate(el => el.innerText.trim());

test.describe('Draft Strategist: auction drafts (F67)', () => {
    test("the Board has each team's players, prices and money", async ({ page }) => {
        const { state, sleeper } = await syncAuction(page, { settings: { budget_2: 180 }, picks: PICKS });
        // Not in your rankings (the kicker): Sleeper's name, his price still there.
        expect(await columns(page)).toEqual([
            ['mds_test Team | $129 left | Max $128', 'Robinson $71', '', ''],
            ['Rival Team | $115 left | Max $115', 'Chase $64', 'Er $1', ''],
        ]);
        await expect(page.locator('.draft-col-header.mine .draft-col-name')).toHaveText('mds_test Team');
        await expect(page.locator('.draft-cell.mine')).toHaveCount(1);
        await expect(page.locator('.my-next')).toHaveCount(0);

        // A commissioner's edits: a price, and a budget. Then the last spots, and the auction is over with one unfilled.
        sleeper['/picks'] = [sale(1, 2, 4866, '60'), PICKS[1], PICKS[2], sale(4, 2, 4984, '20')];
        sleeper[''].settings.budget_2 = 70;
        await page.click('#headerSyncBtn');
        await expect.poll(() => columns(page).then(c => c[1])).toEqual(['Rival Team | $11 over | Full', 'Chase $60', 'Er $1', 'Allen $20']);
        sleeper[''].status = 'complete';
        await page.click('#headerSyncBtn');
        await expect.poll(() => columns(page).then(c => c.map(t => t[0]))).toEqual(['mds_test Team | $129 left', 'Rival Team | $11 over']);
        await showTab(page, 'tracker');
        expect(await inTracker(page)).toBe('Draft complete');
        await expectClean(page, state);
    });

    test('before the first player is sold, everyone has a full budget and empty spots', async ({ page }) => {
        const { state } = await syncAuction(page);
        expect(await columns(page)).toEqual([['mds_test Team | $200 left | Max $198', '', '', ''], ['Rival Team | $200 left | Max $198', '', '', '']]);
        await expectClean(page, state);
    });

    test("the Tracker shows your money, and nothing that goes by pick number", async ({ page }) => {
        const { state } = await syncAuction(page, { picks: PICKS });
        await showTab(page, 'tracker');
        expect(await inTracker(page)).toBe(page.viewportSize().width < 600 ? '$129 left\nmax $128' : '$129 left, max $128');
        await expect(page.locator('#playerPool .player-card').first()).toBeVisible();
        await expect(page.locator('#playerPool').locator('.badge-value, .badge-reach')).toHaveCount(0);
        await expect(page.locator('#playerPool')).not.toContainText('At Rank');

        await page.locator('#playerPool .player-name-btn').first().click();
        const card = page.getByRole('dialog');
        await expect(card.locator('[data-section="ranks"]')).toContainText('Your rank');
        await expect(card.locator('[data-section="ranks"]')).not.toContainText('Now');
        await page.keyboard.press('Escape');
        await showTab(page, 'board');
        await page.locator('.draft-cell .player-name-btn', { hasText: 'Robinson' }).click();
        await expect(card.locator('[data-section="draft"]')).toContainText('On your team, $71');
        await page.keyboard.press('Escape');
        await expectClean(page, state);
    });

    test('names and money stay under the header as the Board scrolls, over their own columns', async ({ page }) => {
        // Twelve teams, wider than a phone's screen; 25 rounds, taller than any.
        const { state } = await syncAuction(page, { settings: { teams: 12, rounds: 25 }, picks: PICKS });
        for (const width of [page.viewportSize().width, 900]) { // at 900 the grid scrolls inside its container
            await page.setViewportSize({ width, height: 800 });
            const off = () => page.evaluate(() => {
                const heads = [...document.querySelectorAll('#boardTab .draft-col-header')], cells = [...document.querySelectorAll('#boardTab .draft-cell')];
                return Math.max(...heads.map((h, i) => Math.abs(h.getBoundingClientRect().left - cells[i].getBoundingClientRect().left)));
            });
            await expect.poll(off).toBeLessThan(1);
            await page.evaluate(() => {
                const box = document.getElementById('draftMatrixContainer');
                [box, box.firstElementChild].forEach(el => el.scrollTo({ left: 200, behavior: 'instant' }));
                window.scrollTo({ top: 700, behavior: 'instant' });
            });
            await expect.poll(off).toBeLessThan(1);
            const [head, header] = await page.evaluate(() => [document.getElementById('draftMatrixHead').getBoundingClientRect().top, document.querySelector('.header').getBoundingClientRect().bottom]);
            expect(Math.abs(head - header)).toBeLessThan(1);
            expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        }
        await expectClean(page, state);
    });

    test('switching from another draft with the same column in view, the names are over their own columns', async ({ page }) => {
        const { state } = await syncAuction(page, { settings: { teams: 12, rounds: 3 }, picks: PICKS, draft: { draft_order: { [ME]: 8, [RIVAL]: 2 }, slot_to_roster_id: { 8: 7, 2: 4 } } });
        await page.evaluate(() => {
            const d = JSON.parse(localStorage.getItem('mds_drafts')).find(x => x.settings.type === 'auction');
            const snake = { ...d, draftId: 'snake', name: 'A snake', budgets: null, spots: null, rawDraftPicks: [], draftedPlayers: [], myTeam: [], settings: { ...d.settings, type: 'snake' } };
            localStorage.setItem('mds_drafts', JSON.stringify([snake, d]));
            localStorage.setItem('mds_active_draft_id', 'snake');
        });
        await page.reload();
        await showTab(page, 'board');
        await expect(page.locator('#draftMatrixHead')).toBeHidden();
        await page.locator('#draftProfileSelect').selectOption(DRAFT_ID);
        await expect(page.locator('#draftMatrixHead')).toBeVisible();
        await page.waitForTimeout(300);
        expect(await page.evaluate(() => Math.abs(document.querySelector('.draft-col-header').getBoundingClientRect().left - document.querySelector('.draft-cell').getBoundingClientRect().left))).toBeLessThan(1);
        await expectClean(page, state);
    });

    test('a full roster gets no Draft Recap, whose grades go by pick number', async ({ page }) => {
        const { state } = await syncAuction(page, { picks: PICKS });
        await page.evaluate(() => {
            const drafts = JSON.parse(localStorage.getItem('mds_drafts'));
            drafts.forEach((d) => { d.limits = { ...d.limits, TOTAL: 1 }; });
            localStorage.setItem('mds_drafts', JSON.stringify(drafts));
        });
        await page.reload();
        await showTab(page, 'team');
        await expect(page.locator('#myTeamList')).toContainText('Bijan Robinson');
        await expect(page.locator('#myTeamList .roster-price')).toHaveText(['$71']);
        await expect(page.locator('#draftRecapCard')).toBeHidden();
        await expect(page.locator('#exportRecapContainer')).toBeHidden();
        await expectClean(page, state);
    });

    test('saving a setting keeps it an auction, and one synced before this shows what was spent', async ({ page }) => {
        const { state } = await syncAuction(page, { picks: PICKS });
        await showTab(page, 'setup');
        await page.locator('#leagueRounds').evaluate(el => { el.value = '9'; }); // your roster slots change it; Sleeper's 3 still counts
        await page.getByRole('button', { name: 'Save Settings' }).first().click();
        await showTab(page, 'board');
        expect((await columns(page))[0][0]).toBe('mds_test Team | $129 left | Max $128');
        await page.evaluate(() => {
            const drafts = JSON.parse(localStorage.getItem('mds_drafts'));
            drafts.forEach((d) => { delete d.budgets; });
            localStorage.setItem('mds_drafts', JSON.stringify(drafts));
        });
        await page.reload();
        await showTab(page, 'board');
        expect((await columns(page)).map(c => c[0])).toEqual(['mds_test Team | $71 spent', 'Rival Team | $65 spent']);
        await showTab(page, 'tracker');
        expect(await inTracker(page)).toBe('$71 spent');
        await expectClean(page, state);
    });
});
