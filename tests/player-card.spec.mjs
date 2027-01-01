// A player's card (improvements U3a, js/mls/playerCard.js): tap his name anywhere in Lineup Strategist. Opened here from a
// Lineup row, Scout and the Trade Analyzer, with its sections, its buttons, sections missing, focus, Escape and Back.
import { test, expect } from '@playwright/test';
import { openApp, expectClean, showTab, seedMls, loadMlsRankings, WAIVER_RANKINGS_CSV, FIXTURE_LEAGUE2_ID } from './helpers.mjs';

test.beforeEach(async ({ page }, info) => {
    await page.setViewportSize(info.project.name === 'phone' ? { width: 375, height: 812 } : { width: 1280, height: 800 });
});

const card = (page, name) => page.getByRole('dialog', { name });
const section = (page, key) => page.locator(`.pcard [data-section="${key}"]`);
const lineupName = (page, name) => page.locator('#lineupTab .lineup-slot .player-name-btn').filter({ hasText: name }).first();
const closed = (page) => expect(page.locator('.sheet-host')).toHaveCount(0);

async function setUp(page, { rankings = true, second = false } = {}) {
    const state = await openApp(page, '/lineup/');
    await seedMls(page);
    if (second) {
        await page.fill('#sleeperLeagueId', FIXTURE_LEAGUE2_ID);
        await page.click('#mainSyncBtn');
        await expect(page.locator('#headerLeagueSelect option')).toHaveCount(2);
        await page.locator('#headerLeagueSelect').selectOption({ index: 0 });
    }
    if (rankings) await loadMlsRankings(page);
    return state;
}

test('from a Lineup row: focus goes in and comes back, by Escape, the close button and Back', async ({ page }) => {
    const state = await setUp(page);
    await showTab(page, 'lineup');
    const name = lineupName(page, 'Josh Allen');
    const ways = [() => page.keyboard.press('Escape'), () => page.getByRole('button', { name: 'Close', exact: true }).click(), () => page.goBack()];
    for (const close of ways) {
        await name.click();
        await expect(card(page, 'Josh Allen')).toBeVisible();
        await expect(page.locator('.sheet-title')).toBeFocused();
        await close();
        await closed(page);
        await expect(name).toBeFocused();
        await expect(page.locator('#lineupTab')).toHaveClass(/\bactive\b/); // Back closed the card, not the tab
    }
    // The keyboard opens it too.
    for (const key of ['Enter', 'Space']) {
        await name.focus();
        await page.keyboard.press(key);
        await expect(card(page, 'Josh Allen')).toBeVisible();
        await page.keyboard.press('Escape');
        await closed(page);
    }
    await expectClean(page, state);
});

test('his sections: who he is, this week, ranks and leagues; a league opens there', async ({ page }) => {
    const state = await setUp(page, { second: true });
    await showTab(page, 'lineup');
    await lineupName(page, 'Josh Allen').click();
    await expect(section(page, 'head')).toContainText('QB BUF');
    await expect(section(page, 'week')).toContainText('This week');
    // His buttons share one row, on a phone too.
    const tops = await page.locator('.pcard-act').evaluateAll(els => els.map(e => e.getBoundingClientRect().top));
    expect(tops).toHaveLength(3);
    expect(new Set(tops).size).toBe(1);
    await expect(section(page, 'ranks').locator('.pcard-tile').filter({ hasText: 'Weekly' })).toContainText('QB1');
    await expect(section(page, 'leagues')).toContainText('This league');
    await expect(page.locator('.pcard-credit')).toContainText('Sleeper');
    const other = page.locator(`.pcard [data-league="${FIXTURE_LEAGUE2_ID}"]`);
    const fold = page.locator('.pcard [data-fold="others"] > summary');
    if (await fold.count()) await fold.click();
    await other.click();
    await closed(page);
    await expect(page.locator('#headerLeagueSelect')).toHaveValue(FIXTURE_LEAGUE2_ID);
    await expectClean(page, state);
});

test('old ranks say so: the Weekly tile its week, the market its date', async ({ page }) => {
    const state = await setUp(page);
    await showTab(page, 'lineup');
    const tile = section(page, 'ranks').locator('.pcard-tile').first();
    await lineupName(page, 'Josh Allen').click();
    await expect(tile).toContainText('QB1Weekly');
    await expect(tile).not.toContainText(/Week \d/);
    await page.keyboard.press('Escape');
    await closed(page);
    const last = await page.evaluate(async () => {
        const { State } = await import('/js/mls/state.js');
        const { getActiveLeague } = await import('/js/mls/helpers.js');
        const { getLeagueRankings } = await import('/js/mls/leagues/sync.js');
        const ago = Date.now() - 7 * 86400e3;
        const league = getActiveLeague(), at = getLeagueRankings(league, 'weekly').updatedAt;
        State.rankingSets.weekly.forEach(s => { s.updatedAt = ago; });
        for (const k of Object.keys(league)) if (league[k] === at) league[k] = ago;
        State.marketFormat = { type: 'redraft' };
        State.marketRankings = [{ cleanName: 'joshallen', name: 'Josh Allen', pos: 'QB', marketVal: 9 }];
        State.marketUpdatedAt = new Date(new Date().getFullYear(), 6, 4, 12).getTime();
        State.gameTimesByTeam = { BUF: new Date(Date.now() + 86400e3).toISOString() };
        return State.currentNflWeek - 1;
    });
    await lineupName(page, 'Josh Allen').click();
    await expect(tile).toContainText(`QB1Week ${last}`);
    await expect(page.locator('.pcard-credit')).toHaveText('Stats and projections: Sleeper. Market rank: FantasyCalc, as of Jul 4.');
    await expectClean(page, state);
});

