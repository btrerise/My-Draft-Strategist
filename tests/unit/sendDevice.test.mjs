// Send to another device (improvements S69): the code and lock (js/shared/send/code.js), the Pages Function
// (functions/api/send.js) with an in-memory KV, and what each app sends and replaces (js/mds/ and js/mls/sendDevice.js).
// The sheets themselves: tests/send-device.spec.mjs.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { CODE_LENGTH, dashCode, lock, makeCode, openerFor, readCode, showCode, unlock } from '../../js/shared/send/code.js';
import { KEEP_SECONDS, MAX_BYTES, onRequest } from '../../functions/api/send.js';
import * as mls from '../../js/mls/sendDevice.js';
import * as mds from '../../js/mds/sendDevice.js';
import { memoryKv } from './helpers/memoryKv.mjs';

function fakeStorage(initial, failOn = () => false) {
    const map = new Map(Object.entries(initial));
    return {
        get length() { return map.size; },
        key: (i) => [...map.keys()][i] ?? null,
        getItem: (k) => (map.has(k) ? map.get(k) : null),
        removeItem: (k) => { map.delete(k); },
        setItem: (k, v) => { if (failOn(k)) throw new Error('QuotaExceededError'); map.set(k, String(v)); },
        dump: () => Object.fromEntries(map),
    };
}
const J = JSON.stringify;

describe('the code', () => {
    test('12 characters, none that look alike, and no two the same', () => {
        const codes = Array.from({ length: 200 }, makeCode);
        codes.forEach(c => assert.match(c, /^[0-9A-HJKMNP-TV-Z]{12}$/));
        assert.equal(new Set(codes).size, 200);
        assert.equal(CODE_LENGTH, 12);
    });
    test('is read however it was typed', () => {
        assert.equal(showCode('K7QM2XRP9DF0'), 'K7QM-2XRP-9DF0');
        for (const typed of ['K7QM-2XRP-9DF0', ' k7qm 2xrp 9dfo ', 'K7QM–2XRP–9DFO', 'k7qm2xrp9df0']) assert.equal(readCode(typed), 'K7QM2XRP9DF0', typed);
        assert.equal(readCode('IL00-0000-0000'), '110000000000');
        for (const bad of ['', 'K7QM', 'K7QM-2XRP-9DF0-1', 'K7QM-2XRP-9DF!', 'UUUUUUUUUUUU']) assert.equal(readCode(bad), null, bad);
    });
    test('locks and unlocks; another code, or changed bytes, opens nothing', async () => {
        const parcel = { app: 'MLS', data: { mls_leagues: 'é'.repeat(5000) } };
        const [a, b] = await Promise.all([openerFor('K7QM2XRP9DF0'), openerFor('K7QM2XRP9DF1')]);
        assert.match(a.id, /^[0-9a-f]{64}$/);
        assert.notEqual(a.id, b.id);
        const bytes = await lock(parcel, a.key);
        assert.ok(bytes.length < 1000, 'compressed');
        assert.deepEqual(await unlock(bytes, a.key), parcel);
        await assert.rejects(unlock(bytes, b.key));
        bytes[40] ^= 1;
        await assert.rejects(unlock(bytes, a.key));
    });
});

