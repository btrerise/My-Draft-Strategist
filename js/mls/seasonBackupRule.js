// When the end-of-season backup banner is due, and whether to name Safari in it (js/mls/seasonBackup.js, improvements
// F55). No imports, so the unit tests load it alone.

/**
 * The season that's over for you ('2026', through March 2027), or null.
 * type / week: Sleeper's season_type and week; leagues: [{ thisSeason, done }], one per league. done: true once you can't
 * win its title any more, false while you can, null when that isn't known.
 */
export function endedSeason({ type, week, leagues }, now = new Date()) {
    const month = now.getMonth() + 1;
    if (!leagues.length || (month > 3 && month < 9)) return null;
    const season = String(month <= 3 ? now.getFullYear() - 1 : now.getFullYear());
    // After week 18 no league has anything left to play.
    if (type === 'post' || type === 'off') return month <= 3 ? season : null;
    if (type !== 'regular' || !(Number(week) >= 1)) return null;
    // Leagues left over from earlier years say nothing about this one.
    const playing = leagues.filter(l => l.thisSeason);
    return playing.length && playing.every(l => l.done === true) ? season : null;
}

// Every browser on an iPhone or iPad calls itself Safari too, and so does Chrome.
export const isSafari = (ua) => /Version\/[\d.]+.*Safari\//.test(ua) && !/Chrome|Chromium|Android/.test(ua);
