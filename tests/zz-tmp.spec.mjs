import { test } from '@playwright/test';
const look = () => { const b = document.body, s = getComputedStyle(b); return JSON.stringify({ bg: s.backgroundColor, color: s.color, pad: s.paddingBottom, font: s.fontFamily.slice(0, 12), ox: s.overflowX, anim: document.getAnimations().map(a => [a.constructor.name, a.transitionProperty || a.animationName, a.playState, a.effect?.target?.tagName, String(a.currentTime)]).slice(0, 5), vis: document.visibilityState, vt: !!document.activeViewTransition }); };
const px = async (page) => { const b = (await page.screenshot({ clip: { x: 2, y: 300, width: 4, height: 4 } })).toString('base64'); return page.evaluate(async d => { const i = new Image(); i.src = 'data:image/png;base64,' + d; await i.decode(); const c = document.createElement('canvas').getContext('2d'); c.drawImage(i, 0, 0); return [...c.getImageData(1, 1, 1, 1).data].join(); }, b).catch(e => e.message.slice(0, 80)); };
const RE = /\/js\/(mds|mls|tscore|shared)\/|\/js\/boot\.js/;
for (const [v, paths] of [['mds', ['/', '/', '/lineup/']], ['mls', ['/lineup/', '/']], ['ts', ['/t-score/', '/']], ['mds-nofont', ['/']], ['mds-reduced', ['/']], ['mds-dark', ['/']]])
    test(v, async ({ page }) => {
        if (v === 'mds-reduced') await page.emulateMedia({ reducedMotion: 'reduce' });
        if (v !== 'mds-dark') await page.addInitScript(() => localStorage.setItem('shared_theme', 'light'));
        if (v === 'mds-nofont') await page.route(/\/fonts\//, r => r.abort());
        await page.route(RE, r => r.fulfill({ contentType: 'text/javascript', body: '' }));
        for (const p of paths) {
            await page.goto(p);
            console.log('@@', v, p, await page.evaluate(look));
            console.log('@@', v, p, 'pixel', await px(page), 'after', await page.evaluate(look));
            await page.evaluate(() => { document.body.style.zoom = '1.0001'; });
            console.log('@@', v, p, 'restyled', await page.evaluate(look));
        }
    });
