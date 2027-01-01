// Words are readable on all three pages (improvements M6): 4.5:1 against what's behind them, 3:1 for large text (WCAG AA,
// Material 3's rule too). axe-core reads the colors off every tab with the fixture data, folds open; the Guides' badge
// legends draw every badge, so most states that the fixtures don't reach are covered there.
//
// What axe can't work out isn't a failure here: text on a gradient, text over another element, and single characters. The
// position buttons are dimmed with a CSS filter, which axe doesn't account for, so they have their own check below.
import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import {
    callApp, openApp, showTab, showTScoreTab, seedMds, seedMls, loadMlsRankings, transitionsDone, stubInSeasonSheets,
    MDS_TABS, MLS_TABS, TSCORE_TABS,
} from './helpers.mjs';

const AXE = readFileSync(new URL('./node_modules/axe-core/axe.min.js', import.meta.url), 'utf8');

// Text that may stay under the line: [selector, why]. Ask the owner before adding one.
const ALLOW = [];

async function lowContrast(page, where) {
    await transitionsDone(page);
    await page.mouse.move(0, 0);
    await page.evaluate(() => document.querySelectorAll('details:not([open])').forEach(d => { d.open = true; }));
    // A toast can start to leave while axe reads the page: it's there or gone, never half faded.
    await page.addStyleTag({ content: '.mds-toast { transition: none !important; }' });
    // A color or a fade still on its way would be read half done.
    await page.evaluate(() => Promise.all(document.getAnimations()
        .filter(a => !a.effect.target?.closest('.tab-content:not(.active)')) // in a hidden tab they wait for it to show (S43)
        .filter(a => a.effect.getComputedTiming().endTime !== Infinity).map(a => a.finished.catch(() => {}))));
    if (!await page.evaluate(() => !!window.axe)) await page.evaluate(`${AXE};0`);
    const found = await page.evaluate(async (allow) => {
        const { violations } = await window.axe.run(document, { runOnly: ['color-contrast'], resultTypes: ['violations'] });
        return violations.flatMap(v => v.nodes)
            .filter(n => !allow.some(sel => document.querySelector(n.target[0])?.closest(sel)))
            .map(n => {
                const d = n.any[0].data;
                return `${d.contrastRatio}:1 (needs ${d.expectedContrastRatio}) ${d.fgColor} on ${d.bgColor}: ${n.html.slice(0, 120)}`;
            });
    }, ALLOW.map(([sel]) => sel));
    return found.map(f => `${where}: ${f}`);
}

// axe doesn't look at placeholders.
test('an empty field\'s hint is readable', async ({ page }) => {
    await openApp(page, '/t-score/', { beforeGoto: (p) => stubInSeasonSheets(p) });
    const color = await page.locator('#inSeasonSearch').evaluate(el => getComputedStyle(el, '::placeholder').color);
    expect(color).toBe('rgb(139, 148, 163)'); // 6:1 on the card
});

test('the check itself sees dim text', async ({ page }) => {
    await openApp(page, '/t-score/', { beforeGoto: (p) => stubInSeasonSheets(p) });
    await page.addStyleTag({ content: '.label-elite { color: #a855f7 !important; }' });
    expect((await lowContrast(page, 'In-Season')).join('\n')).toContain('label-elite');
});

