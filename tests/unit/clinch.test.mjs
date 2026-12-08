// Clinch Watch (improvements S59): the runs' split by this week's results (sim/playoffs.js, track), the proofs and the
// words (sim/clinch.js). tests/mls-clinch-watch.spec.mjs covers the Scoreboard section and the Dashboard line.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { playoffCertainty, simulatePlayoffs } from '../../js/mls/sim/playoffs.js';
import { branchLabel, branchesOf, cardLineText, cardLines, clinchScenario, placeOf, scenarioLines, splitReader, weekEndText } from '../../js/mls/sim/clinch.js';

function seeded(seed = 1) {
    let a = seed;
    return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

// Eight teams, one week left, three make it (one bye). You're team 4 (7-6), playing team 1.
// Win: in if team 3 loses (else team 3 can tie you, and points for decides). Lose: in only if team 3 loses and you
// finish ahead of it on points for.
const TEAMS = [
    { rid: 1, w: 10, l: 3, t: 0, pf: 1700 }, { rid: 2, w: 8, l: 5, t: 0, pf: 1600 }, { rid: 3, w: 7, l: 6, t: 0, pf: 1500 },
    { rid: 4, w: 7, l: 6, t: 0, pf: 1480 }, { rid: 5, w: 5, l: 8, t: 0, pf: 1400 }, { rid: 6, w: 5, l: 8, t: 0, pf: 1390 },
    { rid: 7, w: 3, l: 10, t: 0, pf: 1300 }, { rid: 8, w: 2, l: 11, t: 0, pf: 1250 },
];
const GAMES = [[1, 4], [2, 8], [3, 7], [5, 6]];
const EVEN = Object.fromEntries(TEAMS.map(t => [t.rid, [120, 20]]));
const NAMES = { 1: 'Taco Tuesday', 2: 'Bench Mob', 3: 'Gridiron Gang', 5: 'Five', 6: 'Six', 7: 'Seven', 8: 'Eight' };
const nameOf = (rid) => `<b>${NAMES[rid]}</b>`;

function run(teams = TEAMS, games = GAMES, extra = {}) {
    const out = simulatePlayoffs({ teams, weeks: [{ games, strength: EVEN }], playoffTeams: 3, playoffStrength: EVEN, runs: 4000, random: seeded(7), track: { rid: 4 }, ...extra });
    return out;
}
function scenario(out, teams = TEAMS, more = {}) {
    const certain = playoffCertainty({ teams, weeksLeft: 1, playoffTeams: 3 })[4];
    return clinchScenario({ teams, split: out.split, me: 4, weeksLeft: 1, playoffTeams: 3, certain, odds: out.odds[4], byes: out.byes, pfNow: { 2: 1600, 3: 1500, 4: 1480 }, ...more });
}

describe('the runs, split by this week', () => {
    test('your own split adds up to every run, and to your chances', () => {
        const out = run();
        const cell = splitReader(out.split);
        const all = cell(-1);
        assert.equal(all.runs, 4000);
        assert.ok(Math.abs(all.made / all.runs - out.odds[4].playoff) < 1e-9);
        assert.equal(cell(-1, 0, 0).runs + cell(-1, 0, 1).runs + cell(-1, 0, 2).runs, 4000);
        // Each other game's two results split the same runs.
        assert.equal(cell(2, 0).runs + cell(2, 1).runs + cell(2, 2).runs, 4000);
        assert.deepEqual(out.split.games, GAMES);
    });
    test('no track, no split (and the odds are unchanged by it)', () => {
        const a = simulatePlayoffs({ teams: TEAMS, weeks: [{ games: GAMES, strength: EVEN }], playoffTeams: 3, playoffStrength: EVEN, runs: 2000, random: seeded(3) });
        const b = simulatePlayoffs({ teams: TEAMS, weeks: [{ games: GAMES, strength: EVEN }], playoffTeams: 3, playoffStrength: EVEN, runs: 2000, random: seeded(3), track: { rid: 4 } });
        assert.equal(a.split, undefined);
        assert.deepEqual(a.odds, b.odds);
    });
    test('winning helps: your chance if you win beats your chance if you lose', () => {
        const cell = splitReader(run().split);
        const w = cell(-1, 0, 0), l = cell(-1, 0, 1);
        assert.ok(w.made / w.runs > l.made / l.runs);
        // Team 3 losing helps you either way.
        const c3lose = cell(2, 1), c3win = cell(2, 0);
        assert.ok(c3lose.made / c3lose.runs > c3win.made / c3win.runs);
    });
});

describe('placeOf', () => {
    test('in, out, and points for against the teams level with you', () => {
        const t = TEAMS.map(x => ({ ...x }));
        assert.equal(placeOf(t, 1, 3), 'in');
        assert.equal(placeOf(t, 8, 3), 'out');
        assert.deepEqual(placeOf(t, 4, 3), { pf: [3] });
    });
    test('divisions: a division leader takes a top seed whatever its record', () => {
        const t = [{ rid: 1, w: 10, div: 1 }, { rid: 2, w: 9, div: 1 }, { rid: 3, w: 8, div: 1 }, { rid: 4, w: 4, div: 2 }];
        assert.equal(placeOf(t, 4, 2, true), 'in');
        assert.equal(placeOf(t, 3, 2, true), 'out');
    });
});

describe('clinchScenario', () => {
    test('the last week, proved: win and in if a rival loses; lose and points for too', () => {
        const sc = scenario(run());
        assert.equal(sc.race, 'playoff');
        assert.equal(sc.exact, true);
        assert.deepEqual(sc.win.needs.conds.map(c => c.loser), [3]);
        assert.deepEqual(sc.lose.needs.pf, [3]);
        const lines = scenarioLines(sc, nameOf);
        assert.deepEqual(lines, [
            "Win and you're in if <b>Gridiron Gang</b> loses.",
            "Lose and you're in if <b>Gridiron Gang</b> loses and you finish ahead of them on points for (you trail by 20.0).",
        ]);
        assert.deepEqual(sc.root, [{ winner: 7, loser: 3 }]);
        // Neither branch settles it: the card gives the two chances (the backup pass: "needs help" twice said nothing).
        assert.match(cardLineText(sc), /^\d+% if you win · \d+% if you lose$/);
    });
    test('clinched whatever happens: no card, in the settled line', () => {
        // Team 3 at 5-8 can't catch you: even 7-7, you're third.
        const teams = TEAMS.map(t => (t.rid === 3 ? { ...t, w: 5, l: 8 } : t));
        const sc = scenario(run(teams), teams);
        assert.equal(sc.race, null);
        assert.equal(sc.settled, 'clinched');
    });
    test('a game already over is fixed, not a condition', () => {
        // Team 3's game decided before the run: team 7 scores nothing, team 3 always wins.
        const strength = { ...EVEN, 7: [0, 0.001], 3: [150, 1] };
        const out = simulatePlayoffs({ teams: TEAMS, weeks: [{ games: GAMES, strength }], playoffTeams: 3, playoffStrength: EVEN, runs: 2000, random: seeded(2), track: { rid: 4 } });
        const sc = scenario(out);
        // With team 3 at 8-6, a win ties you with it (and with team 2 if it loses): points for, no other result.
        assert.deepEqual(sc.win.needs.conds, []);
        assert.deepEqual([...sc.win.needs.pf].sort(), [2, 3]);
        assert.equal(scenarioLines(sc, nameOf)[0], "Win and you're in if you finish ahead of <b>Gridiron Gang</b> and <b>Bench Mob</b> on points for (you trail <b>Gridiron Gang</b> by 20.0 and <b>Bench Mob</b> by 120.0).");
        assert.equal(sc.lose.needs.kind, 'out');
        assert.equal(scenarioLines(sc, nameOf)[1], "Lose and you're out.");
    });
    test('two weeks left: chances only, no proved words', () => {
        const out = simulatePlayoffs({ teams: TEAMS, weeks: [{ games: GAMES, strength: EVEN }, { games: [[1, 2], [3, 4], [5, 7], [6, 8]], strength: EVEN }], playoffTeams: 3, playoffStrength: EVEN, runs: 3000, random: seeded(5), track: { rid: 4 } });
        const certain = playoffCertainty({ teams: TEAMS, weeksLeft: 2, playoffTeams: 3 })[4];
        const sc = clinchScenario({ teams: TEAMS, split: out.split, me: 4, weeksLeft: 2, playoffTeams: 3, certain, odds: out.odds[4], byes: out.byes });
        assert.equal(sc.exact, false);
        assert.deepEqual(scenarioLines(sc, nameOf), []);
        assert.match(cardLineText(sc), /^\d+% if you win · \d+% if you lose$/);
        assert.ok(sc.root.length >= 1 && sc.root[0].loser === 3);
    });
    test('the median game: three branches, proved', () => {
        const out = run(TEAMS, GAMES, { median: true });
        const sc = scenario(out, TEAMS, { median: true });
        assert.equal(sc.exact, true);
        assert.deepEqual(branchesOf(sc).map(x => x.verb), ['Win both', 'Split', 'Lose both']);
        assert.equal(scenarioLines(sc, nameOf).length, 3);
    });
    test('the median game: a rival one win ahead can still pass you, so a win both needs it to lose (backup pass)', () => {
        // Two make it. Ace (22) is in; you (18) and Bob (19) for the other spot. Win both and you're 20: Bob winning both
        // passes you, splitting draws level (points for), losing both doesn't catch you.
        const teams = [
            { rid: 1, w: 18, l: 8, t: 0, pf: 1864.9 }, { rid: 2, w: 19, l: 7, t: 0, pf: 1785.9 }, { rid: 3, w: 22, l: 4, t: 0, pf: 2054 },
            { rid: 4, w: 11, l: 15, t: 0, pf: 1500 }, { rid: 5, w: 10, l: 16, t: 0, pf: 1400 }, { rid: 6, w: 9, l: 17, t: 0, pf: 1300 },
        ];
        const games = [[1, 4], [2, 5], [3, 6]];
        const even = Object.fromEntries(teams.map(t => [t.rid, [120, 20]]));
        const out = simulatePlayoffs({ teams, weeks: [{ games, strength: even }], median: true, playoffTeams: 2, playoffStrength: even, runs: 4000, random: seeded(4), track: { rid: 1 } });
        const certain = playoffCertainty({ teams, weeksLeft: 1, median: true, playoffTeams: 2 })[1];
        const names = { 2: 'Bob', 3: 'Ace', 4: 'Four', 5: 'Five', 6: 'Six' };
        const sc = clinchScenario({ teams, split: out.split, me: 1, weeksLeft: 1, median: true, playoffTeams: 2, certain, odds: out.odds[1], byes: 0, pfNow: { 1: 1864.9, 2: 1785.9 } });
        const lines = scenarioLines(sc, (rid) => names[rid]);
        // Bob's whole week, not just his head-to-head game (owner's live pass): losing both proves it, a split leaves points for.
        assert.equal(lines[0], "Win both and you're in if Bob loses both, or splits and you finish ahead of them on points for (you lead by 79.0).");
        // A split leaves you 19: Bob losing both draws level (points for); before, this read "you need help".
        assert.equal(lines[1], "Split and you're in if Bob loses both and you finish ahead of them on points for (you lead by 79.0).");
        assert.equal(lines[2], "Lose both and you're out.");
        assert.deepEqual(sc.root, [{ winner: 5, loser: 2 }]);
        // The card: the same, a line a result, the gap once.
        assert.deepEqual(cardLines(sc, (rid) => names[rid]), { lines: [
            { verb: 'Win both', text: "you're in if Bob loses both, or splits and you stay ahead of them on points for." },
            { verb: 'Split', text: "you're in if Bob loses both and you stay ahead of them on points for." },
        ], pf: 'you lead Bob by 79.0' });
    });
    test('settled leagues: clinched, a bye, eliminated, a lock and a long shot', () => {
        const base = { teams: TEAMS, split: null, me: 4, weeksLeft: 1, playoffTeams: 3, byes: 1 };
        assert.equal(clinchScenario({ ...base, certain: { eliminated: true }, odds: { playoff: 0 } }).settled, 'eliminated');
        assert.equal(clinchScenario({ ...base, certain: { clinched: true }, odds: { playoff: 1, bye: 1 } }).settled, 'bye');
        assert.equal(clinchScenario({ ...base, certain: { clinched: true }, odds: { playoff: 1, bye: 0 } }).settled, 'clinched');
        assert.equal(clinchScenario({ ...base, certain: {}, odds: { playoff: 0.999 } }).settled, 'lock');
        assert.equal(clinchScenario({ ...base, certain: {}, odds: { playoff: 0.001 } }).settled, 'longshot');
        assert.equal(clinchScenario({ ...base, certain: { clinched: true }, odds: { playoff: 1, bye: 0.4 } }).race, 'bye');
        // Three weeks left: not yet.
        assert.equal(clinchScenario({ ...base, weeksLeft: 3, certain: {}, odds: { playoff: 0.5 } }), null);
    });
    test('the bye race words', () => {
        const sc = { race: 'bye', win: { share: 1, needs: { kind: 'in' } }, lose: { share: 0.4, needs: { kind: 'cond', conds: [{ k: 0, s: 0 }, { k: 1, s: 1 }], join: 'or', more: 0 } }, root: [] };
        sc.lose.needs.conds = [{ k: 0, s: 0 }];
        // nameOf gets the loser's rid, worked out from the games by clinchScenario; here a stand-in.
        const lines = scenarioLines({ ...sc, lose: { share: 0.4, needs: { kind: 'help' } } }, nameOf);
        assert.deepEqual(lines, ['Win and the bye is yours.', 'Lose and you need help (40%).']);
        // The cards keep only what names a condition: the boxes carry the rest.
        assert.deepEqual(cardLines({ ...sc, lose: { share: 0.4, needs: { kind: 'help' } } }, nameOf), { lines: [], pf: '' });
        assert.equal(cardLineText({ ...sc, lose: { share: 0.4, needs: { kind: 'help' } } }), 'Win and the bye is yours · Lose: 40%');
        // The ends in words, not "need help".
        assert.equal(scenarioLines({ ...sc, lose: { share: 0.001, needs: { kind: 'help' } } }, nameOf)[1], "Lose and it's a long shot (<1%).");
        // Three or more teams level with you: points for, without naming them all.
        const many = { race: 'playoff', win: { share: 0.4, needs: { kind: 'cond', conds: [], join: 'and', gaps: [{ rid: 1, gap: 1 }, { rid: 2, gap: 2 }, { rid: 3, gap: 3 }] } }, root: [] };
        assert.equal(scenarioLines(many, nameOf)[0], 'Win and it comes down to points for against 3 teams level with you (40%).');
        // Owner's live pass: a rival the sentence just named is "them", first, not named twice.
        const two = { race: 'bye', win: { share: 0.6, needs: { kind: 'cond', conds: [{ loser: 2 }], join: 'and', gaps: [{ rid: 3, gap: 3.1 }, { rid: 2, gap: 20 }] } }, root: [] };
        assert.equal(scenarioLines(two, nameOf)[0], `Win and the bye is yours if ${nameOf(2)} loses and you finish ahead of them and ${nameOf(3)} on points for (you lead them by 20.0 and ${nameOf(3)} by 3.1).`);
        // The card (owner's choice A): a line a result, the gaps once on their own line, the verb again where it changes.
        assert.deepEqual(cardLines(two, nameOf), { lines: [{ verb: 'Win', text: `yours if ${nameOf(2)} loses and you stay ahead of them and ${nameOf(3)} on points for.` }], pf: `you lead ${nameOf(2)} by 20.0, ${nameOf(3)} by 3.1` });
        const mixed = { ...two, win: { ...two.win, needs: { ...two.win.needs, gaps: [{ rid: 2, gap: -57.2 }, { rid: 3, gap: 40.9 }] } } };
        assert.equal(cardLines(mixed, nameOf).pf, `you trail ${nameOf(2)} by 57.2, lead ${nameOf(3)} by 40.9`);
        assert.equal(cardLines(many, nameOf).lines[0].text, 'it comes down to points for against 3 teams level with you (40%).');
        // A bye race's chances name the race.
        assert.equal(cardLineText({ race: 'bye', win: { share: 0.57 }, lose: { share: 0.09 }, root: [] }), 'Bye: 57% if you win · 9% if you lose');
        assert.equal(branchLabel(sc, sc.win), 'Bye');
    });
});

test('the week-end pop-up', () => {
    assert.equal(weekEndText(14, { leagues: 9, clinched: 5, byes: 2, eliminated: 2 }), 'Week 14 is final. Playoffs clinched in 5 of 9 leagues (2 with a bye), eliminated in 2, 2 still to decide.');
    assert.equal(weekEndText(13, { leagues: 1, clinched: 1, byes: 0, eliminated: 0 }), 'Week 13 is final. Playoffs clinched in 1 of 1 league.');
});
