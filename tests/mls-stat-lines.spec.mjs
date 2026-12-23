// Players' stat lines (improvements S57, js/mls/week/statLine.js): under a player's points, from Sleeper's week stats (the
// Scoreboard's one fetch, so Refresh updates them): on the Player Scoreboard's rows, and on the Lineup tab on his card, which opens from his name or his points (U3a: this week; U3b: his season). Nothing
// before his game, nothing for a player with no box score, and no lines at all (no toast, no error) when the stats fail.
//
// Fixtures: mls-root-kickoff-find.spec.mjs's Sunday: BUF @ BAL final, the 1:00 games under way, MIN @ CHI at night.
import { test, expect } from '@playwright/test';
import { openApp, expectClean, showTab, seedMls, FIXTURE_LEAGUE_ID, FIXTURE_LEAGUE2_ID, routeScoreboard, playerSeasonFixture } from './helpers.mjs';
import { readFileSync } from 'node:fs';

const SUNDAY = new Date('2026-09-20T18:30:00Z');
const fixture = (name) => readFileSync(new URL(`./fixtures/sleeper/${name}`, import.meta.url), 'utf8');
const GAMES = [['BUF', 'BAL'], ['CIN', 'DAL'], ['LV', 'ATL'], ['DET', 'NYG'], ['HOU', 'PHI'], ['KC', 'DEN'], ['MIN', 'CHI']];
const scoreboard = () => ({
    events: GAMES.map(([a, b]) => {
        const [date, state] = a === 'BUF' ? ['2026-09-17T23:15:00Z', 'post'] : a === 'MIN' ? ['2026-09-21T00:20:00Z', 'pre'] : ['2026-09-20T17:00:00Z', 'in'];
        return { date, status: { type: { state } }, competitions: [{ competitors: [{ team: { abbreviation: a }, homeAway: 'away' }, { team: { abbreviation: b }, homeAway: 'home' }] }] };
    }),
});
// Box scores for the week, on top of the fixture's points: Allen (QB, BUF, final) runs a little, Chase (WR, CIN, live),
// Jefferson (WR, MIN, hasn't played), Tucker (K, BAL) and the Ravens' defense.
const BOX = {
    4984: { pass_cmp: 22, pass_att: 31, pass_yd: 268, pass_td: 2, pass_int: 1, rush_att: 4, rush_yd: 18 },
    4866: { rec: 7, rec_tgt: 9, rec_yd: 94, rec_td: 1 },
    6794: { rec: 3, rec_tgt: 4, rec_yd: 30 },
    17: { fgm: 3, fga: 4, fgm_lng: 47, xpm: 2, xpa: 2 },
    BAL: { int: 1, sack: 3, pts_allow: 17 },
};
const statsWith = (box) => {
    const data = JSON.parse(fixture('stats-2026-2.json'));
    Object.entries(box).forEach(([id, s]) => { data[id] = { ...(data[id] || {}), ...s }; });
    return data;
};

const card = (page) => page.locator('#thisWeekCard');
const board = (page) => card(page).locator('.mls-week-fold[data-fold="root"]');
const rowOf = (page, name) => board(page).locator('.mls-root-row').filter({ has: page.locator('.mls-root-name', { hasText: name }) }).first();

