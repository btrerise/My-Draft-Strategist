// The weekly lineup check's rules (improvements S70, js/mls/commish/lineupCheck.js) on made-up lineups.
import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const { activeIds, countedWeeks, postText, weekIssues } = await import('../../js/mls/commish/lineupCheck.js');

const SLOTS = ['QB', 'RB', 'REC_FLEX', 'SUPER_FLEX'];
const team = (roster_id, starters, more = {}) => ({ roster_id, matchup_id: 1, starters, players: starters, ...more });
const active = new Set(['a', 'b', 'c', 'd']);
const ask = (entries, more = {}) => weekIssues({ week: 7, entries, slots: SLOTS, active, onBye: (id) => id.startsWith('bye'), ...more });
const short = (issues) => issues.map(x => [x.rosterId, x.slot, x.id, x.kind, x.sub]);

test('an empty slot, a bye and an inactive starter; a full lineup says nothing', () => {
    assert.deepEqual(short(ask([team(1, ['a', '0', 'bye1', 'x']), team(2, ['a', 'b', 'c', 'd'])])), [
        [1, 'RB', null, 'empty', false], [1, 'REC_FLEX', 'bye1', 'bye', false], [1, 'SUPER_FLEX', 'x', 'inactive', false]]);
});

test('with auto-subs only the inactive starter is one to check in Sleeper', () => {
    assert.deepEqual(ask([team(1, ['0', 'bye1', 'x', 'a'])], { autoSubs: true }).map(x => x.sub), [false, false, true]);
});

test('two empty slots have their own keys, and a key names the week, the team and the player', () => {
    assert.deepEqual(ask([team(3, ['a', '0', '0', 'x'])]).map(x => x.key), ['7-3-slot1', '7-3-slot2', '7-3-x']);
});

test("someone who played isn't on bye, whatever his team now says", () => {
    assert.deepEqual(ask([team(1, ['bye1', 'b', 'c', 'd'])], { active: new Set([...active, 'bye1']) }), []);
});

test('before the games are over, or without stats, nobody is inactive', () => {
    const lineup = [team(1, ['x', '0', 'bye1', 'd'])];
    assert.deepEqual(ask(lineup, { over: false }).map(x => x.kind), ['empty', 'bye']);
    assert.deepEqual(ask(lineup, { active: null }).map(x => x.kind), ['empty', 'bye']);
});

test('a team with no game is skipped; in a guillotine league, a team with no players', () => {
    const out = team(1, ['0', '0', '0', '0'], { matchup_id: null, players: [] });
    assert.deepEqual(ask([out]), []);
    const alive = team(2, ['a', '0', 'c', 'd'], { matchup_id: null });
    assert.deepEqual(ask([alive]), []);
    assert.deepEqual(short(ask([out, alive], { guillotine: true })), [[2, 'RB', null, 'empty', false]]);
    assert.deepEqual(ask(null), []);
});

test('active players come from gms_active or gp, and an empty week is no answer', () => {
    assert.deepEqual([...activeIds({ a: { gms_active: 1 }, b: { gp: 1 }, c: { pts_ppr: 0 } })], ['a', 'b']);
    assert.equal(activeIds({}), null);
    assert.equal(activeIds(null), null);
});

test('season counts stop at the playoffs', () => {
    assert.deepEqual(countedWeeks(3, 15), [1, 2, 3]);
    assert.equal(countedWeeks(17, 15).length, 14);
    assert.equal(countedWeeks(17, 0).length, 17);
    assert.deepEqual(countedWeeks(0, 15), []);
});

test('the post has a line per team', () => {
    const issues = ask([team(1, ['0', '0', 'bye1', 'a']), team(2, ['x', 'b', 'c', 'd'])], { slots: ['FLEX', 'FLEX', 'WR', 'QB'] });
    const say = { week: 7, issues, teamName: (id) => ({ 1: 'Oak ', 2: 'Pine' })[id], player: (id) => (id === 'x' ? { name: 'Xavier Vale', pos: 'QB' } : { name: 'Ben Yew', pos: '' }) };
    assert.equal(postText({ ...say, over: true }), 'Week 7 lineup check, worth a look:\n\nOak: 2 empty FLEX slots, Ben Yew on bye\n\nPine: Xavier Vale (QB) inactive');
    const named = ask([team(1, ['0', '0', '0', 'a'])], { slots: ['REC_FLEX', 'WRRB_FLEX', 'SUPER_FLEX', 'QB'] });
    assert.match(postText({ ...say, issues: named, over: true }), /Oak: empty WR\/TE slot, empty WR\/RB slot, empty superflex slot$/);
    assert.match(postText({ ...say, over: false }), /^Week 7 lineups that still need a look:\n/);
});
