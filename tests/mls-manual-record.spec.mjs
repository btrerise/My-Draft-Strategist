// A manual league's W-L (improvements S60): results entered in the Setup tab's Results grid (any week) or on the
// Scoreboard once a week is Final, and the record where a Sleeper league's shows: the Dashboard card, the Roster tab,
// the Scoreboard's Record and its paid / free split. Playoff weeks don't count. Backup carries the results.
import { test, expect } from '@playwright/test';
import { openApp, expectClean, showTab, seedMls, openForms, FIXTURE_LEAGUE_ID, FIXTURE_LEAGUE2_ID, routeScoreboard } from './helpers.mjs';
import { readFileSync } from 'node:fs';

const fixture = (name) => readFileSync(new URL(`./fixtures/sleeper/${name}`, import.meta.url), 'utf8');
const GAMES = [['BUF', 'BAL'], ['CIN', 'DAL'], ['LV', 'ATL'], ['DET', 'NYG'], ['HOU', 'PHI'], ['KC', 'DEN'], ['MIN', 'CHI']];
const scoreboard = (final) => ({ events: GAMES.map(([a, b]) => ({
    date: '2026-09-20T17:00:00Z', status: { type: { state: final || a !== 'MIN' ? 'post' : 'pre' } },
    competitions: [{ competitors: [{ team: { abbreviation: a }, homeAway: 'away' }, { team: { abbreviation: b }, homeAway: 'home' }] }],
})) });

const manualCard = (page) => page.locator('#leagueCards > .mls-lc-card').filter({ hasText: 'Hand League' });
const cell = (page, wk) => page.locator(`#manualResultsGrid [data-week="${wk}"]`);
const stored = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('mls_leagues')).find(l => l.leagueId.startsWith('manual_')));

async function makeManual(page) {
    await openForms(page); // past the start card, after a reload (U2a)
    await page.fill('#newLeagueName', 'Hand League');
    await page.getByRole('button', { name: 'Create Manual' }).click();
    await expect(page.locator('#headerLeagueSelect option:checked')).toHaveText('Hand League');
}

test('the Results grid: three results, the record on the card and the Roster tab, playoff weeks, a reload', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    const state = await openApp(page, '/lineup/');
    await seedMls(page);
    // A Sleeper league has no grid.
    await showTab(page, 'setup');
    await expect(page.locator('#manualResultsWrap')).toBeHidden();
    await makeManual(page);
    await showTab(page, 'setup');
    await expect(page.locator('#manualResultsWrap')).toBeVisible();
    await expect(page.locator('#manualResultsGrid button')).toHaveCount(18);
    // Six across on a phone (nine on a desktop, below).
    const cols = await page.locator('#manualResultsGrid').evaluate(g => getComputedStyle(g).gridTemplateColumns.split(' ').length);
    expect(cols).toBe(6);
    // Empty: no record anywhere; the card offers "Enter results".
    await expect(page.locator('#manualResultsRecord')).toHaveText('');
    await expect(manualCard(page).locator('.mls-lc-record')).toHaveText('Enter results');

    // Week 1 won, week 2 lost (two taps), week 4 tied (three taps); week 3 left blank, which isn't a loss.
    await showTab(page, 'setup');
    await cell(page, 1).click();
    await cell(page, 2).click(); await cell(page, 2).click();
    for (let i = 0; i < 3; i++) await cell(page, 4).click();
    await expect(cell(page, 4)).toBeFocused();
    await expect(page.locator('#manualResultsGrid .mls-results-r')).toHaveText(['W', 'L', '–', 'T', ...Array(14).fill('–')]);
    await expect(page.locator('#manualResultsRecord')).toHaveText('1–1–1');
    // Every cell stays inside the phone's width (six a row).
    const right = await page.locator('#manualResultsGrid').evaluate(g => Math.max(...[...g.children].map(c => c.getBoundingClientRect().right)));
    expect(right).toBeLessThanOrEqual(375);

    // A playoff week (15 on by default) is dashed and doesn't count; "None" counts it.
    await expect(cell(page, 15)).toHaveClass(/is-playoff/);
    await cell(page, 15).click();
    await expect(page.locator('#manualResultsRecord')).toHaveText('1–1–1');
    await page.locator('#manualPlayoffStart').selectOption('19');
    await expect(page.locator('#manualResultsRecord')).toHaveText('2–1–1');
    await expect(cell(page, 15)).not.toHaveClass(/is-playoff/);
    await page.locator('#manualPlayoffStart').selectOption('15');
    await expect(page.locator('#manualResultsRecord')).toHaveText('1–1–1');

    await showTab(page, 'setup');
    await expect(manualCard(page).locator('.mls-lc-record')).toHaveText('1–1–1');
    await showTab(page, 'roster');
    await expect(page.locator('#rosterRecord .mls-roster-record-wl')).toHaveText('1–1–1');
    await expect(page.locator('#rosterRecord .mls-roster-record-points')).toHaveCount(0);
    await expect(page.locator('#rosterRecord .mls-roster-record-standing')).toHaveCount(0);

    // Saved on the league, by season; a reload keeps it.
    const l = await stored(page);
    expect(Object.values(l.manualResults)[0]).toEqual({ 1: 'W', 2: 'L', 4: 'T', 15: 'W' });
    await page.reload();
    await page.waitForLoadState('networkidle');
    await expect(manualCard(page).locator('.mls-lc-record')).toHaveText('1–1–1');
    await showTab(page, 'setup');
    await expect(page.locator('#manualResultsRecord')).toHaveText('1–1–1');
    await expectClean(page, state);
});

