// Moved from js/mls/legacy.js (lineup/mls.js before 3A) in refactor chunk 3B: IMPORT ALL LEAGUES.
import { endFetchAhead, fetchAhead, getNflState, getSleeperPlayerMap, getSleeperUser, getSleeperUserLeagues, sleeperLeagueSyncUrls } from '../../shared/api/sleeper.js';
import { clearFieldError, showFieldError } from '../../shared/ui/fieldError.js';
import { State } from '../state.js';
import { SYNC_LOST, saveLineupsAnd, saveQuietly } from '../save.js';
import { updatePulsePrompts } from '../init.js';
import { formatNameList, hydrateRankingsForLeague, loadActiveLeagueData, processSleeperData, refreshLeagueDropdown } from './sync.js';
import { getActiveLeague } from '../helpers.js';
import { askAboutRenewals } from './renewalPrompt.js';
import { recordRosterChanges } from '../render/rosterChanges.js';
import { updateRankingsMetaDisplay } from '../rankings/engine.js';
import { KEYS } from '../../shared/storage/keys.js';
import { showToast } from '../../shared/ui/toast.js';
import { endProgress, setProgress, showProgressUnder } from '../../shared/ui/statusFeedback.js';

    // --- IMPORT ALL LEAGUES (by username only) ---
    function importFailed(text, { aboutUser = false, asked = null } = {}) {
        if (!aboutUser || !showFieldError(document.getElementById('sleeperUsername'), text, { asked })) showToast(text, { isError: true });
    }

    // Pulls every league a Sleeper username belongs to for the current NFL season and syncs
    // each one, so the user doesn't have to find and paste in each League ID individually.
    // Reuses processSleeperData() per league (same logic as the single-league sync above) but
    // fetches the user lookup and the ~5MB players list ONCE up front and passes them in via
    // the preloaded param, rather than every league in the loop re-fetching both -- Sleeper's
    // own docs ask callers not to hit the players endpoint more than once a day.
    // quiet: from the start card (improvements U2a), which says how many were added (a miss is still named) and goes on to
    // a lineup: the first league's, not the last one synced.
    // onError: shows why nothing was imported: under the card's field, or by default under this form's (`aboutUser`: it's the
    // username that's wrong; improvements M5), else in a message at the bottom.
    export const importAllSleeperLeagues = async function(btn, { quiet = false, onError = importFailed } = {}) {
        const username = document.getElementById('sleeperUsername')?.value.trim() || "";
        if (!username) {
            onError('Type your Sleeper username first.', { aboutUser: true });
            return;
        }

        clearFieldError(document.getElementById('sleeperUsername'));
        clearFieldError(document.getElementById('sleeperLeagueId')); // not needed here
        // The whole label, icon included: restoring innerText left the button without its icon after an import.
        const origHTML = btn ? btn.innerHTML : "";
        if (btn) { btn.innerText = "Finding your leagues…"; btn.disabled = true; btn.style.opacity = "0.7"; }
        // Material's progress bar under the button (improvements M3): indeterminate while your leagues and the player
        // file load, then a step per league imported.
        const progressBar = showProgressUnder(btn, 'Importing your leagues', null, { unit: 'leagues' });

        try {
            const userId = (await getSleeperUser(username)).user_id;

            // Sleeper's "current" season isn't necessarily the calendar year during the
            // offseason -- league_season (not the more general "season" field) is what
            // Sleeper's own docs describe as the active season for league membership, and
            // it shifts earlier than "season" during the transition into a new year.
            const stateData = await getNflState();
            const season = stateData?.league_season || stateData?.season || String(new Date().getFullYear());

            const leagues = await getSleeperUserLeagues(userId, season);

            if (!leagues || leagues.length === 0) {
                onError(`No ${season} NFL leagues found for that username.`, { aboutUser: true, asked: username });
                return;
            }

            // Every league's requests start now, 6 at a time, as Sync All's do (improvements F26, F41).
            fetchAhead(leagues.flatMap(l => sleeperLeagueSyncUrls({ leagueId: l.league_id, leagueType: l.settings && !l.settings.type ? 'redraft' : undefined })));
            if (btn) btn.innerText = "Loading player data…";
            const playerMap = await getSleeperPlayerMap();
            const preloaded = { userId, playerMap };

            let successCount = 0;
            // Name the misses rather than just counting them, the same way syncAllLeagues does:
            // "3 failed - check console for details" left you to guess which of your leagues
            // didn't make it, and the console isn't somewhere a phone user can look. A league
            // that failed here usually isn't stored at all (it's a first-time import), so it
            // won't show up on the dashboard with a "Last sync failed" row either -- this toast
            // is the only signal there is.
            let failedLeagueNames = [];
            const changed = []; // in leagues you already had
            for (let i = 0; i < leagues.length; i++) {
                if (btn) btn.innerText = `Syncing ${i + 1}/${leagues.length}…`;
                setProgress(progressBar, i, leagues.length);
                const ok = await processSleeperData(username, leagues[i].league_id, null, true, preloaded, true, false, true);
                if (ok) {
                    successCount++;
                    if (ok !== true) changed.push({ leagueId: leagues[i].league_id, leagueName: leagues[i].name || 'My League', ...ok });
                } else failedLeagueNames.push(leagues[i].name || leagues[i].league_id);
            }
            setProgress(progressBar, leagues.length, leagues.length);

            // One write after the loop instead of one per league, with each league's lineup, which its sync computed
            // without saving (improvements F25).
            saveLineupsAnd(['leagues'], { lost: SYNC_LOST });
            recordRosterChanges(changed);
            if (quiet && State.leagues.length) State.activeLeagueId = State.leagues[0].leagueId;
            saveQuietly(KEYS.mls.activeLeague, State.activeLeagueId);

            refreshLeagueDropdown();
            if (State.leagues.length > 0 && !State.activeLeagueId) {
                State.activeLeagueId = State.leagues[0].leagueId;
                saveQuietly(KEYS.mls.activeLeague, State.activeLeagueId);
            }
            // processSleeperData loaded each league's own rankings as it made it active, but
            // leaves the rankings cards to bulk callers: refresh them once for the league that's
            // open now (improvements F4).
            hydrateRankingsForLeague(getActiveLeague());
            updateRankingsMetaDisplay();
            loadActiveLeagueData();
            if (typeof updatePulsePrompts === 'function') updatePulsePrompts();
            // A renewed league met by its new id was noted on last season's, not added (improvements F35, round 3).
            setTimeout(() => askAboutRenewals(), 0);

            const failCount = failedLeagueNames.length;
            const summary = failCount > 0
                ? `Imported ${successCount} of ${leagues.length}. Couldn't reach: ${formatNameList(failedLeagueNames)} — try Import all again.`
                : `Imported ${successCount} league${successCount === 1 ? '' : 's'}!`;
            // A partial import gets the longer window (and with it the dismiss button), matching
            // syncAllLeagues: there are league names in there to read and act on, and the
            // default duration isn't enough to do that.
            if (failCount > 0 || !quiet) showToast(summary, {
                isError: failCount > 0,
                duration: failCount > 0 ? 9000 : undefined
            });

        } catch (err) {
            console.error(err);
            if (err.noSuchUser) onError(err.message, { aboutUser: true, asked: username });
            else onError(`Could not import leagues:\n${err.message}`);
        } finally {
            endFetchAhead();
            endProgress(progressBar);
            if (btn) { btn.innerHTML = origHTML; btn.disabled = false; btn.style.opacity = "1"; }
        }
    };
