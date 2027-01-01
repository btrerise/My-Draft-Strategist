// Every tooltip stays on the screen when it opens, and every (i) icon reads as a lowercase i (bug found by the owner during improvements S19: on phones a tooltip
// opened off the left edge, unreadable). Each tooltip is 260px wide and opens leftward from its trigger, so a trigger
// near the left edge put it off-screen. This opens every tooltip the way a person does, a tap on its trigger, on each
// tab of both apps (folds opened, a trade analyzed so the Trade Analyzer's own tooltips exist), and checks its box.
import { test, expect } from '@playwright/test';
import { openApp, expectClean, showTab, seedMds, seedMls, loadMlsRankings, callApp } from './helpers.mjs';

// Opens each visible tooltip trigger on the page in turn; returns the ones whose tooltip crosses a screen edge.
// A redraw (the Scoreboard has about three as it opens) can replace a trigger or its tooltip before it's checked: a replaced
// tooltip measures 0 wide with empty styles, and a new trigger isn't in the list. So it looks again until nothing is left to check.
async function offScreen(page) {
    return page.evaluate(async () => {
        const frame = () => new Promise(r => requestAnimationFrame(() => r()));
        const shown = (el) => { const r = el.getBoundingClientRect(); return r.width && r.height; };
        const textOf = (trigger) => trigger.classList.contains('tooltip-icon') ? trigger.nextElementSibling : trigger.querySelector(':scope > .tooltip-text');
        const checked = new WeakSet();
        // The triggers on screen (not in another tab or a closed fold) still to check, once the folds are open and the
        // MutationObserver has enhanced new triggers, on the next frame.
        const toCheck = async () => {
            document.querySelectorAll('details').forEach(d => { if (d.getBoundingClientRect().width) d.open = true; });
            do { await frame(); await frame(); } while ([...document.querySelectorAll('.tooltip-icon:not([data-tt])')].some(shown));
            return [...document.querySelectorAll('[data-tt]')].filter(t => !checked.has(t) && shown(t) && textOf(t));
        };
        const vw = document.documentElement.clientWidth;
        const bad = [];
        for (let triggers = await toCheck(); triggers.length; triggers = await toCheck()) for (const trigger of triggers) {
            const text = textOf(trigger);
            if (!trigger.isConnected || !text) break; // redrawn: look again
            trigger.click();
            await frame();
            if (!trigger.isConnected || !text.isConnected) break;
            checked.add(trigger);
            const r = text.getBoundingClientRect();
            // An (i) inside an uppercase label (the verdict's "BY YOUR RANKINGS") rendered as a capital I, and its
            // tooltip would be uppercase too (owner's report, S19 round 8). innerText applies text-transform.
            if (trigger.classList.contains('tooltip-icon') && trigger.innerText.trim() !== 'i') bad.push(`icon reads "${trigger.innerText.trim()}": ${text.textContent.trim().slice(0, 40)}`);
            if (getComputedStyle(text).textTransform !== 'none') bad.push(`tooltip text is ${getComputedStyle(text).textTransform}: ${text.textContent.trim().slice(0, 40)}`);
            if (r.left < -0.5 || r.right > vw + 0.5) bad.push(`${Math.round(r.left)}..${Math.round(r.right)} of ${vw}: ${text.textContent.trim().replace(/\s+/g, ' ').slice(0, 60)}`);
            trigger.click(); // closes it again
            await frame();
        }
        return bad;
    });
}

const at375 = (page) => test.info().project.name === 'phone' ? page.setViewportSize({ width: 375, height: 844 }) : null;

test.describe('Tooltips stay on the screen', () => {
    test('Draft Strategist, every tab', async ({ page }) => {
        await at375(page);
        const state = await openApp(page, '/');
        await seedMds(page);
        const bad = [];
        for (const tab of ['tracker', 'team', 'board', 'setup', 'guide']) {
            await showTab(page, tab);
            bad.push(...(await offScreen(page)).map(b => `${tab}: ${b}`));
        }
        expect(bad).toEqual([]);
        await expectClean(page, state);
    });

    test('Lineup Strategist, every tab, with a trade analyzed', async ({ page }) => {
        await at375(page);
        const state = await openApp(page, '/lineup/');
        await seedMls(page);
        await loadMlsRankings(page);
        const bad = [];
        for (const tab of ['setup', 'roster', 'lineup', 'scoreboard', 'guide']) {
            await showTab(page, tab);
            if (tab === 'scoreboard') await page.evaluate(async () => { const { renderThisWeek } = await import('/js/mls/week/thisWeek.js'); for (const ms of [60, 120, 200, 300, 450]) setTimeout(() => renderThisWeek(), ms); });
            bad.push(...(await offScreen(page)).map(b => `${tab}: ${b}`));
        }
        // The Trade Analyzer with a lopsided trade: the verdict's (i), "To make it fair", Power Rankings after the
        // trade (its cells and "How this is worked out"), and Value settings opened.
        await showTab(page, 'scout');
        await callApp(page, 'setTradePlayers', 'get', ['Bijan Robinson']);
        await callApp(page, 'setTradePlayers', 'give', ["Ja'Marr Chase", 'Justin Jefferson']);
        await page.locator('[data-action="runScout"][data-scout-type="trade"]').click();
        await expect(page.locator('#tradeOutput [data-trade-impact]')).toHaveCount(1);
        bad.push(...(await offScreen(page)).map(b => `scout: ${b}`));
        expect(bad).toEqual([]);
        await expectClean(page, state);
    });

    // A long tooltip opens wider and fits between its top and the window's bottom (improvements S27 round 2, the owner:
    // the Scoreboard's header tip, about 900px tall at 260px wide, was cut off at the bottom of the page).
    test('a long tooltip opens wider and fits the window', async ({ page }) => {
        await at375(page);
        const state = await openApp(page, '/lineup/');
        await seedMls(page);
        await showTab(page, 'scoreboard');
        const icon = page.locator('#thisWeekCard .mls-week-head .tooltip-icon');
        const tip = page.locator('#thisWeekCard .mls-week-head .tooltip-text');
        // The week's scores can still redraw the card just after the tab opens, which closes the tooltip: open it again.
        await expect(async () => {
            if (!/\bmobile-visible\b/.test(await tip.getAttribute('class'))) await icon.click();
            await page.waitForTimeout(200);
            await expect(tip).toHaveClass(/\bmobile-visible\b/, { timeout: 100 });
        }).toPass();
        await expect(tip).toHaveClass(/\btt-wide\b/);
        const box = await tip.evaluate(t => { const r = t.getBoundingClientRect(); return { w: r.width, left: r.left, right: r.right, bottom: r.bottom, vw: document.documentElement.clientWidth, vh: document.documentElement.clientHeight, scroll: t.scrollHeight > t.clientHeight + 1 }; });
        expect(box.w).toBeGreaterThan(300);
        expect(box.left).toBeGreaterThanOrEqual(0);
        expect(box.right).toBeLessThanOrEqual(box.vw);
        expect(box.bottom).toBeLessThanOrEqual(box.vh);
        // When it still doesn't fit, its own content scrolls; at these sizes the wider box is enough.
        expect(box.scroll).toBe(false);
        // A short tooltip keeps its 260px.
        await icon.click();
        await showTab(page, 'setup');
        expect(await page.evaluate(() => getComputedStyle(document.querySelector('.tooltip-container .tooltip-text')).width)).toBe('260px');
        await expectClean(page, state);
    });
});
