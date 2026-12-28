// T-Score's tables: sort by any column, the In-Season filters, "How it's projected" as a sheet, and the preseason tables'
// phone layout (improvements T4). Data: tests/fixtures/tscore-inseason/ (22 WRs, 14 RBs, 10 TEs) and the page's own
// preseason tables.
import { test, expect } from '@playwright/test';
import { openApp, stubInSeasonSheets, inSeasonFixture, showTScoreTab, useSiteFont, expectClean, MOTION } from './helpers.mjs';

// With Reduce Motion Chrome logs a harmless "ResizeObserver loop" notice here, which the tests count as an error.
test.use(MOTION);

test.use({ timezoneId: 'UTC', locale: 'en-US' });
const isPhone = () => test.info().project.name === 'phone';

const rows = (page) => page.locator('#inSeasonBody tr');
const names = (page, body = '#inSeasonBody') => page.locator(`${body} .tscore-name-full`).allTextContents();
const header = (page, key, table = '#inSeasonTableWrap') => page.locator(`${table} th:visible [data-sort="${key}"]`);
const sortOf = (page, table = '#inSeasonTableWrap') => page.locator(`${table} th[aria-sort]:visible`).evaluateAll(ths =>
    ths.map(th => `${th.querySelector('[data-sort]').dataset.sort} ${th.getAttribute('aria-sort')}`));

async function open(page, path = '/t-score/', bodies = {}) {
    const state = await openApp(page, path, { beforeGoto: (p) => stubInSeasonSheets(p, bodies) });
    await expect(rows(page)).not.toHaveCount(0);
    return state;
}

test('a header sorts high to low, a second tap reverses it, and the sort stays through a change of position', async ({ page }) => {
    const state = await open(page);
    expect(await sortOf(page)).toEqual(['rosPpg descending']);
    expect((await names(page)).slice(0, 2)).toEqual(['Puka Nacua', 'Jaxon Smith-Njigba']);

    await header(page, 'fpoe').click();
    expect(await sortOf(page)).toEqual(['fpoe descending']);
    await expect(header(page, 'fpoe').locator('.tscore-sort-arrow')).toBeVisible();
    await expect(header(page, 'rosPpg').locator('.tscore-sort-arrow')).toBeHidden();
    // +3.00, then two at +2.00 in rank order.
    expect((await names(page)).slice(0, 3)).toEqual(['DeVonta Smith', "Ja'Marr Chase", 'Jakobi Meyers']);

    await header(page, 'fpoe').click();
    expect(await sortOf(page)).toEqual(['fpoe ascending']);
    const fpoe = await page.locator('#inSeasonBody tr td:nth-child(8)').allTextContents();
    const nums = fpoe.map(t => parseFloat(t.replace('−', '-')));
    expect(nums).toEqual([...nums].sort((a, b) => a - b));
    expect(nums[0]).toBeLessThan(0);

    await page.locator('#inSeasonTab .pos-toggle-btn[data-pos="te"]').click();
    await expect(rows(page)).toHaveCount(10);
    expect(await sortOf(page)).toEqual(['fpoe ascending']);
    await expectClean(page, state);
});

test('names go A to Z first, labels by tier, Buys before Sells with the blanks last both ways', async ({ page }) => {
    await open(page);
    await header(page, 'name').click();
    const all = await names(page);
    expect(await sortOf(page)).toEqual(['name ascending']);
    expect(all).toEqual([...all].sort((a, b) => a.localeCompare(b, 'en')));

    await header(page, 'label').click();
    const labels = await page.locator('#inSeasonBody tr td:nth-child(3)').allTextContents();
    expect([...new Set(labels)]).toEqual(['Elite', 'High-End Starter', 'Strong Starter', 'Quality Contributor', 'Flex Play', 'Depth Player'].filter(l => labels.includes(l)));
    await header(page, 'label').click();
    expect(await page.locator('#inSeasonBody tr td:nth-child(3)').first().textContent()).toBe('Depth Player');

    const calls = () => page.locator('#inSeasonBody tr td:nth-child(11)').allTextContents().then(l => l.filter((c, i) => c !== l[i - 1]));
    await header(page, 'buySell').click();
    expect(await calls()).toEqual(['Buy', 'Sell', '']);
    await header(page, 'buySell').click();
    expect(await calls()).toEqual(['Sell', 'Buy', '']);
});

