// Giving a draft another list of rankings and keeping its picks (from sendDevice.js, improvements S69; shared since S74).
// Pure, for tests/unit/sendDevice.test.mjs and rookieDrafts.test.mjs.
import { normalizeName } from '../shared/names.js';

const UNRANKED = 999; // as Live Sync marks a pick the rankings don't have (sleeperSync.js)

const sleeperIdOf = (p) => (p.sleeperId && !String(p.sleeperId).startsWith('custom_') ? String(p.sleeperId) : '');
const nameOf = (p) => `${normalizeName(p.name)}|${p.posGroup}`;

// Finds a player in a list: by Sleeper ID, else by name when either side has no ID (a list uploaded offline has none).
function finder(players) {
    const byId = new Map();
    const byName = new Map();
    const add = (p) => {
        if (sleeperIdOf(p)) byId.set(sleeperIdOf(p), p);
        if (!byName.has(nameOf(p))) byName.set(nameOf(p), p);
    };
    players.forEach(add);
    const find = (p) => {
        const named = byName.get(nameOf(p));
        return byId.get(sleeperIdOf(p)) || (named && !(sleeperIdOf(p) && sleeperIdOf(named)) ? named : null);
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

/** A list without the picks one draft added to it (an uploaded player's id is his rank). */
export const rankedOnly = (players) => players.filter(p => !(p.rank === UNRANKED && p.id !== UNRANKED));