describe('functions/api/send.js', () => {
    const ID = 'a'.repeat(64);
    const call = (env, method, { id = ID, body } = {}) => onRequest({ env, request: new Request('https://mydraftstrategist.com/api/send', { method, headers: { 'x-send-id': id }, body }) });

    test('keeps it for an hour, gives it back, and is empty once it was used', async () => {
        const kv = memoryKv();
        const env = { FFC_LISTS: kv };
        assert.equal((await call(env, 'POST')).status, 404);
        assert.equal((await call(env, 'PUT', { body: new Uint8Array([1, 2, 3]) })).status, 204);
        assert.deepEqual(kv.options, [{ expirationTtl: KEEP_SECONDS }]);
        assert.deepEqual([...kv.data.keys()], [`send:${ID}`]);
        const res = await call(env, 'POST');
        assert.equal(res.headers.get('cache-control'), 'no-store');
        assert.deepEqual([...new Uint8Array(await res.arrayBuffer())], [1, 2, 3]);
        assert.equal((await call(env, 'DELETE')).status, 204);
        assert.equal((await call(env, 'POST')).status, 404);
    });
    test('turns away what it should', async () => {
        const kv = memoryKv();
        const env = { FFC_LISTS: kv };
        assert.equal((await call(env, 'GET')).status, 405);
        for (const id of ['', 'ffc:ppr', 'A'.repeat(64), 'a'.repeat(63)]) assert.equal((await call(env, 'PUT', { id, body: 'x' })).status, 400, id);
        assert.equal((await call(env, 'PUT')).status, 400);
        assert.equal((await call(env, 'PUT', { body: new Uint8Array(MAX_BYTES + 1) })).status, 413);
        assert.equal((await call(env, 'PUT', { body: new Uint8Array(MAX_BYTES) })).status, 204);
        assert.equal((await call({}, 'PUT', { body: 'x' })).status, 503);
        const full = { FFC_LISTS: { put: async () => { throw new Error('KV put() limit exceeded for the day.'); } } };
        assert.equal((await call(full, 'PUT', { body: 'x' })).status, 503);
    });
});