test('sorting by keyboard: Enter on a header, focus stays on it', async ({ page }) => {
    test.skip(isPhone(), 'a keyboard');
    const state = await open(page);
    await header(page, 'fpg').focus();
    await page.keyboard.press('Enter');
    expect(await sortOf(page)).toEqual(['fpg descending']);
    await page.keyboard.press('Space');
    expect(await sortOf(page)).toEqual(['fpg ascending']);
    await expect(header(page, 'fpg')).toBeFocused();
    await expectClean(page, state);
});

test('All shows the three positions together, each with its own rank and label', async ({ page }) => {
    const state = await open(page);
    await page.locator('#inSeasonTab .pos-toggle-btn[data-pos="all"]').click();
    await expect(rows(page)).toHaveCount(46);
    const ppg = (await page.locator('#inSeasonBody tr td:nth-child(5)').allTextContents()).map(Number);
    expect(ppg).toEqual([...ppg].sort((a, b) => b - a));
    const bowers = rows(page).filter({ hasText: 'Brock Bowers' });
    await expect(bowers.locator('td').first()).toHaveText('TE1');
    await expect(bowers.locator('.tscore-name-sub')).toHaveText('TE1 · LV');
    await expect(bowers.locator('td').nth(2)).toHaveText('Elite');
    // 13.74 is Elite for a tight end (12.6), and wouldn't be for a receiver (15.9).
    await expect(rows(page).filter({ hasText: 'George Kittle' }).locator('td').nth(2)).toHaveText('Elite');
    await expect(page.locator('#inSeasonBuySellTip')).toContainText('WR 48, RB 36, TE 18');
    await expectClean(page, state);
});

test('search, team and Buy & Sell only narrow the table together', async ({ page }) => {
    const state = await open(page);
    const search = page.getByRole('searchbox', { name: 'Find a player' });
    await search.fill('aj brown');
    expect(await names(page)).toEqual(['A.J. Brown']);
    await expect(page.locator('#inSeasonCount')).toHaveText('1 of 22 players');
    await search.fill('SMITH njig');
    expect(await names(page)).toEqual(['Jaxon Smith-Njigba']);
    await search.fill('');
    await expect(rows(page)).toHaveCount(22);
    await expect(page.locator('#inSeasonCount')).toHaveText('');

    await page.locator('#inSeasonTab .pos-toggle-btn[data-pos="all"]').click();
    const team = page.getByRole('combobox', { name: 'Team' });
    await team.selectOption('LA');
    expect(await page.locator('#inSeasonBody tr td:nth-child(4)').evaluateAll(tds => [...new Set(tds.map(t => t.textContent))])).toEqual(['LA']);
    expect(await names(page)).toContain('Kyren Williams');
    const buySell = page.getByRole('button', { name: 'Buy & Sell only' });
    await buySell.click();
    for (const row of await rows(page).all()) await expect(row.locator('.tscore-chip')).toHaveCount(1);
    await expectClean(page, state);
});

test('on a phone the search and the team menu share a row', async ({ page }) => {
    test.skip(!isPhone(), 'the phone layout');
    for (const width of [320, 360, 412]) {
        await page.setViewportSize({ width, height: 780 });
        if (width === 320) await open(page);
        const search = await page.locator('#inSeasonSearch').boundingBox(), team = await page.locator('#inSeasonTeam').boundingBox();
        expect(Math.abs(search.y + search.height / 2 - team.y - team.height / 2), `${width}`).toBeLessThanOrEqual(2);
        expect(team.x + team.width, `${width}`).toBeLessThanOrEqual(width - 15);
    }
});

