// The polite rules (improvements K4, js/shared/support/askRules.js): every rule with fixed dates.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DAY_MS, answerAsk, finalWeeksNeeded, inQuietWindow, markShown, normalizeAsk, recordDraftComplete, recordRun, recordWeekFinal, shouldAsk } from '../../js/shared/support/askRules.js';

const T = (iso) => new Date(iso);
const NOW = T('2026-11-10T15:00:00Z');
const mls = (over = {}) => ({ app: 'mls', season: 2026, moment: 'weekFinal', momentId: '2026-w9', quiet: false, week: 9, lastWeek: 17, ...over });
const seen = (...weeks) => weeks.reduce((st, w) => recordWeekFinal(st, 2026, w), null);

test('Lineup: the first ask comes with the 2nd Final week this season, not the 1st', () => {
    assert.equal(shouldAsk(seen(8), NOW, mls({ week: 8 })).show, false);
    assert.equal(shouldAsk(seen(8), NOW, mls({ week: 8 })).reason, 'too few Final weeks');
    assert.deepEqual(shouldAsk(seen(8, 9), NOW, mls()), { show: true, kind: 'ask', reason: 'ok' });
});
test('Lineup: 3 Final weeks from 2027, 2 before (a constant by season)', () => {
    assert.equal(finalWeeksNeeded(2026), 2);
    assert.equal(finalWeeksNeeded(2027), 3);
    const st = [8, 9].reduce((s, w) => recordWeekFinal(s, 2027, w), null);
    assert.equal(shouldAsk(st, NOW, mls({ season: 2027 })).show, false);
    assert.equal(shouldAsk(recordWeekFinal(st, 2027, 10), NOW, mls({ season: 2027, week: 10, momentId: '2027-w10' })).show, true);
});
test('Lineup: the week has to have been seen Final (counted) and only distinct weeks count', () => {
    assert.equal(shouldAsk(seen(7, 8), NOW, mls({ week: 9 })).reason, 'week not counted');
    assert.equal(shouldAsk(seen(9, 9, 9), NOW, mls()).reason, 'too few Final weeks');
});
test('Lineup: weeks 4 to the end of the season only', () => {
    assert.equal(shouldAsk(seen(2, 3), NOW, mls({ week: 3 })).reason, 'outside week 4 to the end of the season');
    assert.equal(shouldAsk(seen(3, 4), NOW, mls({ week: 4 })).show, true);
    // A league that ends in week 15: the ask is still fine in week 14; week 16 isn't, and week 15 is the thank-you.
    assert.equal(shouldAsk(seen(13, 14), NOW, mls({ week: 14, lastWeek: 15 })).show, true);
    assert.equal(shouldAsk(seen(15, 16), NOW, mls({ week: 16, lastWeek: 15 })).kind, 'thanks');
});
test('Lineup: one ask a season; showing it counts as the ask', () => {
    let st = markShown(seen(8, 9), 2026, NOW.getTime(), { id: '2026-w9', kind: 'ask' });
    st = answerAsk(st, 2026, NOW.getTime(), 'kofi');
    st = recordWeekFinal(st, 2026, 10);
    assert.equal(shouldAsk(st, T('2026-11-17T15:00:00Z'), mls({ week: 10, momentId: '2026-w10' })).reason, 'asked this season');
});
test('Lineup: a card showing stays until it is answered, even though the ask is counted', () => {
    const st = markShown(seen(8, 9), 2026, NOW.getTime(), { id: '2026-w9', kind: 'ask' });
    assert.deepEqual(shouldAsk(st, T('2026-11-10T20:00:00Z'), mls()), { show: true, kind: 'ask', reason: 'open' });
    assert.equal(shouldAsk(st, T('2026-11-10T20:00:00Z'), mls({ quiet: true })).show, false);
    assert.equal(shouldAsk(st, T('2026-11-17T20:00:00Z'), mls({ week: 10, momentId: '2026-w10' })).show, false);
});
test('Maybe later: quiet for 30 days (Lineup), not before the next season either', () => {
    const st = answerAsk(markShown(seen(8, 9), 2026, NOW.getTime(), { id: '2026-w9', kind: 'ask' }), 2026, NOW.getTime(), 'later');
    assert.equal(st.shown, null);
    assert.equal(st.snoozeUntil, NOW.getTime() + 30 * DAY_MS);
    // Next season: counts reset, so the ask is allowed again once it has 3 Final weeks and the 30 days have passed.
    const next = [5, 6, 7].reduce((s, w) => recordWeekFinal(s, 2027, w), st);
    assert.equal(shouldAsk(next, T('2027-10-12T15:00:00Z'), mls({ season: 2027, week: 7, momentId: '2027-w7' })).show, true);
    // Inside 30 days (a snooze that outlasts a season boundary): no.
    const early = { ...st, snoozeUntil: T('2027-10-20T00:00:00Z').getTime() };
    assert.equal(shouldAsk([5, 6, 7].reduce((s, w) => recordWeekFinal(s, 2027, w), early), T('2027-10-12T15:00:00Z'), mls({ season: 2027, week: 7, momentId: '2027-w7' })).reason, 'maybe later');
});
test('I already chipped in: never again, in any season, and no thank-you', () => {
    const st = answerAsk(markShown(seen(8, 9), 2026, NOW.getTime(), { id: '2026-w9', kind: 'ask' }), 2026, NOW.getTime(), 'chipped');
    assert.equal(st.chippedIn, true);
    assert.equal(shouldAsk(recordWeekFinal(st, 2026, 17), T('2026-12-30T15:00:00Z'), mls({ week: 17, momentId: '2026-w17' })).reason, 'chipped in');
    const next = [5, 6, 7, 8].reduce((s, w) => recordWeekFinal(s, 2027, w), st);
    assert.equal(normalizeAsk(next, 2027).chippedIn, true);
    assert.equal(shouldAsk(next, T('2027-10-12T15:00:00Z'), mls({ season: 2027, week: 8, momentId: '2027-w8' })).show, false);
});
test('Support on Ko-fi counts as asked, even if the card never recorded showing', () => {
    const st = answerAsk(seen(8, 9), 2026, NOW.getTime(), 'kofi');
    assert.equal(st.asksThisSeason, 1);
    assert.equal(st.lastAskAt, NOW.getTime());
    assert.equal(st.snoozeUntil, null);
    assert.equal(shouldAsk(recordWeekFinal(st, 2026, 10), T('2026-11-17T15:00:00Z'), mls({ week: 10, momentId: '2026-w10' })).show, false);
});
test('The thank-you: once, at the championship week, if the last ask was 30+ days ago', () => {
    const asked = markShown(seen(8, 9), 2026, T('2026-11-10T15:00:00Z').getTime(), { id: '2026-w9', kind: 'ask' });
    const wk = (st, w) => recordWeekFinal(st, 2026, w);
    const at = T('2026-12-30T15:00:00Z'); // 50 days after the ask
    assert.deepEqual(shouldAsk(wk(answerAsk(asked, 2026, NOW.getTime(), 'later'), 17), at, mls({ week: 17, momentId: '2026-w17' })), { show: true, kind: 'thanks', reason: 'championship week' });
    // Even without any earlier ask.
    assert.equal(shouldAsk(seen(16, 17), at, mls({ week: 17, momentId: '2026-w17' })).kind, 'thanks');
    // An ask 21 days before (week 14): no thank-you, and no second ask.
    const recent = answerAsk(markShown(seen(13, 14), 2026, T('2026-12-09T15:00:00Z').getTime(), { id: '2026-w14', kind: 'ask' }), 2026, T('2026-12-09T15:00:00Z').getTime(), 'later');
    assert.equal(shouldAsk(wk(recent, 17), at, mls({ week: 17, momentId: '2026-w17' })).show, false);
    // Once: after it was shown (and answered), not again.
    const thanked = answerAsk(markShown(seen(16, 17), 2026, at.getTime(), { id: '2026-w17', kind: 'thanks' }), 2026, at.getTime(), 'later');
    assert.equal(thanked.thanked, true);
    assert.equal(thanked.asksThisSeason, 0);
    assert.equal(shouldAsk(wk(thanked, 18), T('2027-01-06T15:00:00Z'), mls({ week: 18, momentId: '2026-w18' })).show, false);
});
test('The quiet window decides everything: no ask while quiet or when quiet is unknown', () => {
    assert.equal(shouldAsk(seen(8, 9), NOW, mls({ quiet: true })).reason, 'quiet window');
    assert.equal(shouldAsk(seen(8, 9), NOW, mls({ quiet: undefined })).show, false);
    assert.equal(shouldAsk(seen(16, 17), T('2026-12-30T15:00:00Z'), mls({ week: 17, quiet: true })).show, false);
});
test('Never without a date or season', () => {
    assert.equal(shouldAsk(seen(8, 9), NOW, mls({ season: null })).show, false);
    assert.equal(shouldAsk(seen(8, 9), 'x', mls()).show, false);
});
test('Counting: Waiver Wire and Trade Analyzer runs are counted, never asked on; bad stored data is repaired', () => {
    let st = recordRun(recordRun(recordRun(null, 2026, 'waiver'), 2026, 'trade'), 2026, 'waiver');
    assert.deepEqual([st.moments.waiver, st.moments.trade], [2, 1]);
    assert.equal(recordRun(st, 2026, 'other').moments.waiver, 2);
    assert.equal(shouldAsk(st, NOW, mls()).show, false);
    // A new season clears the counts and keeps chippedIn.
    const next = normalizeAsk({ ...st, chippedIn: true, asksThisSeason: 1, thanked: true }, 2027);
    assert.deepEqual([next.moments.waiver, next.asksThisSeason, next.thanked, next.chippedIn], [0, 0, false, true]);
    for (const junk of [undefined, null, 'x', 7, [], { moments: 'x', shown: 3, lastAskAt: 'a' }]) assert.doesNotThrow(() => normalizeAsk(junk, 2026));
});