test('the Scoreboard: Won / Lost / Tied once the week is Final, in the Record and the paid split', async ({ page }) => {
    let final = false;
    await page.clock.setFixedTime(new Date('2026-09-20T22:00:00Z'));
    const state = await openApp(page, '/lineup/');
    await routeScoreboard(page, route => route.fulfill({ json: scoreboard(final) }));
    await page.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE_ID}/matchups/\\d+$`), route =>
        route.fulfill({ contentType: 'application/json', body: fixture(final ? 'league-matchups-final.json' : 'league-matchups-live.json') }));
    await page.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE2_ID}/matchups/\\d+$`), route =>
        route.fulfill({ contentType: 'application/json', body: fixture('league2-matchups.json') }));
    await seedMls(page);
    await page.fill('#sleeperLeagueId', FIXTURE_LEAGUE2_ID);
    await page.click('#mainSyncBtn');
    await expect(page.locator('#headerLeagueSelect option')).toHaveCount(2);
    await makeManual(page);
    const card = page.locator('#thisWeekCard');

    // Before Final: a note, no tile.
    await showTab(page, 'scoreboard');
    await expect(card.locator('.mls-week-notes')).toContainText('1 manual league: enter its result here once the week is Final');
    await expect(card.locator('.mls-week-manual')).toHaveCount(0);

    // Final: the tile, nothing chosen, not in the Record yet.
    final = true;
    await page.clock.setFixedTime(new Date('2026-09-21T04:00:00Z'));
    await card.locator('[data-action="refreshThisWeek"]').click();
    await expect(card.locator('.mls-week-head .mls-week-status')).toHaveText('Final');
    const tile = card.locator('.mls-week-manual');
    await expect(tile).toContainText('Hand League');
    await expect(tile).toContainText('How did week 2 go?');
    // Not cut off in the tile's narrow column on a computer.
    expect(await tile.locator('.mls-week-tile-who').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    await expect(tile.locator('[aria-pressed="true"]')).toHaveCount(0);
    await expect(card.locator('.mls-week-head')).toContainText('Record 2–0');
    await expect(card).not.toContainText('enter its result here');

    // Won: in the Record, the tile turns green, the card shows 1–0.
    await tile.getByRole('button', { name: 'Won' }).click();
    await expect(card.locator('.mls-week-head')).toContainText('Record 3–0');
    await expect(tile).toHaveClass(/is-win/);
    await expect(tile.getByRole('button', { name: 'Won' })).toHaveAttribute('aria-pressed', 'true');
    await expect(tile.getByRole('button', { name: 'Won' })).toBeFocused();
    await expect(tile).toContainText('Season 1–0');
    // Lost instead.
    await tile.getByRole('button', { name: 'Lost' }).click();
    await expect(card.locator('.mls-week-head')).toContainText('Record 2–1');
    await expect(tile).toHaveClass(/is-loss/);

    // Paid: Edit's $ Paid now on a manual league too; the split counts it.
    await showTab(page, 'setup');
    await page.locator('[data-action="toggleLeagueReorder"]').first().click();
    await manualCard(page).locator('[data-action="toggleLeaguePaid"]').click();
    await expect(manualCard(page).locator('.mls-lc-record')).toHaveText('0–1');
    await showTab(page, 'scoreboard');
    await expect(card.locator('.mls-week-split-group[aria-label="By stakes"]')).toContainText('Paid 0–1');
    await expect(card.locator('.mls-week-split-group[aria-label="By stakes"]')).toContainText('Free 2–0');

    // Tapping the one that's on clears it: missing, not a loss.
    await tile.getByRole('button', { name: 'Lost' }).click();
    await expect(card.locator('.mls-week-head')).toContainText('Record 2–0');
    await showTab(page, 'setup');
    await expect(manualCard(page).locator('.mls-lc-record')).toHaveText('Enter results');
    // "Past weeks" on the tile goes to the Results grid.
    await showTab(page, 'scoreboard');
    await tile.getByRole('button', { name: /Past weeks/ }).click();
    await expect(page.locator('#setupTab')).toHaveClass(/active/);
    await expect(page.locator('#manualResultsWrap')).toBeVisible();
    await expectClean(page, state);
});

