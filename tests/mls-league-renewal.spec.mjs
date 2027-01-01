// Renewed Sleeper leagues (improvements F35, rounds 2-3, js/mls/leagues/renewal.js and renewalPrompt.js). A
// commissioner's renewal makes a new league with a new id (previous_league_id: the old one). A sync notices it (by the
// old id once that season is complete, or meeting the new id in Import All) and one window asks whether to move: Move
// moves the saved league to the new id, keeping its settings; Not now leaves it, and the next sync asks again. Its draft
// years then come from the new league (still pre_draft: this year's draft).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test, expect } from '@playwright/test';
import { openApp, expectClean, showTab, seedMls, FIXTURE_LEAGUE_ID } from './helpers.mjs';

test.use({ timezoneId: 'UTC', locale: 'en-US' });

const fixture = (name) => JSON.parse(readFileSync(fileURLToPath(new URL(`./fixtures/sleeper/${name}`, import.meta.url)), 'utf8'));
const RENEWED_ID = '1000000000000000099';

// The fixture league as a dynasty league: last season's (2026), and the one renewed from it (2027, before its draft).
const lastSeason = (status) => ({ ...fixture('league.json'), status, settings: { ...fixture('league.json').settings, type: 2 } });
const renewed = () => ({ ...lastSeason('pre_draft'), league_id: RENEWED_ID, season: '2027', previous_league_id: FIXTURE_LEAGUE_ID });

// What Sleeper answers: last season's status, and the next season's leagues. Changed by a test as it goes.
async function serve(page, sleeper) {
    await page.route(new RegExp(`api\\.sleeper\\.app/v1/league/${FIXTURE_LEAGUE_ID}$`), r => r.fulfill({ json: lastSeason(sleeper.status) }));
    await page.route(new RegExp(`api\\.sleeper\\.app/v1/league/${RENEWED_ID}$`), r => r.fulfill({ json: renewed() }));
    await page.route(/api\.sleeper\.app\/v1\/user\/\d+\/leagues\/nfl\/2027$/, r => { sleeper.asked++; r.fulfill({ json: sleeper.nextSeason }); });
}

const saved = (page) => page.evaluate(async () => {
    const { State } = await import('/js/mls/state.js');
    return { active: State.activeLeagueId, leagues: State.leagues.map(l => ({ id: l.leagueId, from: l.renewedFrom || null, waiting: l.renewal ? l.renewal.id : null, paid: !!l.paid, draftYears: l.draftYears })) };
});

async function syncedDynasty(page) {
    const state = await openApp(page, '/lineup/');
    const sleeper = { status: 'in_season', nextSeason: [], asked: 0 };
    await serve(page, sleeper);
    await seedMls(page);
    await page.evaluate(async () => {
        const { State } = await import('/js/mls/state.js');
        State.leagues[0].paid = true;
    });
    return { state, sleeper };
}

const RENEWED = [{ league_id: RENEWED_ID, previous_league_id: FIXTURE_LEAGUE_ID, name: 'Fixture League', season: '2027' }];
const dialog = (page) => page.locator('#mds-confirm-overlay');
const MOVED = [{ id: RENEWED_ID, from: FIXTURE_LEAGUE_ID, waiting: null, paid: true, draftYears: [2027, 2028, 2029] }];

async function syncRoster(page) {
    await showTab(page, 'roster');
    await page.locator('#rosterSyncBtn').click();
}

