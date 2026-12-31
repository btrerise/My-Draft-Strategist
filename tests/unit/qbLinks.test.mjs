// improvements Q4e: a QB's simulated score moves with each of his own receivers' as measured (QB_LINK), and his
// receivers don't move with each other. One rule in js/mls/sim/stats.js, used by the Final Window (week/lastWindow.js)
// and the playoff chances (sim/playoffs.js); sim/worker.js keeps its own copy (a classic worker can't import), run here
// in a sandbox as tests/unit/scoreShape.test.mjs does.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

import { QB_LINK, drawScore, linkQbs, qbLinks, scoreShape } from '../../js/mls/sim/stats.js';
import { simulateWindow } from '../../js/mls/week/lastWindow.js';
import { simulatePlayoffs } from '../../js/mls/sim/playoffs.js';

function seeded(seed = 1) {
    let s = seed >>> 0;
    return () => { s = (s * 1664525 + 1013904223) >>> 0; return (s + 0.5) / 4294967296; };
}
const ctx = { self: {}, Math: Object.create(Math, { random: { value: seeded(3) } }), Object, Array, Number };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(new URL('../../js/mls/sim/worker.js', import.meta.url), 'utf8'), ctx);

const RUNS = 60000;
const P = (pos, mean, stdDev, team = 'BUF') => ({ pos, team, mean, stdDev });
// Every player's simulated scores, one array each, from the worker's or stats.js's own functions.
function scores(players, { worker = false } = {}) {
    const random = seeded(11), out = players.map(() => new Float64Array(RUNS));
    const shapes = players.map(scoreShape);
    const links = (worker ? ctx.qbLinks : qbLinks)(players), z = [], e = [];
    for (let r = 0; r < RUNS; r++) {
        players.forEach((p, i) => { z[i] = Math.sqrt(-2 * Math.log(random())) * Math.cos(2 * Math.PI * random()); e[i] = -Math.log(random()); });
        (worker ? ctx.linkQbs : linkQbs)(links, z, e, random);
        players.forEach((p, i) => { out[i][r] = worker ? ctx.drawScore(p, z[i], e[i]) : drawScore(shapes[i], z[i], e[i]); });
    }
    return out;
}
const mean = (a) => a.reduce((t, x) => t + x, 0) / a.length;
const cov = (a, b) => { const ma = mean(a), mb = mean(b); let t = 0; for (let i = 0; i < a.length; i++) t += (a[i] - ma) * (b[i] - mb); return t / a.length; };
const corr = (a, b) => cov(a, b) / Math.sqrt(cov(a, a) * cov(b, b));
const close = (actual, expected, eps, what = '') => assert.ok(Math.abs(actual - expected) < eps, `${what} expected ${actual} to be within ${eps} of ${expected}`);

const SIDE = [P('QB', 20, 6), P('WR', 15, 5), P('WR', 12, 4), P('TE', 10, 3.5), P('RB', 14, 5), P('WR', 13, 4, 'MIA'), P('DEF', 8, 3)];

describe('who is linked', () => {
    test('a QB with his own team\'s WRs and TEs, nobody else', () => {
        const [l, ...more] = qbLinks(SIDE);
        assert.equal(more.length, 0);
        assert.deepEqual([l.qb, l.to], [0, [[1, QB_LINK.WR], [2, QB_LINK.WR], [3, QB_LINK.TE]]]);
    });
    test('no QB, no receiver, or no NFL team: no links', () => {
        assert.deepEqual(qbLinks([P('WR', 15, 5), P('WR', 12, 4)]), []);
        assert.deepEqual(qbLinks([P('QB', 20, 6), P('RB', 12, 4), P('WR', 12, 4, 'MIA')]), []);
        assert.deepEqual(qbLinks([P('QB', 20, 6, ''), P('WR', 12, 4, '')]), []);
        assert.deepEqual(qbLinks([]), []);
    });
    test('the worker\'s copy gives the same links and the same draws', () => {
        const many = [P('QB', 20, 6), P('WR', 15, 5), P('WR', 12, 4), P('WR', 12, 4), P('TE', 10, 3), P('QB', 9, 4), P('WR', 9, 4, 'MIA')];
        for (const side of [SIDE, many, []]) {
            const a = qbLinks(side), b = ctx.qbLinks(side);
            assert.equal(JSON.stringify(a), JSON.stringify(b));
            const za = side.map((p, i) => 0.3 * i - 1), ea = side.map((p, i) => 0.2 + i), zb = [...za], eb = [...ea];
            linkQbs(a, za, ea, seeded(9)); ctx.linkQbs(b, zb, eb, seeded(9));
            assert.deepEqual([za, ea], [zb, eb]);
        }
    });
});

