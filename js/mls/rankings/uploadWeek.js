// Which week a Weekly rankings upload is for (improvements U3a). The app doesn't ask, so it goes by the day: an NFL week
// runs from the Tuesday before its first game. Pure: no State, no page.
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

// Tuesday 12:00 UTC (early morning in the US, Monday night's game over) before the week's first game, or null.
function weekStart(gameTimes) {
    const times = Object.values(gameTimes || {}).map(t => Date.parse(t)).filter(Number.isFinite);
    if (!times.length) return null;
    const first = new Date(Math.min(...times));
    const back = (first.getUTCDay() + 5) % 7; // days since Tuesday
    return Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), first.getUTCDate() - back, 12);
}

/**
 * The week an upload from before this week is for, or null when it's this week's, or can't be told (no date, no schedule).
 * upload: { updatedAt, setName } (getLeagueRankings). A set named for this week ("Week 16") uploaded on Monday counts as
 * this week's; one named for an earlier week gives that week.
 */
export function earlierUploadWeek({ updatedAt, setName }, week, gameTimes) {
    const at = Number(updatedAt);
    const start = weekStart(gameTimes);
    if (!at || !week || start === null || at >= start) return null;
    const named = Number((String(setName || '').match(/\b(?:week|wk)\s*(\d{1,2})\b/i) || [])[1]) || null;
    if (named === week) return null;
    if (named && named < week) return named;
    const byDate = week - Math.ceil((start - at) / WEEK_MS);
    return byDate >= 1 ? byDate : null;
}
