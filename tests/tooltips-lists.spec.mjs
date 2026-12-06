// Tooltips with a lead line and bullets, and the "More in the Guide" link (improvements F19). The budget the owner
// approved: about 40 words of prose, or a lead line plus up to four bullets. Opens no tooltip by itself except where it says so.
import { test, expect } from '@playwright/test';
import { openApp, expectClean, showTab, seedMls, seedMds, loadMlsRankings } from './helpers.mjs';

const at375 = (page) => test.info().project.name === 'phone' ? page.setViewportSize({ width: 375, height: 844 }) : null;

// Every tooltip on the current tab, as text and structure. Player-list tooltips (Power Rankings cells and the trade
// lineup tips, which are names) are left out of the word count.
const read = (page) => page.evaluate(() => [...document.querySelectorAll('.tooltip-text')].map(t => {
    const words = s => s.trim().split(/\s+/).filter(Boolean).length;
    const lis = [...t.querySelectorAll(':scope > ul > li')];
    return {
        start: t.textContent.replace(/\s+/g, ' ').trim().slice(0, 40),
        data: !!t.closest('.mls-power-tooltip') || t.classList.contains('mls-power-tooltip') || !!t.querySelector('.mls-trade-impact-about-line'),
        words: words(t.textContent),
        lead: t.querySelectorAll(':scope > .tt-lead').length,
        ulInside: t.querySelectorAll('ul').length === t.querySelectorAll(':scope > ul').length,
        stray: !!t.parentElement && [...t.parentElement.querySelectorAll(':scope > ul')].length > 0, // a list the parser pushed out
        bullets: lis.length,
        longestBullet: Math.max(0, ...lis.map(li => words(li.textContent))),
    };
}));

function check(rows, where) {
    const bad = [];
    for (const r of rows) {
        if (r.data) continue;
        if (!r.ulInside || r.stray) bad.push(`${where}: a list is outside its tooltip: ${r.start}`);
        if (r.bullets && !r.lead) bad.push(`${where}: bullets with no lead line: ${r.start}`);
        if (r.bullets > 4) bad.push(`${where}: ${r.bullets} bullets: ${r.start}`);
        if (r.longestBullet > 45) bad.push(`${where}: a ${r.longestBullet}-word bullet: ${r.start}`);
        // Prose with no list stays near 40 words (a few lines of slack for a link or a sentence of settings).
        if (!r.bullets && r.words > 60) bad.push(`${where}: ${r.words} words of prose: ${r.start}`);
    }
    return bad;
}

