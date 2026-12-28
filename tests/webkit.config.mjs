// The phone specs in WebKit, the engine behind Safari and every browser on an iPhone or iPad (improvements W7):
//   npx playwright test -c webkit.config.mjs [spec]
// Everything but the screenshots, which would need baselines of their own. A config of its own rather than a third
// project, so `npx playwright test` and `npm run check` stay as they were; the project is still called "phone" because
// the specs ask for that name. CI runs it on every pull request (.github/workflows/check.yml, `webkit`).
//
// Cloud sessions have no WebKit and can't install one (never run `playwright install` there), so there this says so in
// one line and stops. In CI a missing WebKit is an error.
import { existsSync } from 'node:fs';
import { defineConfig, devices, webkit } from '@playwright/test';

if (!existsSync(webkit.executablePath())) {
    console.log("WebKit isn't installed here, so the Safari checks are skipped. CI runs them on the pull request (docs/TESTING.md, \"Safari's engine\").");
    process.exit(process.env.CI ? 1 : 0);
}

// Enforced, not on trial: WebKit ignores a Report-Only policy that has nowhere to report to, so on trial a page that
// breaks the content rules (_headers) would go unnoticed here (serve.mjs reads this).
process.env.CSP = 'enforce';

const { default: base } = await import('./playwright.config.mjs');
// Without Chromium's launch options, and with the site's animations on: the pull request's one run that has them in every spec.
const { launchOptions, contextOptions, ...use } = base.use;

export default defineConfig({
    ...base,
    testIgnore: 'visual.spec.mjs',
    // CI's machines run WebKit slower than Chromium.
    expect: { timeout: 10_000 },
    use,
    // A test that passes the second time is listed as flaky and doesn't fail the check: now and then WebKit's first page on a
    // CI machine never finishes loading.
    retries: process.env.CI ? 1 : 0,
    projects: [{ name: 'phone', use: { ...devices['iPhone 15'], viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 } }],
});
