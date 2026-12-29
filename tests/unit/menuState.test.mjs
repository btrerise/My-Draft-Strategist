// The menu open beside the page (improvements M15): js/menuState.js can't import, so the key each page gives it is checked here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { KEYS, isDeviceKey, isMdsOwnedKey, isMlsOwnedKey } from '../../js/shared/storage/keys.js';

const read = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8');

for (const [page, app, owned] of [['index.html', 'mds', isMdsOwnedKey], ['lineup/index.html', 'mls', isMlsOwnedKey]]) {
    test(`${page} runs js/menuState.js before its stylesheets, with its own key`, () => {
        const html = read(page), key = KEYS[app].menuCollapsed;
        const tag = html.match(/<script src="(?:\.\.\/)?js\/menuState\.js" data-storage-key="([^"]+)"><\/script>/);
        assert.equal(tag[1], key);
        assert.ok(tag.index < html.indexOf('rel="stylesheet"'));
        assert.ok(owned(key), 'in its app\'s backup');
        assert.ok(isDeviceKey(app, key), 'stays on this device when you send your data to another');
    });
}