test.describe('A renewed Sleeper league', () => {
    test('a complete league\'s sync asks; Move moves it to the new season\'s league with its settings', async ({ page }) => {
        const { state, sleeper } = await syncedDynasty(page);
        expect((await saved(page)).leagues).toEqual([{ id: FIXTURE_LEAGUE_ID, from: null, waiting: null, paid: true, draftYears: [2027, 2028, 2029] }]);

        sleeper.status = 'complete';
        sleeper.nextSeason = RENEWED;
        await syncRoster(page);
        await expect(dialog(page)).toBeVisible();
        await expect(dialog(page).locator('h3')).toHaveText('League renewed for 2027');
        await expect(dialog(page)).toContainText("Last season's weeks stay on the Scoreboard, under 2026.");
        await expect(dialog(page).locator('.mls-league-picker-name')).toHaveText(['Fixture League']);
        await expect(dialog(page).locator('.mls-league-picker-note')).toHaveText(['2026 to 2027']);
        // One league: no Select all.
        await expect(dialog(page).locator('[data-picker-all]')).toHaveCount(0);
        // Nothing moved before you answer.
        expect((await saved(page)).leagues.map(l => [l.id, l.waiting])).toEqual([[FIXTURE_LEAGUE_ID, RENEWED_ID]]);

        const asked = page.waitForRequest(new RegExp(`/league/${RENEWED_ID}/traded_picks$`));
        await dialog(page).getByRole('button', { name: 'Move league' }).click();
        await asked;
        await expect(page.locator('.toast-message').filter({ hasText: 'Moved Fixture League to the new season.' })).toBeVisible();
        await page.waitForLoadState('networkidle');
        expect((await saved(page)).leagues).toEqual(MOVED);
        expect((await saved(page)).active).toBe(RENEWED_ID);
        await expect(page.locator('#headerLeagueSelect')).toHaveValue(RENEWED_ID);
        const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('mls_leagues')).map(l => l.leagueId));
        expect(stored).toEqual([RENEWED_ID]);
        await expectClean(page, state);
    });

    test('back a season later, Optimize\'s Sync finds the renewed league and asks (F79)', async ({ page }) => {
        const { sleeper } = await syncedDynasty(page);
        sleeper.status = 'complete';
        sleeper.nextSeason = RENEWED;
        await page.evaluate(async () => {
            const { State } = await import('/js/mls/state.js');
            State.currentNflSeason = '2027';
        });
        await showTab(page, 'lineup');
        await page.locator('#lineupTab [data-action="optimizeLineup"]').click();
        await expect(page.locator('#mds-toast .toast-message')).toHaveText('This lineup uses last season\u2019s roster. Sync to catch up.');
        await page.locator('#mds-toast .toast-action-btn').click();
        await expect(dialog(page).locator('h3')).toHaveText('League renewed for 2027');
        await dialog(page).getByRole('button', { name: 'Move league' }).click();
        await expect.poll(async () => (await saved(page)).active).toBe(RENEWED_ID);
    });

    test('Optimize\'s Sync doesn\'t say there\'s no new season when Sleeper didn\'t answer, or when you have it (F79)', async ({ page }) => {
        const { sleeper } = await syncedDynasty(page);
        sleeper.status = 'complete';
        await page.evaluate(async () => { (await import('/js/mls/state.js')).State.currentNflSeason = '2027'; });
        await showTab(page, 'lineup');
        const sync = async () => {
            await page.locator('#lineupTab [data-action="optimizeLineup"]').click();
            await expect(page.locator('#mds-toast .toast-message')).toHaveText('This lineup uses last season\u2019s roster. Sync to catch up.');
            await page.locator('#mds-toast .toast-action-btn').click();
        };
        const down = (r) => r.fulfill({ status: 500, body: '' });
        await page.route(/\/leagues\/nfl\/2027$/, down);
        await sync();
        await expect(page.locator('#mds-toast .toast-message')).toHaveText('Fixture League is synced, but Sleeper didn\u2019t say if it has a new season. Try again in a minute.');
        await page.unroute(/\/leagues\/nfl\/2027$/, down);
        sleeper.nextSeason = RENEWED;
        await page.evaluate(async (id) => {
            const { State } = await import('/js/mls/state.js');
            State.leagues.push({ ...structuredClone(State.leagues[0]), leagueId: id, name: 'Fixture League 2027', keptTwice: true });
            State.leagues[0].keptTwice = true;
        }, RENEWED_ID);
        await sync();
        await expect(page.locator('#mds-toast .toast-message')).toHaveText('Fixture League is synced. Its new season is already in your leagues.');
    });

    test('Not now leaves it on last season, and the next sync asks again', async ({ page }) => {
        const { state, sleeper } = await syncedDynasty(page);
        sleeper.status = 'complete';
        sleeper.nextSeason = RENEWED;
        await syncRoster(page);
        await dialog(page).getByRole('button', { name: 'Not now' }).click();
        await expect(dialog(page)).toBeHidden();
        await page.waitForLoadState('networkidle');
        expect((await saved(page)).leagues.map(l => [l.id, l.waiting])).toEqual([[FIXTURE_LEAGUE_ID, RENEWED_ID]]);
        // Unchecked, Move does nothing to offer: its button waits for a league.
        await page.locator('#rosterSyncBtn').click();
        await expect(dialog(page)).toBeVisible();
        await dialog(page).locator('input[type="checkbox"]').uncheck();
        await expect(dialog(page).getByRole('button', { name: 'Move league' })).toBeDisabled();
        await page.keyboard.press('Escape');
        await expect(dialog(page)).toBeHidden();
        expect((await saved(page)).leagues.map(l => l.id)).toEqual([FIXTURE_LEAGUE_ID]);
        await expectClean(page, state);
    });

    test('Sync all asks once for all of them, and you stay on your league', async ({ page }) => {
        const { state, sleeper } = await syncedDynasty(page);
        sleeper.status = 'complete';
        sleeper.nextSeason = RENEWED;
        await showTab(page, 'setup');
        await page.click('#syncAllBtn');
        await expect(dialog(page)).toBeVisible();
        await dialog(page).getByRole('button', { name: 'Move league' }).click();
        await expect(page.locator('.toast-message').filter({ hasText: 'Moved Fixture League to the new season.' })).toBeVisible();
        await page.waitForLoadState('networkidle');
        const after = await saved(page);
        expect(after.leagues).toEqual(MOVED);
        expect(after.active).toBe(RENEWED_ID);
        await expect(page.locator('#headerLeagueSelect')).toHaveValue(RENEWED_ID);
        expect(sleeper.asked).toBe(1);
        await expectClean(page, state);
    });

    test('Import all meets the renewed league by its new id: it asks, and doesn\'t add a second copy', async ({ page }) => {
        const { state } = await syncedDynasty(page);
        await page.route(/api\.sleeper\.app\/v1\/user\/\d+\/leagues\/nfl\/\d+$/, r => r.fulfill({ json: RENEWED }));
        await page.click('#importAllLeaguesBtn');
        await expect(dialog(page)).toBeVisible();
        expect((await saved(page)).leagues.map(l => [l.id, l.waiting])).toEqual([[FIXTURE_LEAGUE_ID, RENEWED_ID]]);
        await dialog(page).getByRole('button', { name: 'Move league' }).click();
        await expect(page.locator('.toast-message').filter({ hasText: 'Moved Fixture League to the new season.' })).toBeVisible();
        await page.waitForLoadState('networkidle');
        const after = await saved(page);
        expect(after.leagues).toEqual(MOVED);
        expect(after.active).toBe(RENEWED_ID);
        await expectClean(page, state);
    });

    test('a league that isn\'t complete yet doesn\'t ask Sleeper or you', async ({ page }) => {
        const { state, sleeper } = await syncedDynasty(page);
        sleeper.status = 'post_season';
        await syncRoster(page);
        await page.waitForLoadState('networkidle');
        await expect(page.locator('#rosterSyncBtn')).toHaveText('Sync Sleeper waivers & trades');
        expect(sleeper.asked).toBe(0);
        await expect(dialog(page)).toBeHidden();
        expect((await saved(page)).leagues.map(l => l.id)).toEqual([FIXTURE_LEAGUE_ID]);
        await expectClean(page, state);
    });

    test('two or more: Select all / Clear all, and each row\'s seasons and new name', async ({ page }) => {
        const { state } = await syncedDynasty(page);
        await page.evaluate(async () => {
            const { State } = await import('/js/mls/state.js');
            State.leagues.push({ ...State.leagues[0], leagueId: '77', name: 'Any Given Sunday' });
            State.leagues[0].renewal = { id: 'n0', season: 2027, name: 'Fixture League' };
            State.leagues[1].renewal = { id: 'n1', season: 2027, name: 'Any Given Sunday 2027' };
            (await import('/js/mls/leagues/renewalPrompt.js')).askAboutRenewals();
        });
        await expect(dialog(page).locator('h3')).toHaveText('2 leagues renewed for 2027');
        await expect(dialog(page).locator('.mls-league-picker-note')).toHaveText(['2026 to 2027', '2026 to 2027 \u00b7 renewed as Any Given Sunday 2027']);
        const all = dialog(page).locator('[data-picker-all]');
        const move = dialog(page).getByRole('button', { name: 'Move selected' });
        await expect(all).toHaveText('Clear all');
        await all.click();
        await expect(dialog(page).locator('input[type="checkbox"]:checked')).toHaveCount(0);
        await expect(all).toHaveText('Select all');
        await expect(move).toBeDisabled();
        await dialog(page).locator('input[type="checkbox"]').first().check();
        await expect(all).toHaveText('Select all');
        await expect(move).toBeEnabled();
        await all.click();
        await expect(dialog(page).locator('input[type="checkbox"]:checked')).toHaveCount(2);
        await expect(all).toHaveText('Clear all');
        await dialog(page).getByRole('button', { name: 'Not now' }).click();
        await expect(dialog(page)).toBeHidden();
        await expectClean(page, state);
    });
});
