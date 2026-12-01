// Auto-subs you name (improvements F32, js/mls/week/autoSubs.js): when a starter counts as out, applying a pick to your
// matchup entry, and the saved picks. The entry is the owner's League of Ordinary Gentlemen, week 12 of 2026, as Sleeper
// still served it after Monday night: Brock Bowers (11604) in the TE slot on 0.0, T.J. Hockenson (5844) on the bench with
// 15.8, points 148.6 against 159.78. Sleeper's app counted Hockenson: 164.4, a win.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

const store = new Map();
globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(k, String(v)); },
    removeItem: (k) => { store.delete(k); },
};
const { allowsAutoSubs, applyAutoSubs, autoSubsFor, fitsSlot, setAutoSub, starterStatus } = await import('../../js/mls/week/autoSubs.js');
const { KEYS } = await import('../../js/shared/storage/keys.js');

const SLOTS = ['QB', 'QB', 'RB', 'RB', 'WR', 'WR', 'TE', 'FLEX', 'FLEX', 'DEF'];
const ENTRY = {
    roster_id: 1, matchup_id: 1, points: 148.6, custom_points: null,
    starters: ['4017', '11566', '9221', '13337', '6786', '7564', '11604', '13345', '11584', 'LAC'],
    starters_points: [17.4, 8.1, 45.7, 17.6, 16.9, 2.0, 0.0, 11.2, 28.7, 1.0],
    players: ['10219', '11566', '11584', '11604', '11632', '12490', '13279', '13281', '13337', '13345', '2216', '4017', '4046', '5844', '5967', '6786', '7564', '8155', '8183', '9221', 'LAC'],
    players_points: { 10219: 21.8, 11566: 8.1, 11584: 28.7, 11604: 0.0, 11632: 9.7, 12490: 0.0, 13279: 18.1, 13281: 5.3, 13337: 17.6, 13345: 11.2, 2216: 4.9, 4017: 17.4, 4046: 7.16, 5844: 15.8, 5967: 11.7, 6786: 16.9, 7564: 2.0, 8155: 2.3, 8183: 0.0, 9221: 45.7, LAC: 1.0 },
};
const POS = { 5844: 'TE', 11604: 'TE', 10219: 'RB', 11632: 'WR' };
const posOf = (id) => POS[id] || null;
const out = () => 'out';

beforeEach(() => store.clear());

test('allowsAutoSubs: only a league with max_subs above 0', () => {
    assert.equal(allowsAutoSubs({ maxSubs: 1 }), true);
    assert.equal(allowsAutoSubs({ maxSubs: 0 }), false);
    assert.equal(allowsAutoSubs({}), false);
    assert.equal(allowsAutoSubs(null), false);
});

test('fitsSlot: Sleeper slot names, flex slots included', () => {
    assert.equal(fitsSlot('TE', 'TE'), true);
    assert.equal(fitsSlot('TE', 'WR'), false);
    assert.equal(fitsSlot('FLEX', 'TE'), true);
    assert.equal(fitsSlot('REC_FLEX', 'RB'), false);
    assert.equal(fitsSlot('SUPER_FLEX', 'QB'), true);
    assert.equal(fitsSlot('TE', null), false);
});

test('starterStatus: stats decide once loaded; a ruled-out tag counts before his game', () => {
    // Bowers: no stats entry after LV's game was final.
    assert.equal(starterStatus({ injury: 'OUT', gameState: 'post', stats: undefined, statsLoaded: true }), 'out');
    assert.equal(starterStatus({ injury: null, gameState: 'post', stats: undefined, statsLoaded: true }), 'out');
    // Ruled out before his game: counts already.
    assert.equal(starterStatus({ injury: 'OUT', gameState: 'pre', statsLoaded: true }), 'out');
    assert.equal(starterStatus({ injury: 'IR', gameState: null }), 'out');
    // Questionable or Doubtful: not known until he plays or his game ends.
    assert.equal(starterStatus({ injury: 'Q', gameState: 'pre', statsLoaded: true }), 'pending');
    assert.equal(starterStatus({ injury: 'D', gameState: 'in', stats: undefined, statsLoaded: true }), 'pending');
    // He played (even tagged): the sub never counts.
    assert.equal(starterStatus({ injury: 'Q', gameState: 'in', stats: { gms_active: 1 }, statsLoaded: true }), 'played');
    assert.equal(starterStatus({ injury: 'OUT', gameState: 'post', stats: { gp: 1, pts_ppr: 0 }, statsLoaded: true }), 'played');
    // Final but the stats didn't load: not known.
    assert.equal(starterStatus({ injury: null, gameState: 'post', statsLoaded: false }), 'pending');
});

