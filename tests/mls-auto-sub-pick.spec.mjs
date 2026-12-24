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
// Sleeper after you swap Lamb (FLEX) out for St. Brown.
const SWAPPED = JSON.parse(fixture('league2-matchups-inactive.json'))[0].starters.map(id => (id === '6786' ? '7547' : id));
const rosters = (mine) => JSON.stringify(JSON.parse(fixture('league-rosters.json')).map(r => (r.roster_id === 1 ? { ...r, ...mine } : r)));
const later = (seconds) => new Date(SUNDAY.getTime() + seconds * 1000);

// startLamb: Sleeper's rosters start Lamb too, as its matchup does, so this lineup has him in a slot (S65).
async function setup(page, { startLamb = false } = {}) {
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
    if (startLamb) await page.route(rostersUrl, json(rosters({ starters: JSON.parse(fixture('league2-matchups-inactive.json'))[0].starters })));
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
const sheet = (page) => page.locator('.pcard');
// Folded to one line on his card (U3a): "Auto-sub · None named".
const fold = (page) => sheet(page).locator('[data-fold="autosub"] > summary');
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
        await expect(toast(page)).toContainText(/(CeeDee Lamb didn't play|Justin Jefferson is questionable)\. If you set an auto-sub for him in Sleeper, tap his name to name it here/);
        await slot(page, 'Lamb').locator('.mls-pts-btn').click();
        await expect(sheet(page)).toBeVisible();
        await expect(fold(page)).toHaveText('Auto-subNone named');
        await fold(page).click();
        // None, then the bench players who fit FLEX (no IR or taxi): Nacua, St. Brown, McBride, A.J. Brown, Wilson, Kittle.
        await expect(sheet(page).locator('.mls-autosub-opt')).toHaveCount(7);
        await expect(choice(page, 'None').locator('input')).toBeChecked();
        await expect(sheet(page).locator('.mls-autosub-note')).toHaveText("Your opponent's auto-subs aren't counted: Sleeper doesn't share them.");
        await choice(page, 'St. Brown').locator('input').check();
        await expect(sheet(page).locator('.mls-autosub-status')).toHaveText("Counted: the Scoreboard has Amon-Ra St. Brown's 24.0 in place of CeeDee Lamb.");
        await expect(fold(page)).toHaveText('Auto-subAmon-Ra St. Brown');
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
        await expect(slot(page, 'Lamb').locator('.mls-pts-btn')).toBeVisible();
        await expect(toast(page)).toHaveCount(0);

        // None takes it back off.
        await slot(page, 'Lamb').locator('.mls-pts-btn').click();
        await fold(page).click();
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
        const btn = slot(page, 'Jefferson').locator('.mls-pts-btn');
        await expect(btn).toHaveAccessibleName(/^(\d+\.\d proj|No projection), Stats and auto-sub for Justin Jefferson$/);
        await btn.click();
        await expect(sheet(page).locator('.mls-statsheet-top')).toHaveText(/^@ CHI · \w+ \d+:\d\d [AP]M$/);
        await fold(page).click();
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
        await slot(page, 'Lamb').locator('.mls-pts-btn').click();
        await expect(sheet(page).locator('.mls-autosub-status')).toContainText("Your league allows 1 auto-sub a week, and you've named one for another starter.");
        await expect(choice(page, 'St. Brown').locator('input')).toBeDisabled();
        await expect(choice(page, 'None').locator('input')).toBeEnabled();
        await page.keyboard.press('Escape');

        await showTab(page, 'scoreboard');
        await expect(pts(tile(page, 'Second Fixture League'))).toHaveText(['105.4', '95.2']);
        await expect(card(page).locator('.mls-autosub-badge')).toHaveCount(0);
        await expectClean(page, state);
    });

    test('the tip\'s Name it opens his card at the Auto-sub list', async ({ page }) => {
        const state = await setup(page);
        await lineupOf(page, 'Second Fixture League');
        await toast(page).getByRole('button', { name: 'Name it' }).click();
        await expect(sheet(page).locator('.mls-autosub-opt').first()).toBeInViewport();
        await sheet(page).locator('.mls-autosub-opt').nth(1).locator('input').check();
        await page.keyboard.press('Escape');
        await expect(sheet(page)).toHaveCount(0);
        await expectClean(page, state);
    });

    test('a past week\'s lineup never shows the tip; this week\'s still does afterwards (F36)', async ({ page }) => {
        const state = await setup(page);
        await card(page).locator('.mls-week-step[data-step="-1"]').click();
        await card(page).locator(`.mls-week-tile-btn[data-league-id="${FIXTURE_LEAGUE2_ID}"][data-week="1"]`).click();
        await expect(page.locator('#lineupPastWeek .mls-week-title')).toHaveText('Week 1 · final');
        await expect(page.locator('#lineupPastWeek .mls-past-row').first()).toBeVisible();
        await page.waitForTimeout(500);
        await expect(toast(page)).toHaveCount(0);
        expect(await page.evaluate(() => localStorage.getItem('mls_auto_sub_tip_shown'))).toBeNull();
        await showTab(page, 'scoreboard');
        await showTab(page, 'lineup');
        await expect(toast(page)).toContainText('If you set an auto-sub for him in Sleeper');
        await expectClean(page, state);
    });

    test('a league without auto-subs: no Auto-sub part, no tip', async ({ page }) => {
        const state = await setup(page);
        await lineupOf(page, 'Fixture League');
        // Their sheets open for the stats alone (F47).
        for (const name of ['Lamb', 'Jefferson']) {
            await slot(page, name).locator('.mls-pts-btn').click();
            await expect(sheet(page)).toBeVisible();
            await expect(sheet(page).locator('[data-autosub]')).toHaveCount(0);
            await page.keyboard.press('Escape');
            await expect(sheet(page)).toHaveCount(0);
        }
        await expect(toast(page)).toHaveCount(0);
        await expectClean(page, state);
    });

    // Improvements F48 (the owner's Apex, 2026-12-20: Brenton Strange, on his bench in the app, not offered for T.J.
    // Hockenson): the list went only by Sleeper's lineup as last loaded, where he was still starting.
    test('a player this lineup benches is offered while Sleeper still starts him, until his game starts; no request', async ({ page }) => {
        const state = await setup(page);
        await lineupOf(page, 'Second Fixture League');
        await page.waitForLoadState('networkidle');
        const app = await page.evaluate(async () => {
            const { State } = await import('/js/mls/state.js');
            const id = State.activeLeagueId;
            // Lamb: a Sleeper starter, on the bench here, his game (DAL) tonight.
            State.gameTimesByTeam.DAL = '2026-09-21T00:20:00Z';
            const lineup = State.manualStartersMap[id].find(s => s.player && s.player.id === '6786');
            if (lineup) { State.manualBenchMap[id].push(lineup.player); lineup.player = null; }
            return State.manualBenchMap[id].map(p => p.id);
        });
        expect(app).toContain('6786');
        const asked = [];
        page.on('request', r => { if (/\/(matchups|rosters)/.test(r.url())) asked.push(r.url()); });
        const open = () => slot(page, 'Jefferson').locator('.mls-pts-btn').click().then(() => fold(page).click());
        await open();
        await expect(sheet(page).locator('.mls-autosub-name')).toHaveText(['None', 'CeeDee Lamb', 'Puka Nacua', 'Amon-Ra St. Brown', 'A.J. Brown', 'Garrett Wilson']);
        // The Scoreboard can't count him while Sleeper starts him, and the sheet says so.
        await choice(page, 'Lamb').locator('input').check();
        await expect(sheet(page).locator('.mls-autosub-status')).toHaveText("Not counted yet: when the app last checked Sleeper, CeeDee Lamb was still in your lineup there. He counts once he's on your bench and Justin Jefferson is out.");
        await choice(page, 'None').locator('input').check();
        await page.keyboard.press('Escape');
        await expect(sheet(page)).toHaveCount(0);
        // Sleeper had him starting once his game was on: locked in, so not a sub.
        await page.evaluate(async () => { (await import('/js/mls/state.js')).State.gameTimesByTeam.DAL = '2026-09-20T17:00:00Z'; });
        await open();
        await expect(sheet(page).locator('.mls-autosub-name')).toHaveText(['None', 'Puka Nacua', 'Amon-Ra St. Brown', 'A.J. Brown', 'Garrett Wilson']);
        expect(asked).toEqual([]);
        await expectClean(page, state);
    });

    test('a sync newer than the loaded matchup decides who starts', async ({ page }) => {
        await setup(page);
        await lineupOf(page, 'Second Fixture League');
        await page.waitForLoadState('networkidle');
        // You put St. Brown in for Lamb on Sleeper, then sync; the matchup in memory is still from before.
        await page.route(rostersUrl, json(rosters({ starters: SWAPPED })));
        await page.route(matchupsUrl, route => route.abort());
        await page.clock.setFixedTime(later(60));
        await page.evaluate(async () => { await (await import('/js/mls/leagues/sync.js')).syncActiveLeague(); });
        await expect.poll(() => page.evaluate(async () => (await import('/js/mls/helpers.js')).getActiveLeague().sleeperStarters.includes('7547'))).toBe(true);
        await slot(page, 'Jefferson').locator('.mls-pts-btn').click();
        await expect(sheet(page).locator('.mls-autosub-name')).toHaveText(['None', 'CeeDee Lamb', 'Puka Nacua', 'A.J. Brown', 'Garrett Wilson']);
    });

    // Improvements S65: his row showed Sleeper's 0.0 while the Scoreboard counted the sub.
    test('this week\'s row shows the sub who counts and his points; the bench row says for whom', async ({ page }) => {
        const state = await setup(page, { startLamb: true });
        await lineupOf(page, 'Second Fixture League');
        await page.waitForLoadState('networkidle');
        const starters = page.locator('#optimalLineupContainer'), bench = page.locator('#lineupTab .lineup-slot').filter({ has: page.locator('.slot-BN') });
        const lamb = starters.locator('.lineup-slot').filter({ has: page.locator('.player-name-btn', { hasText: 'Lamb' }) });
        const main = (row) => row.locator('.mls-pts-main');
        const name = async (starter, sub) => {
            await starters.locator('.lineup-slot').filter({ has: page.locator('.player-name-btn', { hasText: starter }) }).locator('.mls-pts-btn').click();
            await fold(page).click();
            await choice(page, sub).locator('input').check();
            await page.keyboard.press('Escape');
            await expect(sheet(page)).toHaveCount(0);
        };
        await expect(main(lamb)).toHaveText('0.0');
        await expect(page.locator('#lineupTab .mls-past-sub')).toHaveCount(0);

        // Final: the sub's points, still opening Lamb's card, where the sub is changed.
        await name('Lamb', 'St. Brown');
        await expect(lamb.locator('.mls-past-sub')).toHaveText('AUTO-SUB Amon-Ra St. Brown');
        await expect(main(lamb)).toHaveText('24.0');
        await expect(lamb.locator('.mls-pts-btn')).toHaveAccessibleName('24.0 proj 16.2 from Amon-Ra St. Brown, auto-sub, Stats and auto-sub for CeeDee Lamb');
        await expect(lamb.locator('.mls-pts-btn')).toBeFocused();
        const sub = bench.filter({ hasText: 'St. Brown' });
        await expect(sub.locator('.mls-past-sub')).toHaveText('Counted for CeeDee Lamb (auto-sub)');
        await expect(main(sub)).toHaveText('24.0');

        // Swapping him: the amber edge, as on any row.
        await sub.locator('.swap-btn').click();
        await expect(sub).toHaveClass(/swapping/);
        expect(await sub.evaluate(el => getComputedStyle(el).boxShadow)).not.toContain('96, 165, 250');
        await sub.locator('.swap-btn').click();
        // A sub on his bye: the dash says so (DET's is week 6).
        expect(await page.evaluate(async () => {
            const { State } = await import('/js/mls/state.js');
            const { lineupPointsHTML } = await import('/js/mls/week/thisWeek.js');
            const week = State.currentNflWeek;
            State.currentNflWeek = 6;
            const html = lineupPointsHTML({ id: '6786', name: 'CeeDee Lamb', pos: 'WR', team: 'DAL' }, '', { name: 'Amon-Ra St. Brown', team: 'DET' });
            State.currentNflWeek = week;
            return html;
        })).toContain('<span class="mls-pts-sub">bye</span>');

        // A sub still to play shows his projection, like any row.
        await name('Lamb', 'Wilson');
        await expect(lamb.locator('.mls-past-sub')).toHaveText('AUTO-SUB Garrett Wilson');
        await expect(lamb.locator('.mls-pts-sub')).toHaveText('proj');
        await expect(sub.locator('.mls-past-sub')).toHaveCount(0);

        // Nacua starts in this lineup's own FLEX, so he isn't shown in two slots.
        await name('Lamb', 'Nacua');
        await expect(main(lamb)).toHaveText('0.0');
        await expect(page.locator('#lineupTab .mls-past-sub')).toHaveCount(0);

        await name('Lamb', 'None');
        await expect(main(lamb)).toHaveText('0.0');
        await expectClean(page, state);
    });

    test('a sub named for a starter who may still play: his row says who, and keeps his own points', async ({ page }) => {
        const state = await setup(page);
        await lineupOf(page, 'Second Fixture League');
        await page.waitForLoadState('networkidle');
        const row = page.locator('#optimalLineupContainer .lineup-slot').filter({ has: page.locator('.player-name-btn', { hasText: 'Jefferson' }) });
        const before = await row.locator('.mls-pts-btn').innerText();
        const pick = async (name) => {
            await row.locator('.mls-pts-btn').click();
            await fold(page).click();
            await choice(page, name).locator('input').check();
            await page.keyboard.press('Escape');
            await expect(sheet(page)).toHaveCount(0);
        };
        await pick('St. Brown');
        await expect(row.locator('.mls-past-sub')).toHaveText('Auto-sub: Amon-Ra St. Brown, if he sits');
        expect(await row.locator('.mls-pts-btn').innerText()).toBe(before);
        // Your plan stays out of the image you post in the league chat.
        await page.evaluate(() => {
            window.html2canvas = async (el) => {
                window.exportedSubs = [...el.querySelectorAll('.mls-past-sub')].map(x => x.getClientRects().length);
                return Object.assign(document.createElement('canvas'), { width: 1, height: 1 });
            };
        });
        await page.locator('[data-action="exportLineup"]').click();
        await expect.poll(() => page.evaluate(() => window.exportedSubs)).toEqual([0]);
        await expect(row.locator('.mls-past-sub')).toBeVisible();
        // Early in the week, before this week's matchup has loaded, the last sync says who starts.
        await page.evaluate(async () => {
            const { State } = await import('/js/mls/state.js');
            delete State.lineupActualPoints[State.activeLeagueId];
            State.lineupStatsRefreshing = true; // no reload
            (await import('/js/mls/render/lineup.js')).renderLineupUI();
            State.lineupStatsRefreshing = false;
        });
        await expect(row.locator('.mls-past-sub')).toHaveText('Auto-sub: Amon-Ra St. Brown, if he sits');
        // Only the starter's row: the sub isn't counted for anyone yet.
        await expect(page.locator('#lineupTab .mls-past-sub')).toHaveCount(1);
        await pick('None');
        await expect(page.locator('#lineupTab .mls-past-sub')).toHaveCount(0);
        await expectClean(page, state);
    });
});