// --- The quiet window ---
const KICK = '2026-11-12T01:15:00Z'; // Thursday night
const at = (iso) => T(iso).getTime();
test('Quiet from 3 hours before a starter\'s kickoff until that game is final', () => {
    const times = { BUF: KICK, KC: '2026-11-15T18:00:00Z' };
    const pre = { BUF: { state: 'pre' }, KC: { state: 'pre' } };
    assert.equal(inQuietWindow(['BUF'], times, pre, at('2026-11-11T21:00:00Z')), false); // 4:15 h before
    assert.equal(inQuietWindow(['BUF'], times, pre, at('2026-11-11T22:15:00Z')), true);   // exactly 3 h before
    assert.equal(inQuietWindow(['BUF'], times, { ...pre, BUF: { state: 'in' } }, at('2026-11-12T03:00:00Z')), true);
    assert.equal(inQuietWindow(['BUF'], times, { ...pre, BUF: { state: 'post' } }, at('2026-11-12T05:00:00Z')), false);
    assert.equal(inQuietWindow(['BUF'], times, { BUF: { state: 'post' }, KC: { state: 'pre' } }, at('2026-11-12T05:00:00Z')), false);
});
test('Quiet: only your starters\' games count, and any league\'s starter does', () => {
    const times = { BUF: KICK, KC: '2026-11-15T18:00:00Z' };
    const games = { BUF: { state: 'in' }, KC: { state: 'pre' } };
    assert.equal(inQuietWindow(['KC'], times, games, at('2026-11-12T03:00:00Z')), false); // BUF isn't yours
    assert.equal(inQuietWindow(['KC', 'KC', 'BUF'], times, games, at('2026-11-12T03:00:00Z')), true);
    assert.equal(inQuietWindow(['KC'], times, { KC: { state: 'pre' } }, at('2026-11-15T15:00:00Z')), true); // 3 h before Sunday
});
test('Quiet: no kickoff data, or no starters, is quiet; a bye has no game; an unknown game state ends 6 hours after kickoff', () => {
    assert.equal(inQuietWindow(['BUF'], {}, {}, NOW.getTime()), true);
    assert.equal(inQuietWindow(['BUF'], null, null, NOW.getTime()), true);
    // No starters known: every game counts.
    assert.equal(inQuietWindow([], { BUF: KICK }, { BUF: { state: 'pre' } }, at('2026-11-11T23:00:00Z')), true);
    assert.equal(inQuietWindow([], { BUF: KICK }, { BUF: { state: 'pre' } }, at('2026-11-11T12:00:00Z')), false);
    assert.equal(inQuietWindow(['BYE'], { BUF: KICK }, {}, at('2026-11-12T00:00:00Z')), false);
    assert.equal(inQuietWindow(['BUF'], { BUF: KICK }, {}, at('2026-11-12T05:00:00Z')), true);
    assert.equal(inQuietWindow(['BUF'], { BUF: KICK }, {}, at('2026-11-12T07:30:00Z')), false);
});

