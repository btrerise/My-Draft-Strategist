// A player's card in Draft Strategist (improvements U3c, js/mds/playerCard.js): tap his name on the Tracker, the Queue, the
// Team tab, the Board or the Recap. The draft's buttons on it, his last season, a rookie without one, and what stays put.
import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { openApp, expectClean, showTab, seedMds, callApp } from './helpers.mjs';

test.beforeEach(async ({ page }, info) => {
    await page.setViewportSize(info.project.name === 'phone' ? { width: 375, height: 812 } : { width: 1280, height: 800 });
});

const PLAYERS = JSON.parse(readFileSync(new URL('./fixtures/sleeper/players-nfl.json', import.meta.url), 'utf8'));
const SEASON_RE = /api\.sleeper\.com\/stats\/nfl\/player\/([^?]+)\?.*season=(\d+)/;

const card = (page, name) => page.getByRole('dialog', { name });
const section = (page, key) => page.locator(`.pcard [data-section="${key}"]`);
const act = (page, what) => page.locator(`.pcard [data-draft="${what}"]`);
const closed = (page) => expect(page.locator('.sheet-host')).toHaveCount(0);
const poolName = (page, name) => page.locator('#playerPool .player-name-btn').filter({ hasText: name });
const drafted = (page) => page.evaluate(async () => {
    const { State, getActiveDraft } = await import('/js/mds/state.js');
    const d = getActiveDraft(), names = (ids) => ids.map(id => State.players.find(p => p.id === id).name);
    return { taken: names(d.draftedPlayers), mine: names(d.myTeam), queue: names(d.queue || []) };
});

// Last season: weeks 1 to 17 with a bye in 8 and week 5 missed, 100 yards and a touchdown (16 points) each. 'fail' refuses it.
const WEEKS = Object.fromEntries(Array.from({ length: 18 }, (_, i) => i + 1).map(w => [w, w === 8 || w === 18 ? null : {
    date: `2025-${w < 5 ? '09' : '11'}-10`, opponent: 'TB', team: 'LAR', is_away_team: false,
    stats: w === 5 ? { gms_active: 1 } : { gp: 1, rec_tgt: 9, rec: 6, rec_yd: 100, rec_td: 1, off_snp: 50, tm_off_snp: 60, pts_ppr: 22, pts_half_ppr: 19, pts_std: 16 },
}]));

async function setUp(page, { rookie = null, season = 'ok' } = {}) {
    const asked = [];
    const state = await openApp(page, '/', { beforeGoto: async () => {
        await page.route(SEASON_RE, (route) => {
            const url = route.request().url();
            asked.push(url);
            if (season === 'fail') return route.fulfill({ status: 503, body: '' });
            if (url.includes('/TEAM_')) return route.fulfill({ json: Object.fromEntries(Object.entries(WEEKS).map(([w, row]) => [w, row && { ...row, stats: { gp: 1, rec_tgt: 36 } }])) });
            return route.fulfill({ json: url.includes('grouping=week') ? WEEKS : { stats: { pos_rank_ppr: 4, pos_rank_half_ppr: 5 } } });
        });
        if (rookie) await page.route(/\/v1\/players\/nfl$/, (route) => route.fulfill({ json: { ...PLAYERS, [rookie]: { ...PLAYERS[rookie], years_exp: 0, college: 'Texas Tech' } } }));
    } });
    await seedMds(page); // Chase and Gibbs are mine; Robinson, Jefferson and Lamb are taken; Barkley is next
    return { ...state, asked };
}