describe('Lineup Strategist', () => {
    const set = (id, name = id) => ({ id, name, data: [{ name: 'A' }], updatedAt: 1 });
    const league = (leagueId, ros, weekly, extra = {}) => ({ leagueId, name: leagueId, roster: ['x'], rosRankingSetId: ros, weeklyRankingSetId: weekly, seasonRankingSetId: null, rosRankings: [], weeklyRankings: [], ...extra });
    const SENDER = {
        mls_leagues: J([league('L1', 'new-ros', 'new-wk', { roster: ['sender'] }), league('L2', 'new-ros', null)]),
        mls_ranking_sets_ros: J([set('new-ros')]), mls_ranking_sets_weekly: J([set('new-wk'), set('shared', 'newer')]),
        mls_ros: J([{ name: 'A' }]), mls_sos: '{"DET":{"1":3}}', mls_sos_updated: '5', mls_trade_settings: '{"s":1}', mls_locks_map: '{}',
        mls_hide_guide_banner: 'true', mls_starter_alerts: '{"on":true}', mls_key_names_version: '2', mds_drafts: 'other app',
    };
    const HERE = {
        mls_leagues: J([league('L1', 'old-ros', 'shared'), league('L9', 'own-ros', 'shared')]),
        mls_ranking_sets_ros: J([set('old-ros'), set('own-ros')]), mls_ranking_sets_weekly: J([set('shared', 'older'), set('gone')]),
        mls_sos: '{"KC":{}}', mls_sos_reversed: '1', mls_trade_settings: '{"here":1}', mls_tips_seen: '["a"]', mls_key_names_version: '2',
        mds_season_old: 'x', mds_drafts: 'other app', shared_analytics_optout: '1',
    };
    const parcel = (what) => ({ app: 'MLS', what, ...mls.pack(what, mls.readOwned(fakeStorage(SENDER))) });

    test('Everything leaves out what belongs to the device', () => {
        const { data } = parcel('all');
        assert.deepEqual(Object.keys(data).sort(), Object.keys(SENDER).filter(k => !['mls_hide_guide_banner', 'mls_starter_alerts', 'mls_key_names_version', 'mds_drafts'].includes(k)).sort());
    });
    test('Everything replaces the data and keeps the device\'s own keys and the other app', () => {
        const s = fakeStorage(HERE);
        assert.equal(mls.save(parcel('all'), s), 'restored');
        assert.deepEqual(s.dump(), { ...parcel('all').data, mls_tips_seen: '["a"]', mls_key_names_version: '2', mds_drafts: 'other app', shared_analytics_optout: '1' });
    });
    test('Rankings only: leagues and settings stay, leagues on both use the sender\'s sets, a league only here keeps its own', () => {
        const s = fakeStorage(HERE);
        assert.equal(mls.save(parcel('rankings'), s), 'restored');
        const now = s.dump();
        const leagues = JSON.parse(now.mls_leagues);
        assert.deepEqual(leagues.map(l => [l.leagueId, l.rosRankingSetId, l.weeklyRankingSetId, l.roster[0]]), [['L1', 'new-ros', 'new-wk', 'x'], ['L9', 'own-ros', 'shared', 'x']]);
        assert.deepEqual(JSON.parse(now.mls_ranking_sets_ros).map(x => x.id), ['new-ros', 'own-ros']);
        assert.deepEqual(JSON.parse(now.mls_ranking_sets_weekly).map(x => x.name), ['new-wk', 'newer']);
        assert.equal(now.mls_sos, SENDER.mls_sos);
        assert.equal(now.mls_sos_reversed, undefined, 'the direction goes with the SoS');
        for (const k of ['mls_trade_settings', 'mls_tips_seen', 'mds_season_old', 'mds_drafts', 'shared_analytics_optout']) assert.equal(now[k], HERE[k], k);
    });
    test('Rankings only without SoS leaves the SoS here alone', () => {
        const { mls_sos, ...rest } = SENDER;
        const s = fakeStorage(HERE);
        mls.save({ app: 'MLS', what: 'rankings', ...mls.pack('rankings', mls.readOwned(fakeStorage(rest))) }, s);
        assert.equal(s.getItem('mls_sos'), HERE.mls_sos);
        assert.equal(s.getItem('mls_sos_reversed'), '1');
    });
    test('Rankings only says which way the matchup ranks run, set or not', () => {
        const sent = (extra) => mls.pack('rankings', extra).data.mls_matchup_reversed;
        assert.equal(sent({ mls_weekly: '[]' }), '0');
        assert.equal(sent({ mls_sos_reversed: '1' }), '1', 'unset, it follows the SoS switch');
        assert.equal(sent({ mls_sos_reversed: '1', mls_matchup_reversed: '0' }), '0');
        const s = fakeStorage(HERE);
        mls.save({ app: 'MLS', what: 'rankings', ...mls.pack('rankings', { mls_weekly: '[]' }) }, s);
        assert.equal(s.getItem('mls_matchup_reversed'), '0');
    });
    test('a league that moved its sets here takes the sender\'s slots without the move', () => {
        const s = fakeStorage({ ...HERE, mls_leagues: J([{ ...league('L1', 'old-ros', 'shared'), seasonMovedToRos: true }]) });
        mls.save(parcel('rankings'), s);
        assert.ok(!JSON.parse(s.getItem('mls_leagues'))[0].seasonMovedToRos);
    });
    test('a full browser keeps what it had', () => {
        for (const what of ['all', 'rankings']) {
            let on = true;
            const s = fakeStorage(HERE, (k) => { const fail = on && k === 'mls_ranking_sets_weekly'; if (fail) on = false; return fail; });
            assert.equal(mls.save(parcel(what), s), 'kept');
            assert.deepEqual(s.dump(), HERE, what);
        }
    });
    test('a parcel can only write this app\'s own keys', () => {
        const s = fakeStorage(HERE);
        mls.save({ app: 'MLS', what: 'all', data: { mls_leagues: '[]', mds_drafts: 'bad', shared_x: 'bad', mls_tips_seen: 'bad' } }, s);
        assert.equal(s.getItem('mds_drafts'), 'other app');
        assert.equal(s.getItem('shared_x'), null);
        assert.equal(s.getItem('mls_tips_seen'), '["a"]');
    });
    test('the words', () => {
        const here = mls.readOwned(fakeStorage(HERE));
        assert.deepEqual(mls.choices({}), []);
        assert.match(mls.choices(parcel('all').data)[0].text, /^2 leagues, 3 ranking sets and your settings\./);
        assert.match(mls.choices(parcel('all').data)[1].text, /^3 ranking sets and your SoS\./);
        assert.deepEqual(mls.contents(parcel('all')), [['Leagues', '2'], ['Ranking sets', '3'], ['Settings', 'Included']]);
        assert.deepEqual(mls.contents(parcel('rankings')), [['Ranking sets', '3'], ['SoS', 'Included']]);
        assert.equal(mls.replaces(parcel('all'), here), 'This replaces the 2 leagues and 4 ranking sets saved on this device.');
        assert.equal(mls.replaces(parcel('rankings'), here), 'This replaces 3 ranking sets and the SoS saved on this device. Its leagues and settings stay.');
        assert.equal(mls.note(parcel('rankings'), here), "1 league here isn't on the other device, so it keeps its own rankings.");
        assert.equal(mls.replaces(parcel('all'), {}), '');
        assert.equal(mls.replaces(parcel('all'), { mls_trade_settings: '{}' }), 'This replaces the settings saved on this device.');
        assert.equal(mls.replaces(parcel('rankings'), { mls_sos: HERE.mls_sos }), 'This replaces the SoS saved on this device. Its leagues and settings stay.');
        assert.match(mls.note(parcel('rankings'), {}), /no leagues yet/);
    });
});

