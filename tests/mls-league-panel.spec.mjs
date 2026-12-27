// All leagues in a side panel (improvements M20, js/mls/render/leaguePanel.js): computers only, any tab but the Dashboard.
// Beside the page from 1200px, in the shared modal sheet from 840px. Two fixture leagues; the second has Ja'Marr Chase in
// its IR slot on Sleeper, so it needs you ("Activate Ja'Marr Chase from IR on Sleeper").
import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { openApp, expectClean, seedMls, showTab, loadMlsRankings, transitionsDone, FIXTURE_LEAGUE_ID } from './helpers.mjs';

const SECOND = '1000000000000000002';
const fixture = (name) => JSON.parse(readFileSync(new URL(`./fixtures/sleeper/${name}`, import.meta.url), 'utf8'));
const button = (page) => page.locator('#allLeaguesBtn');
const panel = (page) => page.locator('#leaguePanel');
const names = (root) => root.locator('.mls-lc-name');
const width = (page) => page.evaluate(() => document.getElementById('mainApp').getBoundingClientRect().width);

// Each test sets its own window, so once is enough.
test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop', 'sets its own window size'));

async function twoLeagues(page, { flagged = true } = {}) {
    // Bijan Robinson joins your roster in both, so neither has an empty RB slot; Chase is on IR in the second.
    const rosters = (ir) => {
        const all = fixture('league-rosters.json');
        const [mine, other] = all;
        const move = (from, to, id) => { from.players = from.players.filter(p => p !== id); to.players.push(id); };
        move(other, mine, '9509');
        move(mine, other, '5859'); // A.J. Brown, so the roster still fits its spots
        mine.reserve = ir ? ['4866'] : [];
        mine.starters = [];
        return all;
    };
    await page.route(/sleeper\.app\/v1\/league\/\d+\/rosters$/, (r) => r.fulfill({ json: rosters(flagged && r.request().url().includes(SECOND)) }));
    await page.route(new RegExp(`sleeper\\.app/v1/league/${SECOND}$`), (r) => r.fulfill({ json: { ...fixture('league.json'), league_id: SECOND, name: 'Second League' } }));
    await seedMls(page);
    await loadMlsRankings(page);
    await page.fill('#sleeperLeagueId', SECOND);
    await page.click('#mainSyncBtn');
    await expect(page.locator('#headerLeagueSelect option')).toHaveCount(2);
    await page.waitForLoadState('networkidle');
    await loadMlsRankings(page);
    await showTab(page, 'setup');
    await page.click('#optimizeAllBtn');
    await expect(page.locator('#optimizeAllBtn')).toBeEnabled();
    await page.locator('#headerLeagueSelect').selectOption(FIXTURE_LEAGUE_ID, { force: true });
    await transitionsDone(page);
}

