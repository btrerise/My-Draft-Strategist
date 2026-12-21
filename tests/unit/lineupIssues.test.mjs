// What on a lineup needs you before kickoff (js/mls/lineup/issues.js, improvements S11): the rule the Lineup
// tab's "This lineup needs you" box and the Dashboard's "lineups need you" box share. gameInfo.js's
// getLineupIssues passes the real statuses, kickoffs, byes, locks and IR rules; here they're plain stand-ins.
// tests/mls-lineup-needs.spec.mjs covers both places end to end.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { lineupIssues, lineupIssueItems, joinAnd, needsLineupButton, needsYou, findChips, sleeperLineupChanges, swapFor, findChipFor, irEligible, leagueNeeds, leagueNeedKeys, needKindsText } from '../../js/mls/lineup/issues.js';

const OUT = ['D', 'OUT', 'IR', 'PUP', 'SUS', 'NFI', 'DNR']; // SIM_EXCLUDE_STATUSES
const ctx = (over = {}) => ({ bestBall: false, outStatuses: OUT, kickedOff: (p) => !!p.started, onBye: (p) => !!p.bye,
    kickoffMs: (p) => (p.ko ?? NaN), kept: (p) => !!p.locked, irRules: null, rosterSize: null, roster: [], ...over });
const s = (slot, player) => ({ slot, player });
const items = (issues) => lineupIssueItems(issues);
const texts = (issues) => items(issues).map(i => i.text.replace(/ /g, ' '));
let nextId = 1;
const pl = (name, pos, extra = {}) => ({ id: String(nextId++), name, pos, posRank: 50, flexRank: 50, ...extra });
const RULES = { slots: 2, allow: { OUT: true, D: false, SUS: false, DNR: false, COV: true, NA: false } };

const chase = pl("Ja'Marr Chase", 'WR', { isReserve: true, ko: 3000 });
const allen = pl('Josh Allen', 'QB', { inj: 'D', ko: 2000 });
const henry = pl('Derrick Henry', 'RB', { inj: 'Q' });
const higgins = pl('Tee Higgins', 'WR', { bye: true });

describe('lineupIssues: starters', () => {
    test('a healthy lineup has none', () => {
        const issues = lineupIssues([s('QB1', pl('A', 'QB')), s('RB1', henry)], ctx());
        assert.deepEqual(items(issues), []);
        assert.ok(Number.isNaN(issues.firstKickoffMs));
    });

    test('Questionable is not injured; Doubtful, Out and IR are', () => {
        const out = pl('B', 'RB', { inj: 'OUT' }), ir = pl('C', 'WR', { inj: 'IR' });
        const issues = lineupIssues([s('QB1', allen), s('RB1', henry), s('RB2', out), s('WR1', ir)], ctx());
        assert.deepEqual(issues.injured, [allen, out, ir]);
    });

    test('IR slot, bye and empty slots, in lineup order; the earliest kickoff among them', () => {
        const issues = lineupIssues([s('QB1', allen), s('WR1', chase), s('WR2', higgins), s('TE1', null), s('FLEX1', null), s('FLEX2', null)], ctx());
        assert.deepEqual([issues.injured, issues.irSlot, issues.bye, issues.empty], [[allen], [chase], [higgins], ['TE', 'FLEX', 'FLEX']]);
        assert.equal(issues.firstKickoffMs, 2000);
    });

    test('injured AND in the IR slot: injured only (no "activate" for a player who is out)', () => {
        const both = pl('D', 'WR', { inj: 'OUT', isReserve: true });
        const issues = lineupIssues([s('WR1', both)], ctx());
        assert.deepEqual([issues.injured, issues.irSlot], [[both], []]);
        assert.deepEqual(texts(issues), ['D is Out: no healthy WR on your bench']);
    });

    test('injured and on bye: injured only', () => {
        const both = pl('E', 'WR', { inj: 'OUT', bye: true });
        const issues = lineupIssues([s('WR1', both)], ctx());
        assert.deepEqual([issues.injured, issues.bye], [[both], []]);
    });

    test('a starter whose game has kicked off is left out; nothing in Best Ball; no lineup yet', () => {
        assert.deepEqual(items(lineupIssues([s('QB1', { ...allen, started: true }), s('WR1', { ...chase, started: true })], ctx())), []);
        assert.deepEqual(items(lineupIssues([s('QB1', allen), s('WR1', chase), s('TE1', null)], ctx({ bestBall: true }))), []);
        assert.deepEqual(items(lineupIssues(undefined, ctx())), []);
    });
});

