// A player's points in one league's scoring (js/mls/scoring.js, improvements S49).
import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SCORING, leaguePoints, leagueScorer, manualScoring, manualScoringFields, presetKey } from '../../js/mls/scoring.js';
import { matchManualPlayers, sleeperIdOf } from '../../js/mls/leagues/manualMatch.js';
import { normalizeName } from '../../js/shared/names.js';

// Real projections (Sleeper, 2026 week 16), trimmed.
const QB = { pass_yd: 298.49, pass_td: 2.46, pass_int: 0.41, rush_yd: 12.4, rush_fd: 1.24, pts_ppr: 23.53, pts_half_ppr: 23.53, pts_std: 23.53 };
const TE = { rec: 5, rec_yd: 50, rec_td: 0.5, rec_fd: 3, bonus_rec_te: 5, pts_ppr: 13, pts_half_ppr: 10.5, pts_std: 8 };
const K = { fgm_40_49: 1, fgm_50p: 1, xpm: 2, pts_ppr: 11, pts_half_ppr: 11, pts_std: 11 };
const sleeper = (rec, extra = {}) => ({ leagueId: '1', pprVal: rec, scoring: { ...manualScoringFields({ rec, tep: 0, passTd: 4 }).scoring, ...extra } });

test('Sleeper\'s defaults give Sleeper\'s own total, untouched', () => {
    assert.equal(leaguePoints(QB, sleeper(1)), 23.53);
    assert.equal(leaguePoints(TE, sleeper(1)), 13);
    assert.equal(leaguePoints(TE, sleeper(0.5)), 10.5);
    assert.equal(leaguePoints(TE, sleeper(0)), 8);
    assert.equal(leaguePoints(K, sleeper(0.5)), 11);
});

test('6-point passing TDs, TE premium, first downs, odd receptions and kicker rules count', () => {
    assert.equal(leaguePoints(QB, sleeper(0.5, { pass_td: 6 })), 28.45);
    assert.equal(leaguePoints(TE, sleeper(1, { bonus_rec_te: 0.5 })), 15.5);
    assert.equal(leaguePoints(TE, sleeper(1, { rec_fd: 0.5 })), 14.5);
    assert.equal(leaguePoints(TE, sleeper(0.25)), 9.25);
    assert.equal(leaguePoints(K, sleeper(1, { fgm_50p: 6 })), 12);
    // A setting the league doesn't have is 0 there (a sync drops the zeros): no points for interceptions.
    const { pass_int, ...noInt } = sleeper(1).scoring;
    assert.equal(pass_int, -1);
    assert.equal(leaguePoints(QB, { pprVal: 1, scoring: noInt }), 23.94);
});

test('no row, or a row without a total, is null; a league without its own scoring uses its receptions', () => {
    assert.equal(leaguePoints(undefined, sleeper(1)), null);
    assert.equal(leaguePoints({ gp: 1 }, sleeper(1)), null);
    assert.equal(leaguePoints(TE, { leagueId: '1', pprVal: 0.5 }), 10.5);
    assert.equal(leaguePoints(TE, { leagueId: '1' }), 8);
    assert.equal(DEFAULT_SCORING.pass_td, 4);
});

test('leagues with the same rules share a scorer', () => {
    assert.equal(leagueScorer(sleeper(1)), leagueScorer(sleeper(1)));
    assert.notEqual(leagueScorer(sleeper(1)), leagueScorer(sleeper(1, { pass_td: 6 })));
});

test('a manual league starts on PPR and keeps its three choices', () => {
    const l = { leagueId: 'manual_1' };
    assert.equal(presetKey(l), 'pts_ppr');
    assert.equal(leaguePoints(TE, l), 13);
    assert.deepEqual(manualScoring(l), { rec: 1, tep: 0, passTd: 4 });
    Object.assign(l, manualScoringFields({ rec: 0, tep: 1, passTd: 6 }));
    assert.deepEqual(manualScoring(l), { rec: 0, tep: 1, passTd: 6 });
    assert.equal(leaguePoints(TE, l), 13); // 8 standard + 5 catches x 1
    assert.equal(leaguePoints(QB, l), 28.45);
});

