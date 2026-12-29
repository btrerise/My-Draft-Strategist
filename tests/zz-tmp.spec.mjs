// Temporary (W18): what moves on the In-Season tab between two runs on CI. Removed before the merge.
import { test } from '@playwright/test';
import { createHash } from 'node:crypto';
import { openApp, showTScoreTab, stubInSeasonSheets, MOTION } from './helpers.mjs';
import { chromiumLaunchOptions } from './browser.mjs';
test.use(MOTION);
test.use({ launchOptions: { ...chromiumLaunchOptions(), args: ['--disable-partial-raster'] } });
test('m', async ({ page }) => {
    await page.addInitScript(() => {
        window.__log = [];
        let last = '';
        const look = () => {
            const y = window.scrollY, out = [];
            const add = (s) => { const e = document.querySelector(s); if (e) { const b = e.getBoundingClientRect(); out.push(`${s.replace('#inSeason', '#')}=${+(b.top + y).toFixed(4)}+${+b.height.toFixed(4)}`); } };
            if (document.body && document.querySelector('#inSeasonTab')) {
                ['body', 'header', '.tscore-hero', '.tscore-title', '.tscore-subtitle', '.tscore-nav-wrapper', '#inSeasonTab', '#inSeasonTableWrap', '#inSeasonTableWrap thead tr', '#inSeasonTableWrap tbody tr', '#inSeasonTableWrap tbody tr:last-child', '.app-footer', 'footer'].forEach(add);
                document.querySelectorAll('#inSeasonTab > *, #inSeasonTab > * > *').forEach((e, i) => { const b = e.getBoundingClientRect(); if (b.height) out.push(`${i}${e.tagName}.${String(e.className).slice(0, 14)}=${+(b.top + y).toFixed(4)}+${+b.height.toFixed(4)}`); });
                const s = `sh${document.documentElement.scrollHeight} ih${innerHeight} dpr${devicePixelRatio} ` + out.join(' ');
                if (s !== last) { last = s; window.__log.push(`${Math.round(performance.now())}ms ${s}`); }
            }
            requestAnimationFrame(look);
        };
        requestAnimationFrame(look);
    });
    await openApp(page, '/t-score/', { beforeGoto: p => stubInSeasonSheets(p) });
    await showTScoreTab(page, 'inSeasonTab');
    await page.mouse.move(0, 0);
    const shots = [];
    for (let i = 0; i < 4; i++) {
        const t = await page.evaluate(() => Math.round(performance.now()));
        const b = await page.screenshot({ fullPage: true, animations: 'disabled', caret: 'hide' });
        shots.push(`${t}ms:${b.readUInt32BE(20)}:${createHash('md5').update(b).digest('hex').slice(0, 6)}`);
    }
    const log = await page.evaluate(() => window.__log);
    console.log(`@@${test.info().repeatEachIndex} SHOTS ${shots.join(' ')}`);
    log.forEach((l, i) => console.log(`@@${test.info().repeatEachIndex} LOG${i} ${l}`));
});
