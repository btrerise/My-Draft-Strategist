// Which Sleeper player a manual or Draft Strategist hand-off league's typed-in player is (moved from manualInjuries.js in
// improvements S49, which uses it for injuries; S49 also keeps the match, for projections). Pure: no app state, DOM or
// fetches (tests/unit/scoring.test.mjs).
import { normalizeName } from '../../shared/names.js';
import { fantasyPosition } from '../constants.js';
import { isManualLeague } from './manualRecord.js';

// Clean name -> raw Sleeper player entries, built over a player map the caller already has in
// hand (Sync All's force-refreshed one) rather than the session-cached name indexes -- an injury
// check specifically wants today's statuses, not whatever was cached when some earlier feature
// first needed a name lookup.
//
// Values are ARRAYS of candidates, unlike getCleanNameToIdIndex's one id per name (its general
// preference, isPreferredSleeperEntry in players.js, can't know which player a manual entry
// means): manual players carry a position and team the caller can disambiguate with (see
// resolveManualPlayer), and picking a retired namesake here wouldn't just mislabel a row, it
// would report the wrong injury status for somebody's actual starter.
export function buildCleanNameCandidateIndex(playerMap) {
    const FANTASY_POS = ['QB', 'RB', 'WR', 'TE', 'K', 'DEF'];
    const index = {};
    Object.entries(playerMap).forEach(([id, p]) => {
        // fantasyPosition (constants.js): a two-way player (Travis Hunter, listed DB) is a WR (9C).
        if (!p || !p.first_name || !FANTASY_POS.includes(fantasyPosition(p))) return;
        const clean = normalizeName(`${p.first_name} ${p.last_name}`);
        (index[clean] = index[clean] || []).push({ ...p, id });
    });
    return index;
}

// Best guess at which real NFL player a manually-entered roster entry refers to. Returns null
// when nothing matches at all -- manual entries are free text (typos, nicknames, team defenses
// written any number of ways), so "no match" is an expected outcome, not an error, and the
// caller leaves that player's status as it was.
function resolveManualPlayer(p, candidateIndex) {
    const candidates = candidateIndex[p.cleanName];
    if (!candidates || candidates.length === 0) return null;
    if (candidates.length === 1) return candidates[0];

    // Matched before, or picked from Sleeper's list: the same man, so a trade or being cut can't turn him into a
    // namesake (S49).
    const known = p.sid && candidates.find(c => c.id === p.sid);
    if (known) return known;

    // Ordered tiebreakers, most trustworthy first. The manual "team" field defaults to FA and
    // the position dropdown defaults to FLEX, so neither is worth matching on when it is still
    // sitting at that default -- hence the guards.
    const team = p.team && p.team !== "FA" ? p.team : null;
    const pos = p.pos && p.pos !== "FLEX" ? p.pos : null;
    return (team && candidates.find(c => c.team === team))
        || (pos && candidates.find(c => fantasyPosition(c) === pos && c.team))
        // Someone on an NFL team before a teamless namesake of the typed position (Kenneth Walker, RB, not the WR out of
        // the league since 2018): rosters hold active players (S49).
        || candidates.find(c => c.team)
        || (pos && candidates.find(c => fantasyPosition(c) === pos))
        || candidates[0];
}

// Team codes some rankings files use for Sleeper's (as in js/shared/rankings/parse.js).
const TEAM_ALIASES = { JAC: 'JAX', WSH: 'WAS' };

// The Sleeper player a manual roster entry means, as { id, ...his entry }, or null. A team defense goes by its team code
// (JAC and WSH too), then by its name ("Buffalo Bills" typed with no team).
export function sleeperEntryFor(rp, candidateIndex, playerMap) {
    if (rp.pos !== 'DEF') return resolveManualPlayer(rp, candidateIndex);
    const code = TEAM_ALIASES[rp.team] || rp.team;
    const def = code ? playerMap[code] : null;
    if (def && def.position === 'DEF') return { ...def, team: def.team || code, id: code };
    return (candidateIndex[rp.cleanName] || []).find(c => c.position === 'DEF') || null;
}

// --- MATCHED TO SLEEPER (improvements S49) ---
// A manual player's own id is made up ('p_...'), so Sleeper's projections couldn't be looked up for him and he showed a
// dash. His Sleeper id is kept beside it as sid: null when no Sleeper player has his name (he keeps the dash), missing
// until he's been looked up. His own id stays, since locks, marks and saved lineups are kept by it.

/** The id Sleeper's data knows a league's player by: a manual player's match, else his own. */
export function sleeperIdOf(id, league) {
    if (!String(id).startsWith('p_')) return id;
    const p = league && (league.roster || []).find(x => x.id === id);
    return (p && p.sid) || id;
}

export const hasManualPlayers = (l) => isManualLeague(l) && (l.roster || []).length > 0;

// His team and position as Sleeper has them, so a trade or a wrong pick on the Add Player form doesn't cost him his
// kickoff, points or slot. A typed position Sleeper also lists him at stays (a QB who can play TE). True when one changed.
function fillFromSleeper(rp, match) {
    const team = match.team || 'FA';
    const listed = Array.isArray(match.fantasy_positions) ? match.fantasy_positions : [];
    const pos = listed.includes(rp.pos) ? rp.pos : fantasyPosition(match) || rp.pos;
    if (rp.team === team && rp.pos === pos) return false;
    Object.assign(rp, { team, pos });
    return true;
}

/** Looks up every manual league's players by name and fills in their team and position. Returns the leagues that changed. */
export function matchManualPlayers(leagues, playerMap) {
    const manual = (leagues || []).filter(hasManualPlayers);
    if (!manual.length || !playerMap) return [];
    const candidateIndex = buildCleanNameCandidateIndex(playerMap);
    return manual.filter(l => {
        let changed = false;
        l.roster.forEach(rp => {
            const match = sleeperEntryFor(rp, candidateIndex, playerMap);
            const sid = match ? match.id : null;
            if ((rp.sid || null) !== sid) changed = true;
            rp.sid = sid;
            if (match && fillFromSleeper(rp, match)) changed = true;
        });
        return changed;
    });
}