test('a teamless namesake of the typed position loses to the one on an NFL team', () => {
    const map = {
        1: { first_name: 'Kenneth', last_name: 'Walker', position: 'WR', fantasy_positions: ['WR'], team: null },
        2: { first_name: 'Kenneth', last_name: 'Walker', position: 'RB', fantasy_positions: ['RB'], team: 'KC' },
    };
    const l = { leagueId: 'manual_1', roster: [{ id: 'p_1', cleanName: normalizeName('Kenneth Walker'), pos: 'WR', team: 'FA' }] };
    matchManualPlayers([l], map);
    assert.equal(l.roster[0].sid, '2');
    assert.deepEqual([l.roster[0].pos, l.roster[0].team], ['RB', 'KC']);
});

test('a matched player follows his trades, and keeps a position Sleeper also lists him at', () => {
    const him = { first_name: 'Taysom', last_name: 'Hill', position: 'QB', fantasy_positions: ['QB', 'TE'], team: 'NO' };
    const other = { first_name: 'Taysom', last_name: 'Hill', position: 'TE', fantasy_positions: ['TE'], team: 'NO' };
    const l = { leagueId: 'manual_1', roster: [{ id: 'p_1', sid: '1', cleanName: 'taysomhill', pos: 'TE', team: 'NO' }] };
    const read = () => [l.roster[0].sid, l.roster[0].pos, l.roster[0].team];
    assert.deepEqual(matchManualPlayers([l], { 1: him, 2: other }), []);
    assert.deepEqual(matchManualPlayers([l], { 1: { ...him, team: 'KC' }, 2: other }), [l]);
    assert.deepEqual(read(), ['1', 'TE', 'KC']);
    matchManualPlayers([l], { 1: { ...him, team: null }, 2: other }); // cut: not his namesake
    assert.deepEqual(read(), ['1', 'TE', 'FA']);
});

test('manual players are matched to Sleeper by name, team and position; an unknown name stays unmatched', () => {
    const map = {
        10: { first_name: 'Josh', last_name: 'Allen', position: 'G', fantasy_positions: ['OL'], team: null },
        20: { first_name: 'Josh', last_name: 'Allen', position: 'QB', fantasy_positions: ['QB'], team: 'BUF' },
        30: { first_name: 'Mike', last_name: 'Williams', position: 'WR', fantasy_positions: ['WR'], team: null },
        31: { first_name: 'Mike', last_name: 'Williams', position: 'WR', fantasy_positions: ['WR'], team: 'LAC' },
        BUF: { first_name: 'Buffalo', last_name: 'Bills', position: 'DEF', fantasy_positions: ['DEF'], team: 'BUF' },
    };
    const p = (id, name, pos, team) => ({ id, name, cleanName: name.toLowerCase().replace(/[^a-z]/g, ''), pos, team });
    const l = { leagueId: 'manual_1', roster: [p('p_1', 'Josh Allen', 'QB', 'BUF'), p('p_2', 'Mike Williams', 'WR', 'LAC'), p('p_3', 'Bills', 'DEF', 'BUF'), p('p_4', 'Jsoh Alen', 'QB', 'FA')] };
    const synced = { leagueId: '99', roster: [p('20', 'Josh Allen', 'QB', 'BUF')] };
    assert.deepEqual(matchManualPlayers([l, synced], map), [l]);
    assert.deepEqual(l.roster.map(x => x.sid), ['20', '31', 'BUF', null]);
    assert.deepEqual(matchManualPlayers([l], map), []); // nothing new
    assert.equal('sid' in synced.roster[0], false);
    assert.equal(sleeperIdOf('p_1', l), '20');
    assert.equal(sleeperIdOf('p_4', l), 'p_4');
    assert.equal(sleeperIdOf('4984', synced), '4984');
});

test('a defense is matched by its team code, a rankings file spelling of it, or its name', () => {
    const def = (first_name, last_name, team) => ({ first_name, last_name, position: 'DEF', fantasy_positions: ['DEF'], team });
    const map = { JAX: def('Jacksonville', 'Jaguars', 'JAX'), BUF: def('Buffalo', 'Bills', 'BUF') };
    const d = (name, team) => ({ id: `p_${name}`, name, cleanName: normalizeName(name), pos: 'DEF', team });
    const l = { leagueId: 'manual_1', roster: [d('Jaguars', 'JAC'), d('Buffalo Bills', 'FA'), d('Nobody', 'FA')] };
    matchManualPlayers([l], map);
    assert.deepEqual(l.roster.map(p => [p.sid, p.team]), [['JAX', 'JAX'], ['BUF', 'BUF'], [null, 'FA']]);
});
