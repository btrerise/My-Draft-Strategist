// The Commissioner page (improvements S71): the rookie draft order for the dynasty leagues you run. The rules themselves are
// tests/unit/rookieOrder.test.mjs. Here: who sees the page, the order on it, edits, sharing, and the empty and error states.
//
// The league: six teams, four in the playoffs (Bay and Fern got to the title game, played in week 17), three rounds.
// Max PF, lowest first: Elm 1500, Dale 1600, Cove 1700 (out in the semifinals), You 1800 (semifinals). Fern's first is Dale's,
// and Elm's second is yours.
import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { openApp, expectClean, seedMls, showTab, FIXTURE_LEAGUE_ID } from './helpers.mjs';

const fixture = (name) => JSON.parse(readFileSync(new URL(`./fixtures/sleeper/${name}.json`, import.meta.url), 'utf8'));
const LEAGUE = fixture('league');
const STATE = fixture('state-nfl');
const NAMES = { 1: 'mds_test Team', 2: 'Bay', 3: 'Cove', 4: 'Dale', 5: 'Elm', 6: 'Fern' };
const STATS = { 1: [1800, 9], 2: [2000, 12], 3: [1700, 8], 4: [1600, 5], 5: [1500, 3], 6: [1900, 10] };
const settingsOf = (id, played = true) => (played
    ? { wins: STATS[id][1], losses: 14 - STATS[id][1], ties: 0, fpts: STATS[id][0] - 200, fpts_decimal: 0, ppts: STATS[id][0], ppts_decimal: 0, fpts_against: 1500 }
    : { wins: 0, losses: 0, ties: 0, fpts: 0 });
const FINAL_OPEN = [
    { r: 1, m: 1, t1: 1, t2: 6, w: 6, l: 1 }, { r: 1, m: 2, t1: 2, t2: 3, w: 2, l: 3 },
    { r: 2, m: 3, p: 1, t1: 6, t2: 2, w: null, l: null }, { r: 2, m: 4, p: 3, t1: 1, t2: 3, w: null, l: null },
];
const PICKS = [
    { season: '2027', round: 1, roster_id: 6, previous_owner_id: 6, owner_id: 4 },
    { season: '2027', round: 2, roster_id: 5, previous_owner_id: 5, owner_id: 1 },
    { season: '2028', round: 1, roster_id: 4, previous_owner_id: 4, owner_id: 2 },
];

