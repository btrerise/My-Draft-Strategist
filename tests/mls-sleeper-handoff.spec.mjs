// Draft Strategist's hand-off of a Sleeper draft (improvements F21): it arrives as its synced Sleeper league, not as a
// manual copy. Mock and manual drafts still become manual leagues (mls-leagues.spec.mjs).
import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { openApp, expectClean, showTab, seedMls, FIXTURE_LEAGUE_ID } from './helpers.mjs';

const LEAGUE = JSON.parse(readFileSync(new URL('./fixtures/sleeper/league.json', import.meta.url), 'utf8'));
const DRAFT_ID = '2000000000000000001';
const HANDOFF_KEY = 'shared_handoff_roster';
const toast = (page, text) => page.locator('.toast-message').filter({ hasText: text });
const banner = (page) => page.locator('#handoffBanner');
const leagues = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('mls_leagues') || '[]'));
const pending = (page) => page.evaluate((k) => localStorage.getItem(k), HANDOFF_KEY);

// Syncs a Sleeper draft in Draft Strategist and sends it over. `leagueId: null` is a mock draft.
async function draftAndSend(page, { leagueId = FIXTURE_LEAGUE_ID, rounds = 1, status = 'complete' } = {}) {
    const pick = (pick_no, player_id, first_name, last_name, position, picked_by) => ({ pick_no, round: 1, draft_slot: pick_no, roster_id: pick_no, player_id, picked_by,
        metadata: { first_name, last_name, position, team: 'ATL' } });
    const answers = {
        [`/v1/draft/${DRAFT_ID}`]: { draft_id: DRAFT_ID, league_id: leagueId, status, settings: { teams: 2, rounds },
            draft_order: { 900001: 1, 900002: 2 }, slot_to_roster_id: { 1: 1, 2: 2 }, metadata: { name: 'Mock' } },
        [`/v1/draft/${DRAFT_ID}/picks`]: [pick(1, '9509', 'Bijan', 'Robinson', 'RB', '900001'), pick(2, '4866', 'Saquon', 'Barkley', 'RB', '900002')],
    };
    await page.route((url) => url.hostname === 'api.sleeper.app' && url.pathname in answers, (route) =>
        route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(answers[new URL(route.request().url()).pathname]) }));
    await page.fill('#sleeperUsername', 'mds_test');
    await page.fill('#sleeperDraftId', DRAFT_ID);
    await page.click('#syncBtn');
    await expect(page.locator('#syncBtn')).toContainText('Sync Complete!');
    await showTab(page, 'team');
    await page.click('#sendToLineupBtn');
    await page.waitForURL('**/lineup/**');
    await page.waitForLoadState('networkidle');
}

// Puts a hand-off in storage and reloads, for the cases that start in Lineup Strategist.
async function arriveWith(page, extra = {}) {
    await page.evaluate(([k, p]) => localStorage.setItem(k, JSON.stringify(p)), [HANDOFF_KEY, {
        sourceLeagueName: 'Fixture League', players: [{ name: 'Bijan Robinson', pos: 'RB', team: 'ATL' }], reqs: null,
        leagueId: FIXTURE_LEAGUE_ID, username: 'mds_test', stillDrafting: false, ...extra,
    }]);
    await page.reload();
    await page.waitForLoadState('networkidle');
    await expect(banner(page)).toBeVisible();
}

