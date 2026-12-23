// TEMPORARY (improvements W7): measures which specs pass in WebKit. Not for main.
import { defineConfig, devices } from '@playwright/test';
import base from './playwright.config.mjs';
const { launchOptions, ...use } = base.use;
export default defineConfig({
    ...base,
    use,
    testIgnore: ['visual.spec.mjs', 'tools/**'],
    reporter: [['list'], ['json', { outputFile: 'webkit-results.json' }]],
    retries: 1,
    projects: [{ name: 'phone', use: { ...devices['iPhone 15'], viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 } }],
});
