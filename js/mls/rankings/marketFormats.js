// Which FantasyCalc lists a set of leagues needs (improvements U2a). Pure: no DOM, no State.

const PPR_WORDS = { '1': 'PPR', '0.5': 'Half-PPR', '0': 'Standard' };

/** "Dynasty Superflex PPR TEP" */
export function formatLabel({ type, qbs, ppr, tep }) {
    return [type === 'dynasty' ? 'Dynasty' : 'Redraft', qbs === '2' ? 'Superflex' : '1QB', PPR_WORDS[ppr] || 'PPR', tep ? 'TEP' : ''].filter(Boolean).join(' ');
}

/**
 * leagues: [{ id, teams, type, qbs, ppr, tep }] (leagueMarketFormat's fields; missing ones read as redraft, 1QB, PPR).
 * Returns one group per format, { type, qbs, ppr, tep, teams, label, main: [ids], season: [ids] }: `main` are the leagues
 * that play it, `season` the dynasty ones that take it as their In-Season rankings (the same format, redraft). League size
 * doesn't split a group, since it barely moves the order (within 15 places, 8 teams against 12): the most common size is asked for.
 */
export function groupByFormat(leagues) {
    const groups = new Map();
    const add = (league, type, use) => {
        const f = { type, qbs: league.qbs || '1', ppr: league.ppr || '1', tep: !!league.tep };
        const label = formatLabel(f);
        if (!groups.has(label)) groups.set(label, { ...f, label, main: [], season: [], sizes: [] });
        const g = groups.get(label);
        g[use].push(league.id);
        g.sizes.push(Number(league.teams) || 12);
    };
    leagues.forEach(l => {
        const dynasty = l.type === 'dynasty';
        add(l, dynasty ? 'dynasty' : 'redraft', 'main');
        if (dynasty) add(l, 'redraft', 'season');
    });
    return [...groups.values()].map(({ sizes, ...g }) => {
        const count = (n) => sizes.filter(s => s === n).length;
        return { ...g, teams: sizes.reduce((best, n) => (count(n) > count(best) ? n : best), sizes[0]) };
    });
}

/** The card's words for the leagues filled: "for your league's format: Redraft 1QB PPR." / "matched to each league: 2 redraft, 1 dynasty." */
export function filledText(formats) {
    if (formats.length === 1) return `for your league's format: ${formatLabel(formats[0])}.`;
    const dynasty = formats.filter(f => f.type === 'dynasty').length;
    const parts = [[formats.length - dynasty, 'redraft'], [dynasty, 'dynasty']].filter(([n]) => n > 0).map(([n, word]) => `${n} ${word}`);
    return `matched to each league: ${parts.join(', ')}.`;
}