test('shop him: he goes on the Trade Analyzer\'s side you give up, and his name there opens the card', async ({ page }) => {
    const state = await setUp(page);
    await showTab(page, 'lineup');
    await lineupName(page, 'Josh Allen').click();
    await page.locator('.pcard').getByRole('button', { name: 'Shop him' }).click();
    await closed(page);
    await expect(page.locator('#scoutTab')).toHaveClass(/\bactive\b/);
    const token = page.locator('#tradeGiveTokens .player-name-btn');
    await expect(token).toHaveText(['Josh Allen']);
    await expect(page.locator('#tradeGiveTokens')).toBeInViewport();
    await token.click();
    await expect(card(page, 'Josh Allen')).toBeVisible();
    // No Lineup row behind it: no lock, and nothing about a row's badges.
    await expect(page.locator('.pcard [data-mark], .pcard [data-fold="badges"]')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await closed(page);
    await expect(token).toBeFocused();
    await expectClean(page, state);
});

test('from Scout: an available player is checked on waivers, another team\'s is traded for', async ({ page }) => {
    const state = await setUp(page, { rankings: false });
    await loadMlsRankings(page, WAIVER_RANKINGS_CSV, 30); // ranks six players nobody has
    await showTab(page, 'scout');
    const first = page.locator('#waiverOutput .mls-ta-name .player-name-btn').first();
    const free = await first.textContent();
    await first.click();
    await expect(section(page, 'leagues').locator('.is-free')).toHaveCount(1);
    await page.locator('.pcard').getByRole('button', { name: 'Check him on waivers' }).click();
    await closed(page);
    await expect(page.locator('#waiverInput')).toHaveValue(free);
    await expect(page.locator('#waiverOutput .scout-result-card')).toContainText(free);

    // Someone another team has.
    const theirs = await page.evaluate(async () => {
        const league = (await import('/js/mls/helpers.js')).getActiveLeague();
        const map = await (await import('/js/shared/api/sleeper.js')).getSleeperPlayerMap();
        const { normalizeName } = await import('/js/shared/names.js');
        const p = Object.values(map).find(x => x.first_name && !['You', undefined].includes(league.globalRosterMap[normalizeName(`${x.first_name} ${x.last_name}`)]));
        const name = `${p.first_name} ${p.last_name}`;
        return { name, owner: league.globalRosterMap[normalizeName(name)] };
    });
    await page.evaluate(async (n) => (await import('/js/mls/trade/picker.js')).addTradeNames('give', [n]), theirs.name);
    await page.locator('#tradeGiveTokens .player-name-btn').click();
    await page.locator('.pcard').getByRole('button', { name: 'Trade for him' }).click();
    await closed(page);
    await expect(page.locator('#tradeGetTeam')).toHaveValue(theirs.owner);
    await expect(page.locator('#tradeGetTokens .player-name-btn')).toHaveText([theirs.name]);
    await expectClean(page, state);
});

test('with nothing loaded for them, sections are left out: no toast, no error', async ({ page }) => {
    const state = await setUp(page, { rankings: false });
    await showTab(page, 'roster');
    // A name nobody knows: no injury, ranks, games or trending.
    await page.evaluate(async () => {
        const { playerNameHTML } = await import('/js/shared/ui/playerCard.js');
        document.getElementById('rosterTab').insertAdjacentHTML('afterbegin', playerNameHTML({ name: 'Nobody Atall', pos: 'WR' }));
    });
    await page.locator('.player-name-btn', { hasText: 'Nobody Atall' }).click();
    await expect(card(page, 'Nobody Atall')).toBeVisible();
    await expect(section(page, 'head')).toContainText('WR Free agent');
    for (const key of ['trend', 'ranks', 'games', 'row']) await expect(section(page, key)).toBeHidden();
    await expect(page.locator('.mds-toast.show').filter({ hasText: /error|fail/i })).toHaveCount(0);
    await page.keyboard.press('Escape');
    await closed(page);
    await expectClean(page, state);
});

test('from a line about another league, the card is about that league', async ({ page }) => {
    const state = await setUp(page, { second: true });
    await showTab(page, 'scoreboard');
    const active = await page.locator('#headerLeagueSelect').inputValue();
    expect(active).not.toBe(FIXTURE_LEAGUE2_ID);
    await page.evaluate(async (id) => {
        const { playerNameHTML } = await import('/js/shared/ui/playerCard.js');
        document.getElementById('scoreboardTab').insertAdjacentHTML('afterbegin', playerNameHTML({ name: 'CeeDee Lamb', leagueId: id }));
    }, FIXTURE_LEAGUE2_ID);
    await page.locator('#scoreboardTab > .player-name-btn').click();
    await expect(section(page, 'leagues').locator('.pcard-league').first()).toHaveAttribute('data-league', FIXTURE_LEAGUE2_ID);
    // The Scoreboard's own lists about one league say which.
    await page.keyboard.press('Escape');
    await closed(page);
    const rows = page.locator('.mls-week-swing, .mls-fw-match');
    expect(await rows.evaluateAll(els => els.filter(e => !e.dataset.leagueId).length)).toBe(0);
    await expectClean(page, state);
});

test('Sleeper\'s player list still downloading: the whole card fills in once it lands', async ({ page }) => {
    let release;
    const held = new Promise(r => { release = r; });
    const state = await openApp(page, '/lineup/');
    await page.route(/sleeper\.app\/v1\/players\/nfl$/, async route => { await held; await route.fallback(); });
    await page.evaluate(async () => {
        const { playerNameHTML } = await import('/js/shared/ui/playerCard.js');
        document.getElementById('mainApp').insertAdjacentHTML('afterbegin', playerNameHTML({ name: "Ja'Marr Chase" }));
    });
    await page.locator('.player-name-btn').first().click();
    await expect(section(page, 'week')).toContainText("he isn't on a team");
    release();
    await expect(section(page, 'head')).toContainText('WR CIN');
    await expect(section(page, 'week')).not.toContainText("he isn't on a team");
    await expect(page.locator('.pcard')).toHaveCount(1);
    await page.keyboard.press('Escape');
    await closed(page);
    await expectClean(page, state);
});

test('market values from your own file: its positions read as ours, and not called FantasyCalc', async ({ page }) => {
    const state = await setUp(page);
    await showTab(page, 'lineup');
    await page.evaluate(async () => {
        const { State } = await import('/js/mls/state.js');
        const { playerNameHTML } = await import('/js/shared/ui/playerCard.js');
        State.marketFormat = null;
        State.marketUpdatedAt = new Date(new Date().getFullYear(), 9, 25, 12).getTime();
        State.marketRankings = [['Justin Jefferson', 'WR1', 1], ["Ja'Marr Chase", 'WR2', 2]].map(([name, pos, marketVal]) => ({ name, cleanName: name.toLowerCase().replace(/[^a-z]/g, ''), pos, marketVal }));
        document.getElementById('optimalLineupCard').insertAdjacentHTML('afterbegin', playerNameHTML({ name: "Ja'Marr Chase", pos: 'WR2' }));
    });
    await page.locator('#optimalLineupCard > .player-name-btn').click();
    await expect(section(page, 'head')).toContainText('WR CIN');
    await expect(section(page, 'ranks').locator('.pcard-tile').last()).toHaveText('WR2Market#2 overall');
    await expect(page.locator('.pcard-credit')).toHaveText('Stats and projections: Sleeper. Market rank as of Oct 25.');
    await page.keyboard.press('Escape');
    await closed(page);
    await expectClean(page, state);
});

test('a name in a tooltip opens the card, and focus goes back to what shows the tooltip', async ({ page }, info) => {
    const state = await setUp(page);
    await showTab(page, 'roster');
    const cell = page.locator('#rosterTab .tooltip-container[data-tt-self]').filter({ has: page.locator('.player-name-btn') }).first();
    const name = cell.locator('.player-name-btn').first();
    const who = await name.getAttribute('data-name');
    if (info.project.name === 'phone') await cell.tap(); else await cell.hover();
    await expect(name).toBeVisible();
    if (info.project.name === 'phone') await name.tap(); else await name.click();
    await expect(card(page, who)).toBeVisible();
    await page.keyboard.press('Escape');
    await closed(page);
    await expect(cell).toBeFocused();
    await expectClean(page, state);
});

test('no name sits inside another control, or under one\'s tap area', async ({ page }) => {
    const state = await setUp(page);
    // A tap or a screen reader couldn't reach it there. (A tooltip's text belongs to its button, and is apart from it.)
    for (const tab of ['setup', 'roster', 'lineup', 'scoreboard', 'scout']) {
        await showTab(page, tab);
        await page.waitForLoadState('networkidle');
        const nested = await page.locator('.player-name-btn').evaluateAll(els => els.filter(e => !e.closest('.tooltip-text') && e.parentElement.closest('button, a, summary, [role=button]')).map(e => e.textContent));
        expect(nested, `names inside a control on ${tab}`).toEqual([]);
        // A badge's 48px tap area reaches over the line above it: his name wins there.
        const under = await page.locator('.tab-content.active .player-name-btn:visible').evaluateAll(els => els.filter(e => {
            if (e.closest('.tooltip-text')) return false;
            e.scrollIntoView({ block: 'center', behavior: 'instant' });
            const r = e.getClientRects()[0];
            const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
            return hit && !e.contains(hit) && !hit.contains(e);
        }).map(e => e.dataset.name));
        expect(under, `names covered on ${tab}`).toEqual([]);
    }
    await expectClean(page, state);
});