describe('swaps and pickups', () => {
    const jj = pl('Justin Jefferson', 'WR', { inj: 'D', posRank: 2, flexRank: 3 });
    const lamb = pl('CeeDee Lamb', 'WR', { posRank: 3, flexRank: 5 });
    const nacua = pl('Puka Nacua', 'WR', { posRank: 4, flexRank: 7 });
    const bijan = pl('Bijan Robinson', 'RB', { posRank: 1, flexRank: 1 });

    test('the best healthy bench player at his position, with a Swap', () => {
        const issues = lineupIssues([s('WR1', jj)], ctx(), [nacua, bijan, lamb]);
        assert.equal(swapFor(issues, jj), lamb);
        const [item] = items(issues);
        assert.equal(item.text.replace(/ /g, ' '), 'Justin Jefferson is Doubtful: start CeeDee Lamb instead?');
        assert.deepEqual(item.swap, { out: jj, in: lamb });
        assert.deepEqual(findChips(items(issues)), []);
        assert.equal(needsLineupButton(issues), true);
    });

    test('skips bench players who are injured, on bye, kicked off, in the IR slot or on taxi', () => {
        const bench = [
            pl('Hurt', 'WR', { inj: 'OUT', posRank: 1 }), pl('Bye', 'WR', { bye: true, posRank: 1 }),
            pl('Played', 'WR', { started: true, posRank: 1 }), pl('Reserve', 'WR', { isReserve: true, posRank: 1 }),
            pl('Taxi', 'WR', { isTaxi: true, posRank: 1 }), nacua,
        ];
        assert.equal(swapFor(lineupIssues([s('WR1', jj)], ctx(), bench), jj), nacua);
    });

    test('a flex slot takes the best FLEX rank once his position has nobody; a strict slot never another position', () => {
        const te = pl('Hurt TE', 'TE', { inj: 'OUT' });
        assert.equal(swapFor(lineupIssues([s('FLEX1', te)], ctx(), [lamb, bijan]), te), bijan);
        const issues = lineupIssues([s('TE1', te)], ctx(), [lamb, bijan]);
        assert.equal(swapFor(issues, te), null);
        assert.deepEqual(items(issues).map(i => [i.text, i.find]), [['Hurt TE is Out: no healthy TE on your bench', 'TE']]);
    });

    // S12 round 3 (owner's request): the suggestion picks the way the optimizer would fill that slot
    // (pickForSlot, js/mls/lineup/flexChoice.js), projections included.
    test('a flex slot: the optimizer\'s FLEX rule, not "his position first"', () => {
        const hurt = pl('Hurt WR', 'WR', { inj: 'OUT' });
        // A better FLEX rank wins over a same-position player.
        assert.equal(swapFor(lineupIssues([s('FLEX1', hurt)], ctx(), [lamb, bijan]), hurt), bijan);
        // No FLEX ranks: the best-ranked at each position, by projection; within a position, rank over projection;
        // a ranked player over an unranked one.
        const wr50 = pl('WR50', 'WR', { posRank: 50, flexRank: 999, proj: 2 });
        const wr55 = pl('WR55', 'WR', { posRank: 55, flexRank: 999, proj: 12 });
        const te10 = pl('TE10', 'TE', { posRank: 10, flexRank: 999, proj: 9 });
        const ur = pl('Unranked', 'TE', { posRank: 999, flexRank: 999, proj: 30 });
        const c = ctx({ projOf: (p) => p.proj ?? null });
        assert.equal(swapFor(lineupIssues([s('FLEX1', hurt)], c, [wr55, ur, wr50, te10]), hurt), te10);
        assert.equal(swapFor(lineupIssues([s('FLEX1', hurt)], c, [wr55, ur, wr50]), hurt), wr50);
        assert.equal(swapFor(lineupIssues([s('WR1', hurt)], c, [wr55, ur, wr50]), hurt), wr50);
    });

    test('an SFLEX slot: a ranked QB first; with nobody ranked, the higher projection', () => {
        const hurt = pl('Hurt QB', 'QB', { inj: 'OUT' });
        const c = ctx({ projOf: (p) => p.proj ?? null });
        const qb = pl('QB20', 'QB', { posRank: 20, flexRank: 999, proj: 14 });
        const wr = pl('WR3', 'WR', { posRank: 3, flexRank: 5, proj: 20 });
        assert.equal(swapFor(lineupIssues([s('SFLEX1', hurt)], c, [wr, qb]), hurt), qb);
        const a = pl('A', 'RB', { posRank: 999, flexRank: 999, proj: 4 }), b = pl('B', 'QB', { posRank: 999, flexRank: 999, proj: 11 });
        assert.equal(swapFor(lineupIssues([s('SFLEX1', hurt)], c, [a, b]), hurt), b);
    });

    test('a strict slot with nobody ranked: the higher projection, as the optimizer picks (F49)', () => {
        const hurt = pl('Hurt TE', 'TE', { inj: 'OUT' });
        const c = ctx({ projOf: (p) => p.proj ?? null });
        const low = pl('Higgins', 'TE', { posRank: 999, flexRank: 999, proj: 3.8 });
        const high = pl('Loveland', 'TE', { posRank: 999, flexRank: 999, proj: 8.7 });
        assert.equal(swapFor(lineupIssues([s('TE1', hurt)], c, [low, high]), hurt), high);
    });

    test('each bench player is suggested once', () => {
        const a = pl('A', 'WR', { inj: 'D' }), b = pl('B', 'WR', { inj: 'D' });
        const issues = lineupIssues([s('WR1', a), s('WR2', b)], ctx(), [lamb]);
        assert.equal(swapFor(issues, a), lamb);
        assert.equal(swapFor(issues, b), null);
        assert.deepEqual(findChips(items(issues)), ['WR']);
    });

    test('a bye starter with a healthy backup gets a swap too', () => {
        assert.deepEqual(texts(lineupIssues([s('WR1', higgins)], ctx(), [lamb])), ['Tee Higgins is on bye: start CeeDee Lamb instead?']);
    });

    test('pickups: empty slots and starters nobody can replace, as Top Available chips', () => {
        const out = pl('Out RB', 'RB', { inj: 'OUT' });
        const issues = lineupIssues([s('RB1', out), s('RB2', null), s('WRTE1', null), s('SFLEX1', null), s('K1', null), s('FLEX1', null), s('FLEX2', null)], ctx(), []);
        assert.deepEqual(texts(issues), ['Out RB is Out: no healthy RB on your bench', 'RB slot is empty', 'W/T slot is empty',
            'SFLEX slot is empty', 'K slot is empty', '2 FLEX slots are empty']);
        assert.deepEqual(findChips(items(issues)), ['RB', 'FLEX', 'ALL', 'K']);
        assert.equal(needsLineupButton(issues), false);
        assert.deepEqual([findChipFor('WRRB'), findChipFor('DEF')], ['FLEX', 'DEF']);
        // A flex slot's "who": every position it takes.
        const flexOut = pl('Hurt Flex', 'WR', { inj: 'OUT' });
        assert.deepEqual(texts(lineupIssues([s('FLEX1', flexOut)], ctx(), [])), ['Hurt Flex is Out: no healthy RB, WR or TE on your bench']);
    });
});

