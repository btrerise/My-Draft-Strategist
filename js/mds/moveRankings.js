// Giving a draft another list of rankings and keeping its picks (from sendDevice.js, improvements S69; shared since S74).
// Pure, for tests/unit/sendDevice.test.mjs and draftRows.test.mjs.
import { normalizeName } from '../shared/names.js';

const UNRANKED = 999; // as Live Sync marks a pick the rankings don't have (sleeperSync.js)

const sleeperIdOf = (p) => (p.sleeperId && !String(p.sleeperId).startsWith('custom_') ? String(p.sleeperId) : '');
const nameOf = (p) => `${normalizeName(p.name)}|${p.posGroup}`;

const teamOf = (p) => (p.posGroup === 'DEF' && p.team && !['FA', '-'].includes(p.team) ? String(p.team).toUpperCase() : '');

// Finds a player in a list, the first row if he's there twice, as Live Sync does: by Sleeper ID, else by name when either
// side has no ID (a list uploaded offline has none). A defense goes by its team too, since lists spell its name differently, and
// a row with no position (filed as FLEX) by the name alone.
export function finder(players) {
    const byId = new Map(), byName = new Map(), byTeam = new Map(), sameName = new Map();
    const first = (map, key, p) => { if (key && !map.has(key)) map.set(key, p); };
    const add = (p) => {
        first(byId, sleeperIdOf(p), p);
        first(byName, nameOf(p), p);
        first(byTeam, teamOf(p), p);
        const name = normalizeName(p.name);
        sameName.set(name, [...(sameName.get(name) || []), p]);
    };
    players.forEach(add);
    const find = (p) => {
        const mayBe = (q) => (q && !(sleeperIdOf(p) && sleeperIdOf(q)) ? q : null);
        const named = sameName.get(normalizeName(p.name)) || [];
        const noPosition = named.length === 1 && (p.posGroup === 'FLEX' || named[0].posGroup === 'FLEX');
        return byId.get(sleeperIdOf(p)) || mayBe(byName.get(nameOf(p))) || mayBe(byTeam.get(teamOf(p))) || (noPosition ? mayBe(named[0]) : null);
    };
    return { add, find };
}

/**
 * A draft knows its players by their place in the list, so its picks and queue move to the same players' new places. A picked
 * or queued player the new list doesn't have goes on the end of it, unranked. before: the list the draft has now; list:
 * the new one (not changed). Returns { draft, players }, both new.
 */
export function movePicks(draft, before, list) {
    const players = [...list];
    const byId = new Map(before.map(p => [p.id, p]));
    const found = finder(players);
    let last = players.reduce((n, p) => Math.max(n, p.id), 0);
    const move = (id) => {
        const p = byId.get(id);
        if (!p) return id;
        const there = found.find(p);
        if (there) return there.id;
        last += 1;
        const added = { ...p, id: last, rank: UNRANKED, tier: '-' };
        players.push(added);
        found.add(added);
        return last;
    };
    const moved = { ...draft };
    ['draftedPlayers', 'myTeam', 'queue'].forEach(f => { if (Array.isArray(draft[f])) moved[f] = draft[f].map(move); });
    return { draft: moved, players };
}

/** On the list only because he was picked or queued: 999 isn't his rank (an uploaded player's id is his rank). */
export const isUnranked = (p) => p.rank === UNRANKED && p.id !== UNRANKED;

/** A list without the players one draft added to it. */
export const rankedOnly = (players) => players.filter(p => !isUnranked(p));
