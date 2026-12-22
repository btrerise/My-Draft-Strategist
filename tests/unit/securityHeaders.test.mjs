// The site's _headers file (improvements W9): Cloudflare Pages skips a line it can't read without failing the deploy,
// so a typo would drop a header silently.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const lines = readFileSync(new URL('../../_headers', import.meta.url), 'utf8').split('\n')
    .filter(l => l.trim() && !l.startsWith('#'));

test('_headers: one rule for every path, with the security headers', () => {
    assert.deepEqual(lines.filter(l => !/^\s/.test(l)), ['/*']);
    const headers = lines.filter(l => /^\s/.test(l)).map(l => {
        const m = l.match(/^\s+([A-Za-z-]+): (\S.*)$/);
        assert.ok(m, `not a "Name: value" line: ${l}`);
        return [m[1], m[2]];
    });
    assert.equal(new Set(headers.map(([n]) => n.toLowerCase())).size, headers.length, 'a repeated header gets its values joined');
    assert.deepEqual(Object.fromEntries(headers), {
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'strict-origin-when-cross-origin',
        'X-Frame-Options': 'DENY',
        'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    });
});
