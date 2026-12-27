// The Dashboard's Weekly rankings row (improvements S80, js/mls/rankings/weeklySets.js): the sets in use, and whether an
// upload updates one or starts the new week's.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LEGACY, isThisWeeks, newSetName, suggestNewSet, weeklyGroups } from '../../js/mls/rankings/weeklySets.js';

const at = (d) => Date.parse(`${d}T18:00:00Z`);
const TUE = at('2026-12-22'), SUN = at('2026-12-27'), NEXT_WED = at('2026-12-30');

test('the sets leagues use, most leagues first; unused sets are left out', () => {
    const sets = [{ id: 'old', name: 'Week 15', updatedAt: 1 }, { id: 'h', name: 'Half PPR', updatedAt: 2 }, { id: 'p', name: 'PPR', updatedAt: 3 }];
    const league = (leagueId, weeklyRankingSetId, extra) => ({ leagueId, weeklyRankingSetId, ...extra });
    const groups = weeklyGroups([league('1', 'h'), league('2', 'p'), league('3', 'p'), league('4', null), league('5', 'gone'),
        league('6', null, { weeklyRankings: [{}], weeklyRankingsUpdatedAt: 9 })], sets);
    assert.deepEqual(groups.map(g => [g.id, g.leagueIds]), [['p', ['2', '3']], ['h', ['1']], [LEGACY, ['6']]]);
    assert.equal(groups[2].updatedAt, 9);
    assert.deepEqual(weeklyGroups([], sets), []);
});

test('a set named for a week: updated that week, a new one after it', () => {
    const set = { name: 'Week 16', updatedAt: TUE };
    assert.equal(suggestNewSet(set, 16, SUN), false);
    assert.equal(suggestNewSet(set, 17, NEXT_WED), true);
    assert.equal(suggestNewSet(set, null, NEXT_WED), true, 'week not known yet');
    assert.equal(suggestNewSet({ name: 'Week 17', updatedAt: at('2026-12-28') }, 17, NEXT_WED), false, 'uploaded the Monday before');
    assert.equal(suggestNewSet({ name: 'Week 17', updatedAt: at('2025-12-30') }, 17, NEXT_WED), true, "last season's isn't replaced");
});

test("this week's rankings: since Tuesday, or the Monday before under this week's name", () => {
    assert.equal(isThisWeeks({ name: 'PPR', updatedAt: TUE }, 16, SUN), true);
    assert.equal(isThisWeeks({ name: 'PPR', updatedAt: SUN }, 17, NEXT_WED), false, "Sunday's are last week's by Wednesday");
    assert.equal(isThisWeeks({ name: 'Week 17', updatedAt: at('2026-12-28') }, 17, at('2026-12-29')), true);
    assert.equal(isThisWeeks({ name: 'Week 17', updatedAt: at('2026-12-28') }, 17, at('2027-01-03')), true, 'still on Sunday');
    assert.equal(isThisWeeks({ name: 'Week 17', updatedAt: at('2025-12-30') }, 17, NEXT_WED), false, "last season's");
    assert.equal(isThisWeeks({ name: null, updatedAt: null }, 17, SUN), false);
});

test('any other set is updated in place', () => {
    assert.equal(suggestNewSet({ name: 'Half PPR', updatedAt: TUE }, 17, NEXT_WED), false);
});

test("the new set's name follows the old one's spelling", () => {
    const next = (name, week, updatedAt = TUE, now = SUN) => newSetName({ name, updatedAt }, week, now);
    assert.equal(next('Week 16', 17, TUE, NEXT_WED), 'Week 17');
    assert.equal(next('Wk7', 9), 'Wk9');
    assert.equal(next('PPR week 16 (mine)', 16), 'PPR week 17 (mine)');
    assert.equal(next('Week 18', 18), '');
    assert.equal(next('Week 17', 1), 'Week 1', 'a new season');
    assert.equal(next('Week 17', 17, at('2025-12-30'), NEXT_WED), 'Week 17', "last season's name, this season's set");
    assert.equal(next('PPR', 17), '');
});
