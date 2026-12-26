// Trade ideas (improvements S61): js/mls/trade/ideas.js scored with the real Power Rankings math, and
// js/mls/trade/ideasState.js (is trading closed, who's still in it).
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { computePositionalPower } from '../../js/shared/power.js';
import { assignPowerLabels } from '../../js/mls/power/directionLabels.js';
import { ideaReasons, planGain, spread, tradeIdeas, unrankedNotes } from '../../js/mls/trade/ideas.js';
import { leagueWeek, stillIn, tradesClosed } from '../../js/mls/trade/ideasState.js';
import { powerTradeImpact } from '../../js/mls/trade/lineupImpact.js';

const REQS = { QB: 1, RB: 2, WR: 2, TE: 1, FLEX: 0, SFLEX: 0, WRRB: 0, WRTE: 0 };
const valueOf = (rank) => (rank ? 10000 * 0.982 ** (rank - 1) : 0);
// rows: { owner: { name: [pos, dynasty rank, in-season rank (default the same; null = not in the list), age] } }
function build(rows, { competing = false, kind = 'dynasty', picks = null, market = {}, ...opts } = {}) {
    const league = { leagueId: 'L', reqs: REQS, globalRosterMap: {}, globalPosMap: {}, roster: [], picks };
    const dynasty = [], season = [], ages = {}, rank = {}, seasonRank = {};
    Object.entries(rows).forEach(([owner, players]) => Object.entries(players).forEach(([name, [pos, d, s = d, age = 24]]) => {
        league.globalRosterMap[name] = owner;
        league.globalPosMap[name] = pos;
        ages[name] = age;
        rank[name] = d;
        seasonRank[name] = s;
        dynasty.push({ cleanName: name, name: name.toUpperCase(), rank: d });
        if (s != null) season.push({ cleanName: name, name: name.toUpperCase(), rank: s });
    }));
    const pickRank = picks ? (p) => ({ rank: p.rank }) : null;
    const power = (l, r) => computePositionalPower(l, r, { startRankings: r, futureRankings: dynasty, future: kind === 'dynasty' ? { mode: 'age', ages, pickRank } : null });
    const lens = (r) => { const teams = power(league, r); assignPowerLabels(teams, kind); return { teams, rankings: r }; };
    const lenses = { now: lens(season), next: lens(dynasty) };
    const mine = (a) => valueOf(a.isPick ? Object.values(picks).flat().find(p => p.name === a.name).rank : rank[a.cleanName]);
    const ideas = tradeIdeas({ league, lenses, competing, futureRankings: dynasty, ages, pickRank, value: mine,
        seasonValue: (a) => (a.isPick ? mine(a) : valueOf(seasonRank[a.cleanName])),
        market: (a) => (a.cleanName in market ? valueOf(market[a.cleanName]) : mine(a)), waiver: { on: false }, ...opts });
    return { ideas, league, power, lenses };
}
const names = (list) => list.map(a => a.name);

// You have three strong RBs and a weak QB, WR and TE; Contender has the league's best lineup but one real RB.
const LEAGUE = {
    You: { yqb: ['QB', 90], yrb1: ['RB', 10, 10, 27], yrb2: ['RB', 14, 14, 23], yrb3: ['RB', 20, 20, 23], ywr1: ['WR', 95], ywr2: ['WR', 99], yte: ['TE', 100] },
    Contender: { cqb: ['QB', 1], crb1: ['RB', 12], crb2: ['RB', 200], cwr1: ['WR', 2], cwr2: ['WR', 3], cwr3: ['WR', 11, 60, 21], cte: ['TE', 4] },
    Middle: { mqb: ['QB', 40], mrb1: ['RB', 41], mrb2: ['RB', 42], mwr1: ['WR', 43], mwr2: ['WR', 44], mte: ['TE', 45] },
};

