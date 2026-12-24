// The app icons and logos (improvements F43): each manifest icon is really the size it claims, Draft Strategist has a
// maskable one (Android draws an icon without one small, inside a white circle), a manifest's colors match its page's,
// and no page loads the two big Canva exports the small logos are made from.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const read = file => readFileSync(join(ROOT, file), 'utf8');
const APPS = [
    { manifest: 'manifest.json', page: 'index.html' },
    { manifest: 'lineup/manifest.json', page: 'lineup/index.html' },
];

/** A PNG's "WIDTHxHEIGHT", from its header. */
function pngSize(file) {
    const bytes = readFileSync(file);
    assert.equal(bytes.toString('latin1', 1, 4), 'PNG', `${file} is a PNG`);
    return `${bytes.readUInt32BE(16)}x${bytes.readUInt32BE(20)}`;
}

for (const { manifest, page } of APPS) {
    const data = JSON.parse(read(manifest));

    test(`${manifest}: every icon is the size it says`, () => {
        for (const icon of data.icons) {
            assert.equal(pngSize(join(ROOT, dirname(manifest), icon.src)), icon.sizes, icon.src);
        }
    });

    test(`${manifest}: its colors match ${page}'s theme-color`, () => {
        const themeColor = read(page).match(/<meta name="theme-color" content="([^"]+)"/)[1];
        assert.equal(data.theme_color, themeColor);
        assert.equal(data.background_color, themeColor);
    });
}

test('Draft Strategist has 192 and 512 px icons and a maskable one', () => {
    const icons = JSON.parse(read('manifest.json')).icons.map(icon => `${icon.sizes} ${icon.purpose}`);
    assert.deepEqual(icons, ['192x192 any', '512x512 any', '512x512 maskable']);
});

test('the pages show the small logos, not the big exports they are made from', () => {
    for (const page of ['index.html', 't-score/index.html', '404.html']) {
        const loaded = [...read(page).matchAll(/<(?:img|link)\b[^>]*\b(?:src|href)="[^"]*images\/([^"]+)"/g)].map(m => m[1]);
        assert.ok(loaded.length, `${page} shows a logo`);
        for (const image of loaded) {
            const kb = statSync(join(ROOT, 'images', image)).size / 1024;
            assert.ok(kb < 40, `${page} loads images/${image}, ${Math.round(kb)} KB`);
        }
    }
});