test('from the Tracker: the draft first, then last season; Escape, close and Back return to his name', async ({ page }) => {
    const state = await setUp(page);
    const name = poolName(page, 'Puka Nacua');
    const ways = [() => page.keyboard.press('Escape'), () => page.getByRole('button', { name: 'Close', exact: true }).click(), () => page.goBack()];
    for (const close of ways) {
        await name.click();
        await expect(card(page, 'Puka Nacua')).toBeVisible();
        await expect(page.locator('.sheet-title')).toBeFocused();
        await close();
        await closed(page);
        await expect(name).toBeFocused();
        await expect(page.locator('#trackerTab')).toHaveClass(/\bactive\b/);
    }
    await name.press('Enter');
    await expect(section(page, 'head')).toContainText('WR LAR #1 · Bye 8');
    await expect(section(page, 'head')).toContainText('Age 24, 4th year');
    await expect(section(page, 'ranks')).toContainText('#7Your rankWR4 · Tier 2');
    await expect(section(page, 'ranks')).toContainText('Now 1.06-1 Reach'); // the Tracker's badge
    await expect(section(page, 'season')).toContainText('2025 · PPR');
    await expect(section(page, 'season')).toContainText('22.0Points a game');
    await expect(section(page, 'season')).toContainText('WR4Finish');
    await expect(section(page, 'season')).toContainText('15Games');
    await expect(section(page, 'season').getByRole('img')).toHaveAccessibleName(/week 5 did not play, week 6 22\.0, week 7 22\.0, week 8 bye/);
    await expect(section(page, 'season')).toContainText('135Targets25% share');
    // Eighteen narrow columns: the word for a week he missed stands on end, so neighbours don't overlap.
    const missed = await section(page, 'season').locator('.pcard-bar-none').first().boundingBox();
    expect(missed.height).toBeGreaterThan(missed.width);
    expect(await page.locator('.pcard [data-section]').evaluateAll(els => els.map(e => e.dataset.section))).toEqual(['head', 'ranks', 'draft', 'season']);
    expect(state.asked, 'a finished season is asked for once').toHaveLength(3); // his weeks, his totals, his team's targets
    expect((await drafted(page)).taken).not.toContain('Puka Nacua'); // opening his card drafts nobody
    await expectClean(page, state);
});

test('Pick and Taken draft him and close the card; Undo brings him back', async ({ page }) => {
    const state = await setUp(page);
    await poolName(page, 'Puka Nacua').click();
    await act(page, 'pick').click();
    await closed(page);
    expect((await drafted(page)).mine).toContain('Puka Nacua');
    await expect(poolName(page, 'Puka Nacua')).toHaveCount(0);
    expect(await page.evaluate(() => document.activeElement !== document.body), 'focus stays in the list').toBe(true);

    await poolName(page, 'Malik Nabers').click();
    await act(page, 'taken').click();
    await closed(page);
    const now = await drafted(page);
    expect(now.taken).toContain('Malik Nabers');
    expect(now.mine).not.toContain('Malik Nabers');

    await showTab(page, 'team');
    await page.locator('#teamTab .player-name-btn').filter({ hasText: 'Puka Nacua' }).click();
    await expect(section(page, 'draft')).toContainText('On your team, pick 1.06');
    await act(page, 'undo').click();
    await expect(act(page, 'pick')).toBeVisible(); // still open, with his buttons back
    expect((await drafted(page)).taken).not.toContain('Puka Nacua');
    await page.keyboard.press('Escape');
    await closed(page);
    await expectClean(page, state);
});

test('Queue keeps the card open; the queue opens it too', async ({ page }) => {
    const state = await setUp(page);
    await poolName(page, 'Puka Nacua').click();
    await act(page, 'queue').click();
    await expect(act(page, 'queue')).toHaveAttribute('aria-pressed', 'true');
    await expect(act(page, 'queue')).toBeFocused();
    expect((await drafted(page)).queue).toEqual(['Puka Nacua']);
    await page.keyboard.press('Escape');
    await closed(page);
    const queued = page.locator('#queueContainer .player-name-btn, #queueList .player-name-btn').filter({ hasText: 'Puka Nacua' }).first();
    await queued.click();
    await expect(card(page, 'Puka Nacua')).toBeVisible();
    await act(page, 'queue').click();
    await expect(act(page, 'queue')).toHaveAttribute('aria-pressed', 'false');
    await page.keyboard.press('Escape');
    await closed(page);
    await expectClean(page, state);
});

