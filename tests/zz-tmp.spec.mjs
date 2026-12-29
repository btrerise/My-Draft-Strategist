// Temporary (W18): what moves on the In-Season tab between two runs on CI. Removed before the merge.
import { test } from '@playwright/test';
import { createHash } from 'node:crypto';
import { existsSync, writeFileSync, mkdirSync } from 'node:fs';
import { openApp, showTScoreTab, stubInSeasonSheets, MOTION } from './helpers.mjs';
import { chromiumLaunchOptions } from './browser.mjs';
test.use(MOTION);
test.use({ launchOptions: { ...chromiumLaunchOptions(), args: ['--disable-partial-raster'] } });
const ARM = process.env.ARM || 'base';
mkdirSync('/tmp/png', { recursive: true });
test('m', async ({ page }) => {
    await openApp(page, '/t-score/', { beforeGoto: p => stubInSeasonSheets(p) });
    await showTScoreTab(page, 'inSeasonTab');
    await page.mouse.move(0, 0);
    const frames = () => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
    if (ARM === 'toggle') {
        await page.evaluate(() => { document.querySelector('#inSeasonTableWrap').style.display = 'none'; });
        await frames();
        await page.evaluate(() => { document.querySelector('#inSeasonTableWrap').style.display = ''; });
        await frames();
    }
    if (ARM === 'resize') {
        const v = page.viewportSize();
        await page.setViewportSize({ width: v.width, height: 2400 }); await frames();
        await page.setViewportSize(v); await frames();
    }
    if (ARM === 'wait') await page.waitForTimeout(700);
    if (ARM === 'whole') await page.addStyleTag({ content: '.data-table { border-collapse: separate !important; border-spacing: 0 !important; }' });
    const shots = [];
    for (let i = 0; i < 3; i++) {
        const b = await page.screenshot({ fullPage: true, animations: 'disabled', caret: 'hide' });
        const h = createHash('md5').update(b).digest('hex').slice(0, 6);
        if (!existsSync(`/tmp/png/${h}.png`)) writeFileSync(`/tmp/png/${h}.png`, b);
        shots.push(`${b.readUInt32BE(20)}:${h}`);
    }
    console.log(`SHOTS ${shots.join(' ')}`);
});