test('applyAutoSubs: the owner\'s week 12, Hockenson in for Bowers makes 164.4', () => {
    const r = applyAutoSubs(ENTRY, { 11604: '5844' }, { slots: SLOTS, posOf, statusOf: out, max: 1 });
    assert.deepEqual(r.applied, [{ starter: '11604', sub: '5844', slot: 'TE' }]);
    assert.equal(r.entry.points, 164.4);
    assert.equal(r.entry.starters[6], '5844');
    assert.equal(r.entry.starters_points[6], 15.8);
    assert.equal(r.entry.starters.includes('11604'), false);
    assert.equal(ENTRY.starters[6], '11604', 'the original entry is left as it was');
    assert.ok(r.entry.points > 159.78, 'a win against brokawthebeard');
});

test('applyAutoSubs: pending until the starter is out, and nothing once he played', () => {
    const pending = applyAutoSubs(ENTRY, { 11604: '5844' }, { slots: SLOTS, posOf, statusOf: () => 'pending', max: 1 });
    assert.equal(pending.entry, ENTRY);
    assert.deepEqual(pending.pending, [{ starter: '11604', sub: '5844' }]);
    const played = applyAutoSubs(ENTRY, { 11604: '5844' }, { slots: SLOTS, posOf, statusOf: () => 'played', max: 1 });
    assert.equal(played.entry, ENTRY);
    assert.deepEqual([played.applied, played.pending], [[], []]);
});

test('applyAutoSubs: skips a sub who doesn\'t fit, isn\'t on the team, is already a starter, or is beyond the limit', () => {
    const none = (picks, opts = {}) => applyAutoSubs(ENTRY, picks, { slots: SLOTS, posOf, statusOf: out, max: 1, ...opts }).applied;
    assert.deepEqual(none({ 11604: '11632' }), [], 'a WR in the TE slot');
    assert.deepEqual(none({ 11604: '99999' }), [], 'not on the team');
    assert.deepEqual(none({ 11604: '9221' }), [], 'already a starter');
    // Sleeper made the swap itself: the starter isn't in `starters` any more, so nothing counts twice.
    const swapped = { ...ENTRY, starters: ENTRY.starters.map(id => (id === '11604' ? '5844' : id)), points: 164.4 };
    const r = applyAutoSubs(swapped, { 11604: '5844' }, { slots: SLOTS, posOf, statusOf: out, max: 1 });
    assert.equal(r.entry, swapped);
    // The league's subs per week: only one of two picks counts (the sheet never lets you name more).
    const two = applyAutoSubs(ENTRY, { 11604: '5844', 9221: '10219' }, { slots: SLOTS, posOf: (id) => (id === '9221' ? 'RB' : posOf(id)), statusOf: out, max: 1 });
    assert.equal(two.applied.length, 1);
});

test('applyAutoSubs: a commissioner\'s custom_points stays; without slots the slot isn\'t checked', () => {
    const custom = applyAutoSubs({ ...ENTRY, custom_points: 150 }, { 11604: '5844' }, { slots: SLOTS, posOf, statusOf: out, max: 1 });
    assert.equal(custom.entry.custom_points, 150);
    const noSlots = applyAutoSubs(ENTRY, { 11604: '5844' }, { slots: null, posOf: () => null, statusOf: out, max: 1 });
    assert.equal(noSlots.entry.points, 164.4);
});

test('setAutoSub / autoSubsFor: per league and week, one sub per player, other seasons dropped', () => {
    setAutoSub('L1', 2026, 12, '11604', '5844');
    assert.deepEqual(autoSubsFor('L1', 2026, 12), { 11604: '5844' });
    assert.deepEqual(autoSubsFor('L1', 2026, 13), {});
    assert.deepEqual(autoSubsFor('L2', 2026, 12), {});
    // Naming the same player for another starter moves him.
    setAutoSub('L1', 2026, 12, '9999', '5844');
    assert.deepEqual(autoSubsFor('L1', 2026, 12), { 9999: '5844' });
    setAutoSub('L1', 2026, 12, '9999', null);
    assert.equal(localStorage.getItem(KEYS.mls.autoSubs), null, 'nothing left: the key goes');
    setAutoSub('L1', 2025, 17, '1', '2');
    setAutoSub('L1', 2026, 1, '3', '4');
    assert.deepEqual(JSON.parse(localStorage.getItem(KEYS.mls.autoSubs)), { L1: { '2026-1': { 3: '4' } } });
    store.set(KEYS.mls.autoSubs, 'not json');
    assert.deepEqual(autoSubsFor('L1', 2026, 1), {});
});