describe('Draft Strategist', () => {
    const p = (id, name, extra = {}) => ({ id, rank: id, name, posGroup: 'WR', sleeperId: `s-${name}`, ...extra });
    const SENDER = {
        mds_players: J([p(1, 'B'), p(2, 'C'), p(3, 'A')]), mds_meta: '{"count":3}', mds_targets: 'B', mds_username: 'sender',
        mds_drafts: J([{ draftId: 'd1', draftedPlayers: [1], myTeam: [], queue: [] }]), mds_active_draft_id: 'd1', mds_players_d1: J([p(1, 'B')]),
        mds_storage_version: '2', mds_hide_guide_banner: 'true', mds_drafts_premigration_backup: 'big',
    };
    const HERE = {
        mds_players: J([p(1, 'A'), p(2, 'B'), p(3, 'Z')]), mds_players_h1: J([p(1, 'A'), p(2, 'B'), p(3, 'Z')]), mds_players_h2: J([p(1, 'Q')]),
        mds_drafts: J([{ draftId: 'h1', name: 'Mine', draftedPlayers: [1, 3], myTeam: [3], queue: [2] }, { draftId: 'h2', draftedPlayers: [1], myTeam: [], queue: [] }]),
        mds_active_draft_id: 'h1', mds_avoids: 'X', mds_username: 'here', mds_adp_meta: '{"old":1}', mds_storage_version: '2', mls_leagues: 'other app',
    };
    const parcel = (what) => ({ app: 'MDS', what, ...mds.pack(what, mds.readOwned(fakeStorage(SENDER))) });

    test('Everything carries the drafts and their lists, not this device\'s own things', () => {
        const s = fakeStorage(HERE);
        assert.equal(mds.save(parcel('all'), s), 'restored');
        const { mds_hide_guide_banner, mds_drafts_premigration_backup, ...travels } = SENDER;
        assert.deepEqual(s.dump(), { ...travels, mls_leagues: 'other app' });
    });
    test('Rankings only: picks and the queue follow their players, and none is lost', () => {
        const s = fakeStorage(HERE);
        assert.equal(mds.save(parcel('rankings'), s), 'restored');
        const now = s.dump();
        const pool = JSON.parse(now.mds_players_h1);
        const name = (id) => pool.find(x => x.id === id).name;
        const [open, other] = JSON.parse(now.mds_drafts);
        assert.deepEqual([open.draftedPlayers.map(name), open.myTeam.map(name), open.queue.map(name)], [['A', 'Z'], ['Z'], ['B']]);
        assert.deepEqual(pool.map(x => x.name), ['B', 'C', 'A', 'Z']);
        assert.equal(now.mds_players, now.mds_players_h1);
        assert.deepEqual(other, JSON.parse(HERE.mds_drafts)[1]);
        assert.equal(now.mds_players_h2, HERE.mds_players_h2);
        assert.equal(now.mds_username, 'here');
        assert.equal(now.mds_targets, 'B');
        assert.equal(now.mds_avoids, undefined);
        assert.equal(now.mds_adp_meta, undefined);
    });
    test('Rankings only: a list without Sleeper IDs still finds its players, and one it lacks is unranked', () => {
        const players = J([p(1, "D.J. Moore", { sleeperId: 'custom_0' }), p(2, 'Two', { sleeperId: 's-other' }), p(1766534400123, 'Late')]);
        const here = { ...HERE, mds_players_h1: J([p(1, 'DJ Moore'), p(2, 'Two'), p(3, 'Z')]) };
        const { data } = mds.rankingsPlan({ what: 'rankings', data: { mds_players: players } }, here);
        const pool = JSON.parse(data.mds_players);
        const [open] = JSON.parse(data.mds_drafts);
        assert.equal(open.draftedPlayers[0], 1, 'by name');
        const two = pool.find(x => x.id === open.queue[0]);
        assert.equal(two.sleeperId, 's-Two', 'same name, another Sleeper ID: another player');
        const z = pool.find(x => x.id === open.draftedPlayers[1]);
        assert.deepEqual([z.name, z.rank], ['Z', 999]);
        assert.equal(new Set(pool.map(x => x.id)).size, pool.length);
    });
    test('the words', () => {
        assert.deepEqual(mds.choices({ mds_drafts: J([{ draftId: 'draft_default', draftedPlayers: [] }]) }), []);
        assert.match(mds.choices(parcel('all').data)[0].text, /^1 draft, your rankings \(3 players\) and your settings\./);
        assert.deepEqual(mds.contents(parcel('all')), [['Drafts', '1'], ['Ranked players', '3'], ['Settings', 'Included']]);
        assert.equal(mds.replaces(parcel('all'), HERE), 'This replaces the 2 drafts and rankings saved on this device.');
        assert.equal(mds.replaces(parcel('all'), {}), '');
        const first = { mds_storage_version: '2', mds_drafts: J([{ draftId: 'draft_default', draftedPlayers: [] }]), mds_active_draft_id: 'draft_default', mds_show_headshots: 'true' };
        assert.equal(mds.replaces(parcel('all'), first), '', 'a first visit has nothing to lose');
        assert.equal(mds.replaces(parcel('all'), { ...first, mds_avoids: 'X' }), 'This replaces the settings saved on this device.');
        assert.equal(mds.replaces(parcel('rankings'), { ...first, mds_avoids: 'X' }), 'This replaces the targets, avoids and darts saved on this device.');
        assert.equal(mds.note(parcel('rankings'), HERE), 'Your other drafts keep their own rankings.');
    });
});

