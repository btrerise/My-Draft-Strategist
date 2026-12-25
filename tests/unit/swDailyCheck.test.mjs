// Which saved files sw.js uses without asking the network (improvements Q2d). sw.js runs in a vm context with a stubbed
// `self` and `caches`, and its fetch listener answers one request.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const SW = readFileSync(new URL('../../sw.js', import.meta.url), 'utf8');
const HOUR = 60 * 60 * 1000;

/** Whether the network is asked for `path` when its saved copy was dated `hoursAgo` (null: no date). */
async function asks(path, hoursAgo, origin = 'https://mydraftstrategist.com') {
    const listeners = {};
    let asked = 0;
    const headers = hoursAgo === null ? {} : { date: new Date(Date.now() - hoursAgo * HOUR).toUTCString() };
    const caches = { match: async () => new Response('saved', { headers }), open: async () => ({ put: async () => {} }) };
    const self = { location: new URL(origin), addEventListener: (type, fn) => { listeners[type] = fn; } };
    vm.runInNewContext(SW, { self, caches, console, URL, Request, Response, fetch: async () => { asked++; return new Response('new'); } });
    let answer;
    listeners.fetch({ request: new Request(origin + path), respondWith: (p) => { answer = p; } });
    assert.equal(await (await answer).text(), 'saved', 'the saved copy always answers');
    return asked === 1;
}

test('a precached file is asked for again only after a day', async () => {
    assert.equal(await asks('/css/base.css', 1), false);
    assert.equal(await asks('/css/base.css', 23), false);
    assert.equal(await asks('/css/base.css', 25), true);
});

test('a copy with no date, or one ahead of this device\'s clock, is asked for', async () => {
    assert.equal(await asks('/css/base.css', null), true);
    assert.equal(await asks('/css/base.css', -2), true);
});

test('a file the list doesn\'t have, or an address with a query string, is asked for every time', async () => {
    assert.equal(await asks('/js/added-by-a-later-deploy.js', 1), true);
    assert.equal(await asks('/images/logo.webp', 1), true);
    assert.equal(await asks('/css/base.css?x=1', 1), true);
});

test('a branch preview asks every time, so a second push shows without a new CACHE_NAME', async () => {
    assert.equal(await asks('/css/base.css', 1, 'https://my-branch.my-draft-strategist.pages.dev'), true);
});
