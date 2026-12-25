// T-Score page: the preseason tables. Until improvements T3 a "Sync with most recent data" button fetched the preseason
// WR/RB sheets and saved what it drew (tscore_page_cache). The owner had the button removed: the page now never asks
// for the preseason sheets, a browser that synced before still draws its saved copy, and one that never did keeps the
// tables the page ships with. (The Refresh tests this replaces were written in refactor chunk 4B.)
import { test, expect } from '@playwright/test';
import { openApp } from './helpers.mjs';

// The preseason sheets only (the In-Season tab's sheet, 2PACX-1vRr7BzWe…, is left to preparePage's abort).
const SHEET_RE = /^https:\/\/docs\.google\.com\/spreadsheets\/(?!d\/e\/2PACX-1vRr7BzWe)/;

const BODY_IDS = ['top50WrBody', 'top50RbBody', 'valuesWrBody', 'valuesRbBody', 'sleepersWrBody', 'sleepersRbBody', 'avoidsWrBody', 'avoidsRbBody'];

async function bodies(page) {
    return page.evaluate((ids) => Object.fromEntries(ids.map(id => [id, document.getElementById(id).innerHTML])), BODY_IDS);
}

// A row as js/tscore/main.js draws it: the rank and Label for wide windows, the short name and its line, the
// label's first word in it, for phones (improvements T4).
const row = (rank, pos, name, short, label, cells) => `<tr><td class="tscore-wide-only">${rank}</td><td><strong class="tscore-name-full">${name}</strong><strong class="tscore-name-short" aria-hidden="true">${short}</strong><span class="tscore-name-sub">${pos}${rank} · ${label.replace(/ (Starter)</, ' <span class="sr-only">$1</span><')}</span></td><td class="tscore-wide-only">${label}</td>${cells.map(c => `<td>${c}</td>`).join('')}</tr>`;

// What the Sync button saved, in its shape (the players of the old Refresh test).
const player = (o) => ({ cleanName: '', adp: '', expScore: '', diff: '', stat1: '', stat2: '', stat3: '', ...o });
const PAGE_CACHE = {
    wr: [
        player({ rank: 2, name: "Ja'Marr Chase", score: 91.5, label: 'Elite', cssClass: 'label-elite', adp: '3.2', expScore: '80.1', diff: '11.4', classification: 'Value', stat1: '98.1', stat2: '4.9', stat3: '22' }),
        player({ rank: 1, name: 'Puka <b>Nacua</b>', score: 95.25, label: 'High-End Starter', cssClass: 'label-high', adp: '5', expScore: '96', diff: '-0.75', classification: 'Avoid', stat1: '101.3', stat2: '5.2', stat3: '19' }),
        player({ rank: 3, name: 'Test Sleeper', score: 60, label: 'Mystery Label', cssClass: 'label-depth', diff: 'n/a', classification: 'Sleeper', stat1: '40', stat2: '2.1' }),
    ],
    rb: [
        player({ rank: 1, name: 'Bijan Robinson', score: 88.8, label: 'Strong Starter', cssClass: 'label-strong', classification: 'Value', stat1: '120.4', stat2: '6.1' }),
    ],
};

function watchSheets(page) {
    const requested = [];
    return page.route(SHEET_RE, (route) => { requested.push(route.request().url()); return route.abort(); }).then(() => requested);
}

test('a copy saved by the old Sync button still draws, and no preseason sheet is fetched', async ({ page }) => {
    let requested;
    await openApp(page, '/t-score/', {
        beforeGoto: async (p) => {
            requested = await watchSheets(p);
            await p.addInitScript((cache) => localStorage.setItem('tscore_page_cache', cache), JSON.stringify(PAGE_CACHE));
        },
    });
    const after = await bodies(page);
    // Top 50 sorted by rank; the name is escaped.
    const elite = '<span class="label-elite">Elite</span>', high = '<span class="label-high">High-End Starter</span>', mystery = '<span class="label-depth">Mystery Label</span>';
    const chase = [2, 'WR', "Ja'Marr Chase", 'J. Chase', elite], sleeper = [3, 'WR', 'Test Sleeper', 'T. Sleeper', mystery];
    expect(after.top50WrBody).toBe(
        row(1, 'WR', 'Puka &lt;b&gt;Nacua&lt;/b&gt;', 'P. &lt;b&gt;Nacua&lt;/b&gt;', high, ['95.25', '101.3', '5.2', '19']) +
        row(...chase, ['91.50', '98.1', '4.9', '22']) +
        row(...sleeper, ['60.00', '40', '2.1', '']));
    expect(after.valuesWrBody).toBe(row(...chase, ['91.50', '80.1', '<span class="val-badge val-fire">+11.40</span>', '3.2', '98.1', '4.9', '22']));
    expect(after.sleepersWrBody).toBe(row(...sleeper, ['60.00', '', '<span class="val-badge val-warn">n/a</span>', '', '40', '2.1', '']));
    expect(after.avoidsWrBody).toContain('<span class="val-badge val-warn">-0.75</span>');
    expect(after.top50RbBody).toBe(row(1, 'RB', 'Bijan Robinson', 'B. Robinson', '<span class="label-strong">Strong Starter</span>', ['88.80', '120.4', '6.1']));
    expect(after.sleepersRbBody).toBe('');
    expect(requested).toEqual([]);
});

test('with no saved copy the tables the page ships with stay, and nothing is fetched or saved', async ({ page }) => {
    let requested;
    await openApp(page, '/t-score/', { beforeGoto: async (p) => { requested = await watchSheets(p); } });
    const shipped = await bodies(page);
    for (const id of BODY_IDS.filter(id => !id.startsWith('sleepersRb'))) expect(shipped[id], id).toContain('<tr>');
    expect(requested).toEqual([]);
    expect(await page.evaluate(() => Object.keys(localStorage).filter(k => /^tscore_(page_)?cache/.test(k)))).toEqual([]);
});