test('Backup and Restore carry the results', async ({ page }) => {
    const state = await openApp(page, '/lineup/');
    await seedMls(page);
    await makeManual(page);
    await showTab(page, 'setup');
    await page.locator('#manualResultsGrid [data-week="3"]').click();
    await page.locator('#manualPlayoffStart').selectOption('14');
    await showTab(page, 'settings');
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export Backup' }).click()]);
    const path = await download.path();
    // Lose them, then restore.
    await page.evaluate(() => {
        const ls = JSON.parse(localStorage.getItem('mls_leagues'));
        ls.forEach(l => { delete l.manualResults; delete l.playoffWeekStart; delete l.record; });
        localStorage.setItem('mls_leagues', JSON.stringify(ls));
    });
    await page.setInputFiles('#mlsImportFileInput', path);
    await Promise.all([page.waitForEvent('load'), page.locator('#mds-confirm-overlay [data-confirm-action="ok"]').click()]);
    await page.waitForLoadState('networkidle');
    const l = await stored(page);
    expect(Object.values(l.manualResults)[0]).toEqual({ 3: 'W' });
    expect(l.playoffWeekStart).toBe(14);
    await expect(manualCard(page).locator('.mls-lc-record')).toHaveText('1–0');
    await expectClean(page, state);
});

test('the links to Results: the card\'s record and the tile\'s Past weeks open the folded card; later weeks dimmed; nine across on desktop', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    const state = await openApp(page, '/lineup/');
    await seedMls(page);
    await makeManual(page);
    // Folds as a person has them (the helpers open both): forget the opened ones and reload.
    await page.evaluate(() => localStorage.removeItem('mls_setup_folds'));
    await page.reload();
    await page.waitForLoadState('networkidle');
    const wk = await page.evaluate(async () => (await import('/js/mls/state.js')).State.currentNflWeek);
    expect(wk).toBeGreaterThan(0);
    // The Requirements card is folded once there's a league: the link opens it.
    await expect(page.locator('#activeReqBody')).toBeHidden();
    await page.evaluate(() => window.scrollTo(0, 0));
    await manualCard(page).locator('[data-action="goToManualResults"]').click();
    await expect(page.locator('#activeReqBody')).toBeVisible();
    await expect(cell(page, wk)).toBeFocused();
    await expect(page.locator('#manualResultsWrap')).toBeInViewport();
    const cols = await page.locator('#manualResultsGrid').evaluate(g => getComputedStyle(g).gridTemplateColumns.split(' ').length);
    expect(cols).toBe(9);
    await expect(cell(page, wk)).not.toHaveClass(/is-later/);
    await expect(cell(page, wk + 1)).toHaveClass(/is-later/);
    // With a result the card shows the record (still a link); the Sleeper league's card keeps its plain record.
    await cell(page, wk).click();
    await expect(manualCard(page).locator('.mls-lc-record')).toHaveText('1\u20130');
    await expect(page.locator('#leagueCards > .mls-lc-card').first().locator('button.mls-lc-record')).toHaveCount(0);
    await expectClean(page, state);
});


// Improvements F37: with only manual leagues the Scoreboard showed "Sync a Sleeper league", so results went in the grid only.
const SUNDAY = '2026-09-20T22:00:00Z', MONDAY_NIGHT = '2026-09-21T04:00:00Z';
const card = (page) => page.locator('#thisWeekCard');
// openApp has loaded the week's games by the time a test routes its own: read them again, at the test's time.
async function reloadAt(page, time) {
    await page.clock.setFixedTime(new Date(time));
    await page.reload();
    await page.waitForLoadState('networkidle');
}

