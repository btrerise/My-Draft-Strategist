// Renewed Sleeper leagues (improvements F35, round 2): js/mls/leagues/renewal.js, which finds the league renewed from a
// saved one and moves the saved league to its new id, keeping its settings and place.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { clearNextSeasonCache, mayBeRenewed, moveLeagueId, nextSeasonLeagues, noteRenewal, pendingRenewals, renewalFrom, renewedLeagueId } from '../../js/mls/leagues/renewal.js';

const KEYS = { leagues: 'mls_leagues', activeLeague: 'mls_active_league', leagueCardsCollapsed: 'mls_league_cards_collapsed' };
function memoryStorage(init = {}) {
    const m = new Map(Object.entries(init));
    return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), map: m };
}

describe('renewedLeagueId', () => {
    test('the next season\'s league whose previous_league_id is the saved one', () => {
        const next = [
            { league_id: '2001', previous_league_id: '999' },
            { league_id: '2002', previous_league_id: '1001' },
            { league_id: '2003', previous_league_id: null },
        ];
        assert.equal(renewedLeagueId('1001', next), '2002');
        assert.equal(renewedLeagueId('1005', next), null);
        assert.equal(renewedLeagueId('1001', []), null);
        assert.equal(renewedLeagueId('1001', null), null);
        assert.equal(renewedLeagueId('', next), null);
    });

    test('only a complete league can have been renewed', () => {
        assert.equal(mayBeRenewed({ status: 'complete', season: '2026' }), true);
        assert.equal(mayBeRenewed({ status: 'post_season', season: '2026' }), false);
        assert.equal(mayBeRenewed({ status: 'in_season', season: '2026' }), false);
        assert.equal(mayBeRenewed(null), false);
    });
});

describe('pendingRenewals', () => {
    test('the saved leagues waiting to move, in list order; one already saved under its new id isn\'t offered', () => {
        const leagues = [{ leagueId: '1000', name: 'A' }, { leagueId: '1001', name: 'B' }, { leagueId: '1002', name: 'C' }, { leagueId: '2003', name: 'C again' }];
        noteRenewal(leagues[1], '2002', { season: '2027', name: 'B 2027' });
        noteRenewal(leagues[2], '2003', { season: '2027', name: 'C' });
        assert.deepEqual(leagues[1].renewal, { id: '2002', season: 2027, name: 'B 2027' });
        assert.deepEqual(pendingRenewals(leagues).map(l => l.leagueId), ['1001']);
        assert.deepEqual(renewalFrom(5, null), { id: '5', season: null, name: '' });
        assert.deepEqual(pendingRenewals(null), []);
    });
});

describe('nextSeasonLeagues', () => {
    test('asked once for every league a Sync all follows, and a failure answers [] without being kept', async () => {
        clearNextSeasonCache();
        let calls = 0;
        const fetch = async () => { calls++; return [{ league_id: '2002', previous_league_id: '1001' }]; };
        const a = await nextSeasonLeagues('u1', 2027, fetch, 1000);
        const b = await nextSeasonLeagues('u1', 2027, fetch, 2000);
        assert.equal(calls, 1);
        assert.deepEqual(a, b);
        await nextSeasonLeagues('u1', 2027, fetch, 1000 + 11 * 60 * 1000);
        assert.equal(calls, 2, 'asked again after ten minutes');

        clearNextSeasonCache();
        let fails = 0;
        const broken = async () => { fails++; throw new Error('Could not fetch leagues for this user.'); };
        assert.deepEqual(await nextSeasonLeagues('u1', 2027, broken, 1000), null);
        assert.deepEqual(await nextSeasonLeagues('u1', 2027, broken, 1001), null);
        assert.equal(fails, 2);
    });
});

describe('moveLeagueId', () => {
    const saved = () => ({
        leagues: [
            { leagueId: '1000', name: 'Other' },
            { leagueId: '1001', name: 'Dynasty Bosses', renewal: { id: '2002', season: 2027, name: 'Dynasty Bosses' }, paid: true, rosRankingSetId: 'set_a', seasonRankingSetId: 'set_s' },
        ],
        activeLeagueId: '1001',
        manualStartersMap: { 1001: [{ slot: 'QB' }], 1000: [{ slot: 'RB' }] },
        lockedPlayersMap: { 1001: ['4046'] },
    });

    test('the saved league keeps its settings and place; the active league and folded cards follow it', () => {
        const state = saved();
        const storage = memoryStorage({ [KEYS.leagueCardsCollapsed]: JSON.stringify({ folded: ['1001'], open: ['1000'] }) });
        assert.equal(moveLeagueId(state, '1001', '2002', { storage, keys: KEYS }), true);
        assert.deepEqual(state.leagues.map(l => l.leagueId), ['1000', '2002']);
        const moved = state.leagues[1];
        assert.equal(moved.paid, true);
        assert.equal(moved.rosRankingSetId, 'set_a');
        assert.equal(moved.seasonRankingSetId, 'set_s');
        assert.equal(moved.renewedFrom, '1001');
        assert.equal(moved.renewal, undefined, 'no longer waiting');
        assert.equal(state.activeLeagueId, '2002');
        assert.equal(storage.getItem(KEYS.activeLeague), '2002');
        // Last season's lineups stay behind; other leagues' are untouched.
        assert.deepEqual(state.manualStartersMap, { 1000: [{ slot: 'RB' }] });
        assert.deepEqual(state.lockedPlayersMap, {});
        assert.deepEqual(JSON.parse(storage.getItem(KEYS.leagueCardsCollapsed)), { folded: ['2002'], open: ['1000'] });
        assert.deepEqual(JSON.parse(storage.getItem(KEYS.leagues)).map(l => l.leagueId), ['1000', '2002']);
    });

    test('round 1\'s folded-cards list moves too; another active league stays', () => {
        const state = { ...saved(), activeLeagueId: '1000' };
        const storage = memoryStorage({ [KEYS.leagueCardsCollapsed]: JSON.stringify(['1001']) });
        assert.equal(moveLeagueId(state, '1001', '2002', { storage, keys: KEYS }), true);
        assert.equal(state.activeLeagueId, '1000');
        assert.equal(storage.getItem(KEYS.activeLeague), null);
        assert.deepEqual(JSON.parse(storage.getItem(KEYS.leagueCardsCollapsed)), ['2002']);
    });

    test('nothing moves when the renewed league is already saved, or the old one isn\'t', () => {
        const state = saved();
        state.leagues.push({ leagueId: '2002', name: 'Dynasty Bosses (added by hand)' });
        assert.equal(moveLeagueId(state, '1001', '2002'), false);
        assert.deepEqual(state.leagues.map(l => l.leagueId), ['1000', '1001', '2002']);
        assert.equal(moveLeagueId(saved(), '1005', '2002'), false);
        assert.equal(moveLeagueId(saved(), '1001', '1001'), false);
    });
});
