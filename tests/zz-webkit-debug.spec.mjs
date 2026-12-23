import { test } from '@playwright/test';
import { openApp, seedMds, showTab } from './helpers.mjs';
const log = (k, v) => console.log(`DBG|${k}|${JSON.stringify(v)}`);
test('tracker width and fonts', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await openApp(page, '/'); await seedMds(page); await showTab(page, 'tracker');
    log('tracker', await page.evaluate(() => { const b = document.querySelector('[data-action="resetPicksOnly"]'); const p = b.parentElement;
        return { page: document.documentElement.scrollWidth, font: getComputedStyle(b).font, inter: document.fonts.check('16px Inter'), fonts: [...document.fonts].map(f => f.family + f.status),
            css: [getComputedStyle(p).display, getComputedStyle(p).flexWrap, getComputedStyle(p).padding], kids: [...p.parentElement.querySelectorAll('*')].slice(0, 25).map(e => { const r = e.getBoundingClientRect(); return `${e.tagName}.${e.className?.baseVal ?? e.className} ${Math.round(r.left)}-${Math.round(r.right)}@${Math.round(r.top)}`; }) }; }));
});
test('csp wording', async ({ page }) => {
    page.on('console', m => log('console', [m.type(), m.text().slice(0, 300)]));
    await openApp(page, '/t-score/');
    await page.evaluate(() => { const s = document.createElement('script'); s.textContent = 'window.__planted=1'; const o = document.createElement('script'); o.src = 'https://cdnjs.cloudflare.com/ajax/libs/other-library/1.0.0/x.js'; const i = document.createElement('img'); i.src = 'https://example.com/x.png'; document.head.append(s, o, i); fetch('https://example.com/x').catch(() => {}); });
    await page.waitForTimeout(1500);
});
test('preview scroll', async ({ page }) => {
    const { seedMls, showTab: st } = await import('./helpers.mjs');
    await page.setViewportSize({ width: 375, height: 667 });
    await openApp(page, '/lineup/'); await seedMls(page); await st(page, 'lineup');
    await page.evaluate(() => {
        const b = document.querySelector('#rankingsPreviewOverlay .preview-body');
        window.__log = [];
        const f = HTMLElement.prototype.focus; HTMLElement.prototype.focus = function (o) { const t = b.scrollTop; f.call(this, o); window.__log.push(['focus', this.id || this.className || this.tagName, t, b.scrollTop]); };
        const d = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollTop');
        Object.defineProperty(b, 'scrollTop', { get() { return d.get.call(this); }, set(v) { d.set.call(this, v); window.__log.push(['set', v, d.get.call(this)]); }, configurable: true });
        b.addEventListener('scroll', () => window.__log.push(['scroll', d.get.call(b)]));
        window.__open = async () => { const { createPreviewShell } = await import('/js/shared/rankings/uploadPreview.js'); return createPreviewShell(() => document.getElementById('rankingsPreviewOverlay')); };
    });
    const out = await page.evaluate(async () => {
        const b = document.querySelector('#rankingsPreviewOverlay .preview-body');
        b.insertAdjacentHTML('beforeend', '<div style="height:1500px">x</div>');
        const wait = (ms) => new Promise(r => setTimeout(r, ms));
        const s = await window.__open(); s.open(); await wait(100); b.scrollTop = 200; await wait(100); s.close(); await wait(100); s.open(); await wait(200);
        return [window.__log, b.scrollTop];
    });
    log('preview', out);
});
test('select on focus', async ({ page }) => {
    await openApp(page, '/lineup/');
    await page.evaluate(() => {
        document.body.insertAdjacentHTML('afterbegin', '<div style="position:fixed;z-index:99999;top:100px;left:0"><button id="bb">b</button><input id="ii" value="Justin Jefferson"></div>');
        const i = document.getElementById('ii'); window.__l = []; let jf = false;
        const s = (w) => window.__l.push([w, i.selectionStart, i.selectionEnd, document.activeElement.id]);
        i.addEventListener('focus', () => { i.select(); jf = true; s('focus'); });
        for (const e of ['mousedown', 'mouseup', 'touchstart', 'touchend', 'blur', 'select']) i.addEventListener(e, () => s(e));
        i.addEventListener('click', () => { s('click-before'); if (jf) i.select(); jf = false; s('click'); });
    });
    await page.locator('#bb').focus(); await page.locator('#ii').click();
    log('sel', await page.evaluate(() => [window.__l, document.getElementById('ii').selectionStart, document.getElementById('ii').selectionEnd]));
    await page.keyboard.type('lamar'); log('typed', await page.locator('#ii').inputValue());
});