test('only manual leagues: the Scoreboard waits for Final, then takes the result; earlier weeks too', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    let final = false;
    const asked = [];
    page.on('request', r => { if (/sleeper\.(app|com)\/.*(matchups|projections|stats)/.test(r.url())) asked.push(r.url()); });
    const state = await openApp(page, '/lineup/');
    await routeScoreboard(page, route => route.fulfill({ json: scoreboard(final) }));
    await reloadAt(page, SUNDAY);
    // No league at all: the button to add some (U2a).
    await showTab(page, 'scoreboard');
    await expect(card(page)).toContainText('Add your leagues to see every matchup here');
    await showTab(page, 'setup');
    await makeManual(page);
    asked.length = 0;

    // While games are on: when to come back, and none of what only Sleeper leagues have.
    await showTab(page, 'scoreboard');
    await expect(card(page).locator('.mls-week-title')).toHaveText('Week 2 Recap'); // games are on
    await expect(card(page)).toContainText("Once week 2's last game is final, say here how Hand League went.");
    await expect(card(page)).not.toContainText('Sync a Sleeper league');
    await expect(card(page)).not.toContainText('Player Scoreboard');
    await expect(card(page).locator('.mls-week-manual')).toHaveCount(0);
    await expect(page.locator('#exportScoreboardBtn')).toHaveCount(0);

    final = true;
    await page.clock.setFixedTime(new Date(MONDAY_NIGHT));
    await card(page).locator('[data-action="refreshThisWeek"]').click();
    await expect(card(page).locator('.mls-week-head .mls-week-status')).toHaveText('Final');
    await expect(card(page).locator('.mls-week-head')).toContainText('Record 0–0 · 1 to enter');
    const tile = card(page).locator('.mls-week-manual');
    await tile.getByRole('button', { name: 'Won' }).click();
    await expect(card(page).locator('.mls-week-head')).toContainText('Record 1–0');
    await expect(card(page).locator('.mls-week-head')).not.toContainText('to enter');
    await expect(page.locator('#exportScoreboardBtn')).toBeVisible();

    // Last week's, with the arrow.
    await card(page).getByRole('button', { name: 'Previous week' }).click();
    await expect(tile).toContainText('How did week 1 go?');
    await tile.getByRole('button', { name: 'Lost' }).click();
    await expect(tile).toContainText('Season 1–1');
    expect(Object.values((await stored(page)).manualResults)[0]).toEqual({ 1: 'L', 2: 'W' });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
    expect(asked).toEqual([]); // nothing to ask Sleeper for but the games
    await expectClean(page, state);
});

test('only manual leagues: entering one result leaves the next league where it was', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    const state = await openApp(page, '/lineup/');
    await routeScoreboard(page, route => route.fulfill({ json: scoreboard(true) }));
    await reloadAt(page, MONDAY_NIGHT);
    await makeManual(page);
    await page.clock.setFixedTime(new Date(Date.parse(MONDAY_NIGHT) + 1000)); // a manual league's id is the time it was made
    await page.fill('#newLeagueName', 'Second Hand');
    await page.getByRole('button', { name: 'Create Manual' }).click();
    await showTab(page, 'scoreboard');
    const tiles = card(page).locator('.mls-week-manual');
    await expect(tiles).toHaveCount(2);
    const top = () => tiles.nth(1).evaluate(el => Math.round(el.getBoundingClientRect().top + scrollY));
    const before = await top();
    await tiles.nth(0).getByRole('button', { name: 'Won' }).click();
    await expect(card(page).locator('.mls-week-splits-row')).toContainText('Redraft 1–0');
    expect(await top()).toBe(before);
    await tiles.nth(1).getByRole('button', { name: 'Lost' }).click();
    await expect(card(page).locator('.mls-week-head')).toContainText('Record 1–1');
    await expectClean(page, state);
});

test("only manual leagues: the Dashboard's week line says what's left to enter and opens the Scoreboard", async ({ page }) => {
    let final = false;
    const state = await openApp(page, '/lineup/');
    await routeScoreboard(page, route => route.fulfill({ json: scoreboard(final) }));
    const line = page.locator('#weekSummaryLine');
    await expect(line).toBeHidden(); // no league at all
    await makeManual(page);
    await reloadAt(page, SUNDAY);
    await expect(line).toContainText("Week 2 Recapenter results once it's Final");
    final = true;
    await reloadAt(page, MONDAY_NIGHT);
    await expect(line).toContainText('Record 0–0 · 1 to enter');
    await expect(line.locator('.mls-week-status')).toHaveText('Final');
    await line.click();
    await card(page).locator('.mls-week-manual').getByRole('button', { name: 'Won' }).click();
    await showTab(page, 'setup');
    await expect(line).toContainText('Record 1–0');
    await expect(line).not.toContainText('to enter');
    await expectClean(page, state);
});

const nflState = (page, over) => page.route(/sleeper\.app\/v1\/state\/nfl$/, route =>
    route.fulfill({ json: { week: 2, display_week: 2, season: '2026', league_season: '2026', season_type: 'regular', ...over } }));

