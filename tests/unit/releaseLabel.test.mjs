// The release in the apps' version line (js/shared/ui/releaseLabel.js, improvements F61).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { releaseOf, releaseInSource } from '../../js/shared/ui/releaseLabel.js';
import { cacheNameOf } from '../../scripts/check-cache-name.mjs';

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');

test('only this site\'s cache names have a release', () => {
    assert.equal(releaseOf('draft-strategist-v2.10.128'), 'v2.10.128');
    for (const other of ['draft-strategist-v2.10', 'other-v1.2.3', '', undefined]) assert.equal(releaseOf(other), null);
});

test('it reads the real sw.js, past the comments that mention CACHE_NAME', () => {
    assert.equal(`draft-strategist-${releaseInSource(read('sw.js'))}`, cacheNameOf(read('sw.js')));
    assert.equal(releaseInSource('<!DOCTYPE html>'), null);
});

test('no page has a version typed into its version line', () => {
    for (const page of ['index.html', 'lineup/index.html']) {
        assert.match(read(page), /data-action="tapVersion">My (Draft|Lineup) Strategist<span data-release><\/span><\/div>/);
    }
});
