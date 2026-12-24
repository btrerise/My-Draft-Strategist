// Lineup Strategist's start card (improvements U2a, js/mls/startCard.js): what a new visitor sees in place of the full
// Dashboard. A username and three taps from an empty browser to a lineup; anyone with a league sees the Dashboard as before.
import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { openApp, expectClean, showTab, seedMls, callApp, RANKINGS_CSV } from './helpers.mjs';

const fixture = (name) => JSON.parse(readFileSync(new URL(`./fixtures/sleeper/${name}`, import.meta.url), 'utf8'));
const THREE = [...fixture('user-leagues.json'), fixture('league2.json'), fixture('league3.json')]; // redraft, dynasty, redraft
const VALUES = [['Bijan Robinson', 'RB'], ["Ja'Marr Chase", 'WR'], ['Josh Allen', 'QB'], ['Justin Jefferson', 'WR']]
    .map(([name, position], i) => ({ player: { name, position }, overallRank: i + 1 }));
const FULL = ['#setupSyncCard', '#activeReqCard'];
const load = (page) => page.locator('.start-load');
const ready = (page) => page.locator('.start-ready');
const button = (page, name) => page.getByRole('button', { name, exact: true });

/** Opens /lineup/ with nothing saved. Returns { state, asked: FantasyCalc's parameters per request }. */
async function openEmpty(page, { leagues = THREE, market = (r) => r.fulfill({ json: VALUES }) } = {}) {
    const asked = [];
    const state = await openApp(page, '/lineup/', { setupFolds: 'default', beforeGoto: async (p) => {
        await p.route(/\/v1\/user\/\d+\/leagues\/nfl\/\d+$/, (r) => r.fulfill({ json: leagues }));
        await p.route(/\/api\/fantasycalc\?/, (r) => { asked.push(Object.fromEntries(new URL(r.request().url()).searchParams)); return market(r); });
    } });
    return { state, asked };
}
async function find(page) {
    await page.getByRole('textbox', { name: 'Sleeper username' }).fill('mds_test');
    await button(page, 'Find my leagues').click();
    await expect(ready(page)).toBeVisible();
}
const saved = (page) => page.evaluate(() => ({
    sets: JSON.parse(localStorage.getItem('mls_ranking_sets_ros') || '[]'), leagues: JSON.parse(localStorage.getItem('mls_leagues') || '[]'),
}));

for (const width of [375, 1280]) {
    test.describe(`${width}px`, () => {
        test.use({ viewport: { width, height: 812 } });

        test('an empty browser gets to a lineup with a username and three taps, without scrolling', async ({ page }) => {
            const { state } = await openEmpty(page);
            await expect(load(page)).toBeVisible();
            for (const sel of [...FULL, '#setupChecklist', '#guideBanner', '#draftBanner', '#restoreCard']) await expect(page.locator(sel)).toBeHidden();
            await expect(button(page, 'Find my leagues')).toBeInViewport({ ratio: 1 });

            await find(page);
            await expect(load(page)).toBeHidden();
            await expect(ready(page)).toContainText('3 leagues added');
            await expect(page.locator('#dashboardCommandCenter')).toBeVisible(); // the Dashboard is back, below it
            for (const sel of ['#setupChecklist', '#guideBanner']) await expect(page.locator(sel)).toBeHidden();
            await expect(page.locator('.toast-message')).toHaveCount(0); // the card says it
            await expect(button(page, 'Use market rankings')).toBeFocused();
            await expect(button(page, 'Use market rankings')).toBeInViewport({ ratio: 1 });

            await button(page, 'Use market rankings').click();
            await expect(ready(page)).toContainText("FantasyCalc's values, matched to each league: 2 redraft, 1 dynasty.");
            await expect(button(page, 'Open my lineup')).toBeFocused();
            await expect(button(page, 'Open my lineup')).toBeInViewport({ ratio: 1 });

            await button(page, 'Open my lineup').click();
            await expect(page.locator('#lineupTab')).toHaveClass(/\bactive\b/);
            await expect(page.locator('#optimalLineupContainer .swap-btn').first()).toBeInViewport();
            await expect(page.locator('#headerLeagueSelect option:checked')).toHaveText('Fixture League'); // the first, not the last added
            const lineup = await page.locator('#optimalLineupContainer').innerText();

            // From then on, the Dashboard as it was, without pointing at the Guide again: the card links it.
            await showTab(page, 'setup');
            await expect(page.locator('#startCard')).toBeHidden();
            for (const sel of ['#guideBanner', '#draftBanner']) await expect(page.locator(sel)).toBeHidden();
            await page.reload();
            await page.waitForLoadState('networkidle');
            await expect(page.locator('#dashboardCommandCenter')).toBeVisible();
            await expect(page.locator('#guideBanner')).toBeHidden();
            await expect(page.locator('#headerLeagueSelect option:checked')).toHaveText('Fixture League');
            await showTab(page, 'lineup');
            expect(await page.locator('#optimalLineupContainer').innerText()).toBe(lineup); // that league's own, as saved
            await expectClean(page, state);
        });
    });
}