// week1: { id: stats }, what Sleeper has for a player in week 1, the one finished week on his card; 'fail' for no answer.
async function setup(page, { stats = BOX, fail = false, week1 = null } = {}) {
    const ref = { box: stats };
    await page.clock.setFixedTime(SUNDAY);
    const state = await openApp(page, '/lineup/');
    await page.clock.setFixedTime(SUNDAY);
    await routeScoreboard(page, route => route.fulfill({ json: scoreboard() }));
    await page.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE_ID}/matchups/\\d+$`), route => route.fulfill({ contentType: 'application/json', body: fixture('league-matchups-live.json') }));
    await page.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE2_ID}/matchups/\\d+$`), route => route.fulfill({ contentType: 'application/json', body: fixture('league2-matchups.json') }));
    await page.route(/sleeper\.app\/v1\/stats\/nfl\/regular\/2026\/2$/, route => (fail ? route.fulfill({ status: 500, body: '' }) : route.fulfill({ json: statsWith(ref.box) })));
    if (week1) await page.route(/sleeper\.com\/stats\/nfl\/player\//, route => {
        const url = new URL(route.request().url()), id = url.pathname.split('/').pop();
        return week1 === 'fail' ? route.fulfill({ status: 500, body: '' })
            : route.fulfill({ json: playerSeasonFixture(id, '2026', url.searchParams.get('grouping'), id in week1 ? { 1: week1[id] } : {}) });
    });
    await page.evaluate(() => localStorage.setItem('mls_scoreboard_folds', JSON.stringify({ final: false })));
    await seedMls(page);
    await page.fill('#sleeperLeagueId', FIXTURE_LEAGUE2_ID);
    await page.click('#mainSyncBtn');
    await expect(page.locator('#headerLeagueSelect option')).toHaveCount(2);
    await page.waitForLoadState('networkidle');
    return { state, ref };
}

