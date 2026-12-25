// The rules behind Draft Strategist's "Your rookie drafts" (improvements S74): js/mds/rookieDrafts.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clockLeft, holdsText, isOpenRookieDraft, isRookieDraft, rookieDraftRow, sortRookieDrafts, timeText } from '../../js/mds/rookieDrafts.js';

const HOUR = 3600000;
const dynasty = { settings: { type: 2 } };
const listed = (over = {}, settings = {}) => ({ status: 'pre_draft', type: 'linear', ...over, settings: { rounds: 4, ...settings } });

test('which drafts are rookie drafts', () => {
    assert.equal(isOpenRookieDraft(listed(), dynasty), true, "Sleeper's rookies-only setting isn't needed");
    assert.equal(isOpenRookieDraft(listed({ status: 'drafting' }), dynasty), true);
    assert.equal(isOpenRookieDraft(listed({ status: 'complete' }), dynasty), false);
    assert.equal(isRookieDraft(listed({ status: 'complete' }), dynasty), true, 'over, but still one');
    assert.equal(isOpenRookieDraft(listed(), { settings: { type: 0 } }), false, 'redraft');
    assert.equal(isOpenRookieDraft(listed(), undefined), false, 'a mock draft');
    assert.equal(isOpenRookieDraft(listed({}, { rounds: 25 }), dynasty), false, 'a startup');
    assert.equal(isOpenRookieDraft(listed({ type: 'snake' }), dynasty), false);
    assert.equal(isOpenRookieDraft(listed({ type: 'snake' }, { player_type: 1 }), dynasty), true, 'a rookies-only snake');
    assert.equal(isOpenRookieDraft(listed({ type: 'auction' }, { player_type: 1 }), dynasty), false);
    assert.equal(isOpenRookieDraft(listed({}, { player_type: 2 }), dynasty), false, 'veterans only');
});

// Three teams, three rounds. Slot 1 is roster 9 (Ann), slot 2 roster 5 (me), slot 3 roster 1, whose manager has left.
const draft = (over = {}, settings = {}) => ({
    draft_id: 'd1', type: 'linear', status: 'drafting', season: '2027', draft_order: { ann: 1, me: 2 }, slot_to_roster_id: { 1: 9, 2: 5, 3: 1 },
    start_time: 1000, last_picked: 5000, ...over, settings: { teams: 3, rounds: 3, pick_timer: 28800, reversal_round: 3, ...settings },
});
const users = [{ user_id: 'ann', display_name: 'ann', metadata: { team_name: 'Tin Roof' } }, { user_id: 'me', display_name: 'me' }];
const trades = [
    { round: 1, roster_id: 5, owner_id: 9, season: '2027' }, // my 1st went to Ann
    { round: 3, roster_id: 9, owner_id: 5, season: '2027' }, // and her 3rd came to me
    { round: 2, roster_id: 1, owner_id: 5, season: '2028' }, // another year's
];
const row = (over = {}) => rookieDraftRow({ draft: draft(), name: 'League', picks: [], trades, users, userId: 'me', ...over });
const made = (n) => Array.from({ length: n }, (_, i) => ({ pick_no: i + 1, roster_id: [9, 5, 1][i % 3] }));

test('a running draft: whose turn it is, and the picks you have left', () => {
    const r = row({ picks: made(2) });
    assert.deepEqual(r.clock, { pick: '1.03', team: 'Team 3' }, 'a team with no manager');
    assert.equal(r.until, 2, 'Team 3 and Ann, then you');
    assert.deepEqual(r.picks, [{ pick: '2.02', from: null }, { pick: '3.01', from: 'Tin Roof' }, { pick: '3.02', from: null }]);
    assert.equal(row({ picks: made(4) }).until, 0);
    assert.equal(row({ picks: made(8) }).until, null, 'none of yours left');
    assert.equal(row({ picks: made(9) }), null, 'over');
    assert.equal(row({ draft: draft({ status: 'paused' }) }).paused, true);
});

test('a co-manager, who is not in the order, goes by the roster', () => {
    const r = row({ userId: 'co', myRoster: { roster_id: 5 }, picks: made(3) });
    assert.equal(r.until, 1);
    assert.equal(row({ userId: 'nobody' }).inIt, false);
});

test('before the order is set: the rounds you hold', () => {
    const unset = draft({ status: 'pre_draft', draft_order: null });
    assert.deepEqual(row({ draft: unset, myRoster: { roster_id: 5 } }).holds, [0, 1, 2]);
    assert.equal(row({ draft: unset }).holds, null, 'your team is not known');
    const running = row({ draft: draft({ draft_order: null }) });
    assert.deepEqual([running.state, running.order], ['coming', false], 'under way, but nobody can say whose turn it is');
    assert.equal(holdsText([1, 1, 2]), 'a 1st, a 2nd and two 3rds');
    assert.equal(holdsText([0, 0, 0, 1]), 'a 4th');
    assert.equal(holdsText([0, 0]), 'no picks');
});

test('the time left stands still overnight', () => {
    const at = (h, day = 3) => Date.UTC(2027, 4, day, h);
    const night = [300, 1020]; // 5:00 to 17:00 UTC
    const c = { since: at(3), limit: 8 * HOUR, night };
    assert.deepEqual(clockLeft(c, at(4)), { left: 7 * HOUR, asleep: false });
    assert.deepEqual(clockLeft(c, at(10)), { left: 6 * HOUR, asleep: true });
    assert.deepEqual(clockLeft(c, at(19)), { left: 4 * HOUR, asleep: false });
    assert.equal(clockLeft(c, at(23)), null, 'time is up');
    assert.deepEqual(clockLeft({ ...c, night: null }, at(10)), { left: HOUR, asleep: false });
    // A pause over midnight UTC, and a pick made during it.
    assert.deepEqual(clockLeft({ since: at(23), limit: 4 * HOUR, night: [1320, 600] }, at(11, 4)), { left: 3 * HOUR, asleep: false });
    assert.equal(clockLeft({ ...c, limit: null }, at(4)), null);
    assert.equal(rookieDraftRow({ draft: draft({}, { pick_timer: 32767 }), name: '', picks: [], trades, users, userId: 'me' }).limit, null, 'no limit');
});

test('time in words', () => {
    assert.deepEqual([30000, 12 * 60000, 6 * HOUR, 6.5 * HOUR, 26 * HOUR].map(timeText), ['under a minute', '12m', '6h', '6h 30m', '1d 2h']);
});

test('the order of the list', () => {
    const now = 10 * HOUR;
    const r = (name, over) => ({ name, state: 'running', until: null, since: 0, limit: null, ...over });
    const rows = [
        r('No date', { state: 'coming', startsAt: null }), r('Done', {}), r('May 9', { state: 'coming', startsAt: 900 }), r('In 11', { until: 11 }),
        r('No clock', { until: 0 }), r('May 2', { state: 'coming', startsAt: 200 }), r('In 4', { until: 4 }),
        r('Six hours', { until: 0, since: 1, limit: 16 * HOUR }), r('One hour', { until: 0, since: 1, limit: 11 * HOUR }),
    ];
    assert.deepEqual(sortRookieDrafts(rows, now).map(x => x.name), ['One hour', 'Six hours', 'No clock', 'In 4', 'In 11', 'May 2', 'May 9', 'No date', 'Done']);
});