test("market rankings: a set per format, and a dynasty league takes the redraft one as In-Season", async ({ page }) => {
    const { state, asked } = await openEmpty(page);
    await find(page);
    await button(page, 'Use market rankings').click();
    await expect(button(page, 'Open my lineup')).toBeVisible();
    expect(asked.map((a) => a.isDynasty).sort()).toEqual(['false', 'true']);
    const { sets, leagues } = await saved(page);
    const [redraft, dynasty] = ['Redraft', 'Dynasty'].map((w) => sets.find((s) => s.name.startsWith(`FantasyCalc ${w} `)).id);
    expect(sets).toHaveLength(2);
    expect(leagues.map((l) => [l.name, l.rosRankingSetId, l.seasonRankingSetId || null])).toEqual([
        ['Fixture League', redraft, null], ['Second Fixture League', dynasty, redraft], ['Third Fixture League', redraft, null],
    ]);
    await expectClean(page, state);
});

test('one league names its format', async ({ page }) => {
    await openEmpty(page, { leagues: fixture('user-leagues.json') });
    await find(page);
    await expect(ready(page)).toContainText('1 league added');
    await button(page, 'Use market rankings').click();
    await expect(ready(page)).toContainText("FantasyCalc's values, for your league's format: Redraft 1QB PPR.");
});

test('Enter in the username field finds the leagues', async ({ page }) => {
    await openEmpty(page);
    await page.locator('#startUsername').fill('mds_test');
    await page.locator('#startUsername').press('Enter');
    await expect(ready(page)).toContainText('3 leagues added');
});

test('no username, a wrong one, or no leagues: says so under the field, to try again', async ({ page }) => {
    await openEmpty(page, { leagues: [] });
    const input = page.locator('#startUsername');
    const error = page.locator('#startUserError');
    const says = async (text) => {
        await expect(error).toContainText(text);
        await expect(input).toBeFocused();
        await expect(input).toHaveAttribute('aria-invalid', 'true');
        const [i, e] = [await input.boundingBox(), await error.boundingBox()];
        expect(e.y - (i.y + i.height)).toBeLessThan(12); // right under it
        await expect(page.locator('.toast-message')).toHaveCount(0);
        await expect(load(page)).toBeVisible();
    };
    await expect(error).toBeHidden();
    await button(page, 'Find my leagues').click();
    await says('Type your Sleeper username first.');

    await input.fill('mds_test');
    await button(page, 'Find my leagues').click();
    await says('leagues found for that username');

    await page.route(/\/v1\/user\/nobody$/, (r) => r.fulfill({ json: null }));
    await input.fill('nobody');
    await button(page, 'Find my leagues').click();
    await says('No Sleeper user named "nobody"');
    for (const sel of FULL) await expect(page.locator(sel)).toBeHidden();

    // The next try clears it.
    await page.route(/\/v1\/user\/\d+\/leagues\/nfl\/\d+$/, (r) => r.fulfill({ json: THREE }));
    await find(page);
    await expect(error).toBeHidden();
    await expect(input).not.toHaveAttribute('aria-invalid');
});

test('a league that fails is named, and the rest go on to rankings', async ({ page }) => {
    await openEmpty(page);
    await page.route(/\/v1\/league\/1000000000000000021$/, (r) => r.fulfill({ status: 500, body: '' }));
    await find(page);
    await expect(ready(page)).toContainText('2 leagues added');
    await expect(page.locator('.toast-message')).toContainText("Imported 2 of 3. Couldn't reach: Second Fixture League");
});

