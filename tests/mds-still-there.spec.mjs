// Who'll still be there at your next pick (improvements S75), on the Tracker. The rule is in tests/unit/stillThere.test.mjs.
import { test, expect } from '@playwright/test';
import { openApp, expectClean, showTab } from './helpers.mjs';

// Four teams, three rounds, linear; you're slot 2 and have Tin Roof's (slot 4) 2nd.
const NAMES = ['Ace Adams', 'Bo Baker', 'Cy Cole', 'Di Dunn', 'Ed Ellis', 'Flo Ford', 'Gus Gray', 'Hal Hart', 'Ike Irwin', 'Jo James', 'Kit King', 'Lou Lane', 'Mo Marsh', 'Ned Nash',
    'Bartholomew Featherstonehaugh-Montgomery'];
const PLAYERS = NAMES.map((name, i) => ({ id: i + 1, sleeperId: `r${i + 1}`, rank: i + 1, name, posGroup: 'WR', posDisplay: 'WR', tier: '1', team: 'KC', bye: '-', adp: '-', isRookie: true, injury: null }));
const draft = (made, over = {}) => ({
    draftId: '700', leagueId: '500', season: '2027', name: 'Rookies', username: 'mds_test', rookie: true, startup: false, complete: false,
    settings: { teams: 4, rounds: 3, type: 'linear', is3RR: false }, limits: { QB: 1, RB: 2, WR: 3, TE: 1, FLEX: 1, SFLEX: 0, BENCH: 6, TOTAL: 14 },
    mySlot: 2, tradedPicks: { 8: 2 }, draftSlotNames: { 1: 'One', 2: 'You', 3: 'Three', 4: 'Tin <Roof>' },
    draftedPlayers: PLAYERS.slice(0, made).map(p => p.id), myTeam: [], queue: [], totalPicks: made,
    rawDraftPicks: PLAYERS.slice(0, made).map((p, i) => ({ pick_no: i + 1, round: Math.floor(i / 4) + 1, draft_slot: i % 4 + 1, player_id: p.sleeperId })), ...over,
});
const open = (page, d, pool = PLAYERS) => openApp(page, '/', { beforeGoto: (p) => p.addInitScript(([players, dr]) => {
    if (sessionStorage.getItem('test_seeded')) return;
    sessionStorage.setItem('test_seeded', '1');
    const set = { mds_players: JSON.stringify(players), mds_drafts: JSON.stringify([dr]), mds_active_draft_id: dr.draftId };
    for (const [k, v] of Object.entries(set)) localStorage.setItem(k, v);
}, [pool, d]) });
const line = (page) => page.locator('#nextPicks');
const chance = (page, name) => page.locator('#playerPool .player-card', { hasText: name }).locator('.last-chance-badge');

