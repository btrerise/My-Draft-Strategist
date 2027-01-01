// Draft Strategist's T-Score labels come from the owner's two preseason sheets (js/mds/tscoreSheets.js, improvements F15).
// preparePage aborts them like every other outside request, so every other spec sees the bundled numbers.
import { test, expect } from '@playwright/test';
import { openApp, expectClean, seedMds, showTab } from './helpers.mjs';

const SHEET_RE = /^https:\/\/docs\.google\.com\/spreadsheets\/d\/e\/2PACX-1v(T9ckcq|QD7lel)/;
const filler = Array.from({ length: 20 }, (_, i) => `${i + 10},Filler ${String.fromCharCode(97 + i)},40,Depth Player,`).join('\n');
const sheet = (rows) => `Rank,Player,T-Score (A),Label,Classification\n${rows}\n${filler}\n`;
const WR = sheet("1,Nico Collins,77.7,Boom/Bust,Avoid");
const RB = sheet('1,Derrick Henry,66.6,Elite,Value');

/** Opens the Tracker with rankings loaded. bodies: what each sheet answers (null: unreachable). Returns the sheets asked for. */
async function open(page, { on = true, bodies = { wr: WR, rb: RB }, storage = {} } = {}) {
    const asked = [];
    const state = await openApp(page, '/', { beforeGoto: async (p) => {
        await p.route(SHEET_RE, (route) => {
            const pos = route.request().url().includes('T9ckcq') ? 'wr' : 'rb';
            asked.push(pos);
            return bodies[pos] === null ? route.abort() : route.fulfill({ status: 200, contentType: 'text/csv', body: bodies[pos] });
        });
        await p.addInitScript((s) => {
            if (sessionStorage.getItem('seeded')) return;
            sessionStorage.setItem('seeded', '1');
            Object.entries(s).forEach(([k, v]) => localStorage.setItem(k, v));
        }, { mds_tscore: String(on), ...storage });
    } });
    await seedMds(page);
    await showTab(page, 'tracker');
    return { asked, state };
}
const label = (page, name) => page.locator('.player-card').filter({ hasText: name }).first();

test('the labels are the sheets\' latest, saved for the next visit; the T-Score page keeps its own', async ({ page }) => {
    const { asked, state } = await open(page);
    await expect(label(page, 'Nico Collins')).toContainText('T-Score: 77.7 | Boom/Bust');
    await expect(label(page, 'Derrick Henry')).toContainText('T-Score: 66.6 | Elite');
    expect(asked.sort()).toEqual(['rb', 'wr']);
    const saved = await page.evaluate(() => ({ ...localStorage }));
    expect(JSON.parse(saved.tscore_cache).nicocollins).toEqual({ s: 77.7, l: 'Boom/Bust', c: 'label-boom' });
    expect(Number(saved.tscore_cache_fetched_at)).toBeGreaterThan(0);

    // The T-Score page's tables are titled by season, so they stay as released.
    await page.goto('/t-score/#top50Tab');
    await expect(page.locator('#top50WrBody tr').first()).toContainText('Puka Nacua');
    expect(await page.evaluate(() => localStorage.getItem('tscore_page_cache'))).toBe(null);

    // The next visit, within 12 hours, asks for nothing and still has them; a reload asks again.
    asked.length = 0;
    await page.goto('/#tracker');
    await expect(label(page, 'Nico Collins')).toContainText('T-Score: 77.7');
    expect(asked).toEqual([]);
    await page.reload();
    await expect(label(page, 'Nico Collins')).toContainText('T-Score: 77.7');
    await expect.poll(() => asked.length).toBe(2);
    await expectClean(page, state);
});

for (const [what, bodies] of Object.entries({
    'one sheet can\'t be reached': { wr: WR, rb: null },
    'a sheet lost its Label column': { wr: WR.replace('Label', 'Tier'), rb: RB },
    'a sheet\'s labels are all formula errors': { wr: WR.replace(/Depth Player|Boom.Bust/g, '#REF!'), rb: RB },
    'a sheet is nearly empty': { wr: WR.split('\n').slice(0, 3).join('\n'), rb: RB },
})) test(`${what}: the last numbers stay, and nothing is said`, async ({ page }) => {
    const before = JSON.stringify({ nicocollins: { s: 55.5, l: 'Strong Starter', c: 'label-strong' } });
    const { asked } = await open(page, { bodies, storage: { tscore_cache: before } });
    await expect.poll(() => asked.length).toBe(2);
    await expect(label(page, 'Nico Collins')).toContainText('T-Score: 55.5 | Strong Starter');
    await page.waitForTimeout(300);
    await expect(label(page, 'Nico Collins')).toContainText('T-Score: 55.5');
    expect(await page.evaluate(() => [localStorage.getItem('tscore_cache'), localStorage.getItem('tscore_cache_fetched_at')])).toEqual([before, null]);
    await expect(page.locator('.toast-message').filter({ hasText: /sheet|T-Score/ })).toHaveCount(0);
});

test('with the labels off the sheets are left alone, until a player\'s card shows his T-Score', async ({ page }) => {
    const { asked } = await open(page, { on: false });
    await expect(label(page, 'Nico Collins')).toBeVisible();
    expect(asked).toEqual([]);
    await page.getByRole('button', { name: 'Nico Collins', exact: true }).first().click();
    await expect.poll(() => asked.length).toBe(2);
});
