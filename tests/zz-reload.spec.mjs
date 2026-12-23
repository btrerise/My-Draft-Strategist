// TEMPORARY (improvements W7): why a reload loses its place in WebKit. Removed before the merge.
import { test } from '@playwright/test';
import { openApp, FIXTURE_LEAGUE2_ID } from './helpers.mjs';
for (const wait of [0, 1000]) for (const drop of [false, true]) test(`wait ${wait} drop ${drop}`, async ({ page }) => {
  await page.addInitScript((drop) => { window.__c = []; const o = window.scrollTo.bind(window);
    const log = (n) => window.__c.push([Math.round(performance.now()), n, window.scrollY, document.documentElement?.scrollHeight]);
    window.scrollTo = (...a) => { log('scrollTo ' + JSON.stringify(a)); if (drop && a[0] === 0 && a[1] === 0) return; o(...a); };
    addEventListener('scroll', () => log('scroll')); document.addEventListener('DOMContentLoaded', () => log('DCL')); addEventListener('load', () => log('load')); }, drop);
  await openApp(page, '/lineup/', { setupFolds: 'default' });
  await page.fill('#sleeperUsername', 'mds_test'); await page.fill('#sleeperLeagueId', FIXTURE_LEAGUE2_ID); await page.click('#mainSyncBtn');
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => window.scrollTo(0, 300)); await page.waitForTimeout(wait);
  await page.reload(); await page.waitForLoadState('networkidle'); await page.waitForTimeout(500);
  console.log('ZZ', wait, drop, JSON.stringify(await page.evaluate(() => [window.__c, window.scrollY])));
});
