// The Scout tab follows a league switch made on the Scout tab itself. Rank By's choices used to be drawn only when the
// tab was shown, so switching from a redraft league to a dynasty one there kept "ROS Rank" (and no Dynasty or
// In-Season choice) until you left the tab and came back, and the reverse kept "Dynasty Rank". Market Disconnect's
// report stayed up with the old league's owners.
//
// Setup: Fixture League (redraft) and Second Fixture League (dynasty), both synced, the same rankings in each, and
// FantasyCalc stubbed with the 24 fixture players in reverse order.
import { test, expect } from '@playwright/test';
import { openApp, expectClean, showTab, seedMls, callApp, loadMlsRankings, RANKINGS_CSV, FIXTURE_LEAGUE_ID, FIXTURE_LEAGUE2_ID, fetchMarketValue, openMarketSource } from './helpers.mjs';

const rows = RANKINGS_CSV.trim().split('\n').slice(1).map(l => l.split(','));

async function setUp(page) {
    const state = await openApp(page, '/lineup/');
    await page.route(/\/api\/fantasycalc\?/, (route) => route.fulfill({ status: 200, contentType: 'application/json',
        body: JSON.stringify(rows.slice().reverse().map((r, i) => ({ player: { name: r[1], position: r[2] }, overallRank: i + 1 }))) }));
    await seedMls(page);
    await page.fill('#sleeperLeagueId', FIXTURE_LEAGUE2_ID);
    await page.click('#mainSyncBtn');
    await expect(page.locator('#headerLeagueSelect option')).toHaveCount(2);
    await page.waitForLoadState('networkidle');
    for (const id of [FIXTURE_LEAGUE_ID, FIXTURE_LEAGUE2_ID]) {
        await callApp(page, 'switchActiveLeague', id);
        await showTab(page, 'roster');
        await loadMlsRankings(page);
    }
    await callApp(page, 'switchActiveLeague', FIXTURE_LEAGUE_ID);
    await showTab(page, 'scout');
    return state;
}

// The choices a user can pick (hidden and disabled ones left out), as "value:label".
const rankByChoices = (page) => page.locator('#waiverScanBasis option').evaluateAll(opts =>
    opts.filter(o => !o.hidden && !o.disabled).map(o => `${o.value}:${o.textContent.trim()}`));
const switchTo = (page, id) => page.selectOption('#headerLeagueSelect', id); // the header's league switcher, as a user does

