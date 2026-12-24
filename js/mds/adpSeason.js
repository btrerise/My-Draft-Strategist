// Which season's Sleeper ADP to ask for (improvements F38; market.js asks). Pure, for tests/unit/adpSeason.test.mjs.

/** Fewer players with an ADP than this and Sleeper has hardly started on that season (2027 had 245 by December 2026). */
export const ADP_MIN_PLAYERS = 100;

const year = (v) => (/^\d{4}$/.test(String(v ?? '')) ? Number(v) : null);

/**
 * The seasons to try, best first. A synced draft's own season; without one, the season Sleeper is opening leagues for
 * (`league_create_season`: 2027 from December 2026, Benton's choice), then the one being played, in case the new one has
 * no ADP yet. Never a later season than the draft's. draftSeason: Sleeper's draft.season, or null; nflState:
 * /v1/state/nfl's answer, or null when it didn't come (the calendar year then, and the year before).
 */
export function adpSeasons(draftSeason, nflState, now = new Date()) {
    const state = nflState || {};
    const playing = year(state.league_season) || year(state.season);
    const known = [year(state.league_create_season), playing].filter(Boolean);
    const seasons = known.length ? known : [now.getFullYear(), now.getFullYear() - 1];
    const own = year(draftSeason);
    return [...new Set(own ? [own, ...seasons.filter(s => s < own)] : seasons)];
}

/** { player id: ADP } from Sleeper's season rows. It writes 999 for a player nobody drafts, which is no ADP. */
export function sleeperAdpMap(rows, key) {
    const map = {};
    (Array.isArray(rows) ? rows : []).forEach(row => {
        const adp = Number(row && row.stats && row.stats[key]);
        if (row && row.player_id && adp > 0 && adp < 999) map[row.player_id] = adp;
    });
    return map;
}
