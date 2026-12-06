// The Guide's table of contents (improvements G1), both apps: it lists every section, each link lands on its section
// and moves focus to its heading, "Back to contents" returns, the address names the section and survives a reload,
// and the legend's links use the same addresses.
import { test, expect } from '@playwright/test';
import { openApp, showTab, expectClean } from './helpers.mjs';

const APPS = [
    { name: 'Lineup Strategist', path: '/lineup/', sections: 16, gap: 'scout-trade-analyzer' },
    { name: 'Draft Strategist', path: '/', sections: 13, gap: 'the-tracker' },
];

for (const app of APPS) {
    test.describe(app.name, () => {
        test('the contents lists every section of the Guide, in order', async ({ page }) => {
            const state = await openApp(page, app.path);
            await showTab(page, 'guide');
            const links = page.locator('#guideTab .guide-toc-list a');
            const headings = await page.locator('#guideTab .guide-content > .guide-step > .step-title, #guideTab .about-project > h4')
                .evaluateAll(hs => hs.map(h => h.textContent.replace(/^\s*(\d+|✦)\s+/, '').replace(/\s+/g, ' ').trim()));
            expect(headings.length).toBe(app.sections);
            const texts = await links.allTextContents();
            headings.forEach((h, i) => expect(texts[i].endsWith(h)).toBe(true));
            expect(texts.length).toBe(headings.length);
            // every section has its slug, and no two share one
            const slugs = await page.locator('#guideTab [data-guide-slug]').evaluateAll(els => els.map(e => e.dataset.guideSlug));
            expect(new Set(slugs).size).toBe(slugs.length);
            expect(slugs.length).toBe(headings.length + 1); // + the contents
            await expectClean(page, state);
        });

        test('every link lands on its section, moves focus to the heading and puts the section in the address', async ({ page }) => {
            await openApp(page, app.path);
            await showTab(page, 'guide');
            const slugs = await page.locator('#guideTab .guide-toc-list a').evaluateAll(as => as.map(a => a.dataset.guideTarget));
            for (const slug of slugs) {
                await page.locator(`#guideTab .guide-toc-list a[data-guide-target="${slug}"]`).evaluate(a => a.click());
                const section = page.locator(`#guideTab [data-guide-slug="${slug}"]`);
                const heading = section.locator('.step-title, h4').first();
                await expect(heading).toBeFocused();
                await expect.poll(() => heading.evaluate(h => { const r = h.getBoundingClientRect(); return r.top >= 0 && r.top < innerHeight / 2; })).toBe(true);
                expect(new URL(page.url()).hash).toBe(`#guide-${slug}`);
            }
        });

        test('"Back to contents" returns to the list and focuses its heading', async ({ page }, info) => {
            test.skip(info.project.name === 'desktop', 'from 1024px the list stays beside the Guide instead');
            await openApp(page, app.path);
            await showTab(page, 'guide');
            const last = page.locator('#guideTab .guide-step .guide-back').last();
            await last.scrollIntoViewIfNeeded();
            await last.click();
            await expect(page.locator('#guideTocTitle')).toBeFocused();
            await expect.poll(() => page.locator('#guideTocTitle').evaluate(h => h.getBoundingClientRect().top < innerHeight / 2 && h.getBoundingClientRect().bottom > 0)).toBe(true);
            expect(new URL(page.url()).hash).toBe('#guide-contents');
        });

        test('a section\'s address opens the Guide there on a reload, and Back returns to the one before', async ({ page }) => {
            await openApp(page, app.path);
            await showTab(page, 'guide');
            await page.locator(`#guideTab .guide-toc-list a[data-guide-target="${app.gap}"]`).evaluate(a => a.click());
            await expect(page.locator(`#guideTab [data-guide-slug="${app.gap}"] .step-title`)).toBeFocused();
            await page.reload();
            await expect(page.locator('#guideTab')).toHaveClass(/\bactive\b/);
            await expect.poll(() => page.locator(`#guideTab [data-guide-slug="${app.gap}"] .step-title`)
                .evaluate(h => { const r = h.getBoundingClientRect(); return r.top >= 0 && r.top < innerHeight / 2; })).toBe(true);
            // Back: the entry before was the Guide's top (#guide)
            await page.goBack();
            expect(new URL(page.url()).hash).toBe('#guide');
            await expect(page.locator('#guideTab')).toHaveClass(/\bactive\b/);
        });

        test('an address for a section that is not there opens the Guide at its top', async ({ page }) => {
            await openApp(page, app.path + '#guide-no-such-section');
            await expect(page.locator('#guideTab')).toHaveClass(/\bactive\b/);
            expect(await page.evaluate(() => scrollY)).toBeLessThan(200);
        });
    });
}

