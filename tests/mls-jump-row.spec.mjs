// improvements U6: the row of links at the top of Lineup and Scout (js/mls/jumpRow.js) scrolls to a section, opens it if
// it's folded, stays under the header and marks the section you're in. Hidden where the tab has two columns.
import { test, expect } from '@playwright/test';
import { openApp, expectClean, showTab, seedMls, loadMlsRankings, useSiteFont, MOTION } from './helpers.mjs';

const PHONE = { width: 375, height: 812 };
const ROWS = {
    lineup: { Lineup: 'Optimal lineup', Bench: 'Bench priorities', 'Early games': 'Early games', Simulator: 'Matchup Simulator' },
    scout: { Waivers: 'Waiver Wire Assistant', 'Trade Analyzer': 'Trade Analyzer', 'Trade Finder': 'Trade Finder' },
};
const row = (page) => page.locator('.tab-content.active .jump-row:visible');
const link = (page, name) => row(page).getByRole('link', { name, exact: true });
const marked = (page) => page.locator('.tab-content.active .jump-row:visible a[aria-current]');
// The page has stopped scrolling.
const still = (page) => page.evaluate(() => new Promise((done) => {
    let y = -1, same = 0;
    const step = () => { same = window.scrollY === y ? same + 1 : 0; y = window.scrollY; if (same >= 15) done(); else requestAnimationFrame(step); };
    step();
}));
// How far a card's top is below the row (null once the page can't scroll further, so it can't be at the top).
const below = (page, id) => page.evaluate((i) => {
    const r = [...document.querySelectorAll('.jump-row')].find(e => e.checkVisibility()).getBoundingClientRect();
    return { gap: document.getElementById(i).getBoundingClientRect().top - r.bottom, atFoot: window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2 };
}, id);

async function phone(page, size = PHONE) {
    await page.setViewportSize(size);
    const state = await openApp(page, '/lineup/', { setupFolds: 'default' });
    return state;
}

for (const [tab, links] of Object.entries(ROWS)) {
    test(`${tab}: each link goes to its section, by tap and by keyboard, and a folded one opens`, async ({ page }) => {
        const state = await phone(page);
        await seedMls(page);
        await loadMlsRankings(page);
        await showTab(page, tab);
        await expect(page.locator('.tab-content.active').getByRole('navigation', { name: 'Jump to' })).toBeVisible();
        await expect(row(page).locator('a')).toHaveText(Object.keys(links));
        await expect(marked(page)).toHaveText(Object.keys(links)[0]);
        const url = page.url();
        for (const how of ['tap', 'key']) {
            for (const [name, title] of Object.entries(links).reverse()) {
                if (how === 'tap') await link(page, name).click(); else await link(page, name).press('Enter');
                await still(page);
                await expect(marked(page)).toHaveText(name);
                const id = await link(page, name).getAttribute('data-jump');
                const { gap, atFoot } = await below(page, id);
                expect(gap, `${name} isn't under the row`).toBeGreaterThanOrEqual(0);
                if (!atFoot) expect(gap, `${name} is right under the row`).toBeLessThan(40);
                await expect(page.locator(':focus')).toContainText(title);
                await expect(page.locator(`#${id}`)).toBeInViewport();
                await expect(row(page)).toBeInViewport({ ratio: 1 });
            }
        }
        const tool = tab === 'lineup' ? '#run-sim-btn' : '#findTradeTargetsBtn';
        await expect(page.locator(tool)).toBeVisible();
        expect(await page.evaluate(() => JSON.parse(localStorage.getItem('mls_tool_folds')))).toEqual({ [tab === 'lineup' ? 'sim' : 'finder']: true });
        expect(page.url(), 'Back still leaves the tab').toBe(url);
        await expectClean(page, state);
    });
}

test('the marked link follows your scrolling, and a line shows under the row once it has stuck', async ({ page }) => {
    const state = await phone(page);
    await seedMls(page);
    await loadMlsRankings(page);
    await showTab(page, 'lineup');
    await expect(row(page)).not.toHaveClass(/is-stuck/);
    const scrollTo = (id) => page.evaluate((i) => window.scrollBy(0, document.getElementById(i).getBoundingClientRect().top - 150), id);
    await scrollTo('benchCard');
    await expect(marked(page)).toHaveText('Bench');
    await expect(row(page)).toHaveClass(/is-stuck/);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expect(marked(page)).toHaveText('Simulator');
    // Tapped, then scrolled away by yourself.
    await link(page, 'Bench').click();
    await still(page);
    // As a wheel does it (Playwright has none for a phone in Safari's engine).
    await page.evaluate(() => { window.dispatchEvent(new WheelEvent('wheel')); window.scrollTo({ top: 0, behavior: 'instant' }); });
    await expect(marked(page)).toHaveText('Lineup');
    await expect(row(page)).not.toHaveClass(/is-stuck/);
    // Another tab and back starts at the top.
    await link(page, 'Early games').click();
    await showTab(page, 'scout');
    await expect(marked(page)).toHaveText('Waivers');
    await showTab(page, 'lineup');
    await expect(marked(page)).toHaveText('Lineup');
    await expectClean(page, state);
});

