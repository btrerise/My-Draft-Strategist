// The type scale on screen (improvements M7, M8): on every tab of the three pages no text is under 11px, and with
// larger text, up to twice its size (WCAG 1.4.4), a phone's page still doesn't scroll sideways.
// tests/unit/typeScale.test.mjs checks the stylesheets.
import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { openApp, seedMds, seedMls, loadMlsRankings, showTab, showTScoreTab, stubInSeasonSheets, useSiteFont, callApp, FIXTURE_LEAGUE_ID, MDS_TABS, MLS_TABS, TSCORE_TABS } from './helpers.mjs';

const PAGES = [
    { name: 'Draft Strategist', path: '/', tabs: MDS_TABS, show: showTab },
    { name: 'Lineup Strategist', path: '/lineup/', tabs: MLS_TABS, show: showTab },
    { name: 'T-Score', path: '/t-score/', tabs: TSCORE_TABS, show: showTScoreTab },
];

/** How many px wider than a window of this width the page is, with its text at `size`%. */
async function overflowAt(page, size, width, height = 812) {
    await page.setViewportSize({ width, height });
    return page.evaluate(async (pct) => {
        document.documentElement.style.fontSize = `${pct}%`;
        await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
        return document.documentElement.scrollWidth - document.documentElement.clientWidth;
    }, size);
}

for (const { name, path, tabs, show } of PAGES) {
    const open = async (page) => {
        await openApp(page, path, { setupFolds: 'default', beforeGoto: path === '/t-score/' ? (p) => stubInSeasonSheets(p) : undefined });
        if (path === '/') await seedMds(page);
        if (path === '/lineup/') { await seedMls(page); await loadMlsRankings(page); }
    };

    test(`${name}: no text under 11px`, async ({ page }) => {
        await open(page);
        for (const tab of tabs) {
            await show(page, tab);
            const small = await page.evaluate(() => [...document.querySelectorAll('body *')]
                .filter(e => !e.closest('svg') && e.checkVisibility() && [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim()))
                .filter(e => parseFloat(getComputedStyle(e).fontSize) < 10.99)
                .map(e => `${e.className}: ${e.textContent.trim().slice(0, 30)} (${getComputedStyle(e).fontSize})`));
            expect(small, tab).toEqual([]);
        }
    });

    test(`${name}: with larger text a phone's page doesn't scroll sideways`, async ({ page }) => {
        await page.setViewportSize({ width: 375, height: 812 });
        await open(page);
        // Off the player rows, where seeding left it (improvements W17): a hovered row on the Tracker shows what sticks out of it
        // (css/mds.css, content-visibility), and in Safari's engine the hover moves on only some time after the row has.
        await page.mouse.move(0, 0);
        for (const tab of tabs) {
            await show(page, tab);
            for (const [size, width] of [[110, 375], [125, 375], [130, 375], [150, 375], [200, 375], [110, 320], [150, 320], [200, 320]]) {
                expect(await overflowAt(page, size, width), `${tab}, ${width}px at ${size}%`).toBeLessThanOrEqual(0);
            }
            // With every section on the tab open (improvements F73): folded ones hid more that was too wide.
            await page.evaluate(() => {
                for (const d of document.querySelectorAll('details')) d.open = true;
                for (const b of document.querySelectorAll('[data-action="toggleSetupFold"][aria-expanded="false"]')) b.click();
            });
            for (const [size, width] of [[150, 320], [200, 320]]) {
                expect(await overflowAt(page, size, width), `${tab} opened, ${width}px at ${size}%`).toBeLessThanOrEqual(0);
            }
        }
    });
}

