// The light theme (improvements M19): js/theme.js can't import, so what it spells itself is checked here against its sources.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { KEYS, isMdsOwnedKey, isMlsOwnedKey } from '../../js/shared/storage/keys.js';

const read = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8');
const css = read('css/base.css').replace(/\/\*[\s\S]*?\*\//g, '');
const dark = css.match(/:root \{([\s\S]*?)\n\}/)[1];
const light = css.match(/:root\[data-theme="light"\] \{([\s\S]*?)\n\}/)[1];
const colors = (block) => Object.fromEntries([...block.matchAll(/--c-([\w-]+): (\d+ \d+ \d+);/g)].map(m => [m[1], m[2]]));

test('js/theme.js reads the registry\'s key, which is in neither app\'s backup', () => {
    assert.ok(read('js/theme.js').includes(`localStorage.getItem('${KEYS.shared.theme}')`));
    assert.ok(read('js/theme.js').includes(`e.key !== '${KEYS.shared.theme}'`));
    assert.equal(isMdsOwnedKey(KEYS.shared.theme) || isMlsOwnedKey(KEYS.shared.theme), false);
});

test('every page runs it before its stylesheets', () => {
    for (const page of ['index.html', 'lineup/index.html', 't-score/index.html']) {
        const html = read(page);
        const at = html.search(/<script src="(?:\.\.\/)?js\/theme\.js"><\/script>/);
        assert.ok(at > html.indexOf('name="theme-color"') && at < html.indexOf('rel="stylesheet"'), page);
    }
});

test('every color has a light value, but the few that are the same in both', () => {
    const [d, l] = [colors(dark), colors(light)];
    assert.deepEqual(Object.keys(d).filter(name => !(name in l)), ['white', 'egg-purple', 'egg-gold']);
    assert.deepEqual(Object.keys(l).filter(name => !(name in d)), []);
});

test('the browser bar\'s two colors are the page\'s', () => {
    const hex = (channels) => '#' + channels.split(' ').map(n => (+n).toString(16).padStart(2, '0')).join('');
    const [, onLight, onDark] = read('js/theme.js').match(/light \? '(#\w+)' : '(#\w+)'/);
    assert.deepEqual([onLight, onDark], [hex(colors(light).page), hex(colors(dark).page)]);
});
