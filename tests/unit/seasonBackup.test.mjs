import { test } from 'node:test';
import assert from 'node:assert/strict';
import { endedSeason, isSafari } from '../../js/mls/seasonBackupRule.js';

const at = (y, m, d) => new Date(y, m - 1, d, 12);
const now = (done) => ({ thisSeason: true, done });
const old = (done) => ({ thisSeason: false, done });

test('due once every league is done, whatever the week', () => {
    const wk = (week, leagues) => endedSeason({ type: 'regular', week, leagues }, at(2026, 12, 22));
    assert.equal(wk(16, [now(true), now(true)]), '2026');
    assert.equal(wk(16, [now(true), now(false)]), null, 'one title still to win');
    assert.equal(wk(16, [now(true), now(null)]), null, 'one not known yet');
    assert.equal(wk(16, [now(true), old(false)]), '2026', 'a league from an earlier year does not hold it back');
    assert.equal(wk(16, []), null);
    assert.equal(wk(null, [now(true)]), null);
});

test('leagues left over from last year say nothing in September', () => {
    assert.equal(endedSeason({ type: 'regular', week: 2, leagues: [old(true)] }, at(2027, 9, 15)), null);
});

test('January to March belong to the season before; after that it stops', () => {
    const l = [now(false)];
    assert.equal(endedSeason({ type: 'regular', week: 18, leagues: [now(true)] }, at(2027, 1, 5)), '2026');
    assert.equal(endedSeason({ type: 'regular', week: 18, leagues: l }, at(2027, 1, 5)), null);
    assert.equal(endedSeason({ type: 'post', week: 1, leagues: l }, at(2027, 1, 13)), '2026');
    assert.equal(endedSeason({ type: 'off', week: 0, leagues: l }, at(2027, 3, 31)), '2026');
    assert.equal(endedSeason({ type: 'off', week: 0, leagues: l }, at(2027, 4, 1)), null);
    assert.equal(endedSeason({ type: 'pre', week: 1, leagues: l }, at(2027, 9, 1)), null);
    assert.equal(endedSeason({ type: null, week: null, leagues: l }, at(2027, 1, 20)), null);
});

test('Safari is told apart from the browsers that name it', () => {
    assert.ok(isSafari('Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1'));
    assert.ok(isSafari('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15'));
    assert.ok(!isSafari('Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/140.0.0.0 Mobile/15E148 Safari/604.1'));
    assert.ok(!isSafari('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36'));
    assert.ok(!isSafari('Mozilla/5.0 (Linux; U; Android 14; SM-S911B) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0.0.0 Mobile Safari/537.36'));
});
