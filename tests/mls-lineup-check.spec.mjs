// The Commissioner page's weekly lineup check (improvements S70). The rules are tests/unit/lineupCheck.test.mjs; here the
// page: the list, the season counts, dismissing, the post, the week being played, the Dashboard's line, empty and error states.
//
// The league: four teams, auto-subs on, in week 8. Week 7 is the byes of BUF (Josh Allen) and WAS (Jayden Daniels).
// Bay started Allen and left TE empty; Cove's Bowers was inactive; Bay also left a slot empty in week 3. Dale is fine.
import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { openApp, expectClean, seedMls, showTab, FIXTURE_LEAGUE_ID } from './helpers.mjs';

const fixture = (name) => JSON.parse(readFileSync(new URL(`./fixtures/sleeper/${name}.json`, import.meta.url), 'utf8'));
const LEAGUE = fixture('league');
const STATE = fixture('state-nfl');
const NAMES = { 1: 'mds_test Team', 2: 'Bay', 3: 'Cove', 4: 'Dale' };
const FINE = { 1: ['6770', '9221', '11604'], 2: ['4881', '4892', '9480'], 3: ['6904', '9509', '11604'], 4: ['6770', '4034', '4217'] };
const WEEKS = { 3: { 2: ['4881', '0', '9480'] }, 7: { 1: ['6770', '9221', '9480'], 2: ['4984', '4892', '0'] }, 8: { 4: ['6770', '0', '4217'] } };
const PLAYED = ['6770', '9221', '4881', '4892', '9480', '6904', '9509', '4034', '4217'];
const lineups = (week) => Object.keys(FINE).map(id => ({
    roster_id: Number(id), matchup_id: id < 3 ? 1 : 2, points: 100, starters: WEEKS[week]?.[id] || FINE[id], players: FINE[id], players_points: {},
}));

