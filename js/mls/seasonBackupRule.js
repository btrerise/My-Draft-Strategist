// When the end-of-season backup banner is due, and whether to name Safari in it (js/mls/seasonBackup.js, improvements
// F55). No imports, so the unit tests load it alone.

// The season that just ended ('2026' in January 2027), or null while there's none to back up.
export function endedSeason({ type, week }, now = new Date()) {
    if (now.getMonth() > 2) return null;
    const over = type === 'post' || type === 'off' || (type === 'regular' && Number(week) >= 18);
    return over ? String(now.getFullYear() - 1) : null;
}

// Every browser on an iPhone or iPad calls itself Safari too, and so does Chrome.
export const isSafari = (ua) => /Version\/[\d.]+.*Safari\//.test(ua) && !/Chrome|Chromium|Android/.test(ua);