describe('starters you kept are muted', () => {
    test('a locked injured or bye starter: muted, not counted, no swap', () => {
        const lamb = pl('CeeDee Lamb', 'WR', { posRank: 3 });
        const issues = lineupIssues([s('QB1', { ...allen, locked: true }), s('WR1', { ...higgins, locked: true })], ctx(), [lamb]);
        assert.deepEqual(issues.swaps, []);
        const list = items(issues);
        assert.deepEqual(list.map(i => [i.kind, i.muted, i.text.replace(/ /g, ' ')]),
            [['kept', true, 'Josh Allen is Doubtful (you locked him in)'], ['kept', true, 'Tee Higgins is on bye (you locked him in)']]);
        assert.equal(needsYou(list), false);
        assert.ok(Number.isNaN(issues.firstKickoffMs));
    });

    test('a locked IR-slot starter still has to be activated', () => {
        assert.equal(needsYou(items(lineupIssues([s('WR1', { ...chase, locked: true })], ctx()))), true);
    });
});

describe('the IR slot: its rules and the roster size', () => {
    test('irEligible: NFL IR always; the league allows Out here, not Doubtful; PUP/NFI unknown; healthy and Q never', () => {
        assert.equal(irEligible('IR', RULES), true);
        assert.equal(irEligible('OUT', RULES), true);
        assert.equal(irEligible('D', RULES), false);
        assert.equal(irEligible('PUP', RULES), null);
        assert.equal(irEligible(null, RULES), false);
        assert.equal(irEligible('Q', RULES), false);
        assert.equal(irEligible('OUT', null), null);
    });

    test('a bench player whose status the IR takes, with a slot open: move him; the count when they outnumber the slots', () => {
        const kittle = pl('George Kittle', 'TE', { inj: 'OUT' }), henryOut = pl('Derrick Henry', 'RB', { inj: 'IR' });
        const doubtful = pl('Doubtful Guy', 'WR', { inj: 'D' });
        const starter = pl('Starter', 'QB');
        const roster = [starter, kittle, henryOut, doubtful, pl('Already In', 'WR', { isReserve: true, inj: 'IR' })];
        const issues = lineupIssues([s('QB1', starter)], ctx({ irRules: RULES, roster }));
        assert.equal(issues.irSlotsOpen, 1);
        assert.deepEqual(texts(issues), ['Move George Kittle to IR to free a spot (1 IR slot open)',
            'Move Derrick Henry to IR to free a spot (1 IR slot open)']);
        // A tip, not a job before kickoff: shown, not counted.
        assert.equal(needsYou(items(issues)), false);
        assert.ok(items(issues).every(i => i.note && i.kind === 'ir'));
        // No open slot: no moves. Unknown rules (manual leagues, old syncs): none either.
        assert.deepEqual(texts(lineupIssues([s('QB1', starter)], ctx({ irRules: { ...RULES, slots: 1 }, roster }))), []);
        assert.deepEqual(texts(lineupIssues([s('QB1', starter)], ctx({ roster }))), []);
    });

    test('an IR-slot bench player no longer eligible there (healthy, Questionable, or a status this IR refuses) must come out', () => {
        const healthy = pl('George Kittle', 'TE', { isReserve: true }), questionable = pl('Q Guy', 'WR', { isReserve: true, inj: 'Q' });
        const doubtful = pl('D Guy', 'RB', { isReserve: true, inj: 'D' }), out = pl('Still Out', 'RB', { isReserve: true, inj: 'OUT' });
        const pup = pl('Pup Guy', 'RB', { isReserve: true, inj: 'PUP' });
        const issues = lineupIssues([s('QB1', pl('QB', 'QB'))], ctx({ irRules: RULES, roster: [healthy, questionable, doubtful, out, pup] }));
        assert.deepEqual(issues.irStuck, [healthy, questionable, doubtful]);
        assert.equal(texts(issues)[0], 'Activate George Kittle from IR: no longer eligible, and it blocks your adds and drops');
        assert.equal(needsYou(items(issues)), true);
        assert.equal(items(issues)[0].kind, 'ir');
    });

    test('a full roster: activations say to drop someone first', () => {
        const roster = [chase, pl('A', 'QB'), pl('B', 'RB')];
        const starters = [s('WR1', chase), s('QB1', roster[1])];
        assert.deepEqual(texts(lineupIssues(starters, ctx({ irRules: RULES, roster, rosterSize: 2 }))),
            ["Activate Ja'Marr Chase from IR on Sleeper (roster full: drop someone first)"]);
        assert.deepEqual(texts(lineupIssues(starters, ctx({ irRules: RULES, roster, rosterSize: 3 }))),
            ["Activate Ja'Marr Chase from IR on Sleeper"]);
    });
});

