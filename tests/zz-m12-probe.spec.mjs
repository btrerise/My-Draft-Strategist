// TEMPORARY (M12): times the lineup export and page updates with each of the two-column rules off. Not for main.
import { readFileSync } from 'node:fs';
import { test } from '@playwright/test';
import { openApp, showTab, seedMls, loadMlsRankings, shareLineup } from './helpers.mjs';
const LIB = readFileSync(new URL('./node_modules/html2canvas/dist/html2canvas.min.js', import.meta.url), 'utf8');
const CSS = readFileSync(new URL('../css/mls.css', import.meta.url), 'utf8');
const cut = (s, a, b = '') => { if (!s.includes(a)) throw new Error('missing ' + a); return s.replaceAll(a, b); };
const VARIANTS = {
    asIs: s => s,
    noFloatLeft: s => cut(s, '#lineupTab > .pane-left.main-card { float: left; }'),
    noFlowRoot: s => cut(s, '#lineupTab.active { display: flow-root; }'),
    noWidth: s => cut(s, '#lineupTab > :is(.pane-left, .pane-right) { width: calc(50% - 12px); }'),
    noHas: s => s.split('\n').filter(l => !/:has\(/.test(l) || !/mls-past-cols|leagueCards|lineupPastWeek/.test(l)).join('\n'),
    win1199: s => s,
    noM12: s => s.slice(0, s.indexOf('/* --- TWO COLUMNS (improvements M12)')),
};
for (const [name, edit] of Object.entries(VARIANTS)) test(`probe ${name}`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.route(/\/css\/mls\.css/, r => r.fulfill({ contentType: 'text/css', body: edit(CSS) }));
    if (name === 'win1199') await page.route(/\/js\/shared\/ui\/exportImage\.js/, r => r.fulfill({ contentType: 'text/javascript', body: cut(readFileSync(new URL('../js/shared/ui/exportImage.js', import.meta.url), 'utf8'), 'windowWidth: 1280', 'windowWidth: 1199') }));
    await openApp(page, '/lineup/', { beforeGoto: async () => {
        await page.addInitScript(() => {
            window.__done = 0;
            for (const m of ['toBlob', 'toDataURL']) {
                const c = HTMLCanvasElement.prototype, b = c[m];
                c[m] = function (...a) { if (this.width > 100) window.__done = performance.now(); return b.apply(this, a); };
            }
        });
        await page.route(/\/html2canvas\.min\.js$/, r => r.fulfill({ contentType: 'text/javascript', body: LIB }));
    } });
    await seedMls(page); await loadMlsRankings(page); await showTab(page, 'lineup');
    const t = await page.evaluate(() => performance.now());
    await shareLineup(page);
    await page.waitForFunction(() => window.__done, null, { timeout: 60_000 });
    const ms = await page.evaluate(t0 => Math.round(window.__done - t0), t);
    const live = async () => page.evaluate(() => {
        const el = document.querySelector('#optimalLineupContainer'), t0 = performance.now();
        for (let i = 0; i < 100; i++) { el.style.paddingTop = (i % 2) + 'px'; el.getBoundingClientRect(); }
        return Math.round(performance.now() - t0);
    });
    const phone = await live(); await page.setViewportSize({ width: 1280, height: 900 }); const wide = await live();
    console.log(`PROBE ${name}: export ${ms}ms; 100 layouts: ${phone}ms at 390, ${wide}ms at 1280`);
});
