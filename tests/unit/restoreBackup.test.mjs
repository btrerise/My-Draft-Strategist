// js/shared/storage/restoreBackup.js (improvements F39), and js/boot.js's readJSON with stored falsy values. The flow
// through the real buttons, with storage that runs out, is in tests/backup.spec.mjs.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { ownBackupData, replaceOwnedKeys } from '../../js/shared/storage/restoreBackup.js';
import { isMdsOwnedKey, isMlsOwnedKey, isMlsOwnedOrLegacyKey } from '../../js/shared/storage/keys.js';

// A localStorage stand-in; `failOn(key, value, writes)` makes that write throw.
function fakeStorage(initial, failOn = () => false) {
    const map = new Map(Object.entries(initial));
    let writes = 0;
    return {
        get length() { return map.size; },
        key: (i) => [...map.keys()][i] ?? null,
        getItem: (k) => (map.has(k) ? map.get(k) : null),
        removeItem: (k) => { map.delete(k); },
        setItem: (k, v) => { if (failOn(k, v, ++writes)) throw new Error('QuotaExceededError'); map.set(k, String(v)); },
        dump: () => Object.fromEntries(map),
    };
}

describe('ownBackupData', () => {
    test("keeps this app's keys, old names under today's, and drops the rest", () => {
        const file = { mls_leagues: 'a', mds_season_ros: 'b', mds_drafts: 'c', ds_players: 'd', mds_handoff_roster: 'e', other: 'f' };
        assert.deepEqual(ownBackupData(file, isMlsOwnedKey), { mls_leagues: 'a', mls_ros: 'b' });
        assert.deepEqual(ownBackupData(file, isMdsOwnedKey), { mds_drafts: 'c', mds_players: 'd' });
    });

    test('is null when there is nothing of this app in the file', () => {
        for (const data of [null, undefined, 'text', 5, [], ['a'], {}, { mds_drafts: 'c' }]) {
            assert.equal(ownBackupData(data, isMlsOwnedKey), null, JSON.stringify(data));
        }
    });
});

describe('replaceOwnedKeys', () => {
    const BEFORE = { mls_a: '1', mls_b: '2', mds_season_old: '3', mls_key_names_version: '2', mds_drafts: 'other app' };
    const run = (data, storage) => replaceOwnedKeys('mls', data, isMlsOwnedOrLegacyKey, storage);

    test("replaces this app's keys and keeps the rename marker", () => {
        const s = fakeStorage(BEFORE);
        assert.equal(run({ mls_a: 'new', mls_key_names_version: '1' }, s), 'restored');
        assert.deepEqual(s.dump(), { mls_a: 'new', mls_key_names_version: '2', mds_drafts: 'other app' });
    });

    test('a write that fails at any point puts everything back', () => {
        for (const n of [1, 2, 3]) { // the two values, then the marker
            const s = fakeStorage(BEFORE, (k, v, writes) => writes === n);
            assert.equal(run({ mls_a: 'new', mls_c: 'new' }, s), 'kept', `write ${n}`);
            assert.deepEqual(s.dump(), BEFORE, `write ${n}`);
        }
    });

    test("says so when an old value can't be put back, and still puts back the others", () => {
        const s = fakeStorage(BEFORE, (k, v) => k === 'mls_c' || v === '1');
        assert.equal(run({ mls_c: 'new' }, s), 'lost');
        const { mls_a, ...rest } = BEFORE;
        assert.deepEqual(s.dump(), rest);
    });
});

test("boot.js's readJSON gives back a stored 0, false or empty string, and the fallback for null", () => {
    const src = readFileSync(new URL('../../js/boot.js', import.meta.url), 'utf8');
    const body = src.match(/window\.readJSON = (function \(key, fallback\) \{[\s\S]*?\n {4}\});/);
    assert.ok(body, 'window.readJSON not found in js/boot.js');
    const read = (raw, fallback) => new Function('localStorage', 'noteCorruptKey', `return ${body[1]}`)({ getItem: () => raw }, () => {})('k', fallback);
    assert.equal(read('0', 7), 0);
    assert.equal(read('false', true), false);
    assert.equal(read('""', 'x'), '');
    assert.equal(read('null', 7), 7);
    assert.deepEqual(read('null', []), []);
    assert.equal(read(null, 7), 7);
});
