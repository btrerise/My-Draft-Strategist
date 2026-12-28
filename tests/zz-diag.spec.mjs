// Temporary (W17). Not for main.
import { test } from '@playwright/test';
import { openApp, seedMds, showTab } from './helpers.mjs';
const SIZES = [[110, 375], [125, 375], [130, 375], [150, 375], [200, 375], [110, 320], [150, 320], [200, 320]];
for (const away of [false, true]) test(`diag: mouse ${away ? 'away' : 'left'}`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await openApp(page, '/', { setupFolds: 'default' });
    await seedMds(page);
    if (away) await page.mouse.move(0, 0);
    await showTab(page, 'setup'); await showTab(page, 'tracker');
    let r;
    for (const [size, width] of SIZES) {
        await page.setViewportSize({ width, height: 812 });
        r = await page.evaluate(async (pct) => {
            const de = document.documentElement, hov = () => document.querySelectorAll('#playerPool .player-card:hover').length;
            de.style.fontSize = `${pct}%`;
            await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
            const first = [de.scrollWidth - de.clientWidth, hov()];
            await new Promise(r => setTimeout(r, 300));
            return { first, later: [de.scrollWidth - de.clientWidth, hov()] };
        }, size);
    }
    const row = page.locator('#playerPool .player-card').nth(1);
    await row.hover(); await page.waitForTimeout(200);
    const hovered = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    console.log(`DIAG away=${away} ${JSON.stringify({ ...r, hovered })}`);
});