async function open(page, opts = {}) {
    const o = { owner: true, type: 0, subs: 3, week: 8, bestBall: 0, down: null, noStats: null, matchupsWait: null, season: 'regular', ...opts };
    const state = await openApp(page, '/lineup/', {
        beforeGoto: async (p) => {
            await p.addInitScript(`window.__copied = []; Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => { window.__copied.push(t); } }, configurable: true });`);
            const at = (path) => new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE_ID}${path}$`);
            const json = (r, body) => r.fulfill({ json: body });
            await p.route(/sleeper\.app\/v1\/state\/nfl$/, r => json(r, { ...STATE, season_type: o.season, week: o.week, leg: o.week, display_week: o.week }));
            await p.route(/sleeper\.(app|com)\/(v1\/)?projections\//, r => json(r, []));
            // Bowers (11604) played every week but 7.
            await p.route(/sleeper\.app\/v1\/stats\/nfl\/regular\/2026\/\d+$/, r => Number(r.request().url().match(/(\d+)$/)[1]) === o.noStats ? r.fulfill({ status: 500, body: '' }) : json(r, Object.fromEntries([...PLAYED, ...(/\/7$/.test(r.request().url()) ? [] : ['11604'])].map(id => [id, { gms_active: 1, gp: 1, pts_ppr: 9 }]))));
            await p.route(at(''), r => json(r, { ...LEAGUE, total_rosters: 4, roster_positions: ['QB', 'RB', 'TE', 'BN', 'BN'], settings: { ...LEAGUE.settings, type: o.type, best_ball: o.bestBall, max_subs: o.subs, playoff_week_start: 15 } }));
            await p.route(at('/users'), r => json(r, Object.entries(NAMES).map(([id, team]) => ({
                user_id: `90000${id}`, display_name: id === '1' ? 'mds_test' : team, is_owner: id === '1' ? o.owner : null, metadata: { team_name: team },
            }))));
            await p.route(at('/rosters'), r => json(r, Object.keys(NAMES).map(id => ({
                roster_id: Number(id), owner_id: `90000${id}`, players: FINE[id], starters: FINE[id], reserve: [], taxi: [], settings: { wins: 4, losses: 3, ties: 0, fpts: 700 },
            }))));
            await p.route(at('/matchups/\\d+'), async r => {
                const week = Number(r.request().url().match(/(\d+)$/)[1]);
                if (week < 7) await o.matchupsWait;
                return o.down === week ? r.fulfill({ status: 500, body: '' }) : json(r, lineups(week));
            });
        },
    });
    await seedMls(page);
    return { state, o };
}

const card = (page) => page.locator('#commishCheck');
const act = (page, name) => card(page).getByRole('button', { name, exact: true });
const text = async (loc) => (await loc.innerText()).replace(/\s+/g, ' ').trim();
const noSlide = async (page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

test('a redraft commissioner gets the Dashboard line, the list and the season counts', async ({ page }) => {
    const { state } = await open(page);
    const line = page.locator('#commishLine');
    await expect(line).toHaveText(/Commissioner\s*Week 7: 2 worth a look in 1 league\s*Open/);
    await line.click();
    await expect(card(page).locator('.mls-week-title')).toHaveText('Week 7');
    await expect(card(page).locator('.mls-week-summary')).toHaveText('2 worth a look');
    await expect(card(page).locator('.mls-commish-team')).toHaveCount(1);
    await expect(card(page).locator('.mls-commish-team h5 small')).toHaveText('3 this season');
    expect(await text(card(page).locator('.mls-commish-team'))).toBe('Bay 3 this season QB Josh Allen on bye TE Empty slot');
    // Bowers may have had an auto-sub: his own list, not counted.
    expect(await text(card(page).locator('.mls-commish-subs li'))).toBe('TE Brock Bowers Cove, Fixture League');
    await expect(card(page)).toContainText("Byes go by each player's team today");
    await expect(card(page)).not.toContainText(/penalty/i);
    await expect(page.locator('#commishTools')).toBeHidden();
    await expect(page.locator('#commishOrder')).toBeHidden(); // no rookie draft in a redraft league
    await noSlide(page);
    await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
    await noSlide(page);
    await expectClean(page, state);
});

test('the post can be read and changed before it is copied', async ({ page }) => {
    const { state } = await open(page);
    await showTab(page, 'commish');
    await act(page, 'Copy post for Fixture League').click();
    const sheet = page.locator('.mls-commish-post-sheet');
    const box = sheet.getByLabel('The post');
    const post = 'Week 7 lineup check, worth a look:\n\nBay: empty TE slot, Josh Allen (QB) on bye';
    await expect(box).toHaveValue(post);
    expect(await box.evaluate(b => b.scrollHeight - b.clientHeight)).toBeLessThanOrEqual(0); // all of it shows
    await box.fill(`${post}\nSet them by Sunday!`);
    await sheet.getByRole('button', { name: 'Copy', exact: true }).click();
    await expect(sheet.getByText('Copied!')).toBeVisible();
    expect(await page.evaluate(() => window.__copied)).toEqual([`${post}\nSet them by Sunday!`]);
    await page.keyboard.press('Escape');
    await expect(sheet).toHaveCount(0);
    // That week's post is marked as copied, and opens again; another week's isn't.
    const again = act(page, 'Copied. Open the post for Fixture League again');
    await expect(again).toBeFocused();
    await expect(again).toHaveText('Copied');
    await act(page, 'Next week').click();
    await expect(act(page, 'Copy post for Fixture League')).toHaveText('Copy post');
    // Kept through a reload and a sync. A post opened and not copied leaves no mark.
    await page.reload();
    await showTab(page, 'setup');
    await seedMls(page);
    await showTab(page, 'commish');
    await again.click();
    await expect(box).toHaveValue(post);
    await page.keyboard.press('Escape');
    await act(page, 'Next week').click();
    await act(page, 'Copy post for Fixture League').click();
    await page.keyboard.press('Escape');
    await expect(act(page, 'Copy post for Fixture League')).toBeFocused();
    await expectClean(page, state);
});

test('a dismissed one leaves the list, the count and the post, through a reload and a sync, until put back', async ({ page }) => {
    const { state } = await open(page);
    await showTab(page, 'commish');
    await expect(card(page).locator('.mls-commish-team h5 small')).toHaveText('3 this season');
    await act(page, "Dismiss Bay's Josh Allen").click();
    await expect(card(page).locator('.mls-week-summary')).toHaveText('1 worth a look');
    await expect(card(page).locator('.mls-commish-team h5 small')).toHaveText('2 this season');
    await expect(act(page, "Dismiss Bay's empty TE slot")).toBeFocused();
    await page.reload();
    await showTab(page, 'setup');
    await seedMls(page);
    await expect(page.locator('#commishLine')).toContainText('Week 7: 1 worth a look');
    await showTab(page, 'commish');
    await expect(card(page)).toContainText('1 dismissed this week.');
    await act(page, "Dismiss Bay's empty TE slot").click();
    await act(page, "Dismiss Cove's Brock Bowers").click();
    await expect(card(page).locator('.mls-week-summary')).toHaveText('Nothing to look at');
    await expect(act(page, 'Put back')).toBeFocused();
    await act(page, 'Put back').click();
    await expect(card(page).locator('.mls-commish-item')).toHaveCount(3);
    expect(await page.evaluate(async (id) => (await import('/js/mls/state.js')).State.leagues.find(l => l.leagueId === id).lineupDismissed, FIXTURE_LEAGUE_ID)).toBeUndefined();
    await expectClean(page, state);
});

test('the week being played shows empty slots, not counted; an earlier week says when there is nothing', async ({ page }) => {
    const { state } = await open(page);
    await showTab(page, 'commish');
    await act(page, 'Next week').click();
    await expect(card(page).locator('.mls-commish-note')).toContainText('Lineups can still change. Not counted yet.');
    expect(await text(card(page).locator('.mls-commish-team'))).toBe('Dale RB Empty slot');
    await expect(act(page, 'Next week')).toBeDisabled();
    await act(page, 'Copy post for Fixture League').click();
    await expect(page.getByLabel('The post')).toHaveValue('Week 8 lineups that still need a look:\n\nDale: empty RB slot');
    await page.keyboard.press('Escape');
    for (let i = 0; i < 2; i++) await act(page, 'Previous week').click();
    await expect(card(page).locator('.mls-week-title')).toHaveText('Week 6');
    await expect(act(page, 'Previous week')).toBeFocused();
    await expect(card(page).locator('.mls-week-summary')).toHaveText('Nothing to look at');
    await expectClean(page, state);
});

test('without auto-subs an inactive starter counts and is in the post', async ({ page }) => {
    await open(page, { subs: 0 });
    await showTab(page, 'commish');
    await expect(card(page).locator('.mls-week-summary')).toHaveText('3 worth a look');
    await expect(card(page).locator('.mls-commish-subs')).toHaveCount(0);
    await act(page, 'Copy post for Fixture League').click();
    await expect(page.getByLabel('The post')).toHaveValue(/\nCove: Brock Bowers \(TE\) inactive$/);
});

test('a league that fails says so and offers to try again; a week that fails leaves the count out', async ({ page }) => {
    const { o } = await open(page, { down: 7 });
    await expect(page.locator('#commishLine')).toHaveText(/Commissioner\s*Week 7 lineup check\s*Open/);
    await showTab(page, 'commish');
    await expect(card(page)).toContainText("Couldn't get Fixture League from Sleeper.");
    o.down = 3;
    await act(page, 'Try again').click();
    await expect(card(page).locator('.mls-commish-team')).toHaveCount(1);
    await page.waitForLoadState('networkidle');
    await expect(card(page).locator('.mls-commish-team h5 small')).toHaveCount(0);
});

test('Best Ball and leagues you only play in have no check; week 1 has nothing finished', async ({ page }) => {
    const { o } = await open(page, { bestBall: 1 });
    const hidden = async () => {
        await expect(page.locator('#commishLine')).toBeHidden();
        await expect(page.locator('#commishNavBtn')).toHaveAttribute('hidden', '');
    };
    await hidden();
    Object.assign(o, { bestBall: 0, owner: false });
    await seedMls(page);
    await hidden();
    Object.assign(o, { owner: true, week: 1 });
    await page.reload();
    await seedMls(page);
    await expect(page.locator('#commishLine')).toContainText('Week 1 lineup check');
    await showTab(page, 'commish');
    await expect(card(page).locator('.mls-week-title')).toHaveText('Week 1');
    await expect(act(page, 'Previous week')).toBeDisabled();
});

test('with a dynasty league, two buttons show one tool at a time: the check, then the draft order from the playoffs', async ({ page }) => {
    const { o } = await open(page, { type: 2 });
    const order = page.locator('#commishOrder');
    const tool = (name) => page.locator('#commishTools').getByRole('button', { name, exact: true });
    await expect(page.locator('#commishLine')).toContainText('Week 7: 2 worth a look');
    await showTab(page, 'commish');
    await expect(tool('Lineup check')).toHaveAttribute('aria-pressed', 'true');
    await expect(card(page)).toBeVisible();
    await expect(order).toBeHidden();
    await tool('Draft order').click();
    await expect(order.locator('.mls-commish-fold')).toBeVisible();
    await expect(card(page)).toBeHidden();
    await noSlide(page);
    // The Dashboard's line opens what it's about.
    await showTab(page, 'setup');
    await page.locator('#commishLine').click();
    await expect(card(page)).toBeVisible();
    await expect(order).toBeHidden();
    o.week = 15;
    await page.reload();
    await showTab(page, 'setup');
    await expect(page.locator('#commishLine')).toContainText('2027 draft order');
    await showTab(page, 'commish');
    await expect(order).toBeVisible();
    await tool('Lineup check').click();
    await expect(order).toBeHidden();
    await expect(card(page).locator('.mls-week-title')).toHaveText('Week 14');
});

// From the fresh review.
test("a week whose stats don't load leaves the season count and the Dashboard's count out", async ({ page }) => {
    const { o } = await open(page, { noStats: 7 });
    const line = page.locator('#commishLine');
    await expect(line).toHaveText(/Commissioner\s*Week 7 lineup check\s*Open/);
    await line.click();
    await expect(card(page)).toContainText("Inactive starters aren't listed: the week's stats didn't load.");
    await expect(card(page).locator('.mls-commish-team')).toHaveCount(1);
    await page.waitForLoadState('networkidle');
    await expect(card(page).locator('.mls-commish-team h5 small')).toHaveCount(0);
    o.noStats = null;
    await showTab(page, 'setup');
    await showTab(page, 'commish');
    await expect(card(page).locator('.mls-commish-team h5 small')).toHaveText('3 this season');
});

test('while the post is open, the counts and a sync can come in: focus and the copied mark hold', async ({ page }) => {
    let go;
    const { state } = await open(page, { matchupsWait: new Promise(r => { go = r; }) });
    await showTab(page, 'commish');
    await act(page, 'Copy post for Fixture League').click();
    await expect(card(page).locator('h5 small')).toHaveCount(0);
    go();
    await expect(card(page).locator('h5 small')).toHaveText('3 this season');
    await page.evaluate(async () => { // what a sync does: a new object for the league
        const { State } = await import('/js/mls/state.js');
        State.leagues = State.leagues.map(l => ({ ...l }));
    });
    await page.locator('.mls-commish-post-sheet').getByRole('button', { name: 'Copy', exact: true }).click();
    await page.keyboard.press('Escape');
    await expect(act(page, 'Copied. Open the post for Fixture League again')).toBeFocused();
    await expectClean(page, state);
});

test("when Sleeper's week moves, the check on screen moves too, and stats from mid-week aren't used", async ({ page }) => {
    const { state } = await open(page, { subs: 0 });
    await showTab(page, 'commish');
    await act(page, 'Next week').click();
    await expect(card(page).locator('.mls-commish-note')).toBeVisible(); // week 8's lineups and stats, asked for mid-week
    let asked = 0;
    await page.route(/stats\/nfl\/regular\/2026\/8$/, r => { asked++; return r.fulfill({ status: 500, body: '' }); });
    await page.evaluate(async () => (await import('/js/mls/state.js')).refreshCurrentNflWeek({ week: 9, display_week: 9, season: '2026', league_season: '2026', season_type: 'regular' }));
    await expect(card(page).locator('.mls-week-title')).toHaveText('Week 8');
    await expect(card(page).locator('.mls-commish-note')).toHaveCount(0);
    await expect(card(page)).toContainText("Inactive starters aren't listed: the week's stats didn't load.");
    expect(asked).toBeGreaterThan(0);
    await act(page, "Dismiss Dale's empty RB slot").click();
    await expect(card(page).locator('.mls-week-title')).toHaveText('Week 8');
    await expect(card(page)).toContainText('1 dismissed this week.');
});

test("stats for a week that hasn't been played aren't kept", async ({ page }) => {
    await open(page);
    let body = {};
    await page.route(/stats\/nfl\/regular\/2027\/3$/, r => r.fulfill({ json: body }));
    const ask = () => page.evaluate(async () => Object.keys(await (await import('/js/shared/api/sleeperStats.js')).getPastWeekStats('2027', 3)));
    expect(await ask()).toEqual([]);
    body = { 6770: { gp: 1 } };
    expect(await ask()).toEqual(['6770']);
});
