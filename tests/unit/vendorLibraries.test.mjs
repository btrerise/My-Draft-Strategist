// The libraries in js/vendor/ (improvements Q2e) are their publishers' files, byte for byte.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';

const VENDOR = new URL('../../js/vendor/', import.meta.url);
const SHA256 = {
    'papaparse.min.js': 'b8e870c5d2b29772f10c9fa9a693c8b896aac8540ed6701e3cc6304c683febdb',
    'html2canvas.min.js': 'e87e550794322e574a1fda0c1549a3c70dae5a93d9113417a429016838eab8cb',
    'xlsx.full.min.js': 'cc015130aa8521e7f088f88898eba949ccdcbfb38df0bd129b44b7273c3a6f41',
};

test('js/vendor/: every library is the published file its README names', () => {
    const files = readdirSync(VENDOR).filter(f => f.endsWith('.js')).sort();
    assert.deepEqual(files, Object.keys(SHA256).sort());
    const readme = readFileSync(new URL('README.md', VENDOR), 'utf8');
    for (const file of files) {
        assert.equal(createHash('sha256').update(readFileSync(new URL(file, VENDOR))).digest('hex'), SHA256[file], file);
        assert.ok(readme.includes(`\`${file}\``), `${file} isn't in js/vendor/README.md`);
    }
});
