// Draft Strategist's "Your drafts" (improvements S74, S42): the Dashboard's list, from Sleeper and from what's saved here.
// Its rules are in tests/unit/draftRows.test.mjs. The clock is FIXED_NOW, Sep 15 2026, 16:00 UTC.
import { test, expect } from '@playwright/test';
import { openApp, expectClean, preparePage, showTab, RANKINGS_CSV, confirmMdsPreview, FIXED_NOW } from './helpers.mjs';

const ME = '900001', RIVAL = '900002';
const NOW = FIXED_NOW.getTime(), HOUR = 3600000;
const NIGHT = { autopause_enabled: 1, autopause_start_time: 900, autopause_end_time: 1200 }; // 15:00 to 20:00 UTC: on now

// Two teams, four rounds: slot 1 is me (roster 7), slot 2 Rival Team (roster 4).
const league = (n, name, type = 2) => ({ league_id: `50${n}`, name, settings: { type } });
const draft = (n, over = {}, settings = {}) => ({
    draft_id: `70${n}`, league_id: `50${n}`, season: '2026', type: 'linear', status: 'drafting', start_time: NOW - 9 * HOUR, last_picked: NOW - HOUR, metadata: {},
    draft_order: { [ME]: 1, [RIVAL]: 2 }, slot_to_roster_id: { 1: 7, 2: 4 }, ...over, settings: { teams: 2, rounds: 4, pick_timer: 28800, ...settings },
});
const NAMES = [[9509, 'Bijan', 'Robinson', 'RB', 'ATL'], [4866, "Ja'Marr", 'Chase', 'WR', 'CIN']];
const picks = (n) => NAMES.slice(0, n).map(([id, first_name, last_name, position, team], i) => ({
    pick_no: i + 1, round: 1, draft_slot: i + 1, roster_id: [7, 4][i], picked_by: [ME, RIVAL][i], player_id: String(id), metadata: { first_name, last_name, position, team },
}));
const LEAGUES = [league(1, 'Next <Up>'), league(2, 'My Clock'), league(3, 'Later'), league(4, 'No Order'), league(5, 'Redraft', 0), league(6, 'Startup'), league(7, 'Over')];
const DRAFTS = [
    draft(1), draft(2, {}, NIGHT),
    draft(3, { status: 'pre_draft', start_time: Date.UTC(2026, 8, 20, 18), last_picked: null }),
    draft(4, { status: 'pre_draft', start_time: null, last_picked: null, draft_order: null }),
    draft(5), draft(6, {}, { rounds: 25 }), draft(7, { status: 'complete' }),
];
const PICKS = { 701: picks(1), 702: picks(2) };
const TRADES = {
    701: [{ round: 2, roster_id: 4, owner_id: 7, previous_owner_id: 4, season: '2026' }],
    704: [{ round: 3, roster_id: 4, owner_id: 7, previous_owner_id: 4, season: '2026' }, { round: 1, roster_id: 7, owner_id: 4, previous_owner_id: 7, season: '2026' }],
};

/** Sleeper with these drafts. `down`: paths that answer 500, while they're in it. */
async function serve(page, { drafts = DRAFTS } = {}) {
    const down = new Set(), asked = [];
    await page.route(/api\.sleeper\.app\/v1\/(user\/\d+\/(drafts|leagues)\/nfl\/\d+|draft\/70\d(\/[a-z_]+)?|league\/50\d(\/rosters)?)$/, (route) => {
        const path = new URL(route.request().url()).pathname.replace('/v1/', '');
        asked.push(path);
        if ([...down].some(d => path.includes(d))) return route.fulfill({ status: 500, json: path.endsWith('rosters') ? { error: 'busy' } : null });
        const [kind, id, part] = path.split('/');
        if (part === 'leagues') return route.fulfill({ json: LEAGUES });
        // The list leaves the order out, as Sleeper's does.
        if (part === 'drafts') return route.fulfill({ json: drafts.map(d => ({ ...d, draft_order: null, slot_to_roster_id: undefined })) });
        if (part === 'rosters') return route.fulfill({ json: [{ roster_id: 7, owner_id: ME, players: [] }, { roster_id: 4, owner_id: RIVAL, players: [] }] });
        if (kind === 'league') return route.fulfill({ json: { ...LEAGUES.find(l => l.league_id === id), roster_positions: ['QB', 'RB', 'WR', ...(id === '503' ? ['SUPER_FLEX'] : []), 'BN', 'BN'] } });
        if (part === 'picks') return route.fulfill({ json: PICKS[id] || [] });
        if (part === 'traded_picks') return route.fulfill({ json: TRADES[id] || [] });
        return route.fulfill({ json: drafts.find(d => d.draft_id === id) });
    });
    return { down, asked };
}
const store = (page, data) => page.addInitScript((d) => {
    if (sessionStorage.getItem('test_seeded')) return;
    sessionStorage.setItem('test_seeded', '1');
    for (const [k, v] of Object.entries(d)) localStorage.setItem(k, v);
}, data);
const open = async (page, data = { mds_username: 'mds_test' }, opts = {}) => {
    let sleeper;
    const state = await openApp(page, '/', { ...opts, beforeGoto: async (p) => { sleeper = await serve(p, opts); await store(p, data); } });
    return { state, sleeper };
};
const card = (page) => page.locator('#yourDrafts');
const rows = (page) => page.locator('#yourDraftsList li').evaluateAll(els => els.map(li => [
    li.querySelector('.draft-row-name > span').textContent, li.querySelector('.turn-badge')?.textContent ?? '', ...[...li.querySelectorAll('.draft-row-line')].map(p => p.textContent)]));

