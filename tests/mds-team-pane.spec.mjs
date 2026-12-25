// Your team beside the Tracker on wide windows (improvements M13): js/mds/teamPane.js.
import { test, expect } from '@playwright/test';
import { openApp, expectClean, showTab, seedMds, RANKINGS_CSV, confirmMdsPreview } from './helpers.mjs';

const pane = (page) => page.locator('#teamPane');
const rows = (page) => page.locator('#teamPane .team-pane-rows li').evaluateAll(els => els.map(li => [...li.children].map(c => c.textContent.trim()).join(' | ')));
const counts = (page) => page.locator('#teamPane .team-pane-counts li').evaluateAll(els => els.map(li => `${[...li.children].map(c => c.textContent).join(' ')}${li.classList.contains('is-open') ? ' open' : ''}`));
const wide = (page, width = 1280) => page.setViewportSize({ width, height: 900 });
const noSideScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

test.describe('Your team beside the Tracker (M13)', () => {
    test('fills in with a pick, stays in view as the list scrolls, and empties on Undo', async ({ page }) => {
        const state = await openApp(page, '/');
        await wide(page);
        await seedMds(page);
        await showTab(page, 'tracker');
        await expect(pane(page)).toBeVisible();
        const before = await counts(page);
        const first = page.locator('#playerPool .player-card', { has: page.locator('.pos-badge.RB') }).first();
        const name = await first.locator('.player-name-btn').textContent();
        await first.locator('.actions .btn-mine').click();
        await expect(pane(page).locator('.player-name-btn', { hasText: name })).toBeVisible();
        expect(await counts(page)).not.toEqual(before);
        // The Team tab's rows, in the same order.
        const team = await page.locator('#myTeamList .roster-slot').evaluateAll(els => els.map(e => e.querySelector('.player-name-btn')?.textContent || ''));
        const inPane = await page.locator('#teamPane .team-pane-rows li').evaluateAll(els => els.map(e => e.querySelector('.player-name-btn')?.textContent || ''));
        expect(inPane).toEqual(team);

        // Beside the list, nothing sideways; under the header once scrolled.
        const box = (sel) => page.locator(sel).evaluate(e => { const r = e.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width }; });
        const list = await box('#playerPool'), side = await box('#teamPane');
        expect(Math.round(side.left - list.right)).toBe(24);
        expect(Math.round(side.width)).toBe(360);
        expect(await noSideScroll(page)).toBe(true);
        await page.evaluate(() => window.scrollTo({ top: 900, behavior: 'instant' }));
        const [now, header] = [await box('#teamPane'), await box('.header')];
        expect(Math.round(now.top - header.bottom)).toBe(16);
        expect(now.bottom).toBeLessThanOrEqual(900);
        await wide(page, 1600);
        await expect.poll(async () => Math.round((await box('#teamPane')).width)).toBe(412);
        await wide(page);

        // Undo right here: focus moves to the next Undo (the fixture draft has two picks), not to the top of the page.
        await pane(page).getByRole('button', { name: `Undo ${name}` }).click();
        await expect(pane(page).getByRole('button', { name: `Undo ${name}` })).toHaveCount(0);
        expect(await page.evaluate(() => document.activeElement.matches('#teamPane [data-action="undoDraft"]'))).toBe(true);
        const undos = pane(page).getByRole('button', { name: /^Undo/ });
        while (await undos.count()) await undos.first().click();
        await expect(pane(page)).toBeFocused(); // none left
        await expect.poll(async () => (await counts(page)).every(c => / open$/.test(c))).toBe(true);
        // Reset Picks is a button at the end of the row, not a bar across it.
        const reset = await box('#trackerTab [data-action="resetPicksOnly"]');
        expect(reset.width).toBeLessThan(180);
        expect((await box('.tracker-header-actions')).right - reset.right).toBeLessThan(2);
        await expectClean(page, state);
    });

    test('below 1200px the Tracker is one column, as before', async ({ page }) => {
        const state = await openApp(page, '/');
        await seedMds(page);
        await showTab(page, 'tracker');
        for (const width of [375, 839, 1199]) {
            await wide(page, width);
            await expect(pane(page)).toBeHidden();
            expect(await page.locator('#trackerTab').evaluate(e => getComputedStyle(e).display)).toBe('block');
        }
        await expectClean(page, state);
    });

    test('no rankings yet: no pane; a search with one match leaves the cards above where they were', async ({ page }) => {
        const state = await openApp(page, '/');
        await wide(page);
        await showTab(page, 'tracker');
        await expect(page.locator('#playerPool .empty-state-card')).toBeVisible();
        await expect(pane(page)).toBeHidden();
        await showTab(page, 'setup');
        await seedMds(page);
        await showTab(page, 'tracker');
        await expect(pane(page)).toBeVisible();
        const tops = () => page.evaluate(() => ['.tracker-controls-card', '#tierTracker', '#playerPool'].map(s => Math.round(document.querySelector(s).getBoundingClientRect().top + scrollY)));
        const at = await tops();
        await page.fill('#searchBar', await page.locator('#playerPool .player-name-btn').first().textContent());
        await expect(page.locator('#playerPool .player-card')).toHaveCount(1);
        expect(await tops()).toEqual(at);

        // Rankings gone and back with the same team: the pane is filled in again, not only its title.
        const full = await rows(page);
        await page.evaluate(async () => {
            const { State } = await import('/js/mds/state.js'), { renderBoard } = await import('/js/mds/tracker.js');
            const kept = State.players;
            State.players = [];
            renderBoard();
            State.players = kept;
            renderBoard();
        });
        expect(await rows(page)).toEqual(full);
        await expectClean(page, state);
    });

    // Sleeper drafts: an auction's prices, and a rookie draft's roster (S76).
    const ME = '900001', RIVAL = '900002';
    async function sync(page, { type, picks, rosters }) {
        const state = await openApp(page, '/', { beforeGoto: async (p) => {
            await p.route(/\/api\/fantasycalc\?/, r => r.fulfill({ json: [['Josh Allen', 1, 'QB'], ['Bijan Robinson', 2, 'RB'], ["Ja'Marr Chase", 3, 'WR'], ['Justin Jefferson', 4, 'WR'], ['Joe Burrow', 5, 'QB'], ["De'Von Achane", 6, 'RB']]
                .map(([name, overallRank, position]) => ({ player: { name, position }, overallRank })) }));
            await p.route(/api\.sleeper\.app\/v1\/(draft\/701|league\/501)(\/[a-z_]+)?$/, (route) => {
                const path = new URL(route.request().url()).pathname.replace('/v1/', '');
                return route.fulfill({ json: {
                    'draft/701': { draft_id: '701', league_id: '501', status: 'drafting', season: '2026', type, settings: { teams: 2, rounds: 4, ...(type === 'auction' ? { budget: 200 } : {}) }, draft_order: { [ME]: 1, [RIVAL]: 2 }, slot_to_roster_id: { 1: 7, 2: 4 }, metadata: {} },
                    'draft/701/picks': picks, 'draft/701/traded_picks': [],
                    'league/501': { league_id: '501', name: 'Pane', settings: { type: type === 'linear' ? 2 : 0 }, roster_positions: ['QB', 'RB', 'WR', 'TE', 'SUPER_FLEX', 'BN'], scoring_settings: { rec: 1 } },
                    'league/501/users': [{ user_id: ME, display_name: 'mds_test', metadata: {} }, { user_id: RIVAL, display_name: 'Rival', metadata: {} }],
                    'league/501/rosters': rosters,
                }[path] });
            });
        } });
        await wide(page);
        await page.fill('#csvPasteArea', RANKINGS_CSV);
        await page.getByRole('button', { name: 'Process Pasted Data' }).click();
        await confirmMdsPreview(page);
        await page.fill('#sleeperUsername', 'mds_test');
        await page.fill('#sleeperDraftId', '701');
        await page.click('#syncBtn');
        await expect(page.locator('#syncBtn')).toContainText('Sync Complete!');
        await showTab(page, 'tracker');
        return state;
    }
    const pick = (amount) => ({ pick_no: 1, round: 1, draft_slot: 1, roster_id: 7, picked_by: ME, player_id: '9509', metadata: { first_name: 'Bijan', last_name: 'Robinson', position: 'RB', team: 'ATL', ...(amount ? { amount } : {}) } });

    test('an auction shows what each player cost', async ({ page }) => {
        const state = await sync(page, { type: 'auction', picks: [pick('71')], rosters: [] });
        await expect(pane(page).locator('.team-pane-facts')).toHaveText('$71 · ATL');
        expect(await counts(page)).toEqual(['QB 0/1 open', 'RB 1/1', 'WR 0/1 open', 'TE 0/1 open', 'SFLX 0/1 open']);
        expect((await rows(page))[0]).toBe('QB | Empty');
        await expectClean(page, state);
    });

    test('a rookie draft shows your whole roster and ranks; a rank goes to its players without moving the list', async ({ page }) => {
        const vets = ['4984', '4866', '4217', '17'];
        const state = await sync(page, { type: 'linear', picks: [pick()], rosters: [
            { roster_id: 7, owner_id: ME, players: vets }, { roster_id: 4, owner_id: RIVAL, players: ['6770', '9226', '6794', '8138'] }] });
        await expect(pane(page).locator('.team-pane-counts button')).toHaveCount(4);
        await expect(pane(page).locator('#teamPaneCount')).toHaveText('1 picked');
        await expect(pane(page).locator('.team-pane-picks li')).toHaveText(/^RB\s*Bijan Robinson\s*Picked 1\.01/);
        await expect(pane(page).locator('li.is-picked')).toHaveCount(2); // and with the other RBs
        expect(await pane(page).evaluate(e => e.querySelector('.team-pane-picks').compareDocumentPosition(e.querySelector('.rookie-group[data-pos="QB"]')) & 4)).toBe(4);
        await expect(pane(page)).toContainText('Josh Allen');
        await page.setViewportSize({ width: 1280, height: 420 }); // so the pane itself scrolls
        await pane(page).locator('.team-pane-counts button', { hasText: 'TE' }).click();
        const te = pane(page).locator('.rookie-group[data-pos="TE"]');
        await expect(te).toBeFocused();
        await expect(te).toBeInViewport();
        await expect.poll(() => pane(page).evaluate(e => e.scrollTop)).toBeGreaterThan(0);
        expect(await page.evaluate(() => scrollY)).toBe(0);
        // A redraw (Live Sync brings a pick) keeps the heading focused.
        await page.locator('#playerPool .player-card .actions .btn-mine').first().evaluate(b => { const h = document.activeElement; b.click(); window.redrawn = !h.isConnected; });
        expect(await page.evaluate(() => window.redrawn)).toBe(true);
        await expect(te).toBeFocused();
        await expectClean(page, state);
    });
});
