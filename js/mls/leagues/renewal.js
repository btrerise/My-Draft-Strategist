// --- RENEWED LEAGUES (improvements F35, round 2) ---
// When a commissioner renews a Sleeper league for the next season, Sleeper makes a new league with a new id whose
// previous_league_id is the old one. The app kept syncing the old id, so a dynasty league's traded picks and
// offseason rosters stopped changing, and Import All for the new season added each renewed league as a second copy.
// The sync now notices the renewal (league.renewal: { id, season, name }) and, once you say yes in the window
// renewalPrompt.js shows after a sync, the saved league moves to the new id and keeps everything that's yours on it
// (rankings sets, $ Paid, League style, its place in your list), the way a re-sync does. Last season's weeks stay on
// the Scoreboard, in its year menu, read from the old id (leagues/pastSeasons.js, S63).

// A renewal as kept on the saved league: the new league's id, season and name (Sleeper's league object).
export function renewalFrom(id, leagueData) {
    return { id: String(id), season: Number(leagueData && leagueData.season) || null, name: (leagueData && leagueData.name) || '' };
}
export function noteRenewal(league, id, leagueData) {
    if (league) league.renewal = renewalFrom(id, leagueData);
}
// The saved leagues with a renewal waiting for your answer, in your list's order. One already saved under its new id
// (added by hand beside the old one) isn't offered: there'd be nothing to move it to.
export function pendingRenewals(leagues) {
    const ids = new Set((leagues || []).map(l => l.leagueId));
    return (leagues || []).filter(l => l && l.renewal && l.renewal.id && !ids.has(l.renewal.id));
}

// How long the next season's league list is reused before Sleeper is asked again: Sync All asks once for all your
// leagues, not once per league.
const NEXT_SEASON_TTL_MS = 10 * 60 * 1000;
const _nextSeason = new Map(); // `${userId}|${season}` -> { at, promise }

// The id of the league renewed from leagueId, from the next season's leagues (Sleeper's user/<id>/leagues/nfl/<season>
// answer), or null.
export function renewedLeagueId(leagueId, nextSeasonLeagues) {
    const id = String(leagueId || '');
    if (!id || !Array.isArray(nextSeasonLeagues)) return null;
    const hit = nextSeasonLeagues.find(l => l && l.league_id && String(l.previous_league_id || '') === id);
    return hit ? String(hit.league_id) : null;
}

// Only a finished league can be renewed (Sleeper offers Renew once the season is complete), so only then is the next
// season's list worth asking for.
export const mayBeRenewed = (leagueData) => !!leagueData && leagueData.status === 'complete' && Number(leagueData.season) > 0;

// The next season's leagues for a user, asked once per NEXT_SEASON_TTL_MS. fetchLeagues(userId, season) -> array.
// A failed request answers null (the league just syncs as before) and isn't kept.
export function nextSeasonLeagues(userId, season, fetchLeagues, now = Date.now()) {
    const key = `${userId}|${season}`;
    const hit = _nextSeason.get(key);
    if (hit && now - hit.at < NEXT_SEASON_TTL_MS) return hit.promise;
    const promise = Promise.resolve().then(() => fetchLeagues(userId, season)).then(
        list => { if (Array.isArray(list)) return list; _nextSeason.delete(key); return null; },
        () => { _nextSeason.delete(key); return null; });
    _nextSeason.set(key, { at: now, promise });
    return promise;
}
// What each league's last sync this visit learned: 'none' (no new season), 'waiting' (renewed, to ask you), 'saved' (its new
// season is already in your list) or 'unknown' (Sleeper didn't answer). For Optimize's Sync (render/lineup.js, F79).
const _newSeason = new Map();
export const noteNewSeasonAnswer = (leagueId, answer) => { _newSeason.set(leagueId, answer); };
export const newSeasonAnswer = (leagueId) => _newSeason.get(leagueId) || 'unknown';
export function clearNextSeasonCache() { _nextSeason.clear(); }

// Moves the saved league oldId to newId in place: the league object keeps its settings and its place in the list,
// the active league follows it, and so do the Dashboard's folded cards. Week-by-week lineup state is last season's:
// the in-memory lineup maps drop it (the next lineup save writes them without it), and the rest (auto-subs, Bye
// Crunch, Best Available dismissals) is left under the old id. state: State ({ leagues, activeLeagueId, maps });
// storage: localStorage's
// getItem/setItem; keys: KEYS.mls. Returns true when a league moved. Does nothing when newId is already saved (then
// the old copy stays for you to remove).
const LINEUP_MAPS = ['manualStartersMap', 'manualBenchMap', 'lockedPlayersMap', 'dontStartMap', 'autoLockOverridesMap',
    'lineupUndoStackMap', 'lineupRedoStackMap'];
export function moveLeagueId(state, oldId, newId, { storage = null, keys = null } = {}) {
    if (!state || !oldId || !newId || oldId === newId) return false;
    const leagues = state.leagues || [];
    if (leagues.some(l => l.leagueId === newId)) return false;
    const league = leagues.find(l => l.leagueId === oldId);
    if (!league) return false;
    league.leagueId = newId;
    league.renewedFrom = oldId;
    delete league.renewal;
    LINEUP_MAPS.forEach(k => { if (state[k] && typeof state[k] === 'object') delete state[k][oldId]; });
    if (state.activeLeagueId === oldId) {
        state.activeLeagueId = newId;
        if (storage && keys) storage.setItem(keys.activeLeague, newId);
    }
    if (storage && keys) {
        try {
            const folds = JSON.parse(storage.getItem(keys.leagueCardsCollapsed) || 'null');
            const swap = (ids) => Array.isArray(ids) ? ids.map(id => (id === oldId ? newId : id)) : ids;
            if (Array.isArray(folds)) storage.setItem(keys.leagueCardsCollapsed, JSON.stringify(swap(folds)));
            else if (folds && typeof folds === 'object') {
                storage.setItem(keys.leagueCardsCollapsed, JSON.stringify({ ...folds, folded: swap(folds.folded), open: swap(folds.open) }));
            }
        } catch (e) { /* a broken folds entry just isn't carried over */ }
        storage.setItem(keys.leagues, JSON.stringify(leagues));
    }
    return true;
}
