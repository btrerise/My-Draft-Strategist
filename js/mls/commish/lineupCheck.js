// The weekly lineup check's rules (improvements S70), with no page and no fetching: tests/unit/lineupCheck.test.mjs.
// A starter is worth a look when his slot is empty ('0' in Sleeper's starters), his team was on bye, or he was inactive (no
// gms_active in the week's stats). Sleeper's data can't say why, or when he was ruled out, so the page never says penalty.
//
// AUTO-SUBS. In a league that has them, an inactive starter may have been covered, and nothing public says so (F32). Those
// are marked `sub`: they go in "Check in Sleeper", out of the counts and the post (Benton's choice).
// BYES go by the team a player is on today; one who was active that week is never on bye, whatever his team now says.
import { slotLabel } from '../week/playerRecap.js';

// Did he play? The week's active players as a Set of ids, or null when the stats didn't load or are empty (no games yet).
export function activeIds(stats) {
    const ids = Object.keys(stats || {}).filter(id => Number(stats[id]?.gms_active) > 0 || Number(stats[id]?.gp) > 0);
    return ids.length ? new Set(ids) : null;
}

// One league's week: [{ key, rosterId, slot, id (null: an empty slot), kind: 'empty' | 'bye' | 'inactive', sub }].
// entries: Sleeper's matchups; onBye(id); active: activeIds' answer; over: the week's games are over (before that,
// nobody is called inactive). A team with no game that week (out of the playoffs, on a bye round, before the league's
// first game) is skipped, except in a guillotine league, where nobody has an opponent and a team that's out has no players.
export function weekIssues({ week, entries, slots, autoSubs = false, guillotine = false, onBye = () => false, active = null, over = true }) {
    const issues = [];
    (entries || []).forEach(e => {
        if (guillotine ? !(e.players || []).length : e.matchup_id == null) return;
        (e.starters || []).forEach((raw, i) => {
            const id = raw == null || String(raw) === '0' || raw === '' ? null : String(raw);
            const kind = !id ? 'empty' : active?.has(id) ? null : onBye(id) ? 'bye' : over && active ? 'inactive' : null;
            if (!kind) return;
            issues.push({ key: `${week}-${e.roster_id}-${id || `slot${i}`}`, rosterId: e.roster_id, slot: slots?.[i] || '', id, kind, sub: kind === 'inactive' && autoSubs });
        });
    });
    return issues;
}

export const slotName = (slot) => slotLabel(slot) || '';
// In the post, which league mates read without the app's short labels beside a lineup.
const POST_SLOTS = { REC_FLEX: 'WR/TE', WRRB_FLEX: 'WR/RB', SUPER_FLEX: 'superflex' };
const postSlot = (slot) => POST_SLOTS[slot] || slotName(slot);

// The weeks a season count covers: finished ones before the playoffs (Benton's choice: teams that are out stop setting lineups).
export function countedWeeks(finished, playoffStart) {
    const last = Math.min(finished, Number(playoffStart) > 0 ? playoffStart - 1 : finished);
    return Array.from({ length: Math.max(0, last) }, (_, i) => i + 1);
}

// The post for a league's chat. issues: that week's, without the dismissed and the `sub` ones. teamName(rosterId); player(id): { name, pos }.
export function postText({ week, over, issues, teamName, player }) {
    const teams = new Map();
    issues.forEach(x => teams.set(x.rosterId, [...(teams.get(x.rosterId) || []), x]));
    const lines = [...teams].map(([rosterId, list]) => {
        const parts = [];
        const empty = new Map();
        list.filter(x => x.kind === 'empty').forEach(x => empty.set(postSlot(x.slot), (empty.get(postSlot(x.slot)) || 0) + 1));
        empty.forEach((n, slot) => parts.push(n > 1 ? `${n} empty ${slot} slots` : `empty ${slot} slot`));
        list.filter(x => x.kind !== 'empty').forEach(x => {
            const p = player(x.id);
            parts.push(`${p.name}${p.pos ? ` (${p.pos})` : ''} ${x.kind === 'bye' ? 'on bye' : 'inactive'}`);
        });
        return `${String(teamName(rosterId)).trim()}: ${parts.join(', ').replace(/ {2,}/g, ' ')}`;
    });
    return [over ? `Week ${week} lineup check, worth a look:` : `Week ${week} lineups that still need a look:`, ...lines].join('\n\n');
}