// In the site's own font: in Safari's engine on CI the stand-in one is wider, and a row's buttons are 11px too wide at 200%.
// The tests' league is a redraft one; these are for what only a dynasty league shows (improvements F75).
async function openDynasty(page, tab, type = 2) {
    await openApp(page, '/lineup/', {
        setupFolds: 'default',
        beforeGoto: (p) => p.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE_ID}$`), async (r) => {
            const league = JSON.parse(readFileSync(new URL('./fixtures/sleeper/league.json', import.meta.url), 'utf8'));
            await r.fulfill({ json: { ...league, settings: { ...league.settings, type } } });
        }),
    });
    await seedMls(page);
    await loadMlsRankings(page);
    await showTab(page, tab);
    await useSiteFont(page); // the fallback font is wider in Safari's engine
}

test("Lineup Strategist: with larger text a dynasty league's Scout tab doesn't scroll sideways on a phone", async ({ page }) => {
    await openDynasty(page, 'scout');
    await expect(page.locator('#tradeGetPickRow')).toBeVisible(); // the draft pick menus, wider than the rest
    for (const width of [320, 360, 375, 390]) for (const size of [100, 130, 150, 175, 200]) {
        expect(await overflowAt(page, size, width), `${width}px at ${size}%`).toBeLessThanOrEqual(0);
    }
});

test("Lineup Strategist: with larger text a dynasty league's Power Rankings fits its card", async ({ page }) => {
    await openDynasty(page, 'roster');
    await expect(page.locator('.mls-power-table th').last()).toHaveText('Future');
    for (const width of [320, 360, 375, 390, 412, 600, 840, 1280]) for (const size of [100, 110, 120, 130, 140, 150, 175, 200]) {
        const at = `${width}px at ${size}%`;
        const over = await overflowAt(page, size, width);
        if (width < 600) expect(over, at).toBeLessThanOrEqual(0); // wider, the page's header has its own limits
        const { wide, alone } = await page.evaluate(() => {
            const wrap = document.querySelector('.mls-power-table-wrap');
            const cells = [...wrap.querySelectorAll('tbody tr')[0].cells];
            const top = (c) => Math.round(c.querySelector('.mls-power-owner, .mls-dotted-underline').getBoundingClientRect().top);
            // Future is on the ranks' line or beside the manager, never on a line of its own under Start.
            // By the cells' own edges, in fractions: scrollWidth rounds a table that fits up to 1px over in Safari's engine.
            const right = Math.max(...[...wrap.querySelectorAll('th, td')].map(c => c.getBoundingClientRect().right));
            return { wide: right - wrap.getBoundingClientRect().right, alone: top(cells.at(-1)) > top(cells[1]) + 1 };
        });
        expect(wide, `the table, ${at}`).toBeLessThan(1);
        expect(alone, `Future under the other ranks, ${at}`).toBe(false);
    }
});

for (const [kind, type] of [['dynasty', 2], ['redraft', 0]]) test(`Lineup Strategist: a ${kind} trade's ranks fit their card, one per line where they don't`, async ({ page }) => {
    await openDynasty(page, 'scout', type);
    await callApp(page, 'setTradePlayers', 'get', ['Bijan Robinson', 'Jahmyr Gibbs']);
    await callApp(page, 'setTradePlayers', 'give', ["Ja'Marr Chase", 'Justin Jefferson']);
    await page.locator('[data-action="runScout"][data-scout-type="trade"]').click();
    await expect(page.locator('.mls-trade-impact-table')).toHaveCount(2);
    await expect(page.locator('.mls-trade-impact-table').first().locator('th').last()).toHaveText(type === 2 ? 'Future' : 'TE');
    // The widest a 12-team league gets (the tests' league has two teams), and a long name for the partner.
    await expect(page.locator('.mls-trade-impact-table.is-short')).toHaveCount(2); // two teams, so single digits
    for (const rank of ['9\u21928', '10\u219212']) {
        await page.evaluate((rank) => {
            document.querySelector('.mls-trade-impact-partner').open = true;
            document.querySelectorAll('.mls-trade-impact-table .mls-dotted-underline').forEach(e => { e.textContent = rank; });
            document.querySelectorAll('.mls-trade-impact-table').forEach(t => t.classList.toggle('is-short', rank.length === 3));
            document.querySelectorAll('.mls-trade-impact-table .mls-power-owner')[1].textContent = 'A Very Long Team Name Indeed';
        }, rank);
        for (const width of [320, 360, 375, 412, 480, 600, 840, 1280, 1600]) for (const size of [100, 110, 120, 130, 150, 175, 200]) {
            const at = `${rank}, ${width}px at ${size}%`;
            await overflowAt(page, size, width);
            const tables = await page.evaluate(() => [...document.querySelectorAll('.mls-trade-impact-table')].map(table => {
                const box = (e) => e.getBoundingClientRect(), mid = (b) => (b.top + b.bottom) / 2;
                const ranks = [...table.querySelectorAll('.mls-dotted-underline')].map(box), heads = [...table.querySelectorAll('th')].slice(1).map(box);
                const list = ranks[1].top > ranks[0].top + 1;
                return {
                    over: Math.max(...[...table.querySelectorAll('th, td')].map(c => box(c).right)) - box(table.parentElement).right,
                    list,
                    // On one line the ranks keep apart; in the list each is level with its heading, on a line of its own.
                    bad: ranks.some((r, i) => (list ? Math.abs(mid(r) - mid(heads[i])) > 3 || (i && r.top < ranks[i - 1].bottom) : i && (r.top !== ranks[0].top || r.left - ranks[i - 1].right < 1.5))),
                };
            }));
            for (const t of tables) {
                expect(t.over, `the table, ${at}`).toBeLessThan(1);
                expect(t.bad, `ranks that touch or stray, ${at}`).toBe(false);
            }
            expect(tables[0].list, `both teams alike, ${at}`).toBe(tables[1].list);
            if (width < (type === 2 ? 450 : 361)) expect(tables[0].list, `one per line, ${at}`).toBe(true);
            if ((width >= 1280 || (type === 0 && width === 375)) && size === 100) expect(tables[0].list, `one line, ${at}`).toBe(false);
        }
    }
    // An ordinary name isn't cut on a computer while the ranks leave it room.
    await overflowAt(page, 100, 1280);
    expect(await page.evaluate(() => {
        const table = document.querySelectorAll('.mls-trade-impact-table')[1], name = table.querySelector('.mls-power-owner');
        table.classList.add('is-short');
        table.querySelectorAll('.mls-dotted-underline').forEach(e => { e.textContent = '9\u21928'; });
        name.textContent = 'SleeperUser2024';
        return name.scrollWidth - name.clientWidth;
    })).toBeLessThanOrEqual(0);
    // A line of the list opens its room just under it, inside the card.
    await overflowAt(page, 100, 320);
    const line = page.locator('.mls-trade-impact-table').first().locator('td').nth(3);
    await line.scrollIntoViewIfNeeded();
    await line.locator('.tooltip-container').hover();
    const tip = line.locator('.mls-power-tooltip');
    await expect(tip).toBeVisible();
    const [a, b, card] = [await line.boundingBox(), await tip.boundingBox(), await page.locator('.mls-trade-impact').boundingBox()];
    expect(Math.min(Math.abs(b.y - (a.y + a.height)), Math.abs(b.y + b.height - a.y))).toBeLessThan(12);
    expect(b.x).toBeGreaterThanOrEqual(card.x);
    expect(b.x + b.width).toBeLessThanOrEqual(card.x + card.width);
});

test("A Tracker row you're on fits a phone with larger text", async ({ page }) => {
    await openApp(page, '/', { setupFolds: 'default' });
    await seedMds(page);
    await useSiteFont(page);
    const row = page.locator('#playerPool .player-card').first();
    for (const size of [150, 200]) {
        await overflowAt(page, size, 320);
        await row.hover();
        await expect(row).toHaveCSS('content-visibility', 'visible');
        expect(await overflowAt(page, size, 320), `320px at ${size}%`).toBeLessThanOrEqual(0);
    }
});

test("The Tracker's top row fits a phone with its longest badges", async ({ page }) => {
    await openApp(page, '/', { setupFolds: 'default' });
    await seedMds(page);
    await showTab(page, 'tracker');
    for (const badge of ['Pick: 12.12', 'Draft complete']) {
        await page.locator('#pickTracker').evaluate((el, text) => { el.textContent = text; }, badge);
        for (const width of [320, 344, 360, 375, 390, 412]) {
            for (const size of [100, 110, 125, 150]) {
                expect(await overflowAt(page, size, width), `${badge}, ${width}px at ${size}%`).toBeLessThanOrEqual(0);
            }
        }
    }
});

for (const { name, path } of PAGES.slice(0, 2)) test(`${name}: with larger text the bottom bar's names don't run into each other`, async ({ page }) => {
    await openApp(page, path, { setupFolds: 'default' });
    for (const width of [320, 375, 412, 600, 720]) {
        for (const size of [125, 150, 200]) {
            await overflowAt(page, size, width);
            const gaps = await page.evaluate(() => {
                const boxes = [...document.querySelectorAll('.nav-bar .nav-btn')].filter(b => b.checkVisibility()).map(b => {
                    const range = document.createRange();
                    range.selectNodeContents(b);
                    return range.getBoundingClientRect();
                });
                return boxes.map((b, i) => (i ? b.left - boxes[i - 1].right : b.left));
            });
            expect(Math.min(...gaps), `${width}px at ${size}%`).toBeGreaterThanOrEqual(0);
        }
    }
});

test("Lineup Strategist: with larger text on a phone no word breaks in the weekly rankings line or the lineup settings", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 812 });
    await openApp(page, '/lineup/', { setupFolds: 'default' });
    await seedMls(page);
    await loadMlsRankings(page);
    // A word whose range covers two lines was broken.
    const broken = (selector) => page.evaluate((sel) => {
        const out = [];
        for (const el of document.querySelectorAll(sel)) {
            const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
            for (let n = walk.nextNode(); n; n = walk.nextNode()) {
                for (const m of n.data.matchAll(/[A-Za-z]+/g)) {
                    const range = document.createRange();
                    range.setStart(n, m.index);
                    range.setEnd(n, m.index + m[0].length);
                    if (new Set([...range.getClientRects()].map(r => Math.round(r.top))).size > 1) out.push(m[0]);
                }
            }
        }
        return { found: document.querySelectorAll(sel).length, out };
    }, selector);
    const check = async (selector) => {
        for (const width of [320, 344, 360, 375, 390, 412]) {
            for (const size of [125, 150, 175, 200]) {
                await overflowAt(page, size, width);
                expect(await broken(selector), `${width}px at ${size}%`).toEqual({ found: 1, out: [] });
            }
        }
    };
    await showTab(page, 'setup');
    await check('.mls-weekly-text');
    await showTab(page, 'lineup');
    await page.evaluate(() => { document.getElementById('lineupSettings').open = true; });
    await check('label[for="flexKickoffOptimizationToggle"]');
});

for (const { name, path, tabs, show } of PAGES.slice(0, 2)) test(`${name}: at normal text size every switch is beside its words on a phone`, async ({ page, browserName }) => {
    await openApp(page, path, { setupFolds: 'default' });
    if (path === '/') await seedMds(page);
    else {
        await seedMls(page);
        await loadMlsRankings(page);
        await showTab(page, 'roster'); // the SoS card's switch comes with its first file
        await page.setInputFiles('#sosFileInput', { name: 'sos.csv', mimeType: 'text/csv', buffer: Buffer.from('Team,QB,RB,WR,TE\nBUF,1,2,3,4\nCIN,30,29,28,27\n') });
        await expect(page.locator('#sosReversedToggle')).toBeAttached();
    }
    let seen = 0;
    for (const tab of tabs) {
        await show(page, tab);
        await page.evaluate(() => { for (const d of document.querySelectorAll('details')) d.open = true; });
        // Not 320px in Safari's engine: "premium" in Linux's stand-in font is wider there than half that screen has room for.
        for (const width of browserName === 'webkit' ? [344, 360, 375, 390, 412] : [320, 344, 360, 375, 390, 412]) {
            await overflowAt(page, 100, width);
            const rows = await page.evaluate(() => [...document.querySelectorAll('.toggle-row')].map(row => {
                const words = row.querySelector('.toggle-title'), control = row.querySelector('.toggle-switch, .btn');
                if (!words || !control?.checkVisibility()) return null;
                return { text: words.textContent.trim(), below: control.getBoundingClientRect().top >= (row.querySelector('.toggle-info') || words).getBoundingClientRect().bottom };
            }).filter(Boolean));
            seen += rows.length;
            expect(rows.filter(r => r.below).map(r => r.text), `${tab}, ${width}px`).toEqual([]);
        }
    }
    expect(seen).toBeGreaterThan(0);
});

// The header from 600px up (improvements F77): the picker kept its full width, so the header's cup stuck out of the window.
for (const { name, path, show } of PAGES) test(`${name}: with larger text the header fits a tablet's or computer's window`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === 'phone', 'sets its own window size');
    await openApp(page, path, { beforeGoto: path === '/t-score/' ? (p) => stubInSeasonSheets(p) : undefined });
    if (path === '/') await seedMds(page);
    if (path === '/lineup/') { await seedMls(page); await show(page, 'roster'); }
    // As it opens, then with a long name in the picker and the header's other states: Live Sync stalled, All leagues.
    for (const full of [false, true]) {
        for (const width of [600, 700, 839, 840, 960, 1100, 1280]) for (const size of [100, 125, 150, 175, 200]) {
            await page.setViewportSize({ width, height: 900 });
            await page.evaluate(([isFull, wide]) => {
                const label = document.querySelector('.header-picker-label');
                if (!isFull || !label) return;
                document.querySelector('.header-picker select').selectedOptions[0].textContent = label.textContent = 'A long league or draft name that ends in dots';
                const all = document.getElementById('allLeaguesBtn');
                if (all) { all.hidden = !wide; return; }
                document.getElementById('syncIconWrap').style.display = 'none';
                document.getElementById('liveIconWrap').style.display = '';
                document.getElementById('liveStatusLabel').textContent = 'LIVE · stalled';
                document.getElementById('liveStatusStamp').textContent = 'Last pick sync: 12:45 PM';
            }, [full, width >= 840]);
            const at = `${width}px at ${size}%${full ? ', full header' : ''}`;
            expect(await overflowAt(page, size, width, 900), at).toBeLessThanOrEqual(0);
            const picker = page.locator('.header-picker');
            // Room for the arrow and the start of the name (it went to nothing while the app's name stayed).
            if (await picker.count() && width >= 840) expect((await picker.boundingBox()).width, `${at}: the picker`).toBeGreaterThan(90);
            // At normal text size the app's name stays.
            if (size === 100) await expect(page.locator('.header .logo-text')).toBeVisible();
        }
    }
});

for (const { name, path } of PAGES.slice(0, 2)) test(`${name}: with larger text a cut-off name in the header stays clear of the menu's arrow`, async ({ page }) => {
    await openApp(page, path);
    if (path === '/') await seedMds(page); else await seedMls(page);
    for (const size of [100, 125, 150, 200]) {
        await overflowAt(page, size, page.viewportSize().width);
        const gap = await page.evaluate(() => {
            const select = document.querySelector('.header-picker select'), css = getComputedStyle(select);
            // The arrow: background-position "right <offset>", background-size its width.
            const arrowLeft = select.getBoundingClientRect().right - parseFloat(css.borderRightWidth)
                - parseFloat(css.backgroundPositionX.match(/([\d.]+)px/)[1]) - parseFloat(css.backgroundSize);
            return arrowLeft - document.querySelector('.header-picker-label').getBoundingClientRect().right;
        });
        expect(gap, `${size}%`).toBeGreaterThanOrEqual(2);
    }
});
