// openApp() itself (improvements W21): a page that goes quiet for over half a second while it's still loading, as Safari's engine does on
// the first page a CI machine opens. Playwright's 'networkidle' then never came, which hung the Safari checks.
import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { openApp, expectClean } from './helpers.mjs';

const MAIN = readFileSync(new URL('../js/mds/main.js', import.meta.url), 'utf8');
// The page busy for 1.5 s, which holds 'load' back. An event's timeStamp, because the tests' fixed clock stops Date and performance.
const PAUSE = "{ const now = () => new Event('x').timeStamp, from = now(); while (now() - from < 1500); }";

/** Opens Draft Strategist with `extra` run at the end of its main module, so before 'load'. Returns the page's state and the queries asked for. */
async function open(page, extra) {
    const asked = [];
    page.on('request', (r) => asked.push(new URL(r.url()).search));
    const state = await openApp(page, '/', {
        beforeGoto: () => page.route(/\/js\/mds\/main\.js$/, (r) => r.fulfill({ contentType: 'text/javascript', body: `${MAIN}\n${extra}` })),
    });
    return { state, asked };
}

test('a page that pauses while loading, then asks for more: openApp ends, and so does a later wait for a quiet network', async ({ page }) => {
    const { state, asked } = await open(page, `${PAUSE}\n{ const x = new XMLHttpRequest(); x.open('GET', '/robots.txt?more', false); x.send(); }`);
    expect(asked).toContain('?more');
    await page.waitForLoadState('networkidle', { timeout: 5000 });
    await expectClean(page, state);
});

test('a page that pauses right before it has loaded: openApp still waits for what it asks for just after', async ({ page }) => {
    const { state, asked } = await open(page, `addEventListener('load', () => setTimeout(() => fetch('/robots.txt?late').then(r => r.text()), 200));\n${PAUSE}`);
    expect(asked).toContain('?late');
    await expectClean(page, state);
});
