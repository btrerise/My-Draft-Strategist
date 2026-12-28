// Keeps every color and corner on a token (improvements M14; css/base.css, COLOR, SURFACES and CORNERS in :root), so the
// light theme is a second set of values. In the stylesheets, the pages' markup and the scripts' markup:
// - a color is rgb(var(--c-…)), with "/ alpha" for a tint, or one of the named tokens built from them;
// - a border-radius is var(--corner-…), 0 or inherit;
// - black is only for shadows and scrims, never a box's own background (nested means lighter).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const read = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8');
const js = (dir) => readdirSync(new URL(`../../${dir}`, import.meta.url), { recursive: true }).filter(f => f.endsWith('.js')).map(f => `${dir}/${f}`);
const CSS = ['css/base.css', 'css/mds.css', 'css/mls.css', 'css/tscore.css'];
const MARKUP = ['index.html', 'lineup/index.html', 't-score/index.html', '404.html', ...js('js/mds'), ...js('js/mls'), ...js('js/tscore'), ...js('js/shared')];
// js/boot.js isn't here: its error banner must show when the stylesheets didn't load.

const ALLOWED = {
    'js/shared/ui/easterEggs.js': ['#9a4a16', '#fff'], // a drawn football
};

const root = read('css/base.css').match(/:root \{([\s\S]*?)\n\}/)[1];
// Comments and data: URLs (an SVG in one can't read a token) aren't checked.
const css = (f) => read(f).replace(f === 'css/base.css' ? root : '\0', '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/url\("data:[^"]*"\)/g, '');
const markup = (f) => read(f).replace(/<meta name="theme-color"[^>]*>/g, '').replace(/^\s*(\/\/|\*|\/\*).*$/gm, '').replace(/<!--[\s\S]*?-->/g, '').replace(/([;{,)]|\s)\/\/ .*$/gm, '$1');
const LITERAL = /(?<![&\w/])#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b(?![-\w])|\b(?:rgba?|hsla?)\(\s*\d[^)]*\)/gi;
// In markup a # also starts an id or a player's rank ("#101"), so only one in a color's place counts.
const IN_PLACE = /(?:(?:color|background|border(?:-\w+)*|fill|stroke|shadow)["']?\s*[:=][^;"`]*?)((?<![&\w/])#(?:[0-9a-f]{6}|[0-9a-f]{3})\b)/gi;

// Not a color, but the same sweep: with a [style] selector anywhere, Safari's engine looks at it again for every inline style
// that changes, and an image export writes thousands (a lineup image took 10 s instead of 1; improvements M12).
test('no selector reads the style attribute', () => {
    for (const f of CSS) assert.deepEqual(css(f).match(/\[style\b[^\]]*\]/g), null, `${f}: use a class, [hidden] or :has() instead`);
});

test('every color is a token', () => {
    const bad = [];
    for (const f of CSS) for (const [m] of css(f).matchAll(LITERAL)) bad.push(`${f}: ${m}`);
    for (const f of CSS) for (const [m] of css(f).matchAll(/(?:color|background|border|fill|stroke)[\w-]*:[^;{}]*(?<![-\w])(?:white|black)(?![-\w])/g)) bad.push(`${f}: ${m}`);
    for (const f of MARKUP) {
        const found = [...markup(f).matchAll(IN_PLACE)].map(m => m[1]).concat([...markup(f).matchAll(/\brgba?\(\s*\d[^)]*\)/g)].map(m => m[0]));
        for (const v of found) if (!ALLOWED[f]?.includes(v)) bad.push(`${f}: ${v}`);
    }
    assert.deepEqual(bad, [], 'use rgb(var(--c-…)) or a named token (css/base.css, COLOR), or add a token');
});

test('every token used is set', () => {
    const missing = new Set();
    for (const f of [...CSS, ...MARKUP]) {
        for (const [, name] of read(f).matchAll(/var\((--(?:c|corner|surface)-[\w-]+)/g)) if (!root.includes(`${name}: `)) missing.add(`${f}: ${name}`);
    }
    assert.deepEqual([...missing], []);
});

test('every corner is on Material 3\'s scale', () => {
    const scale = Object.fromEntries([...root.matchAll(/--corner-([\w-]+): (\d+)px;/g)].map(m => [m[1], +m[2]]));
    assert.deepEqual(scale, { xs: 4, s: 8, m: 12, l: 16, 'l-plus': 20, xl: 28, full: 999 });
    const ok = /^(?:(?:var\(--corner-[\w-]+\)|0|inherit)\s*)+(?:!important)?$/;
    const bad = [];
    for (const f of [...CSS, ...MARKUP]) {
        const src = f.endsWith('.css') ? css(f) : markup(f);
        for (const [, v] of src.matchAll(/border(?:-\w+)*-radius:\s*([^;}"'`]+)/g)) if (!v.startsWith('${') && !ok.test(v.trim())) bad.push(`${f}: ${v.trim()}`);
    }
    assert.deepEqual(bad, [], 'use a --corner-… token (css/base.css, CORNERS)');
});

test('no box is darker than what it sits on', () => {
    const bad = [];
    for (const f of [...CSS, ...MARKUP]) {
        for (const [m] of (f.endsWith('.css') ? css(f) : markup(f)).matchAll(/background(?:-color)?:[^;"`}]*--c-shadow[^;"`}]*/g)) bad.push(`${f}: ${m}`);
    }
    assert.deepEqual(bad.filter(b => !/scrim|backdrop/.test(b)), [], 'use --surface-inset or --surface-raise (css/base.css, SURFACES)');
});
