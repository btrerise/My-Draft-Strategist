// Renewed Sleeper leagues (improvements F35, round 2, js/mls/leagues/renewal.js). A commissioner's renewal makes a new
// league with a new id (previous_league_id: the old one). The saved league follows it: synced by its old id once that
// season is complete, or met by its new id in Import All, it moves to the new id, keeping its settings, instead of
// going stale or being saved twice. Its draft years come from the new league (still pre_draft: this year's draft).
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
    return { active: State.activeLeagueId, leagues: State.leagues.map(l => ({ id: l.leagueId, from: l.renewedFrom || null, paid: !!l.paid, draftYears: l.draftYears })) };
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

test.describe('A renewed Sleeper league', () => {
    test('a complete league\'s sync follows it to the new season\'s league and keeps its settings', async ({ page }) => {
        const { state, sleeper } = await syncedDynasty(page);
        expect((await saved(page)).leagues).toEqual([{ id: FIXTURE_LEAGUE_ID, from: null, paid: true, draftYears: [2027, 2028, 2029] }]);

        sleeper.status = 'complete';
        sleeper.nextSeason = [{ league_id: RENEWED_ID, previous_league_id: FIXTURE_LEAGUE_ID, name: 'Fixture League' }];
        const asked = page.waitForRequest(new RegExp(`/league/${RENEWED_ID}/traded_picks$`));
        await showTab(page, 'roster');
        await page.locator('#rosterSyncBtn').click();
        await asked;
        await page.waitForLoadState('networkidle');
        await expect.poll(async () => (await saved(page)).active).toBe(RENEWED_ID);
        expect((await saved(page)).leagues).toEqual([{ id: RENEWED_ID, from: FIXTURE_LEAGUE_ID, paid: true, draftYears: [2027, 2028, 2029] }]);
        await expect(page.locator('#headerLeagueSelect')).toHaveValue(RENEWED_ID);
        await expect(page.locator('.toast-message').filter({ hasText: 'Fixture League was renewed on Sleeper: it now syncs its 2027 season.' })).toBeVisible();
        const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('mls_leagues')).map(l => l.leagueId));
        expect(stored).toEqual([RENEWED_ID]);
        await expectClean(page, state);
    });

    test('Sync All follows it too, and you stay on it', async ({ page }) => {
        const { state, sleeper } = await syncedDynasty(page);
        sleeper.status = 'complete';
        sleeper.nextSeason = [{ league_id: RENEWED_ID, previous_league_id: FIXTURE_LEAGUE_ID, name: 'Fixture League' }];
        await showTab(page, 'setup');
        await page.click('#syncAllBtn');
        await expect(page.locator('#syncAllBtn')).toBeEnabled();
        await page.waitForLoadState('networkidle');
        const after = await saved(page);
        expect(after.leagues.map(l => [l.id, l.from])).toEqual([[RENEWED_ID, FIXTURE_LEAGUE_ID]]);
        expect(after.active).toBe(RENEWED_ID);
        await expect(page.locator('#headerLeagueSelect')).toHaveValue(RENEWED_ID);
        expect(sleeper.asked).toBe(1);
        await expectClean(page, state);
    });

    test('Import All meets the renewed league by its new id: the saved league moves, not a second copy', async ({ page }) => {
        const { state } = await syncedDynasty(page);
        await page.route(/api\.sleeper\.app\/v1\/user\/\d+\/leagues\/nfl\/\d+$/, r =>
            r.fulfill({ json: [{ league_id: RENEWED_ID, previous_league_id: FIXTURE_LEAGUE_ID, name: 'Fixture League' }] }));
        await page.click('#importAllLeaguesBtn');
        await expect(page.locator('.toast-message').filter({ hasText: 'Imported 1 league' })).toBeVisible();
        await page.waitForLoadState('networkidle');
        const after = await saved(page);
        expect(after.leagues).toEqual([{ id: RENEWED_ID, from: FIXTURE_LEAGUE_ID, paid: true, draftYears: [2027, 2028, 2029] }]);
        expect(after.active).toBe(RENEWED_ID);
        await expectClean(page, state);
    });

    test('a league that isn\'t complete yet doesn\'t ask for next season\'s leagues', async ({ page }) => {
        const { state, sleeper } = await syncedDynasty(page);
        sleeper.status = 'post_season';
        await showTab(page, 'roster');
        await page.locator('#rosterSyncBtn').click();
        await page.waitForLoadState('networkidle');
        await expect(page.locator('#rosterSyncBtn')).toHaveText('Sync Sleeper Waivers & Trades');
        expect(sleeper.asked).toBe(0);
        expect((await saved(page)).leagues.map(l => l.id)).toEqual([FIXTURE_LEAGUE_ID]);
        await expectClean(page, state);
    });
});
