// When failed headshots count as a block (improvements H1a, js/shared/headshotGuard.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createHeadshotGuard } from '../../js/shared/headshotGuard.js';

const fail = (guard, n) => { for (let i = 0; i < n; i++) guard.failed(`${i}.jpg`); };

test('eight failed photos with none loaded is a block; seven is not', () => {
    const guard = createHeadshotGuard();
    fail(guard, 7);
    assert.equal(guard.blocked(), false);
    guard.failed('7.jpg');
    assert.equal(guard.blocked(), true);
});

test('one photo loaded first means no block, however many fail', () => {
    const guard = createHeadshotGuard();
    guard.loaded();
    fail(guard, 50);
    assert.equal(guard.blocked(), false);
});

test('a photo that loads after the failures lifts the block', () => {
    const guard = createHeadshotGuard();
    fail(guard, 8);
    guard.loaded();
    assert.equal(guard.blocked(), false);
});

test('a reset gives photos another try', () => {
    const guard = createHeadshotGuard();
    fail(guard, 8);
    guard.reset();
    assert.equal(guard.blocked(), false);
    fail(guard, 8);
    assert.equal(guard.blocked(), true);
});

test('one missing photo, redrawn many times, never counts as a block', () => {
    const guard = createHeadshotGuard();
    for (let i = 0; i < 100; i++) guard.failed('rookie.jpg');
    assert.equal(guard.blocked(), false);
});
