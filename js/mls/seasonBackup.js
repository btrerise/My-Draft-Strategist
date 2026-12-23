// The Dashboard's "Season's over. Save a backup?" banner (improvements F55): from the end of the title round (Sleeper's
// week 18) through March, until you export a backup or tap ✕, once a season. Not shown while the browser has agreed to
// keep the site's data, since then only you can clear it.
import { KEYS } from '../shared/storage/keys.js';
import { keepStorage } from '../shared/storage/keepStorage.js';
import { State } from './state.js';
import { saveQuietly } from './save.js';
import { endedSeason, isSafari } from './seasonBackupRule.js';

const current = () => endedSeason({ type: State.currentSeasonType, week: State.currentNflWeek });
const answered = (season) => { try { return localStorage.getItem(KEYS.mls.seasonBackup) === season; } catch (e) { return true; } };

export async function updateSeasonBackup() {
    const banner = document.getElementById('seasonBackupBanner');
    if (!banner) return;
    const due = () => { const season = current(); return !!season && State.leagues.length > 0 && !answered(season); };
    // Asked again after the wait: a tap on ✕ or an export may have come first.
    const show = due() && !await keepStorage() && due();
    if (show) document.getElementById('seasonBackupBrowser').textContent = isSafari(navigator.userAgent) ? 'Safari' : 'Your browser';
    banner.hidden = !show;
}

// ✕, or a backup exported from here or Settings.
export function answerSeasonBackup() {
    const season = current();
    if (season) saveQuietly(KEYS.mls.seasonBackup, season);
    const banner = document.getElementById('seasonBackupBanner');
    if (banner) banner.hidden = true;
}