for (const theme of ['dark', 'light']) { // the light theme: improvements M19
    test(`${theme}: Draft Strategist: every tab`, async ({ page }) => {
        test.slow();
        const found = [];
        await openApp(page, '/', { theme });
        for (const tab of MDS_TABS) { await showTab(page, tab); found.push(...await lowContrast(page, `empty ${tab}`)); }
        await showTab(page, 'setup');
        await seedMds(page);
        for (const tab of MDS_TABS) { await showTab(page, tab); found.push(...await lowContrast(page, `mid-draft ${tab}`)); }
        expect(found).toEqual([]);
    });

    // Two tests, so each takes about half as long (improvements W17): one took up to 27 s in Safari's engine on CI.
    const MLS_HALVES = [MLS_TABS.slice(0, 3), MLS_TABS.slice(3)];
    // Rows that no longer count are faded; the fixtures have none, so these get the classes.
    const FADED = {
        lineup: ['#optimalLineupContainer .lineup-slot', 'dont-start'],
        scoreboard: ['.mls-root-row', 'is-settled'],
    };
    for (const tabs of MLS_HALVES) test(`${theme}: Lineup Strategist: ${tabs.join(', ')}`, async ({ page }) => {
        test.slow();
        const found = [];
        await openApp(page, '/lineup/', { theme });
        if (tabs.includes('setup')) found.push(...await lowContrast(page, 'empty setup'));
        await seedMls(page);
        await loadMlsRankings(page);
        if (tabs.includes('scout')) {
            await showTab(page, 'scout');
            await callApp(page, 'setTradePlayers', 'get', ['Bijan Robinson']);
            await callApp(page, 'setTradePlayers', 'give', ['Derrick Henry']);
            await page.locator('[data-action="runScout"][data-scout-type="trade"]').click();
            await expect(page.locator('#exportTradeBtn')).toBeVisible();
        }
        for (const tab of tabs) {
            await showTab(page, tab);
            found.push(...await lowContrast(page, tab));
            if (!FADED[tab]) continue;
            const [sel, cls] = FADED[tab];
            expect(await page.locator(sel).evaluateAll((els, c) => { els.forEach(e => e.classList.add(c)); return els.length; }, cls), sel).toBeGreaterThan(0);
            found.push(...await lowContrast(page, `${tab}, faded rows`));
        }
        expect(found).toEqual([]);
    });

    test(`${theme}: T-Score: every tab`, async ({ page }) => {
        const found = [];
        await openApp(page, '/t-score/', { theme, beforeGoto: (p) => stubInSeasonSheets(p) });
        for (const tab of TSCORE_TABS) { await showTScoreTab(page, tab); found.push(...await lowContrast(page, tab)); }
        expect(found).toEqual([]);
    });
}

// With one position picked the others are dimmed (opacity and grayscale), but they're still buttons to read and tap.
for (const theme of ['dark', 'light']) test(`${theme}: the position buttons that are dimmed stay readable`, async ({ page }) => {
    await openApp(page, '/', { theme });
    await seedMds(page);
    await page.locator('#trackerTab .pos-filter').filter({ hasText: 'RB' }).first().click();
    const dimmed = page.locator('#trackerTab .pos-filter:not(.active-filter)');
    await expect(dimmed).toHaveCount(4);
    await expect.poll(() => dimmed.first().evaluate(el => getComputedStyle(el).opacity)).toBe(theme === 'light' ? '0.92' : '0.75');
    const ratios = await dimmed.evaluateAll(els => {
        const rgba = (c) => { const n = c.match(/[\d.]+/g).map(Number); return [n[0], n[1], n[2], n[3] ?? 1]; };
        const over = (top, under, a) => [0, 1, 2].map(i => top[i] * a + under[i] * (1 - a));
        const lum = (c) => { const [r, g, b] = c.map(v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
        const gray = ([r, g, b], amount) => { // the Filter Effects spec's grayscale()
            const s = 1 - amount;
            return [(0.2126 + 0.7874 * s) * r + 0.7152 * (1 - s) * g + 0.0722 * (1 - s) * b,
                0.2126 * (1 - s) * r + (0.7152 + 0.2848 * s) * g + 0.0722 * (1 - s) * b,
                0.2126 * (1 - s) * r + 0.7152 * (1 - s) * g + (0.0722 + 0.9278 * s) * b];
        };
        const page = rgba(getComputedStyle(document.body).backgroundColor);
        return els.map(el => {
            const s = getComputedStyle(el);
            const amount = Number(s.filter.match(/grayscale\(([\d.]+)\)/)[1]);
            const fill = rgba(s.backgroundColor);
            const under = over(fill, page, fill[3]);
            const [text, back] = [rgba(s.color), under].map(c => over(gray(c, amount), page, Number(s.opacity)));
            const [hi, lo] = [lum(text), lum(back)].sort((a, b) => b - a);
            return [el.textContent.trim(), (hi + 0.05) / (lo + 0.05)];
        });
    });
    for (const [name, ratio] of ratios) expect(ratio, `${name} while another position is picked`).toBeGreaterThanOrEqual(4.5);
});
