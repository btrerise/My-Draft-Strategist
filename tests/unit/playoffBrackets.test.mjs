// js/mls/week/playoffBrackets.js: a bracket request already under way is shared (improvements F51). The Dashboard asks on
// every redraw, and a changed bracket redraws it, so before F51 each answer sent another round of the same requests.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadAllPlayoffBrackets, loadPlayoffBrackets, PLAYOFF_EVENT, titleOutOfReach } from '../../js/mls/week/playoffBrackets.js';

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

// F55: whether the title is out of your reach. Weeks 15 to 17, four teams plus byes for 5 and 6; you are roster 1.
test('titleOutOfReach follows your title run, not the place games after it', async (t) => {
    let n = 0;
    const seen = async (winners, week, { losers = [], roundType = 0, shown = week } = {}) => {
        const l = { leagueId: `f55-${n++}`, playoffStart: 15, playoffRoundType: roundType, rosterId: 1 };
        t.mock.method(globalThis, 'fetch', async (url) => new Response(JSON.stringify(String(url).includes('losers') ? losers : winners)));
        await loadPlayoffBrackets(l, week);
        return titleOutOfReach(l, week, shown);
    };
    const g = (r, m, t1, t2, w = null, more = {}) => ({ r, m, t1, t2, w, l: w == null ? null : w === t1 ? t2 : t1, ...more });
    const quarters = (w) => [g(1, 1, 1, 2, w), g(1, 2, 3, 4, w == null ? null : 3)];
    assert.equal(await seen(quarters(null), 14), false, 'regular season');
    assert.equal(await seen([...quarters(null), g(2, 3, 5, null), g(3, 5, null, null, null, { p: 1 })], 15), false, 'playing');
    assert.equal(await seen([...quarters(1), g(2, 3, 5, 1), g(3, 5, null, null, null, { p: 1 })], 16), false, 'won');
    assert.equal(await seen([...quarters(2), g(2, 3, 5, 2), g(2, 4, 1, 4, null, { p: 5 }), g(3, 5, null, null, null, { p: 1 })], 16), true, 'lost, with a 5th-place game left');
    assert.equal(await seen([...quarters(null), g(2, 3, 5, null), g(3, 5, null, null, null, { p: 1 })], 16), null, 'last round not settled');
    assert.equal(await seen([g(1, 1, 3, 2), g(2, 3, 1, null), g(3, 5, null, null, null, { p: 1 })], 15), false, 'bye');
    assert.equal(await seen([g(1, 1, 3, 2), g(2, 5, null, null, null, { p: 1 })], 15, { losers: [g(1, 1, 1, 4)] }), true, 'missed the playoffs');
    assert.equal(await seen([g(1, 1, 3, 2), g(2, 5, null, null, null, { p: 1 })], 15, { losers: [g(1, 1, 1, 4)], shown: 14 }), null, 'before Wednesday the bracket can miss week 14');
    assert.equal(await seen([g(1, 1, 3, 2), g(2, 5, null, null, null, { p: 1, t1_from: { w: 1 }, t2_from: { w: 2 } })], 15), true, 'missed, and in no other bracket');
    const final = [g(1, 1, 1, 2, 1), g(1, 2, 3, 4, 3), g(2, 3, 1, 3, null, { p: 1 })];
    assert.equal(await seen(final, 17), true, 'after a one-week final');
    assert.equal(await seen(final, 17, { roundType: 1 }), false, 'the second week of a two-week final');
    // Sleeper can be slow to fill the bracket: never "done" from an empty spot.
    assert.equal(await seen([...quarters(1), g(2, 3, 5, null), g(3, 5, null, null, null, { p: 1 })], 16), false, 'won, next game not in yet');
    assert.equal(await seen([g(1, 1, null, null), g(2, 5, null, null, null, { p: 1 })], 15), null, 'no teams in yet');
    assert.equal(await seen([g(1, 1, 3, 2), g(2, 3, null, null), g(3, 5, null, null, null, { p: 1 })], 15), null, 'a bye not in yet');
    assert.equal(titleOutOfReach({ leagueId: 'f55-left', playoffStart: 15, rosterId: null }, 14), false);
    assert.equal(titleOutOfReach({ leagueId: 'f55-left', playoffStart: 15, rosterId: null }, 16), true, 'no team of yours in it any more');
    assert.equal(titleOutOfReach({ leagueId: 'f55-unknown', playoffStart: 15, rosterId: 1 }, 16), null, 'not loaded');
});