describe('the scores move together as measured', () => {
    for (const worker of [false, true]) {
        test(`${worker ? 'the worker' : 'stats.js'}: QB-WR and QB-TE near their figures, every other pair near 0`, () => {
            const s = scores(SIDE, { worker });
            for (let i = 0; i < SIDE.length; i++) {
                for (let j = i + 1; j < SIDE.length; j++) {
                    const want = i === 0 && j < 4 ? QB_LINK[SIDE[j].pos] : 0;
                    close(corr(s[i], s[j]), want, 0.02, `${SIDE[i].pos}-${SIDE[j].pos} ${i}-${j}:`);
                }
            }
        });
    }
    test('a linked QB keeps his own mean and spread', () => {
        const [qb] = scores(SIDE);
        close(mean(qb), 20, 0.12);
        close(Math.sqrt(cov(qb, qb)), 6, 0.12);
    });
    test('five receivers: each link keeps its figure, his spread stays, and they stay unlinked', () => {
        const side = [P('QB', 20, 6), P('WR', 15, 5), P('WR', 12, 4), P('WR', 11, 4), P('WR', 10, 3.5), P('TE', 10, 3.5)];
        const s = scores(side);
        close(Math.sqrt(cov(s[0], s[0])), 6, 0.12);
        for (let i = 1; i < 6; i++) close(corr(s[0], s[i]), QB_LINK[side[i].pos], 0.02);
        close(corr(s[1], s[2]), 0, 0.02);
    });
    test('eight receivers (many leagues at once): never more than all of him', () => {
        const side = [P('QB', 20, 6), ...Array.from({ length: 8 }, () => P('WR', 12, 4))];
        assert.ok(qbLinks(side)[0].own >= 0);
        const s = scores(side);
        close(Math.sqrt(cov(s[0], s[0])), 6, 0.12);
        close(corr(s[0], s[1]), 0.26, 0.03);
    });
});

