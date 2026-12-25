// Loading rankings into a draft that has picks (improvements F69). Picks, your team and the queue are saved by a player's place
// in the list, so they have to move with him when the list changes.
import { test, expect } from '@playwright/test';
import { openApp, expectClean, showTab, RANKINGS_CSV, confirmMdsPreview } from './helpers.mjs';

// The fixture list starts Chase, Bijan Robinson, Jefferson. This one has another order, and no Chase.
const NEW_CSV = 'Rank,Player,Pos,Team\n1,Josh Allen,QB,BUF\n2,Jahmyr Gibbs,RB,DET\n3,Justin Jefferson,WR,MIN\n4,Bijan Robinson,RB,ATL\n';

async function load(page, csv) {
    await showTab(page, 'setup');
    await page.fill('#csvPasteArea', csv);
    await page.getByRole('button', { name: 'Process Pasted Data' }).click();
    await confirmMdsPreview(page);
}
/** The open draft's picks, team and queue, by name, and the names on its list, as saved. */
const saved = (page) => page.evaluate(() => {
    const id = localStorage.mds_active_draft_id;
    const pool = JSON.parse(localStorage[`mds_players_${id}`]);
    const d = JSON.parse(localStorage.mds_drafts).find(x => x.draftId === id);
    const names = (ids) => ids.map(x => pool.find(p => p.id === x)?.name);
    return { taken: names(d.draftedPlayers), team: names(d.myTeam), queue: names(d.queue), list: pool.map(p => p.name) };
});
const PICKS = { taken: ["Ja'Marr Chase", 'Bijan Robinson'], team: ['Bijan Robinson'], queue: ['Justin Jefferson'] };

async function draftWithPicks(page) {
    const state = await openApp(page, '/');
    await load(page, RANKINGS_CSV);
    await showTab(page, 'tracker');
    await page.getByRole('button', { name: 'Queue Justin Jefferson' }).first().click();
    await page.getByRole('button', { name: "Ja'Marr Chase taken by another team" }).first().click();
    await page.getByRole('button', { name: 'Pick Bijan Robinson for my team' }).first().click();
    expect(await saved(page)).toMatchObject(PICKS);
    return state;
}

test.describe('New rankings in a draft with picks (F69)', () => {
    test('the same players stay taken, on your team and in the queue', async ({ page }) => {
        const state = await draftWithPicks(page);
        await load(page, NEW_CSV);
        await expect(page.locator('.toast-message').filter({ hasText: 'Loaded 4 players' })).toBeVisible();
        const after = await saved(page);
        expect(after).toMatchObject(PICKS);
        // Chase, taken, isn't on the new list: he goes on the end of it.
        expect(after.list).toEqual(['Josh Allen', 'Jahmyr Gibbs', 'Justin Jefferson', 'Bijan Robinson', "Ja'Marr Chase"]);
        await showTab(page, 'tracker');
        await expect(page.getByRole('button', { name: 'Pick Josh Allen for my team' }).first()).toBeVisible();
        await expect(page.getByRole('button', { name: 'Pick Bijan Robinson for my team' })).toHaveCount(0);

        await page.reload();
        expect(await saved(page)).toMatchObject(PICKS);
        await load(page, RANKINGS_CSV); // Chase is on this one: his own place, once
        const back = await saved(page);
        expect(back).toMatchObject(PICKS);
        expect(back.list.filter(n => n === "Ja'Marr Chase")).toHaveLength(1);
        await expectClean(page, state);
    });

    test('blending two lists keeps them too', async ({ page }) => {
        const state = await draftWithPicks(page);
        await showTab(page, 'setup');
        await page.locator('#aggregateToggle').check();
        await page.locator('#weightSlider').fill('100');
        await load(page, NEW_CSV);
        const after = await saved(page);
        expect(after).toMatchObject(PICKS);
        expect(after.list[0]).toBe('Josh Allen');
        await expectClean(page, state);
    });

    test('a queued player the new list lacks has no rank: no 999, no Reach, no grade, and a blend ranks him afresh', async ({ page }) => {
        const state = await draftWithPicks(page);
        await page.getByRole('button', { name: 'Queue Puka Nacua' }).first().click();
        await load(page, NEW_CSV);
        await showTab(page, 'tracker');
        const card = page.locator('#playerPool').getByRole('group', { name: 'Not ranked. Puka Nacua' });
        await expect(card).toBeVisible();
        await expect(page.locator('#playerPool')).not.toContainText('999');
        await expect(card.locator('.badge-reach')).toHaveCount(0);

        // First on a list blended half and half with one that lacks him: ahead of the rest that only one list has.
        await showTab(page, 'setup');
        await page.locator('#aggregateToggle').check();
        await load(page, 'Rank,Player,Pos,Team\n1,Puka Nacua,WR,LAR\n2,Malik Nabers,WR,NYG\n');
        const { list } = await saved(page);
        expect(list.indexOf('Puka Nacua')).toBeLessThan(list.indexOf('Malik Nabers'));
        await expectClean(page, state);
    });

    test('the Recap leaves a player off your new list out of the grades', async ({ page }) => {
        await openApp(page, '/');
        await load(page, RANKINGS_CSV);
        await showTab(page, 'tracker');
        await page.getByRole('button', { name: "Pick Ja'Marr Chase for my team" }).first().click();
        // A roster of one is full, which shows the Recap.
        await page.evaluate(() => localStorage.setItem('mds_drafts', JSON.stringify(JSON.parse(localStorage.mds_drafts).map(d => ({ ...d, limits: { ...d.limits, TOTAL: 1 } })))));
        await page.reload();
        await load(page, NEW_CSV);
        await expect(page.locator('#recapMathBreakdown')).toContainText('Not on your list');
        await expect(page.locator('#recapMathBreakdown')).not.toContainText('999');
        await expect(page.locator('.recap-grade-box').filter({ hasText: 'WR' })).toContainText('—');
    });
});