// --- Draft Strategist's side (K6 only adds the page) ---
const mds = (over = {}) => ({ app: 'mds', season: 2026, moment: 'draftComplete', momentId: 'd1', quiet: false, ...over });
const drafted = (...ids) => ids.reduce((s, id) => recordDraftComplete(s, 2026, id), null);
test('Draft: after a completed draft, 15 July to 15 September', () => {
    assert.equal(shouldAsk(drafted('d1'), T('2026-08-20T15:00:00Z'), mds()).show, true);
    assert.equal(shouldAsk(null, T('2026-08-20T15:00:00Z'), mds()).reason, 'draft not counted');
    assert.equal(shouldAsk(drafted('d1'), T('2026-07-14T15:00:00Z'), mds()).show, false);
    assert.equal(shouldAsk(drafted('d1'), T('2026-07-15T15:00:00Z'), mds()).show, true);
    assert.equal(shouldAsk(drafted('d1'), T('2026-09-15T23:00:00Z'), mds()).show, true);
    assert.equal(shouldAsk(drafted('d1'), T('2026-09-16T01:00:00Z'), mds()).show, false);
});
test('Draft: two asks a season, 15 days apart; Maybe later 15 days', () => {
    const d = T('2026-08-20T15:00:00Z').getTime();
    let st = answerAsk(markShown(drafted('d1', 'd2', 'd3'), 2026, d, { id: 'd1', kind: 'ask' }), 2026, d, 'later', 'mds');
    assert.equal(st.snoozeUntil, d + 15 * DAY_MS);
    assert.equal(shouldAsk(st, T('2026-09-01T15:00:00Z'), mds({ momentId: 'd2' })).show, false);
    assert.equal(shouldAsk(st, T('2026-09-05T15:00:00Z'), mds({ momentId: 'd2' })).show, true);
    const d2 = T('2026-09-05T15:00:00Z').getTime();
    st = answerAsk(markShown(st, 2026, d2, { id: 'd2', kind: 'ask' }), 2026, d2, 'later', 'mds');
    assert.equal(shouldAsk(st, T('2026-09-15T15:00:00Z'), mds({ momentId: 'd3' })).reason, 'asked twice this season');
});
