// T-Score's start-up (improvements T2): MathJax (over 1 MB, for the one equation, in The Research's folded Appendix) loads
// when the equation is about to be scrolled to, never with the page; and the In-Season table is laid out once when the sheet has nothing new.
import { test, expect } from '@playwright/test';
import { openApp, stubInSeasonSheets, expectClean } from './helpers.mjs';

const equation = (page) => page.locator('#researchTab .math-block');
const appendix = (page) => page.locator('#researchTab details').filter({ has: page.locator('.math-block') }).locator('> summary');

// Answers MathJax with a script that draws the equation as "drawn", or refuses it while `down`.
// The page only takes the exact file its hash names (Q2e), so the stand-in is let through by dropping the hash, which is kept
// for the test to look at.
async function stubMathJax(page) {
    await page.addInitScript(() => Object.defineProperty(HTMLScriptElement.prototype, 'integrity', { set(hash) { window.__hash = hash; } }));
    const mathjax = { asked: 0, down: false };
    await page.route(/cdn\.jsdelivr\.net\/npm\/mathjax/, (route) => {
        mathjax.asked++;
        if (mathjax.down) return route.abort();
        return route.fulfill({ contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: "window.MathJax = {}; document.querySelector('.math-block').textContent = 'drawn';" });
    });
    return mathjax;
}

async function open(page, path) {
    let mathjax;
    const state = await openApp(page, path, { beforeGoto: async (p) => { await stubInSeasonSheets(p); mathjax = await stubMathJax(p); } });
    return { state, mathjax };
}

test('MathJax loads when the equation is near, once, and not with the page', async ({ page }) => {
    const { state, mathjax } = await open(page, '/t-score/');
    await expect(page.locator('#inSeasonBody tr')).toHaveCount(22);
    await page.locator('.tscore-nav-btn[data-tab="top50Tab"]').click();
    await page.locator('.tscore-nav-btn[data-tab="researchTab"]').click();
    await appendix(page).scrollIntoViewIfNeeded();
    await page.evaluate(() => new Promise(done => requestAnimationFrame(() => setTimeout(done, 200))));
    expect(mathjax.asked).toBe(0);

    await appendix(page).click();
    await equation(page).scrollIntoViewIfNeeded();
    await expect(equation(page)).toHaveText('drawn');
    await page.evaluate(() => window.scrollTo(0, 0));
    await equation(page).scrollIntoViewIfNeeded();
    expect(mathjax.asked).toBe(1);
    expect(await page.evaluate(() => window.__hash)).toMatch(/^sha384-\S{64}$/);
    await expectClean(page, state);
});

test('without MathJax the equation stays as typed, and coming back to it tries again', async ({ page }) => {
    const { mathjax } = await open(page, '/t-score/#researchTab');
    mathjax.down = true;
    await appendix(page).click();
    await equation(page).scrollIntoViewIfNeeded();
    await expect.poll(() => mathjax.asked).toBe(1);
    await expect(equation(page)).toContainText('$$Y = \\beta_0');
    await expect(page.locator('#mds-boot-error')).toHaveCount(0);

    mathjax.down = false;
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.evaluate(() => new Promise(done => requestAnimationFrame(() => setTimeout(done, 100))));
    await equation(page).scrollIntoViewIfNeeded();
    await expect(equation(page)).toHaveText('drawn');
    expect(mathjax.asked).toBe(2);
});

test('a visit with a saved copy lays the In-Season table out once when the sheet has nothing new', async ({ page }) => {
    await open(page, '/t-score/');
    await expect(page.locator('#inSeasonBody tr')).toHaveCount(22);

    // Count how often the table's rows are replaced, from before the page's own scripts run.
    await page.addInitScript(() => {
        window.draws = 0;
        new MutationObserver((list) => {
            window.draws += list.filter(m => m.target.id === 'inSeasonBody' && [...m.addedNodes].some(n => n.nodeName === 'TR')).length;
        }).observe(document, { childList: true, subtree: true });
    });
    await page.reload();
    await expect(page.locator('#inSeasonStatus')).toHaveText(/^Updated/);
    await expect(page.locator('#inSeasonBody tr')).toHaveCount(22);
    expect(await page.evaluate(() => window.draws)).toBe(1);

    // Anything that does change the rows still redraws them.
    await page.locator('#inSeasonTab .pos-toggle-btn[data-pos="te"]').click();
    await expect(page.locator('#inSeasonBody tr')).toHaveCount(10);
    await page.locator('#inSeasonTab .pos-toggle-btn[data-pos="wr"]').click();
    await expect(page.locator('#inSeasonBody tr')).toHaveCount(22);
});