for (const [name, over] of [['off-season', { week: 0, display_week: 0, season_type: 'off' }], ['preseason', { week: 3, display_week: 3, season_type: 'pre' }]]) {
    test(`only manual leagues in the ${name}: no week to enter, and where any week's results are`, async ({ page }) => {
        const state = await openApp(page, '/lineup/');
        await makeManual(page);
        await nflState(page, over);
        await page.reload();
        await page.waitForLoadState('networkidle');
        await expect(page.locator('#weekSummaryLine')).toBeHidden();
        await showTab(page, 'scoreboard');
        await expect(card(page)).toContainText("The regular season isn't on.");
        await expect(card(page).locator('.mls-week-step, .mls-week-manual')).toHaveCount(0);
        await expectClean(page, state);
    });
}

test("only manual leagues, on a Tuesday the scores don't load: last week is over anyway, since Sleeper is on the next", async ({ page }) => {
    await openApp(page, '/lineup/');
    await makeManual(page);
    await nflState(page, { week: 3, display_week: 2 });
    await routeScoreboard(page, route => route.abort());
    await reloadAt(page, '2026-09-22T17:00:00Z');
    await expect(page.locator('#weekSummaryLine')).toContainText('Week 2 Recap');
    await showTab(page, 'scoreboard');
    await expect(card(page).locator('.mls-week-title')).toHaveText('Week 2 Recap');
    await card(page).locator('.mls-week-manual').getByRole('button', { name: 'Won' }).click();
    await expect(card(page).locator('.mls-week-head')).toContainText('Record 1–0');
});

test("only manual leagues, and the games don't load: it says so, and Refresh recovers", async ({ page }) => {
    let down = true;
    await openApp(page, '/lineup/');
    await routeScoreboard(page, route => down ? route.abort() : route.fulfill({ json: scoreboard(true) }));
    await makeManual(page);
    await reloadAt(page, MONDAY_NIGHT);
    await showTab(page, 'scoreboard');
    await expect(card(page)).toContainText("Couldn't load this week's games");
    await expect(card(page).locator('.mls-week-manual')).toHaveCount(0);
    down = false;
    await card(page).locator('[data-action="refreshThisWeek"]').click();
    await expect(card(page).locator('.mls-week-manual')).toHaveCount(1);
    await expect(card(page)).not.toContainText("Couldn't load");
});

// The image's words, read from html2canvas's copy of the page (as mls-mvp-lvp.spec.mjs does).
async function recapText(page) {
    await page.route(/html2canvas\.min\.js$/, route => route.fulfill({
        contentType: 'text/javascript', body: readFileSync(new URL('./node_modules/html2canvas/dist/html2canvas.min.js', import.meta.url), 'utf8') + `
;(() => {
    const original = window.html2canvas;
    window.html2canvas = (element, options = {}) => original(element, { ...options, onclone: async (doc) => {
        if (options.onclone) await options.onclone(doc);
        window.__shareText = doc.getElementById(element.id).innerText;
    } });
})();` }));
    const download = page.waitForEvent('download');
    await page.locator('#exportScoreboardBtn').click();
    expect((await download).suggestedFilename()).toBe('Week_2_Recap_MLS.png');
    return (await page.evaluate(() => window.__shareText)).replace(/\s+/g, ' ');
}

for (const withSleeper of [true, false]) {
    test(`Export Recap shows the manual leagues' results, ${withSleeper ? 'beside Sleeper leagues' : 'with no Sleeper league'}`, async ({ page }) => {
        test.skip(test.info().project.name === 'phone', 'a phone shares the image; the picture is the same');
        const state = await openApp(page, '/lineup/');
        await routeScoreboard(page, route => route.fulfill({ json: scoreboard(true) }));
        await page.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE_ID}/matchups/\\d+$`), route =>
            route.fulfill({ contentType: 'application/json', body: fixture('league-matchups-final.json') }));
        await reloadAt(page, MONDAY_NIGHT);
        if (withSleeper) await seedMls(page);
        await makeManual(page);
        await showTab(page, 'scoreboard');
        await card(page).locator('.mls-week-manual').getByRole('button', { name: 'Lost' }).click();
        const text = await recapText(page);
        expect(text).toContain(withSleeper ? 'Manual leagues 0–1' : 'Record 0–1');
        expect(text).toContain(withSleeper ? '1 Sleeper league · 1 manual league · ' : '1 manual league · mydraftstrategist.com');
        if (!withSleeper) expect(text).not.toMatch(/Sleeper|Boom|MVPs/);
        expect(text).not.toContain('Hand League'); // the image never names a league (S22)
        await expectClean(page, state);
    });
}
