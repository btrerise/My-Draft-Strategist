// js/shared/api/sleeper.js: typed values in Sleeper's addresses, an unknown user, and whose roster is yours
// (improvements F41).
import { test } from 'node:test';
import assert from 'node:assert/strict';

let asked = [];
let body = {};
let status = 200;
globalThis.fetch = async (url) => { asked.push(String(url)); return new Response(JSON.stringify(body), { status }); };
globalThis.window = globalThis;
const api = await import('../../js/shared/api/sleeper.js');

test('typed usernames, league ids and draft ids are encoded in every address', async () => {
    const typed = 'a b/c?d';
    const enc = 'a%20b%2Fc%3Fd';
    body = { user_id: '1' };
    asked = [];
    await api.getSleeperUser(typed);
    assert.deepEqual(asked, [`https://api.sleeper.app/v1/user/${enc}`]);

    body = [];
    asked = [];
    await api.getSleeperLeague(typed);
    await api.getSleeperLeagueUsers(typed);
    await api.getSleeperLeagueRosters(typed);
    await api.getSleeperTradedPicks(typed);
    await api.getSleeperMatchups(typed, 3);
    await api.getSleeperWinnersBracket(typed);
    await api.getSleeperLosersBracket(typed);
    await api.getSleeperTransactions(typed, 3);
    const league = `https://api.sleeper.app/v1/league/${enc}`;
    assert.deepEqual(asked, [league, `${league}/users`, `${league}/rosters`, `${league}/traded_picks`, `${league}/matchups/3`,
        `${league}/winners_bracket`, `${league}/losers_bracket`, `${league}/transactions/3`]);
    // Sync All's requests started ahead are matched by address, so they must be spelled the same way.
    assert.deepEqual(api.sleeperLeagueSyncUrls({ leagueId: typed }), asked.slice(0, 4));

    asked = [];
    await api.getSleeperDraft(typed);
    await api.getSleeperDraftPicks(typed);
    assert.deepEqual(asked, [`https://api.sleeper.app/v1/draft/${enc}`, `https://api.sleeper.app/v1/draft/${enc}/picks`]);
});

test('a name nobody has: Sleeper answers null with a 200, which names him; an outage doesn\'t', async () => {
    body = null;
    await assert.rejects(api.getSleeperUser('fantasy guru'), /^Error: No Sleeper user named "fantasy guru"\.$/);
    status = 404;
    await assert.rejects(api.getSleeperUser('nobody'), /No Sleeper user named "nobody"\./);
    status = 500;
    await assert.rejects(api.getSleeperUser('nobody', { notFoundMessage: 'Could not find Sleeper User.' }), /Could not find Sleeper User\./);
    status = 200;
});

test('your roster: the one you own, else one you co-manage', () => {
    const rosters = [
        { roster_id: 1, owner_id: 'a', co_owners: ['me', 'x'] },
        { roster_id: 2, owner_id: 'me', co_owners: null },
        { roster_id: 3, owner_id: null },
    ];
    assert.equal(api.findUserRoster(rosters, 'me').roster_id, 2);
    assert.equal(api.findUserRoster(rosters, 'x').roster_id, 1);
    assert.equal(api.findUserRoster(rosters, 'nobody'), undefined);
});
