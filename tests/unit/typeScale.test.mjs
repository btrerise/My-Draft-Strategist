// Keeps the text sizes on Material 3's type scale (improvements M7; css/base.css, TYPE SCALE in :root).
//
// In every stylesheet and every page's markup (Lineup Strategist's too since M8), a font-size is a var(--type-…) token,
// or on an ALLOWED line below with its reason.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const read = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8');
const css = (f) => read(f).replace(/\/\*[\s\S]*?\*\//g, '');
const js = (dir) => readdirSync(new URL(`../../${dir}`, import.meta.url), { recursive: true }).filter(f => f.endsWith('.js')).map(f => `${dir}/${f}`);

// Material's md.sys.typescale: size and line height in px, at 16px to the rem.
const SCALE = {
    'label-s': [11, 16], 'label-m': [12, 16], 'body-s': [12, 16], 'label-l': [14, 20], 'body-m': [14, 20], 'title-s': [14, 20],
    'body-l': [16, 24], 'title-m': [16, 24], 'title-l': [22, 28], 'headline-s': [24, 32], 'headline-m': [28, 36],
    'headline-l': [32, 40], 'display-s': [36, 44],
};

const ALLOWED = {
    'css/base.css': [
        'clamp(1.2rem, 6.6vw, 1.6rem)', // the one-time code: as big as fits its 14 characters on one line (S69)
        'min(var(--type-label-m), max(12px, var(--nav-label-max, 3.3vw)))', // the bottom bar's names: they'd overlap in larger text (F73)
        // the token or 0: the header's app name and Live Sync's time go when the picker would have no room (F77)
        'clamp(0px, var(--header-room), var(--type-title-m))', 'clamp(0px, var(--header-room), var(--type-label-s))',
        '11px', '12px', // the weekly bars' words, in a drawing of fixed width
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
    const files = ['css/base.css', 'css/mds.css', 'css/mls.css', 'css/tscore.css', 'index.html', 'lineup/index.html', 't-score/index.html', '404.html',
        ...js('js/mds'), ...js('js/mls'), ...js('js/tscore'), ...js('js/shared/ui')];
    const token = new RegExp(`^var\\(--type-(${Object.keys(SCALE).join('|')})\\)( !important)?$`);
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