test('a pick that comes in while his card is open shows on it', async ({ page }) => {
    const state = await setUp(page);
    await poolName(page, 'Puka Nacua').click();
    await expect(act(page, 'pick')).toBeVisible();
    await page.evaluate(async () => {
        const { State, draftPlayer } = await import('/js/mds/state.js');
        draftPlayer(State.players.find(p => p.name === 'Puka Nacua').id, false); // as Live Sync does
    });
    await expect(section(page, 'draft')).toContainText('Taken, pick 1.06');
    await expect(section(page, 'ranks')).toContainText('Went 1.06-1 Reach');
    await expect(act(page, 'pick')).toHaveCount(0);
    // The page's shortcuts wait while a card is open.
    const before = (await drafted(page)).taken.length;
    for (const key of ['d', 'm', 't', '1']) await page.keyboard.press(key);
    expect((await drafted(page)).taken).toHaveLength(before);
    await expect(card(page, 'Puka Nacua')).toBeVisible();
    await expectClean(page, state);
});

test('a rookie: the tag and his college, and no last season', async ({ page }) => {
    const state = await setUp(page, { rookie: '9493', season: 'fail' });
    await poolName(page, 'Puka Nacua').click();
    await expect(section(page, 'head').locator('.badge-rookie')).toHaveText('Rookie');
    await expect(section(page, 'head')).toContainText('Texas Tech');
    await expect(section(page, 'season')).toBeHidden();
    await expect(act(page, 'pick')).toBeVisible();
    await expectClean(page, state);
});

// Review findings: what only Sleeper's player file knows, and what changed there since the rankings were loaded.
test('his status, rookie year and position come from Sleeper when it has them', async ({ page }) => {
    const state = await setUp(page, { rookie: '9493', season: 'fail' });
    const set = (change) => page.evaluate(async (c) => {
        const { State } = await import('/js/mds/state.js');
        Object.assign(State.players.find(p => p.name === 'Puka Nacua'), c);
    }, change);
    await set({ isRookie: false, posGroup: 'FLEX', injury: 'Q' }); // as Live Sync adds an unranked rookie; a file with no positions
    await poolName(page, 'Puka Nacua').click();
    await expect(section(page, 'head').locator('.badge-rookie')).toBeVisible();
    await expect(section(page, 'head')).toContainText('WR LAR');
    await expect(section(page, 'head').locator('.inj-badge')).toHaveCount(0); // healthy now
    await expect(section(page, 'season')).toBeHidden();
    await expectClean(page, state);
});

test('a value of your own is Market; pasting one after a fetch makes it yours again', async ({ page }) => {
    const state = await setUp(page);
    const set = (change) => page.evaluate(async (c) => {
        const { State } = await import('/js/mds/state.js');
        Object.assign(State.players.find(p => p.name === 'Puka Nacua'), c);
    }, change);
    await set({ adp: '9.0', adpFrom: 'ffc' });
    await poolName(page, 'Puka Nacua').click();
    await expect(section(page, 'ranks')).toContainText('9.0ADPGoes 2 later');
    await page.keyboard.press('Escape');
    await closed(page);
    await page.evaluate(async () => {
        document.getElementById('adpPasteArea').value = 'Puka Nacua, 55';
        (await import('/js/mds/market.js')).processManualADP(document.createElement('button'));
    });
    await poolName(page, 'Puka Nacua').click();
    await expect(section(page, 'ranks')).toContainText('55.0Market');
    await expect(page.locator('.pcard-credit')).toHaveText('Stats: Sleeper.');
    await expectClean(page, state);
});

test("without Sleeper's stats it says so, and the draft's part still works", async ({ page }) => {
    await setUp(page, { season: 'fail' });
    await poolName(page, 'Puka Nacua').click();
    await expect(section(page, 'season')).toContainText("Last season didn't load.");
    await act(page, 'pick').click();
    await closed(page);
    expect((await drafted(page)).mine).toContain('Puka Nacua');
});

test('the Board: a filled cell opens his card', async ({ page }) => {
    const state = await setUp(page);
    await showTab(page, 'board');
    const cell = page.locator('#boardTab .draft-cell').filter({ hasText: 'Jefferson' });
    const box = await cell.boundingBox();
    await cell.click({ position: { x: 6, y: box.height - 6 } }); // the corner, not the name
    await expect(card(page, 'Justin Jefferson')).toBeVisible();
    await expect(section(page, 'draft')).toContainText('Taken, pick 1.03');
    await page.keyboard.press('Escape');
    await closed(page);
    await expectClean(page, state);
});
