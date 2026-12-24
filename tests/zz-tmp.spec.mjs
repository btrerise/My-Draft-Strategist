import { test } from '@playwright/test';
import { openApp, seedMls, showTab } from './helpers.mjs';
for (const wait of [0, 2000]) test(`m ${wait}`, async ({ page }) => {
  page.on('console', m => m.text().startsWith('ZZ') && console.log(m.text()));
  await page.addInitScript(() => {
    history.scrollRestoration = 'manual';
    let last = '';
    const t0 = performance.now();
    const tick = () => {
      const c = document.querySelector('#optimalLineupContainer');
      if (c) {
        const parts = []; for (let e = c; e && e !== document.body; e = e.parentElement) for (const s of e.parentElement.children) { if (s === e) break; if (s.offsetHeight > 1) parts.push(`${(s.id || s.className).slice(0, 24)}:${s.offsetHeight}`); }
        const now = `y${Math.round(scrollY)} doc${document.documentElement.scrollHeight} top${Math.round(c.getBoundingClientRect().top)} ${parts.join(' ')}`;
        if (now !== last) { last = now; console.log(`ZZ ${Math.round(performance.now() - t0)} ${now}`); }
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await openApp(page, '/lineup/'); await seedMls(page); await showTab(page, 'lineup');
  await page.waitForLoadState('networkidle'); await page.waitForTimeout(wait);
  console.log('ZZ --- scroll');
  await page.evaluate(() => window.scrollTo({ top: 250, behavior: 'instant' })); await page.waitForTimeout(500);
  console.log('ZZ --- reload');
  await page.reload(); await page.waitForLoadState('networkidle'); await page.waitForTimeout(1500);
});
