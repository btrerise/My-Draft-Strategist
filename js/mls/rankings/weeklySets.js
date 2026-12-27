// Which Weekly sets your leagues use, and what an upload from the Dashboard most likely is (improvements S80; the row and the
// preview's "Save as" are in dashWeekly.js). Pure: no State, no page. tests/unit/weeklySets.test.mjs.
import { isSameRankingsWeek, rankingsWeekStart } from '../../shared/rankings/compare.js';

export const LEGACY = '__legacy__'; // leagues still on an upload from before named sets
const LAST_WEEK = 18;

// The Weekly sets leagues use, most leagues first: [{ id, name, updatedAt, leagueIds }]. A set no league uses isn't listed.
export function weeklyGroups(leagues, sets) {
    const groups = new Map();
    (leagues || []).forEach(l => {
        const set = l.weeklyRankingSetId ? sets.find(s => s.id === l.weeklyRankingSetId) : null;
        const legacy = !set && Array.isArray(l.weeklyRankings) && l.weeklyRankings.length > 0;
        if (!set && !legacy) return;
        const id = set ? set.id : LEGACY;
        if (!groups.has(id)) groups.set(id, { id, name: set ? (set.name || 'Unnamed set') : 'Weekly', updatedAt: set ? set.updatedAt : 0, leagueIds: [] });
        const g = groups.get(id);
        if (legacy) g.updatedAt = Math.max(g.updatedAt, l.weeklyRankingsUpdatedAt || 0);
        g.leagueIds.push(l.leagueId);
    });
    return [...groups.values()].sort((a, b) => b.leagueIds.length - a.leagueIds.length);
}

const WEEK_NAME = /\b(week|wk)(\s*)(\d{1,2})\b/i;
export const weekInName = (name) => Number((String(name || '').match(WEEK_NAME) || [])[3]) || null;

// Whether Weekly rankings are this week's: uploaded since Tuesday morning, or in the two days before it under this week's
// name ("Week 17" on the Monday before). Counted from the week's start, so it holds until the next one.
const EARLY_MS = 2 * 24 * 60 * 60 * 1000;
export const isThisWeeks = ({ name, updatedAt }, week, now = Date.now()) => isSameRankingsWeek(Number(updatedAt), now)
    || (!!week && weekInName(name) === week && updatedAt >= rankingsWeekStart(now) - EARLY_MS && updatedAt <= now);

// What an upload most likely is: a set named for a week gets a new one once that week is over ("Week 16" -> "Week 17", or
// last season's "Week 5"); any other set ("PPR") is updated in place.
export const suggestNewSet = (group, week, now = Date.now()) => !!weekInName(group.name) && !isThisWeeks(group, week, now);

// The new set's name, spelled like the old one: "Wk 16" -> "Wk 17". This week's, or the week after if the old set is
// already this week's. '' when there's no week to go by.
export function newSetName(group, week, now = Date.now()) {
    const named = weekInName(group.name);
    if (!named) return '';
    const next = week && (week !== named || !isThisWeeks(group, week, now)) ? week : named + 1;
    return next > LAST_WEEK ? '' : group.name.replace(WEEK_NAME, (m, word, gap) => `${word}${gap}${next}`);
}