describe('tradeIdeas', () => {
    test('rebuilding with a spare RB: he goes to the contender short at RB, for a young receiver', () => {
        const { ideas, league, power, lenses } = build(LEAGUE);
        assert.ok(ideas.length);
        const top = ideas[0];
        assert.equal(top.partner, 'Contender');
        assert.equal(top.theirPlan, 'win');
        assert.deepEqual([names(top.give), names(top.get)], [['YRB2'], ['CWR3']]);
        assert.equal(top.market.verdict, 'fair');
        assert.notEqual(top.own.verdict, 'them');
        const trade = { give: ['yrb2'], get: [{ cleanName: 'cwr3', pos: 'WR' }], partner: 'Contender', reqs: REQS };
        const by = (lens) => powerTradeImpact(league, trade, (l) => power(l, lenses[lens].rankings));
        const mine = by(top.yourLens), theirs = by(top.theirLens);
        const why = ideaReasons(top, { teams: mine.teams, you: mine.you, partner: theirs.partner }, false);
        assert.equal(why.plan, 'Contending');
        assert.match(ideaReasons(top, { teams: mine.teams, you: mine.you, partner: theirs.partner }, true, { twoSets: true }).you, /^Next season's starting lineup /);
        assert.match(why.you, /^Future value .*CWR3 is 21/);
        assert.match(why.them, /RB/);
    });

    test('never a player you locked or marked Don\'t start', () => {
        const { ideas } = build(LEAGUE, { skip: new Set(['yrb1']) });
        assert.ok(ideas.every(i => !names(i.give).includes('YRB1')));
    });

    test('nothing when the market calls every swap lopsided', () => {
        const market = Object.fromEntries(['yrb1', 'yrb2', 'yrb3', 'yqb', 'ywr1', 'ywr2', 'yte'].map(n => [n, 128]));
        assert.deepEqual(build(LEAGUE, { market }).ideas, []);
    });

    test('nothing when no trade helps you', () => {
        const same = (o) => ({ [`${o}q`]: ['QB', 30], [`${o}r`]: ['RB', 31], [`${o}s`]: ['RB', 32], [`${o}w`]: ['WR', 33], [`${o}x`]: ['WR', 34], [`${o}t`]: ['TE', 35] });
        assert.deepEqual(build({ You: same('y'), A: same('a'), B: same('b') }, { competing: true }).ideas, []);
    });

    test('a rebuilding team keeps its next 1st', () => {
        const picks = { You: [{ name: '2027 1st', season: 2027, rank: 11 }, { name: '2028 1st', season: 2028, rank: 11 }], Contender: [], Middle: [] };
        const given = build(LEAGUE, { picks, limit: 50 }).ideas.flatMap(i => names(i.give));
        assert.ok(!given.includes('2027 1st'));
    });

    // Benton's rule: this season for a team contending and still in it, next season for everyone else.
    test('each team is judged on the season it plays for', () => {
        const even = structuredClone(LEAGUE);
        even.Contender.cwr3 = ['WR', 11, 11, 21]; // worth as much this season
        const lens = (opts) => { const i = build(even, { limit: 50, ...opts }).ideas.find(x => x.partner === 'Contender'); return i && [i.yourLens, i.theirLens]; };
        assert.deepEqual(lens({}), ['next', 'now']);
        assert.deepEqual(lens({ alive: (o) => o === 'You' }), ['next', 'next']);
        assert.deepEqual(lens({ competing: true }), ['now', 'now']);
        assert.deepEqual(lens({ competing: true, alive: () => false }), ['next', 'next']);
    });

    test('playing for this season, a star missing from the In-Season list is never given up', () => {
        const hurt = structuredClone(LEAGUE);
        hurt.You.yrb1 = ['RB', 10, null, 24];
        const gives = (opts) => build(hurt, { competing: true, skip: new Set(['yrb2', 'yrb3']), ...opts }).ideas.flatMap(i => names(i.give));
        assert.ok(!gives({}).includes('YRB1'));
        assert.ok(gives({ alive: () => false }).includes('YRB1'));
    });

    // Benton's report, 2026-12-26: Jonathan Taylor and Richardson for Harold Fannin, fair by the dynasty rankings and a big
    // loss by the In-Season ones. The lineup score rose anyway: RB was past the 150% where Start stops counting.
    describe('playing for this season', () => {
        const DEEP = {
            You: { yqb: ['QB', 30], yrb1: ['RB', 8, 6], yrb2: ['RB', 40, 16], yrb3: ['RB', 60, 22], ywr1: ['WR', 31], ywr2: ['WR', 32], yte: ['TE', 110, 74] },
            Rival: { rqb: ['QB', 28], rrb1: ['RB', 70, 90], rrb2: ['RB', 120, 120], rwr1: ['WR', 29], rwr2: ['WR', 33], rte1: ['TE', 38, 43], rte2: ['TE', 55, 130] },
            Third: { tqb: ['QB', 31], trb1: ['RB', 80, 95], trb2: ['RB', 125, 125], twr1: ['WR', 30], twr2: ['WR', 34], tte: ['TE', 60, 60] },
        };
        // Only the best idea per team comes back, so the others are kept out of the way.
        const skip = new Set(Object.keys(DEEP.You).filter(n => n !== 'yrb2'));
        const all = (opts) => build(DEEP, { competing: true, limit: 50, ...opts }).ideas;
        const has = (ideas, give, get) => ideas.some(i => names(i.give).join() === give && names(i.get).join() === get);

        test('an offer is fair by the In-Season rankings, not only the dynasty ones', () => {
            for (const longTerm of [true, false]) {
                const ideas = all({ longTerm, skip });
                assert.ok(!has(ideas, 'YRB2', 'RTE1'), 'the 16th back for the 43rd player');
                assert.ok(ideas.every(i => i.own.verdict !== 'them' && i.own.diff === i.get.concat(i.give).reduce((t, a) => t + (i.get.includes(a) ? 1 : -1) * a.season, 0)));
            }
        });

        test('a higher lineup score isn\'t enough: the lineup gains value too', () => {
            // By rankings that call the swap fair, only the starters' own value is left to stop it.
            const even = build(DEEP, { competing: true, skip, seasonValue: () => 5000, value: () => 5000, market: Object.fromEntries(Object.values(DEEP).flatMap(t => Object.keys(t)).map(n => [n, 40])) }).ideas;
            assert.ok(!has(even, 'YRB2', 'RTE1'));
            const { league, power, lenses } = build(DEEP, { competing: true });
            const after = powerTradeImpact(league, { give: ['yrb2'], get: [{ cleanName: 'rte1', pos: 'TE' }], partner: 'Rival', reqs: REQS }, (l) => power(l, lenses.now.rankings));
            assert.ok(after.you.after.starterScore > after.you.before.starterScore, 'the score alone would have offered it');
        });

        test('Fair both ways keeps out what the dynasty rankings call lopsided; This season first lets it in', () => {
            const veteran = structuredClone(DEEP);
            veteran.You.ywr1 = ['WR', 35, 90];
            veteran.Rival.rwr1 = ['WR', 60, 20];
            const offers = (longTerm) => build(veteran, { competing: true, limit: 50, longTerm, market: { ywr1: 45, rwr1: 45 } }).ideas;
            assert.ok(!has(offers(true), 'YWR1', 'RWR1'));
            const idea = offers(false).find(i => names(i.get).join() === 'RWR1');
            assert.deepEqual([idea.own.verdict, idea.later.verdict], ['you', 'them']);
        });

        test('a pick you\'d get doesn\'t make up for this season', () => {
            const pick = structuredClone(DEEP);
            pick.Rival.rte1 = ['TE', 60, 32]; // the 2nd evens it out by the dynasty rankings and the market
            const picks = { You: [], Rival: [{ name: '2028 2nd', season: 2028, rank: 75 }], Third: [] };
            const ideas = build(pick, { competing: true, limit: 50, skip, picks, market: { yrb2: 30 } }).ideas;
            assert.ok(ideas.every(i => !i.get.some(a => a.isPick)));
        });

        test('rebuilding or out of it, only the dynasty rankings count', () => {
            assert.ok(build(DEEP, { limit: 50 }).ideas.every(i => i.later === null));
            assert.ok(all({ alive: () => false }).every(i => i.later === null));
        });
    });

    test('no offer to a roster without a manager', () => {
        const { Contender, ...rest } = LEAGUE;
        assert.ok(build({ ...rest, Other: Contender }).ideas.some(i => i.partner === 'Other'));
        assert.ok(!build({ ...rest, 'Unknown Team': Contender }).ideas.some(i => i.partner === 'Unknown Team'));
    });

    test('a player neither list has gets a real name', () => {
        const { lenses, league } = build(LEAGUE);
        const drop = (l) => ({ teams: l.teams.map(t => ({ ...t, players: { ...t.players, RB: t.players.RB.map(p => (p.cleanName === 'yrb1' ? { ...p, name: 'yrb1' } : p)) } })), rankings: l.rankings.filter(r => r.cleanName !== 'yrb1') });
        const ideas = tradeIdeas({ league, lenses: { now: drop(lenses.now), next: drop(lenses.next) }, competing: false, futureRankings: lenses.next.rankings.filter(r => r.cleanName !== 'yrb1'),
            value: (a) => (a.cleanName === 'yrb1' ? 0 : valueOf(10)), market: (a) => ({ yrb1: 1000, yrb2: 4000, cwr3: 5000 })[a.cleanName] || 0, waiver: { on: false }, nameFor: (c) => `Mr ${c}` });
        assert.ok(ideas.some(i => names(i.give).includes('Mr yrb1')));
    });

    test('redraft: only this season counts, and teams already out get no offers', () => {
        const all = build(LEAGUE, { competing: true, kind: 'redraft', seasonOnly: true }).ideas;
        assert.ok(all.some(i => i.partner === 'Contender'));
        assert.ok(all.every(i => i.theirPlan === 'win' && i.you.future === 0));
        const left = build(LEAGUE, { competing: true, kind: 'redraft', seasonOnly: true, alive: (o) => o !== 'Contender' }).ideas;
        assert.ok(left.every(i => i.partner !== 'Contender'));
    });
});

test('planGain: a contender won\'t empty its future, a team in between protects both', () => {
    assert.equal(planGain('win', 5, -5).ok, true);
    assert.equal(planGain('win', 5, -20).ok, false);
    assert.equal(planGain('build', -20, 5).ok, true);
    assert.equal(planGain('either', 5, -5).ok, false);
});

test('unrankedNotes: names who counts as 0, and in which number', () => {
    const a = (name, mine, season, isPick = false) => ({ name, mine, season, isPick });
    assert.deepEqual(unrankedNotes([a('X', 0, 0), a('Y', 5, 0)]), ["X isn't in your rankings, so he counts as 0"]);
    assert.deepEqual(unrankedNotes([a('X', 9, 0), a('Y', 0, 9)], true),
        ["X isn't in your In-Season rankings, so he counts as 0 this season", "Y isn't in your dynasty rankings, so he counts as 0 long-term"]);
    assert.deepEqual(unrankedNotes([a('X', 0, 0), a('Y', 0, 0)], true), ["X and Y aren't in your rankings, so they count as 0"]);
    assert.deepEqual(unrankedNotes([a('2027 1st', 0, 0, true)], true), []);
});

test('spread: one idea per team, each of your players in two at most', () => {
    const idea = (partner, give) => ({ partner, give: [{ name: give }] });
    const out = spread([idea('A', 'x'), idea('A', 'y'), idea('B', 'x'), idea('C', 'x'), idea('C', 'y')], 5);
    assert.deepEqual(out.map(i => i.partner + i.give[0].name), ['Ax', 'Bx', 'Cy']);
});

describe('where the season stands', () => {
    test('leagueWeek', () => {
        assert.equal(leagueWeek({ status: 'in_season', week: 9, seasonType: 'regular' }), 9);
        assert.equal(leagueWeek({ status: 'pre_draft', week: 9, seasonType: 'regular' }), 0);
        assert.equal(leagueWeek({ status: 'post_season', week: 1, seasonType: 'post' }), 99);
        assert.equal(leagueWeek({ status: 'post_season', week: 0, seasonType: 'off' }), 99);
        assert.equal(leagueWeek({ status: 'in_season', week: 1, seasonType: 'pre' }), 0);
        assert.equal(leagueWeek({ status: null, week: 5, seasonType: undefined }), 5);
    });
    test('tradesClosed: open through the deadline week, closed after; 99 and 0 are no deadline', () => {
        const at = (deadline, week, more = {}) => tradesClosed({ status: 'in_season', season: '2026', nflSeason: '2026', deadline, week, ...more });
        assert.equal(at(12, 12), null);
        assert.equal(at(12, 13), 'deadline');
        assert.equal(at(99, 99), null);
        assert.equal(at(0, 17), null);
        assert.equal(at(undefined, 17), null);
        assert.equal(at(99, 16, { status: 'complete' }), 'over');
        assert.equal(at(99, 0, { season: '2025' }), 'over');
    });
    test('stillIn: byes and games to play are in; losers, place games and a decided final are out', () => {
        const r1 = [{ r: 1, m: 1, t1: 3, t2: 6, w: 3, l: 6 }, { r: 1, m: 2, t1: 4, t2: 5, w: null, l: null }];
        const r2 = [{ r: 2, m: 3, t1: 1, t2: null, t2_from: { w: 2 } }, { r: 2, m: 4, t1: 2, t2: 3 }, { r: 2, m: 5, t1: 6, t2: null, t2_from: { l: 2 }, p: 5 }];
        const final = (w) => [{ r: 3, m: 6, t1: 1, t2: 2, w, l: w && 3 - w, p: 1 }];
        const at = (winners, week) => stillIn({ start: 15, winners, week });
        assert.equal(at(r1, 14), null);
        assert.equal(at([], 15), null);
        assert.equal(stillIn({ start: 0, winners: r1, week: 15 }), null);
        assert.deepEqual([...at([...r1, ...r2, ...final(null)], 15)].sort(), [1, 2, 3, 4, 5]);
        // Spots Sleeper hasn't filled yet: nobody's out who hasn't lost.
        const open = [{ r: 1, m: 1, t1: 3, t2: null }, r1[1], { r: 2, m: 3, t1: null, t2: null, t2_from: { w: 2 } }, ...final(null).map(g => ({ ...g, t1: null, t2: null, t1_from: { w: 3 }, t2_from: { w: 4 } }))];
        assert.equal(stillIn({ start: 15, winners: open, week: 15, rosterIds: [1, 2, 3, 4, 5, 6] }).size, 6);
        assert.equal(at([...r1, ...r2, ...final(1)], 17).size, 0);
        assert.equal(at([...r1, ...r2, ...final(null)], 18).size, 0);
    });
});