test('market rankings that fail change nothing, and can be tried again', async ({ page }) => {
    let fail = true;
    // Only the dynasty list fails: the redraft one that loaded isn't kept on its own.
    await openEmpty(page, { market: (r) => (fail && /isDynasty=true/.test(r.request().url()) ? r.fulfill({ status: 502, json: { error: 'x' } }) : r.fulfill({ json: VALUES })) });
    await find(page);
    await button(page, 'Use market rankings').click();
    await expect(page.locator('.toast-message').filter({ hasText: 'Could not load market rankings' })).toBeVisible();
    expect((await saved(page)).sets).toEqual([]);
    fail = false;
    await button(page, 'Use market rankings').click();
    await expect(button(page, 'Open my lineup')).toBeVisible();
});

test('a sync while the market rankings load still leaves every league with its own', async ({ page }) => {
    let release;
    const held = new Promise((done) => { release = done; });
    await openEmpty(page, { market: async (r) => { await held; await r.fulfill({ json: VALUES }); } });
    await find(page);
    await button(page, 'Use market rankings').click();
    await page.locator('#dashboardCommandCenter [data-action="syncAllLeagues"]').first().click();
    await expect(page.locator('.toast-message').filter({ hasText: /sync/i })).toBeVisible();
    release();
    await expect(button(page, 'Open my lineup')).toBeVisible();
    expect((await saved(page)).leagues.map((l) => !!l.rosRankingSetId)).toEqual([true, true, true]);
});

test('Upload my own goes to the Roster tab, and the card is over', async ({ page }) => {
    const { state } = await openEmpty(page);
    await find(page);
    await button(page, 'Upload my own').click();
    await expect(page.locator('#rosterTab')).toHaveClass(/\bactive\b/);
    await expect(page.locator('#rosFileInput')).toBeFocused();
    await page.setInputFiles('#rosFileInput', { name: 'rankings.csv', mimeType: 'text/csv', buffer: Buffer.from(RANKINGS_CSV) });
    await expect(page.locator('#rankingsPreviewOverlay')).toContainText('24 players parsed');
    await callApp(page, 'confirmRankingsPreview');
    await showTab(page, 'setup');
    await expect(page.locator('#startCard')).toBeHidden();
    await expectClean(page, state);
});

test('Skip for now leaves the Dashboard with Setup Progress', async ({ page }) => {
    const { state } = await openEmpty(page);
    await find(page);
    await button(page, 'Skip for now').click();
    await expect(page.locator('#startCard')).toBeHidden();
    await expect(page.locator('#setupChecklistTitle')).toHaveText('Setup Progress · 1 of 2 done');
    await expectClean(page, state);
});

test('Not on Sleeper? takes a name, then rankings, then the players', async ({ page }) => {
    const { state } = await openEmpty(page);
    await button(page, 'Not on Sleeper?').click();
    const name = page.getByRole('textbox', { name: 'League name', exact: true });
    await expect(name).toBeFocused();
    await expect(page.locator('#startUsername')).toBeHidden();
    await button(page, 'Use Sleeper instead').click();
    await expect(page.locator('#startUsername')).toBeFocused();

    await button(page, 'Not on Sleeper?').click();
    await button(page, 'Create league').click();
    await expect(page.locator('.toast-message').filter({ hasText: 'League Name' })).toBeVisible();
    await name.fill('Office league');
    await button(page, 'Create league').click();
    await expect(ready(page)).toContainText('1 league added');
    await expect(page.locator('#headerLeagueSelect')).toContainText('Office league');
    await button(page, 'Use market rankings').click();
    await expect(ready(page)).toContainText('Redraft 1QB PPR');
    await button(page, 'Add my players').click(); // no lineup to open yet
    await expect(page.locator('#manualName')).toBeFocused();
    await expect(page.locator('#manualName')).toBeInViewport();
    await page.locator('#manualName').fill('Someone Unlisted');
    await page.locator('#manualTeam').press('Enter');
    await expect(page.locator('#manualAddLog')).toContainText('Someone Unlisted');
    await expect(button(page, 'Open my lineup')).toBeVisible(); // now there is one
    await page.locator('.mls-manual-log-remove').click();
    await expect(button(page, 'Add my players')).toBeVisible();
    await expectClean(page, state);
});

