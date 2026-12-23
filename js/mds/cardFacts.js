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
 * His market tile and where it's from, or null without a market value. A value fetched after your rankings loaded is an
 * ADP, compared with your rank. One from your own file can be anything (an auction price), so it's shown as it is.
 */
export function adpInfo(p, adpMeta, rankingsMeta) {
    const value = String(p.adp ?? '').trim();
    if (!value || value === '-') return null;
    const fetched = adpMeta && (adpMeta.updatedAt || 0) >= ((rankingsMeta && rankingsMeta.updatedAt) || 0);
    if (!fetched || !/^\d+(\.\d+)?$/.test(value)) return { tile: { value, label: 'Market', note: 'From your file' }, credit: '' };
    const gap = Math.round(Number(value) - p.rank);
    const note = Number(p.rank) === 999 ? '' : gap > 0 ? `Goes ${gap} later` : gap < 0 ? `Goes ${-gap} earlier` : 'Same as your rank';
    const source = /^sleeper/i.test(adpMeta.format) ? 'Sleeper' : 'Fantasy Football Calculator';
    return { tile: { value, label: 'ADP', note }, credit: `ADP: ${source}.` };
}

/** Overall pick 28 of a 12-team draft: "3.04". */
export function pickText(pick, teams) {
    const round = Math.ceil(pick / teams);
    return `${round}.${String(pick - (round - 1) * teams).padStart(2, '0')}`;
}
