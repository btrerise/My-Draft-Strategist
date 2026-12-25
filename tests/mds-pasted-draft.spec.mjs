// Drafts added by pasting their ID (improvements F70): each has its own copy of the rankings, as the ones opened from the
// Dashboard's list do. Picks are saved by a player's place in the list, so another draft's list would name other players.
import { test, expect } from '@playwright/test';
import { openApp, expectClean, showTab, RANKINGS_CSV, confirmMdsPreview } from './helpers.mjs';

const A = '1100000000000000011', B = '1100000000000000012';
const OTHER_CSV = 'Rank,Player,Pos,Team\n1,Josh Allen,QB,BUF\n2,Jahmyr Gibbs,RB,DET\n3,Justin Jefferson,WR,MIN\n4,Bijan Robinson,RB,ATL\n';
const pick = (n, id, first_name, last_name, position, team) => ({ pick_no: n, round: 1, draft_slot: n, picked_by: '900002', player_id: id, metadata: { first_name, last_name, position, team } });
const CHASE = pick(1, '4866', "Ja'Marr", 'Chase', 'WR', 'CIN'), BIJAN = pick(2, '9509', 'Bijan', 'Robinson', 'RB', 'ATL');

async function start(page) {
    const picks = { [A]: [CHASE], [B]: [CHASE] };
    const state = await openApp(page, '/', { beforeGoto: (p) => p.route(/api\.sleeper\.app\/v1\/draft\/11000000000000000\d\d(\/\w+)?$/, (route) => {
        const [, id, part] = new URL(route.request().url()).pathname.match(/draft\/(\d+)\/?(\w*)$/);
        return route.fulfill({ json: part === 'picks' ? picks[id] : part ? [] : { draft_id: id, status: 'drafting', type: 'snake', settings: { teams: 12, rounds: 15 }, metadata: { name: id === A ? 'Draft A' : 'Draft B' }, draft_order: { 900001: 2, 900002: 1 } } });
    }) });
    return { state, picks };
}
async function load(page, csv) {
    await showTab(page, 'setup');
    await page.fill('#csvPasteArea', csv);
    await page.getByRole('button', { name: 'Process Pasted Data' }).click();
    await confirmMdsPreview(page);
}
async function paste(page, id, name) {
    await showTab(page, 'setup');
    await page.fill('#sleeperUsername', 'mds_test');
    await page.fill('#sleeperDraftId', id);
    await page.locator('#newDraftName').fill('');
    await page.click('#syncBtn');
    await expect(page.locator('#syncBtn')).toContainText('Sync Complete!');
    await expect(page.locator('#draftProfileLabel')).toHaveText(name);
    await page.waitForLoadState('networkidle');
}
const saved = (page, id) => page.evaluate((x) => {
    const pool = JSON.parse(localStorage[`mds_players_${x}`] || '[]');
    const d = JSON.parse(localStorage.mds_drafts).find(y => y.draftId === x);
    return { first: pool[0]?.name, taken: d.draftedPlayers.map(n => pool.find(p => p.id === n)?.name) };
}, id);

test.describe('Drafts added by their ID (F70)', () => {
    test('each keeps its own rankings, and a pasted ID brings back the one it had', async ({ page }) => {
        const { state, picks } = await start(page);
        await load(page, RANKINGS_CSV);
        await paste(page, A, 'Draft A');
        expect(await saved(page, A)).toEqual({ first: "Ja'Marr Chase", taken: ["Ja'Marr Chase"] });
        await paste(page, B, 'Draft B');
        await load(page, OTHER_CSV);
        expect((await saved(page, B)).first).toBe('Josh Allen');
        expect(await saved(page, A)).toEqual({ first: "Ja'Marr Chase", taken: ["Ja'Marr Chase"] });

        // Draft A's ID again, with Draft B's list on screen.
        picks[A].push(BIJAN);
        await paste(page, A, 'Draft A');
        expect(await saved(page, A)).toEqual({ first: "Ja'Marr Chase", taken: ["Ja'Marr Chase", 'Bijan Robinson'] });
        expect((await saved(page, B)).first).toBe('Josh Allen');
        await expectClean(page, state);
    });

    test('one added before this got no copy: it gets one when you open another draft', async ({ page }) => {
        const { state } = await start(page);
        await load(page, RANKINGS_CSV);
        await paste(page, A, 'Draft A');
        await page.evaluate((id) => localStorage.removeItem(`mds_players_${id}`), A);
        await page.reload();
        await page.locator('#draftProfileSelect').selectOption({ label: 'Main Draft' });
        await load(page, OTHER_CSV);
        await page.locator('#draftProfileSelect').selectOption({ label: 'Draft A' });
        await expect(page.locator('#draftProfileLabel')).toHaveText('Draft A');
        expect(await saved(page, A)).toEqual({ first: "Ja'Marr Chase", taken: ["Ja'Marr Chase"] });
        await expectClean(page, state);
    });

    test("says so when its copy of the rankings doesn't fit in the browser's storage", async ({ page }) => {
        await start(page);
        await load(page, RANKINGS_CSV);
        // Room for the draft, and not for another list.
        await page.evaluate(() => {
            let filler = '';
            for (let step = 1 << 22; step >= 1; step >>= 1) {
                try { while (true) { localStorage.setItem('zz_filler', filler + 'x'.repeat(step)); filler += 'x'.repeat(step); } } catch { /* a smaller step */ }
            }
            localStorage.setItem('zz_filler', filler.slice(Math.floor(localStorage.mds_players.length * 0.6)));
        });
        await paste(page, A, 'Draft A');
        await expect(page.locator('.toast-message').filter({ hasText: 'this draft has no copy of your rankings' })).toBeVisible();
        expect(await page.evaluate((id) => [localStorage.getItem(`mds_players_${id}`), JSON.parse(localStorage.mds_drafts).some(d => d.draftId === id)], A)).toEqual([null, true]);
    });
});
