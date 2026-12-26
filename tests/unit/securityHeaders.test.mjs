// The site's _headers file (improvements W9): Cloudflare Pages skips a line it can't read without failing the deploy,
// so a typo would drop a header silently.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const lines = read('_headers').split('\n').filter(l => l.trim() && !l.startsWith('#'));
const CSP = /^\s+Content-Security-Policy(?:-Report-Only)?: (.*)$/;

// { 'script-src': ["'self'", ...], ... }
const policy = () => Object.fromEntries(lines.find(l => CSP.test(l)).match(CSP)[1].split(';')
    .map(d => d.trim().split(/\s+/)).map(([name, ...sources]) => [name, sources]));

test('_headers: one rule for every path, with the security headers', () => {
    assert.deepEqual(lines.filter(l => !/^\s/.test(l)), ['/*']);
    const headers = lines.filter(l => /^\s/.test(l)).map(l => {
        const m = l.match(/^\s+([A-Za-z-]+): (\S.*)$/);
        assert.ok(m, `not a "Name: value" line: ${l}`);
        return [m[1], m[2]];
    });
    assert.equal(new Set(headers.map(([n]) => n.toLowerCase())).size, headers.length, 'a repeated header gets its values joined');
    assert.ok(lines.every(l => l.length <= 2000), 'Cloudflare Pages ignores a line over 2,000 characters');
    // The content rules have their own tests below; on trial (Report-Only) until the owner says to enforce them (improvements W12).
    const [csp, others] = [headers.filter(([n]) => /^Content-Security-Policy/.test(n)), headers.filter(([n]) => !/^Content-Security-Policy/.test(n))];
    assert.deepEqual(csp.map(([n]) => n), ['Content-Security-Policy-Report-Only']);
    assert.deepEqual(Object.fromEntries(others), {
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'strict-origin-when-cross-origin',
        'X-Frame-Options': 'DENY',
        'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    });
});

test('content rules: the fixed ones are there, and scripts are never allowed wholesale', () => {
    const p = policy();
    assert.deepEqual(p['default-src'], ["'self'"]);
    assert.deepEqual(p['object-src'], ["'none'"]);
    assert.deepEqual(p['base-uri'], ["'self'"]);
    assert.deepEqual(p['frame-ancestors'], ["'none'"]);
    // Anyone can publish to these hosts, so only a library's own folder is allowed, at one exact version.
    for (const src of p['script-src']) {
        assert.doesNotMatch(src, /unsafe|\*|^https?:$/, src);
        if (/cdnjs|jsdelivr/.test(src)) assert.match(src, /^https:\/\/[^/]+\/.+@?\d+\.\d+\.\d+\/$/, src);
    }
});

test('content rules: every inline script on the pages is allowed by its hash, and no hash is left over', () => {
    const hashes = new Map();
    for (const page of ['index.html', 'lineup/index.html', 't-score/index.html', '404.html']) {
        const html = read(page).replace(/<!--[\s\S]*?-->/g, '');
        for (const [, attrs, code] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
            if (/\ssrc=/.test(attrs) || /application\/ld\+json/.test(attrs)) continue; // a file, or data the browser doesn't run
            hashes.set(`'sha256-${createHash('sha256').update(code).digest('base64')}'`, page);
        }
    }
    const allowed = policy()['script-src'].filter(s => s.startsWith("'sha256-"));
    for (const [hash, page] of hashes) {
        assert.ok(allowed.includes(hash), `${page} has an inline script that _headers doesn't allow: add ${hash} to script-src`);
    }
    assert.deepEqual(allowed.filter(h => !hashes.has(h)), [], "hashes in _headers that match no inline script any more: remove them");
});
