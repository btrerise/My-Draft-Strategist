// Lineup Strategist's Sleeper sync for a team you co-manage, for a username with a space, and in one round trip
// (improvements F41).
import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { openApp, expectClean, showTab, FIXTURE_LEAGUE_ID, FIXTURE_LEAGUE2_ID } from './helpers.mjs';

const toast = (page, text) => page.locator('.toast-message').filter({ hasText: text });
const ROSTERS = JSON.parse(readFileSync(new URL('./fixtures/sleeper/league-rosters.json', import.meta.url), 'utf8'));
const json = (route, body, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

/** The fixture user (900001) co-manages roster 1, which someone else owns. */
const coManaged = (page) => page.route(/api\.sleeper\.app\/v1\/league\/\d+\/rosters$/, (route) =>
    json(route, ROSTERS.map(r => (r.roster_id === 1 ? { ...r, owner_id: '900009', co_owners: ['900001'] } : { ...r, co_owners: null }))));

const sync = async (page, username, leagueId = FIXTURE_LEAGUE_ID) => {
    await page.fill('#sleeperUsername', username);
    await page.fill('#sleeperLeagueId', leagueId);
    await page.click('#mainSyncBtn');
};
const savedLeagues = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('mls_leagues') || '[]'));

test('a league where you co-manage a team syncs with that team as yours', async ({ page }) => {
    const state = await openApp(page, '/lineup/');
    await coManaged(page);
    await sync(page, 'mds_test', FIXTURE_LEAGUE2_ID); // dynasty: its picks name their holder too
    await expect(page.locator('#headerLeagueSelect option')).toHaveCount(1);
    await expect.poll(async () => (await savedLeagues(page)).length).toBe(1);
    const [league] = await savedLeagues(page);
    expect(league.rosterId).toBe(1);
    expect(league.roster.length).toBeGreaterThan(0);
    const owners = new Set(Object.values(league.globalRosterMap));
    expect(owners.has('You')).toBe(true);
    expect(owners.has('Unknown Team')).toBe(false);
    expect(JSON.stringify(league.picks)).toContain('You');
    expect(JSON.stringify(league.picks)).not.toContain('Unknown Team');
    await showTab(page, 'roster');
    await expect(page.locator('#rosterTab')).toContainText('Josh Allen');
    await expectClean(page, state);
});

test('Import All fills in a team you co-manage', async ({ page }) => {
    const state = await openApp(page, '/lineup/');
    await coManaged(page);
    const asked = [];
    page.on('request', (r) => { const u = new URL(r.url()); if (u.hostname === 'api.sleeper.app') asked.push(u.pathname); });
    await page.fill('#sleeperUsername', 'mds_test');
    await page.click('#importAllLeaguesBtn');
    await expect(toast(page, 'Imported 1 league!')).toBeVisible();
    const [league] = await savedLeagues(page);
    expect(league.rosterId).toBe(1);
    expect(league.roster.length).toBeGreaterThan(0);
    // Started ahead (F26's fetchAhead) and used once each.
    for (const path of ['', '/users', '/rosters']) expect(asked.filter(p => p === `/v1/league/${FIXTURE_LEAGUE_ID}${path}`)).toHaveLength(1);
    await expectClean(page, state);
});

test('a username with a space or slash is asked for as typed, and says it was not found', async ({ page }) => {
    const state = await openApp(page, '/lineup/');
    const users = [];
    await page.route(/api\.sleeper\.app\/v1\/user\//, (route) => { users.push(new URL(route.request().url()).pathname); return json(route, null); });
    await sync(page, 'mds test/x');
    await expect(page.locator('#sleeperUsername-error')).toContainText('No Sleeper user named "mds test/x".');
    expect(users).toEqual(['/v1/user/mds%20test%2Fx']);
    expect(await savedLeagues(page)).toEqual([]);
    state.errors.splice(0, state.errors.length, ...state.errors.filter(e => !e.includes('No Sleeper user named')));
    await expectClean(page, state);
});

test('a wrong league id says so, not something about its teams', async ({ page }) => {
    const state = await openApp(page, '/lineup/');
    await page.route(/api\.sleeper\.app\/v1\/league\/999(\/.*)?$/, (route) =>
        (route.request().url().endsWith('/users') ? json(route, []) : json(route, null, 404)));
    await sync(page, 'mds_test', '999');
    await expect(page.locator('#sleeperLeagueId-error')).toHaveText('Sleeper has no league with this ID.');
    state.errors.splice(0, state.errors.length, ...state.errors.filter(e => !e.includes('League ID not found.')));
    await expectClean(page, state);
});

test('a league, its users and its rosters are asked for together', async ({ page }) => {
    const state = await openApp(page, '/lineup/');
    // None is answered until all three have been asked for: one after another, the sync would never finish.
    let release;
    const all = new Promise(r => { release = r; });
    const asked = new Set();
    await page.route(new RegExp(`api\\.sleeper\\.app/v1/league/${FIXTURE_LEAGUE_ID}(/users|/rosters)?$`), async (route) => {
        asked.add(new URL(route.request().url()).pathname);
        if (asked.size === 3) release();
        await all;
        return route.fallback();
    });
    await sync(page, 'mds_test');
    await expect(page.locator('#headerLeagueSelect')).toContainText('Fixture League');
    await expectClean(page, state);
});
