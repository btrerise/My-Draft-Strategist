import { test } from 'node:test';
import assert from 'node:assert/strict';

// A fresh copy each time: the module asks once per page load.
let n = 0;
const load = async () => (await import(`../../js/shared/storage/keepStorage.js?${n++}`)).keepStorage;
const browser = (userAgent, asks, persist = async () => { asks.push(1); return true; }) => ({ userAgent, storage: { persisted: async () => false, persist } });

test('Firefox, which would show a permission window, is never asked', async () => {
    const asks = [];
    await (await load())(browser('Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0', asks));
    assert.equal(asks.length, 0);
});

test('other browsers are asked once', async () => {
    const asks = [], keepStorage = await load(), nav = browser('Mozilla/5.0 (Macintosh) Version/26.0 Safari/605.1.15', asks);
    await Promise.all([keepStorage(nav), keepStorage(nav)]);
    assert.equal(asks.length, 1);
});

test('a browser without it, or that refuses with an error, is no problem', async () => {
    await (await load())({ userAgent: 'old' });
    await (await load())(undefined);
    await (await load())(browser('x', [], async () => { throw new Error('blocked'); }));
});
