// js/mls/rankings/uploadWeek.js (improvements U3a): the week a Weekly rankings upload is for, from its date and name.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { earlierUploadWeek } from '../../js/mls/rankings/uploadWeek.js';

// Week 16 of 2026: Thursday, Dec 24, 8:15 PM ET, to Monday, Dec 28.
const GAMES = { HOU: '2026-12-25T01:15:00Z', GB: '2026-12-25T18:00:00Z', KC: '2026-12-27T21:25:00Z' };
const week = (iso, setName = null, games = GAMES) => earlierUploadWeek({ updatedAt: iso && Date.parse(iso), setName }, 16, games);

test('an upload from this week has no label', () => {
    assert.equal(week('2026-12-22T17:00:00Z'), null); // Tuesday morning
    assert.equal(week('2026-12-24T17:00:00Z', 'Week 15'), null); // the set kept its old name
});
test('an older one says its week, by date', () => {
    assert.equal(week('2026-12-20T15:00:00Z'), 15);
    assert.equal(week('2026-12-15T17:00:00Z'), 15); // that week's Tuesday
    assert.equal(week('2026-12-14T17:00:00Z'), 14);
});
test('the set\'s name settles it when it has a week', () => {
    assert.equal(week('2026-12-21T15:00:00Z', 'Week 16 half PPR'), null); // uploaded early, on Monday
    assert.equal(week('2026-12-14T17:00:00Z', 'wk 15'), 15);
    assert.equal(week('2026-12-20T15:00:00Z', 'Weekly rankings'), 15);
});
test('nothing to go on: no label', () => {
    assert.equal(week(null), null);
    assert.equal(week('2026-12-20T15:00:00Z', null, {}), null);
    assert.equal(week('2026-08-01T15:00:00Z'), null); // before week 1
});
