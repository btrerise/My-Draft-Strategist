// Every image export draws through drawImage (js/shared/ui/exportImage.js, improvements F60): a direct html2canvas() call would
// copy the whole page again and fail on a color-mix() color.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const JS = new URL('../../js/', import.meta.url);

test('only exportImage.js calls html2canvas', () => {
    const callers = readdirSync(JS, { recursive: true })
        .filter(f => f.endsWith('.js'))
        .filter(f => /^(?!\s*(\/\/|\*)).*\bhtml2canvas\(/m.test(readFileSync(new URL(f.replaceAll('\\', '/'), JS), 'utf8')));
    assert.deepEqual(callers.map(f => f.replaceAll('\\', '/')), ['shared/ui/exportImage.js']);
});
