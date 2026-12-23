// TEMPORARY (improvements W7): why a reload loses its place in WebKit. Removed before the merge.
import { test } from '@playwright/test';
import { openApp, FIXTURE_LEAGUE_ID, FIXTURE_LEAGUE2_ID } from './helpers.mjs';
const init = (drop) => { window.__c = []; const o = window.scrollTo.bind(window);
    const log = (n) => window.__c.push([Math.round(performance.now()), n, window.scrollY, document.documentElement?.scrollHeight]);
    window.scrollTo = (...a) => { log('scrollTo ' + JSON.stringify(a)); if (drop && a[0] === 0 && a[1] === 0) return; o(...a); };
    addEventListener('scroll', () => log('scroll')); document.addEventListener('DOMContentLoaded', () => log('DCL')); addEventListener('load', () => log('load')); };
const go = async (page, wait, name) => {
  await page.evaluate(() => window.scrollTo(0, 300)); await page.waitForTimeout(wait);
  const before = await page.evaluate(() => window.scrollY);
  await page.reload(); await page.waitForLoadState('networkidle'); await page.waitForTimeout(500);
  console.log('ZZ', name, wait, 'before', before, JSON.stringify(await page.evaluate(() => [window.__c, window.scrollY])));
};
for (const wait of [0, 1500]) {
  for (const drop of [false, true]) test(`app wait ${wait} drop ${drop}`, async ({ page }) => {
    await page.addInitScript(init, drop);
    await openApp(page, '/lineup/', { setupFolds: 'default' });
    await page.fill('#sleeperUsername', 'mds_test'); await page.fill('#sleeperLeagueId', FIXTURE_LEAGUE_ID); await page.click('#mainSyncBtn');
    await page.waitForLoadState('networkidle'); await page.waitForTimeout(1500);
    await page.locator('#setupSyncCard .setup-fold-toggle').click();
    await page.fill('#sleeperUsername', 'mds_test'); await page.fill('#sleeperLeagueId', FIXTURE_LEAGUE2_ID); await page.click('#mainSyncBtn');
    await page.waitForLoadState('networkidle'); await page.waitForTimeout(1500);
    await go(page, wait, `app drop=${drop}`);
  });
  test(`plain page wait ${wait}`, async ({ page }) => {
    await page.addInitScript(init, false);
    await page.route('**/zz-plain', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><meta name=viewport content="width=device-width"><div style="height:3000px">x</div>' }));
    await page.goto('http://localhost:4173/zz-plain');
    await go(page, wait, 'plain');
  });
}