describe('lineupIssueItems wording', () => {
    test('names use no-break spaces, so a line never wraps inside one', () => {
        assert.equal(items(lineupIssues([s('QB1', allen)], ctx()))[0].text, 'Josh Allen is Doubtful: no healthy QB on your bench');
    });

    test('every status spelled out', () => {
        const players = OUT.map((inj, i) => pl(`P${i}`, 'WR', { inj }));
        assert.deepEqual(texts(lineupIssues(players.map((p, i) => s(`WR${i + 1}`, p)), ctx())).map(t => t.replace(/: no healthy WR on your bench$/, '')),
            ['P0 is Doubtful', 'P1 is Out', 'P2 is on IR', 'P3 is on PUP', 'P4 is suspended', 'P5 is on NFI', "P6 hasn't reported"]);
    });

    test('order: activations, injuries, byes, empty slots, IR moves, then what you kept', () => {
        const kittle = pl('Kittle', 'TE', { inj: 'OUT' });
        const kept = pl('Kept', 'RB', { inj: 'D', locked: true });
        const issues = lineupIssues([s('RB1', kept), s('TE1', null), s('WR2', higgins), s('QB1', allen), s('WR1', chase)],
            ctx({ irRules: RULES, roster: [kittle, chase] }));
        assert.deepEqual(items(issues).map(i => i.kind), ['ir', 'injured', 'bye', 'empty', 'ir', 'kept']);
    });

    test('joinAnd', () => {
        assert.equal(joinAnd([]), '');
        assert.equal(joinAnd(['A']), 'A');
        assert.equal(joinAnd(['A', 'B']), 'A and B');
        assert.equal(joinAnd(['A', 'B', 'C'], 'or'), 'A, B or C');
    });
});

