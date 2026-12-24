// Draft Strategist's Live Sync (improvements Q2a): it asks nothing while the page is hidden, never has two checks waiting
// at once, takes back a pick undone in Sleeper, and leaves you on the draft you switched to.
import { test, expect } from '@playwright/test';
import { openApp, expectClean, RANKINGS_CSV, FIXTURE_LEAGUE_ID, confirmMdsPreview } from './helpers.mjs';

const DRAFT_ID = '1100000000000000001';
const ME = '900001', RIVAL = '900002';
const NAMES = { 9509: ['Bijan', 'Robinson', 'RB', 'ATL'], 4866: ["Ja'Marr", 'Chase', 'WR', 'CIN'], 4984: ['Josh', 'Allen', 'QB', 'BUF'] };
const pick = (pick_no, player_id, picked_by) => {
    const [first_name, last_name, position, team] = NAMES[player_id];
    return { pick_no, round: Math.ceil(pick_no / 2), draft_slot: picked_by === ME ? 1 : 2, player_id: String(player_id), picked_by, metadata: { first_name, last_name, position, team } };
};

/** A draft Sleeper answers for. Change `picks`, `draft` or `hold` (a promise the picks wait for) as the test goes. */
async function stubDraft(page) {
    const sleeper = {
        picks: [pick(1, 9509, ME), pick(2, 4866, RIVAL)],
        draft: { draft_id: DRAFT_ID, league_id: FIXTURE_LEAGUE_ID, status: 'drafting', season: '2026', settings: { teams: 2, rounds: 15 }, draft_order: { [ME]: 1, [RIVAL]: 2 }, metadata: {} },
        hold: null, status: 200, asked: 0, draftAsked: 0,
    };
    await page.route(new RegExp(`api\\.sleeper\\.app/v1/draft/${DRAFT_ID}(/picks)?$`), async (route) => {
        const isPicks = route.request().url().endsWith('/picks');
        if (isPicks) sleeper.asked++; else sleeper.draftAsked++;
        const body = JSON.stringify(isPicks ? sleeper.picks : sleeper.draft);
        if (isPicks && sleeper.hold) await sleeper.hold;
        await route.fulfill({ status: isPicks ? sleeper.status : 200, contentType: 'application/json', body }).catch(() => {});
    });
    return sleeper;
}

const setLive = (page, on) => page.evaluate((checked) => {
    const el = document.getElementById('autoSyncToggle');
    el.checked = checked;
    el.dispatchEvent(new Event('change'));
}, on);

const setHidden = (page, hidden) => page.evaluate((value) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => value });
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (value ? 'hidden' : 'visible') });
    document.dispatchEvent(new Event('visibilitychange'));
}, hidden);

/** The names marked taken, and yours, in the draft you're on. */
const board = (page) => page.evaluate(() => {
    const active = localStorage.getItem('mds_active_draft_id');
    const draft = JSON.parse(localStorage.getItem('mds_drafts')).find(d => d.draftId === active);
    const pool = JSON.parse(localStorage.getItem('mds_players_' + active) || localStorage.getItem('mds_players'));
    const names = (ids) => ids.map(id => pool.find(p => p.id === id)?.name).sort();
    return { active, taken: names(draft.draftedPlayers), mine: names(draft.myTeam) };
});

/** Rankings in, Live Sync on, its first sync answered, and the page's timers in the test's hands. */
async function startLive(page) {
    const state = await openApp(page, '/');
    await page.fill('#csvPasteArea', RANKINGS_CSV);
    await page.getByRole('button', { name: 'Process Pasted Data' }).click();
    await confirmMdsPreview(page);
    await page.waitForLoadState('networkidle');
    const sleeper = await stubDraft(page);
    await page.clock.install();
    await page.fill('#sleeperUsername', 'mds_test');
    await page.fill('#sleeperDraftId', DRAFT_ID);
    await setLive(page, true);
    await expect.poll(async () => (await board(page)).taken).toEqual(['Bijan Robinson', "Ja'Marr Chase"]);
    return { state, sleeper };
}

/** Runs the page's clock on by `n` checks, letting each one's answer arrive. */
async function ticks(page, n) {
    for (let i = 0; i < n; i++) {
        await page.clock.runFor(3000);
        await page.waitForTimeout(100);
    }
}

