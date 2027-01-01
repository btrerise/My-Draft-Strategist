import { availableParallelism } from 'node:os';
import { defineConfig } from '@playwright/test';
import { chromiumLaunchOptions } from './browser.mjs';

const PORT = 4173;

// Let page.context().route() see the service worker's own requests (Chromium only shows them with this flag). Only the
// sw-*.spec.mjs specs and part of release-label.spec.mjs allow service workers; every other spec blocks them (serviceWorkers below).
process.env.PW_EXPERIMENTAL_SERVICE_WORKER_NETWORK_EVENTS = '1';

export default defineConfig({
    testDir: '.',
    testMatch: /.*\.spec\.mjs$/,
    fullyParallel: true,
    // Playwright's own default is half the cores, which left half of a CI machine or a cloud session (4 cores) idle.
    // At most 4, so a bigger computer stays usable.
    workers: Math.min(4, availableParallelism()),
    // CI lists every test and also writes an HTML report, which .github/workflows/check.yml uploads when a test fails.
    // Elsewhere (cloud sessions, laptops) the dot reporter (one character per test; Playwright's line reporter prints every test on its own line when piped) keeps a passing run to a few lines; failures print in full.
    reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : [['dot']],
    timeout: 30_000,
    // Baselines are per platform: fallback fonts (Google Fonts is blocked in tests) render differently on
    // each OS. Only Linux's are committed (CI and the Claude Code cloud sessions run Linux); on Windows or
    // macOS run `npx playwright test --ignore-snapshots` (docs/TESTING.md).
    snapshotPathTemplate: '{testDir}/baselines/{platform}/{projectName}/{arg}{ext}',
    // Screenshot tolerance (owner's decision after refactor 0C, which made rendering repeatable): any colour
    // change counts (threshold 0), and at most 10 pixels may differ. pixelmatch still skips pixels it detects
    // as anti-aliasing. Was maxDiffPixelRatio 0.002 with the default threshold 0.2.
    expect: {
        toHaveScreenshot: { maxDiffPixels: 10, threshold: 0, animations: 'disabled', caret: 'hide', stylePath: './hide-transient.css' },
    },
    use: {
        baseURL: `http://localhost:${PORT}`,
        serviceWorkers: 'block',
        // Reduce Motion unless a spec asks for MOTION (helpers.mjs): drawing the animations took about a third of the
        // processor time of the specs measured (docs/TESTING.md, "Animations"). TEST_MOTION=1 turns them on everywhere; CI does that on main, after each merge.
        contextOptions: { reducedMotion: process.env.TEST_MOTION ? 'no-preference' : 'reduce' },
        deviceScaleFactor: 1,
        // The Chromium version CI runs, also in a cloud session, whose image has a newer one in its place (browser.mjs).
        launchOptions: chromiumLaunchOptions(),
    },
    projects: [
        { name: 'desktop', use: { viewport: { width: 1280, height: 900 } } },
        { name: 'phone', use: { viewport: { width: 390, height: 844 }, hasTouch: true } },
    ],
    webServer: {
        command: `node serve.mjs`,
        env: { PORT: String(PORT) },
        url: `http://localhost:${PORT}/index.html`,
        reuseExistingServer: true,
    },
});
