// Which Chromium the tests launch: the version this Playwright pins (153.0.8010.12 for 1.63.0), which is what CI installs.
//
// Claude Code cloud images preinstall Chromium under /opt/pw-browsers, and the folder names there don't say which version
// is inside: chromium_headless_shell-1243, where Playwright looks for 153, holds Chrome 159 (found in improvements S20,
// where it hid a bug that only 153 has). The image keeps the 153 build beside it, in headless_shell_as_downloaded. So in
// a cloud session this asks the browsers themselves (--version) and picks (improvements W20):
//   1. the headless shell as downloaded, if it's the pinned version;
//   2. else the one Playwright would launch by itself, when it's there;
//   3. else the newest preinstalled one (improvements S23: the pinned build once wasn't in the image, and every launch
//      failed with "Executable doesn't exist").
// `node render-env.mjs` says which version that is and whether it's CI's. The image can change again, so check there.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { chromium } from '@playwright/test';

const PREINSTALLED = '/opt/pw-browsers';
export const PREINSTALLED_CHROMIUM = `${PREINSTALLED}/chromium`;
const AS_DOWNLOADED = `${PREINSTALLED}/headless_shell_as_downloaded/chrome-headless-shell`;

/** Playwright's own entry for Chromium: { revision: '1243', browserVersion: '153.0.8010.12', ... }. */
export function pinnedChromium() {
    // browsers.json isn't in playwright-core's "exports", so read it next to the package.json.
    const core = dirname(createRequire(import.meta.url).resolve('playwright-core/package.json'));
    return JSON.parse(readFileSync(join(core, 'browsers.json'), 'utf8')).browsers.find((b) => b.name === 'chromium');
}

// "153.0.8010.12", from the browser's own --version. A browser that can't say stops the run: guessing could quietly put the
// tests on another version than CI's.
function versionOf(exe) {
    const out = execFileSync(exe, ['--version'], { encoding: 'utf8', timeout: 30_000, stdio: ['ignore', 'pipe', 'ignore'] });
    const version = out.match(/\d+\.\d+\.\d+\.\d+/)?.[0];
    if (!version) throw new Error(`${exe} --version says "${out.trim()}", with no version in it`);
    return version;
}

// The newest preinstalled headless shell (chromium_headless_shell-<revision>), which is what Playwright launches for
// headless runs, CI's included; full Chrome draws a few glyphs differently, so it's the second choice.
function preinstalledHeadlessShell() {
    let dirs = [];
    try { dirs = readdirSync(PREINSTALLED).filter(d => /^chromium_headless_shell-\d+$/.test(d)); } catch { return null; }
    dirs.sort((a, b) => Number(b.split('-')[1]) - Number(a.split('-')[1]));
    for (const d of dirs) {
        const exe = headlessShell(d.split('-')[1]);
        if (existsSync(exe)) return exe;
    }
    return null;
}

const headlessShell = (revision) => `${PREINSTALLED}/chromium_headless_shell-${revision}/chrome-headless-shell-linux64/chrome-headless-shell`;

/**
 * The executable to use instead of the one Playwright would launch by itself, or null to leave it to Playwright. Chosen once a
 * run: Playwright's workers get the answer through the environment, so they can't differ.
 */
export function chosenChromium() {
    process.env.TEST_CHROMIUM_CHOICE ??= choose() || 'playwright';
    return process.env.TEST_CHROMIUM_CHOICE === 'playwright' ? null : process.env.TEST_CHROMIUM_CHOICE;
}
function choose() {
    if (existsSync(AS_DOWNLOADED) && versionOf(AS_DOWNLOADED) === pinnedChromium().browserVersion) return AS_DOWNLOADED;
    let pinned = '';
    try { pinned = chromium.executablePath(); } catch { /* no registry entry: treat as missing */ }
    if (pinned && existsSync(pinned)) return null;
    return preinstalledHeadlessShell() || (existsSync(PREINSTALLED_CHROMIUM) ? PREINSTALLED_CHROMIUM : null);
}

/** launchOptions for a config or test.use(): { executablePath } when this picks the browser, else {}. */
export function chromiumLaunchOptions() {
    const exe = chosenChromium();
    return exe ? { executablePath: exe } : {};
}

/** The version the tests run on. Outside a cloud session Playwright installed it, so it's the pinned one. */
export function chromiumVersion() {
    const exe = chosenChromium() || headlessShell(pinnedChromium().revision); // left to Playwright: the one it launches
    return existsSync(exe) ? versionOf(exe) : pinnedChromium().browserVersion;
}
