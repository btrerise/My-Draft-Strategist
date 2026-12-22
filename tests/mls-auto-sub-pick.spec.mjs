// Auto-subs you name (improvements F32, js/mls/week/autoSubs.js). Sleeper's public matchups don't show an auto-sub: the
// inactive starter stays in `starters` on 0 and `points` leaves the sub out (the owner's week 12, 2026). So in a league
// with auto-subs on (settings.max_subs), the Lineup tab's player sheet lets you name the sub you set in Sleeper for a
// starter with an injury tag or who didn't play, and the Scoreboard counts him once the starter is out, with AUTO-SUB
// after the league's name. A one-time toast says where.
//
// Fixtures: mls-auto-sub.spec.mjs's Sunday night of week 2, every game final but MIN @ CHI. Second Fixture League gets
// auto-subs on (max_subs 1) and Sleeper's matchup without the swap (league2-matchups-inactive.json): CeeDee Lamb (DAL,
// your FLEX) on 0.0 with no stats, Amon-Ra St. Brown's 24.0 on the bench, you 105.4, Rival 95.2. Justin Jefferson (MIN,
// still to play) is Questionable. Fixture League keeps no auto-subs.
import { test, expect } from '@playwright/test';
import { openApp, expectClean, showTab, seedMls, FIXTURE_LEAGUE_ID, FIXTURE_LEAGUE2_ID, routeScoreboard } from './helpers.mjs';
import { readFileSync } from 'node:fs';

const SUNDAY = new Date('2026-09-20T22:00:00Z');
const fixture = (name) => readFileSync(new URL(`./fixtures/sleeper/${name}`, import.meta.url), 'utf8');
const GAMES = [['BUF', 'BAL'], ['CIN', 'DAL'], ['LV', 'ATL'], ['DET', 'NYG'], ['HOU', 'PHI'], ['KC', 'DEN'], ['MIN', 'CHI']];
const scoreboard = () => ({
    events: GAMES.map(([a, b]) => {
        const night = a === 'MIN';
        return {
            date: night ? '2026-09-21T00:20:00Z' : '2026-09-20T17:00:00Z', status: { type: { state: night ? 'pre' : 'post' } },
            competitions: [{ competitors: [{ team: { abbreviation: a }, homeAway: 'away' }, { team: { abbreviation: b }, homeAway: 'home' }] }],
        };
    }),
});
const json = (body) => (route) => route.fulfill({ contentType: 'application/json', body });

const rostersUrl = new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE2_ID}/rosters$`);
const matchupsUrl = new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE2_ID}/matchups/\\d+$`);
// Sleeper after you swap Lamb (FLEX) out for St. Brown: what its rosters and matchups say from then on.
const SWAPPED = JSON.parse(fixture('league2-matchups-inactive.json'))[0].starters.map(id => (id === '6786' ? '7547' : id));
const rosters = (mine) => JSON.stringify(JSON.parse(fixture('league-rosters.json')).map(r => (r.roster_id === 1 ? { ...r, ...mine } : r)));
const matchups = (mine) => JSON.stringify(JSON.parse(fixture('league2-matchups-inactive.json')).map(m => (m.roster_id === 1 ? { ...m, ...mine } : m)));
async function swapOnSleeper(page) {
    await page.route(rostersUrl, json(rosters({ starters: SWAPPED })));
    await page.route(matchupsUrl, json(matchups({ starters: SWAPPED })));
}
// Off to the Sleeper app and back.
const comeBack = (page) => page.evaluate(() => {
    for (const v of ['hidden', 'visible']) {
        Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => v });
        document.dispatchEvent(new Event('visibilitychange'));
    }
});
const later = (seconds) => new Date(SUNDAY.getTime() + seconds * 1000);

