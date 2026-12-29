import { test } from '@playwright/test';
const look = () => { const b = getComputedStyle(document.body), h = document.documentElement; return JSON.stringify({ ready: document.readyState, theme: h.dataset.theme, bg: b.backgroundColor, img: b.backgroundImage.slice(0,60), page: getComputedStyle(h).getPropertyValue('--c-page'), bgvar: getComputedStyle(h).getPropertyValue('--bg-color'), htmlbg: getComputedStyle(h).backgroundColor, margin: b.margin, cls: h.className, sheets: [...document.styleSheets].map(s => { try { return (s.href || 'inline').slice(-14) + ':' + s.cssRules.length; } catch (e) { return s.href + e.name; } }) }); };
for (const v of ['plain', 'light', 'light+abort', 'light+empty', 'dark+empty', 'light+empty+outside'])
    test(v, async ({ page }) => {
        page.on('requestfailed', r => console.log(v, 'FAILED', r.url().slice(0, 90), r.failure()?.errorText));
        page.on('console', m => console.log(v, 'CONSOLE', m.text().slice(0, 200)));
        page.on('pageerror', e => console.log(v, 'ERR', e.message.slice(0, 200)));
        if (v.includes('light')) await page.addInitScript(() => localStorage.setItem('shared_theme', 'light'));
        if (v.includes('abort')) await page.route(/\/js\/(mds|mls|tscore|shared)\/|\/js\/boot\.js/, r => r.abort());
        if (v.includes('empty')) await page.route(/\/js\/(mds|mls|tscore|shared)\/|\/js\/boot\.js/, r => r.fulfill({ contentType: 'text/javascript', body: '' }));
        if (v.includes('outside')) await page.route(/^https?:\/\/(?!localhost[:/])/, r => r.abort());
        for (const p of ['/', '/lineup/', '/t-score/']) {
            await page.goto(p).catch(e => console.log(v, p, 'GOTO', e.message.slice(0, 200)));
            console.log(v, p, await page.evaluate(look));
            await page.waitForTimeout(1500);
            console.log(v, p, 'later', await page.evaluate(look));
        }
    });
