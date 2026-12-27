// Keeps the text sizes on Material 3's type scale (improvements M7; css/base.css, TYPE SCALE in :root).
//
// In css/base.css, css/mds.css and css/tscore.css, and in the markup of Draft Strategist, T-Score and the 404 page, a
// font-size is a var(--type-…) token, or on an ALLOWED line below with its reason. A shared rule may read
// var(--ls-size-…, var(--type-…)): only css/mls.css defines those, so Lineup Strategist keeps its old sizes until M8.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const read = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8');
const css = (f) => read(f).replace(/\/\*[\s\S]*?\*\//g, '');
const js = (dir) => readdirSync(new URL(`../../${dir}`, import.meta.url)).filter(f => f.endsWith('.js')).map(f => `${dir}/${f}`);

// Material's md.sys.typescale: size and line height in px, at 16px to the rem.
const SCALE = {
    'label-s': [11, 16], 'label-m': [12, 16], 'body-s': [12, 16], 'label-l': [14, 20], 'body-m': [14, 20], 'title-s': [14, 20],
    'body-l': [16, 24], 'title-m': [16, 24], 'title-l': [22, 28], 'headline-s': [24, 32], 'headline-m': [28, 36],
    'headline-l': [32, 40], 'display-s': [36, 44],
};

const ALLOWED = {
    'css/base.css': [
        'clamp(1.2rem, 6.6vw, 1.6rem)', // the one-time code: as big as fits its 14 characters on one line (S69)
        'var(--ls-size-10-5px, 11px)', 'var(--ls-size-11-5px, 12px)', // the weekly bars' words, in a drawing of fixed width
    ],
    'js/mds/tracker.js': ['1.15rem', '1.1rem'], // the queue's star and drag grip: text characters drawn as icons
};

test('the type tokens are Material 3\'s sizes and line heights', () => {
    const base = css('css/base.css');
    for (const [name, sizes] of Object.entries(SCALE)) {
        ['', '-line'].forEach((suffix, i) => {
            const m = base.match(new RegExp(`--type-${name}${suffix}: ([\\d.]+)rem;`));
            assert.ok(m, `--type-${name}${suffix} is set in rem`);
            assert.equal(m[1] * 16, sizes[i], `--type-${name}${suffix}`);
        });
    }
});

test('every font-size is a type token', () => {
    const files = ['css/base.css', 'css/mds.css', 'css/tscore.css', 'index.html', 't-score/index.html', '404.html',
        ...js('js/mds'), ...js('js/tscore'), ...js('js/shared/ui')];
    const token = new RegExp(`^(var\\(--ls-size-[\\w-]+, )?var\\(--type-(${Object.keys(SCALE).join('|')})\\)\\)?( !important)?$`);
    const bad = [];
    for (const f of files) {
        const src = f.endsWith('.css') ? css(f) : read(f);
        for (const [, value] of src.matchAll(/font-size:\s*([^;}"'`]+)/g)) {
            const v = value.trim();
            if (v.startsWith('${') || v === 'inherit') continue; // the export canvas copies a measured size
            if (!token.test(v) && !ALLOWED[f]?.includes(v)) bad.push(`${f}: ${v}`);
        }
    }
    assert.deepEqual(bad, [], 'use a --type-… token (css/base.css, TYPE SCALE), or list it in ALLOWED with a reason');
});

test('Lineup Strategist defines every size it holds back, and no other page does', () => {
    const used = new Set([...`${css('css/base.css')}${js('js/shared/ui').map(read).join('')}`.matchAll(/var\((--ls-size-[\w-]+),/g)].map(m => m[1]));
    const defined = new Set([...css('css/mls.css').matchAll(/(--ls-size-[\w-]+):/g)].map(m => m[1]));
    assert.deepEqual([...used].sort(), [...defined].sort());
    for (const f of ['css/base.css', 'css/mds.css', 'css/tscore.css']) assert.doesNotMatch(css(f), /--ls-size-[\w-]+:/, f);
});
