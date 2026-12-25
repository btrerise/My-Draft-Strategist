// A renewed league's earlier seasons (improvements S63): js/mls/leagues/pastSeasons.js.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { findPastSeasons, groupLeftLeagues, leagueIdIn, pastLeagueFrom, previousLeagueId, savedTwice, saveLeftLeagues, seasonsKnown, seasonsOf, stillLeft, takeSyncedData } from '../../js/mls/leagues/pastSeasons.js';

// Sleeper's leagues by id, as [season, previous_league_id].
const sleeper = (leagues) => {
    const asked = [];
    return { asked, fetch: async (id) => { asked.push(id); return leagues[id] ? { league_id: id, season: String(leagues[id][0]), previous_league_id: leagues[id][1] } : null; } };
};
const CHAIN = { b: [2026, 'c'], c: [2025, 'd'], d: [2024, null] };

test('a league that was never renewed has no previous id', () => {
    assert.deepEqual([null, '', '0', 0, undefined].map(v => previousLeagueId({ previous_league_id: v })), [null, null, null, null, null]);
    assert.equal(previousLeagueId(null), null);
    assert.equal(previousLeagueId({ previous_league_id: 123 }), '123');
});

describe('findPastSeasons', () => {
    test('follows the chain back to the first season', async () => {
        const s = sleeper(CHAIN);
        const past = await findPastSeasons({ leagueId: 'a', season: 2027, previousId: 'b' }, s.fetch);
        assert.deepEqual(past, [{ season: 2026, id: 'b' }, { season: 2025, id: 'c' }, { season: 2024, id: 'd' }]);
    });

    test('the next renewal asks only about the season it adds', async () => {
        const s = sleeper(CHAIN);
        const league = { leagueId: 'a', season: 2027, previousId: 'b', pastSeasons: [{ season: 2025, id: 'c' }, { season: 2024, id: 'd' }] };
        assert.equal(seasonsKnown(league), false);
        league.pastSeasons = await findPastSeasons(league, s.fetch);
        assert.deepEqual(s.asked, ['b']);
        assert.deepEqual(league.pastSeasons.map(p => p.season), [2026, 2025, 2024]);
        assert.equal(seasonsKnown(league), true);
    });

    test('a deleted league ends the chain, and one that loops stops', async () => {
        assert.deepEqual(await findPastSeasons({ leagueId: 'a', previousId: 'x' }, sleeper({ x: [2026, 'gone'] }).fetch), [{ season: 2026, id: 'x' }]);
        assert.deepEqual((await findPastSeasons({ leagueId: 'a', previousId: 'x' }, sleeper({ x: [2026, 'y'], y: [2025, 'x'] }).fetch)).length, 2);
        assert.deepEqual(await findPastSeasons({ leagueId: 'a' }, sleeper({}).fetch), []);
    });

    test('rejects when Sleeper can\'t be reached partway, so half a chain is never kept', async () => {
        const fetch = async (id) => { if (id === 'c') throw new Error('offline'); return { season: '2026', previous_league_id: 'c' }; };
        await assert.rejects(findPastSeasons({ leagueId: 'a', previousId: 'b' }, fetch), /offline/);
    });
});

test('the seasons you can open, and a league\'s id in each', () => {
    const leagues = [
        { leagueId: 'a', season: 2027, pastSeasons: [{ season: 2026, id: 'b' }, { season: 2025, id: 'c' }] },
        { leagueId: 'z', season: 2026 }, // not renewed: last season's league, still saved
        { leagueId: 'manual_1' },
    ];
    assert.deepEqual(seasonsOf(leagues), [{ season: 2027, count: 1 }, { season: 2026, count: 2 }, { season: 2025, count: 1 }]);
    assert.deepEqual(leagues.map(l => leagueIdIn(l, '2026')), ['b', 'z', null]);
    assert.equal(leagueIdIn(leagues[0], 2027), 'a');
});

describe('pastLeagueFrom', () => {
    const saved = { leagueId: 'a', name: 'Now', paid: true, rosterId: 1, starterSlots: ['QB'] };
    const answers = {
        data: { league_id: 'b', season: '2026', name: 'Then', roster_positions: ['QB', 'RB', 'BN'], settings: { type: 2, playoff_week_start: 15, max_subs: 1 } },
        users: [{ user_id: 'me', display_name: 'Me' }, { user_id: 'r', display_name: 'Rival' }],
        rosters: [{ roster_id: 1, owner_id: 'r', settings: { wins: 4, losses: 10 } }, { roster_id: 7, owner_id: 'x', co_owners: ['me'], settings: { wins: 10, losses: 4 } }],
    };

    test('your team by your user id (a co-managed one too), with that season\'s own settings', () => {
        const l = pastLeagueFrom(saved, { ...answers, userId: 'me' });
        assert.equal(l.rosterId, 7);
        assert.deepEqual([l.leagueId, l.currentId, l.season, l.name, l.paid, l.leagueType], ['b', 'a', 2026, 'Then', true, 'dynasty']);
        assert.deepEqual(l.starterSlots, ['QB', 'RB']);
        assert.deepEqual([l.record.wins, l.record.losses, l.playoffStart, l.maxSubs], [10, 4, 15, 1]);
    });

    test('null for a season you weren\'t in, or a league Sleeper no longer has', () => {
        assert.equal(pastLeagueFrom(saved, { ...answers, userId: 'nobody' }), null);
        assert.equal(pastLeagueFrom(saved, { data: null, users: null, rosters: null, userId: 'me' }), null);
    });
});