test.describe('Tooltip lists and budget', () => {
    test('Lineup Strategist: lists stay inside their tooltip, at most four bullets, no long paragraphs', async ({ page }) => {
        await at375(page);
        const state = await openApp(page, '/lineup/');
        await seedMls(page);
        await loadMlsRankings(page);
        const bad = [];
        for (const tab of ['setup', 'roster', 'lineup', 'scoreboard', 'scout']) {
            await showTab(page, tab);
            await page.evaluate(() => document.querySelectorAll('details').forEach(d => { d.open = true; }));
            bad.push(...check(await read(page), tab));
        }
        expect(bad).toEqual([]);
        await expectClean(page, state);
    });

    test('Draft Strategist: the Draft Recap tooltip is a lead and three bullets', async ({ page }) => {
        await at375(page);
        const state = await openApp(page, '/');
        await seedMds(page);
        const bad = [];
        for (const tab of ['tracker', 'team', 'board', 'setup', 'guide']) {
            await showTab(page, tab);
            await page.evaluate(() => document.querySelectorAll('details').forEach(d => { d.open = true; }));
            bad.push(...check(await read(page), tab));
        }
        expect(bad).toEqual([]);
        await page.evaluate(() => document.querySelectorAll('[data-tab-content], .tab-content').forEach(() => {}));
        const recap = await page.evaluate(() => { const t = [...document.querySelectorAll('.tooltip-text')].find(x => x.textContent.includes('Draft Archetype')); return t ? { lead: t.querySelectorAll(':scope > .tt-lead').length, bullets: t.querySelectorAll(':scope > ul > li').length } : null; });
        expect(recap).toEqual({ lead: 1, bullets: 3 });
        await expectClean(page, state);
    });

    test('a bulleted tooltip is one description for a screen reader', async ({ page }) => {
        await at375(page);
        const state = await openApp(page, '/lineup/');
        await seedMls(page);
        await showTab(page, 'setup');
        const icon = page.locator('#dashboardCommandCenter .card-header .tooltip-icon');
        await expect(icon).toHaveAccessibleDescription(/One card per league.*Tap a league's name to make it active.*Optimize All Lineups.*Best available/);
        await expectClean(page, state);
    });

    test('"More in the Guide" opens the Guide at its step, and the tooltip closes', async ({ page }) => {
        await at375(page);
        const state = await openApp(page, '/lineup/');
        await seedMls(page);
        await showTab(page, 'setup');
        const icon = page.locator('#dashboardCommandCenter .card-header .tooltip-icon');
        const tip = page.locator('#dashboardCommandCenter .card-header .tooltip-text');
        await icon.click();
        await expect(tip).toHaveClass(/\bmobile-visible\b/);
        const more = tip.locator('.tt-more');
        await expect(more).toBeVisible();
        await more.click();
        await expect(page.locator('#guideTab')).toHaveClass(/\bactive\b/);
        await expect(page.locator('#guideCommand')).toBeFocused();
        await expect(page.locator('#guideCommand')).toBeInViewport();
        await expect(tip).not.toHaveClass(/\bmobile-visible\b/);
        // Every link names a step that exists.
        const ids = await page.evaluate(() => [...new Set([...document.querySelectorAll('[data-action="openGuideSection"]')].map(b => b.dataset.guide))]);
        expect(ids.length).toBeGreaterThan(1);
        for (const id of ids) await expect(page.locator(`#${id}`)).toHaveCount(1);
        await expectClean(page, state);
    });

    test('mouse: the link can be reached from the (i) and opens the Guide step', async ({ page }) => {
        test.skip(test.info().project.name === 'phone', 'hover only');
        const state = await openApp(page, '/lineup/');
        await seedMls(page);
        await showTab(page, 'setup');
        const icon = page.locator('#dashboardCommandCenter .card-header .tooltip-icon');
        const more = page.locator('#dashboardCommandCenter .card-header .tt-more');
        await icon.hover();
        await expect(more).toBeVisible();
        await more.click(); // the pointer crosses the gap under the (i) on its way; the tooltip lingers
        await expect(page.locator('#guideCommand')).toBeFocused();
        await expectClean(page, state);
    });

    test('keyboard: Tab from the (i) reaches the link and keeps the tooltip open', async ({ page }) => {
        test.skip(test.info().project.name === 'phone', 'keyboard only');
        const state = await openApp(page, '/lineup/');
        await seedMls(page);
        await showTab(page, 'setup');
        const icon = page.locator('#dashboardCommandCenter .card-header .tooltip-icon');
        const tip = page.locator('#dashboardCommandCenter .card-header .tooltip-text');
        // Reached by the keyboard, as a person does (a script's focus() isn't :focus-visible, so the tooltip wouldn't open).
        await icon.focus();
        await page.keyboard.press('Shift+Tab');
        await page.keyboard.press('Tab');
        await expect(icon).toBeFocused();
        await expect(tip).toBeVisible();
        await page.keyboard.press('Tab');
        await expect(tip.locator('.tt-more')).toBeFocused();
        await expect(tip).toBeVisible();
        // Escape closes it and goes back to the (i); Tab on from the link closes it.
        await page.keyboard.press('Escape');
        await expect(icon).toBeFocused();
        await expect(tip).toBeHidden();
        await page.keyboard.press('Shift+Tab');
        await page.keyboard.press('Tab');
        await page.keyboard.press('Tab');
        await expect(tip.locator('.tt-more')).toBeFocused();
        await page.keyboard.press('Tab');
        await expect(tip).toBeHidden();
        // Enter on the link opens the Guide at its step.
        await icon.focus();
        await page.keyboard.press('Shift+Tab');
        await page.keyboard.press('Tab');
        await page.keyboard.press('Tab');
        await page.keyboard.press('Enter');
        await expect(page.locator('#guideCommand')).toBeFocused();
        await expectClean(page, state);
    });
});
