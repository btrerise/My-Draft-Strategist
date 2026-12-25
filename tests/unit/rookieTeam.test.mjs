// Your team in a rookie draft, the rules (improvements S76, js/mds/rookieTeam.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { leagueRankings, ordinal, standing, teamsNow, withMissingRookies } from '../../js/mds/rookieTeam.js';
import { isOpenRookieDraft, isRookieDraft } from '../../js/mds/rookieDrafts.js';

// Three teams. Letters only: clean names drop digits.
const INFO = { 1: ['Ann Qb', 'QB'], 2: ['Bob Rb', 'RB'], 3: ['Cal Qb', 'QB'], 4: ['Dee Rb', 'RB'], 5: ['Eli Qb', 'QB'], 6: ['Fay Rb', 'RB'], 7: ['Gus Te', 'TE'], 8: ['Hal Te', 'TE'], 10: ['New Rb', 'RB'], 11: ['Kim Kick', 'K'] };
const infoOf = (id) => (INFO[id] ? { name: INFO[id][0], pos: INFO[id][1], team: 'KC' } : null);
const RANKS = [['annqb', 1], ['calqb', 2], ['eliqb', 3], ['deerb', 4], ['fayrb', 5], ['newrb', 6], ['halte', 20], ['guste', 90], ['bobrb', 100]].map(([cleanName, rank]) => ({ cleanName, name: cleanName, rank }));
const ROSTERS = [{ roster_id: 1, players: ['1', '2', '7', '11'] }, { roster_id: 2, players: ['3', '4', '8'] }, { roster_id: 3, players: ['5', '6'] }];
const pick = (pick_no, roster_id, player_id) => ({ pick_no, roster_id, player_id: String(player_id) });
const at = (over = {}) => standing({ rosters: ROSTERS, picks: [], complete: false, mine: 1, rankings: RANKS, infoOf, teamsInDraft: 3, ...over });

test('ranks each position in the league, and the bottom third is thin', () => {
    const s = at();
    assert.deepEqual(Object.entries(s.positions).map(([pos, p]) => [pos, p.rank, p.was, p.thin]), [['QB', 1, null, false], ['RB', 3, null, true], ['WR', 1, null, false], ['TE', 2, null, false]]);
    assert.equal(s.teams, 3);
    assert.deepEqual(s.others.map(g => [g.pos, g.players.map(p => p.name)]), [['K', ['Kim Kick']]]);
});

test('a pick counts at once, for the team that made it, and says the rank before', () => {
    const s = at({ picks: [pick(1, 1, 10)] });
    assert.deepEqual([s.positions.RB.rank, s.positions.RB.was, s.positions.RB.thin], [2, 3, false]); // still behind Dee, 4th on the list
    assert.deepEqual(s.positions.RB.players.map(p => [p.name, p.rank, p.rookie, p.pick?.pick_no]), [['New Rb', 6, true, 1], ['Bob Rb', 100, false, undefined]]);
    const theirs = at({ picks: [pick(1, 3, 10)] });
    assert.deepEqual(theirs.positions.RB.players.map(p => p.name), ['Bob Rb']);
});

test('Sleeper\'s rosters win over the picks: a rookie traded since, or dropped after the draft', () => {
    const traded = ROSTERS.map(r => (r.roster_id === 2 ? { ...r, players: [...r.players, '10'] } : r));
    assert.deepEqual(teamsNow({ rosters: traded, picks: [pick(1, 1, 10)] }).now[1], ['1', '2', '7', '11']);
    assert.deepEqual(teamsNow({ rosters: traded, picks: [pick(1, 1, 10)] }).before[2], ['3', '4', '8']);
    // Over, and another pick of it is on a roster: the missing one was dropped. None yet: Sleeper hasn't moved them.
    const two = [pick(1, 2, 10), pick(2, 1, 12)];
    assert.ok(!teamsNow({ rosters: traded, picks: two, complete: true }).now[1].includes('12'));
    assert.ok(teamsNow({ rosters: ROSTERS, picks: two, complete: true }).now[1].includes('12'));
    // A rookie you traded for isn't a pick of yours.
    const mine = ROSTERS.map(r => (r.roster_id === 1 ? { ...r, players: [...r.players, '10'] } : r));
    const got = at({ rosters: mine, picks: [pick(1, 3, 10)] }).positions.RB.players[0];
    assert.deepEqual([got.name, got.rookie, got.pick], ['New Rb', true, null]);
});

test('no rankings: the roster without ranks; an empty team or a player Sleeper has no name for doesn\'t break it', () => {
    const s = at({ rankings: [] });
    assert.deepEqual([s.positions.QB.rank, s.positions.QB.thin, s.positions.QB.players.length], [null, false, 1]);
    assert.equal(at({ rosters: [{ roster_id: 1, players: null }, ...ROSTERS.slice(1)] }).positions.QB.rank, null);
    assert.equal(at({ rosters: [{ roster_id: 1, players: ['99', '1'] }] }).others[0].players[0].name, 'Player 99');
});

test('drafted rookies your set lacks get FantasyCalc\'s rank; the rest of your set stays', () => {
    const own = [{ cleanName: 'annqb', rank: 1 }];
    const got = withMissingRookies(own, [{ cleanName: 'annqb', rank: 9 }, { cleanName: 'newrb', rank: 40 }, { cleanName: 'other', rank: 2 }], ['annqb', 'newrb', 'nobody']);
    assert.deepEqual(got, { rankings: [{ cleanName: 'annqb', rank: 1 }, { cleanName: 'newrb', rank: 40 }], missing: 2, added: 1 });
    assert.equal(withMissingRookies(own, null, ['annqb']).rankings, own);
});

test('the rankings Lineup Strategist uses for the league, by this season\'s id or last season\'s', () => {
    const data = [{ cleanName: 'annqb', rank: 1 }];
    const sets = [{ id: 's', name: 'Dynasty', data }, { id: 'empty', name: 'Empty', data: [] }];
    const find = (leagues, ids = { leagueId: '27', previousId: '26' }) => leagueRankings(leagues, sets, ids);
    assert.deepEqual(find([{ leagueId: '26', rosRankingSetId: 's' }]), { name: 'Dynasty', data });
    assert.deepEqual(find([{ leagueId: 27, rosRankingSetId: 'empty', rosRankings: data }]), { name: '', data });
    assert.equal(find([{ leagueId: '27' }, { leagueId: '26', rosRankingSetId: 's' }]), null);
    assert.equal(find([{ leagueId: '5', rosRankingSetId: 's' }]), null);
    assert.equal(leagueRankings(null, null, { leagueId: '27' }), null);
});

test('a finished rookie draft is one too, but not an open one; ordinals', () => {
    const league = { settings: { type: 2 } }, draft = { type: 'linear', status: 'complete', settings: { rounds: 4 } };
    assert.deepEqual([isRookieDraft(draft, league), isOpenRookieDraft(draft, league), isOpenRookieDraft({ ...draft, status: 'drafting' }, league), isRookieDraft(null, league), isOpenRookieDraft(null, league)], [true, false, true, false, false]);
    assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21, 22].map(ordinal), ['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd']);
});
