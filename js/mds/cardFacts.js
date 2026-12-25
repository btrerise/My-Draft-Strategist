// What a player's card in Draft Strategist works out from the loaded data (improvements U3c, js/mds/playerCard.js): pure,
// so tests/unit/cardFacts.test.mjs can load it in Node.

/**
 * The season before the one being drafted. February on, drafts are for the season that starts that year; in January the
 * old one is still ending.
 */
export function lastSeason(now = new Date()) {
    return now.getFullYear() - (now.getMonth() >= 1 ? 1 : 2);
}

/** The points last season is shown in: those of the ADP format you loaded, else PPR. key: Sleeper's stat. */
export function scoringOf(adpMeta) {
    const format = String((adpMeta && adpMeta.format) || '');
    if (/half/i.test(format)) return { key: 'pts_half_ppr', label: 'Half PPR' };
    if (/standard/i.test(format)) return { key: 'pts_std', label: 'Standard' };
    return { key: 'pts_ppr', label: 'PPR' };
}

/**
 * His market tile and where it's from, or null without a market value. adpFrom: who a fetched value came from (js/mds/market.js); it's an
 * ADP, compared with your rank. Any other value, from your own file or pasted, can be anything (an auction price), so it's
 * shown as it is.
 */
export function adpInfo({ adp, adpFrom, rank }) {
    const value = String(adp ?? '').trim();
    if (!value || value === '-') return null;
    if (!Object.hasOwn(ADP_SOURCES, adpFrom || '') || !/^\d+(\.\d+)?$/.test(value)) return { tile: { value, label: 'Market' }, credit: '' };
    const gap = Math.round(Number(value) - rank);
    const note = Number(rank) === 999 ? '' : gap > 0 ? `Goes ${gap} later` : gap < 0 ? `Goes ${-gap} earlier` : 'Same as your rank';
    return { tile: { value, label: 'ADP', note }, credit: `ADP: ${ADP_SOURCES[adpFrom]}.` };
}
const ADP_SOURCES = { ffc: 'Fantasy Football Calculator', sleeper: 'Sleeper' };

/** The overall pick on the clock: Sleeper's own count when a draft is synced, which has its unranked kickers and defenses too. */
export function pickOnClock(draft) {
    const synced = (draft && draft.rawDraftPicks && draft.rawDraftPicks.length) || 0;
    return (synced || ((draft && draft.draftedPlayers) || []).length) + 1;
}

/** Whether Sleeper's picks fill every round. */
export function picksAreFull(settings, picks) {
    const { teams, rounds } = settings || {};
    return teams > 0 && rounds > 0 && (picks || []).length >= teams * rounds;
}

/**
 * Whether a synced draft is over, so no pick is on the clock (improvements Q2a). Live Sync and Sync save `complete` from
 * Sleeper's own status and rounds (draft.settings.rounds changes with your roster slots); a draft synced before that goes
 * by its picks. Never a manual draft: its rounds may just be the 15 it started with.
 */
export function isDraftOver(draft) {
    return !!draft && (draft.complete ?? picksAreFull(draft.settings, draft.rawDraftPicks));
}

/** Not one started here, whose id is manual_… or draft_default. */
export const isSleeperDraft = (draft) => !/^(manual|draft)_/.test(draft.draftId);

/** Overall pick 28 of a 12-team draft: "3.04". */
export function pickText(pick, teams) {
    const round = Math.ceil(pick / teams);
    return `${round}.${String(pick - (round - 1) * teams).padStart(2, '0')}`;
}