test.describe('Players\' stat lines', () => {
    test('Player Scoreboard rows: a live player\'s line, none before his game, and a finished one\'s when his box opens', async ({ page }) => {
        const { state } = await setup(page);
        await showTab(page, 'scoreboard');
        await expect(board(page).locator('.mls-root-spot')).toBeVisible();
        await expect(rowOf(page, 'Chase').locator('.mls-stat-line')).toHaveText('7 rec, 94 yds, 1 TD (9 tgt)');
        // Jefferson's game hasn't started: no line, though Sleeper has a (stray) entry.
        await expect(rowOf(page, 'Jefferson')).toBeVisible();
        await expect(rowOf(page, 'Jefferson').locator('.mls-stat-line')).toHaveCount(0);
        // A finished game's players fold into "N finished": opened, Allen's line is his final one.
        await board(page).locator('.mls-root-fin-toggle').first().click();
        await expect(rowOf(page, 'Allen').locator('.mls-stat-line').first()).toHaveText('22/31, 268 yds, 2 TD, 1 INT · 4 rush, 18 yds');
        await expect(page.locator('.toast, .mls-toast')).toHaveCount(0);
        await expectClean(page, state);
    });

    test('Refresh updates a live line', async ({ page }) => {
        const { state, ref } = await setup(page);
        await showTab(page, 'scoreboard');
        await expect(rowOf(page, 'Chase').locator('.mls-stat-line')).toHaveText('7 rec, 94 yds, 1 TD (9 tgt)');
        ref.box = { ...BOX, 4866: { rec: 9, rec_tgt: 11, rec_yd: 131, rec_td: 2 } };
        await card(page).locator('[data-action="refreshThisWeek"]').click();
        await expect(rowOf(page, 'Chase').locator('.mls-stat-line')).toHaveText('9 rec, 131 yds, 2 TD (11 tgt)');
        await expectClean(page, state);
    });

    test('Lineup rows stay as tall as before: the points open his card with this week and his season', async ({ page }) => {
        const { state } = await setup(page, { week1: { 4866: { rec: 5, rec_tgt: 8, rec_yd: 71, pts_half_ppr: 9.6, pts_ppr: 10.6, pts_std: 8.6 } } });
        await showTab(page, 'lineup');
        const slot = (name) => page.locator('#lineupTab .lineup-slot').filter({ hasText: name }).first();
        // No line on the row itself; the points are a button.
        await expect(slot('Chase').locator('.mls-pts-btn')).toBeVisible();
        await expect(page.locator('#lineupTab .mls-stat-line')).toHaveCount(0);
        await slot('Chase').locator('.mls-pts-btn').click();
        const sheet = page.locator('.pcard');
        await expect(sheet).toBeVisible();
        await expect(sheet.locator('.mls-statsheet-now')).toContainText('7 rec, 94 yds, 1 TD (9 tgt)');
        // His points so far this week, on this league's scoring (the fixture's week 2 stats), live so "so far".
        await expect(sheet.locator('.mls-statsheet-pts')).toContainText(/\d+\.\d\s*so far/);
        // Week 1 is his one finished game, with its points on this league's scoring.
        await expect(sheet.locator('.pcard-game')).toHaveCount(1);
        await expect(sheet.locator('.pcard-game').first()).toContainText('Wk 1');
        await expect(sheet.locator('.pcard-game').first()).toContainText('5 rec, 71 yds (8 tgt)');
        await expect(sheet.locator('.pcard-game-pts').first()).toContainText(/\d+\.\d/);
        await page.keyboard.press('Escape');
        await expect(sheet).toHaveCount(0);
        await expectClean(page, state);
    });

    test('his card says when its stats were loaded, and its Refresh brings the new ones in', async ({ page }) => {
        const { state, ref } = await setup(page);
        await showTab(page, 'lineup');
        await page.locator('#lineupTab .lineup-slot').filter({ hasText: 'Chase' }).first().locator('.mls-pts-btn').click();
        const sheet = page.locator('.pcard');
        await expect(sheet.locator('.mls-statsheet-asof')).toContainText(/as of \d+:\d\d/);
        await expect(sheet.locator('.mls-statsheet-lines')).toContainText('7 rec, 94 yds, 1 TD (9 tgt)');
        ref.box = { ...BOX, 4866: { rec: 9, rec_tgt: 11, rec_yd: 131, rec_td: 2 } };
        await sheet.locator('[data-refresh]').click();
        await expect(sheet.locator('.mls-statsheet-lines')).toContainText('9 rec, 131 yds, 2 TD (11 tgt)');
        await expect(sheet.locator('[data-refresh]')).toBeEnabled();
        // Focus stays on Refresh after it redraws the block (it used to fall to the page).
        await expect(sheet.locator('[data-refresh]')).toBeFocused();
        await expectClean(page, state);
    });

    test('Refresh on a card brings this week in, though the Scoreboard behind it shows an earlier week', async ({ page }) => {
        const { state, ref } = await setup(page);
        await showTab(page, 'scoreboard');
        await card(page).locator('.mls-week-step[data-step="-1"]').click();
        await expect(card(page).locator('.mls-week-title')).toContainText('Week 1');
        await page.waitForLoadState('networkidle');
        await page.evaluate(async () => {
            const { playerNameHTML } = await import('/js/shared/ui/playerCard.js');
            document.getElementById('scoreboardTab').insertAdjacentHTML('afterbegin', playerNameHTML({ name: "Ja'Marr Chase" }));
        });
        await page.locator('#scoreboardTab > .player-name-btn').click();
        const lines = page.locator('.pcard .mls-statsheet-lines');
        await expect(lines).toContainText('7 rec, 94 yds, 1 TD (9 tgt)');
        ref.box = { ...BOX, 4866: { rec: 9, rec_tgt: 11, rec_yd: 131, rec_td: 2 } };
        await page.locator('.pcard [data-refresh]').click();
        await expect(lines).toContainText('9 rec, 131 yds, 2 TD (11 tgt)');
        await expect(card(page).locator('.mls-week-title')).toContainText('Week 1');
        await expectClean(page, state);
    });

    test('the card of a player whose game is final: when it loaded, no Refresh', async ({ page }) => {
        const { state } = await setup(page);
        await showTab(page, 'lineup');
        await page.locator('#lineupTab .lineup-slot').filter({ hasText: 'Allen' }).first().locator('.mls-pts-btn').click();
        const sheet = page.locator('.pcard');
        await expect(sheet.locator('.mls-statsheet-lines')).toContainText('22/31, 268 yds, 2 TD, 1 INT');
        await expect(sheet.locator('.mls-statsheet-asof')).toContainText(/as of \d+:\d\d/);
        await expect(sheet.locator('[data-refresh]')).toHaveCount(0);
        await expectClean(page, state);
    });

    test('no games yet: the season is left out', async ({ page }) => {
        const { state } = await setup(page, { week1: { 4866: null } });
        await showTab(page, 'lineup');
        await page.locator('#lineupTab .lineup-slot').filter({ hasText: 'Chase' }).first().locator('.mls-pts-btn').click();
        await expect(page.locator('.pcard .mls-statsheet-now')).toContainText('7 rec');
        await expect(page.locator('.pcard [data-section="games"]')).toBeHidden();
        await expect(page.locator('.pcard .pcard-game')).toHaveCount(0);
        await expect(page.locator('.pcard')).not.toContainText('Last games');
        await expect(page.locator('.toast, .mls-toast')).toHaveCount(0);
        await expectClean(page, state);
    });

    // Improvements F47 (the owner, 2026-12-20: "Not every player's Projection is tappable to see previous weeks").
    test('before his game, his projection opens the sheet: when he kicks off, his projection and his season', async ({ page }) => {
        const { state } = await setup(page, { week1: { 6794: { rec: 8, rec_tgt: 11, rec_yd: 102 }, 4866: { rec: 5, rec_tgt: 8, rec_yd: 71 } } });
        await showTab(page, 'lineup');
        await page.waitForLoadState('networkidle');
        const asked = [];
        page.on('request', r => { if (/\/matchups\/1$/.test(r.url())) asked.push(r.url()); });
        const row = (name) => page.locator('#lineupTab .lineup-slot').filter({ hasText: name }).first();
        const projected = await row('Jefferson').locator('.mls-pts-main').textContent();
        await row('Jefferson').locator('.mls-pts-btn').click();
        const sheet = page.locator('.pcard');
        await expect(sheet.locator('.mls-statsheet-top')).toHaveText(/^@ CHI · \w+ \d+:\d\d [AP]M$/);
        await expect(sheet.locator('.mls-statsheet-pts')).toHaveText(`${projected}proj`);
        // Nothing to refresh yet, and nothing to date.
        await expect(sheet.locator('[data-refresh], .mls-statsheet-asof')).toHaveCount(0);
        await expect(sheet.locator('.pcard-game')).toContainText(['8 rec, 102 yds (11 tgt)']);
        await page.keyboard.press('Escape');
        await expect(sheet).toHaveCount(0);
        await row('Chase').locator('.mls-pts-btn').click();
        await expect(sheet.locator('.pcard-game')).toHaveCount(1);
        // One small request each, and none for the league's old matchups.
        expect(asked).toEqual([]);
        await expectClean(page, state);
    });

    test('his name and his points open the same card: this week, what to do with him, his season, badges', async ({ page }) => {
        const { state } = await setup(page, { week1: { 6794: { rec: 8, rec_tgt: 11, rec_yd: 102 } } });
        await showTab(page, 'lineup');
        await page.waitForLoadState('networkidle');
        const row = page.locator('#lineupTab .lineup-slot').filter({ hasText: 'Jefferson' }).first();
        const sheet = page.locator('.pcard');
        for (const opener of ['.player-name-btn', '.mls-pts-btn']) {
            await row.locator(opener).click();
            await expect(sheet.locator('.mls-statsheet-top')).toHaveText(/^@ CHI · /);
            await expect(sheet.locator('.pcard-game')).toContainText(['8 rec, 102 yds (11 tgt)']);
            // All in one go: the sheet may still be sliding up, so separate reads can be from different moments.
            const ys = await sheet.evaluate(el => ['.mls-statsheet-now', '.pcard-acts', '.pcard-bars', '[data-fold="badges"]', '.pcard-leagues'].map(s => el.querySelector(s).getBoundingClientRect().y));
            expect(ys).toEqual([...ys].sort((x, y) => x - y));
            await page.keyboard.press('Escape');
            await expect(sheet).toHaveCount(0);
            await expect(row.locator(opener)).toBeFocused();
        }
        await expectClean(page, state);
    });

    test('every row opens: on a bye, with no team, and once his game is on without stats; not a typed-in player', async ({ page }) => {
        const { state } = await setup(page, { week1: { 6794: { rec: 8, rec_yd: 102 } } });
        await showTab(page, 'lineup');
        await page.waitForLoadState('networkidle');
        const rows = page.locator('#lineupTab .lineup-slot:not(.empty)');
        await expect(rows.locator('.mls-pts-btn')).toHaveCount(await rows.count());
        const btn = page.locator('#lineupTab .mls-pts-btn[data-id="6794"]');
        const sheet = page.locator('.pcard');
        // change(fn body) runs on Jefferson's player object and the State, then the tab is drawn again.
        // The code goes in as a string for Playwright to run: the site's content rules don't let the page itself run one.
        const change = (body) => page.evaluate(`(async () => {
            const { State } = await import('/js/mls/state.js');
            const id = State.activeLeagueId;
            const p = [...State.manualStartersMap[id].map(s => s.player), ...State.manualBenchMap[id]].find(x => x && x.name.includes('Jefferson'));
            // The card reads his team from Sleeper's player list, newer than the synced roster.
            const map = await (await import('/js/shared/api/sleeper.js')).getSleeperPlayerMap();
            ${body};
            map['6794'].team = p.team === 'FA' ? null : p.team;
            (await import('/js/mls/main.js')).renderLineupUI();
        })()`);
        const opens = async (text) => {
            await btn.click();
            await expect(sheet.locator('.mls-statsheet-lines')).toHaveText(text);
            await expect(sheet.locator('.pcard-game')).toHaveCount(1);
        };
        const close = async () => { await page.keyboard.press('Escape'); await expect(sheet).toHaveCount(0); };

        await page.evaluate(async () => { delete (await import('/js/mls/week/thisWeek.js')).weekStatsFor(2)['6794']; });
        await change("p.team = 'FA'");
        await opens("No game: he isn't on a team.");
        await expect(sheet.locator('.mls-statsheet-pts')).toHaveCount(0);
        await close();

        // His game on, no box score yet: Refresh is there.
        await change("p.team = 'MIN'; State.gamesByTeam.MIN.state = 'in'; State.gameTimesByTeam.MIN = '2026-09-20T17:00:00Z'");
        await opens('No stats yet.');
        await expect(sheet.locator('[data-refresh]')).toBeVisible();
        await expect(sheet.locator('.mls-statsheet-top')).toContainText('Live');
        await close();

        // The scores didn't load, or still say it hasn't started: started, but not called Live (it may be over).
        await change("State.gamesByTeam.MIN.state = null");
        await opens('No stats yet.');
        await expect(sheet.locator('.mls-statsheet-top')).toContainText('Started');
        await expect(sheet).not.toContainText('so far');
        await expect(sheet.locator('[data-refresh]')).toBeVisible();
        await close();

        // On a bye: the week moved to his.
        const bye = await page.evaluate(async () => (await import('/js/shared/data/byes.js')).getByeWeek('MIN', 2026));
        await change(`State.currentNflWeek = ${bye}; delete State.gamesByTeam.MIN; delete State.gameTimesByTeam.MIN`);
        await expect(btn.locator('.mls-pts-sub')).toHaveText('bye');
        await btn.click();
        await expect(sheet.locator('.mls-statsheet-lines')).toHaveText('On bye this week.');
        await close();

        // A player typed into a manual league has no Sleeper id to look up.
        await change("p.id = 'p_1'; State.currentNflWeek = 2");
        await expect(page.locator('#lineupTab .mls-pts-btn[data-id="p_1"]')).toHaveCount(0);
        // The bye week has no projections fixture; nothing else may fail.
        expect(state.errors.filter(e => !e.includes('weekly projections'))).toEqual([]);
    });

    test('a season that does not load says so, not that he has no games', async ({ page }) => {
        await setup(page, { week1: 'fail' });
        await showTab(page, 'lineup');
        await page.locator('#lineupTab .mls-pts-btn[data-id="6794"]').click();
        await expect(page.locator('.pcard [data-section="games"]')).toContainText("His games didn't load.");
        await expect(page.locator('.toast, .mls-toast')).toHaveCount(0);
    });

    test('the week\'s stats fail to load: no lines, no toast, nothing in the console but a warning', async ({ page }) => {
        const { state } = await setup(page, { fail: true });
        await showTab(page, 'scoreboard');
        await expect(board(page).locator('.mls-root-spot')).toBeVisible();
        await expect(page.locator('.mls-stat-line')).toHaveCount(0);
        await showTab(page, 'lineup');
        await expect(page.locator('#lineupTab .lineup-slot').first()).toBeVisible();
        await expect(page.locator('.mls-stat-line')).toHaveCount(0);
        await expectClean(page, state);
    });
});