test('a league saved twice: last season\'s beside the one renewed from it', () => {
    const old = { leagueId: 'b', season: 2026 }, copy = { leagueId: 'a', season: 2027, previousId: 'b' }, other = { leagueId: 'q', previousId: 'p' };
    assert.deepEqual(savedTwice([old, other, copy]), [{ old, copy }]);
    assert.deepEqual(savedTwice([copy, other]), []);
});

test('a season you weren\'t in the league stays in the chain, but isn\'t counted or opened', () => {
    const l = { leagueId: 'c', season: 2026, previousId: 'b', pastSeasons: [{ season: 2025, id: 'b' }, { season: 2024, id: 'a', away: true }] };
    assert.equal(seasonsKnown(l), true);
    assert.deepEqual(seasonsOf([l]).map(s => s.season), [2026, 2025]);
    assert.equal(leagueIdIn(l, 2025), 'b');
    assert.equal(leagueIdIn(l, 2024), null);
});

test('Not now to a league saved twice isn\'t asked about again', () => {
    const old = { leagueId: 'b' }, copy = { leagueId: 'c', previousId: 'b' };
    assert.equal(savedTwice([old, copy]).length, 1);
    assert.equal(savedTwice([old, { ...copy, keptTwice: true }]).length, 0);
});

test('an old season\'s last week: its final, with two-week rounds, or 18 without playoffs', () => {
    const last = (settings, season = '2025') => pastLeagueFrom({ leagueId: 'c' }, {
        data: { league_id: 'b', season, settings }, users: [], rosters: [{ roster_id: 1, owner_id: 'me', settings: {} }], userId: 'me',
    }).lastWeek;
    assert.equal(last({ playoff_week_start: 15, playoff_teams: 6 }), 17);
    assert.equal(last({ playoff_week_start: 15, playoff_teams: 6, playoff_round_type: 1 }), 18);
    assert.equal(last({ playoff_week_start: 15, playoff_teams: 4, playoff_round_type: 2 }), 18);
    assert.equal(last({}), 18);
    // The NFL had 17 weeks before 2021.
    assert.equal(last({ playoff_week_start: 14, playoff_teams: 6 }, '2020'), 16);
    assert.equal(last({}, '2020'), 17);
});

test('keeping one of a league saved twice: the newer synced data, the older copy\'s settings', () => {
    const old = { leagueId: 'b', season: 2025, roster: ['old'], paid: true, rosRankingSetId: 'mine' };
    const copy = { leagueId: 'a', season: 2026, roster: ['new'], paid: false, rosRankingSetId: 'other', keeperStyle: 'redraft', previousId: 'b' };
    assert.equal(takeSyncedData(old, copy), old);
    assert.deepEqual([old.leagueId, old.season, old.roster, old.paid, old.rosRankingSetId, old.keeperStyle, old.previousId], ['b', 2026, ['new'], true, 'mine', undefined, 'b']);
});

describe('leagues you left (S78)', () => {
    const l = (id, season, previousId = '', name = id) => ({ id, season, previousId, name, username: 'me' });
    test('one row a league, its seasons joined, without the saved leagues\' own', () => {
        const saved = [{ leagueId: 's26', season: 2026, previousId: 's25', pastSeasons: [{ season: 2025, id: 's25' }] }];
        const got = groupLeftLeagues([l('s25', 2025), l('mock', 2025), l('d24', 2024, 'd23', 'New Name'), l('d22', 2022, 'gone', 'Old Name'), l('d23', 2023, 'd22', 'Old Name')], saved);
        assert.deepEqual(got.map(g => [g.leagueId, g.season, g.name, g.pastSeasons, g.was]), [
            ['d24', 2024, 'New Name', [{ season: 2023, id: 'd23' }, { season: 2022, id: 'd22' }], 'Old Name'],
            ['mock', 2025, 'mock', [], null],
        ]);
    });
    test('Save keeps an added league that has no row, and follows one to its newer season', () => {
        const added = [{ leagueId: 'other', season: 2024, pastSeasons: [] }, { leagueId: 'd23', season: 2023, pastSeasons: [] }];
        const rows = groupLeftLeagues([l('d24', 2024, 'd23'), l('d23', 2023), l('m', 2024)], []);
        const save = (...ids) => { const r = saveLeftLeagues(added, rows, new Set(ids)); return [r.next, r.added, r.removed].map(x => x.map(y => y.leagueId)); };
        assert.deepEqual(save('d24', 'm'), [['other', 'd24', 'm'], ['m'], []]);
        assert.deepEqual(save(), [['other'], [], ['d24']]);
    });
    test('one you\'re back in, and saved, is that league\'s again', () => {
        const left = [{ leagueId: 'd24', season: 2024, pastSeasons: [] }, { leagueId: 'x', season: 2024 }];
        assert.deepEqual(stillLeft(left, [{ leagueId: 'd26', previousId: 'd25', pastSeasons: [{ season: 2025, id: 'd25' }, { season: 2024, id: 'd24' }] }]).map(g => g.leagueId), ['x']);
        assert.deepEqual(stillLeft(null, []), []);
    });
});