async function setup(page, { reserve = null } = {}) {
    await page.clock.setFixedTime(SUNDAY);
    const state = await openApp(page, '/lineup/', {
        beforeGoto: async (p) => {
            await p.route(/sleeper\.app\/v1\/players\/nfl$/, route => {
                const data = JSON.parse(fixture('players-nfl.json'));
                data['6794'] = { ...data['6794'], injury_status: 'Questionable' };
                return route.fulfill({ json: data });
            });
        },
    });
    await page.clock.setFixedTime(SUNDAY);
    await routeScoreboard(page, route => route.fulfill({ json: scoreboard() }));
    await page.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE2_ID}$`), route => {
        const l = JSON.parse(fixture('league2.json'));
        return route.fulfill({ json: { ...l, settings: { ...l.settings, max_subs: 1 } } });
    });
    await page.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE_ID}/matchups/\\d+$`), json(fixture('league-matchups-live.json')));
    await page.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE2_ID}/matchups/\\d+$`), json(fixture('league2-matchups-inactive.json')));
    if (reserve) await page.route(rostersUrl, json(rosters({ reserve })));
    // Lamb was inactive: no stats entry at all.
    await page.route(/sleeper\.app\/v1\/stats\/nfl\/regular\/2026\/2$/, route => {
        const data = JSON.parse(fixture('stats-2026-2.json'));
        delete data['6786'];
        data['7547'] = { ...data['7547'], pts_half_ppr: 21, pts_ppr: 22, pts_std: 20 };
        return route.fulfill({ json: data });
    });
    await page.evaluate(() => localStorage.setItem('mls_scoreboard_folds', JSON.stringify({ final: false })));
    await seedMls(page);
    await page.fill('#sleeperLeagueId', FIXTURE_LEAGUE2_ID);
    await page.click('#mainSyncBtn');
    await expect(page.locator('#headerLeagueSelect option')).toHaveCount(2);
    await page.waitForLoadState('networkidle');
    await showTab(page, 'scoreboard');
    await expect(tiles(page)).toHaveCount(2);
    return state;
}

const card = (page) => page.locator('#thisWeekCard');
const tiles = (page) => card(page).locator('.mls-week-tile');
const tile = (page, name) => tiles(page).filter({ has: page.locator('.mls-week-name', { hasText: new RegExp(`^${name}$`) }) });
const pts = (t) => t.locator('.mls-week-tile-pts');
const toast = (page) => page.locator('.mds-toast.show').filter({ hasText: 'auto-sub' });
const slot = (page, name) => page.locator('#lineupTab .lineup-slot').filter({ hasText: name }).first();
const sheet = (page) => page.locator('.mls-statsheet');
const choice = (page, name) => sheet(page).locator('.mls-autosub-opt').filter({ hasText: name });

async function lineupOf(page, league) {
    await page.locator('#headerLeagueSelect').selectOption({ label: league });
    await showTab(page, 'lineup');
}

test.describe('Auto-subs you name', () => {
    test('name the sub you set in Sleeper: the Scoreboard counts him, with AUTO-SUB; the tip shows once', async ({ page }) => {
        const state = await setup(page);
        // Sleeper's own score: Lamb's 0.0 counts, St. Brown's 24.0 doesn't.
        await expect(pts(tile(page, 'Second Fixture League'))).toHaveText(['105.4', '95.2']);
        await expect(card(page).locator('.mls-autosub-badge')).toHaveCount(0);

        await lineupOf(page, 'Second Fixture League');
        // The one-time tip, naming the first such starter on the page.
        await expect(toast(page)).toBeVisible();
        await expect(toast(page)).toContainText(/(CeeDee Lamb didn't play|Justin Jefferson is questionable)\. If you set an auto-sub for him in Sleeper, tap (his points|the button after his name)/);
        await slot(page, 'Lamb').locator('[data-action="openStatSheet"]').click();
        await expect(sheet(page)).toBeVisible();
        await expect(sheet(page).locator('.mls-statsheet-h', { hasText: 'Auto-sub' })).toBeVisible();
        // None, then the bench players who fit FLEX (no IR or taxi): Nacua, St. Brown, McBride, A.J. Brown, Wilson, Kittle.
        await expect(sheet(page).locator('.mls-autosub-opt')).toHaveCount(7);
        await expect(choice(page, 'None').locator('input')).toBeChecked();
        await expect(sheet(page).locator('.mls-autosub-note')).toHaveText("Your opponent's auto-subs aren't counted: Sleeper doesn't share them.");
        await choice(page, 'St. Brown').locator('input').check();
        await expect(sheet(page).locator('.mls-autosub-status')).toHaveText("Counted: the Scoreboard has Amon-Ra St. Brown's 24.0 in place of CeeDee Lamb.");
        await expect(choice(page, 'St. Brown').locator('input')).toBeFocused();
        await page.keyboard.press('Escape');
        await expect(sheet(page)).toHaveCount(0);
        // The Lineup tab's matchup bar says so.
        await expect(page.locator('#lineupMatchupStrip .mls-autosub-badge')).toBeVisible();

        await showTab(page, 'scoreboard');
        await expect(pts(tile(page, 'Second Fixture League'))).toHaveText(['129.4', '95.2']);
        const chip = tile(page, 'Second Fixture League').locator('.mls-autosub-badge');
        await expect(chip).toHaveAttribute('title', 'Counts your auto-sub: St. Brown for Lamb');
        await expect(tile(page, 'Fixture League').locator('.mls-autosub-badge')).toHaveCount(0);

        // Kept across a reload; the tip doesn't show again.
        await page.reload();
        await page.waitForLoadState('networkidle');
        await showTab(page, 'scoreboard');
        await expect(pts(tile(page, 'Second Fixture League'))).toHaveText(['129.4', '95.2']);
        await lineupOf(page, 'Second Fixture League');
        await expect(slot(page, 'Lamb').locator('[data-action="openStatSheet"]')).toBeVisible();
        await expect(toast(page)).toHaveCount(0);

        // None takes it back off.
        await slot(page, 'Lamb').locator('[data-action="openStatSheet"]').click();
        await choice(page, 'None').locator('input').check();
        await page.keyboard.press('Escape');
        await showTab(page, 'scoreboard');
        await expect(pts(tile(page, 'Second Fixture League'))).toHaveText(['105.4', '95.2']);
        await expectClean(page, state);
    });

    test('before his game, a Questionable starter\'s sub waits; the league\'s one sub a week is then used', async ({ page }) => {
        const state = await setup(page);
        await lineupOf(page, 'Second Fixture League');
        // The reminder before kickoff: a note (not a job) in This lineup needs you.
        const note = page.locator('#optimalLineupContainer .lineup-needs-box .lineup-needs-item.is-autosub');
        await expect(note).toHaveText(/^Justin.Jefferson is Questionable: set an auto-sub for him in Sleeper in case he sits$/);
        const btn = slot(page, 'Jefferson').locator('[data-action="openStatSheet"]');
        await expect(btn).toHaveAttribute('aria-label', 'Auto-sub for Justin Jefferson');
        await btn.click();
        await expect(sheet(page).locator('.mls-statsheet-none')).toHaveText('No stats yet.');
        // A WR slot: the bench WRs only.
        await expect(sheet(page).locator('.mls-autosub-name')).toHaveText(['None', 'Puka Nacua', 'Amon-Ra St. Brown', 'A.J. Brown', 'Garrett Wilson']);
        await choice(page, 'Nacua').locator('input').check();
        await expect(sheet(page).locator('.mls-autosub-status')).toHaveText('Counts once Justin Jefferson is ruled out, or his game ends without him. If he plays, nothing changes.');
        await page.keyboard.press('Escape');
        await expect(page.locator('#lineupMatchupStrip .mls-autosub-badge')).toHaveCount(0);
        // Named here, so the note goes; focus is back on his points.
        await expect(note).toHaveCount(0);
        await expect(btn).toBeFocused();

        // Lamb's sheet: the week's one sub is named for Jefferson.
        await slot(page, 'Lamb').locator('[data-action="openStatSheet"]').click();
        await expect(sheet(page).locator('.mls-autosub-status')).toContainText("Your league allows 1 auto-sub a week, and you've named one for another starter.");
        await expect(choice(page, 'St. Brown').locator('input')).toBeDisabled();
        await expect(choice(page, 'None').locator('input')).toBeEnabled();
        await page.keyboard.press('Escape');

        await showTab(page, 'scoreboard');
        await expect(pts(tile(page, 'Second Fixture League'))).toHaveText(['105.4', '95.2']);
        await expect(card(page).locator('.mls-autosub-badge')).toHaveCount(0);
        await expectClean(page, state);
    });

    test('on a phone, his details (where Lock and Don\'t start are) have the same Auto-sub part', async ({ page }) => {
        test.skip(test.info().project.name !== 'phone', 'the details button is on phone rows only');
        const state = await setup(page);
        await lineupOf(page, 'Second Fixture League');
        await expect(toast(page)).toContainText('tap the button after his name');
        await slot(page, 'Lamb').locator('[data-action="openLineupDetails"]').click();
        const details = page.locator('.mls-details-sheet .mls-details');
        await expect(details).toBeVisible();
        await expect(details.locator('.mls-autosub-opt')).toHaveCount(7);
        await details.locator('.mls-autosub-opt').filter({ hasText: 'St. Brown' }).locator('input').check();
        await expect(details.locator('.mls-autosub-status')).toHaveText("Counted: the Scoreboard has Amon-Ra St. Brown's 24.0 in place of CeeDee Lamb.");
        await page.keyboard.press('Escape');
        await showTab(page, 'scoreboard');
        await expect(pts(tile(page, 'Second Fixture League'))).toHaveText(['129.4', '95.2']);
        await expectClean(page, state);
    });

    test('a league without auto-subs: no Auto-sub part, no tip', async ({ page }) => {
        const state = await setup(page);
        await lineupOf(page, 'Fixture League');
        // Lamb (no stats) and Jefferson (Questionable, before his game) have no line, so no sheet to open.
        await expect(slot(page, 'Allen').locator('.mls-pts')).toBeVisible();
        await expect(slot(page, 'Lamb').locator('[data-action="openStatSheet"]')).toHaveCount(0);
        await expect(slot(page, 'Jefferson').locator('[data-action="openStatSheet"]')).toHaveCount(0);
        await expect(toast(page)).toHaveCount(0);
        await expectClean(page, state);
    });

    // Improvements F48 (the owner's Apex, 2026-12-20: Brenton Strange not offered for T.J. Hockenson): the list came from
    // the lineup as last loaded, so a starter you had just benched in Sleeper was still "starting", and left out.
    test('a starter you just benched in Sleeper is offered, and the one who took his place is not', async ({ page }) => {
        const state = await setup(page);
        await lineupOf(page, 'Second Fixture League');
        await swapOnSleeper(page);
        await page.clock.setFixedTime(later(60));
        await slot(page, 'Jefferson').locator('[data-action="openStatSheet"]').click();
        await expect(sheet(page).locator('.mls-autosub-name')).toHaveText(['None', 'CeeDee Lamb', 'Puka Nacua', 'A.J. Brown', 'Garrett Wilson']);
        await choice(page, 'Lamb').locator('input').check();
        await expect(choice(page, 'Lamb').locator('input')).toBeChecked();
        await expectClean(page, state);
    });

    test('back from the Sleeper app: the list is up to date, with the sheet open or not', async ({ page }) => {
        const state = await setup(page);
        await lineupOf(page, 'Second Fixture League');
        await slot(page, 'Jefferson').locator('[data-action="openStatSheet"]').click();
        await expect(sheet(page).locator('.mls-autosub-name')).toHaveCount(5);
        await page.waitForLoadState('networkidle');
        await choice(page, 'None').locator('input').focus();
        await swapOnSleeper(page);
        await page.clock.setFixedTime(later(60));
        await comeBack(page);
        await expect(choice(page, 'Lamb')).toBeVisible();
        await expect(choice(page, 'St. Brown')).toHaveCount(0);
        await expect(choice(page, 'None').locator('input')).toBeFocused();
        await page.keyboard.press('Escape');
        // Lamb isn't a starter in Sleeper any more, so his row offers no auto-sub once the tab is drawn again.
        await expect(slot(page, 'Lamb').locator('[data-action="openStatSheet"]')).toHaveCount(0);
        await expect(slot(page, 'Jefferson').locator('[data-action="openStatSheet"]')).toBeFocused();
        await expectClean(page, state);
    });

    test('a player off IR since the last sync is offered', async ({ page }) => {
        const state = await setup(page, { reserve: ['9493'] });
        await lineupOf(page, 'Second Fixture League');
        await page.route(rostersUrl, json(rosters({ reserve: [] })));
        await page.clock.setFixedTime(later(60));
        await slot(page, 'Jefferson').locator('[data-action="openStatSheet"]').click();
        await expect(sheet(page).locator('.mls-autosub-name')).toHaveText(['None', 'Puka Nacua', 'Amon-Ra St. Brown', 'A.J. Brown', 'Garrett Wilson']);
        await expectClean(page, state);
    });

    test('Sleeper doesn\'t answer: the list stays as it was, or as the last sync has it', async ({ page }) => {
        await setup(page);
        await lineupOf(page, 'Second Fixture League');
        await page.route(rostersUrl, route => route.abort());
        await page.route(matchupsUrl, route => route.abort());
        await page.clock.setFixedTime(later(60));
        const open = () => slot(page, 'Jefferson').locator('[data-action="openStatSheet"]').click();
        await open();
        await page.waitForLoadState('networkidle');
        await expect(sheet(page).locator('.mls-autosub-name')).toHaveText(['None', 'Puka Nacua', 'Amon-Ra St. Brown', 'A.J. Brown', 'Garrett Wilson']);
        await page.keyboard.press('Escape');
        // A sync after the swap, with the matchups still from before it: the sync is newer, so its lineup counts.
        await page.route(rostersUrl, json(rosters({ starters: SWAPPED })));
        await page.evaluate(async () => { await (await import('/js/mls/leagues/sync.js')).syncActiveLeague(); });
        await expect(sheet(page)).toHaveCount(0);
        await open();
        await expect(choice(page, 'Lamb')).toBeVisible();
        await expect(choice(page, 'St. Brown')).toHaveCount(0);
    });
});