test('a scroll with no touch on the page (the top of an iPhone screen) moves the mark too', async ({ page }) => {
    const state = await phone(page);
    await seedMls(page);
    await loadMlsRankings(page);
    await showTab(page, 'lineup');
    await link(page, 'Simulator').click();
    await expect(marked(page)).toHaveText('Simulator');
    await expect(async () => { // once the tap's own scroll has settled
        await page.evaluate(() => { window.scrollTo(0, 1); window.scrollTo(0, 0); });
        await expect(marked(page)).toHaveText('Lineup', { timeout: 600 });
        await page.waitForTimeout(500);
    }).toPass();
    await expectClean(page, state);
});

test('Ctrl or Cmd with a click leaves the page alone: the browser opens a new tab', async ({ page }) => {
    const state = await phone(page, { width: 900, height: 900 });
    await seedMls(page);
    await showTab(page, 'lineup');
    const prevented = await link(page, 'Simulator').evaluate((a) => {
        let stopped;
        window.addEventListener('click', (e) => { stopped = e.defaultPrevented; e.preventDefault(); }, { once: true });
        a.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true, detail: 1 }));
        return stopped;
    });
    expect(prevented).toBe(false);
    await expect(page.locator('#run-sim-btn')).toBeHidden();
    await expectClean(page, state);
});

test("the row's room is gone before a Guide section's address scrolls to it", async ({ page }) => {
    const state = await phone(page);
    await seedMls(page);
    await showTab(page, 'lineup');
    const room = await page.evaluate(() => new Promise((done) => {
        const real = Element.prototype.scrollIntoView;
        Element.prototype.scrollIntoView = function (...a) {
            Element.prototype.scrollIntoView = real;
            done(document.documentElement.style.scrollPaddingTop);
            return real.apply(this, a);
        };
        location.hash = 'guide-trade-finder-market-disconnects';
    }));
    expect(room).toBe('');
    await expect(page.locator('#guideTab')).toHaveClass(/active/);
    await expectClean(page, state);
});

test('with no league yet the links still work', async ({ page }) => {
    const state = await phone(page);
    await showTab(page, 'scout');
    await link(page, 'Trade Finder').click();
    await expect(page.locator('#findTradeTargetsBtn')).toBeVisible();
    await showTab(page, 'lineup');
    await link(page, 'Simulator').click();
    await expect(page.locator('#run-sim-btn')).toBeVisible();
    await expectClean(page, state);
});

test('it fits a phone without sliding the page, and with larger text the row scrolls by itself', async ({ page }) => {
    const state = await phone(page);
    await seedMls(page);
    const wide = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    for (const [tab, last] of [['lineup', 'Simulator'], ['scout', 'Trade Finder']]) {
        await showTab(page, tab);
        expect(await wide()).toBeLessThanOrEqual(0);
        await page.evaluate(() => { document.documentElement.style.fontSize = '32px'; });
        await expect.poll(() => page.evaluate(() => { // the bigger header and row have been measured
            const row = [...document.querySelectorAll('.jump-row')].find(e => e.checkVisibility()), h = (el) => `${el.offsetHeight}px`;
            return row.style.getPropertyValue('--app-header-h') === h(document.querySelector('.header'))
                && document.documentElement.style.scrollPaddingTop === `${5 * 32 + row.offsetHeight}px`;
        })).toBe(true);
        await page.evaluate(() => new Promise((done) => { // and the tab has taken its new height
            let h = -1, same = 0;
            const step = () => { const now = document.documentElement.scrollHeight; same = now === h ? same + 1 : 0; h = now; if (same >= 20) done(); else requestAnimationFrame(step); };
            step();
        }));
        await link(page, last).click();
        await still(page);
        expect(await wide()).toBeLessThanOrEqual(0);
        await expect(link(page, last)).toBeInViewport({ ratio: 0.95 });
        const { gap } = await below(page, await link(page, last).getAttribute('data-jump'));
        expect(gap, `${last} is below the row (${await page.evaluate(() => [document.querySelector('.header').offsetHeight, document.documentElement.style.cssText, window.scrollY, document.documentElement.scrollHeight].join(', '))})`).toBeGreaterThanOrEqual(0);
        await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
    }
    await expectClean(page, state);
});

