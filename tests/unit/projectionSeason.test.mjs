// Weekly projections name their season (improvements F63): no year typed in the code stands in for a missing one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getWeeklyProjections } from '../../js/shared/api/sleeperStats.js';

test('getWeeklyProjections asks for the season it was given, and for nothing without one', async (t) => {
    const asked = [];
    t.mock.method(globalThis, 'fetch', async (url) => {
        asked.push(String(url));
        return new Response(JSON.stringify({ 1: { pts_ppr: 10 } }));
    });
    for (const season of [undefined, null, '']) assert.equal(await getWeeklyProjections(season, 12), null);
    assert.deepEqual(asked, []);
    assert.ok(await getWeeklyProjections(2027, 12));
    assert.equal(asked.length, 1);
    assert.match(asked[0], /\/2027\/12$/);
});