test.describe('Sleeper draft hand-off', () => {
    test('a finished Sleeper draft arrives as its synced league', async ({ page }) => {
        const state = await openApp(page, '/');
        await draftAndSend(page);
        await expect(banner(page)).toContainText('"Fixture League" is drafted. Add it from Sleeper?');
        await banner(page).getByRole('button', { name: 'Add League' }).click();
        await expect(toast(page, /Added "Fixture League" from Sleeper with \d+ players\./)).toBeVisible();
        await expect(banner(page)).toBeHidden();
        expect(await pending(page)).toBeNull();
        const saved = await leagues(page);
        expect(saved.map(l => l.leagueId)).toEqual([FIXTURE_LEAGUE_ID]);
        expect(saved[0].lastSyncedAt).toBeTruthy();
        expect(new Set(Object.values(saved[0].globalRosterMap)).size, 'both teams\' rosters').toBe(2);
        await expect(page.locator('#headerLeagueSelect')).toContainText('Fixture League');
        await expectClean(page, state);
    });

    test('a draft that ended with spots unfilled counts as finished', async ({ page }) => {
        const state = await openApp(page, '/');
        await draftAndSend(page, { rounds: 15 });
        await expect(banner(page)).toContainText('"Fixture League" is drafted.');
        await expectClean(page, state);
    });

    test('a hand-off whose players could not be named still offers its league', async ({ page }) => {
        const state = await openApp(page, '/lineup/');
        await arriveWith(page, { players: [] });
        await expect(banner(page).getByRole('button', { name: 'Add League' })).toBeVisible();
        await expectClean(page, state);
    });

    test('switching leagues while it syncs leaves you on the one you picked', async ({ page }) => {
        const state = await openApp(page, '/lineup/');
        await seedMls(page);
        await page.evaluate(() => {
            const all = JSON.parse(localStorage.getItem('mls_leagues'));
            localStorage.setItem('mls_leagues', JSON.stringify([...all, { ...all[0], leagueId: 'manual_1', name: 'Other' }]));
        });
        await arriveWith(page);
        let answer;
        const held = new Promise(done => { answer = done; });
        await page.route(new RegExp(`/v1/league/${FIXTURE_LEAGUE_ID}/rosters$`), async (route) => { await held; await route.fallback(); });
        await banner(page).getByRole('button', { name: 'Open and Sync' }).click();
        await page.locator('#headerLeagueSelect').selectOption('manual_1');
        answer();
        await expect(toast(page, 'Synced "Fixture League" from Sleeper.')).toBeVisible();
        await expect(page.locator('#headerLeagueSelect')).toHaveValue('manual_1');
        await expect(banner(page)).toBeHidden();
        await expectClean(page, state);
    });

    test('a renewed league saved as last season\'s: Not now keeps the hand-off, moving it offers to open it', async ({ page }) => {
        const state = await openApp(page, '/lineup/');
        await seedMls(page);
        await page.evaluate(() => {
            const all = JSON.parse(localStorage.getItem('mls_leagues'));
            all[0].leagueId = '999';
            localStorage.setItem('mls_leagues', JSON.stringify(all));
            localStorage.setItem('mls_active_league', '999');
        });
        await page.route(new RegExp(`/v1/league/${FIXTURE_LEAGUE_ID}$`), (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ...LEAGUE, previous_league_id: '999' }) }));
        await arriveWith(page);
        const add = banner(page).getByRole('button', { name: 'Add League' });
        await add.click();
        await page.getByRole('button', { name: 'Not now' }).click();
        await expect(add).toBeVisible();
        expect(await pending(page)).not.toBeNull();
        await add.click();
        await page.getByRole('button', { name: 'Move league' }).click();
        await expect(banner(page).getByRole('button', { name: 'Open and Sync' })).toBeVisible();
        expect((await leagues(page)).map(l => l.leagueId)).toEqual([FIXTURE_LEAGUE_ID]);
        await expectClean(page, state);
    });

    test('a mock draft from Sleeper still becomes a manual league', async ({ page }) => {
        const state = await openApp(page, '/');
        await draftAndSend(page, { leagueId: null });
        await banner(page).getByRole('button', { name: 'Import as New League' }).click();
        await expect(toast(page, /Imported ".*" with 1 players\./)).toBeVisible();
        expect((await leagues(page))[0].leagueId).toMatch(/^handoff_/);
        await expectClean(page, state);
    });

    test('a league already here is opened and synced, not copied, and keeps what is yours', async ({ page }) => {
        const state = await openApp(page, '/lineup/');
        await seedMls(page);
        const roster = await page.evaluate(() => {
            const all = JSON.parse(localStorage.getItem('mls_leagues'));
            const size = all[0].roster.length;
            all[0].paid = true;
            all[0].roster.pop(); // as it was before the draft's last pick
            all.push({ ...all[0], leagueId: 'manual_1', name: 'Other', paid: false });
            localStorage.setItem('mls_leagues', JSON.stringify(all));
            localStorage.setItem('mls_active_league', 'manual_1');
            return size;
        });
        await arriveWith(page);
        await expect(banner(page)).toContainText('"Fixture League" is already here.');
        await banner(page).getByRole('button', { name: 'Open and Sync' }).click();
        await expect(toast(page, 'Opened "Fixture League". 1 new player from Sleeper.')).toBeVisible();
        const saved = await leagues(page);
        expect(saved.map(l => l.leagueId)).toEqual([FIXTURE_LEAGUE_ID, 'manual_1']);
        expect(saved[0].roster).toHaveLength(roster);
        expect(saved[0].paid).toBe(true);
        await expect(page.locator('#headerLeagueSelect')).toHaveValue(FIXTURE_LEAGUE_ID);
        await expectClean(page, state);
    });

    test('the added league\'s card scrolls to just under the header, below a long list', async ({ page }) => {
        const state = await openApp(page, '/lineup/');
        await page.evaluate(() => localStorage.setItem('mls_leagues', JSON.stringify(Array.from({ length: 15 }, (_, i) => (
            { leagueId: `manual_${i}`, name: `Other ${i}`, username: 'Manual', reqs: { QB: 1 }, roster: [], globalRosterMap: {}, rosRankings: [], weeklyRankings: [] })))));
        await arriveWith(page);
        const button = await page.locator('#handoffBannerBtn').boundingBox();
        if (page.viewportSize().width < 600) expect(button.height).toBeGreaterThanOrEqual(44);
        await banner(page).getByRole('button', { name: 'Add League' }).click();
        await expect(toast(page, 'Added "Fixture League" from Sleeper')).toBeVisible();
        const card = page.locator(`.mls-lc-card[data-league-id="${FIXTURE_LEAGUE_ID}"]`);
        await expect.poll(() => card.evaluate(el => Math.abs(el.getBoundingClientRect().top - document.querySelector('.header').getBoundingClientRect().bottom - 8))).toBeLessThan(3);
        await expectClean(page, state);
    });

    test('a league that moved to its renewed season is the one opened', async ({ page }) => {
        const state = await openApp(page, '/lineup/');
        await seedMls(page);
        await page.evaluate(() => {
            const all = JSON.parse(localStorage.getItem('mls_leagues'));
            all[0].renewedFrom = '999';
            localStorage.setItem('mls_leagues', JSON.stringify(all));
        });
        await arriveWith(page, { leagueId: '999' });
        await banner(page).getByRole('button', { name: 'Open and Sync' }).click();
        await expect(toast(page, 'Opened "Fixture League". No new players on Sleeper yet.')).toBeVisible();
        expect((await leagues(page)).map(l => l.leagueId)).toEqual([FIXTURE_LEAGUE_ID]);
        await expectClean(page, state);
    });

    test('an unfinished draft adds the league with the roster Sleeper has so far', async ({ page }) => {
        const state = await openApp(page, '/');
        await page.route(new RegExp(`/v1/league/${FIXTURE_LEAGUE_ID}/rosters$`), (route) => route.fulfill({ status: 200, contentType: 'application/json',
            body: JSON.stringify([{ roster_id: 1, owner_id: '900001', players: null, starters: null, settings: {} }, { roster_id: 2, owner_id: '900002', players: null, starters: null, settings: {} }]) }));
        await draftAndSend(page, { rounds: 15, status: 'drafting' });
        await expect(banner(page)).toContainText('"Fixture League" is still drafting. Add it now, and your picks show up when you sync after the draft.');
        await banner(page).getByRole('button', { name: 'Add League' }).click();
        await expect(toast(page, 'Your roster is empty on Sleeper until the draft is over')).toBeVisible();
        const saved = await leagues(page);
        expect(saved.map(l => l.leagueId)).toEqual([FIXTURE_LEAGUE_ID]);
        expect(saved[0].roster).toEqual([]);
        for (const tab of ['roster', 'lineup', 'scoreboard', 'setup']) await showTab(page, tab);
        await expectClean(page, state);
    });

    test('an empty roster after a finished draft (chopped from a guillotine league) does not blame the draft', async ({ page }) => {
        const state = await openApp(page, '/lineup/');
        await page.route(new RegExp(`/v1/league/${FIXTURE_LEAGUE_ID}/rosters$`), (route) => route.fulfill({ status: 200, contentType: 'application/json',
            body: JSON.stringify([{ roster_id: 1, owner_id: '900001', players: [], starters: [], settings: {} }]) }));
        await arriveWith(page);
        await banner(page).getByRole('button', { name: 'Add League' }).click();
        await expect(toast(page, 'Added "Fixture League" from Sleeper. Your roster there is empty right now.')).toBeVisible();
        await expectClean(page, state);
    });

    test('a failed sync says so, adds nothing and can be tried again', async ({ page }) => {
        const state = await openApp(page, '/lineup/');
        await arriveWith(page);
        const url = new RegExp(`/v1/league/${FIXTURE_LEAGUE_ID}$`);
        await page.route(url, (route) => route.abort());
        await banner(page).getByRole('button', { name: 'Add League' }).click();
        await expect(toast(page, 'Sync Error:')).toBeVisible();
        expect(await leagues(page)).toEqual([]);
        expect(await pending(page)).not.toBeNull();
        await page.unroute(url);
        await banner(page).getByRole('button', { name: 'Add League' }).click();
        await expect(toast(page, 'Added "Fixture League" from Sleeper')).toBeVisible();
        expect(await pending(page)).toBeNull();
        state.errors.length = 0; // the refused request, logged on purpose
        await expectClean(page, state);
    });

    test('a league name is shown as text, never as markup', async ({ page }) => {
        const state = await openApp(page, '/lineup/');
        const name = '<img src=x onerror="window.hacked=1">';
        for (const leagueId of [FIXTURE_LEAGUE_ID, undefined]) {
            await arriveWith(page, { sourceLeagueName: name, leagueId });
            await expect(page.locator('#handoffBannerText')).toContainText(name);
            await expect(page.locator('#handoffBannerText img')).toHaveCount(0);
        }
        expect(await page.evaluate(() => window.hacked)).toBeUndefined();
        await expectClean(page, state);
    });
});