test('an empty result says so, offers the other positions when he is there, and clears', async ({ page }) => {
    const state = await open(page);
    const search = page.getByRole('searchbox', { name: 'Find a player' });
    await search.fill('bowers');
    await expect(rows(page)).toHaveCount(1);
    await expect(rows(page)).toContainText('No WRs match.');
    await page.getByRole('button', { name: 'Look in all positions' }).click();
    expect(await names(page)).toEqual(['Brock Bowers']);
    await expect(page.locator('#inSeasonTab .pos-toggle-btn[data-pos="all"]')).toHaveAttribute('aria-pressed', 'true');

    await search.fill('zzz');
    await expect(rows(page)).toContainText('No players match.');
    await expect(page.getByRole('button', { name: 'Look in all positions' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Buy & Sell only' }).click();
    await page.getByRole('button', { name: 'Clear filters' }).click();
    await expect(rows(page)).toHaveCount(46);
    await expect(search).toHaveValue('');
    await expect(search).toBeFocused();
    await expect(page.getByRole('button', { name: 'Buy & Sell only' })).toHaveAttribute('aria-pressed', 'false');
    await expectClean(page, state);
});

test('All with one sheet unreadable: the other positions, and a line about that one', async ({ page }) => {
    await open(page, '/t-score/', { rb: 'Player,Team\nBijan Robinson,ATL' });
    await page.locator('#inSeasonTab .pos-toggle-btn[data-pos="all"]').click();
    await expect(rows(page)).toHaveCount(32);
    await expect(page.locator('#inSeasonMessage')).toContainText('The RB sheet is missing columns');
});

test('"How it\'s projected" opens as a sheet, and closes with Escape back to its button', async ({ page }) => {
    const state = await open(page);
    const button = page.getByRole('button', { name: "How it's projected" });
    await button.focus();
    await page.keyboard.press('Enter');
    const sheet = page.getByRole('dialog', { name: 'How it’s projected' });
    await expect(sheet).toBeVisible();
    if (isPhone()) await expect.poll(() => sheet.evaluate(s => s.getBoundingClientRect().top)).toBeLessThanOrEqual(60); // full height
    // Every column the table shows is explained, since a tap on its header sorts.
    const columns = await page.locator('#inSeasonTableWrap th .table-header-tooltip [data-sort]').allTextContents();
    for (const name of new Set(columns)) await expect(sheet.locator('.tscore-inseason-terms strong').filter({ hasText: new RegExp(`^${name.replace('/S', ' / S')}:$`) })).toHaveCount(1);
    await expect(sheet.locator('.tscore-weights-table tbody tr')).toHaveCount(7);
    // Both its tables fit it, with nothing to scroll sideways to.
    expect(await sheet.locator('.data-table-wrapper').evaluateAll(ws => ws.map(w => w.scrollWidth - w.clientWidth))).toEqual([0, 0]);
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
    await expect(button).toBeFocused();
    await expect(page.locator('#inSeasonTab')).toHaveClass(/\bactive\b/);
    await expectClean(page, state);
});

test('"How it\'s projected" reopened while it slides out still has its text', async ({ page }) => {
    const state = await open(page);
    const button = page.getByRole('button', { name: "How it's projected" });
    await button.click();
    await expect(page.locator('.sheet-host.is-open')).toHaveCount(1);
    await page.evaluate(() => {
        document.querySelector('.sheet-close').click();
        document.querySelector('[data-action="openInSeasonGuide"]').click();
    });
    await expect(page.locator('.sheet-host')).toHaveCount(1); // the first one is gone
    await expect(page.locator('.sheet .tscore-weights-table tbody tr')).toHaveCount(7);
    await expectClean(page, state);
});

test('a preseason table sorts too, and "What the columns mean" lists its columns', async ({ page }) => {
    const state = await open(page, '/t-score/#valuesTab');
    const table = '#valuesTab .wr-content .data-table-wrapper';
    expect(await sortOf(page, table)).toEqual(['score descending']);
    const shipped = await names(page, '#valuesWrBody');
    await header(page, 'diff', table).click();
    const diffs = (await page.locator('#valuesWrBody .val-badge').allTextContents()).map(Number);
    expect(diffs).toEqual([...diffs].sort((a, b) => b - a));
    await header(page, 'adp', table).click(); // the earliest pick first
    expect(await sortOf(page, table)).toEqual(['adp ascending']);
    const adps = (await page.locator('#valuesWrBody tr td:nth-child(7)').allTextContents()).map(Number);
    expect(adps).toEqual([...adps].sort((a, b) => a - b));
    await header(page, 'score', table).click();
    expect(await names(page, '#valuesWrBody')).toEqual(shipped);

    await page.locator('#valuesTab').getByRole('button', { name: 'What the columns mean' }).click();
    const sheet = page.getByRole('dialog', { name: 'What the columns mean' });
    await expect(sheet.locator('li')).toHaveCount(6);
    await expect(sheet).toContainText('ADP: Average draft position');
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
    await expectClean(page, state);
});

test('every preseason table ships sorted by T-Score, its rows marked up as the builder draws them', async ({ page }) => {
    await open(page);
    const wrong = await page.evaluate(async () => {
        const { nameCellHTML } = await import('/js/tscore/table.js');
        const out = [];
        for (const body of document.querySelectorAll('.tab-content:not(#inSeasonTab) .tscore-player-table tbody')) {
            const heads = body.closest('table').tHead.rows[0].cells.length;
            const scores = [...body.rows].map(r => Number(r.cells[3].textContent));
            if (scores.some((s, i) => i && s > scores[i - 1])) out.push(`${body.id}: not by T-Score`);
            for (const r of body.rows) {
                if (r.cells.length !== heads) out.push(`${body.id}: ${r.cells.length} cells, ${heads} headers`);
                const name = r.querySelector('.tscore-name-full').textContent;
                const badge = r.cells[2].firstElementChild;
                const want = document.createElement('table');
                want.innerHTML = `<tr>${nameCellHTML({ name, rank: r.cells[0].textContent, label: badge.textContent, cls: badge.className }, body.id.endsWith('WrBody') ? 'WR' : 'RB')}</tr>`;
                if (want.querySelector('td').innerHTML !== r.cells[1].innerHTML) out.push(`${body.id}: ${name}`);
            }
        }
        return out;
    });
    expect(wrong).toEqual([]);
});

test('at 360px the preseason tables show the short name, its rank under it, and at least three numbers', async ({ page }) => {
    test.skip(!isPhone(), 'the phone layout');
    await page.setViewportSize({ width: 360, height: 780 });
    const state = await open(page);
    await useSiteFont(page);
    for (const tab of ['top50Tab', 'valuesTab', 'sleepersTab', 'avoidsTab']) {
        await showTScoreTab(page, tab);
        const wrap = page.locator(`#${tab} .wr-content .data-table-wrapper:not(details *)`);
        const first = wrap.locator('tbody tr').first();
        await expect(first.locator('.tscore-name-short')).toBeVisible();
        await expect(first.locator('.tscore-name-sub')).toHaveText(/^WR\d+ · \S/);
        await expect(first.locator('td').first()).toBeHidden();
        const whole = await first.locator('td:visible').evaluateAll(tds => tds.filter(td => td.getBoundingClientRect().right <= innerWidth + 0.5).length);
        expect(whole, tab).toBeGreaterThanOrEqual(4); // the name and three numbers
        if (tab === 'top50Tab') { // its label is under the name: its first word shows, the rest is for screen readers
            await expect(wrap.locator('.tscore-name-sub .label-high').first()).toHaveText('High-End Starter');
            expect(await wrap.evaluate(w => w.scrollWidth - w.clientWidth)).toBe(0); // the whole table fits
        }
    }
    await expectClean(page, state);
});

test('a tap on a header sorts without opening its tooltip over the rows', async ({ page }) => {
    const state = await open(page);
    const head = header(page, 'fpg');
    if (isPhone()) await head.tap(); else await head.click();
    expect(await sortOf(page)).toEqual(['fpg descending']);
    await expect(page.locator('#inSeasonTableWrap th .tooltip-text:visible')).toHaveCount(0);
    if (!isPhone()) { // the next hover shows it again
        await page.mouse.move(0, 0);
        await head.hover();
        await expect(page.locator('#inSeasonTableWrap th .tooltip-text:visible')).toHaveCount(1);
    }
    await expectClean(page, state);
});

test('a player with no number in the sorted column goes last both ways', async ({ page }) => {
    const wr = inSeasonFixture('wr').replace(/^(1,Puka Nacua,LA,22\.14),24\.80/m, '$1,');
    await open(page, '/t-score/', { wr });
    await header(page, 'fpg').click();
    expect((await names(page)).at(-1)).toBe('Puka Nacua');
    await header(page, 'fpg').click();
    expect((await names(page)).at(-1)).toBe('Puka Nacua');
});