describe('every simulation uses it', () => {
    // A QB and his WR against a fixed total: linked, their total swings more, so a big target is hit more often.
    const qb = { mean: 20, stdDev: 7 }, wr = { mean: 15, stdDev: 6 }, target = 55;
    const share = (linked) => {
        const s = scores([P('QB', 20, 7), P('WR', 15, 6, linked ? 'BUF' : 'MIA')]);
        return s[0].reduce((t, x, i) => t + (x + s[1][i] > target ? 1 : 0), 0) / RUNS;
    };
    const together = share(true), apart = share(false);
    test('the link is big enough here to tell the two apart', () => assert.ok(together > apart + 0.01, `${together} vs ${apart}`));
    test('the Simulator\'s worker', () => {
        const win = (team) => {
            let out; ctx.self.postMessage = (d) => { out = d; };
            ctx.self.onmessage({ data: { team1: [P('QB', 20, 7), P('WR', 15, 6, team)], team2: [{ mean: target, stdDev: 0 }], iterations: RUNS } });
            return out.team1WinProb / 100;
        };
        close(win('BUF'), together, 0.005);
        close(win('MIA'), apart, 0.005);
    });
    test('a QB and his receiver on opposite sides: linked too, both ways round, the same as in the Final Window', () => {
        // They rise and fall together, so a lead of 14 is harder to turn over than if they were strangers.
        const q = { id: 'q', ...P('QB', 20, 7) }, w = (team) => ({ id: 'w', ...P('WR', 15, 6, team) }), lead = (n) => ({ mean: n, stdDev: 0 });
        const sim = (team1, team2) => {
            let out; ctx.self.postMessage = (d) => { out = d; };
            ctx.self.onmessage({ data: { team1, team2, iterations: RUNS } });
            return [out.team1WinProb / 100, out.team2WinProb / 100];
        };
        const live = (p) => ({ id: p.id, pos: p.pos, team: p.team, mean: p.mean, sd: p.stdDev });
        const night = (team) => simulateWindow([{ key: 'a', margin: -14, mine: [live(q)], theirs: [live(w(team))] }], { runs: RUNS, random: seeded(5) }).chances.get('a');
        for (const team of ['BUF', 'MIA']) {
            close(sim([q], [w(team), lead(14)])[0], night(team), 0.006, `your QB, their ${team} WR:`);
            close(sim([w(team), lead(14)], [q])[1], night(team), 0.006, `your ${team} WR, their QB:`);
        }
        assert.ok(night('BUF') < night('MIA') - 0.03, `${night('BUF')} vs ${night('MIA')}`);
    });
    test('the Final Window, also when QB and WR sit in one matchup', () => {
        const win = (team) => simulateWindow([{ key: 'a', margin: -target, theirs: [], mine: [
            { id: 'q', pos: 'QB', team: 'BUF', mean: 20, sd: 7 }, { id: 'w', pos: 'WR', team, mean: 15, sd: 6 }] }], { runs: RUNS, random: seeded(5) }).chances.get('a');
        close(win('BUF'), together, 0.005);
        close(win('MIA'), apart, 0.005);
    });
    test('the Final Window: receivers in another league don\'t change this one\'s chance', () => {
        const a = { key: 'a', margin: -target, theirs: [], mine: [{ id: 'q', pos: 'QB', team: 'BUF', mean: 20, sd: 7 }, { id: 'w', pos: 'WR', team: 'BUF', mean: 15, sd: 6 }] };
        const b = { key: 'b', margin: 0, theirs: [], mine: ['x', 'y', 'v'].map(id => ({ id, pos: 'WR', team: 'BUF', mean: 12, sd: 5 })).concat({ id: 't', pos: 'TE', team: 'BUF', mean: 9, sd: 4 }) };
        close(simulateWindow([a, b], { runs: RUNS, random: seeded(5) }).chances.get('a'), together, 0.004);
    });
    // The playoff chances' week being played: the three widest spreads drawn one by one, the rest one normal.
    const playoffs = (draws, links, goal) => {
        const teams = [{ rid: 1, w: 6, l: 6, t: 0, pf: 1000 }, { rid: 2, w: 6, l: 6, t: 0, pf: 1000 }];
        const live = { 1: { fixed: goal, draws: [], links: [], share: 0 }, 2: { fixed: 0, draws, links, share: 1 } };
        const weeks = [{ games: [[1, 2]], strength: { 1: [goal, 0], 2: [0, 0] }, share: { 1: 0, 2: 1 }, live }];
        return simulatePlayoffs({ teams, weeks, playoffTeams: 1, runs: RUNS, random: seeded(5) }).odds[2].playoff;
    };
    const links = qbLinks([P('QB', 20, 7), P('WR', 15, 6)]);
    test('the playoff chances, players drawn one by one', () => {
        close(playoffs([qb, wr], links, target), together, 0.005);
        close(playoffs([qb, wr], [], target), apart, 0.005);
        // The QB listed after his receiver: the order doesn't matter.
        close(playoffs([wr, qb], qbLinks([P('WR', 15, 6), P('QB', 20, 7)]), target), together, 0.005);
    });
    test('the playoff chances, a pair folded into the rest widens its spread too', () => {
        const wide = [1, 2, 3].map(() => ({ mean: 10, stdDev: 7.5 }));
        const side = [...wide, qb, wr], l = qbLinks([...wide.map(() => P('RB', 10, 7.5)), P('QB', 20, 7), P('WR', 15, 6)]);
        assert.ok(playoffs(side, l, 95) > playoffs(side, [], 95) + 0.005);
    });
});
