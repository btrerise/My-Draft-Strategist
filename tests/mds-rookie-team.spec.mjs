// Your team in a rookie draft (improvements S76): the Team tab's league ranks and whole roster, and the Tracker's Thin tag.
// The rules are in tests/unit/rookieTeam.test.mjs.
import { test, expect } from '@playwright/test';
import { openApp, expectClean, showTab, RANKINGS_CSV, confirmMdsPreview } from './helpers.mjs';

const DRAFT_ID = '701', LEAGUE_ID = '501', ME = '900001', RIVAL = '900002';
// Slot 1 is me (roster 7), slot 2 the rival (roster 4). I have no RB; the rival has no TE.
const ROSTERS = [
    { roster_id: 7, owner_id: ME, players: ['4984', '4866', '4217', '17'] },          // Allen, Chase, Kittle, Tucker (K)
    { roster_id: 4, owner_id: RIVAL, players: ['6770', '9226', '6794', '8138'] },     // Burrow, Achane, Jefferson, Cook
];
const NAMES = { 9509: ['Bijan', 'Robinson', 'RB', 'ATL'], 9221: ['Jahmyr', 'Gibbs', 'RB', 'DET'], 777: ['Brand', 'New', 'RB', 'KC'] };
const pick = (pick_no, roster_id, id) => ({ pick_no, round: Math.ceil(pick_no / 2), draft_slot: roster_id === 7 ? 1 : 2, roster_id, picked_by: roster_id === 7 ? ME : RIVAL, player_id: String(id),
    metadata: { first_name: NAMES[id][0], last_name: NAMES[id][1], position: NAMES[id][2], team: NAMES[id][3] } });
const row = (name, rank) => ({ name, cleanName: name.toLowerCase().replace(/[^a-z]/g, ''), rank });
const DYNASTY = [row('Josh Allen', 1), row('Joe Burrow', 2), row("De'Von Achane", 3), row('Bijan Robinson', 4), row("Ja'Marr Chase", 5), row('Justin Jefferson', 6), row('George Kittle', 50), row('James Cook', 60)];
const LINEUP = (set = DYNASTY, leagueId = LEAGUE_ID) => ({
    mls_leagues: JSON.stringify([{ leagueId, name: 'Rookies', username: 'mds_test', rosRankingSetId: 'set1' }]),
    mls_ranking_sets_ros: JSON.stringify([{ id: 'set1', name: 'Dynasty <SF>', data: set }]),
});

/** A synced draft with rankings loaded. `sleeper` can be changed between syncs; `down` holds paths that answer 500. */
async function syncDraft(page, { picks = [], type = 2, store = {}, market = null, league = {}, rosters = ROSTERS, down = [] } = {}) {
    const sleeper = { picks, rosters, down: new Set(down), market, asked: [] };
    const state = await openApp(page, '/', { beforeGoto: async (p) => {
        await p.addInitScript((d) => { for (const [k, v] of Object.entries(d)) if (localStorage.getItem(k) === null) localStorage.setItem(k, v); }, store);
        await p.route(/\/api\/fantasycalc\?/, (route) => {
            sleeper.asked.push(route.request().url());
            return sleeper.market ? route.fulfill({ json: sleeper.market.map(([name, overallRank, position]) => ({ player: { name, position }, overallRank })) }) : route.fulfill({ status: 500, json: null });
        });
        await p.route(/api\.sleeper\.app\/v1\/(draft\/701|league\/501)(\/[a-z_]+)?$/, (route) => {
            const path = new URL(route.request().url()).pathname.replace('/v1/', '');
            if ([...sleeper.down].some(d => path.endsWith(d))) return route.fulfill({ status: 500, json: { error: 'busy' } });
            return route.fulfill({ json: {
                'draft/701': { draft_id: DRAFT_ID, league_id: LEAGUE_ID, status: 'drafting', season: '2026', type: 'linear', settings: { teams: 2, rounds: 4 }, draft_order: { [ME]: 1, [RIVAL]: 2 }, slot_to_roster_id: { 1: 7, 2: 4 }, metadata: {} },
                'draft/701/picks': sleeper.picks, 'draft/701/traded_picks': [],
                'league/501': { league_id: LEAGUE_ID, name: 'Rookies', settings: { type }, roster_positions: ['QB', 'RB', 'WR', 'TE', 'SUPER_FLEX', 'BN'], scoring_settings: { rec: 1 }, ...league },
                'league/501/users': [{ user_id: ME, display_name: 'mds_test', metadata: {} }, { user_id: RIVAL, display_name: 'Rival', metadata: {} }],
                'league/501/rosters': sleeper.rosters,
            }[path] });
        });
    } });
    await page.fill('#csvPasteArea', RANKINGS_CSV);
    await page.getByRole('button', { name: 'Process Pasted Data' }).click();
    await confirmMdsPreview(page);
    await page.fill('#sleeperUsername', 'mds_test');
    await page.fill('#sleeperDraftId', DRAFT_ID);
    await sync(page);
    return { state, sleeper };
}
async function sync(page) {
    await page.click('#syncBtn');
    await expect(page.locator('#syncBtn')).toContainText('Sync Complete!');
}
const rooms = (page) => page.locator('.rookie-rooms button').evaluateAll(els => els.map(b => [...b.children].map(e => e.textContent).join(' ').trim()));
const roster = (page) => page.locator('#myTeamList section').evaluateAll(els => els.map(s => [[...s.querySelector('h4').children].map(e => e.textContent).join(' '),
    ...[...s.querySelectorAll('li')].map(li => [...li.children].map(e => e.textContent.trim()).join(' | '))]));