test.describe('Live Sync (improvements Q2a)', () => {
    test('a hidden page asks Sleeper for nothing, and carries on when you come back', async ({ page }) => {
        const { state, sleeper } = await startLive(page);
        await ticks(page, 2);
        const visible = sleeper.asked;
        expect(visible, 'one check every 3 seconds while you look').toBe(3);

        await setHidden(page, true);
        await ticks(page, 5);
        expect(sleeper.asked, 'no checks while hidden').toBe(visible);
        await expect(page.locator('#headerSyncBtn'), 'still on, and not called stalled').toHaveClass(/is-live/);
        await expect(page.locator('#headerSyncBtn')).not.toHaveClass(/is-stalled/);

        sleeper.picks.push(pick(3, 4984, RIVAL));
        await setHidden(page, false); // the page's clock stands still: this is the check made at once
        await expect.poll(async () => (await board(page)).taken).toEqual(['Bijan Robinson', "Ja'Marr Chase", 'Josh Allen']);
        expect(sleeper.asked).toBe(visible + 1);
        await ticks(page, 2);
        expect(sleeper.asked, 'then every 3 seconds').toBe(visible + 3);
        await expectClean(page, state);
    });

    test('coming back does not wait for a check from before you left, and drops its old answer', async ({ page }) => {
        const { state, sleeper } = await startLive(page);
        let release;
        sleeper.hold = new Promise((r) => { release = r; });
        await ticks(page, 1); // this one's answer has two picks
        await setHidden(page, true);
        sleeper.hold = null;
        sleeper.picks.push(pick(3, 4984, RIVAL));
        await setHidden(page, false);
        await expect.poll(async () => (await board(page)).taken).toContain('Josh Allen');
        release();
        await page.waitForTimeout(300);
        expect((await board(page)).taken, 'the old answer does not undo the new pick').toContain('Josh Allen');
        await expectClean(page, state);
    });

    test('a slow answer never has a second check waiting behind it', async ({ page }) => {
        const { state, sleeper } = await startLive(page);
        const before = sleeper.asked;
        let release;
        sleeper.hold = new Promise((r) => { release = r; });
        await ticks(page, 4);
        expect(sleeper.asked - before, 'one request waiting, not four').toBe(1);
        await expect(page.locator('#headerSyncBtn'), 'and the pill says so').toHaveClass(/is-stalled/);
        sleeper.hold = null;
        release();
        await page.waitForTimeout(200);
        await ticks(page, 1);
        expect(sleeper.asked - before, 'then the checks go on').toBe(2);
        await expect(page.locator('#headerSyncBtn')).not.toHaveClass(/is-stalled/);
        await expectClean(page, state);
    });

    test('checks that fail still say stalled, and one cut off by leaving the page does not count', async ({ page }) => {
        const { sleeper } = await startLive(page);
        let release;
        sleeper.status = 500;
        await ticks(page, 1); // one real miss; a second would say stalled
        sleeper.hold = new Promise((r) => { release = r; });
        await ticks(page, 1);
        await setHidden(page, true);
        release();
        await page.waitForTimeout(300);
        await expect(page.locator('#headerSyncBtn')).not.toHaveClass(/is-stalled/);
        sleeper.hold = null;
        await setHidden(page, false);
        await expect(page.locator('#headerSyncBtn')).toHaveClass(/is-stalled/);
    });

    test('a pick undone in Sleeper goes back to the pool; one you marked yourself stays', async ({ page }) => {
        const { state, sleeper } = await startLive(page);
        await page.evaluate(() => { // Lamar Jackson, marked by hand
            const { draftId } = JSON.parse(localStorage.getItem('mds_drafts')).find(d => d.draftId === localStorage.getItem('mds_active_draft_id'));
            const pool = JSON.parse(localStorage.getItem('mds_players_' + draftId) || localStorage.getItem('mds_players'));
            const btn = document.createElement('button');
            btn.dataset.action = 'draftPlayer';
            btn.dataset.id = pool.find(p => p.name === 'Lamar Jackson').id;
            btn.dataset.mine = 'true';
            document.getElementById('main').append(btn);
            btn.click();
            btn.remove();
        });
        expect((await board(page)).taken).toContain('Lamar Jackson');

        sleeper.picks.pop(); // Chase's pick undone
        await ticks(page, 1);
        await expect.poll(async () => (await board(page)).taken).toEqual(['Bijan Robinson', 'Lamar Jackson']);

        sleeper.picks = [pick(1, 4984, ME)]; // undone and made again as another player: the count is the same
        await ticks(page, 1);
        await expect.poll(async () => (await board(page)).taken).toEqual(['Josh Allen', 'Lamar Jackson']);
        expect((await board(page)).mine).toEqual(['Josh Allen', 'Lamar Jackson']);

        sleeper.picks = []; // every pick undone
        await ticks(page, 1);
        await expect.poll(async () => (await board(page)).taken).toEqual(['Lamar Jackson']);
        await expectClean(page, state);
    });

    test('switching drafts while a check is on its way keeps you on the draft you chose', async ({ page }) => {
        const { state, sleeper } = await startLive(page);
        let release;
        sleeper.hold = new Promise((r) => { release = r; });
        sleeper.picks.push(pick(3, 4984, RIVAL));
        await ticks(page, 1);
        await page.selectOption('#draftProfileSelect', 'draft_default');
        sleeper.hold = null;
        release();
        await page.waitForTimeout(300);
        expect((await board(page)).active).toBe('draft_default');
        await expect(page.locator('#draftProfileSelect')).toHaveValue('draft_default');
        await expectClean(page, state);
    });

    const doneToast = (page) => page.locator('.toast-message').filter({ hasText: 'Draft complete. Live Sync is off.' });

    test('when Sleeper says the draft is complete, the last pick lands and Live Sync turns itself off', async ({ page }) => {
        const { state, sleeper } = await startLive(page);
        await ticks(page, 2);
        expect(sleeper.draftAsked, 'the status is not asked with every check').toBe(1);
        sleeper.picks.push(pick(3, 4984, RIVAL));
        sleeper.draft.status = 'complete';
        await ticks(page, 20); // the status is asked for once a minute
        await expect(doneToast(page)).toHaveCount(1);
        await expect(page.locator('#headerSyncBtn')).not.toHaveClass(/is-live/);
        for (const id of ['autoSyncToggle', 'trackerSyncToggle', 'boardSyncToggle']) await expect(page.locator(`#${id}`)).not.toBeChecked();
        expect((await board(page)).taken).toContain('Josh Allen');
        await expect(page.locator('#pickTracker'), 'ended with picks to spare').toHaveText('Draft complete');

        const asked = sleeper.asked + sleeper.draftAsked;
        await ticks(page, 25);
        expect(sleeper.asked + sleeper.draftAsked, 'nothing is asked after the end').toBe(asked);
        await expectClean(page, state);
    });

    test('the last pick of the last round ends Live Sync at once, without waiting for the status', async ({ page }) => {
        const { state, sleeper } = await startLive(page);
        sleeper.draft.settings.rounds = 2; // 2 teams: 4 picks
        await setLive(page, false);
        await setLive(page, true);
        await ticks(page, 1);
        await expect(doneToast(page)).toHaveCount(0);
        await expect(page.locator('#pickTracker')).toHaveText('Pick: 2.01');
        sleeper.picks.push(pick(3, 4984, RIVAL), { ...pick(4, 4984, ME), player_id: '17', metadata: { first_name: 'Justin', last_name: 'Tucker', position: 'K', team: 'BAL' } });
        await ticks(page, 1);
        await expect(doneToast(page)).toHaveCount(1);
        await expect(page.locator('#headerSyncBtn')).not.toHaveClass(/is-live/);
        expect((await board(page)).taken).toContain('Justin Tucker');
        await expect(page.locator('#pickTracker'), 'not pick 3.01, which does not exist').toHaveText('Draft complete');

        // Turned on again for a finished draft: it syncs once, says so again, and stops.
        await setLive(page, true);
        await expect(page.locator('#headerSyncBtn')).not.toHaveClass(/is-live/);
        await expectClean(page, state);
    });

    test('leaving before the first sync answers: coming back asks for that draft again at once', async ({ page }) => {
        const { sleeper } = await startLive(page);
        await setLive(page, false);
        await page.waitForTimeout(200);
        let release;
        sleeper.hold = new Promise((r) => { release = r; });
        await setLive(page, true);
        await page.waitForTimeout(300);
        const asked = sleeper.asked;
        await setHidden(page, true);
        sleeper.hold = null;
        sleeper.picks.push(pick(3, 4984, RIVAL));
        await setHidden(page, false);
        await expect.poll(async () => (await board(page)).taken).toContain('Josh Allen');
        expect(sleeper.asked).toBe(asked + 1);
        release();
    });

    test('no list from Sleeper is a missed check, not an empty board; a pick moved to your team is yours', async ({ page }) => {
        const { sleeper } = await startLive(page);
        const { picks } = sleeper;
        sleeper.picks = null;
        await ticks(page, 2);
        await expect(page.locator('#headerSyncBtn')).toHaveClass(/is-stalled/);
        expect((await board(page)).taken).toHaveLength(2);

        // The commissioner gives the rival's pick to your roster: only roster_id changes.
        sleeper.draft.slot_to_roster_id = { 1: 1, 2: 2 };
        await setLive(page, false);
        sleeper.picks = picks.map((p) => ({ ...p, roster_id: p.draft_slot }));
        await setLive(page, true);
        await expect.poll(async () => (await board(page)).mine).toEqual(['Bijan Robinson']);
        sleeper.picks = sleeper.picks.map((p) => ({ ...p, roster_id: 1 }));
        await ticks(page, 1);
        await expect.poll(async () => (await board(page)).mine).toEqual(['Bijan Robinson', "Ja'Marr Chase"]);
    });

    test('looking at a finished draft leaves Live Sync on for the one you are in', async ({ page }) => {
        const { sleeper } = await startLive(page);
        await page.evaluate(() => { // last week's finished draft, saved beside it
            const drafts = JSON.parse(localStorage.getItem('mds_drafts'));
            drafts.push({ ...drafts.find(d => d.draftId === localStorage.getItem('mds_active_draft_id')), draftId: '1100000000000000002', name: 'Finished', complete: true });
            localStorage.setItem('mds_drafts', JSON.stringify(drafts));
        });
        await page.reload();
        await page.waitForLoadState('networkidle');
        await setLive(page, true);
        await ticks(page, 1);
        await page.selectOption('#draftProfileSelect', '1100000000000000002');
        await expect(page.locator('#pickTracker')).toHaveText('Draft complete');
        const asked = sleeper.asked;
        await ticks(page, 3);
        expect(sleeper.asked, 'nothing to ask about a finished draft').toBe(asked);
        await expect(doneToast(page)).toHaveCount(0);
        await expect(page.locator('#headerSyncBtn')).toHaveClass(/is-live/);

        await page.selectOption('#draftProfileSelect', DRAFT_ID);
        sleeper.picks.push(pick(3, 4984, RIVAL));
        await ticks(page, 1);
        await expect.poll(async () => (await board(page)).taken).toContain('Josh Allen');
    });

    test('deleting the draft it follows turns it off, and the draft stays gone', async ({ page }) => {
        const { state, sleeper } = await startLive(page);
        await page.locator('#savedDrafts summary').click();
        await expect(page.locator('#savedDraftsList')).toContainText('Sleeper 2026, 2 of 30 picks, open now');
        await page.locator(`.saved-draft-delete[data-draft-id="${DRAFT_ID}"]`).click();
        await page.locator('#mds-confirm-overlay').getByRole('button', { name: 'Delete Draft' }).click();
        await expect(page.locator('#draftProfileLabel')).toHaveText('Main Draft');
        await expect(page.locator('#autoSyncToggle')).not.toBeChecked();
        const asked = sleeper.asked;
        await ticks(page, 2);
        expect(sleeper.asked).toBe(asked);
        await expect(page.locator('#draftProfileSelect option')).toHaveText(['Main Draft']);
        await expect(page.locator('#sleeperDraftId')).toHaveValue('');
        await expectClean(page, state);
    });

    test('a deleted draft does not come back with Sync, or with an answer that was on its way', async ({ page }) => {
        const { state, sleeper } = await startLive(page);
        await setLive(page, false);
        const syncBtn = page.locator('#syncBtn');
        const deleteIt = async () => {
            await page.locator(`.saved-draft-delete[data-draft-id="${DRAFT_ID}"]`).click();
            await page.locator('#mds-confirm-overlay').getByRole('button', { name: 'Delete Draft' }).click();
            await expect(page.locator('#draftProfileSelect option')).toHaveCount(2);
        };
        await page.locator('[data-action="createManualDraft"]').click();
        await page.locator('#savedDrafts summary').click();
        await deleteIt();
        await expect(page.locator('#sleeperDraftId')).toHaveValue('');

        await page.fill('#sleeperUsername', 'mds_test');
        await page.fill('#sleeperDraftId', DRAFT_ID);
        await syncBtn.click();
        await expect(page.locator('#draftProfileSelect option')).toHaveCount(3);
        await page.clock.runFor(3000);
        let release;
        sleeper.hold = new Promise((r) => { release = r; });
        const asked = sleeper.asked;
        await page.fill('#sleeperDraftId', DRAFT_ID);
        await syncBtn.click();
        await expect.poll(() => sleeper.asked).toBe(asked + 1);
        await deleteIt();
        release();
        await expect(syncBtn).toHaveText('Sync Sleeper Draft');
        await page.waitForTimeout(300);
        await expect(page.locator('#draftProfileSelect option')).toHaveCount(2);
        await expectClean(page, state);
    });
});