test('hidden with two columns; back when All leagues takes the second one', async ({ page }) => {
    const state = await phone(page, { width: 1280, height: 900 });
    await seedMls(page);
    for (const tab of ['lineup', 'scout']) {
        await showTab(page, tab);
        await expect(row(page)).toHaveCount(0);
    }
    expect(await page.evaluate(() => document.documentElement.style.scrollPaddingTop)).toBe('');
    await page.evaluate(() => document.body.classList.add('has-league-panel')); // what the panel sets (render/leaguePanel.js)
    await expect(row(page)).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.documentElement.style.scrollPaddingTop)).not.toBe('');
    await link(page, 'Trade Finder').click();
    await expect(page.locator('#findTradeTargetsBtn')).toBeVisible();
    await page.setViewportSize({ width: 900, height: 900 });
    await expect(row(page)).toBeVisible();
    await expectClean(page, state);
});

// The site's font at its true widths, as phones draw it: CI's Chromium rounds every letter to a whole pixel, 14px more in the row.
async function phoneText(page) {
    await useSiteFont(page);
    await page.evaluate(() => { document.body.style.textRendering = 'geometricPrecision'; });
}

test("all four of Lineup's links fit across a small phone", async ({ page }) => {
    const state = await phone(page, { width: 360, height: 740 });
    await phoneText(page);
    await seedMls(page);
    await showTab(page, 'lineup');
    for (const width of [360, 375, 390]) {
        await page.setViewportSize({ width, height: 740 });
        expect(await row(page).evaluate((r) => r.scrollWidth - r.clientWidth), `${width}px`).toBe(0);
        const [last, all] = [await row(page).locator('a').last().boundingBox(), await row(page).boundingBox()];
        expect(all.x + all.width - last.x - last.width, `${width}px: room for text drawn a little wider`).toBeGreaterThan(17);
    }
    await expectClean(page, state);
});

test.describe('touch', () => {
    test.use({ hasTouch: true });
    test('a swipe across the tab, the row included, still changes tab', async ({ page }) => {
        const state = await phone(page);
        await phoneText(page); // the stand-in font is wider: the row would scroll instead
        await seedMls(page);
        const swipe = (selector) => page.locator(selector).evaluate((el) => {
            // Plain events with the touch points added: WebKit has no Touch constructor (improvements W7).
            for (const [type, x] of [['touchstart', 320], ['touchend', 40]]) {
                el.dispatchEvent(Object.assign(new Event(type, { bubbles: true }), { changedTouches: [{ identifier: 1, target: el, screenX: x, clientX: x, screenY: 200, clientY: 200 }] }));
            }
        });
        await showTab(page, 'lineup');
        await swipe('#benchCard');
        await expect(page.locator('#scoreboardTab')).toHaveClass(/active/);
        await showTab(page, 'lineup');
        await swipe('#lineupTab .jump-row');
        await expect(page.locator('#scoreboardTab')).toHaveClass(/active/);
        await expectClean(page, state);
    });
});

test.describe('with animations on', () => {
    test.use(MOTION);
    test('a tap glides there with its link marked the whole way', async ({ page }) => {
        const state = await phone(page);
        await seedMls(page);
        await loadMlsRankings(page);
        await showTab(page, 'lineup');
        const seen = await page.evaluate(() => new Promise((done) => {
            const names = new Set();
            const r = document.querySelector('#lineupTab .jump-row');
            r.querySelector('[data-jump="simCard"]').click();
            let y = -1, same = 0;
            const step = () => {
                names.add(r.querySelector('[aria-current]').textContent);
                same = window.scrollY === y ? same + 1 : 0; y = window.scrollY;
                if (same >= 20) done([...names]); else requestAnimationFrame(step);
            };
            step();
        }));
        expect(seen).toEqual(['Simulator']);
        await expectClean(page, state);
    });
});

// On a phone whose pixel ratio isn't a whole number the header isn't a whole number of pixels tall, and offsetHeight rounds
// it up: a hairline of the page showed between it and the row (on Benton's phone).
test('the row starts under the header, so nothing shows between them, whatever the header height', async ({ page }) => {
    const state = await phone(page);
    await seedMls(page);
    await loadMlsRankings(page);
    await showTab(page, 'lineup');
    await page.evaluate(() => window.scrollTo(0, 700));
    await expect(row(page)).toHaveClass(/is-stuck/);
    for (const height of [62.4, 62.55, 63, 64.57]) {
        await page.addStyleTag({ content: `.header { box-sizing: border-box; height: ${height}px !important; }` });
        await expect.poll(() => page.evaluate((h) => {
            const box = (s) => document.querySelector(s).getBoundingClientRect();
            return Math.abs(box('.header').height - h) < 0.1 && box('.header').bottom - box('#lineupTab .jump-row').top;
        }, height), `header ${height}px`).toBeGreaterThanOrEqual(0.4);
    }
    await expectClean(page, state);
});
