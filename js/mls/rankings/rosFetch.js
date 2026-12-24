// Moved from js/mls/legacy.js (lineup/mls.js before 3A) in refactor chunk 3D: SHARED
// MARKET-CONSENSUS FETCH (a comment only; the fetch lives in js/shared/api/market.js) and ROS
// RANKINGS AUTO-FETCH (autoFetchRosRankings).
import { fetchMarketConsensusData } from '../../shared/api/market.js';
import { State } from '../state.js';
import { getActiveLeague } from '../helpers.js';
import { setRankingsCardExpanded } from './engine.js';
import { resolveRankingsTarget, saveRankingsAsSet, assignSetToLeagues, openLeaguePickerDialog, leagueCountText, offerSeasonToOthers, rosUploadIntoSeason, seasonUseNote } from './sets.js';
import { IN_SEASON } from './season.js';
import { loadRosterTab } from '../main.js';
import { showRankingsChange } from './changeSummary.js';
import { showConfirm } from '../../shared/ui/confirm.js';
import { showToast } from '../../shared/ui/toast.js';
    // --- SHARED MARKET-CONSENSUS FETCH ---
    // Moved to js/shared/api/market.js -- fetchMarketConsensusData is now imported at the top of
    // this file. It's still used the same way below (Scout tab's Power Rankings and the
    // ROS Rankings auto-fetch both call it), just no longer defined in this file.

    // The same shape manual ROS uploads use (rank/posRank/flexRank), computed by sorting on
    // marketVal (lower = better) both overall and within each position.
    export function rosRowsFromMarket(parsed) {
        const posCounters = {};
        return [...parsed].sort((a, b) => a.marketVal - b.marketVal).map((p, i) => {
            const posKey = (p.pos || '').toUpperCase();
            posCounters[posKey] = (posCounters[posKey] || 0) + 1;
            return { name: p.name, cleanName: p.cleanName, rank: i + 1, posRank: posCounters[posKey], flexRank: i + 1 };
        });
    }

    // --- ROS RANKINGS AUTO-FETCH ---
    // Reuses the exact same market-consensus fetch already proven for Scout's Power Rankings.
    // This is a deliberately narrower feature than "auto-fetch rankings" in general: ROS
    // (rest-of-season) value maps directly onto what FantasyCalc already provides
    // (a single overall value per player, no week-specific data). Weekly Rankings do NOT get
    // an equivalent auto-fetch -- the real expert-consensus weekly rankings source (FantasyPros)
    // requires a paid/partnership API key, and the free alternatives found either return raw
    // stats/projections rather than a ready-made ranking, or are of uncertain reliability. Rather
    // than guess at an unverified integration, Weekly Rankings stay upload-only for now.
    export const autoFetchRosRankings = async function(btn) {
        if (!btn) return;
        // The button's markup, icon included: restoring only its text dropped the refresh icon after every fetch
        // (S23, round 11).
        const origHTML = btn.innerHTML;
        btn.textContent = "Fetching…";
        btn.style.opacity = "0.7";
        btn.disabled = true;

        try {
            // Shared with the Scout tab's Power Rankings settings -- see updateMarketSetting()
            // and the "ros"-prefixed controls on this tab for where this gets configured.
            const s = State.marketSettings;
            const isTEP = s.tep ? 'true' : 'false';
            let teamCount = (typeof getActiveLeague === 'function' && getActiveLeague()?.settings?.teams) || 12;

            // Into a dynasty league's In-Season slot (improvements S23, round 10): FantasyCalc's redraft values, whatever
            // the shared League Type says, since "this season" is a redraft question.
            const intoSeason = rosUploadIntoSeason();
            const { parsed, formatText } = await fetchMarketConsensusData(s.source, intoSeason ? 'redraft' : s.type, s.qbs, s.ppr, isTEP, teamCount);
            if (parsed.length === 0) throw new Error("No players returned from the market data source.");

            const rosRankings = rosRowsFromMarket(parsed);

            // Same destructive write an .xlsx/.csv upload makes, just reached without a file
            // picker: with a named set selected in the dropdown, this replaces that set's data
            // in place and every league pointed at it follows. Uploads get the preview modal's
            // destination line for this; there's no file to preview here, so the confirm below
            // carries the same information. A new set overwrites nothing, so it saves silently.
            const target = resolveRankingsTarget('ros');
            if (target.mode === 'replace') {
                const leagueNote = target.slot === 'season'
                    ? seasonUseNote(target)
                    // "It is used by 4 leagues, and as In-Season rankings in 2 dynasty leagues." (improvements F10)
                    : target.useNote ? `It is ${target.useNote.charAt(0).toLowerCase()}${target.useNote.slice(1)}`
                    : target.leagueCount === 1 ? 'It is used by 1 league.' : `It is used by ${target.leagueCount} leagues.`;
                const what = target.slot === 'season' ? `your ${IN_SEASON} set` : 'the saved set';
                const confirmed = await showConfirm(
                    `The ${rosRankings.length} players just fetched (${formatText}) will replace ${what} "${target.name}".\n\n${leagueNote} This can't be undone.`,
                    { title: 'Replace saved set?', confirmText: 'Replace Set', danger: true }
                );
                if (!confirmed) {
                    showToast(`Nothing was changed — "${target.name}" is untouched.`);
                    return;
                }
            }

            const savedSetId = saveRankingsAsSet('ros', rosRankings,
                intoSeason ? { name: `FantasyCalc Redraft – ${new Date().toLocaleDateString()}` } : {});
            if (!savedSetId) return; // no room (improvements F40): said by the save, and your old rankings stay
            setRankingsCardExpanded('rosRankingsCard', false);

            showToast(`ROS Rankings pulled: ${rosRankings.length} players (${formatText})`);

            const activeTab = document.querySelector('.tab-content.active');
            if (activeTab && activeTab.id === 'rosterTab') loadRosterTab();
            // A replaced set gets the "What changed" card, as an upload's Replace Set does (owner's
            // choice, improvements S3). A new set has nothing to show.
            showRankingsChange('ros').catch(err => console.warn('What changed summary skipped:', err));

            // Uploads choose leagues in their preview modal; this path has none, so a brand-new
            // set offers the same choice right after saving. A replaced set already carries its
            // leagues with it, so there's nothing to ask.
            const newSet = target.mode === 'new' && State.rankingSets.ros.find(s => s.id === savedSetId);
            if (newSet && intoSeason) {
                btn.innerHTML = origHTML;
                btn.style.opacity = "1";
                btn.disabled = false;
                await offerSeasonToOthers(newSet); // the In-Season slot's own "use it in the others too"
            } else if (newSet && State.leagues.length > 1) {
                // The fetch itself is done -- restore the button now rather than leaving it on
                // "Fetching..." behind the dialog (finally below repeats this harmlessly).
                btn.innerHTML = origHTML;
                btn.style.opacity = "1";
                btn.disabled = false;
                const choice = await openLeaguePickerDialog('ros', newSet, {
                    title: 'Use this set in other leagues?',
                    intro: `"${newSet.name}" is saved for this league. Check any others that should use it too.`,
                    confirmText: 'Apply',
                    cancelText: 'Just This League'
                });
                if (choice && choice.add.length) {
                    assignSetToLeagues('ros', newSet.id, { add: choice.add });
                    showToast(`"${newSet.name}" also applied to ${leagueCountText(choice.add.length)}.`);
                }
            }

        } catch (error) {
            console.error("Error auto-fetching ROS rankings:", error);
            showToast(`Could not auto-fetch ROS rankings.\n\n${error.message}`, { isError: true });
        } finally {
            btn.innerHTML = origHTML;
            btn.style.opacity = "1";
            btn.disabled = false;
        }
    };
