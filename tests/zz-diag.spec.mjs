// Temporary (W17). Not for main.
import { test, expect } from '@playwright/test';
import { openApp, seedMds, showTab } from './helpers.mjs';
const SIZES = [[110, 375], [125, 375], [130, 375], [150, 375], [200, 375], [110, 320], [150, 320], [200, 320]];
test('diag: Tracker width', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await openApp(page, '/', { setupFolds: 'default' });
    await seedMds(page);
    const bad = [];
    for (const tab of ['setup', 'tracker']) {
        await showTab(page, tab);
        for (const [size, width] of SIZES) {
            await page.setViewportSize({ width, height: 812 });
            const r = await page.evaluate(async (pct) => {
                const de = document.documentElement, t0 = performance.now();
                const over = () => de.scrollWidth - de.clientWidth;
                const wide = () => [...document.querySelectorAll('body *')].filter(e => e.checkVisibility() && e.getBoundingClientRect().right > de.clientWidth + 0.5)
                    .map(e => { const b = e.getBoundingClientRect(); return `${e.tagName}#${e.id}.${e.getAttribute('class')} ${b.left.toFixed(1)}..${b.right.toFixed(1)} fs=${getComputedStyle(e).fontSize} pos=${getComputedStyle(e).position} "${e.textContent.trim().slice(0, 25)}"`; }).slice(0, 25);
                de.style.fontSize = `${pct}%`;
                await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
                const first = over();
                if (first <= 0) return null;
                const out = { first, at: Math.round(performance.now() - t0), inner: innerWidth, client: de.clientWidth, wide: wide(), fonts: document.fonts.status, anims: document.getAnimations().map(a => `${a.animationName || a.transitionProperty} on ${a.effect?.target?.className}`).slice(0, 15), series: [] };
                let last = first;
                while (performance.now() - t0 < 3000) {
                    await new Promise(r => setTimeout(r, 16));
                    const o = over();
                    if (o !== last) { out.series.push([Math.round(performance.now() - t0), o]); last = o; }
                }
                out.end = last; out.wideEnd = wide();
                // Does a forced relayout change it?
                document.body.style.display = 'none'; void document.body.offsetHeight; document.body.style.display = '';
                out.afterRelayout = over();
                return out;
            }, size);
            if (r) { bad.push(`${tab} ${width}@${size}`); console.log('DIAG ' + JSON.stringify({ tab, width, size, ...r })); }
        }
    }
    expect(bad).toEqual([]);
});
