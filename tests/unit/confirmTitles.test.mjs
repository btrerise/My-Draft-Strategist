// Every confirm window's headline says what it does (improvements M5); showConfirm's "Are you sure?" is only a fallback.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const JS = fileURLToPath(new URL('../../js/', import.meta.url));

test('every showConfirm call has a title', () => {
    let calls = 0;
    for (const file of readdirSync(JS, { recursive: true }).filter(f => f.endsWith('.js') && !f.startsWith('vendor') && f !== 'shared/ui/confirm.js')) {
        const src = readFileSync(JS + file, 'utf8');
        for (const { index } of src.matchAll(/\bshowConfirm\(/g)) {
            calls++;
            const call = src.slice(index, src.indexOf('confirmText', index));
            assert.match(call, /\btitle: /, `${file}: ${src.slice(index, index + 80)}`);
        }
    }
    assert.ok(calls > 10, 'found the calls');
});
