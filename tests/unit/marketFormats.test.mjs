// Which FantasyCalc lists the start card fetches for a set of leagues (improvements U2a, js/mls/rankings/marketFormats.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filledText, groupByFormat } from '../../js/mls/rankings/marketFormats.js';

const redraft = { type: 'redraft', qbs: '1', ppr: '1', tep: false, teams: 12 };

test('leagues that play one format share a list', () => {
    const groups = groupByFormat([{ id: 'a', ...redraft }, { id: 'b', ...redraft, ppr: '0.5' }, { id: 'c', ...redraft }]);
    assert.deepEqual(groups.map(g => [g.label, g.main]), [['Redraft 1QB PPR', ['a', 'c']], ['Redraft 1QB Half-PPR', ['b']]]);
});

test('a dynasty league also takes the redraft list in its own scoring', () => {
    const groups = groupByFormat([{ id: 'a', ...redraft, qbs: '2', tep: true }, { id: 'd', type: 'dynasty', qbs: '2', ppr: '1', tep: true, teams: 10 }]);
    assert.deepEqual(groups.map(g => [g.label, g.main, g.season]), [['Redraft Superflex PPR TEP', ['a'], ['d']], ['Dynasty Superflex PPR TEP', ['d'], []]]);
});

test('league size does not split a list: the most common one is asked for', () => {
    const [g, ...rest] = groupByFormat([{ id: 'a', ...redraft, teams: 8 }, { id: 'b', ...redraft, teams: 10 }, { id: 'c', ...redraft, teams: 10 }]);
    assert.equal(g.teams, 10);
    assert.equal(rest.length, 0);
});

test('what a league does not say reads as redraft, 1QB, PPR, 12 teams', () => {
    const [g] = groupByFormat([{ id: 'm' }]);
    assert.deepEqual([g.label, g.teams, g.tep], ['Redraft 1QB PPR', 12, false]);
});

test('the words on the card', () => {
    const dynasty = { ...redraft, type: 'dynasty' };
    assert.equal(filledText([redraft]), "for your league's format: Redraft 1QB PPR.");
    assert.equal(filledText([redraft, dynasty, redraft]), 'matched to each league: 2 redraft, 1 dynasty.');
    assert.equal(filledText([dynasty, dynasty]), 'matched to each league: 2 dynasty.');
});
