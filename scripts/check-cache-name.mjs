#!/usr/bin/env node
// Checks that this branch's CACHE_NAME (sw.js) is higher than main's (improvements W11).
//
//   git fetch origin main && node scripts/check-cache-name.mjs
//
// Browsers keep serving the old files until CACHE_NAME changes, so a pull request that changes a file the site serves
// has to raise it. This script only compares the two; which pull requests need it is decided by the `changes` job in
// .github/workflows/check.yml, beside its docs-only list. Compares with origin/main, or the ref given as an argument.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

/** 'draft-strategist-v2.10.88' from sw.js's text, or null. */
export function cacheNameOf(swSource) {
    return swSource.match(/^\s*const\s+CACHE_NAME\s*=\s*['"]([^'"]+)['"]/m)?.[1] ?? null;
}

/** [2, 10, 88] from a cache name, or null when it doesn't end in a vX.Y.Z version. */
export function versionOf(cacheName) {
    const m = cacheName?.match(/v(\d+)\.(\d+)\.(\d+)$/);
    return m ? m.slice(1).map(Number) : null;
}

/** Above 0 when version a is higher than b, compared part by part (2.10.9 is lower than 2.10.84). */
export function compareVersions(a, b) {
    const i = a.findIndex((n, k) => n !== b[k]);
    return i === -1 ? 0 : a[i] - b[i];
}

/** null when the branch's CACHE_NAME is higher than main's, else what's wrong and how to fix it. */
export function cacheNameProblem(branchSw, mainSw) {
    const branch = cacheNameOf(branchSw);
    const main = cacheNameOf(mainSw);
    const branchVersion = versionOf(branch);
    const mainVersion = versionOf(main);
    if (!branchVersion) return `couldn't read a vX.Y.Z CACHE_NAME in this branch's sw.js (found ${branch})`;
    if (!mainVersion) return `couldn't read a vX.Y.Z CACHE_NAME in main's sw.js (found ${main})`;
    if (compareVersions(branchVersion, mainVersion) > 0) return null;
    const next = `v${mainVersion[0]}.${mainVersion[1]}.${mainVersion[2] + 1}`;
    return `CACHE_NAME in sw.js is ${branch}, and main's is ${main}. This branch changes files the site serves, so raise it to ${next} or higher, or browsers keep the old files.`;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    const ref = process.argv[2] || 'origin/main';
    let mainSw;
    try {
        mainSw = execFileSync('git', ['show', `${ref}:sw.js`], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    } catch (e) {
        console.error(`check-cache-name: couldn't read sw.js from ${ref} (git fetch origin main first): ${e.stderr || e.message}`);
        process.exit(1);
    }
    const branchSw = readFileSync(join(ROOT, 'sw.js'), 'utf8');
    const problem = cacheNameProblem(branchSw, mainSw);
    if (problem) {
        // On GitHub, ::error:: puts the message on the pull request's checks page.
        console.error(`${process.env.GITHUB_ACTIONS ? '::error file=sw.js::' : 'check-cache-name: '}${problem}`);
        process.exit(1);
    }
    console.log(`check-cache-name: OK (${cacheNameOf(branchSw)}, above ${ref}'s ${cacheNameOf(mainSw)})`);
}
