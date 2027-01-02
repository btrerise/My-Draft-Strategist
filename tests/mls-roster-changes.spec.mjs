// The Dashboard's "leagues changed" line and its list (improvements N9): what each sync changed, for two weeks.
import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { openApp, expectClean, showTab, seedMls, FIXTURE_LEAGUE_ID, FIXED_NOW } from './helpers.mjs';

const fixture = (name) => JSON.parse(readFileSync(new URL(`./fixtures/sleeper/${name}`, import.meta.url), 'utf8'));
const line = (page) => page.locator('#rosterChangesLine');
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('mls_sync_logs') || '[]'));

// swap(true): Zay Flowers for Garrett Wilson from the next sync on.
async function openLeague(page) {
    let swapped = false;
    await page.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE_ID}/rosters$`), route => {
        const rosters = fixture('league-rosters.json');
        if (swapped) rosters[0].players = [...rosters[0].players.filter(id => id !== '7523'), '9997'];
        return route.fulfill({ json: rosters });
    });
    await seedMls(page);
    await showTab(page, 'setup');
    return (on) => { swapped = on; };
}
async function syncAll(page) {
    // Its label is swapped for the sync's progress before the rosters are asked for, and back once all is saved.
    const rosters = page.waitForResponse(/\/rosters$/);
    await page.click('#syncAllBtn');
    await rosters;
    await expect(page.locator('#syncAllBtn .sync-progress-label')).toHaveCount(0);
    await expect(page.locator('#syncAllBtn')).toBeEnabled();
}

test('a sync that changes a roster shows the line; later syncs without changes keep it', async ({ page }) => {
    const state = await openApp(page, '/lineup/');
    const swap = await openLeague(page);
    await expect(line(page)).toBeHidden(); // nothing yet
    await syncAll(page);
    await expect(line(page)).toBeHidden(); // a sync that changed nothing
    swap(true);
    await syncAll(page);
    await expect(line(page)).toContainText('1 league changed');
    await syncAll(page);
    await expect(line(page)).toContainText('1 league changed');
    await page.reload();
    await page.waitForLoadState('networkidle');
    await showTab(page, 'setup');
    await line(page).click();
    const sheet = page.getByRole('dialog', { name: 'Roster changes' });
    await expect(sheet.locator('h3')).toHaveText(/^Today, /);
    await expect(sheet.locator('li')).toHaveCount(1);
    await expect(sheet.locator('li')).toContainText('Fixture League');
    await expect(sheet.locator('li')).toContainText('Added Zay Flowers');
    await expect(sheet.locator('li')).toContainText('Dropped Garrett Wilson');
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
    await expect(line(page)).toBeFocused();
    // A league's name opens it on the Roster tab.
    await line(page).click();
    await sheet.getByRole('button', { name: 'Fixture League' }).click();
    await expect(sheet).toBeHidden();
    await expect(page.locator('#rosterTab')).toHaveClass(/active/);
    await expectClean(page, state);
});

test('a player newly out is one row; his leagues open from it', async ({ page }) => {
    const state = await openApp(page, '/lineup/');
    await openLeague(page);
    await page.evaluate(({ id, at }) => {
        const leagues = JSON.parse(localStorage.getItem('mls_leagues'));
        localStorage.setItem('mls_leagues', JSON.stringify([...leagues, { ...leagues[0], leagueId: '77', name: 'Second' }]));
        const out = (leagueId, leagueName) => ({ leagueId, leagueName, added: [], dropped: [], newlyOut: ['Derrick Henry (OUT)'] });
        localStorage.setItem('mls_sync_logs', JSON.stringify([{ at, leagues: [out(id, 'Fixture League'), out('77', 'Second')] }]));
    }, { id: FIXTURE_LEAGUE_ID, at: FIXED_NOW.getTime() - 3600000 });
    await page.reload();
    await page.waitForLoadState('networkidle');
    await showTab(page, 'setup');
    await line(page).click();
    await expect(page.locator('.mls-changes-sync li')).toHaveCount(1);
    await page.locator('.mls-changes-sync').getByRole('button', { name: 'Second' }).click();
    await expect(page.locator('#rosterTab')).toHaveClass(/active/);
    await expect(page.locator('#headerLeagueLabel')).toHaveText('Second');
    await expectClean(page, state);
});

test("one league's own sync is kept too", async ({ page }) => {
    const state = await openApp(page, '/lineup/');
    const swap = await openLeague(page);
    swap(true);
    await showTab(page, 'roster');
    await page.click('#rosterSyncBtn');
    await expect.poll(async () => (await saved(page)).length).toBe(1);
    expect((await saved(page))[0].leagues[0]).toMatchObject({ leagueName: 'Fixture League', added: ['Zay Flowers'], dropped: ['Garrett Wilson'] });
    await showTab(page, 'setup');
    await expect(line(page)).toContainText('1 league changed');
    await expectClean(page, state);
});

test('Import all keeps the changes in leagues you already had', async ({ page }) => {
    const state = await openApp(page, '/lineup/');
    const swap = await openLeague(page);
    swap(true);
    await page.fill('#sleeperUsername', 'fixture_user');
    await page.click('#importAllLeaguesBtn');
    await expect(line(page)).toContainText('1 league changed');
    expect(await saved(page)).toHaveLength(1);
    await expectClean(page, state);
});

test('left out: over two weeks old, a league you removed, and the log from before', async ({ page }) => {
    const state = await openApp(page, '/lineup/');
    await openLeague(page);
    const put = async (logs) => {
        await page.evaluate((l) => localStorage.setItem('mls_sync_logs', JSON.stringify(l)), logs);
        await page.reload();
        await page.waitForLoadState('networkidle');
        await showTab(page, 'setup');
        await expect(page.locator('.mls-lc-name-btn')).toHaveCount(1);
    };
    const entry = (over = {}) => ({ leagueId: FIXTURE_LEAGUE_ID, leagueName: '<b>Fixture</b>', added: [], dropped: [], newlyOut: ['Derrick Henry (OUT)'], ...over });
    const at = (days) => FIXED_NOW.getTime() - days * 86400000;
    await put([entry()]);
    await expect(line(page)).toBeHidden();
    await put([{ at: at(1), leagues: [entry({ leagueId: '999' })] }, { at: at(15), leagues: [entry()] }]);
    await expect(line(page)).toBeHidden();
    await put([{ at: at(1), leagues: [entry()] }, { at: at(3), leagues: [entry(), entry({ leagueId: '999' })] }]);
    await expect(line(page)).toContainText(/1 league changed\s*yesterday/);
    await line(page).click();
    await expect(page.locator('.mls-changes-sync')).toHaveCount(2);
    await expect(page.locator('.mls-changes-sync li')).toHaveCount(2);
    await expect(page.locator('.mls-changes-sync li').first()).toContainText('<b>Fixture</b>'); // a name is text
    await expect(page.locator('.mls-changes-sync li').first()).toContainText('Derrick Henry is out');
    await expectClean(page, state);
});

test("another team's roster, or rosters that couldn't be saved, aren't changes", async ({ page }) => {
    await openApp(page, '/lineup/');
    const swap = await openLeague(page);
    // Last synced as another team in the league (under another username).
    await page.evaluate(() => {
        const [l] = JSON.parse(localStorage.getItem('mls_leagues'));
        localStorage.setItem('mls_leagues', JSON.stringify([{ ...l, rosterId: 99, roster: l.roster.slice(0, 2) }]));
    });
    await page.reload();
    await page.waitForLoadState('networkidle');
    await showTab(page, 'setup');
    await syncAll(page);
    expect(await saved(page)).toEqual([]);
    swap(true);
    await page.evaluate(() => {
        const setItem = Storage.prototype.setItem;
        Storage.prototype.setItem = function (k, v) {
            if (k === 'mls_leagues') throw new DOMException('full', 'QuotaExceededError');
            return setItem.call(this, k, v);
        };
    });
    await syncAll(page);
    expect(await saved(page)).toEqual([]);
});

test('opened again while the last one is closing, its leagues still open', async ({ page }) => {
    const state = await openApp(page, '/lineup/');
    const swap = await openLeague(page);
    swap(true);
    await syncAll(page);
    await line(page).click();
    await page.evaluate(() => {
        document.querySelector('.mls-changes .sheet-close').click();
        document.getElementById('rosterChangesLine').click();
    });
    await expect(page.locator('.mls-changes')).toHaveCount(1);
    await page.locator('.mls-changes').getByRole('button', { name: 'Fixture League' }).click();
    await expect(page.locator('#rosterTab')).toHaveClass(/active/);
    await expectClean(page, state);
});
