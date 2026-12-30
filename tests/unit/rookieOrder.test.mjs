// The rookie draft order's rules (improvements S71). Made-up teams: roster ids 1 to 8, Max PF 100 x the id, 4 playoff teams.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyMoves, laterPicksTraded, rookieOrder, rookieRounds, slotList } from '../../js/shared/rookieOrder.js';

const roster = (id, over = {}) => ({ roster_id: id, settings: { wins: id, losses: 14 - id, ties: 0, fpts: 90 * id, ppts: 100 * id, ...over } });
const rosters = [8, 3, 1, 6, 5, 2, 7, 4].map(id => roster(id));
const league = { status: 'post_season', settings: { playoff_week_start: 15, playoff_teams: 4 } };
// Teams 2, 6, 7 and 8 are in: 2 beat 8, 7 beat 6, and 2 beat 7 for the title.
const semis = [{ r: 1, m: 1, t1: 8, t2: 2, w: 2, l: 8 }, { r: 1, m: 2, t1: 7, t2: 6, w: 7, l: 6 }];
const done = [...semis, { r: 2, m: 3, p: 1, t1: 2, t2: 7, w: 2, l: 7 }, { r: 2, m: 4, p: 3, t1: 8, t2: 6, w: 6, l: 8 }];
const order = (over) => rookieOrder({ league, rosters, winners: done, ...over });
const ids = (o) => o.slots.map(s => s.id ?? '?');

test('Max PF, finalists last: the title game loser, then the champion', () => {
    assert.deepEqual(ids(order()), [1, 3, 4, 5, 6, 8, 7, 2]);
    assert.equal(order().state, 'final');
});
test('Max PF, then playoff teams: by final place, whatever the records', () => {
    assert.deepEqual(ids(order({ rule: 'missed' })), [1, 3, 4, 5, 8, 6, 7, 2]); // 6 beat 8 for 3rd place
    const better6 = rosters.map(r => (r.roster_id === 6 ? roster(6, { wins: 13, losses: 1 }) : r));
    assert.deepEqual(ids(order({ rule: 'missed', rosters: better6 })), [1, 3, 4, 5, 8, 6, 7, 2]);
});
test('a playoff team with a low Max PF: early by the first rule, behind every team that missed by the second', () => {
    const low6 = rosters.map(r => (r.roster_id === 6 ? roster(6, { ppts: 50 }) : r));
    assert.deepEqual(ids(order({ rosters: low6 })), [6, 1, 3, 4, 5, 8, 7, 2]);
    assert.deepEqual(ids(order({ rosters: low6, rule: 'missed' })), [1, 3, 4, 5, 8, 6, 7, 2]);
});
// F78: ten teams, six in the playoffs (5 to 10; 10 and 9 have byes). 8 beat 5 and 7 beat 6; then 10 beat 7 and 9 beat 8. Each
// place game goes to the worse record, so an order by record would get all three wrong.
const ten = Array.from({ length: 10 }, (_, i) => roster(i + 1));
const sixIn = { status: 'in_season', settings: { playoff_week_start: 15, playoff_teams: 6 } };
const bracket = (won = {}) => [
    { r: 1, m: 1, t1: 8, t2: 5 }, { r: 1, m: 2, t1: 7, t2: 6 },
    { r: 2, m: 3, t1: 10, t2: 7 }, { r: 2, m: 4, t1: 9, t2: 8 }, { r: 2, m: 5, p: 5, t1: 5, t2: 6 },
    { r: 3, m: 6, p: 1, t1: 10, t2: 9 }, { r: 3, m: 7, p: 3, t1: 7, t2: 8 },
].map(g => { const w = { 1: 8, 2: 7, 3: 10, 4: 9, ...won }[g.m] ?? null; return { ...g, w, l: w && (w === g.t1 ? g.t2 : g.t1) }; });
const places = (winners, over) => rookieOrder({ rule: 'missed', league: sixIn, rosters: ten, winners, ...over });
const opened = (o) => o.slots.flatMap((s, i) => (s.open ? [[i + 1, s.label, s.candidates.slice().sort((a, b) => a - b)]] : []));