test.describe('Scout tab: a league switch made on the tab', () => {
    test('Rank By changes with the league, in every Waiver Wire mode', async ({ page }) => {
        const state = await setUp(page);
        for (const mode of ['top', 'auto', 'list']) {
            await page.locator(`[data-action="setWaiverMode"][data-mode="${mode}"]`).click();
            await expect.poll(() => rankByChoices(page)).toEqual(['weekly:Weekly Rank', 'ros:ROS Rank']);
            await switchTo(page, FIXTURE_LEAGUE2_ID);
            await expect.poll(() => rankByChoices(page)).toEqual(['weekly:Weekly Rank', 'ros:Dynasty Rank']);
            await expect(page.locator('#waiverScanBasisGroup')).toHaveClass(/mls-rank-by-wide/);
            await switchTo(page, FIXTURE_LEAGUE_ID);
            await expect.poll(() => rankByChoices(page)).toEqual(['weekly:Weekly Rank', 'ros:ROS Rank']);
            await expect(page.locator('#waiverScanBasisGroup')).not.toHaveClass(/mls-rank-by-wide/);
        }

        // In-Season Rank: the dynasty league's own In-Season set (a copy of its rankings under another name).
        await page.evaluate(async (leagueId) => {
            const { State } = await import('/js/mls/state.js');
            const dyn = State.leagues.find(l => l.leagueId === leagueId);
            const set = State.rankingSets.ros.find(s => s.id === dyn.rosRankingSetId);
            State.rankingSets.ros.push({ ...set, id: 'rset_season_copy', name: 'Redraft ROS' });
            dyn.seasonRankingSetId = 'rset_season_copy';
        }, FIXTURE_LEAGUE2_ID);
        await page.locator('[data-action="setWaiverMode"][data-mode="top"]').click();
        await switchTo(page, FIXTURE_LEAGUE2_ID);
        await expect.poll(() => rankByChoices(page)).toEqual(['weekly:Weekly Rank', 'ros:Dynasty Rank', 'season:In-Season Rank']);
        await page.selectOption('#waiverScanBasis', 'season');
        await expect(page.locator('#waiverOutput')).toContainText('In-Season');
        // The redraft league has no In-Season slot: ROS shows, and the list is ranked by it.
        await switchTo(page, FIXTURE_LEAGUE_ID);
        await expect(page.locator('#waiverScanBasis')).toHaveValue('ros');
        await expect.poll(() => rankByChoices(page)).toEqual(['weekly:Weekly Rank', 'ros:ROS Rank']);
        // Back in the dynasty league, the saved In-Season choice is picked again.
        await switchTo(page, FIXTURE_LEAGUE2_ID);
        await expect(page.locator('#waiverScanBasis')).toHaveValue('season');
        await expectClean(page, state);
    });

    test("Market Disconnect's report is re-run for the new league", async ({ page }) => {
        const state = await setUp(page);
        // In the dynasty league nobody rosters Bijan Robinson.
        await page.evaluate(async (leagueId) => {
            const { State } = await import('/js/mls/state.js');
            delete State.leagues.find(l => l.leagueId === leagueId).globalRosterMap['bijanrobinson'];
        }, FIXTURE_LEAGUE2_ID);
        await fetchMarketValue(page);
        await expect(page.locator('#marketSuccessMsg')).toContainText('Pulled Successfully');
        await page.locator('[data-action="runMarketDisconnectAnalysis"]').click();
        const bijan = page.locator('#marketDisconnectOutput').locator('.scout-result-card', { hasText: 'Bijan Robinson' });
        await expect(bijan).toContainText('Rostered by: Rival');
        await switchTo(page, FIXTURE_LEAGUE2_ID);
        await expect(bijan).toContainText('Free Agent');
        await expectClean(page, state);
    });

    test('market values fetched for another format than the league say so', async ({ page }) => {
        const state = await setUp(page);
        // As if the dynasty market kept when the dynasty rankings were saved (improvements S25) hadn't loaded: with it, the
        // switch brings the right values and there's nothing to warn about.
        await page.evaluate(async () => {
            const { ensureMarketMoves } = await import('/js/mls/main.js');
            const { State } = await import('/js/mls/state.js');
            await ensureMarketMoves();
            State.tradeSettings.autoMarket = false;
            State.marketSets = {};
        });
        const meta = page.locator('#marketMetaDisplay');
        await fetchMarketValue(page); // in the redraft league
        await expect(page.locator('#marketSuccessMsg')).toContainText('Pulled Successfully');
        await expect(meta.locator('.mls-market-format-warning')).toHaveCount(0);
        await switchTo(page, FIXTURE_LEAGUE2_ID);
        await expect(meta.locator('.mls-market-format-warning')).toHaveText("Fetched for redraft; this league is dynasty. Fetch again for this league's values.");
        // The Trade Analyzer says it under the values' age, when it isn't fetching by itself (improvements S38: with
        // "Auto-fetch market values" on, Analyze brings this league's values; mls-trade-market-auto.spec.mjs).
        await page.locator('.mls-trade-value-settings > summary').click();
        await page.locator('#tradeAutoMarketToggle').uncheck();
        await callApp(page, 'setTradePlayers', 'get', ['Bijan Robinson']);
        await callApp(page, 'setTradePlayers', 'give', ["Ja'Marr Chase"]);
        await page.locator('[data-action="runScout"][data-scout-type="trade"]').click();
        await expect(page.locator('#tradeOutput .mls-trade-market-age.is-stale')).toHaveText('Fetched for redraft; this league is dynasty. Fetch again in Trade Finder (below).');
        // Fetched again here, the warning goes. Back in the redraft league its own values return (each format's set is
        // kept since S38), so there's no warning there either.
        await fetchMarketValue(page);
        await expect(meta.locator('.mls-market-format-warning')).toHaveCount(0);
        await switchTo(page, FIXTURE_LEAGUE_ID);
        await expect.poll(() => page.evaluate(async () => (await import('/js/mls/state.js')).State.marketFormat.type)).toBe('redraft');
        await expect(meta.locator('.mls-market-format-warning')).toHaveCount(0);
        // A file upload's format is unknown: no warning.
        await page.setInputFiles('#marketFileInput', { name: 'market.csv', mimeType: 'text/csv', buffer: Buffer.from('Player,Overall Rank\nBijan Robinson,1\n') });
        await expect(meta).toContainText('Market Consensus Loaded: 1 players');
        await expect(meta.locator('.mls-market-format-warning')).toHaveCount(0);
        await expectClean(page, state);
    });

    test('no report on screen: a switch leaves Market Disconnect empty', async ({ page }) => {
        const state = await setUp(page);
        await switchTo(page, FIXTURE_LEAGUE2_ID);
        await expect(page.locator('#marketDisconnectOutput')).toBeEmpty();
        await expectClean(page, state);
    });
});
