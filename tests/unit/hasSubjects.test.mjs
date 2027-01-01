// After a change near any :has() rule, Chrome re-checks every element that the end of any such rule could match, page-wide
// (improvements S43; F25 met the same thing). `.a:has(.b) > svg` restyled every icon on the page several times per tab
// switch, and `#x:has(.y) > *` everything. So a rule that goes on after its :has() has to end in something with a name.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const css = new URL('../../css/', import.meta.url);
const FEW = new Set(['h3', 'summary']); // tags with only a handful on a page

/** The part after the last combinator outside brackets, or null when the selector has none after its first :has(. */
function endAfterHas(selector) {
    const has = selector.indexOf(':has(');
    if (has === -1) return null;
    let depth = 0, last = -1;
    for (let i = 0; i < selector.length; i++) {
        if ('(['.includes(selector[i])) depth++;
        else if (')]'.includes(selector[i])) depth--;
        else if (!depth && /[\s>+~]/.test(selector[i])) last = i;
    }
    return last > has ? selector.slice(last + 1) : null;
}
function splitList(text) {
    const out = []; let depth = 0, from = 0;
    for (let i = 0; i <= text.length; i++) {
        if (i === text.length || (text[i] === ',' && !depth)) { out.push(text.slice(from, i).trim()); from = i + 1; }
        else if ('(['.includes(text[i])) depth++;
        else if (')]'.includes(text[i])) depth--;
    }
    return out;
}
// Its own name: a class, id or attribute outside :not(…), which narrows nothing for the browser.
const named = (end) => /[.#[]/.test(end.replace(/:not\((?:[^()]|\([^()]*\))*\)/g, '')) || FEW.has(end.match(/^[a-z0-9]+/)?.[0]);

test('the check itself', () => {
    assert.equal(endAfterHas('.a:has(> .b) > svg:first-child'), 'svg:first-child');
    assert.equal(endAfterHas('.c > .a:has(.b > i)'), null);
    assert.equal(named('span:not(.x)'), false);
    assert.equal(named('*'), false);
    assert.equal(named(':is(.x, .y)'), true);
});

test('a rule that goes on after :has() ends in a class or an id, not a bare tag or *', () => {
    const bad = [];
    for (const file of readdirSync(css).filter(f => f.endsWith('.css'))) {
        const text = readFileSync(new URL(file, css), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
        for (const [, list] of text.matchAll(/([^{}]+)\{/g)) {
            if (!list.includes(':has(') || list.trim().startsWith('@')) continue;
            for (const s of splitList(list.trim())) { const end = endAfterHas(s); if (end !== null && !named(end)) bad.push(`${file}: ${s}`); }
        }
    }
    assert.deepEqual(bad, []);
});
