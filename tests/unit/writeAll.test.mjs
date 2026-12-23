// js/shared/storage/writeAll.js (improvements F40): saves that belong together, all or none.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isStorageFull, writeAll } from '../../js/shared/storage/writeAll.js';

// A localStorage stand-in that holds `room` characters.
function smallStorage(initial, room) {
    const map = new Map(Object.entries(initial));
    const used = () => [...map].reduce((n, [k, v]) => n + k.length + v.length, 0);
    return {
        getItem: (k) => map.get(k) ?? null,
        removeItem: (k) => { map.delete(k); },
        setItem: (k, v) => {
            const old = map.has(k) ? k.length + map.get(k).length : 0;
            if (used() - old + k.length + v.length > room) throw Object.assign(new Error('full'), { name: 'QuotaExceededError' });
            map.set(k, v);
        },
        dump: () => Object.fromEntries(map),
    };
}

test('writes every entry and returns null', () => {
    const s = smallStorage({ a: '1' }, 100);
    assert.equal(writeAll([['a', '2'], ['b', '3']], s), null);
    assert.deepEqual(s.dump(), { a: '2', b: '3' });
});

test('one that does not fit puts the others back, a new key included', () => {
    const before = { a: 'aaaaa', b: 'bbb' };
    const s = smallStorage(before, 14);
    const err = writeAll([['a', 'x'], ['c', '1'], ['b', 'bbbbbbbbbbbbb']], s);
    assert.ok(isStorageFull(err));
    assert.deepEqual(s.dump(), before);
});

test('blocked storage is not a full one', () => {
    const blocked = { getItem: () => null, removeItem: () => {}, setItem: () => { throw Object.assign(new Error('no'), { name: 'SecurityError' }); } };
    assert.equal(isStorageFull(writeAll([['a', '1']], blocked)), false);
});