test.describe('Your drafts (S74, S42)', () => {
    test.use({ timezoneId: 'America/Phoenix', locale: 'en-US' });

    test('lists every draft coming or running, yours to pick first, with the time left and traded picks', async ({ page }) => {
        const { state } = await open(page);
        await expect(card(page)).toBeVisible();
        expect(await rows(page)).toEqual([
            ['Redraft', "You're on the clock", '7h left on 1.01', 'You pick 1.01, 2.01, 3.01, 4.01'],
            ['Startup', "You're on the clock", '7h left on 1.01', 'You pick 1.01, 2.01, 3.01 and 22 more'],
            ['My Clock', "You're on the clock", '8h left on 2.01, paused overnight', 'You pick 2.01, 3.01, 4.01'],
            ['Next <Up>', "You're next", 'On the clock: Rival Team, 7h left', 'You pick 2.01, 2.02 (from Rival Team), 3.01, 4.01'],
            ['Later', 'Starts Sep 20', '11:00 AM start, 2 teams, 4 rounds', 'You pick 1.01, 2.01, 3.01, 4.01'],
            ['No Order', 'Order not set', 'No date yet, 2 teams, 4 rounds', 'You hold a 2nd, two 3rds and a 4th'],
        ]);
        await expect(page.locator('#yourDraftsFrom')).toHaveText('From mds_test on Sleeper. Updated just now.');
        await expectClean(page, state);
    });

    test('Open syncs the draft and shows the Tracker; each draft keeps its own rankings', async ({ page }) => {
        const { state } = await open(page);
        await page.fill('#csvPasteArea', RANKINGS_CSV);
        await page.getByRole('button', { name: 'Process Pasted Data' }).click();
        await confirmMdsPreview(page);
        await page.fill('#newDraftName', 'half typed');
        await page.getByRole('button', { name: 'Open Next <Up>' }).click();
        await expect(page.locator('#trackerTab')).toHaveClass(/active/);
        await expect(page.locator('#draftProfileLabel')).toHaveText('Next <Up>');
        const saved = await page.evaluate(() => ({ draft: JSON.parse(localStorage.mds_drafts).find(d => d.draftId === '701'), pool: JSON.parse(localStorage.mds_players_701).length, id: localStorage.mds_draftId }));
        expect(saved.draft).toMatchObject({ username: 'mds_test', mySlot: 1, tradedPicks: { 4: 1 }, totalPicks: 1, rookie: true, startup: false, settings: { type: 'linear' } });
        expect(saved.pool).toBeGreaterThan(0);
        expect(saved.id).toBe('701');

        // Another one, with rankings of its own; then back to the first.
        await showTab(page, 'setup');
        await page.getByRole('button', { name: 'Open My Clock' }).click();
        await expect(page.locator('#draftProfileLabel')).toHaveText('My Clock');
        await page.evaluate(() => localStorage.setItem('mds_players_701', JSON.stringify(JSON.parse(localStorage.mds_players_701).slice(0, 3))));
        await showTab(page, 'setup');
        await page.getByRole('button', { name: 'Open Next <Up>' }).click();
        await expect(page.locator('#draftProfileLabel')).toHaveText('Next <Up>');
        await expect(page.locator('#trackerTab')).toHaveClass(/active/);
        expect(await page.evaluate(() => JSON.parse(localStorage.mds_players_701).length)).toBe(3);
        await expectClean(page, state);
    });

    test("a new browser with only Lineup Strategist's leagues: the list, then the way to rankings", async ({ page }) => {
        const mls = JSON.stringify([{ leagueId: 'manual_1', username: 'Manual' }, { leagueId: '501', username: 'mls_user' }]);
        const { state } = await open(page, { mls_leagues: mls }, { setupFolds: 'default' });
        await expect(page.locator('html')).toHaveClass(/mds-starting/);
        await expect(card(page)).toBeVisible();
        await expect(page.locator('#yourDraftsFrom')).toContainText('mls_user');
        await page.getByRole('button', { name: 'Open My Clock' }).click();
        await expect(page.getByText('Draft added. Load your rookie rankings next.')).toBeVisible();
        await expect(page.locator('#setupTab')).toHaveClass(/active/);
        await expect(page.locator('#setupRankingsCard')).toBeVisible();
        await expectClean(page, state);
    });

    test('no drafts coming or running, or no username: nothing shows', async ({ page }) => {
        const { state, sleeper } = await open(page, { mds_username: 'mds_test' }, { drafts: DRAFTS.slice(6) });
        await expect(card(page)).toBeHidden();
        expect(sleeper.asked.filter(p => p.startsWith('draft/'))).toEqual([]);
        await page.evaluate(() => { localStorage.clear(); });
        sleeper.asked.length = 0;
        await page.reload();
        await page.waitForLoadState('networkidle');
        await expect(card(page)).toBeHidden();
        expect(sleeper.asked).toEqual([]);
        await expectClean(page, state);
    });

    test('Sleeper not answering keeps the last list and says so; one draft that fails says so in its row', async ({ page }) => {
        await preparePage(page);
        const sleeper = await serve(page);
        await store(page, { mds_username: 'mds_test' });
        sleeper.down.add('draft/702');
        await page.goto('/');
        await expect(card(page)).toBeVisible();
        expect((await rows(page)).at(-1)).toEqual(['No Order', 'Order not set', 'No date yet, 2 teams, 4 rounds', 'You hold a 2nd, two 3rds and a 4th']);
        expect(await rows(page)).toContainEqual(['My Clock', '', "Couldn't load this one. Open may still work."]);

        sleeper.down.add('drafts/nfl');
        await page.clock.setFixedTime(new Date(NOW + 10 * 60000));
        await page.reload();
        await expect(page.locator('#yourDraftsFrom')).toHaveText("From mds_test on Sleeper. Couldn't reach Sleeper. Updated 10 min ago.");
        expect(await rows(page)).toContainEqual(['Next <Up>', "You're next", 'On the clock: Rival Team, 6h 50m left', 'You pick 2.01, 2.02 (from Rival Team), 3.01, 4.01']);
    });

    test('Open that fails says why and stays on the Dashboard', async ({ page }) => {
        const { sleeper } = await open(page);
        sleeper.down.add('draft/701');
        await page.getByRole('button', { name: 'Open Next <Up>' }).click();
        await expect(page.getByText('Could not fetch Draft ID details.')).toBeVisible();
        await expect(page.locator('#setupTab')).toHaveClass(/active/);
    });

    test('it asks again after two minutes on the Dashboard', async ({ page }) => {
        const { sleeper } = await open(page);
        await expect(card(page)).toBeVisible();
        const before = sleeper.asked.length;
        await showTab(page, 'tracker');
        await showTab(page, 'setup');
        expect(sleeper.asked.length).toBe(before);
        await page.clock.setFixedTime(new Date(NOW + 3 * 60000));
        await showTab(page, 'tracker');
        await showTab(page, 'setup');
        await expect.poll(() => sleeper.asked.length).toBeGreaterThan(before);
        expect(sleeper.asked.slice(before)).not.toContain(`user/${ME}/leagues/nfl/2026`);
    });

    const load = async (page, csv) => {
        await page.fill('#csvPasteArea', csv);
        await page.getByRole('button', { name: 'Process Pasted Data' }).click();
        await confirmMdsPreview(page);
    };
    const openRow = async (page, name) => {
        await showTab(page, 'setup');
        const row = page.getByRole('button', { name: `Open ${name}` });
        const all = page.getByRole('button', { name: /^Show all \d/ }); // on a phone, the last rows fold
        if (!await row.isVisible() && await all.isVisible()) await all.click();
        await row.click();
        await expect(page.locator('#draftProfileLabel')).toHaveText(name);
        await expect(page.locator('#trackerTab')).toHaveClass(/active/);
    };
    const openRowUnranked = async (page, name) => {
        await page.getByRole('button', { name: `Open ${name}` }).click();
        await expect(page.locator('#draftProfileLabel')).toHaveText(name);
    };
    /** A saved draft's list, first three names, and the names of its picks. */
    const savedList = (page, id) => page.evaluate((n) => {
        const pool = JSON.parse(localStorage[`mds_players_${n}`]);
        const d = JSON.parse(localStorage.mds_drafts).find(x => x.draftId === n);
        return { top: pool.slice(0, 3).map(p => p.name), drafted: d.draftedPlayers.map(x => pool.find(p => p.id === x)?.name) };
    }, id);
    const REVERSED = 'Player,Position\nJosh Allen,QB\nBijan Robinson,RB\nJustin Jefferson,WR';

    test('rankings loaded in one rookie draft can go to the others with the same quarterbacks, picks kept', async ({ page }) => {
        const { state } = await open(page);
        await load(page, RANKINGS_CSV);
        for (const name of ['Later', 'My Clock', 'Next <Up>']) await openRow(page, name); // Later is Superflex
        const later = await savedList(page, '703');
        expect((await savedList(page, '702')).drafted).toEqual(['Bijan Robinson', "Ja'Marr Chase"]);

        await showTab(page, 'setup');
        await load(page, REVERSED);
        const dialog = page.getByRole('dialog', { name: 'Use these rankings for My Clock too?' });
        await expect(dialog).toContainText('your other 1QB rookie draft.');
        await expect(dialog).not.toContainText('Later');
        await dialog.getByRole('button', { name: 'Use for It Too' }).click();
        await expect(page.getByText('My Clock has these rankings now')).toBeVisible();
        expect(await savedList(page, '702')).toEqual({ top: ['Josh Allen', 'Bijan Robinson', 'Justin Jefferson'], drafted: ['Bijan Robinson', "Ja'Marr Chase"] });
        expect(await savedList(page, '703')).toEqual(later);

        // Only This Draft leaves the other as it is.
        await load(page, RANKINGS_CSV);
        await dialog.getByRole('button', { name: 'Only This Draft' }).click();
        expect((await savedList(page, '702')).top[0]).toBe('Josh Allen');
        await expectClean(page, state);
    });

    test('a rookie draft opened for the first time takes the list loaded for one of its kind, or says there is none', async ({ page }) => {
        const { state } = await open(page);
        await load(page, RANKINGS_CSV);
        await openRow(page, 'Next <Up>');
        await showTab(page, 'setup');
        await load(page, REVERSED);
        await openRow(page, 'Later');
        await expect(page.getByText('Later is Superflex, but these are your 1QB rankings. Load Superflex ones on the Dashboard.')).toBeVisible();
        await showTab(page, 'setup');
        await load(page, RANKINGS_CSV); // the only Superflex one: nothing to ask
        await expect(page.getByRole('dialog', { name: /Use these rankings for/ })).toHaveCount(0);
        await openRow(page, 'My Clock');
        await expect(page.getByText('Using your 1QB rankings from Next <Up>')).toBeVisible();
        expect(await savedList(page, '702')).toEqual({ top: ['Josh Allen', 'Bijan Robinson', 'Justin Jefferson'], drafted: ['Bijan Robinson', "Ja'Marr Chase"] });
        await expectClean(page, state);
    });

    test("a list that wasn't loaded for a rookie draft is never called its kind's", async ({ page }) => {
        const { state } = await open(page);
        await load(page, REVERSED); // in Main Draft
        await openRow(page, 'Next <Up>');
        await openRow(page, 'Later');
        await expect(page.getByText('Later is Superflex and Next <Up> is 1QB. Check that these rankings fit, or load others on the Dashboard.')).toBeVisible();
        await showTab(page, 'setup');
        await load(page, RANKINGS_CSV); // Superflex, in Later
        await openRow(page, 'My Clock');
        await expect(page.getByText('My Clock is 1QB, but these are your Superflex rankings. Load 1QB ones on the Dashboard.')).toBeVisible();
        await expect(page.getByText(/^Using your/)).toHaveCount(0);
        await expectClean(page, state);
    });

    test('a draft added by its ID, with a queue and no list of its own, is left as it is', async ({ page }) => {
        const pasted = { draftId: '702', name: 'My Clock', username: 'mds_test', settings: {}, limits: { QB: 1 }, draftedPlayers: [], myTeam: [], rawDraftPicks: [], queue: [2, 3] };
        await open(page, { mds_username: 'mds_test', mds_drafts: JSON.stringify([{ ...pasted, draftId: 'd0', name: 'Main', queue: [] }, pasted]), mds_active_draft_id: 'd0' });
        await openRowUnranked(page, 'Next <Up>');
        await load(page, REVERSED);
        await expect(page.getByText(/^Loaded \d+ players/)).toBeVisible();
        await expect(page.getByRole('dialog', { name: /Use these rankings for/ })).toHaveCount(0);
        expect(await page.evaluate(() => JSON.parse(localStorage.mds_drafts).find(d => d.draftId === '702').queue)).toEqual([2, 3]);
    });

    test('a draft under way with no order, one that stops loading, and rosters that fail once', async ({ page }) => {
        const drafts = [draft(1), draft(4, { status: 'paused', draft_order: null })];
        const { state, sleeper } = await open(page, { mds_username: 'mds_test' }, { drafts });
        const later = async (min) => {
            await page.clock.setFixedTime(new Date(NOW + min * 60000));
            await showTab(page, 'tracker');
            await showTab(page, 'setup');
        };
        await expect.poll(() => rows(page)).toContainEqual(['No Order', 'Order not set', 'No date yet, 2 teams, 4 rounds', 'You hold a 2nd, two 3rds and a 4th']);
        sleeper.down.add('draft/701');
        await later(3);
        await expect.poll(async () => (await rows(page))[0].at(-1)).toBe("Couldn't update this one. It's from 9:00 AM.");
        await later(6); // still from the time it last loaded
        await expect(page.locator('#yourDraftsFrom')).toContainText('Updated just now');
        expect((await rows(page))[0].at(-1)).toBe("Couldn't update this one. It's from 9:00 AM.");
        sleeper.down.clear();
        sleeper.down.add('rosters');
        await later(70); // the hour is up: rosters are asked for again, and fail
        await expect.poll(() => rows(page)).toContainEqual(expect.arrayContaining(['No Order', "Couldn't update this one. It's from 9:06 AM."]));
        sleeper.down.clear();
        await later(73);
        await expect.poll(async () => JSON.stringify(await rows(page))).not.toContain("Couldn't update");
        expect(state.pageErrors ?? []).toEqual([]);
    });

    test('phones show four, then all of them', async ({ page }) => {
        const more = [8, 9].map(n => draft(n, { league_id: '504', status: 'pre_draft', start_time: null, last_picked: null }));
        await open(page, { mds_username: 'mds_test' }, { drafts: [...DRAFTS.slice(0, 4), ...more] });
        const list = page.locator('#yourDraftsList li');
        const button = page.locator('#yourDraftsMore');
        await expect(list).toHaveCount(6);
        if (page.viewportSize().width >= 600) {
            await expect(list.last()).toBeVisible();
            await expect(button).toBeHidden();
            return;
        }
        await expect(list.filter({ visible: true })).toHaveCount(4);
        await expect(button).toHaveText('Show all 6');
        await button.click();
        await expect(list.filter({ visible: true })).toHaveCount(6);
        await expect(button).toHaveText('Show fewer');
        await expect(button).toHaveAttribute('aria-expanded', 'true');
        await button.click();
        await expect(list.filter({ visible: true })).toHaveCount(4);
    });

    /** The Dashboard past the start card, with no username saved. */
    const openToFind = async (page, opts) => {
        const answer = await open(page, {}, { setupFolds: 'default', ...opts });
        await page.getByRole('button', { name: 'Upload or paste my own rankings' }).click();
        await load(page, RANKINGS_CSV);
        await expect(page.locator('#setupDraftCard')).toHaveAttribute('open', '');
        return answer;
    };

    test('Find my drafts: a username, and its drafts are listed; Open goes to the Tracker', async ({ page }) => {
        const { state } = await openToFind(page);
        const find = page.locator('#findDraftsBtn'), status = page.locator('#findDraftsStatus');
        await find.click();
        await expect(status).toHaveText('Type your Sleeper username first.');
        await expect(page.locator('#sleeperUsername')).toBeFocused();
        await page.fill('#sleeperUsername', 'mds_test');
        await find.click();
        await expect(page.getByText('Found 6 drafts')).toBeVisible();
        await expect(page.locator('#yourDraftsTitle')).toBeFocused();
        await expect(page.locator('#yourDraftsTitle')).toBeInViewport();
        await expect(page.locator('#draftStep')).toBeHidden();
        await expect(page.locator('#draftForm')).toBeHidden();
        expect(await page.evaluate(() => localStorage.mds_username)).toBe('mds_test');
        await openRow(page, 'Redraft');
        await showTab(page, 'setup');
        await expect(page.locator('#setupStepsTitle')).toHaveText('Set up Redraft');
        await expect(page.locator('#yourDraftsList li.is-open .draft-row-name')).toContainText('Redraft');
        await expect(page.locator('#rosterStatusDisplay')).toHaveText('1 QB, 1 RB, 1 WR, 2 bench. 2 teams, 4 rounds, same order every round. From Sleeper.');
        await expectClean(page, state);
    });

    test('Find my drafts: no such user, nothing coming, and Sleeper not answering each say so', async ({ page }) => {
        const { sleeper } = await openToFind(page, { drafts: DRAFTS.slice(6) });
        const status = page.locator('#findDraftsStatus');
        const find = async (name) => { await page.fill('#sleeperUsername', name); await page.locator('#findDraftsBtn').click(); };
        await page.route(/api\.sleeper\.app\/v1\/user\/nobody$/, (route) => route.fulfill({ json: null }));
        await find('nobody');
        await expect(status).toHaveText('Sleeper has no user named "nobody". Check the spelling.');
        expect(await page.evaluate(() => localStorage.mds_username ?? null)).toBe(null);
        sleeper.down.add('drafts/nfl');
        await find('mds_test');
        await expect(status).toHaveText("Couldn't reach Sleeper. Try again in a moment.");
        sleeper.down.clear();
        await find('mds_test');
        await expect(status).toContainText('mds_test has no drafts coming or running in Sleeper leagues.');
        await expect(page.locator('#findDraftsBtn')).toBeEnabled();
        await expect(page.locator('#yourDrafts')).toBeHidden();
    });

    test('Add a draft, in the list, opens the same form; a link syncs and folds it away', async ({ page }) => {
        const { state } = await open(page, { mds_username: 'mds_test' }, { setupFolds: 'default', drafts: DRAFTS.slice(0, 1) });
        await page.getByRole('button', { name: 'Upload or paste my own rankings' }).click();
        await load(page, RANKINGS_CSV);
        await page.locator('#addDraftBtn').click();
        await expect(page.locator('#draftForm')).toBeVisible();
        await page.getByRole('button', { name: 'Use a draft link or ID' }).click();
        await expect(page.locator('#sleeperDraftId')).toBeFocused();
        await page.fill('#sleeperDraftId', 'https://sleeper.com/draft/nfl/701?x=1');
        await page.locator('#syncBtn').click();
        await expect(page.getByText('Next <Up> is synced')).toBeVisible();
        await expect(page.locator('#draftForm')).toBeHidden();
        await expect(page.locator('#addDraftBtn')).toHaveAttribute('aria-expanded', 'false');
        await expectClean(page, state);
    });

    test('an auction shows how many were bought, before and during', async ({ page }) => {
        const auction = (n, over) => draft(n, { type: 'auction', draft_order: null, ...over }, { rounds: 15 });
        await open(page, { mds_username: 'mds_test' }, { drafts: [auction(1), auction(3, { status: 'pre_draft', start_time: Date.UTC(2026, 8, 20, 18) })] });
        await expect(card(page)).toBeVisible();
        expect(await rows(page)).toEqual([
            ['Next <Up>', 'Under way', '1 of 30 players bought'],
            ['Later', 'Starts Sep 20', '11:00 AM start, 2 teams, auction'],
        ]);
    });

    test('a redraft first opened with a rookie draft open says whose rankings it got', async ({ page }) => {
        const { state } = await open(page);
        await load(page, RANKINGS_CSV);
        await openRow(page, 'My Clock');
        await openRow(page, 'Redraft');
        await expect(page.getByText("Redraft isn't a rookie draft, but these are the rankings from My Clock.")).toBeVisible();
        await expect(page.getByRole('dialog', { name: /Use these rankings for/ })).toHaveCount(0);
        await expectClean(page, state);
    });
});