for (const [tab, text] of [['scoreboard', 'to see every matchup here'], ['scout', 'to see the best players nobody in each league has']]) {
    test(`the empty ${tab} tab has a button to the username field`, async ({ page }) => {
        const { state } = await openEmpty(page);
        await showTab(page, tab);
        const el = page.locator(`#${tab}Tab .mls-start-empty`);
        await expect(el).toContainText(text);
        await expect(page.locator('#sleeperSyncBanner')).toBeHidden();
        await el.getByRole('button', { name: 'Add my leagues' }).click();
        await expect(page.locator('#setupTab')).toHaveClass(/\bactive\b/);
        await expect(page.locator('#startUsername')).toBeFocused();
        await expect(page.locator('#startUsername')).toBeInViewport();
        await expectClean(page, state);
    });
}

test("the Lineup tab's Setup Progress goes to it too", async ({ page }) => {
    await openEmpty(page);
    await showTab(page, 'lineup');
    await page.locator('#setupStepLeagues .setup-step-go').click();
    await expect(page.locator('#startUsername')).toBeFocused();
});

test('Restore, the Guide and Draft Strategist are links on the card', async ({ page }) => {
    const { state } = await openEmpty(page);
    const chooser = page.waitForEvent('filechooser');
    await button(page, 'Restore a backup').click();
    await chooser;
    await expect(page.getByRole('link', { name: 'Drafting? Draft Strategist' })).toHaveAttribute('href', '../');
    await button(page, 'Read the Guide').click();
    await expect(page.locator('#guideTab')).toHaveClass(/\bactive\b/);
    await showTab(page, 'setup');
    await expect(load(page)).toBeVisible();
    await expectClean(page, state);
});

test('a roster sent from Draft Strategist shows above the card', async ({ page }) => {
    await openEmpty(page);
    await page.evaluate(() => localStorage.setItem('shared_handoff_roster', JSON.stringify({ sourceLeagueName: 'Mock', players: [{ name: 'Josh Allen', position: 'QB', team: 'BUF' }], reqs: {} })));
    await page.reload();
    await expect(page.locator('#handoffBanner')).toBeVisible();
    await expect(load(page)).toBeVisible();
    await page.locator('#handoffBannerBtn').click();
    await expect(ready(page)).toContainText('1 league added');
});

test('a returning visitor sees the Dashboard as before, from the first paint', async ({ page }) => {
    const state = await openApp(page, '/lineup/');
    await seedMls(page);
    // What <html> says before the app has run: held back, as on a slow connection.
    await page.route(/\/js\/mls\/main\.js/, async (r) => { await new Promise((done) => setTimeout(done, 700)); await r.continue(); });
    await page.goto('/lineup/', { waitUntil: 'commit' });
    await expect(page.locator('#setupSyncCard')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.className)).not.toContain('mls-starting');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('#startCard')).toBeHidden();
    await expectClean(page, state);
});

for (const again of [false, true]) test(`${again ? 'a later visit with no leagues' : 'a first visit'} draws the card before the app has loaded`, async ({ page }) => {
    if (again) await openEmpty(page);
    let release;
    const held = new Promise((done) => { release = done; });
    await page.route(/\/js\/mls\/main\.js/, async (r) => { await held; await r.continue(); });
    const opening = openEmpty(page);
    await expect(load(page)).toBeVisible();
    for (const sel of FULL) await expect(page.locator(sel)).toBeHidden();
    release();
    await opening;
    await expect(load(page)).toBeVisible();
});

test('a username sent before the app has loaded is kept, and used once it has', async ({ page }) => {
    let release;
    const held = new Promise((done) => { release = done; });
    await page.route(/\/js\/mls\/main\.js/, async (r) => { await held; await r.continue(); });
    const opening = openEmpty(page);
    await page.locator('#startUsername').fill('mds_test');
    await page.locator('#startUsername').press('Enter');
    await expect(page.locator('#startUsername')).toHaveValue('mds_test'); // no reload
    expect(new URL(page.url()).search).toBe('');
    release();
    await opening;
    await expect(ready(page)).toContainText('3 leagues added');
});

test('a Sleeper draft sent from Draft Strategist leaves the next step on screen', async ({ page }) => {
    await openEmpty(page);
    await page.evaluate((leagueId) => localStorage.setItem('shared_handoff_roster', JSON.stringify({ sourceLeagueName: 'Fixture League', leagueId, username: 'mds_test', players: [], reqs: {} })), fixture('user-leagues.json')[0].league_id);
    await page.reload();
    await page.locator('#handoffBannerBtn').click();
    await expect(ready(page)).toContainText('1 league added');
    await page.waitForTimeout(2200); // the glide this guards against starts up to 1.5 s later
    await expect(button(page, 'Use market rankings')).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => scrollY)).toBe(0);
});