// Improvements F7 (owner's choice): a kickoff that left a player you locked on your Sleeper bench outranks the lock.
describe('a lock the kickoff outranked', () => {
    test('one muted note per player, not counted; none in Best Ball', () => {
        const bowers = pl('Brock Bowers', 'TE', { started: true });
        const c = ctx({ roster: [bowers, pl('Other', 'WR')], lockEnded: (p) => p === bowers });
        const list = items(lineupIssues([s('QB1', pl('A', 'QB'))], c));
        assert.deepEqual(list.map(i => [i.kind, i.muted, i.note, i.text.replace(/\u00a0/g, ' ')]),
            [['kept', true, true, "Your lock on Brock Bowers no longer applies: his game started with him on your Sleeper bench. If that's not your Sleeper lineup, sync again to update."]]);
        assert.equal(needsYou(list), false);
        assert.deepEqual(items(lineupIssues([s('QB1', pl('A', 'QB'))], { ...c, bestBall: true })), []);
    });
});

describe('manual leagues: names Sleeper does not know', () => {
    test('one note, not counted', () => {
        const list = items(lineupIssues([s('QB1', pl('A', 'QB'))], ctx({ unmatched: ['Zack Nobody', 'Kenneth Walker'] })));
        assert.deepEqual(list.map(i => [i.kind, i.note, i.text.replace(/\u00a0/g, ' ')]),
            [['unmatched', true, 'No injury news for Zack Nobody and Kenneth Walker: names not found on Sleeper']]);
        assert.equal(needsYou(list), false);
    });
});

describe('sleeperLineupChanges', () => {
    test('who to start and bench on Sleeper; none when they match', () => {
        assert.deepEqual(sleeperLineupChanges(['1', '2', '3'], ['3', '2', '4']), { start: ['1'], bench: ['4'] });
        assert.deepEqual(sleeperLineupChanges(['1', '2'], ['2', '1']), { start: [], bench: [] });
    });
    // Improvements F7: a player whose game has started can't be moved on Sleeper, whichever side he's on.
    test('a player whose game has started is never a change, on either side', () => {
        // App starts 1 and 5, Sleeper starts 3 and 4 (with 2 on both). 1 and 4 have kicked off.
        const frozen = (id) => ['1', '4'].includes(id);
        assert.deepEqual(sleeperLineupChanges(['1', '2', '5'], ['3', '2', '4'], frozen), { start: ['5'], bench: ['3'] });
        // Only kicked-off differences: they match.
        assert.deepEqual(sleeperLineupChanges(['1', '2'], ['2', '4'], frozen), { start: [], bench: [] });
        // A kicked-off player who's in both lineups changes nothing.
        assert.deepEqual(sleeperLineupChanges(['1', '6'], ['1', '7'], frozen), { start: ['6'], bench: ['7'] });
        // Without the check (before kickoff), as before.
        assert.deepEqual(sleeperLineupChanges(['1', '2', '5'], ['3', '2', '4']), { start: ['1', '5'], bench: ['3', '4'] });
    });
});

