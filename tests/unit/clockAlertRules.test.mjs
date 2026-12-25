// When Draft Strategist alerts you in a live draft, and its words (improvements N4).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { alertText, clockLeft, dueAlert, hiddenCheckEvery, leftText, normalizeSettings, watchText } from '../../js/mds/clockAlertRules.js';

// Four teams, snake; you're slot 3: picks 1.03, 2.02, 3.03.
const draft = (made, over = {}) => ({
    draftId: '700', name: 'Home League', username: 'me', complete: false, mySlot: 3, draftedPlayers: [],
    settings: { teams: 4, rounds: 3, type: 'snake', is3RR: false },
    rawDraftPicks: Array.from({ length: made }, (_, i) => ({ pick_no: i + 1 })), ...over,
});
const due = (d, ahead = 2, status = 'drafting') => { const a = dueAlert(d, status, { ahead }); return a && `${a.kind} ${a.key.split('|')[1]}`; };

test('an early alert, then one on the clock, whichever way the round runs', () => {
    assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7, 8].map(n => due(draft(n))),
        ['near 1.03', 'near 1.03', 'now 1.03', 'near 2.02', 'near 2.02', 'now 2.02', null, null, 'near 3.03']);
    assert.deepEqual([0, 1, 2].map(n => due(draft(n), 1)), [null, 'near 1.03', 'now 1.03']);
    assert.deepEqual([0, 1, 2].map(n => due(draft(n), 0)), [null, null, 'now 1.03']);
    assert.equal(due(draft(5, { settings: { teams: 4, rounds: 3, type: 'linear' } })), 'near 2.03');
    assert.equal(due(draft(9, { settings: { teams: 4, rounds: 3, type: 'snake', is3RR: true } })), 'now 3.02', 'third-round reversal');
});

test('a traded pick counts for whoever has it now', () => {
    assert.equal(due(draft(0, { tradedPicks: { 1: 3 } })), 'now 1.01');
    assert.equal(due(draft(1, { tradedPicks: { 3: 1 } })), null);
});

test('nothing before the draft starts, while it is paused, once it is over, by hand, or in an auction', () => {
    const first = draft(0, { mySlot: 1 });
    assert.equal(due(first, 2, 'pre_draft'), null);
    assert.equal(due(first), 'now 1.01');
    assert.equal(due(draft(2), 2, 'pre_draft'), 'now 1.03', 'picks say it has started before the status does');
    assert.equal(due(draft(0, { draftedPlayers: [1, 2] })), 'near 1.03', 'players marked before the first pick are not picks');
    assert.equal(due(draft(2), 2, 'paused'), null);
    assert.equal(due(draft(2, { complete: true })), null);
    assert.equal(due(draft(2, { draftId: 'manual_1' })), null);
    assert.equal(due(draft(2, { settings: { teams: 4, rounds: 3, type: 'auction' } })), null);
    assert.equal(due(draft(2, { mySlot: null })), null);
});

test('the words', () => {
    const words = (made, more) => alertText(dueAlert(draft(made), 'drafting', { ahead: 3 }), { name: 'Home League', ...more });
    assert.deepEqual(words(0, { queued: 'Bijan Robinson' }), { title: '2 picks until yours (1.03)', label: '2 picks away',
        lines: ['Home League: 1.01 is on the clock', 'Top of your queue: Bijan Robinson'] });
    assert.equal(words(1).title, "You're next (1.03)");
    assert.deepEqual(words(2, { left: 47000 }), { title: "You're on the clock (1.03)", label: 'On the clock', lines: ['Home League: about 40 seconds left'] });
    assert.deepEqual(words(2).lines, ['Home League']);
    assert.deepEqual([4000, 89000, 91000, 3 * 3600e3].map(leftText), ['about 10 seconds left', 'about 80 seconds left', 'about 1 minute left', 'about 3 hours left']);
});

test('the time left, when Sleeper gives enough to tell', () => {
    const d = { last_picked: 1000000, start_time: 5, settings: { pick_timer: 90 } };
    assert.equal(clockLeft(d, 1030000), 60000);
    assert.equal(clockLeft({ ...d, last_picked: null, start_time: 1000000 }, 1030000), 60000, 'the first pick, from the start');
    for (const none of [null, { ...d, settings: { pick_timer: 0 } }, { ...d, settings: { pick_timer: 90, autopause_enabled: 1 } }]) assert.equal(clockLeft(none, 1030000), null);
    assert.equal(clockLeft(d, 1100000), null, 'run out');
    assert.equal(clockLeft(d, 900000), null, 'this computer\'s clock is behind');
});

test('hidden checks: once a minute in a slow draft, else every 3 seconds', () => {
    assert.deepEqual([undefined, 30, 300, 599, 600, 28800, 0].map(hiddenCheckEvery), [3000, 3000, 3000, 3000, 60000, 60000, 60000]);
});

test('the settings, whatever was saved', () => {
    for (const bad of [null, 'x', { ahead: 9 }, { on: 'yes', ahead: '2' }]) assert.deepEqual(normalizeSettings(bad), { on: false, ahead: 2 });
    assert.deepEqual(normalizeSettings({ on: true, ahead: 0 }), { on: true, ahead: 0 });
});

test('the line under the switch', () => {
    assert.match(watchText(null, false), /Open a Sleeper draft/);
    assert.match(watchText(draft(0, { draftId: 'manual_1' }), true), /by hand/);
    assert.match(watchText(draft(0), false), /Turn on Live Sync when Home League starts/);
    assert.equal(watchText(draft(1), true), 'Watching Home League. Your next pick is 1.03, next up.');
    assert.equal(watchText(draft(2), true), 'Watching Home League. Your next pick is 1.03, on the clock.');
    assert.match(watchText(draft(0, { mySlot: null }), true), /hasn't said which pick is yours/);
    assert.equal(watchText(draft(11), true), 'You have no picks left in Home League.');
    assert.equal(watchText(draft(12, { complete: true }), true), 'Home League is complete.');
});