test('Max PF, then playoff teams: no place game over, so all six playoff picks wait for theirs', () => {
    const o = places(bracket());
    assert.equal(o.state, 'playoffs');
    assert.deepEqual(ids(o), [1, 2, 3, 4, '?', '?', '?', '?', '?', '?']);
    assert.deepEqual(opened(o), [
        [5, '5th place game loser', [5, 6]], [6, '5th place game winner', [5, 6]], [7, '3rd place game loser', [7, 8]],
        [8, '3rd place game winner', [7, 8]], [9, 'Title game loser', [9, 10]], [10, 'Champion', [9, 10]],
    ]);
});
test('Max PF, then playoff teams: only the 5th place game over sets its two picks', () => {
    const o = places(bracket({ 5: 5 }));
    assert.equal(o.state, 'playoffs');
    assert.deepEqual(ids(o), [1, 2, 3, 4, 6, 5, '?', '?', '?', '?']);
    // Sleeper hasn't written the winner down: the final scores say it.
    assert.deepEqual(ids(places(bracket(), { winnerOf: (g) => (g.m === 5 ? 5 : null) })), ids(o));
});
test('Max PF, then playoff teams: every game over is 6th, 5th, 4th, 3rd, runner-up, champion', () => {
    const o = places(bracket({ 5: 5, 6: 9, 7: 7 }));
    assert.equal(o.state, 'final');
    assert.deepEqual(ids(o), [1, 2, 3, 4, 6, 5, 8, 7, 10, 9]);
});
test('Max PF, then playoff teams: before the place games have teams, everyone who could be in them', () => {
    const late = bracket({ 1: null, 2: null, 3: null, 4: null }).map(g => (g.r === 1 ? g : { ...g, t1: g.r === 2 && !g.p ? g.t1 : null, t2: null }));
    assert.deepEqual(opened(places(late))[0], [5, '5th place game loser', [5, 6, 7, 8]]);
    // Round 1's scores are in, its next games aren't filled in: 5th place is between its two losers.
    const o = places(late, { winnerOf: (g) => ({ 1: 8, 2: 7 })[g.m] ?? null });
    assert.deepEqual(opened(o)[1], [6, '5th place game winner', [5, 6]]);
    assert.deepEqual(opened(o)[2], [7, '3rd place game loser', [7, 8, 9, 10]]);
});
test('Max PF, then playoff teams: the picks follow the league\u2019s size and its playoff teams', () => {
    // Four in, of eight: 4th, 3rd, runner-up, champion.
    const open4 = order({ rule: 'missed', winners: done.map(g => (g.p ? { ...g, w: null, l: null } : g)) });
    assert.deepEqual(opened(open4).map(([n, label]) => [n, label]), [[5, '3rd place game loser'], [6, '3rd place game winner'], [7, 'Title game loser'], [8, 'Champion']]);
    // Five in: round 1's only loser is 5th, with no game to wait for.
    const five = { ...league, settings: { ...league.settings, playoff_teams: 5 } };
    const w5 = [{ r: 1, m: 1, t1: 5, t2: 4, w: 5, l: 4 }, { r: 2, m: 2, t1: 8, t2: 5, w: 8, l: 5 }, { r: 2, m: 3, t1: 7, t2: 6, w: 7, l: 6 },
        { r: 3, m: 4, p: 1, t1: 8, t2: 7 }, { r: 3, m: 5, p: 3, t1: 5, t2: 6 }];
    assert.deepEqual(ids(order({ rule: 'missed', league: five, winners: w5 })), [1, 2, 3, 4, '?', '?', '?', '?']);
    // Seven in: 7th lost twice; until then the 5th place game knows one team, and 7th is one of the other two.
    const seven = { ...league, settings: { ...league.settings, playoff_teams: 7 } };
    const w7 = (over) => [
        { r: 1, m: 1, t1: 7, t2: 4, w: 4, l: 7 }, { r: 1, m: 2, t1: 3, t2: 6, w: 6, l: 3 }, { r: 1, m: 3, t1: 5, t2: 2, w: 5, l: 2 },
        { r: 2, m: 4, t1: 8, t2: 6 }, { r: 2, m: 5, t1: 5, t2: 4 }, { r: 2, m: 6, t1: 7, t2: 2, ...over },
        { r: 3, m: 7, p: 1 }, { r: 3, m: 8, p: 3 }, { r: 3, m: 9, p: 5, t1: 3, t2: null, t2_from: { w: 6 } },
    ];
    const at7 = (over) => opened(order({ rule: 'missed', league: seven, winners: w7(over) }));
    assert.deepEqual(at7()[0], [2, 'Waiting for the playoffs', [2, 7]]);
    assert.deepEqual(at7()[1], [3, '5th place game loser', [2, 3, 7]]);
    assert.deepEqual(at7({ w: 2, l: 7 })[0], [3, '5th place game loser', [2, 3]]); // 7th is set
});
test('Max PF, then playoff teams: with no game to settle a place, the worse record picks first', () => {
    const noPlace = done.filter(g => !(g.p > 1));
    assert.deepEqual(ids(order({ rule: 'missed', winners: noPlace })), [1, 3, 4, 5, 6, 8, 7, 2]);
    // The season is over and the 3rd place game was a tie.
    const tied = done.map(g => (g.p === 3 ? { ...g, w: null, l: null } : g));
    assert.equal(order({ rule: 'missed', winners: tied, league: { ...league, status: 'complete' } }).state, 'final');
    assert.equal(order({ rule: 'missed', winners: tied }).state, 'playoffs');
});
test('the other three rules don\u2019t wait for a place game', () => {
    for (const rule of ['finalists', 'everyone', 'standings']) {
        const before = places(bracket(), { rule }), after = places(bracket({ 5: 5, 7: 7 }), { rule });
        assert.deepEqual(before, after);
        assert.deepEqual(ids(before).slice(0, 8), [1, 2, 3, 4, 5, 6, 7, 8]);
    }
});
test('Max PF for everyone and reverse standings need no bracket', () => {
    assert.deepEqual(ids(order({ rule: 'everyone', winners: [] })), [1, 2, 3, 4, 5, 6, 7, 8]);
    const swap = rosters.map(r => (r.roster_id === 1 ? roster(1, { wins: 14, losses: 0 }) : r));
    assert.deepEqual(ids(order({ rule: 'standings', winners: [], rosters: swap })), [2, 3, 4, 5, 6, 7, 8, 1]);
    assert.equal(order({ rule: 'standings', winners: [] }).state, 'final');
});
test('a tie on Max PF goes to the worse record, then fewer points; hundredths count', () => {
    const tie = rosters.map(r => (r.roster_id === 3 ? roster(3, { ppts: 400 }) : r));
    assert.deepEqual(ids(order({ rosters: tie })).slice(0, 4), [1, 3, 4, 5]);
    const hundredths = tie.map(r => (r.roster_id === 3 ? roster(3, { ppts: 400, ppts_decimal: 1 }) : r));
    assert.deepEqual(ids(order({ rosters: hundredths })).slice(0, 4), [1, 4, 3, 5]);
});