test('dashes go in as a code is typed; anything else is left alone', () => {
    for (const [typed, shown] of [['', ''], ['K7QM', 'K7QM'], ['K7QM2', 'K7QM-2'], ['k7qm 2xrp 9dft', 'k7qm-2xrp-9dft'], ['K7QM2XRP9DFT', 'K7QM-2XRP-9DFT'],
        ['K7QM-2XRP-9DFT1', 'K7QM-2XRP-9DFT1'], ['https://x.test/#code=K7QM', 'https://x.test/#code=K7QM']]) assert.equal(dashCode(typed), shown);
});

test('the message after saving counts only what came', () => {
    const data = { mls_leagues: '[{"leagueId":"1"},{"leagueId":"2"}]', mls_ranking_sets_ros: '[{"id":"a"}]' };
    assert.equal(mls.summary({ what: 'all', data }), '2 leagues and 1 ranking set');
    assert.equal(mls.summary({ what: 'rankings', data }), '1 ranking set');
    assert.equal(mls.summary({ what: 'all', data: { mls_leagues: data.mls_leagues } }), '2 leagues');
    assert.equal(mds.summary({ what: 'rankings', data: { mds_players: '[{"id":1}]', mds_drafts: '[{"draftId":"x"}]' } }), '1 ranked player');
});