test.describe('Who will still be there (S75)', () => {
    test('your next picks above the list, and a chance on each player', async ({ page }) => {
        const state = await open(page, draft(3));
        await showTab(page, 'tracker');
        await expect(line(page)).toContainText('Your next pick: 2.02, in 2 picks');
        await expect(line(page)).toContainText('Then 2.04 (from Tin <Roof>) and 3.02');
        await expect(line(page)).toContainText("% = chance he's still there at 2.02, from your list");
        await expect(line(page)).not.toContainText('only');
        await expect(chance(page, 'Di Dunn')).toHaveText('Chance he lasts: 39% at 2.02');
        await expect(chance(page, 'Di Dunn')).toHaveClass(/is-even/);
        await expect(page.locator('#playerPool .last-chance-badge')).toHaveCount(12);

        // A pick moves everyone up, and searching changes no one's chance.
        const before = await chance(page, 'Gus Gray').textContent();
        await page.fill('#searchBar', 'gus');
        await expect(page.locator('#playerPool .player-card')).toHaveCount(1);
        expect(await chance(page, 'Gus Gray').textContent()).toBe(before);
        await page.fill('#searchBar', '');

        // The queue's cards have it too.
        await page.locator('#playerPool .player-card', { hasText: 'Ed Ellis' }).getByRole('button', { name: 'Queue Ed Ellis' }).click();
        await expect(page.locator('#queueContainer .last-chance-badge')).toHaveCount(1);
        await expectClean(page, state);
    });

    test('a long name gives way to the chance, inside the row; one not on your list has none', async ({ page }) => {
        const zed = { ...PLAYERS[0], id: 5000, sleeperId: 'r5000', rank: 999, name: 'Zed Unranked', tier: '-' };
        const state = await open(page, draft(3, { queue: [5000] }), [...PLAYERS, zed]);
        await showTab(page, 'tracker');
        await expect(page.locator('#queueContainer .player-card')).toContainText('Zed Unranked');
        await expect(page.locator('#queueContainer .last-chance-badge')).toHaveCount(0);
        const card = page.locator('#playerPool .player-card', { hasText: 'Bartholomew' });
        await card.scrollIntoViewIfNeeded();
        const [row, name, badge] = await Promise.all([card, card.locator('.card-name'), card.locator('.last-chance-badge')].map(l => l.boundingBox()));
        expect(name.x + name.width).toBeLessThanOrEqual(badge.x);
        expect(badge.x + badge.width).toBeLessThanOrEqual(row.x + row.width);
        await expectClean(page, state);
    });

    test('on the clock, the chance is for the pick after this one; your last pick has none', async ({ page }) => {
        const state = await open(page, draft(5));
        await showTab(page, 'tracker');
        await expect(line(page)).toContainText("You're on the clock at 2.02");
        await expect(line(page)).toContainText('Then 2.04 (from Tin <Roof>) in 2 picks and 3.02');
        await expect(chance(page, 'Flo Ford')).toContainText('at 2.04');
        await expectClean(page, state);
        await page.evaluate((d) => localStorage.setItem('mds_drafts', JSON.stringify([d])), draft(9));
        await page.reload();
        await showTab(page, 'tracker');
        await expect(line(page)).toContainText('Your last pick');
        await expect(page.locator('#playerPool .last-chance-badge')).toHaveCount(0);
        await expect(page.locator('#playerPool .player-card')).toHaveCount(6);
    });

    test('a snake redraft has them too, and a fetched ADP counts', async ({ page }) => {
        // 120 players; Flo Ford is 6th on the list and goes 100th.
        const many = Array.from({ length: 120 }, (_, i) => ({ ...(PLAYERS[i] || { ...PLAYERS[0], name: `Player ${i + 1}` }), id: i + 1, sleeperId: `r${i + 1}`, rank: i + 1, isRookie: i % 5 === 0 }));
        const redraft = draft(3, { rookie: false, settings: { teams: 4, rounds: 3, type: 'snake', is3RR: false }, tradedPicks: {} });
        const state = await open(page, redraft, many);
        await showTab(page, 'tracker');
        await expect(line(page)).toContainText('Your next pick: 2.03, in 3 picks');
        await expect(chance(page, 'Flo Ford')).toContainText('at 2.03');
        await expect(page.locator('#playerPool .last-chance-badge')).toHaveCount(117); // veterans too
        await expect(line(page)).toContainText('from your list only');
        const pct = async (name) => parseInt((await chance(page, name).locator('b').textContent()), 10);
        const [before, gus] = [await pct('Flo Ford'), await pct('Gus Gray')];
        await page.evaluate(() => localStorage.setItem('mds_players', JSON.stringify(JSON.parse(localStorage.mds_players)
            .map(p => ({ ...p, adp: String(p.id === 6 ? 100 : p.id), adpFrom: 'sleeper' })))));
        await page.reload();
        await showTab(page, 'tracker');
        await expect(line(page)).toContainText('from your list and ADP');
        await expect.poll(() => pct('Flo Ford')).toBeGreaterThan(before);
        expect(await pct('Gus Gray')).toBeLessThan(gus);
        await expect(page.locator('#playerPool .player-card').first()).toContainText('Di Dunn'); // the list stays in your order
        await expectClean(page, state);
    });

    for (const [what, over] of [['a league draft whose kind is not known yet', { rookie: null, startup: null }], ['a dynasty startup', { rookie: false, startup: true }], ['an auction', { rookie: false, settings: { teams: 4, rounds: 3, type: 'auction' } }], ['a draft that is over', { complete: true }], ['a draft you have no team in', { mySlot: null }]]) {
        test(`${what} shows neither`, async ({ page }) => {
            const state = await open(page, draft(3, over));
            await showTab(page, 'tracker');
            await expect(page.locator('#playerPool .player-card')).toHaveCount(12);
            await expect(line(page)).toBeHidden();
            await expect(page.locator('.last-chance-badge')).toHaveCount(0);
            await expectClean(page, state);
        });
    }
});