test('before the title game only its two slots are open, and they name both teams', () => {
    const o = order({ winners: [...semis, { r: 2, m: 3, p: 1, t1: 2, t2: 7 }] });
    assert.equal(o.state, 'playoffs');
    assert.deepEqual(ids(o), [1, 3, 4, 5, 6, 8, '?', '?']);
    assert.deepEqual(o.slots[6], { open: true, game: 'title game', label: 'Title game loser', candidates: [2, 7] });
    assert.equal(o.slots[7].label, 'Champion');
});
test('Sleeper late with the semifinal winners: the final scores say who went out', () => {
    const late = [{ r: 1, m: 1, t1: 8, t2: 2 }, { r: 1, m: 2, t1: 7, t2: 6 }, { r: 2, m: 3, p: 1, t1: null, t2: null }];
    assert.deepEqual(ids(order({ winners: late, winnerOf: (g) => ({ 1: 2, 2: 7 })[g.m] ?? null })), [1, 3, 4, 5, 6, 8, '?', '?']);
    // Without them, a slot is set only if every way the games can go agrees: 2 (Max PF 200) is in the way of the rest.
    const o = order({ winners: late });
    assert.deepEqual(ids(o), [1, '?', '?', '?', '?', '?', '?', '?']);
    assert.deepEqual(ids(order({ winners: late, rule: 'missed' })).slice(0, 4), [1, 3, 4, 5]);
    // One semifinal over: its loser is out, so it can't be in the title game.
    const one = order({ winners: late, winnerOf: (g) => (g.m === 1 ? 2 : null) });
    assert.deepEqual(one.slots[7].candidates.sort(), [2, 6, 7]);
});
test('byes, and the losers\u2019 game Sleeper leaves unmarked with seven playoff teams', () => {
    const seven = { ...league, settings: { ...league.settings, playoff_teams: 7 } };
    const winners = [
        { r: 1, m: 1, t1: 7, t2: 4, w: 4, l: 7 }, { r: 1, m: 2, t1: 3, t2: 6, w: 6, l: 3 }, { r: 1, m: 3, t1: 5, t2: 2, w: 5, l: 2 },
        { r: 2, m: 4, t1: 8, t2: 6, w: 8, l: 6 }, { r: 2, m: 5, t1: 5, t2: 4, w: 5, l: 4 }, { r: 2, m: 6, t1: 7, t2: 2, w: 2, l: 7 },
        { r: 3, m: 7, p: 1, t1: 8, t2: 5, w: 5, l: 8 }, { r: 3, m: 9, p: 5, t1: 3, t2: 2, w: 3, l: 2 },
    ];
    assert.deepEqual(ids(order({ league: seven, winners, rule: 'missed' })), [1, 7, 2, 3, 4, 6, 8, 5]);
});
test('before the regular season is over it is today\u2019s Max PF, and before any game there is no order', () => {
    const mid = rosters.map(r => roster(r.roster_id, { wins: 2, losses: 3 }));
    const o = order({ rosters: mid });
    assert.equal(o.state, 'season');
    assert.deepEqual(ids(o), [1, 2, 3, 4, 5, 6, 7, 8]);
    assert.equal(order({ rosters: rosters.map(r => roster(r.roster_id, { wins: 0, losses: 0 })) }).state, 'empty');
    assert.equal(order({ rosters: rosters.map(r => roster(r.roster_id, { ppts: undefined })) }).state, 'noMaxPf');
});
test('a median league plays two games a week, and a bracket with teams missing isn\u2019t read yet', () => {
    const median = { ...league, settings: { ...league.settings, league_average_match: 1 } };
    assert.equal(order({ league: median }).state, 'season'); // 14 games are 7 weeks
    assert.equal(order({ winners: [{ r: 1, m: 1, t1: 8, t2: null }, { r: 1, m: 2, t1: 7, t2: 6 }, { r: 2, m: 3, p: 1 }] }).state, 'season');
});