test('the second paragraphs have the gap the markup asks for', async ({ page }) => {
    await openApp(page, '/lineup/');
    await showTab(page, 'guide');
    const margin = await page.locator('#guideTab .step-desc.mt-2').first().evaluate(p => getComputedStyle(p).marginTop);
    expect(margin).toBe('8px');
});

test('from 1024px the list stays in view beside the Guide and marks the section being read', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'a computer\'s width');
    await openApp(page, '/lineup/');
    await showTab(page, 'guide');
    const toc = page.locator('#guideTab .guide-toc');
    const x0 = await toc.evaluate(t => t.getBoundingClientRect().right);
    const col = await page.locator('#guideTab .guide-intro').evaluate(p => p.getBoundingClientRect().left);
    expect(x0).toBeLessThanOrEqual(col);
    await expect(page.locator('#guideTab .guide-back').first()).toBeHidden();
    await page.locator('#guideTab .guide-toc-list a[data-guide-target="scout-trade-analyzer"]').click();
    await expect(toc).toBeInViewport();
    await expect.poll(() => toc.locator('a[aria-current]').getAttribute('data-guide-target')).toBe('scout-trade-analyzer');
});

test('on a tablet the list is two columns and whole', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 900 });
    await openApp(page, '/lineup/');
    await showTab(page, 'guide');
    await expect(page.locator('#guideTab .guide-toc-more')).toBeHidden();
    const lefts = await page.locator('#guideTab .guide-toc-list li').evaluateAll(r => [...new Set(r.map(li => Math.round(li.getBoundingClientRect().left)))]);
    expect(lefts.length).toBe(2);
    expect(await page.locator('#guideTab .guide-toc-list li').evaluateAll(r => r.every(li => li.offsetParent))).toBe(true);
});

test('on a phone the list shows six rows until "Show all", and a tap jump leaves no focus box', async ({ page }, info) => {
    test.skip(info.project.name !== 'phone', 'phones and tablets');
    await openApp(page, '/lineup/');
    await showTab(page, 'guide');
    const rows = page.locator('#guideTab .guide-toc-list li');
    const more = page.locator('#guideTab .guide-toc-more');
    expect(await rows.evaluateAll(r => r.filter(li => li.offsetParent).length)).toBe(6);
    await expect(more).toHaveText(/Show all 16 sections/);
    await more.click();
    await expect(more).toHaveAttribute('aria-expanded', 'true');
    expect(await rows.evaluateAll(r => r.filter(li => li.offsetParent).length)).toBe(16);
    await more.click();
    expect(await rows.evaluateAll(r => r.filter(li => li.offsetParent).length)).toBe(6);
    // a tap: focus moves, the box doesn't show; the keyboard: it does
    await page.locator('#guideTab .guide-toc-list a[data-guide-target="syncing-adding-leagues"]').tap();
    const heading = page.locator('#guideTab [data-guide-slug="syncing-adding-leagues"] .step-title');
    await expect(heading).toBeFocused();
    expect(await heading.evaluate(h => getComputedStyle(h).outlineStyle)).toBe('none');
    await page.locator('#guideTab .guide-toc-list a[data-guide-target="league-command-center-requirements"]').focus();
    await page.keyboard.press('Enter');
    const h2 = page.locator('#guideTab [data-guide-slug="league-command-center-requirements"] .step-title');
    await expect(h2).toBeFocused();
    expect(await h2.evaluate(h => getComputedStyle(h).outlineStyle)).not.toBe('none');
});
