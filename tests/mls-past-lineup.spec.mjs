// The Lineup tab for a past week (improvements S41, js/mls/week/pastLineup.js): a past week's Scoreboard tile opens
// that league's lineup as Sleeper had it, read-only, with each player's points, "Week 1 · final" and "Back to week 2";
// a ‹ beside this week's matchup strip gets there too. The rest of the Lineup tab (this week) is hidden meanwhile and
// comes back unchanged.
//
// Fixtures (tests/fixtures/sleeper/make-fixtures.mjs): Sunday of week 2 (as mls-this-week.spec.mjs). Week 1: Fixture
// League's final matchups (you 118.0, Rival 110.0) and Second Fixture League's.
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

const pastCard = (page) => page.locator('#lineupPastWeek');
const prevWeek = (page) => page.locator('#lineupPrevWeek');
const rows = (page, group) => pastCard(page).locator(`ul[aria-label="${group}"] > li`);
const rowOf = (page, name) => pastCard(page).locator('li.mls-past-row').filter({ hasText: name });

// week1: 'ok' | 'fail' | 'empty' (Fixture League's week-1 matchups); league2Week1: Second Fixture League's week-1 file.
async function setup(page, { week1 = 'ok', league2Week1 = 'league2-matchups.json', autoSubs = false, routes } = {}) {
    await page.clock.setFixedTime(SUNDAY);
    const state = await openApp(page, '/lineup/');
    await page.clock.setFixedTime(SUNDAY);
    const asked = { week1: 0 };
    await routeScoreboard(page, route => route.fulfill({ json: scoreboard() }));
    await page.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE_ID}/matchups/2$`), json(fixture('league-matchups-live.json')));
    await page.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE2_ID}/matchups/2$`), json(fixture('league2-matchups.json')));
    await page.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE_ID}/matchups/1$`), route => {
        asked.week1++;
        if (week1 === 'fail') return route.fulfill({ status: 500, body: '' });
        if (week1 === 'empty') return route.fulfill({ json: [] });
        return json(fixture('league-matchups-final.json'))(route);
    });
    await page.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE2_ID}/matchups/1$`), json(fixture(league2Week1)));
    if (autoSubs) {
        await page.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE2_ID}$`), route => {
            const l = JSON.parse(fixture('league2.json'));
            return route.fulfill({ json: { ...l, settings: { ...l.settings, max_subs: 1 } } });
        });
    }
    if (routes) await routes(page);
    await page.evaluate(() => localStorage.setItem('mls_scoreboard_folds', JSON.stringify({ final: false })));
    await seedMls(page);
    await page.fill('#sleeperLeagueId', FIXTURE_LEAGUE2_ID);
    await page.click('#mainSyncBtn');
    await expect(page.locator('#headerLeagueSelect option')).toHaveCount(2);
    await page.waitForLoadState('networkidle');
    // The last league synced is the active one: start on Fixture League.
    await page.selectOption('#headerLeagueSelect', FIXTURE_LEAGUE_ID);
    return { state, asked };
}
const activeLeague = (page) => page.evaluate(async () => (await import('/js/mls/state.js')).State.activeLeagueId);

test.describe('The Lineup tab for a past week', () => {
    test('a past week\'s Scoreboard tile opens that league\'s lineup, read-only, with points; Back returns to this week unchanged', async ({ page }) => {
        const { state } = await setup(page);
        await page.selectOption('#headerLeagueSelect', FIXTURE_LEAGUE2_ID);
        await showTab(page, 'scoreboard');
        await page.locator('#thisWeekCard .mls-week-step[data-step="-1"]').click();
        await expect(page.locator('#thisWeekCard .mls-week-title')).toHaveText('Week 1 recap');
        const tile = page.locator('#thisWeekCard .mls-week-tile').filter({ has: page.locator('.mls-week-name', { hasText: /^Fixture League$/ }) });
        const btn = tile.locator('button.mls-week-tile-btn');
        await expect(btn).toHaveAttribute('data-week', '1');
        await expect(btn).toHaveAttribute('aria-label', 'Fixture League: open its week 1 lineup');
        await btn.click();

        await expect(page.locator('#lineupTab')).toHaveClass(/\bactive\b/);
        expect(await activeLeague(page)).toBe(FIXTURE_LEAGUE_ID);
        await expect(pastCard(page)).toBeVisible();
        await expect(pastCard(page).locator('.mls-week-title')).toHaveText('Week 1 · final');
        await expect(pastCard(page).locator('.mls-week-back')).toHaveText('Back to week 2');
        await expect(pastCard(page).locator('.mls-past-line')).toContainText('vs Rival');
        await expect(pastCard(page).locator('.mls-past-line')).toContainText('118.0–110.0');
        await expect(pastCard(page).locator('.mls-past-line .mls-week-result')).toHaveText('W');
        await expect(pastCard(page).locator('.mls-past-note')).toHaveText('As Sleeper had it · read-only');
        // Round 4: the most the roster could have scored from the same points. Week 1's bench all scored 0, so the
        // empty RB slot can't be filled: Sleeper's lineup was the best one.
        await expect(pastCard(page).locator('.mls-past-best')).toHaveText('You started your best possible lineup.');
        // Sleeper's nine starters in slot order (one slot empty), each with his points; everyone else on the bench, most first.
        await expect(rows(page, 'Starters')).toHaveCount(9);
        await expect(rows(page, 'Starters').nth(0).locator('.slot-badge')).toHaveText('QB');
        await expect(rows(page, 'Starters').nth(0)).toContainText('Josh Allen');
        await expect(rows(page, 'Starters').nth(0).locator('.mls-past-pts-main')).toHaveText('22.0');
        await expect(rows(page, 'Starters').nth(2)).toContainText('Empty slot');
        await expect(rowOf(page, 'Justin Jefferson').locator('.mls-past-pts-main')).toHaveText('20.0');
        await expect(rows(page, 'Starters').nth(6).locator('.slot-badge')).toHaveText('FLEX');
        await expect(rows(page, 'Starters').nth(6)).toContainText('CeeDee Lamb');
        await expect(rows(page, 'Starters').nth(6).locator('.mls-past-pts-main')).toHaveText('16.0');
        await expect(rows(page, 'Bench')).toHaveCount(6);
        await expect(rows(page, 'Bench').locator('.slot-badge').first()).toHaveText('BN');
        // Read-only: nothing to lock, swap or optimize, and this week's sections are out of sight.
        await expect(pastCard(page).locator('[data-action="toggleLock"], [data-action="initiateSwap"], [data-action="overrideAutoLock"]')).toHaveCount(0);
        await expect(page.locator('#lineupTab [data-action="optimizeLineup"]')).toBeHidden();
        await expect(page.locator('#optimalLineupContainer')).toBeHidden();
        await expect(page.locator('#lineupMatchupStrip')).toBeHidden();
        // The app stays on Sleeper's week.
        expect(await page.evaluate(async () => (await import('/js/mls/state.js')).State.currentNflWeek)).toBe(2);

        await pastCard(page).locator('.mls-week-back').click();
        await expect(pastCard(page)).toBeHidden();
        await expect(page.locator('#optimalLineupContainer')).toBeVisible();
        await expect(page.locator('#lineupMatchupStrip')).toBeVisible();
        await expect(page.locator('#lineupMatchupStrip')).toContainText('Week 2');
        await expect(prevWeek(page)).toBeVisible();
        await expect(page.locator('#lineupWeekAnnouncer')).toHaveText('Week 2 lineup');
        await expect(prevWeek(page)).toBeFocused();
        await expectClean(page, state);
    });

    test('back from a past week\'s lineup, the Scoreboard is still on that week (F36)', async ({ page }) => {
        // Going through several leagues' week 1 used to mean stepping back again after each one.
        const { state } = await setup(page);
        await showTab(page, 'scoreboard');
        const title = page.locator('#thisWeekCard .mls-week-title');
        await page.locator('#thisWeekCard .mls-week-step[data-step="-1"]').click();
        await expect(title).toHaveText('Week 1 recap');
        const tile = (name) => page.locator('#thisWeekCard button.mls-week-tile-btn[data-week="1"]').and(page.getByRole('button', { name: `${name}: open its week 1 lineup`, exact: true }));
        for (const name of ['Fixture League', 'Second Fixture League']) {
            await tile(name).click();
            await expect(pastCard(page).locator('.mls-week-title')).toHaveText('Week 1 · final');
            await showTab(page, 'scoreboard');
            await expect(title).toHaveText('Week 1 recap');
        }
        // The browser's Back does the same.
        await tile('Fixture League').click();
        await expect(pastCard(page)).toBeVisible();
        await page.goBack();
        // The tab changes a frame after Back, and the title already says week 1 while the Scoreboard is hidden (improvements W18).
        await expect(page.locator('#scoreboardTab')).toHaveClass(/\bactive\b/);
        await expect(title).toHaveText('Week 1 recap');
        // Meanwhile the Lineup tab's own week is this one: its strip, and what it loads.
        await showTab(page, 'lineup');
        await expect(page.locator('#lineupMatchupStrip')).toContainText('Week 2');
        await showTab(page, 'scoreboard');
        await expect(title).toHaveText('Week 1 recap');
        // The strip is this week's matchup, so it opens the Scoreboard on this week.
        await showTab(page, 'lineup');
        await page.locator('#lineupMatchupStrip').click();
        await expect(page.locator('#scoreboardTab')).toHaveClass(/\bactive\b/);
        await expect(title).toHaveText('Week 2 recap');
        await page.locator('#thisWeekCard .mls-week-step[data-step="-1"]').click();
        await expect(title).toHaveText('Week 1 recap');
        // Any other tab ends it, also by way of the Lineup tab.
        await showTab(page, 'lineup');
        await showTab(page, 'roster');
        await showTab(page, 'scoreboard');
        await expect(title).toHaveText('Week 2 recap');
        await page.locator('#thisWeekCard .mls-week-step[data-step="-1"]').click();
        await expect(title).toHaveText('Week 1 recap');
        // One tap still returns to this week, and it stays there.
        await page.locator('#thisWeekCard .mls-week-back').click();
        await expect(title).toHaveText('Week 2 recap');
        await showTab(page, 'lineup');
        await expect(pastCard(page)).toBeHidden();
        await showTab(page, 'scoreboard');
        await expect(title).toHaveText('Week 2 recap');
        await expectClean(page, state);
    });

    test('a new NFL week ends the Scoreboard\'s chosen week, on the Lineup tab or the Scoreboard (F36)', async ({ page }) => {
        const { state } = await setup(page, {
            // Weeks 3 and 4 have no projections of their own in the fixtures.
            routes: (p) => p.route(/sleeper\.app\/v1\/projections\/nfl\/regular\/2026\/[34]$/, json(fixture('projections-2026-2.json'))),
        });
        const title = page.locator('#thisWeekCard .mls-week-title');
        const newWeek = (week, display = week) => page.evaluate(async ([w, d]) => {
            const s = await import('/js/mls/state.js');
            await s.refreshCurrentNflWeek({ week: w, display_week: d, season: '2026', league_season: '2026' });
        }, [week, display]);
        await showTab(page, 'scoreboard');
        await page.locator('#thisWeekCard .mls-week-step[data-step="-1"]').click();
        await expect(title).toHaveText('Week 1 recap');
        // Monday night: Sleeper's week has moved, the Scoreboard's own hasn't yet. The step back stays.
        await newWeek(3, 2);
        await expect(title).toHaveText('Week 1 recap');
        await expect(page.locator('#thisWeekCard .mls-week-back')).toHaveText('Back to week 2');
        await showTab(page, 'lineup');
        await newWeek(3);
        await showTab(page, 'scoreboard');
        await expect(title).toHaveText(/^Week 3 /);
        await page.locator('#thisWeekCard .mls-week-step[data-step="-1"]').click();
        await expect(title).toHaveText('Week 2 recap');
        await newWeek(4);
        await expect(title).toHaveText(/^Week 4 /);
        await expect(page.locator('#thisWeekCard .mls-week-back')).toHaveCount(0);
        await expectClean(page, state);
    });

    test('back from a lineup, the Scoreboard is at the league you tapped; from another tab, at the top (F36)', async ({ page }) => {
        const { state } = await setup(page);
        await page.setViewportSize({ width: page.viewportSize().width, height: 420 }); // short, so two leagues scroll
        await showTab(page, 'scoreboard');
        const tile = (week) => page.locator(`#thisWeekCard .mls-week-tile-btn[data-league-id="${FIXTURE_LEAGUE2_ID}"]${week ? `[data-week="${week}"]` : ':not([data-week])'}`);
        const topOf = async (loc) => Math.round((await loc.boundingBox()).y);
        // Until it stays there: the Final Window's numbers can still fill in above it. Within 1px: Safari scrolls by whole
        // pixels, and the tile can sit on half of one.
        const goTo = async (loc) => {
            await page.waitForLoadState('networkidle');
            await expect(async () => {
                await loc.evaluate(el => window.scrollBy(0, el.getBoundingClientRect().top - 150));
                await page.waitForTimeout(300);
                expect(Math.abs(await topOf(loc) - 150)).toBeLessThanOrEqual(1);
            }).toPass();
        };
        // A past week, by the tab bar.
        await page.locator('#thisWeekCard .mls-week-step[data-step="-1"]').click();
        await expect(tile(1)).toBeVisible();
        await goTo(tile(1));
        await tile(1).click();
        await expect(pastCard(page)).toBeVisible();
        await showTab(page, 'scoreboard');
        await expect.poll(async () => Math.abs(await topOf(tile(1)) - 150)).toBeLessThanOrEqual(2);
        // This week, by the browser's Back.
        await page.locator('#thisWeekCard .mls-week-back').click();
        await expect(tile()).toBeVisible();
        await goTo(tile());
        await tile().click();
        await expect(page.locator('#lineupTab')).toHaveClass(/\bactive\b/);
        await page.goBack();
        await expect(page.locator('#scoreboardTab')).toHaveClass(/\bactive\b/);
        await expect.poll(async () => Math.abs(await topOf(tile()) - 150)).toBeLessThanOrEqual(2);
        // By way of another tab: the top, as before.
        await tile().click();
        await expect(page.locator('#lineupTab')).toHaveClass(/\bactive\b/);
        await showTab(page, 'roster');
        await showTab(page, 'scoreboard');
        await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
        await expectClean(page, state);
    });

    // Without a view transition the tab changes inside `popstate`, and the browser's own scroll came after the app's.
    test('with Reduce Motion, the browser\'s Back is at the league you tapped too (F72)', async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        const { state } = await setup(page);
        await page.setViewportSize({ width: page.viewportSize().width, height: 420 });
        await showTab(page, 'scoreboard');
        const tile = page.locator(`#thisWeekCard .mls-week-tile-btn[data-league-id="${FIXTURE_LEAGUE2_ID}"]:not([data-week])`);
        const offBy = async () => Math.abs((await tile.boundingBox()).y - 150);
        await expect(tile).toBeVisible();
        await page.waitForLoadState('networkidle');
        await expect(async () => {
            await tile.evaluate(el => window.scrollBy(0, el.getBoundingClientRect().top - 150));
            await page.waitForTimeout(300);
            expect(await offBy()).toBeLessThanOrEqual(1);
        }).toPass();
        expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(50);
        await tile.click();
        await expect(page.locator('#lineupTab')).toHaveClass(/\bactive\b/);
        await page.goBack();
        await expect(page.locator('#scoreboardTab')).toHaveClass(/\bactive\b/);
        await expect.poll(offBy).toBeLessThanOrEqual(2);
        await expectClean(page, state);
    });

    test('"Last week" in the strip\'s corner steps back a week and › forward; ‹ stops at week 1; leaving the tab returns to this week', async ({ page }) => {
        const { state, asked } = await setup(page);
        await showTab(page, 'lineup');
        await expect(page.locator('#lineupMatchupStrip')).toBeVisible();
        await expect(prevWeek(page)).toBeVisible();
        await expect(prevWeek(page)).toHaveText('Last week');
        await expect(prevWeek(page)).toHaveAttribute('aria-label', "Last week's lineup (week 1)");
        // Inside the strip's frame at its bottom right (round 6, owner: not a row of its own under it), on the strip's
        // last line, which keeps room for it: nothing of the strip's is under it.
        const [a, b] = [await prevWeek(page).boundingBox(), await page.locator('#lineupMatchupStrip').boundingBox()];
        expect(a.y).toBeGreaterThan(b.y);
        expect(b.y + b.height - (a.y + a.height)).toBeLessThan(14);
        expect(a.x + a.width).toBeLessThan(b.x + b.width);
        const covered = await page.evaluate(() => {
            const r = document.getElementById('lineupPrevWeek').getBoundingClientRect();
            return [...document.querySelectorAll('#lineupMatchupStrip *')].filter((el) => {
                if (el.closest('.mls-strip-room')) return false;
                return [...el.getClientRects()].some(q => q.width && q.right > r.left && q.left < r.right && q.bottom > r.top && q.top < r.bottom)
                    && !el.children.length;
            }).map(el => el.className.baseVal ?? el.className);
        });
        expect(covered).toEqual([]);
        expect(b.width).toBeGreaterThan(340);

        await prevWeek(page).click();
        await expect(pastCard(page).locator('.mls-week-title')).toHaveText('Week 1 · final');
        await expect(rows(page, 'Starters')).toHaveCount(9);
        expect(asked.week1).toBe(1);
        const step = (dir) => pastCard(page).locator(`.mls-week-step[data-step="${dir}"]`);
        await expect(step(-1)).toBeDisabled(); // week 1
        await expect(step(1)).toBeFocused();
        await expect(page.locator('#lineupWeekAnnouncer')).toHaveText('Week 1 lineup, final');
        await step(1).click();
        await expect(pastCard(page)).toBeHidden();
        await expect(page.locator('#optimalLineupContainer')).toBeVisible();
        await expect(prevWeek(page)).toBeFocused();

        // Again, from memory (no second fetch); a league switch shows that league's week 1.
        await prevWeek(page).click();
        await expect(rows(page, 'Starters')).toHaveCount(9);
        expect(asked.week1).toBe(1);
        await page.selectOption('#headerLeagueSelect', FIXTURE_LEAGUE2_ID);
        await expect(pastCard(page).locator('.mls-week-title')).toHaveText('Week 1 · final');
        await expect(pastCard(page).locator('.mls-past-line')).toContainText('vs Rival');
        // Leaving the tab ends it.
        await showTab(page, 'roster');
        await showTab(page, 'lineup');
        await expect(pastCard(page)).toBeHidden();
        await expect(page.locator('#optimalLineupContainer')).toBeVisible();
        await expectClean(page, state);
    });

    test('the ‹ is drawn with the strip, even when the Lineup tab itself hasn\'t redrawn since (S41 round 2)', async ({ page }) => {
        // Owner's report: the ‹ stayed hidden until a past week had been opened from the Scoreboard. The Lineup tab can
        // draw before Sleeper's week is known, and showing the tab doesn't always redraw it; the strip draws later.
        const { state } = await setup(page);
        await page.reload();
        await page.waitForLoadState('networkidle');
        await expect(page.locator('#setupTab')).toHaveClass(/\bactive\b/);
        await expect(page.locator('#lineupMatchupStrip')).not.toHaveAttribute('hidden', '');
        await expect(prevWeek(page)).not.toHaveAttribute('hidden', '');
        await showTab(page, 'lineup');
        await expect(prevWeek(page)).toBeVisible();
        await prevWeek(page).click();
        await expect(pastCard(page).locator('.mls-week-title')).toHaveText('Week 1 · final');
        await expectClean(page, state);
    });

    test('Best possible: what the bench left behind, and the list keeps a reading width on wide screens (round 4)', async ({ page }) => {
        // Puka Nacua (bench) scored 30 in week 1: in a WR slot over CeeDee Lamb's 16, the best lineup is 132.0.
        const { state } = await setup(page, {
            routes: async (p) => {
                await p.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE_ID}/matchups/1$`), route => {
                    const data = JSON.parse(fixture('league-matchups-final.json'));
                    data[0].players_points['9493'] = 30;
                    return route.fulfill({ json: data });
                });
            },
        });
        await showTab(page, 'lineup');
        await prevWeek(page).click();
        await expect(pastCard(page).locator('.mls-past-best')).toHaveText('Best possible: 132.0 · 14.0 left on the bench');
        await expect(rows(page, 'Bench').nth(0)).toContainText('Puka Nacua');
        const width = await pastCard(page).locator('ul[aria-label="Starters"]').evaluate(el => el.getBoundingClientRect().width);
        expect(width).toBeLessThanOrEqual(720);
        await expectClean(page, state);
    });

    test('week 1 didn\'t load: says so, and Try again loads it', async ({ page }) => {
        let fail = true;
        const { state } = await setup(page, {
            routes: async (p) => {
                await p.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE_ID}/matchups/1$`), route =>
                    fail ? route.fulfill({ status: 500, body: '' }) : json(fixture('league-matchups-final.json'))(route));
            },
        });
        await showTab(page, 'lineup');
        await prevWeek(page).click();
        await expect(pastCard(page)).toContainText("Week 1's lineup didn't load from Sleeper.");
        await expect(rows(page, 'Starters')).toHaveCount(0);
        fail = false;
        await pastCard(page).locator('[data-action="retryLineupWeek"]').click();
        await expect(rows(page, 'Starters')).toHaveCount(9);
        await expectClean(page, state);
    });

    test('a week the league had no games says so', async ({ page }) => {
        const { state } = await setup(page, { week1: 'empty' });
        await showTab(page, 'lineup');
        await prevWeek(page).click();
        await expect(pastCard(page)).toContainText("No matchups in week 1: the league hadn't started yet.");
        await expect(rows(page, 'Starters')).toHaveCount(0);
        await expectClean(page, state);
    });

    test('a starter you named an auto-sub for shows the sub\'s points (F32)', async ({ page }) => {
        // Second Fixture League, week 1, with auto-subs on: CeeDee Lamb (your FLEX) didn't play (no stats entry), and you
        // named Amon-Ra St. Brown (24.0 on the bench).
        const { state } = await setup(page, {
            autoSubs: true, league2Week1: 'league2-matchups-inactive.json',
            routes: async (p) => {
                await p.route(/sleeper\.app\/v1\/stats\/nfl\/regular\/2026\/1$/, route => {
                    const data = JSON.parse(fixture('stats-2026-1.json'));
                    delete data['6786'];
                    data['7547'] = { ...(data['7547'] || {}), gms_active: 1, gp: 1 };
                    return route.fulfill({ json: data });
                });
            },
        });
        await page.evaluate((id) => localStorage.setItem('mls_auto_subs', JSON.stringify({ [id]: { '2026-1': { 6786: '7547' } } })), FIXTURE_LEAGUE2_ID);
        await page.selectOption('#headerLeagueSelect', FIXTURE_LEAGUE2_ID);
        await showTab(page, 'lineup');
        await prevWeek(page).click();
        const lamb = rows(page, 'Starters').filter({ hasText: 'CeeDee Lamb' });
        await expect(lamb.locator('.mls-autosub-badge')).toBeVisible();
        await expect(lamb).toContainText('Amon-Ra St. Brown played for him: 24.0');
        await expect(lamb.locator('.mls-past-pts-main')).toHaveText('24.0');
        await expect(rows(page, 'Bench').filter({ hasText: 'Amon-Ra St. Brown' })).toContainText('Counted for CeeDee Lamb (auto-sub)');
        // The score counts him, as on the Scoreboard: 105.4 + 24.0.
        await expect(pastCard(page).locator('.mls-past-line')).toContainText('129.4');
        await expectClean(page, state);
    });

    test('a manual league has no ‹ (no Sleeper matchups)', async ({ page }) => {
        const state = await openApp(page, '/lineup/');
        await page.evaluate(() => {
            localStorage.setItem('mls_leagues', JSON.stringify([{ leagueId: 'manual_1', name: 'Paper League', roster: [], requirements: { QB: 1 } }]));
            localStorage.setItem('mls_active_league', 'manual_1');
        });
        await page.reload();
        await page.waitForLoadState('networkidle');
        await showTab(page, 'lineup');
        await expect(prevWeek(page)).toBeHidden();
        await expect(pastCard(page)).toBeHidden();
        await expectClean(page, state);
    });
});
