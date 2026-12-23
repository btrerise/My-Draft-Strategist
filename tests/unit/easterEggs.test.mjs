// The easter eggs' rules (improvements E1; js/shared/ui/easterEggs.js). On the page: tests/easter-eggs.spec.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { boldPickLine, closeCallLine, moreArmsLine, octopusLine, phraseDetector, tapCounter, titlesTag } from '../../js/shared/ui/easterEggs.js';
import { lastStanding, seasonIsOver, wonTitle } from '../../js/shared/titles.js';

test('taps in a row count up; a long pause starts over', () => {
    const t = tapCounter();
    assert.deepEqual([0, 500, 1000, 3000].map(ms => t.tap(ms)), [1, 2, 3, 4]);
    assert.equal(t.tap(5001), 1);
    t.reset();
    assert.equal(t.tap(5100), 1);
});

test('after the 8th tap there is time to read before going on to 18', () => {
    const t = tapCounter({ pauses: { 8: 8000 } });
    let now = 0, n = 0;
    while (n < 8) n = t.tap(now += 200);
    assert.equal(t.tap(now += 7000), 9);
    assert.equal(t.tap(now += 7000), 1);
});

const type = (d, text, step = 100, from = 0) => [...text].map((c, i) => d.key(c, from + i * step));
test('"hut hut hike": any case, spaces and commas optional', () => {
    for (const text of ['hut hut hike', 'HUT, HUT, HIKE', 'huthuthike', 'hhut hut hike', 'hut hut hut hike']) {
        const got = type(phraseDetector('hut hut hike'), text);
        assert.equal(got.at(-1), 'done', text);
        assert.equal(got.filter(r => r === 'done').length, 1, text);
    }
});
test('a near miss is not the phrase, and neither is one with a long pause', () => {
    for (const text of ['hut hike', 'hut hut hik', 'hut hut hyke', 'hut two hike']) {
        assert.ok(!type(phraseDetector('hut hut hike'), text).includes('done'), text);
    }
    const d = phraseDetector('hut hut hike');
    type(d, 'hut hut ');
    assert.ok(!type(d, 'hike', 100, 5000).includes('done'));
});
test('a letter that is not on the way is left to the page', () => {
    const d = phraseDetector('hut hut hike');
    assert.equal(d.key('t', 0), 'no');
    assert.equal(d.key(' ', 10), 'no');
    assert.equal(d.key('h', 20), 'part');
    assert.equal(d.key('q', 30), 'no');
});

test('a kicker or defense in rounds 1 to 3: the first one, with its round', () => {
    const p = (pos, pick) => ({ pos, pick });
    assert.equal(boldPickLine([p('RB', 3), p('K', 30)], 12), 'A kicker in round 3. Bold strategy. We respect it, but don’t recommend it.');
    assert.match(boldPickLine([p('K', 36), p('DEF', 13)], 12), /^A defense in round 2\./);
    assert.equal(boldPickLine([p('K', 37), p('DEF', 150), p('WR', 1)], 12), '');
    assert.match(boldPickLine([p('K', 12)], 12), /round 1\./);
    assert.equal(boldPickLine([], 12), '');
});

test('a matchup within a point', () => {
    assert.equal(closeCallLine(0.3), 'Won by 0.3. Whew.');
    assert.equal(closeCallLine(-0.4), 'Lost by 0.4. That one stings.');
    assert.equal(closeCallLine(100.6 - 99.6), 'Won by 1.0. Whew.');
    assert.equal(closeCallLine(0.02), 'Won by 0.02. Whew.');
    for (const none of [0, 1.1, -1.02, 35, null, undefined, NaN]) assert.equal(closeCallLine(none), '', String(none));
});

test('a league title: the winner of the final (p: 1), nobody else', () => {
    const bracket = [{ r: 3, m: 7, t1: 1, t2: 4, w: 4, l: 1, p: 1 }, { r: 3, m: 8, t1: 2, t2: 3, w: 2, l: 3, p: 3 }];
    assert.equal(wonTitle(bracket, 4), true);
    assert.equal(wonTitle(bracket, 1), false);
    assert.equal(wonTitle(bracket, 2), false);
    assert.equal(wonTitle([{ r: 3, t1: 1, t2: 4, w: null, p: 1 }], 1), false);
    assert.equal(wonTitle(null, 1), false);
    assert.equal(wonTitle([{ r: 3, w: null, p: 1 }], null), false);
});

test('a guillotine league: the one roster never eliminated', () => {
    const roster = (roster_id, eliminated) => ({ roster_id, settings: { eliminated } });
    assert.equal(lastStanding([roster(1, 15), roster(2, null), roster(3, 7)]), 2);
    assert.equal(lastStanding([roster(1, 15), roster(2, null), roster(3)]), null, 'two left');
    assert.equal(lastStanding([{ roster_id: 1 }]), null);
    assert.equal(lastStanding([]), null);
});

test('a season is over for good from March', () => {
    assert.equal(seasonIsOver(2026, new Date(2027, 0, 5)), false);
    assert.equal(seasonIsOver(2026, new Date(2027, 2, 1)), true);
    assert.equal(seasonIsOver(2025, new Date(2026, 11, 23)), true);
});

test('the octopus counts your trophies', () => {
    assert.equal(octopusLine(0), 'Eight taps, eight arms.');
    assert.equal(octopusLine(1), 'Eight taps, eight arms, one trophy.');
    assert.equal(octopusLine(6), 'Eight taps, eight arms, six trophies.');
    assert.equal(octopusLine(11), 'Eight taps, eight arms, 11 trophies.');
});

test('the tag under the count: each title\'s season, or since when', () => {
    assert.equal(titlesTag([]), '');
    assert.equal(titlesTag([2025]), 'League title: 2025');
    assert.equal(titlesTag([2022, 2023, 2023, 2024, 2024, 2025]), 'League titles: 2022, 2023\u00a0×2, 2024\u00a0×2, 2025');
    assert.equal(titlesTag([2019, 2020, 2021, 2022, 2023, 2023, 2024]), 'League titles since 2019');
});

test('more trophies than arms: a joke from the ninth', () => {
    assert.equal(moreArmsLine(8), '');
    assert.equal(moreArmsLine(9), 'We’re going to need more arms.');
});
