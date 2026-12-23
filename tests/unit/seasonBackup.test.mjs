import { test } from 'node:test';
import assert from 'node:assert/strict';
import { endedSeason, isSafari } from '../../js/mls/seasonBackupRule.js';

const at = (y, m, d) => new Date(y, m - 1, d, 12);

test('the season is over from week 18 through March', () => {
    assert.equal(endedSeason({ type: 'regular', week: 17 }, at(2027, 1, 4)), null);
    assert.equal(endedSeason({ type: 'regular', week: 18 }, at(2027, 1, 5)), '2026');
    assert.equal(endedSeason({ type: 'post', week: 2 }, at(2027, 1, 20)), '2026');
    assert.equal(endedSeason({ type: 'off', week: 0 }, at(2027, 3, 31)), '2026');
    assert.equal(endedSeason({ type: 'off', week: 0 }, at(2027, 4, 1)), null);
    assert.equal(endedSeason({ type: 'pre', week: 1 }, at(2027, 8, 10)), null);
    assert.equal(endedSeason({ type: null, week: null }, at(2027, 1, 20)), null);
});

test('Safari is told apart from the browsers that name it', () => {
    assert.ok(isSafari('Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1'));
    assert.ok(isSafari('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15'));
    assert.ok(!isSafari('Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/140.0.0.0 Mobile/15E148 Safari/604.1'));
    assert.ok(!isSafari('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36'));
    assert.ok(!isSafari('Mozilla/5.0 (Linux; U; Android 14; SM-S911B) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0.0.0 Mobile Safari/537.36'));
});
