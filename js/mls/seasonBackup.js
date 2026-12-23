// The Dashboard's "Done for the season? Save a backup." banner (improvements F55): as soon as no league's title is yours to
// win any more (owner's choice: people knocked out early may not come back after the finals), through March, until you
// export a backup or tap ✕, once a season. Not shown while the browser has agreed to keep the site's data.
import { KEYS } from '../shared/storage/keys.js';
import { keepStorage } from '../shared/storage/keepStorage.js';
import { State } from './state.js';
import { saveQuietly } from './save.js';
import { isManualLeague } from './leagues/manualRecord.js';
import { PLAYOFF_EVENT, titleOutOfReach } from './week/playoffBrackets.js';
import { leagueSeason } from '../shared/titles.js';
import { endedSeason, isSafari } from './seasonBackupRule.js';

const LAST_WEEK = 18;
// A league with no playoffs (manual, guillotine, total points) goes on to the last week.
const done = (l, week, shownWeek) => (isManualLeague(l) || l.playoffStart === 0 ? week >= LAST_WEEK : titleOutOfReach(l, week, shownWeek ?? week));
const current = () => endedSeason({
    type: State.currentSeasonType,
    week: State.currentNflWeek,
    leagues: State.leagues.map(l => ({
        thisSeason: isManualLeague(l) || !State.currentNflSeason || leagueSeason(l) >= Number(State.currentNflSeason),
        done: done(l, State.currentNflWeek, State.recapNflWeek),
    })),
});
// ✕ or an export this visit, kept here too: storage can be full (F40), or the season not known yet.
let answeredNow = false;
const answered = (season) => { try { return localStorage.getItem(KEYS.mls.seasonBackup) === season; } catch (e) { return true; } };

export async function updateSeasonBackup() {
    const banner = document.getElementById('seasonBackupBanner');
    if (!banner) return;
    if (answeredNow) return answerSeasonBackup();
    const due = () => { const season = current(); return !!season && !answered(season); };
    // Asked again after the wait: a tap on ✕ or an export may have come first.
    const show = due() && !await keepStorage() && due();
    if (show) document.getElementById('seasonBackupBrowser').textContent = isSafari(navigator.userAgent) ? 'Safari' : 'Your browser';
    banner.hidden = !show;
}

// ✕, or a backup exported from here or Settings.
export function answerSeasonBackup() {
    answeredNow = true;
    const season = current();
    if (season && !answered(season)) saveQuietly(KEYS.mls.seasonBackup, season);
    const banner = document.getElementById('seasonBackupBanner');
    if (banner) banner.hidden = true;
}

// The brackets load after the Dashboard draws.
if (typeof document !== 'undefined') document.addEventListener(PLAYOFF_EVENT, updateSeasonBackup);