// Whether a league needs you, and why (improvements F12): the rule the Dashboard's strip, each league card, the Lineup
// tab's box and the Sync All / Optimize All summaries share. A change to set on Sleeper needs you as a fix does.
describe('leagueNeeds', () => {
    const injured = () => items(lineupIssues([s('QB1', allen)], ctx()));
    const kept = () => items(lineupIssues([s('QB1', { ...allen, locked: true })], ctx()));
    const rankingsChange = (frozen) => ({ ...sleeperLineupChanges(['1', '2'], ['1', '3'], frozen), urgent: false });

    test('nothing at all', () => {
        assert.deepEqual(leagueNeeds({ items: [], sleeper: null }), { needs: false, fix: 0, set: false });
        assert.deepEqual(leagueNeeds(), { needs: false, fix: 0, set: false });
    });
    test('only a rankings change: needs you, to set on Sleeper', () => {
        assert.deepEqual(leagueNeeds({ items: [], sleeper: rankingsChange() }), { needs: true, fix: 0, set: true });
    });
    test('only a to-do: needs you, to fix', () => {
        assert.deepEqual(leagueNeeds({ items: injured(), sleeper: null }), { needs: true, fix: 1, set: false });
    });
    test('both: a fix and a set', () => {
        assert.deepEqual(leagueNeeds({ items: injured(), sleeper: rankingsChange() }), { needs: true, fix: 1, set: true });
    });
    test('a change with a kicked-off player is never counted (F7)', () => {
        const frozen = (id) => id === '2' || id === '3';
        assert.deepEqual(leagueNeeds({ items: [], sleeper: rankingsChange(frozen) }), { needs: false, fix: 0, set: false });
    });
    test('an injured or bye player still starting on Sleeper is a fix, not a set', () => {
        const sleeper = { start: ['Puka Nacua'], bench: ['George Kittle'], urgent: true };
        assert.deepEqual(leagueNeeds({ items: [], sleeper }), { needs: true, fix: 1, set: false });
    });
    test('a starter you kept, or a note, never counts; a change beside it still does', () => {
        assert.deepEqual(leagueNeeds({ items: kept(), sleeper: null }), { needs: false, fix: 0, set: false });
        assert.deepEqual(leagueNeeds({ items: kept(), sleeper: rankingsChange() }), { needs: true, fix: 0, set: true });
    });
    test('Best Ball never needs you', () => {
        assert.deepEqual(leagueNeeds({ items: injured(), sleeper: rankingsChange(), bestBall: true }), { needs: false, fix: 0, set: false });
    });
    test("the ✕ keys change when a league gains a change to set", () => {
        const before = leagueNeedKeys('L1', leagueNeeds({ items: injured() }));
        const after = leagueNeedKeys('L1', leagueNeeds({ items: injured(), sleeper: rankingsChange() }));
        assert.deepEqual(before, ['fix:L1']);
        assert.deepEqual(after, ['fix:L1', 'set:L1']);
        assert.deepEqual(leagueNeedKeys('L1', leagueNeeds({})), []);
    });
    test('the kinds after the count', () => {
        assert.equal(needKindsText(1, 2), '1 to fix · 2 to set on Sleeper');
        assert.equal(needKindsText(0, 2), '2 to set on Sleeper');
        assert.equal(needKindsText(3, 0), '3 to fix');
        assert.equal(needKindsText(0, 0), '');
    });
});

// Auto-subs (improvements F32): in a league with them on, a note before kickoff to set one in Sleeper for a starter who
// may sit. A note, so it never counts toward "needs you".
describe('lineupIssues: auto-sub reminders', () => {
    const q = pl('Justin Jefferson', 'WR', { inj: 'Q' });
    const keptOut = pl('Brock Bowers', 'TE', { inj: 'OUT', locked: true });
    const played = pl('Saquon Barkley', 'RB', { inj: 'Q', started: true });
    const healthy = pl('Puka Nacua', 'WR');
    const lineup = [s('WR1', q), s('TE1', keptOut), s('RB1', played), s('WR2', healthy)];

    test('Questionable, or an injured starter you kept in, still to play: a note each', () => {
        const issues = lineupIssues(lineup, ctx({ autoSubs: true }));
        assert.deepEqual(issues.autoSubTips, [q, keptOut]);
        const notes = items(issues).filter(i => i.kind === 'autosub');
        assert.deepEqual(notes.map(i => i.text.replace(/\u00a0/g, ' ')), [
            'Justin Jefferson is Questionable: set an auto-sub for him in Sleeper in case he sits',
            'Brock Bowers is Out: set an auto-sub for him in Sleeper in case he sits',
        ]);
        assert.ok(notes.every(i => i.note));
        assert.equal(needsYou(notes), false);
    });

    test('none without auto-subs, or once you named his sub in the app', () => {
        assert.deepEqual(lineupIssues(lineup, ctx()).autoSubTips, []);
        assert.deepEqual(lineupIssues(lineup, ctx({ autoSubs: true, hasAutoSub: (p) => p === q })).autoSubTips, [keptOut]);
        assert.deepEqual(lineupIssues(lineup, ctx({ autoSubs: true, bestBall: true })).autoSubTips, []);
    });
});
