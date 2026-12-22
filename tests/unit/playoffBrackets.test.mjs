// js/mls/week/playoffBrackets.js: a bracket request already under way is shared (improvements F51). The Dashboard asks on
// every redraw, and a changed bracket redraws it, so before F51 each answer sent another round of the same requests.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadAllPlayoffBrackets, loadPlayoffBrackets, PLAYOFF_EVENT } from '../../js/mls/week/playoffBrackets.js';

const league = (n) => ({ leagueId: `f51-${n}`, playoffStart: 15, playoffRoundType: 0, rosterId: 1 });
const tick = (ms = 0) => new Promise(r => setTimeout(r, ms));

// Counts bracket requests; each is answered after `delay` ms with `status`.
function stubFetch(t, { delay = 5, status = 200 } = {}) {
    const asked = [];
    const answer = { delay, status };
    t.mock.method(globalThis, 'fetch', async (url) => {
        asked.push(String(url));
        const { status: s } = answer;
        await tick(answer.delay);
        return new Response(JSON.stringify([{ r: 1, m: 1, t1: 1, t2: 2, w: null, l: null }]), { status: s });
    });
    return { asked, answer };
}

test('calls while a league\'s brackets are loading share one request, and all wait for it', async (t) => {
    const { asked } = stubFetch(t);
    const l = league('shared');
    await Promise.all([loadPlayoffBrackets(l, 16), loadPlayoffBrackets(l, 16), loadPlayoffBrackets(l, 16, { force: true })]);
    assert.equal(asked.length, 2, 'one winners\' and one losers\' bracket');
    await loadPlayoffBrackets(l, 16);
    assert.equal(asked.length, 2, 'fresh: not asked again');
    await loadPlayoffBrackets(l, 16, { force: true });
    assert.equal(asked.length, 4, 'Refresh asks again');
});

test('a Dashboard that asks again on every change sends each request once', async (t) => {
    const { asked } = stubFetch(t);
    const leagues = Array.from({ length: 19 }, (_, i) => league(`dash-${i}`));
    const doc = new EventTarget();
    globalThis.document = doc;
    t.after(() => { delete globalThis.document; });
    const loads = [];
    const redraw = () => { if (loads.length < 200) loads.push(loadAllPlayoffBrackets(leagues, 16)); };
    doc.addEventListener(PLAYOFF_EVENT, redraw);
    redraw();
    for (let n = 0; n !== loads.length;) { n = loads.length; await Promise.all(loads); await tick(10); }
    assert.equal(asked.length, 2 * leagues.length);
    assert.equal(new Set(asked).size, asked.length);
});

test('a failed load is asked for again the next time', async (t) => {
    const { asked, answer } = stubFetch(t, { status: 500 });
    const l = league('failed');
    await loadPlayoffBrackets(l, 16);
    assert.equal(asked.length, 2);
    answer.status = 200;
    await loadPlayoffBrackets(l, 16);
    assert.equal(asked.length, 4);
});