// Makes the fixture league a dynasty league of six, in week 17. `opts` changes what Sleeper says.
async function open(page, opts = {}) {
    const calls = { bracket: 0 };
    const o = { owner: true, played: true, scores: null, picks: PICKS, bracket: FINAL_OPEN, down: false, type: 2, status: 'in_season', ...opts };
    const state = await openApp(page, '/lineup/', {
        beforeGoto: async (p) => {
            await p.addInitScript(`window.__copied = []; Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => { window.__copied.push(t); } }, configurable: true });`);
            const at = (path) => new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE_ID}${path}$`);
            const json = (r, body) => r.fulfill({ json: body });
            const change = (body) => ({ ...body, status: o.status, total_rosters: 6, settings: { ...body.settings, type: o.type, playoff_week_start: 15, playoff_teams: 4, draft_rounds: 3 } });
            await p.route(/sleeper\.app\/v1\/state\/nfl$/, r => json(r, { ...STATE, week: 17, leg: 17, display_week: 17 }));
            await p.route(/sleeper\.(app|com)\/(v1\/)?projections\//, r => json(r, []));
            await p.route(at(''), r => json(r, change(LEAGUE)));
            await p.route(at('/users'), r => json(r, Object.entries(NAMES).map(([id, team]) => ({
                user_id: `90000${id}`, display_name: id === '1' ? 'mds_test' : team, is_owner: id === '1' ? o.owner : null, metadata: { team_name: team },
            }))));
            await p.route(at('/rosters'), r => json(r, Object.keys(NAMES).map(id => ({
                roster_id: Number(id), owner_id: `90000${id}`, players: id === '1' ? ['4984', '3198', '4866'] : [], starters: [], reserve: [], taxi: [], settings: settingsOf(id, o.played),
            }))));
            await p.route(at('/winners_bracket'), r => { calls.bracket++; return o.down ? r.abort() : json(r, o.bracket); });
            await p.route(at('/losers_bracket'), r => json(r, []));
            await p.route(at('/traded_picks'), r => json(r, o.picks));
            // Without scores, the fixtures' own matchups answer, for every other week.
            await p.route(at('/matchups/15'), r => (o.scores ? (o.scores === 'down' ? r.abort() : json(r, o.scores)) : r.fallback()));
        },
    });
    await seedMls(page);
    return { state, o, calls };
}

const card = (page) => page.locator('#commishOrder');
const table = (page) => card(page).locator('.mls-commish-table:visible');
const rows = async (page) => (await table(page).locator('tbody tr').allInnerTexts()).map(t => t.replace(/\s+/g, ' ').trim());
const phone = (page) => page.viewportSize().width < 840;
const act = (page, name) => card(page).getByRole('button', { name, exact: true });

test('a commissioner gets the menu item, the Dashboard line and the order', async ({ page }) => {
    const { state } = await open(page);
    const line = page.locator('#commishLine');
    await expect(line).toHaveText(/Commissioner\s*2027 draft order · 1 league\s*Open/);
    await expect(page.locator('#commishNavBtn')).not.toHaveAttribute('hidden');
    await line.click();
    await expect(page.locator('#commishTab')).toHaveClass(/active/);
    await expect(card(page).locator('h3')).toHaveText('2027 rookie draft order');
    await expect(card(page).locator('.mls-commish-note')).toHaveText('Provisional. Picks 1 to 4 are set. 5 and 6 wait for the title game.');
    const got = await rows(page);
    expect(got).toHaveLength(6);
    if (phone(page)) {
        expect(got.slice(0, 4)).toEqual(['1.01 Elm 1,500', '1.02 Dale 1,600', '1.03 Cove 1,700', '1.04 You 1,800']);
        expect(got[4]).toContain('Fern (pick to Dale)');
        await act(page, 'Round 2').click();
        await expect(act(page, 'Round 2')).toBeFocused();
        expect((await rows(page))[0]).toBe('2.01 You from Elm 1,500');
    } else {
        expect(got[0]).toBe('1 Elm 1,500 own You own');
        expect(got[4]).toContain('Fern (pick to Dale)');
    }
    await expect(card(page).locator('.mls-commish-later')).toContainText('Dale: 2028 1st');
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await expectClean(page, state);
});

test('a league mate sees none of it, and a redraft league has no draft order', async ({ page }) => {
    const { state, o } = await open(page, { owner: false });
    const hidden = async () => {
        await expect(page.locator('#commishLine')).toBeHidden();
        await expect(page.locator('#commishNavBtn')).toHaveAttribute('hidden', '');
    };
    await hidden();
    // The address still opens the page, which says who it's for.
    await showTab(page, 'commish');
    await expect(card(page)).toContainText('None of your leagues here is one yet');
    await expect(act(page, 'Go to the Dashboard')).toBeVisible();
    Object.assign(o, { owner: true, type: 0 });
    await showTab(page, 'setup');
    await seedMls(page);
    await expect(page.locator('#commishNavBtn')).not.toHaveAttribute('hidden'); // the lineup check (S70)
    await showTab(page, 'commish');
    await expect(card(page)).toBeHidden();
    await expectClean(page, state);
});

test('the rule and your edits are kept, and one Undo puts the order back', async ({ page }) => {
    const { state } = await open(page);
    await showTab(page, 'commish');
    const saved = () => page.evaluate(async (id) => (await import('/js/mls/state.js')).State.leagues.find(l => l.leagueId === id).draftOrder, FIXTURE_LEAGUE_ID);
    await expect(table(page)).toBeVisible();
    await card(page).getByLabel('Order by').selectOption('standings');
    await expect(card(page).locator('.mls-commish-stat:visible').first()).toHaveText('Record');
    expect((await rows(page))[0]).toContain('3–11');

    await act(page, 'Edit order').click();
    const list = card(page).locator('.mls-commish-edit li');
    await expect(act(page, 'Undo all edits')).toBeDisabled();
    await act(page, 'Move Dale up').click();
    await expect(list.nth(0)).toContainText('Dale');
    await expect(list.nth(0)).toContainText('Moved from 1.02');
    await expect(act(page, 'Move Dale up')).toBeDisabled();
    await card(page).getByLabel('Extra pick for').selectOption({ label: 'Cove' });
    await card(page).getByLabel('At the end of').selectOption('1');
    await act(page, 'Add').click();
    await expect(list.last()).toContainText('1.07');
    // The team chosen for the next one outlives a redraw.
    await act(page, 'Move Elm down').click();
    await act(page, 'Move Elm up').click();
    await expect(card(page).getByLabel('Extra pick for')).toHaveValue('3');
    await act(page, 'Done').click();
    await expect(card(page)).toContainText('With your edits.');
    expect((await rows(page))[0]).toContain('Dale');
    await act(page, 'Copy text').click();
    await expect.poll(() => page.evaluate(() => window.__copied[0])).toContain('\nReverse standings, with commissioner edits\n');

    // Kept through a reload and a sync.
    await page.reload();
    await showTab(page, 'commish');
    await expect(card(page)).toContainText('With your edits.');
    await expect(card(page).getByLabel('Order by')).toHaveValue('standings');
    expect(await saved()).toEqual({ rule: 'standings', season: 2027, moves: [{ id: 4, slot: 1 }, { id: 5, slot: 2 }], extras: [{ id: 3, round: 1 }] });

    await act(page, 'Edit order').click();
    await act(page, 'Undo all edits').click();
    await expect(list.nth(0)).toContainText('Elm');
    await expect(list).toHaveCount(6);
    expect(await saved()).toEqual({ rule: 'standings', season: 2027, moves: [], extras: [] });
    await expectClean(page, state);
});

test('Max PF, then playoff teams: a place is open until its game is over', async ({ page }) => {
    const { state, o } = await open(page);
    await showTab(page, 'commish');
    const note = card(page).locator('.mls-commish-note');
    await card(page).getByLabel('Order by').selectOption('missed');
    await expect(note).toHaveText('Provisional. Picks 1 and 2 are set. 3 and 4 wait for the 3rd place game, 5 and 6 for the title game.');
    const got = await rows(page);
    expect(got[1]).toContain('Dale');
    expect(got[2]).toContain('3rd place game loser');
    expect(got[2]).toMatch(/(You or Cove|Cove or You)/);
    expect(got[3]).toContain('3rd place game winner');
    expect(got[5]).toContain('Champion');
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await act(page, 'Copy text').click();
    await expect.poll(() => page.evaluate(() => window.__copied[0])).toMatch(/1\.03 3rd place game loser: (mds_test Team or Cove|Cove or mds_test Team)\n/);
    // The 3rd place game is over: Cove won it, with the worse record.
    o.bracket = FINAL_OPEN.map(g => (g.m === 4 ? { ...g, w: 3, l: 1 } : g));
    await page.reload();
    await showTab(page, 'commish');
    await expect(note).toHaveText('Provisional. Picks 1 to 4 are set. 5 and 6 wait for the title game.');
    expect((await rows(page))[2]).toContain('You');
    expect((await rows(page))[3]).toContain('Cove');
    // All of them: the runner-up, then the champion.
    o.bracket = o.bracket.map(g => (g.m === 3 ? { ...g, w: 2, l: 6 } : g));
    await page.reload();
    await showTab(page, 'commish');
    await expect(note).toContainText('Final.');
    expect((await rows(page))[4]).toContain(phone(page) ? 'Dale from Fern' : 'Fern');
    expect((await rows(page))[5]).toContain('Bay');
    await expectClean(page, state);
});

test('copies the order with team names, and draws it to share', async ({ page }) => {
    const { state } = await open(page);
    await showTab(page, 'commish');
    await act(page, 'Copy text').click();
    await expect(card(page).getByText('Copied!')).toBeVisible();
    await card(page).getByText('Copied!').click(); // a second tap doesn't leave it saying so
    await expect(act(page, 'Copy text')).toBeVisible();
    const text = await page.evaluate(() => window.__copied[0]);
    expect(text).toContain('Fixture League: 2027 rookie draft order\nMax PF, finalists last. Provisional\n\nRound 1\n1.01 Elm\n1.02 Dale\n1.03 Cove\n1.04 mds_test Team\n1.05 ');
    expect(text).toContain('2.01 mds_test Team (from Elm)');
    expect(text).not.toContain('2028');
    await act(page, 'Share image').click();
    const sheet = page.locator('.mls-commish-share-sheet');
    await expect(sheet.getByRole('img', { name: /2027 rookie draft order as an image/ })).toBeVisible();
    await expectClean(page, state);
});

test('before a game is played it says so, and offline it offers to try again', async ({ page }) => {
    const { o, calls } = await open(page, { played: false, bracket: [] });
    await showTab(page, 'commish');
    await expect(card(page)).toContainText('The order shows once this league has played a game.');
    await expect(act(page, 'Share image')).toHaveCount(0);

    Object.assign(o, { played: true, bracket: FINAL_OPEN, down: true });
    await page.reload();
    await showTab(page, 'commish');
    await expect(card(page)).toContainText("Couldn't get this league from Sleeper.");
    o.down = false;
    const before = calls.bracket;
    await act(page, 'Try again').click();
    await expect(table(page)).toBeVisible();
    expect(calls.bracket - before).toBe(1);
    await expect(card(page)).toContainText('Picks 1 to 4 are set.');
});

test("a two-week title game counts both weeks, before Sleeper's bracket has it", async ({ page }) => {
    await open(page);
    // Week 18: Fern won the first week by 20, Bay the second by 25.5.
    const winner = await page.evaluate(async (id) => {
        const real = window.fetch;
        const scores = { 16: { 6: 120, 2: 100, 1: 90, 3: 80 }, 17: { 6: 90, 2: 115.5, 1: 90, 3: 105 } };
        const reply = (body) => new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } });
        window.fetch = (url, ...rest) => {
            const u = String(url.url || url);
            const week = u.match(/matchups\/(\d+)/)?.[1];
            if (week && scores[week]) return Promise.resolve(reply(Object.entries(scores[week]).map(([r, points]) => ({ roster_id: Number(r), matchup_id: r === '1' || r === '3' ? 2 : 1, points }))));
            if (u.endsWith(`/league/${id}`)) return Promise.resolve(reply({ league_id: id, season: '2026', status: 'in_season', settings: { type: 2, playoff_week_start: 15, playoff_teams: 4, draft_rounds: 3, playoff_round_type: 1 } }));
            return real(url, ...rest);
        };
        const { State } = await import('/js/mls/state.js');
        State.currentNflWeek = 18;
        const { loadOrderData } = await import('/js/mls/commish/orderData.js');
        return (await loadOrderData(id, { force: true })).results;
    }, FIXTURE_LEAGUE_ID);
    expect(winner).toEqual({ 3: 2, 4: 3 }); // the 3rd place game too (F78)
});

test('opens on the league picked at the top, and follows it', async ({ page }) => {
    const { state } = await open(page);
    const other = '1000000000000000099';
    // Two more of yours after the first, and one you don't run.
    await page.evaluate(async ([id, other]) => {
        const { State } = await import('/js/mls/state.js');
        const l = State.leagues.find(x => x.leagueId === id);
        State.leagues.push({ ...l, leagueId: other, name: 'Second League' }, { ...l, leagueId: '1000000000000000098', name: 'Not Mine', commish: false });
    }, [FIXTURE_LEAGUE_ID, other]);
    await page.route(new RegExp(`league/${other}(/|$)`), r => r.abort());
    const pick = (id) => page.evaluate(async (to) => { await (await import('/js/mls/leagues/sync.js')).switchActiveLeague(to); }, id);
    const openName = card(page).locator('.mls-commish-fold[aria-expanded="true"] > span');
    await pick(other);
    await showTab(page, 'commish');
    await expect(openName).toHaveText('Second League');
    await pick(FIXTURE_LEAGUE_ID);
    await expect(openName).toHaveText('Fixture League');
    // A league you don't run leaves the page where it was, and one opened by hand stays open.
    await pick('1000000000000000098');
    await expect(openName).toHaveText('Fixture League');
    await card(page).getByRole('button', { name: /Second League/ }).click();
    await showTab(page, 'setup');
    await showTab(page, 'commish');
    await expect(openName).toHaveText('Second League');
    await expectClean(page, state);
});

test('the Dashboard line shows the draft order from the playoffs until the rookie draft, the menu item all year', async ({ page }) => {
    const { state } = await open(page);
    const line = page.locator('#commishLine');
    // draft: the season of the league's next rookie draft, as its last sync left it.
    const at = (date, week, draft) => page.evaluate(async ([date, week, draft]) => {
        const { State } = await import('/js/mls/state.js');
        State.currentNflWeek = week;
        State.leagues.forEach(l => { l.draftYears = [draft, draft + 1, draft + 2]; });
        const { orderInSeason } = await import('/js/mls/commish/orderData.js');
        const { renderCommishLinks } = await import('/js/mls/commish/page.js');
        renderCommishLinks();
        return orderInSeason(State.leagues[0], new Date(date));
    }, [date, week, draft]);
    // A reload draws the Dashboard before the week is known: the line comes with it.
    await page.reload();
    await expect(line).toBeVisible();
    expect(await at('2026-12-10T12:00:00', 14, 2027)).toBe(false);
    await expect(line).toContainText('Week 13'); // S70: the lineup check's until then
    await expect(page.locator('#commishNavBtn')).not.toHaveAttribute('hidden');
    expect(await at('2026-12-17T12:00:00', 15, 2027)).toBe(true);
    await expect(line).toBeVisible();
    expect(await at('2027-02-10T12:00:00', 0, 2027)).toBe(true); // the off-season, before the draft
    expect(await at('2027-06-10T12:00:00', 0, 2028)).toBe(false); // drafted
    await expect(line).toBeHidden();
    await expectClean(page, state);
});

// The semifinals (week 15) are over and Sleeper's bracket hasn't written them down: Fern beat You, Bay beat Cove.
const NO_WINNERS = [
    { r: 1, m: 1, t1: 1, t2: 6, w: null, l: null }, { r: 1, m: 2, t1: 2, t2: 3, w: null, l: null }, { r: 2, m: 3, p: 1, t1: null, t2: null, w: null, l: null },
];
const WEEK_15 = [[1, 1, 90], [6, 1, 110], [2, 2, 120], [3, 2, 80]].map(([roster_id, matchup_id, points]) => ({ roster_id, matchup_id, points }));
test('opened straight on the page, finished games count; a failed scores request says so', async ({ page }) => {
    const { o } = await open(page, { bracket: NO_WINNERS, scores: WEEK_15 });
    // The week's answer comes last.
    let slow = true;
    await page.route(/sleeper\.app\/v1\/state\/nfl$/, async r => { if (slow) await new Promise(res => setTimeout(res, 1500)); await r.fulfill({ json: { ...STATE, week: 17, leg: 17, display_week: 17 } }); });
    await page.goto('/lineup/#commish');
    await page.reload();
    await showTab(page, 'commish');
    await expect(card(page)).toContainText('5 and 6 wait for the title game.');
    slow = false;
    o.scores = 'down';
    await page.reload();
    await showTab(page, 'commish');
    await expect(card(page)).toContainText("Couldn't get this league from Sleeper.");
});

test("a sync brings in a trade made since, and a move waiting for its team's pick is kept", async ({ page }) => {
    const { state, o } = await open(page);
    await showTab(page, 'commish');
    await expect(table(page)).toBeVisible();
    o.picks = [...PICKS, { season: '2027', round: 1, roster_id: 5, previous_owner_id: 5, owner_id: 3 }];
    // Synced a minute later; and a move saved before Fern reached the title game.
    await page.evaluate(async (id) => {
        const l = (await import('/js/mls/state.js')).State.leagues.find(x => x.leagueId === id);
        l.lastSyncedAt = Date.now() + 1;
        l.draftOrder = { rule: 'finalists', season: 2027, moves: [{ id: 6, slot: 2 }], extras: [] };
    }, FIXTURE_LEAGUE_ID);
    await showTab(page, 'setup');
    await showTab(page, 'commish');
    await expect.poll(async () => (await rows(page))[0]).toMatch(/Cove/);
    await expect(card(page)).toContainText('Your move of Fern counts once that pick is set.');
    await expect(card(page)).not.toContainText('With your edits.');
    await act(page, 'Copy text').click();
    await expect.poll(() => page.evaluate(() => window.__copied[0])).not.toContain('commissioner edits');
    await act(page, 'Edit order').click();
    await act(page, 'Move Dale up').click();
    await act(page, 'Move Dale down').click();
    expect(await page.evaluate(async (id) => (await import('/js/mls/state.js')).State.leagues.find(l => l.leagueId === id).draftOrder.moves, FIXTURE_LEAGUE_ID)).toEqual([{ id: 6, slot: 2 }]);
    await expectClean(page, state);
});