const chip = (page, pos) => page.locator(`#tierTracker [data-pos="${pos}"]`);

test.describe('Your team in a rookie draft (S76)', () => {
    test('the whole roster by position, valued by your dynasty set, and what a pick changes', async ({ page }) => {
        const { state, sleeper } = await syncDraft(page, { store: LINEUP() });
        await showTab(page, 'team');
        await expect(page.locator('.rookie-rooms')).toBeVisible();
        expect(await rooms(page)).toEqual(['QB 1st', 'RB 2nd Thin', 'WR 1st', 'TE 1st']);
        await expect(page.locator('#rookiePicksCard')).toBeHidden(); // none yet
        await expect(page.locator('#rosterLimitsCard')).toBeHidden();
        await expect(page.locator('#myTeamTitle')).toHaveText('Your roster');
        await expect(page.locator('#rookieTeamBody .card-desc:not(.rookie-rooms-hint)')).toHaveText('Out of 2 teams, with every pick made so far. Players are valued by your Dynasty <SF> rankings from Lineup Strategist. Thin is the bottom third of the league.');
        expect(await roster(page)).toEqual([
            ['QB 1st of 2 1 player', 'Josh Allen | BUF | #1'], ['RB 2nd of 2 Thin 0 players'], ['WR 1st of 2 1 player', "Ja'Marr Chase | CIN | #5"],
            ['TE 1st of 2 1 player', 'George Kittle | SF | #50'], ['K 1 player', 'Justin Tucker | BAL'],
        ]);
        // A tap on a rank goes to that position's players.
        await page.locator('.rookie-rooms button', { hasText: 'TE' }).click();
        const te = page.locator('#myTeamList .rookie-group[data-pos="TE"]');
        await expect(te).toBeFocused();
        await expect(te).toHaveClass(/is-lit/);
        await expect(te).toBeInViewport();
        await expect(te).not.toHaveClass(/is-lit/);
        await showTab(page, 'tracker');
        await expect(chip(page, 'RB')).toContainText('Thin');
        await expect(chip(page, 'RB')).toHaveAttribute('aria-label', /your team is thin here$/);
        await expect(chip(page, 'QB')).not.toContainText('Thin');

        // The first pick is yours; the rival's two RBs together still rank ahead.
        sleeper.picks = [pick(1, 7, 9509)];
        await showTab(page, 'setup');
        await sync(page);
        await showTab(page, 'team');
        await expect(page.locator('#myTeamList')).toContainText('Bijan Robinson');
        expect((await roster(page))[1]).toEqual(['RB 2nd of 2 Thin 1 player', 'Bijan Robinson R | Picked 1.01 | ATL | #4']);
        expect(sleeper.asked).toEqual([]); // your set covers everyone
        // Your picks have a card of their own, and are marked in the roster.
        await expect(page.locator('#rookiePicksCount')).toHaveText('1 pick');
        await expect(page.locator('#rookiePicksList li')).toHaveText([/^RB1\.01Bijan Robinson$/]);
        await expect(page.locator('#myTeamList .rookie-roster li.is-picked')).toHaveCount(1);
        // Export draws the card 480px wide whatever the window: one column there, and nothing overlaps.
        const drawn = await page.locator('#exportableTeamContainer').evaluate((el) => {
            el.style.width = '480px';
            const lefts = new Set([...el.querySelectorAll('.rookie-roster section')].map(s => Math.round(s.getBoundingClientRect().left)));
            const name = el.querySelector('.rookie-pick').previousElementSibling;
            const text = document.createRange();
            text.selectNodeContents(name);
            const gap = el.querySelector('.rookie-pick').getBoundingClientRect().left - text.getBoundingClientRect().right;
            el.style.width = '';
            return { columns: lefts.size, gap };
        });
        expect(drawn.columns).toBe(1);
        expect(drawn.gap).toBeGreaterThan(0);
        await expectClean(page, state);
    });

    test('no Lineup Strategist rankings: FantasyCalc\'s, and a player you mark yourself counts and can be undone', async ({ page }) => {
        const { state, sleeper } = await syncDraft(page, { market: [['Josh Allen', 1, 'QB'], ['Joe Burrow', 2, 'QB'], ['Bijan Robinson', 3, 'RB'], ["De'Von Achane", 200, 'RB'], ['James Cook', 210, 'RB']] });
        await showTab(page, 'team');
        await expect(page.locator('#rookieTeamBody')).toContainText("Players are valued by FantasyCalc's dynasty values.");
        expect(sleeper.asked[0]).toContain('isDynasty=true&numQbs=2');
        await showTab(page, 'tracker');
        await expect(chip(page, 'RB')).toContainText('Thin');
        await page.getByRole('button', { name: 'Pick Bijan Robinson for my team' }).click();
        await expect(chip(page, 'RB')).not.toContainText('Thin');
        await showTab(page, 'team');
        expect((await rooms(page))[1]).toBe('RB 1st was 2nd');
        await page.getByRole('button', { name: 'Undo Bijan Robinson' }).click();
        expect((await rooms(page))[1]).toBe('RB 2nd Thin');
        await expectClean(page, state);
    });

    test('a drafted rookie your set doesn\'t have yet is valued by FantasyCalc; a renewed league is found by last season\'s id', async ({ page }) => {
        const { sleeper } = await syncDraft(page, { store: LINEUP(DYNASTY, '401'), league: { previous_league_id: '401' }, picks: [pick(1, 7, 777)], market: [['Brand New', 2, 'RB'], ['Josh Allen', 99, 'QB']] });
        await showTab(page, 'team');
        await expect(page.locator('#rookieTeamBody')).toContainText("your Dynasty <SF> rankings from Lineup Strategist. Drafted rookies not in it use FantasyCalc's values.");
        const [qb, rb] = await roster(page);
        expect(qb[1]).toContain('#1');
        expect(rb[1]).toContain('Brand New');
        expect(rb[1]).toContain('Picked 1.01 | KC | #2');
        expect(sleeper.asked).toHaveLength(1);
    });

    test('Sleeper or FantasyCalc doesn\'t answer: it says so, and Try again loads it', async ({ page }) => {
        const { sleeper } = await syncDraft(page, { picks: [pick(1, 7, 9509)], down: ['/rosters'] });
        await showTab(page, 'team');
        await expect(page.locator('#rookieTeamBody')).toContainText("Couldn't load your team from Sleeper.");
        expect((await roster(page)).flat().join()).toContain('Bijan Robinson');
        sleeper.down.clear();
        await page.getByRole('button', { name: 'Try again' }).click();
        await expect(page.locator('#rookieTeamBody')).toContainText("Couldn't load player values");
        await expect(page.locator('#myTeamList')).toContainText('Josh Allen');
        await expect(page.locator('.rookie-rooms')).toHaveCount(0);
        sleeper.market = [['Josh Allen', 1, 'QB']];
        await page.getByRole('button', { name: 'Try again' }).click();
        await expect(page.locator('.rookie-rooms')).toBeVisible();
    });

    test('a redraft league, or a league you\'re not in, keeps the lineup slots; so does switching away', async ({ page }) => {
        const { sleeper } = await syncDraft(page, { type: 0, store: LINEUP() });
        await showTab(page, 'team');
        await expect(page.locator('#rosterLimitsCard')).toBeVisible();
        await expect(page.locator('#rookieTeamCard')).toBeHidden();
        await expect(page.locator('#myTeamTitle')).toHaveText('Starting Lineup & Bench');
        await expect(page.locator('#myTeamList')).toContainText('[ Empty Slot ]');
        expect(sleeper.asked).toEqual([]);
    });

    test('after a reload it\'s back without a sync, and another draft has its slots', async ({ page }) => {
        await syncDraft(page, { store: LINEUP() });
        await page.reload();
        await showTab(page, 'team');
        await expect(page.locator('.rookie-rooms')).toBeVisible();
        await page.locator('#draftProfileSelect').selectOption('draft_default');
        await expect(page.locator('#rosterLimitsCard')).toBeVisible();
        await expect(page.locator('#rookieTeamCard')).toBeHidden();
    });

    test('no players on your team yet: it says so, with no ranks', async ({ page }) => {
        const { sleeper } = await syncDraft(page, { store: LINEUP(), rosters: [{ roster_id: 7, owner_id: ME, players: null }, ROSTERS[1]] });
        await showTab(page, 'team');
        await expect(page.locator('#rookieTeamBody')).toContainText('Your ranks show once you have players.');
        await expect(page.locator('.rookie-rooms')).toHaveCount(0);
        // Your pick, sent without a roster: it's still yours, at the position Sleeper has him at now.
        sleeper.picks = [{ ...pick(1, 7, 9509), roster_id: null, metadata: { ...pick(1, 7, 9509).metadata, position: 'CB' } }];
        await showTab(page, 'setup');
        await sync(page);
        await showTab(page, 'team');
        await expect(page.locator('#rookiePicksList li')).toHaveText([/^RB1\.01Bijan Robinson$/]);
        await expect(page.locator('.rookie-rooms')).toBeVisible();
    });

    test('rankings changed in Lineup Strategist: after a Sync, a rookie the new ones lack gets FantasyCalc\'s value', async ({ page }) => {
        const { sleeper } = await syncDraft(page, { store: LINEUP(), picks: [pick(1, 7, 9509)], market: [['Bijan Robinson', 2, 'RB']] });
        await showTab(page, 'team');
        await expect(page.locator('.rookie-rooms')).toBeVisible();
        expect(sleeper.asked).toEqual([]);
        await page.evaluate((sets) => localStorage.setItem('mls_ranking_sets_ros', sets), LINEUP(DYNASTY.filter(r => r.name !== 'Bijan Robinson')).mls_ranking_sets_ros);
        await showTab(page, 'setup');
        await sync(page);
        await showTab(page, 'team');
        await expect(page.locator('#rookieTeamBody')).toContainText("Drafted rookies not in it use FantasyCalc's values.");
        await expect(page.locator('#myTeamList .rookie-roster li.is-picked')).toContainText('#2');
    });

    test('the league didn\'t answer at first: Live Sync shows your team once it does, with no new pick', async ({ page }) => {
        const { sleeper } = await syncDraft(page, { store: LINEUP(), picks: [pick(1, 7, 9509)], down: ['league/501'] });
        await showTab(page, 'team');
        await expect(page.locator('#rosterLimitsCard')).toBeVisible();
        // Turning Live Sync on syncs in full; the checks after it are the quiet ones.
        const checked = () => page.waitForResponse(/draft\/701\/picks/);
        const first = checked();
        await page.evaluate(() => { const el = document.getElementById('autoSyncToggle'); el.checked = true; el.dispatchEvent(new Event('change')); });
        await first;
        await checked();
        await expect(page.locator('#rosterLimitsCard')).toBeVisible();
        sleeper.down.clear();
        await expect(page.locator('.rookie-rooms')).toBeVisible({ timeout: 15000 });
    });

    test('not in the league: the lineup slots', async ({ page }) => {
        await syncDraft(page, { store: LINEUP(), rosters: [{ roster_id: 7, owner_id: '5', players: ['4984'] }, ROSTERS[1]] });
        await showTab(page, 'team');
        await expect(page.locator('#rosterLimitsCard')).toBeVisible();
        await expect(page.locator('#rookieTeamCard')).toBeHidden();
    });
});
