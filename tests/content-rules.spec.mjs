// The site's content rules (the CSP in _headers, improvements W12). serve.mjs sends them, so every spec already fails when a page
// breaks one (preparePage collects it). This one covers what the others don't: that a break is noticed at all, and the outside
// services the tests otherwise block (MathJax's fonts, Google's redirect to googleusercontent.com, player photos, Umami).
import { test, expect } from '@playwright/test';
import { openApp } from './helpers.mjs';

const breaks = (errors) => errors.filter((e) => e.startsWith('content rules'));

for (const path of ['/', '/lineup/', '/t-score/']) {
    test(`${path}: a script, an image or a request the rules don't list is reported`, async ({ page }) => {
        const { errors } = await openApp(page, path);
        await page.evaluate(() => {
            const inline = document.createElement('script');
            inline.textContent = 'window.__planted = 1';
            const outside = document.createElement('script');
            outside.src = 'https://cdnjs.cloudflare.com/ajax/libs/other-library/1.0.0/x.js';
            const img = document.createElement('img');
            img.src = 'https://example.com/x.png';
            document.head.append(inline, outside, img);
            fetch('https://example.com/x').catch(() => {});
        });
        for (const what of [/inline script/, /other-library/, /example\.com\/x\.png/, /example\.com\/x'/]) {
            await expect.poll(() => breaks(errors).some((e) => what.test(e)), String(what)).toBe(true);
        }
    });

    test(`${path}: the services the site uses are allowed`, async ({ page }) => {
        const { errors } = await openApp(page, path);
        await page.evaluate(async () => {
            const load = (tag, props) => new Promise((done) => {
                const el = Object.assign(document.createElement(tag), props);
                el.onload = el.onerror = done;
                document.body.append(el);
            });
            await Promise.all([
                load('script', { src: 'https://cloud.umami.is/script.js' }),
                load('script', { src: 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js' }),
                load('script', { src: 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js' }),
                load('script', { src: 'https://cdn.jsdelivr.net/npm/mathjax@3/es5/tex-mml-chtml.js' }),
                load('img', { src: 'https://sleepercdn.com/content/nfl/players/thumb/4046.jpg' }),
                load('img', { src: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=' }),
                new FontFace('mj', 'url(https://cdn.jsdelivr.net/npm/mathjax@3/es5/output/chtml/fonts/woff-v2/MathJax_Main-Regular.woff)').load().catch(() => {}),
                ...['https://api.sleeper.app/v1/state/nfl', 'https://api.sleeper.com/projections/nfl/2026/2', 'https://docs.google.com/spreadsheets/x',
                    'https://doc-0o-04-sheets.googleusercontent.com/pub/x', 'https://gateway.umami.is/api/send'].map((u) => fetch(u).catch(() => {})),
            ]);
        });
        expect(breaks(errors)).toEqual([]);
    });
}
