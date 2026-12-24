// Sleeper's auto-subs, named by you (improvements F32). When a starter is inactive, Sleeper's app moves the sub his
// manager named into the lineup and counts him, but Sleeper's public matchups don't: hours after the games, `starters`
// still lists the inactive starter on 0 and `points` leaves the sub out (the owner's week 12, 2026: Brock Bowers on 0.0,
// T.J. Hockenson's 15.8 on the bench, so 148.6 against 159.78 where Sleeper's app had 164.4, a win). Nothing public names
// a manager's sub either (Sleeper's GraphQL answers "Unauthorized"), so you name yours in the Lineup tab's player sheet,
// and the Scoreboard counts him once his starter is out. Opponents' subs can't be known.
//
// Only in a league with auto-subs on (`settings.max_subs` > 0, saved at sync as league.maxSubs), never Best Ball.
import { KEYS } from '../../shared/storage/keys.js';
import { SLEEPER_SLOT_POSITIONS } from './playerRecap.js';

export const allowsAutoSubs = (league) => !!league && Number(league.maxSubs) > 0;

// Can a player at `pos` fill Sleeper slot `slot` (QB, FLEX, SUPER_FLEX...)?
export const fitsSlot = (slot, pos) => !!pos && (SLEEPER_SLOT_POSITIONS[slot] || [slot]).includes(pos);

// Injury designations that rule a player out of the game (helpers.js getShortInjuryStatus's short forms). Doubtful and
// Questionable don't: he may play.
const RULED_OUT = ['OUT', 'IR', 'PUP', 'SUS', 'NFI', 'DNR'];

// Did he play? Sleeper's week stats have an entry with gms_active (or gp) for a player who was active, and none for one
// who wasn't (Bowers, week 12).
const played = (s) => !!s && (Number(s.gms_active) > 0 || Number(s.gp) > 0);

// A starter's state for his auto-sub: 'out' (the sub counts), 'played' (he played: the sub doesn't), or 'pending' (not
// known yet). injury: the short designation (or null); gameState: 'pre' | 'in' | 'post' | null; stats: his week stats
// entry (or undefined); statsLoaded: the week's stats loaded at all.
export function starterStatus({ injury = null, gameState = null, stats, statsLoaded = false } = {}) {
    if (statsLoaded && played(stats)) return 'played';
    if (gameState === 'post' && statsLoaded) return 'out';
    if (RULED_OUT.includes(injury)) return 'out';
    return 'pending';
}

const round2 = (n) => Math.round(n * 100) / 100;

// Your matchup entry with the auto-subs you named that count: each sub takes his starter's place in `starters`, and
// `points` gains the difference. entry: Sleeper's { starters, players, players_points, points, custom_points }; picks:
// { starterId: subId }; slots: the league's starting slots in order (or null: not checked); posOf(id): fantasy
// position; statusOf(starterId): starterStatus's answer; max: the league's subs per week.
// A pick is skipped when Sleeper has already made the swap (the sub is a starter, or the starter isn't), when the sub
// isn't on the team or doesn't fit the slot, or beyond max. A commissioner's custom_points stands as it is.
// Returns { entry, applied: [{ starter, sub, slot }], pending: [{ starter, sub }] }.
export function applyAutoSubs(entry, picks, { slots = null, posOf = () => null, statusOf = () => 'pending', max = Infinity } = {}) {
    const result = { entry, applied: [], pending: [] };
    if (!entry || !picks || !Array.isArray(entry.starters)) return result;
    const starters = [...entry.starters];
    const players = new Set(entry.players || []);
    const pts = entry.players_points || {};
    const ptsOf = (id) => (typeof pts[id] === 'number' ? pts[id] : 0);
    let delta = 0;
    Object.entries(picks).forEach(([starter, sub]) => {
        const i = starters.indexOf(starter);
        if (!sub || i < 0 || starters.includes(sub) || !players.has(sub)) return;
        const slot = Array.isArray(slots) && slots.length === starters.length ? slots[i] : null;
        if (slot && !fitsSlot(slot, posOf(sub))) return;
        if (result.applied.length + result.pending.length >= max) return;
        const status = statusOf(starter);
        if (status === 'played') return;
        if (status !== 'out') { result.pending.push({ starter, sub }); return; }
        starters[i] = sub;
        delta += ptsOf(sub) - ptsOf(starter);
        result.applied.push({ starter, sub, slot });
    });
    if (!result.applied.length) return result;
    result.entry = {
        ...entry, starters,
        starters_points: starters.map(ptsOf),
        points: round2((Number(entry.points) || 0) + delta),
    };
    return result;
}

// --- Saved picks: { leagueId: { 'season-week': { starterId: subId } } }, this season's weeks only ---
const weekTag = (season, week) => `${season}-${week}`;
function readAll() {
    try {
        const v = JSON.parse(localStorage.getItem(KEYS.mls.autoSubs) || '{}');
        return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
    } catch (e) { return {}; }
}

// The picks for one league and week: { starterId: subId } (empty when none).
export function autoSubsFor(leagueId, season, week) {
    const l = readAll()[leagueId];
    const w = l && l[weekTag(season, week)];
    return w && typeof w === 'object' ? { ...w } : {};
}

// Names (subId) or clears (null) a starter's sub for that week. Weeks of other seasons are dropped as it saves. Returns null, or
// the error when the pick wasn't saved.
export function setAutoSub(leagueId, season, week, starterId, subId) {
    const all = readAll();
    const prefix = `${season}-`;
    Object.keys(all).forEach(lid => {
        const weeks = all[lid] && typeof all[lid] === 'object' ? all[lid] : {};
        Object.keys(weeks).forEach(k => { if (!k.startsWith(prefix)) delete weeks[k]; });
        if (Object.keys(weeks).length) all[lid] = weeks; else delete all[lid];
    });
    const tag = weekTag(season, week);
    const weeks = all[leagueId] || {};
    const picks = weeks[tag] || {};
    if (subId) {
        // One sub per player: naming him for this starter takes him off any other.
        Object.keys(picks).forEach(k => { if (picks[k] === String(subId)) delete picks[k]; });
        picks[String(starterId)] = String(subId);
    } else delete picks[String(starterId)];
    if (Object.keys(picks).length) weeks[tag] = picks; else delete weeks[tag];
    if (Object.keys(weeks).length) all[leagueId] = weeks; else delete all[leagueId];
    try {
        if (Object.keys(all).length) localStorage.setItem(KEYS.mls.autoSubs, JSON.stringify(all));
        else localStorage.removeItem(KEYS.mls.autoSubs);
        return null;
    } catch (e) { return e; }
}