test.describe('beside the page (1280px)', () => {
    test.use({ viewport: { width: 1280, height: 800 } });

    test('flagged leagues first with the reason; a pick switches and the panel stays', async ({ page }) => {
        const state = await openApp(page, '/lineup/');
        await twoLeagues(page);
        await showTab(page, 'setup');
        await expect(button(page)).toBeHidden();
        await showTab(page, 'lineup');
        await expect(button(page)).toHaveAccessibleName('All leagues: 1 needs you');
        await expect(panel(page)).toBeHidden();
        const before = await width(page);

        await button(page).click();
        await expect(panel(page)).toBeVisible();
        await expect(button(page)).toHaveAttribute('aria-expanded', 'true');
        await expect(page.locator('#leaguePanelTitle')).toBeFocused();
        expect(before - await width(page)).toBe(400);
        await expect(names(panel(page))).toHaveText(['Second League', 'Fixture League']);
        await expect(panel(page).locator('.mls-panel-summary')).toHaveText('2 leagues · 1 needs you');
        const card = (id) => panel(page).locator(`.mls-lc-card[data-league-id="${id}"]`);
        await expect(card(SECOND).locator('.mls-panel-flag')).toHaveText(["Activate Ja'Marr Chase from IR on Sleeper"]);
        await expect(card(FIXTURE_LEAGUE_ID).locator('.mls-panel-flag')).toHaveCount(0);
        await expect(card(FIXTURE_LEAGUE_ID)).toHaveClass(/\bis-active\b/);

        await card(SECOND).locator('.mls-panel-flags').click();
        await expect(page.locator('#headerLeagueLabel')).toHaveText('Second League');
        await expect(card(SECOND).locator('.mls-lc-name-btn')).toHaveAttribute('aria-current', 'true');
        await expect(panel(page)).toBeVisible();
        // By keyboard, focus stays on the league.
        await card(FIXTURE_LEAGUE_ID).locator('.mls-lc-name-btn').press('Enter');
        await expect(page.locator('#headerLeagueLabel')).toHaveText('Fixture League');
        await expect(card(FIXTURE_LEAGUE_ID).locator('.mls-lc-name-btn')).toBeFocused();

        // It hides on the Dashboard, comes back after it, and stays through a change of tab.
        await showTab(page, 'setup');
        await expect(panel(page)).toBeHidden();
        await showTab(page, 'scout');
        await expect(panel(page)).toBeVisible();

        await page.setViewportSize({ width: 1000, height: 800 });
        await expect(panel(page)).toBeHidden();
        await expectClean(page, state);
    });

    test('L opens and closes it, Escape closes it and focus returns to the button; not while typing or behind a sheet', async ({ page }) => {
        const state = await openApp(page, '/lineup/');
        await twoLeagues(page, { flagged: false });
        await showTab(page, 'setup');
        await page.keyboard.press('l');
        await expect(panel(page)).toBeHidden();
        await showTab(page, 'lineup');
        await expect(button(page)).toHaveAccessibleName('All leagues');
        await expect(button(page).locator('.mls-all-leagues-count')).toBeHidden();
        await page.keyboard.press('l');
        await expect(panel(page)).toBeVisible();
        await expect(panel(page).locator('.mls-panel-summary')).toHaveText('2 leagues');
        await page.keyboard.press('l');
        await expect(panel(page)).toBeHidden();
        await expect(button(page)).toBeFocused();
        await page.keyboard.press('L');
        await page.keyboard.press('Escape');
        await expect(panel(page)).toBeHidden();
        await expect(button(page)).toBeFocused();
        // Escape after a click on a tab, which leaves focus on the tab's button.
        await page.keyboard.press('l');
        await page.locator('.nav-bar [data-tab="roster"]').click();
        await expect(panel(page)).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(panel(page)).toBeHidden();
        await showTab(page, 'lineup');
        await page.locator('#lineupTab').getByRole('button', { name: 'What do these badges mean?' }).first().click();
        await expect(page.locator('.sheet')).toBeVisible();
        await page.keyboard.press('l');
        await expect(panel(page)).toBeHidden();
        await expect(page.locator('.sheet')).toBeVisible();
        await expectClean(page, state);
    });

    // Found in the review before the pull request: only the Dashboard rebuilt lineups saved for another week and asked for the
    // playoff brackets, and the panel read them on a visit that never showed it.
    test('without the Dashboard: a lineup saved for another week is rebuilt, and playoff brackets are asked for', async ({ page }) => {
        const state = await openApp(page, '/lineup/');
        await twoLeagues(page, { flagged: false });
        const asked = [];
        page.on('request', (r) => { if (r.url().includes('/winners_bracket')) asked.push(r.url()); });
        const stamps = () => page.evaluate(async (ids) => {
            const { State } = await import('/js/mls/state.js');
            return ids.map(id => State.lineupRankingsStamps[id].split('#')[1]);
        }, [FIXTURE_LEAGUE_ID, SECOND]);
        const age = () => page.evaluate(async () => {
            const { State } = await import('/js/mls/state.js');
            State.gameTimesFetchedForWeek = 2; // the kickoffs are in (none in this fixture week)
            Object.keys(State.lineupRankingsStamps).forEach(id => { State.lineupRankingsStamps[id] = State.lineupRankingsStamps[id].replace(/#.*/, '#2026-1'); });
        });
        await age();
        await showTab(page, 'roster');
        await expect.poll(stamps).toEqual(['2026-2', '2026-2']);
        // The Lineup tab rebuilds the league it shows itself.
        await age();
        await showTab(page, 'lineup');
        await expect.poll(stamps).toEqual(['2026-2', '2026-2']);
        expect(asked).toEqual([]); // week 2

        await page.route(/projections\/nfl\/regular\/2026\/15$/, (r) => r.fulfill({ json: fixture('projections-2026-2.json') }));
        await page.evaluate(async () => { const { State } = await import('/js/mls/state.js'); State.currentNflWeek = 15; });
        await showTab(page, 'roster');
        await expect.poll(() => asked.length).toBe(2);
        await expectClean(page, state);
    });

    test('Sync All passing through another league: the panel marks the one in the header, and a pick of any other works', async ({ page }) => {
        const state = await openApp(page, '/lineup/');
        await twoLeagues(page, { flagged: false });
        await showTab(page, 'lineup');
        await button(page).click();
        const card = (id) => panel(page).locator(`.mls-lc-card[data-league-id="${id}"]`);
        await page.evaluate(async (id) => {
            const { State } = await import('/js/mls/state.js');
            const { refreshLeaguePanel } = await import('/js/mls/main.js');
            State.activeLeagueId = id; // as processSleeperData does for each league in turn
            refreshLeaguePanel();
        }, SECOND);
        await expect(card(FIXTURE_LEAGUE_ID)).toHaveClass(/\bis-active\b/);
        await expect(card(SECOND)).not.toHaveClass(/\bis-active\b/);
        await card(SECOND).locator('.mls-lc-name-btn').click();
        await expect(page.locator('#headerLeagueLabel')).toHaveText('Second League');
        await expectClean(page, state);
    });

    test('rankings given to another league show on its card at once', async ({ page }) => {
        const state = await openApp(page, '/lineup/');
        await twoLeagues(page, { flagged: false });
        await showTab(page, 'lineup');
        await button(page).click();
        const chip = panel(page).locator(`.mls-lc-card[data-league-id="${SECOND}"] .mls-lc-chip`, { hasText: 'Rankings' });
        await expect(chip).toHaveCount(0); // fresh: no chip (improvements S80)
        const change = (kind) => page.evaluate(async ([id, how]) => {
            const { State } = await import('/js/mls/state.js');
            const { assignSetToLeagues } = await import('/js/mls/rankings/sets.js');
            const l = State.leagues.find(x => x.leagueId === id);
            window.weeklySet ||= l.weeklyRankingSetId;
            l.weeklyRankings = null; // no older upload to fall back to
            assignSetToLeagues('weekly', window.weeklySet, { [how]: [id] });
        }, [SECOND, kind]);
        await change('remove');
        await expect(chip).toHaveClass(/\bis-warn\b/);
        await change('add');
        await expect(chip).toHaveCount(0);
        await expectClean(page, state);
    });

    test('one league or none: no button', async ({ page }) => {
        const state = await openApp(page, '/lineup/');
        await showTab(page, 'lineup');
        await expect(button(page)).toBeHidden();
        await showTab(page, 'setup');
        await seedMls(page);
        await showTab(page, 'lineup');
        await expect(button(page)).toBeHidden();
        await page.keyboard.press('l');
        await expect(panel(page)).toBeHidden();
        await expectClean(page, state);
    });
});

test.describe('over the page (1000px)', () => {
    test.use({ viewport: { width: 1000, height: 800 } });

    test('the same list in the modal sheet; a pick switches and closes it', async ({ page }) => {
        const state = await openApp(page, '/lineup/');
        await twoLeagues(page);
        await showTab(page, 'lineup');
        const before = await width(page);
        await button(page).click();
        const sheet = page.getByRole('dialog', { name: 'All leagues' });
        await expect(sheet).toBeVisible();
        await expect(panel(page)).toBeHidden();
        expect(await width(page)).toBe(before);
        await expect(names(sheet)).toHaveText(['Second League', 'Fixture League']);
        await sheet.getByRole('button', { name: 'Second League', exact: true }).click();
        await expect(sheet).toHaveCount(0);
        await expect(page.locator('#headerLeagueLabel')).toHaveText('Second League');
        await expect(button(page)).toHaveAttribute('aria-expanded', 'false');
        await page.keyboard.press('l');
        await expect(sheet).toBeVisible();
        await page.goBack();
        await expect(sheet).toHaveCount(0);
        await expect(page.locator('#lineupTab')).toBeVisible();
        await expectClean(page, state);
    });
});

test('phones and tablets: no button, and L does nothing', async ({ page }) => {
    await page.setViewportSize({ width: 839, height: 800 });
    const state = await openApp(page, '/lineup/');
    await twoLeagues(page);
    await showTab(page, 'lineup');
    await expect(button(page)).toBeHidden();
    await page.keyboard.press('l');
    await expect(panel(page)).toBeHidden();
    await expect(page.locator('.sheet')).toHaveCount(0);
    await expectClean(page, state);
});