test('moves happen one after another; a team whose slot is open stays put', () => {
    const slots = [{ id: 1 }, { id: 2 }, { id: 3 }, { open: true, candidates: [4, 5] }];
    const at = (moves) => applyMoves(slots, moves).map(s => s.id ?? '?');
    assert.deepEqual(at([{ id: 3, slot: 1 }]), [3, 1, 2, '?']);
    assert.deepEqual(at([{ id: 3, slot: 1 }, { id: 1, slot: 1 }]), [1, 3, 2, '?']);
    assert.deepEqual(at([{ id: 4, slot: 1 }]), [1, 2, 3, '?']);
    assert.deepEqual(at(undefined), [1, 2, 3, '?']);
});
test('every round runs the same way; a traded pick shows its new owner, and an extra pick ends its round', () => {
    const slots = [{ id: 1 }, { open: true, label: 'Champion', candidates: [2, 3] }];
    const traded = [{ season: '2027', round: 1, roster_id: 1, owner_id: 3 }, { season: '2027', round: 2, roster_id: 2, owner_id: 1 }, { season: '2028', round: 1, roster_id: 2, owner_id: 1 }];
    const [one, two] = rookieRounds({ slots, rounds: 2, traded, season: 2027, extras: [{ round: 2, id: 3 }] });
    assert.deepEqual(one.picks[0], { label: '1.01', team: 1, holder: 3 });
    assert.equal(one.picks.length, 2);
    assert.equal(two.picks[0].holder, 1);
    assert.deepEqual(two.picks[1].candidates, [{ team: 2, holder: 1 }, { team: 3, holder: 3 }]);
    assert.deepEqual(two.picks[2], { label: '2.03', team: 3, holder: 3, extra: true, index: 0 });
});
test('later picks traded away, by team; a pick that came back isn\u2019t one', () => {
    const t = (season, round, roster_id, owner_id) => ({ season, round, roster_id, owner_id });
    assert.deepEqual(laterPicksTraded([t('2027', 1, 1, 2), t('2028', 2, 1, 2), t('2028', 1, 3, 2), t('2029', 1, 3, 2), t('2028', 1, 2, 2)], 2027),
        [{ id: 3, picks: [{ season: 2028, round: 1 }, { season: 2029, round: 1 }] }, { id: 1, picks: [{ season: 2028, round: 2 }] }]);
});
test('slot numbers read as a list', () => {
    assert.equal(slotList([1, 2, 3, 4]), '1 to 4');
    assert.equal(slotList([11, 12]), '11 and 12');
    assert.equal(slotList([1, 3, 5, 6, 7]), '1, 3 and 5 to 7');
});
test("a finished season whose bracket Sleeper didn't send isn't final, unless the league has no playoffs", () => {
    const over = { ...league, status: 'complete' };
    assert.equal(order({ league: over, winners: [] }).state, 'noBracket');
    assert.equal(order({ league: over, winners: [], rule: 'missed' }).state, 'noBracket');
    assert.equal(order({ league: { ...over, settings: { ...league.settings, playoff_teams: 0 } }, winners: [] }).state, 'final');
});
