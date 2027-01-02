// Entry point of the Lineup Strategist page (<script type="module"> in lineup/index.html), added
// in refactor chunk 3A when lineup/mls.js became the js/mls/ module graph.
//
// The imports below are in the order the code sat in mls.js (they were legacy.js's import list
// until 3F deleted legacy.js), so the load-time code (State, event listeners) runs in the original
// order. Imports that name nothing are there only to keep that order. migrateKeys.js (6B) comes
// first: it renames old storage keys, so it has to run before anything reads storage.
import './migrateKeys.js';
import '../shared/api/sleeper.js';
import '../shared/api/sleeperStats.js';
import './sim/stats.js';
import './constants.js';
import { State, redoLineupChange, undoLineupChange, updateLineupSetting } from './state.js';
import { getActiveLeague } from './helpers.js';
import { navigateFromDrawer, rememberScoreboardSpot, showTab, toggleDrawer, updateDrawerActiveState } from './nav.js';
import { focusBadgeLegend, focusGuideSection, openBadgeLegendSheet } from './legend.js';
import { answerSeasonBackup } from './seasonBackup.js';
import { exportMlsSettings, factoryReset, importMlsSettings } from './backup.js';
import { goToSetupStep, onload } from './init.js';
import { toggleMlsHeadshots } from './lineup/headshots.js';
import './players.js';
import { addEarlyTeam, dismissEarlySwaps, removeEarlyTeam, restoreEarlyTeam, setEarlyFromSchedule } from './lineup/earlyGames.js';
import { dismissByeCrunch, explainIrSlot, setByeCrunchOn, toggleLineupNeeds, toggleLockCountdown } from './lineup/gameInfo.js';
import { activeOwnRankings, activePowerRankings, activeSeasonRankings, addAndSyncLeague, leagueQbMarketPricing, setQbMarketPrices, createManualLeague, cycleLeague, deleteLeagueManager, getLeagueRankings, getLeagueSeasonRankings, moveLeague, saveRequirements, setLeagueStyle, setLeagueType, setManualScoring, switchActiveLeague, syncActiveLeague } from './leagues/sync.js';
import './leagues/scoutResults.js';
import { openSetupFold, toggleSetupFold } from './leagues/setupFolds.js';
import { openTradeFinder, toggleToolFold } from './toolFolds.js';
import { jumpTo } from './jumpRow.js';
import { checkForDraftStrategistHandoff, dismissDraftStrategistHandoff, importDraftStrategistRoster } from './leagues/handoff.js';
import { addManualPlayer, deletePlayer } from './leagues/addPlayer.js';
import { importAllSleeperLeagues } from './leagues/importAll.js';
import { explainSoS, generateSoSGrid, saveManualSoS, setSosReversed } from './sos.js';
import { setMatchupReversed } from './opponent.js';
import { applyWaiverScanSettingsToUI, openFaabBidSheet, updateWaiverScanSetting } from './scout/waiverShared.js';
import { setFaabBidsOn, setFaabStyle as chooseFaabStyle } from './scout/faabSettings.js';
import { bestAvailableUpload, dismissBestAvailable, renderBestAvailable, restoreBestAvailable, setBestAvailableBasis, viewLeagueTopAvailable } from './scout/bestAvailable.js';
import './power/allLeagues.js';
import { openDropReasons } from './scout/dropPicks.js';
import { togglePosInput, toggleRankingsCard, toggleUploadMode, updateRankingsMetaDisplay } from './rankings/engine.js';
import { deleteRankingSet, onRankingSetSelectChange, onSeasonSetChange, openRankingSetLeagues, openSeasonSetLeagues, renameRankingSet, setRosUploadSlot, useSeasonOffer } from './rankings/sets.js';
import { openRankingSetView } from './rankings/setView.js';
import { cancelRankingsPreview, confirmRankingsPreview, processMultiRankings } from './rankings/uploadPreview.js';
import { uploadDashboardWeekly } from './rankings/dashWeekly.js';
import { dismissRankingsChange } from './rankings/changeSummary.js';
import { explainRankMove } from './rankings/moveChips.js';
import { leagueMarketFormat, marketFormatWarning, useLeagueMarketSet, updateMarketMetaDisplay, toggleDisconnectMode, toggleDisconnectRankBasis } from './scout/marketValues.js';
import { autoFetchRosRankings } from './rankings/rosFetch.js';
import { updateMarketSetting, updateSimSetting, updateTradeSetting } from './settings.js';
import './trade/valueCurve.js';
import { copyLineupAsText, exportLineup, exportTrade, openLineupShare } from './trade/export.js';
import './render/rookies.js';
import { loadRosterTab, setRosterPosFilter, setRosterSort } from './render/roster.js';
import { cancelSwap, clearLocksForNewWeek, initiateSwap, isAutoLockOverridden, optimizeLineup, dontStartGesture, ensureLineupForThisWeek, overrideAutoLock, renderLineupUI, swapInSuggested, tapOptimize, toggleLineupSettings, toggleLock, unlockAllPlayers } from './render/lineup.js';
import './render/lineupDetails.js';
import { openPlayerCard } from './playerCard.js';
import { wirePlayerNames } from '../shared/ui/playerCard.js';
import { checkSleeperNow, dismissLineupNeeds, findLeaguePlayers, goToLineupNeeds, matchNewManualPlayers, openLeagueLineup, optimizeAllLineups, redrawForNewWeek, reoptimizeProjectionlessLeagues, syncAllLeagues } from './render/dashboard.js';
import { initStarterAlerts, planStarterAlerts, runStarterAlertCheck, sendTestStarterAlert, setStarterAlertLead, toggleStaleRankingsAlert, toggleStarterAlerts } from './lineup/starterAlert.js';
import { nextResult } from './leagues/manualRecord.js';
import { renderManualResults, resultNow, setManualPlayoffStart, setManualResult } from './leagues/manualResults.js';
import { applyDefaultFolds, foldAllLeagueCards, jumpToLeagueNeeds, markActiveLeagueCard, renderLeagueCards, revealActiveLeagueCard, toggleLeagueCard, toggleLeaguePaid, toggleLeagueReorder, withCardsTransition } from './render/leagueCards.js';
import { initLeaguePanel, refreshLeaguePanel, toggleLeaguePanel } from './render/leaguePanel.js';
import { addLeftLeagues, dismissPaidHint, exportScoreboard, openClinchWatch, leaveScoreboardWeek, clearRootFind, refreshThisWeek, renderThisWeek, scoreboardThisSeason, scoreboardThisWeek, pickYear, showAllFinal, toggleFinalLines, toggleFinalPlayers, toggleFinalWhatIf, showAllRecap, showAllRoot, showAllSwings, showAllSeason, setScoreboardMode, tapTrophy, toggleSeasonPlayer, stepScoreboardWeek, toggleRootFinished, toggleRootPlayer, toggleRootWindow, toggleWeekFold } from './week/thisWeek.js';
import { leaveLineupWeek, lineupThisWeek, retryLineupWeek, stepLineupWeek } from './week/pastLineup.js';
import { resetRecapLines, saveRecapLines } from './week/recapLines.js';
import './shortcuts.js';
import { computePositionalPower, POWER_UNRANKED_RANK, powerRankFor, powerTier, powerValueForRank } from './power/shared.js';
import './power/futureValue.js';
import { getPowerLeagueKind } from './power/directionLabels.js';
import { goToLeagueStyle, goToLeagueType, goToSeasonPicker, refreshPowerRankings, setPowerCompeting, updatePowerSetting } from './power/rosterCard.js';
import { scrollToPowerRankings } from './power/snapshot.js';
import { scrollToPlayoffPicture } from './sim/playoffOdds.js';
import { openCompetingSwitch, scrollToCompetingSwitch } from './power/rosterCard.js';
import { setLeagueCompeting } from './power/competingSettings.js';
import { selectPastTrade } from './power/tradeLine.js';
import { chosenPick } from './trade/form.js';
import { scout, simulator } from './lazy.js'; // the Scout tab's and the Simulator's code, loaded on first use (S20)
import { initSendDevice } from '../shared/send/device.js';
import { sendConfig } from './sendDevice.js';
import { tips } from './tips.js';
import { showToast } from '../shared/ui/toast.js';
import { delegate } from '../shared/ui/delegate.js';
import { headshotErrorActions, headshotLoadActions } from '../shared/headshotGuard.js';
import { goToGuideSection, toggleGuideToc } from '../shared/ui/guideToc.js';
import { shareSite } from '../shared/ui/share.js';
import { easterEggActions, initEasterEggs } from '../shared/ui/easterEggs.js';
import { openRosterShare, openTeamRosterShare } from './render/rosterShare.js';
import { countSupportRun, startersPlaying, supportAskChipped, supportAskKofi, supportAskLater } from './week/supportAsk.js';
import { dismissBannerAndReveal, dismissBanner } from '../shared/ui/banners.js';
import { commishActions, commishChangeActions } from './commish/page.js';
import { openRosterChanges } from './render/rosterChanges.js';
import { renderLineupCheck } from './commish/checkPage.js';
import { goToStartCard, isStarting, showSetupForms, startByHand, startCreateLeague, startFindLeagues, startMarketRankings, startOpenLineup, startSkip, updateStartCard } from './startCard.js';

// Re-exported for the modules that evaluate before the ones these live in (refactor 3E, moved here
// from legacy.js in 3F; see docs/refactor/LOG.md). Importing them from render/*.js, power/*.js or
// the like directly would evaluate those modules, and their imports, ahead of the importer:
// state.js would then read State in its TDZ, and the headshot/SoS/market load-time code would run
// out of mls.js order. main.js is the entry module, so it is always mid-evaluation while the
// others evaluate, and importing from it never triggers an evaluation.
export { goToStartCard, isStarting, showSetupForms, updateStartCard }; // showSetupForms: the tests' openForms
export { activeOwnRankings, activePowerRankings, activeSeasonRankings, getLeagueSeasonRankings, leagueQbMarketPricing };
export { applyDefaultFolds, applyWaiverScanSettingsToUI, checkForDraftStrategistHandoff, ensureLineupForThisWeek, clearLocksForNewWeek, computePositionalPower, generateSoSGrid, getLeagueRankings, getPowerLeagueKind, isAutoLockOverridden, loadRosterTab, markActiveLeagueCard, matchNewManualPlayers, revealActiveLeagueCard, optimizeLineup, POWER_UNRANKED_RANK, powerRankFor, powerTier, powerValueForRank, refreshPowerRankings, renderBestAvailable, renderLeagueCards, renderLineupUI, redrawForNewWeek, reoptimizeProjectionlessLeagues, showTab, switchActiveLeague, updateMarketMetaDisplay, updateRankingsMetaDisplay };
// For the Playwright tests, which import this module (`import('/js/mls/main.js')` in the page returns
// this same instance) instead of reading the functions off window.
export { confirmRankingsPreview, createManualLeague, leaveLineupWeek, leaveScoreboardWeek, clearRootFind, refreshThisWeek, renderThisWeek, stepScoreboardWeek, openRankingSetLeagues, toggleDrawer };
// From code that loads on first use (improvements S20, ./lazy.js): these load it when needed, then run and give its answer.
// For start-up code (init.js, players.js) and the tests (setTradePlayers sets a whole trade at once).
export const lookupSimPlayer = (...args) => simulator.run((m) => m.lookupSimPlayer(...args), { key: 'lookup', at: () => document.getElementById('simPlayerLookupResult') });
const fromScout = (name) => (...args) => scout.run((m) => m[name](...args));
export const runScout = fromScout('runScout');
export const refreshTopAvailable = fromScout('refreshTopAvailable');
export const runMarketDisconnectAnalysis = fromScout('runMarketDisconnectAnalysis');
export const setTradePlayers = fromScout('setTradePlayers');
export const setWaiverCompare = fromScout('setWaiverCompare');
export const setWaiverMode = fromScout('setWaiverMode');
export const setWaiverPos = fromScout('setWaiverPos');
export const setWaiverScope = fromScout('setWaiverScope');
export { initStarterAlerts, planStarterAlerts, runStarterAlertCheck, sendTestStarterAlert }; // init.js, and the tests (mls-starter-alert.spec.mjs)
export { playerHeadshotHTML } from './lineup/headshots.js'; // the search lists (players.js, M5)
export { fitRankBadges } from './render/lineup.js'; // the Roster tab's two-set badge (render/roster.js, S24)
export { renderLineupCheck }; // commish/checkPage.js (improvements S70)
export { refreshLeaguePanel, openCompetingSwitch }; // render/leaguePanel.js (improvements M20)
export { ensureMarketMoves, marketMoveChip, marketMovesCredit, marketMovesLine } from './scout/marketSince.js';
export { leagueMarketFormat, marketFormatWarning, useLeagueMarketSet };

// The only window.* names left. Until refactor chunk 5D this block held every name something read
// through window (originally the inline on*="..." handlers); 5B and 5C replaced the handlers with
// the data-action listeners at the end of this file, and 5D turned the remaining window.x(...) calls
// into imports (docs/refactor/LOG.md lists them). These two have readers outside the module graph:
//   exportMlsSettings: js/boot.js (the rescue backup on a fatal boot error)
//   onload: the browser (the page's startup handler, js/mls/init.js)
window.exportMlsSettings = exportMlsSettings;

// Send to another device and Have a code? (improvements S69): their own data-action listeners.
initSendDevice(sendConfig);
// Normally the page's startup runs at `load`. On a page change the head script (lineup/index.html) loads this module as
// render-blocking and sets __vtEarly: startup runs now, so the page's first picture (the one a view transition fades
// in) already has the Dashboard and the league's name (improvements S18). It runs once either way.
let started = false;
const start = () => { if (started) return; started = true; onload(); };
window.onload = start;

// --- DATA-ACTION EVENT DELEGATION ---
// Refactor chunks 5B and 5C (the pattern is 5A's, js/mds/main.js): each table maps a data-action
// name (in lineup/index.html and in the HTML leagues/sync.js, lineup/{earlyGames,gameInfo,headshots}.js,
// render/{lineup,roster}.js, scout/{waivers,allLeaguesSearch}.js and power/snapshot.js build) to the
// code its inline on*="..." handler ran. `this` is the
// element, as it was in the inline handler, and data-* attributes carry the arguments that used to
// be literals in the handler. Numbers go through Number(); ids stay strings, as the handlers passed
// them quoted. See js/shared/ui/delegate.js for how the walk works. No inline handler is left
// in MLS since 5C.
const clickActions = {
    // Drawer, header, bottom nav
    toggleDrawer() { toggleDrawer(); },
    ...easterEggActions, // improvements E1
    // "Share this site" (drawer), "Share with your league" (Guide note, Dashboard foot): improvements K2
    shareSite() { shareSite(this.dataset.share); },
    shareRoster() { openRosterShare(this); },
    openRosterChanges() { openRosterChanges(this); },
    ...commishActions, // the Commissioner page (improvements S71)
    shareTeamRoster() { openTeamRosterShare(this.dataset.owner, this); },
    // The Final-week ask's buttons (improvements K4)
    supportAskLater() { supportAskLater(); },
    supportAskChipped() { supportAskChipped(); },
    supportAskKofi() { supportAskKofi(); },
    navigateFromDrawer() { navigateFromDrawer(this.dataset.tab); },
    showTab() { showTab(this.dataset.tab); },
    // The Lineup tab's matchup strip shows this week, so it opens the Scoreboard on this week, not on an earlier one you
    // were going through (F36); the tab bar and Back keep that one.
    openThisWeekScoreboard() { rememberScoreboardSpot(this); leaveScoreboardWeek(); showTab('scoreboard'); },
    sendTestStarterAlert() { sendTestStarterAlert(); }, // Advanced Settings, Starter Alerts (improvements N2)
    // The Guide's contents and its "Back to contents" links (improvements G1; js/shared/ui/guideToc.js).
    guideJump(e) { e.preventDefault(); goToGuideSection(this.dataset.guideTarget, { ring: e.detail === 0 }); }, // detail 0: the keyboard
    guideTocMore() { toggleGuideToc(this); },
    // "What do these mean?" on the Waiver Wire Assistant and the Lineup and Roster tabs (improvements S10): the
    // legend in the shared sheet over the tab (M11); its foot opens the Guide tab, scrolled to the legend.
    openBadgeLegend() { openBadgeLegendSheet(this, () => { updateDrawerActiveState('guide'); showTab('guide').then(focusBadgeLegend); }); },
    // A tooltip's "More in the Guide" link (improvements F19): closes the tooltip, then shows the Guide at that step.
    openGuideSection() {
        const id = this.dataset.guide;
        const tip = this.closest('.tooltip-text');
        if (tip) tip.classList.remove('mobile-visible');
        this.blur();
        updateDrawerActiveState('guide');
        showTab('guide').then(() => focusGuideSection(id));
    },
    cycleLeague() { cycleLeague(Number(this.dataset.direction)); },
    // Setup tab: banners, Draft Strategist handoff, Command Center, Add/Sync League, requirements
    dismissBannerAndReveal() { dismissBannerAndReveal(this.dataset.banner, this.dataset.storageKey, this.dataset.nextBanner, this.dataset.nextStorageKey); },
    dismissBanner() { dismissBanner(this.dataset.banner, this.dataset.storageKey); },
    importDraftStrategistRoster() { importDraftStrategistRoster(); },
    dismissDraftStrategistHandoff() { dismissDraftStrategistHandoff(); },
    syncAllLeagues() { syncAllLeagues(this); },
    optimizeAllLineups() { optimizeAllLineups(this); },
    // The "lineups need you" to-dos (improvements S11): the strip under those two buttons and each league card's.
    // A past week's tile (improvements S41) carries its week: the Lineup tab opens on that week, read-only.
    openLeagueLineup() { rememberScoreboardSpot(this); openLeagueLineup(this.dataset.leagueId, this.dataset.week ? Number(this.dataset.week) : null, this.dataset.season ? Number(this.dataset.season) : null); },
    // The Lineup tab's week (week/pastLineup.js, improvements S41)
    stepLineupWeek() { stepLineupWeek(Number(this.dataset.step)); },
    lineupThisWeek() { lineupThisWeek(); },
    retryLineupWeek() { retryLineupWeek(); },
    // The gear by "Optimal Lineup" (S41 round 5): Lineup settings, under the buttons.
    toggleLineupSettings() { toggleLineupSettings(); },
    findLeaguePlayers() { findLeaguePlayers(this.dataset.leagueId, this.dataset.pos, this.dataset.week || null); },
    // Bye Crunch (improvements S52 round 7): Top Available's Show all, and Got it on a week's note.
    clearTopAvailableWeek: scout.tap((m) => m.clearTopAvailableWeek()),
    // Bye Crunch's switch (round 8), in Lineup settings and Advanced Settings.
    setByeCrunch() { setByeCrunchOn(this.checked); renderLineupUI(); renderLeagueCards(); },
    dismissByeCrunch() {
        const card = this.closest('.mls-lc-card');
        dismissByeCrunch(this.dataset.leagueId, this.dataset.week);
        renderLineupUI();
        if (card) renderLeagueCards();
        // The button is gone with the redraw: keep keyboard focus nearby (the card's fold toggle, or the Lineup box's title).
        const leagueCard = card && [...document.querySelectorAll('#leagueCards > .mls-lc-card')].find(c => c.querySelector(`[data-league-id="${CSS.escape(this.dataset.leagueId)}"]`));
        ((leagueCard && leagueCard.querySelector('[data-action="toggleLeagueCard"]'))
            || document.querySelector('#optimalLineupContainer .lineup-needs-title'))?.focus();
    },
    checkSleeperNow() { checkSleeperNow(); },
    dismissLineupNeeds() { dismissLineupNeeds(); },
    addAndSyncLeague() { addAndSyncLeague(this); },
    createManualLeague() { createManualLeague(); },
    // The start card, and the empty tabs' way to it (startCard.js, improvements U2a)
    goToSetupStep() { goToSetupStep(this.dataset.step); },
    startByHand() { startByHand(true); },
    startWithSleeper() { startByHand(false); },
    startMarketRankings() { startMarketRankings(); },
    startSkip() { startSkip(); },
    startOpenLineup() { startOpenLineup(); },
    importAllSleeperLeagues() { importAllSleeperLeagues(this); },
    saveRequirements() { saveRequirements(this); },
    toggleLeaguePanel() { toggleLeaguePanel(); }, // the header's All leagues (render/leaguePanel.js, improvements M20)
    // Command Center league cards (render/leagueCards.js, improvements S12; the table's rows before)
    switchActiveLeague() { switchActiveLeague(this.dataset.leagueId, { animate: true }); },
    // ▲ ▼ move the card into place (S16); moveLeague's redraw runs inside the transition.
    moveLeague() { const i = Number(this.dataset.index), d = Number(this.dataset.direction); withCardsTransition(() => moveLeague(i, d)); },
    deleteLeagueManager() { deleteLeagueManager(this.dataset.leagueId); },
    toggleLeagueCard() { toggleLeagueCard(this.dataset.leagueId); },
    foldAllLeagueCards() { foldAllLeagueCards(); },
    toggleLeagueReorder() { toggleLeagueReorder(); },
    // Edit mode's Paid switch, and the Scoreboard tab (week/thisWeek.js, improvements S21)
    setLeaguePaid() { toggleLeaguePaid(this.dataset.leagueId); },
    // A manual league's results (improvements S60): the Setup tab's grid cycles a week; the Scoreboard's Won / Lost / Tied
    // sets this week's (tapping the one that's on clears it).
    cycleManualResult() {
        const l = getActiveLeague(), wk = Number(this.dataset.week);
        if (setManualResult(l, wk, nextResult(resultNow(l, wk)) || null)) afterManualResult(l);
    },
    // The card's record (or "Enter results") and the Scoreboard tile's "Past weeks" (S60 round 2): the Results grid,
    // in the Requirements card (opened if folded), scrolled to, focus on this week's cell (or week 1).
    goToManualResults() {
        const id = this.dataset.leagueId;
        if (id && id !== State.activeLeagueId) switchActiveLeague(id);
        openSetupFold('reqs');
        renderManualResults(getActiveLeague());
        showTab('setup').then(() => setTimeout(() => {
            const wrap = document.getElementById('manualResultsWrap');
            if (!wrap || wrap.hidden) return;
            const still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            wrap.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'center' });
            const wk = Math.min(Math.max(Number(State.currentNflWeek) || 1, 1), 18);
            (wrap.querySelector(`[data-week="${wk}"]`) || wrap.querySelector('[data-week]'))?.focus({ preventScroll: true });
        }, 60));
    },
    setManualResult() {
        const l = (State.leagues || []).find(x => x.leagueId === this.dataset.leagueId), wk = Number(this.dataset.week);
        const r = this.dataset.result;
        if (!setManualResult(l, wk, resultNow(l, wk) === r ? null : r)) return;
        afterManualResult(l);
        // The tile is drawn again: keep focus on the same button.
        document.querySelector(`#thisWeekCard [data-action="setManualResult"][data-league-id="${CSS.escape(l.leagueId)}"][data-result="${r}"]`)?.focus({ preventScroll: true });
    },
    toggleLeaguePaid() { toggleLeaguePaid(this.dataset.leagueId); },
    refreshThisWeek() { refreshThisWeek({ force: true }); },
    // The Scoreboard's ‹ › (improvements S28)
    stepScoreboardWeek() { stepScoreboardWeek(Number(this.dataset.step)); },
    scoreboardThisWeek() { scoreboardThisWeek(); },
    scoreboardThisSeason() { scoreboardThisSeason(); },
    addLeftLeagues() { addLeftLeagues(this); }, // at the foot of an earlier season (improvements S78)
    // The Scoreboard's Week / Season / Playoffs (improvements S47)
    setScoreboardMode() { setScoreboardMode(this.dataset.mode); },
    showAllSeason() { showAllSeason(this.dataset.list); },
    toggleSeasonPlayer() { toggleSeasonPlayer(this.dataset.key); },
    dismissPaidHint() { dismissPaidHint(); },
    tapTrophy() { tapTrophy(); },
    showAllSwings() { showAllSwings(); },
    showAllFinal() { showAllFinal(); },
    toggleFinalWhatIf() { toggleFinalWhatIf(this.dataset.leagueId); },
    toggleFinalLines() { toggleFinalLines(this.dataset.key); },
    toggleFinalPlayers() { toggleFinalPlayers(this.dataset.leagueId); },
    // The Scoreboard's folds (MVPs & LVPs, Still in play) and Show all (week/thisWeek.js, improvements S22), and the
    // MVP / LVP lines in Advanced Settings
    toggleSetupFold() { toggleSetupFold(this.dataset.fold); },
    openTradeFinder() { openTradeFinder(); }, // from the Trade Analyzer's results (improvements U5)
    toggleToolFold() { toggleToolFold(this); }, // the Simulator, the Trade Finder and the SoS card (improvements U5)
    jumpTo(event) { jumpTo(this, event); }, // the row of links on Lineup and Scout (improvements U6)
    toggleWeekFold() { toggleWeekFold(this.dataset.fold); },
    // Export on the Scoreboard: a summary image to share (week/shareImage.js, S22 round 2)
    exportScoreboard() { exportScoreboard(); },
    showAllRecap() { showAllRecap(this.dataset.list); },
    // Who to root for (week/thisWeek.js, improvements S27): a row's leagues, a kickoff window's fold, Show all
    toggleRootPlayer() { toggleRootPlayer(this.dataset.key); },
    toggleRootWindow() { toggleRootWindow(this.dataset.window); },
    showAllRoot() { showAllRoot(this.dataset.list); },
    // S33: a box's "N finished" line, and the find field's clear button
    toggleRootFinished() { toggleRootFinished(this.dataset.kind); },
    clearRootFind() { clearRootFind(); },
    saveRecapLines() { if (saveRecapLines()) renderThisWeek(); },
    resetRecapLines() { resetRecapLines(); renderThisWeek(); },
    jumpToLeagueNeeds() { jumpToLeagueNeeds(); },
    // Best available in your leagues (scout/bestAvailable.js, improvements S5; a section of each league card since S12)
    viewLeagueTopAvailable() { viewLeagueTopAvailable(this.dataset.leagueId); },
    bestAvailableUpload() { bestAvailableUpload(this.dataset.leagueId); },
    setBestAvailableBasis() { setBestAvailableBasis(this.dataset.basis); },
    dismissBestAvailable() { dismissBestAvailable(this.dataset.leagueId, this.dataset.player); },
    restoreBestAvailable() { restoreBestAvailable(this.dataset.leagueId); },
    // ROS (Roster tab) and Weekly (Lineup tab) rankings cards
    toggleRankingsCard() { toggleRankingsCard(this.dataset.card); },
    deleteRankingSet() { deleteRankingSet(this.dataset.type, this.dataset.slot || null); },
    renameRankingSet() { renameRankingSet(this.dataset.type, this.dataset.slot || null); },
    // Season rankings in dynasty and keeper leagues (rankings/sets.js, improvements S23)
    openSeasonSetLeagues() { openSeasonSetLeagues(); },
    useSeasonOffer() { useSeasonOffer(this.dataset.setId); },
    // The ROS card's "Upload or Auto-Fetch into: Dynasty | In-Season" (round 10), and the empty In-Season row's
    // one tap: FantasyCalc's redraft values into the In-Season slot.
    setRosUploadSlot() { setRosUploadSlot(this.dataset.slot); },
    fetchSeasonFromMarket() { setRosUploadSlot('season'); autoFetchRosRankings(this); },
    uploadDashboardWeekly() { uploadDashboardWeekly(this.dataset.setId); }, // the Dashboard's row (improvements S80)
    dismissRankingsChange() { dismissRankingsChange(this.dataset.type); },
    // A rank-change chip (js/mls/rankings/moveChips.js): its explanation, for phones with no hover.
    explainRankMove() { explainRankMove(this); },
    // An SoS badge in the Waiver Wire Assistant (js/mls/sos.js): what the number means, for phones.
    explainSoS() { explainSoS(this); },
    // The Free agent / Waivers chip (improvements S34): its tip as a toast, like SoS.
    explainWaiver() { explainSoS(this); },
    // A suggested FAAB bid (improvements S35): what it's based on, as a toast.
    explainBid() { openFaabBidSheet(this); },
    // Suggested FAAB bids on or off, and Conservative or Aggressive (improvements S35, round 6): Best Available redraws.
    toggleFaabBids() { setFaabBidsOn(this.checked); renderBestAvailable(); scout.ifLoaded((m) => m.rerunWaiverScanForFaab()); },
    setFaabStyle() { chooseFaabStyle(this.dataset.style); renderBestAvailable(); scout.ifLoaded((m) => m.rerunWaiverScanForFaab()); },
    openRankingSetLeagues() { openRankingSetLeagues(this.dataset.type); },
    // "View" beside "Choose leagues…": the set, read-only, in the shared sheet (rankings/setView.js, improvements S30).
    viewRankingSet() { openRankingSetView(this, this.dataset.type, this.dataset.slot || null); },
    processMultiRankings() { processMultiRankings(this.dataset.type, this.dataset.successMsgId); },
    autoFetchRosRankings() { autoFetchRosRankings(this); },
    // Roster tab (and render/roster.js), SoS
    syncActiveLeague() { syncActiveLeague(); },
    deletePlayer() { deletePlayer(this.dataset.id); },
    // Position counts above the roster list (improvements S9): filter to a position, or All.
    setRosterPos() { setRosterPosFilter(this.dataset.pos); },
    // The Roster tab's Sort by: Dynasty | In-Season (improvements S24)
    setRosterSort() { setRosterSort(this.dataset.sort); },
    // A Roster row's "Drop 1" badge (improvements S54): why, and the rest of the drop order, in the shared sheet.
    openDropReasons() { openDropReasons(this); },
    // A Roster or Lineup row's IR badge (Sleeper IR slot, lineup/gameInfo.js): what it means, for phones.
    explainIrSlot() { explainIrSlot(this); },
    saveManualSoS() { saveManualSoS(this); },
    // Setup tab: Advanced Settings card (5C)
    addManualPlayer() { addManualPlayer(); },
    exportMlsSettings() { exportMlsSettings(); },
    exportSeasonBackup() { exportMlsSettings(); },
    dismissSeasonBackup() { answerSeasonBackup(); },
    chooseBackupFile() { document.getElementById('mlsImportFileInput').click(); },
    factoryReset() { factoryReset(); },
    showTipsAgain() { tips.again(); showToast('Tips are back on. Each shows as you open its tab.'); },
    // A league card's Competing / Rebuilding badge: its Roster tab switch (improvements S51).
    setLeagueCompeting() { setLeagueCompeting(this.dataset.leagueId, this.checked); },
    toggleLeagueCompeting() { const l = State.leagues.find(x => x.leagueId === this.dataset.leagueId); if (l) setLeagueCompeting(l.leagueId, !l.powerCompeting); },
    scrollToCompetingSwitch() { scrollToCompetingSwitch(); },
    openCompetingSwitch() { openCompetingSwitch(this.dataset.leagueId); },
    // Roster tab: Power Rankings snapshot (power/snapshot.js) (5C)
    scrollToPowerRankings() { scrollToPowerRankings(); },
    // The Roster record's playoff chance: to the Playoff picture (improvements S55, round 7).
    scrollToPlayoffPicture() { scrollToPlayoffPicture(); },
    openClinchWatch() { updateDrawerActiveState('scoreboard'); showTab('scoreboard').then(openClinchWatch); },
    openPlayoffPicture() { updateDrawerActiveState('scoreboard'); showTab('scoreboard').then(() => setScoreboardMode('playoffs')); },
    // Lineup tab (and render/lineup.js, lineup/earlyGames.js, lineup/gameInfo.js)
    optimizeLineup() { tapOptimize(); },
    openLineupShare() { openLineupShare(this); },
    copyLineupAsText() { copyLineupAsText(document.getElementById('shareLineupBtn')); },
    exportLineup() { exportLineup(); },
    // Scout tab: Trade Analyzer's Export Trade (improvements S14)
    exportTrade() { exportTrade(); },
    toggleLockCountdown() { toggleLockCountdown(); },
    unlockAllPlayers() { unlockAllPlayers(); },
    overrideAutoLock() { overrideAutoLock(this.dataset.id); },
    toggleLock() { toggleLock(this.dataset.id); },
    cancelSwap() { cancelSwap(); },
    initiateSwap() {
        if (initiateSwap(this.dataset.id)) tips.done('swap');
    },
    swapInSuggested() { swapInSuggested(this.dataset.out, this.dataset.in); },
    toggleLineupNeeds() { toggleLineupNeeds(); },
    removeEarlyTeam() { removeEarlyTeam(this.dataset.team); },
    // Early Games filled in from the schedule (improvements S50).
    restoreEarlyTeam() { restoreEarlyTeam(this.dataset.team); },
    dismissEarlySwaps() { dismissEarlySwaps(this.dataset.keys); },
    // The Global Injury Auditor's place on the Lineup tab now points to the Dashboard's list (improvements S11).
    goToLineupNeeds() { goToLineupNeeds(); },
    // Lineup tab: Monte Carlo card (5C)
    // (Its code and the Scout tab's load on first use: a tap waits for it, once and in order. improvements S20, ./lazy.js)
    runMatchupSim: simulator.tap((m) => m.runMatchupSim(), { key: 'run', league: true }),
    // Scout tab (and scout/waivers.js, scout/allLeaguesSearch.js) (5C). The Sleeper sync banner
    // uses dismissBanner above; the waiver sections' toggles use toggleRankingsCard.
    // Waiver Wire Assistant modes, Position chips and Top Available (scout/topAvailable.js, improvements S1). The mode and
    // chip show as picked at once, also while the code loads.
    setWaiverMode() { const { mode } = this.dataset; updateWaiverScanSetting('mode', mode); scout.run((m) => m.setWaiverMode(mode)); },
    setWaiverPos() { const { pos } = this.dataset; updateWaiverScanSetting('pos', pos); scout.run((m) => m.setWaiverPos(pos)); },
    showMoreTopAvailable: scout.tap((m) => m.showMoreTopAvailable()),
    setTopAvailableView: scout.tap(function (m) { m.setTopAvailableView(this.dataset.view); }),
    clearWaiverScout() { document.getElementById('waiverInput').value=''; document.getElementById('waiverOutput').innerHTML=''; },
    setWaiverCompare: scout.tap(function (m) { m.setWaiverCompare(this.dataset.compare); }),
    autoFindWaiverUpgrades: scout.tap(function (m) { countSupportRun('waiver'); return m.autoFindWaiverUpgrades(this); }, { league: true }),
    setWaiverScope: scout.tap(function (m) { m.setWaiverScope(this.dataset.scope); }),
    setWaiverIntent: scout.tap(function (m) { m.setWaiverIntent(this.dataset.intent); }),
    runScout: scout.tap(function (m) {
        const type = this.dataset.scoutType;
        if (type === 'trade' || type === 'waiver') countSupportRun(type);
        return m.runScout(type, { button: this });
    }, { league: true }),
    scoutGoToLeague: scout.tap(function (m) { m.scoutGoToLeague(this.dataset.leagueId); }),
    clearBuyInput: scout.tap((m) => m.clearTradeSide('get')),
    clearSellInput: scout.tap((m) => m.clearTradeSide('give')),
    // Trade Analyzer's player picker (trade/picker.js, improvements S14)
    removeTradeToken: scout.tap(function (m) { m.removeTradeToken(this.dataset.side, parseInt(this.dataset.idx, 10)); }),
    addTradePick() { const { side } = this.dataset, pick = chosenPick(side); scout.run((m) => m.addTradePick(side, pick), { league: true }); }, // the menus as they are now
    // "To make it fair" (trade/fairSection.js, improvements S19): puts the suggested player(s) on the trade,
    // which re-runs it in place.
    addFairSuggestion: scout.tap(function (m) {
        let names = [];
        try { names = JSON.parse(this.dataset.names || '[]'); } catch (e) { names = []; }
        if (!names.length) return;
        m.rememberFairChange(`Added ${names.join(' and ')}`, m.tradeNames());
        m.addTradeNames(this.dataset.side, names);
    }),
    // ... its "Or take off your side" Remove, and Undo for either (round 5).
    removeFairPiece: scout.tap(function (m) {
        const name = this.dataset.name;
        if (!name) return;
        m.rememberFairChange(`Took off ${name}`, m.tradeNames());
        m.removeTradeNames(this.dataset.side, [name]);
    }),
    // Its Value by: Dynasty | In-Season in a league with both sets (S24, round 3); the trade re-runs in place.
    setFairBasis: scout.tap(function (m) { m.setFairBasis(this.dataset.basis); m.runScout('trade'); }),
    // Trade ideas, at the top of the Trade Analyzer (trade/ideasSection.js, improvements S61)
    openTradeIdea: scout.tap(function (m) { m.openTradeIdea(Number(this.dataset.idx)); }),
    setIdeasSeasonFirst: scout.tap(function (m) { m.setIdeasSeasonFirst(this.dataset.first === 'true'); }),
    backToTradeIdeas: scout.tap((m) => m.backToTradeIdeas()),
    retryTradeIdeas: scout.tap((m) => m.refreshTradeIdeas({ force: true })),
    undoFairChange: scout.tap((m) => { const before = m.takeFairUndo(); if (before) m.restoreTrade(before); }),
    goToLeagueStyle() { goToLeagueStyle(); },
    goToLeagueType() { goToLeagueType(); },
    goToSeasonPicker() { goToSeasonPicker(); },
    // Price QBs by Market Consensus (superflex), per league (S24, round 9)
    setQbMarketPrices() { setQbMarketPrices(this.checked); },
    fetchMarketValue: scout.tap(function (m) { return m.fetchMarketValue(this); }),
    runMarketDisconnectAnalysis: scout.tap(function (m) { return m.findTradeTargets(this); }),
    // Rankings upload preview modal
    cancelRankingsPreview() { cancelRankingsPreview(); },
    confirmRankingsPreview() { confirmRankingsPreview(); },
};

// Everything that shows a manual league's record: the Setup grid, the Dashboard card, the Scoreboard (S60).
function afterManualResult(league) {
    if (league === getActiveLeague()) renderManualResults(league);
    renderLeagueCards();
    renderThisWeek();
}

const changeActions = {
    ...commishChangeActions, // the Commissioner page (improvements S71)
    // The drop-down already shows the new league; put the old one back (switchActiveLeague sets the new one again and
    // rolls the header's name from the old league's, improvements F22).
    selectActiveLeague() { const id = this.value; if (State.activeLeagueId) this.value = State.activeLeagueId; switchActiveLeague(id, { animate: true }); },
    onRankingSetSelectChange() { onRankingSetSelectChange(this.dataset.type, this); },
    onSeasonSetChange() { onSeasonSetChange(this); },
    setLeagueStyle() { setLeagueStyle(this.value); },
    setScoreboardSeason() { pickYear(this); }, // the Scoreboard's year menu (improvements S63)
    setLeagueType() { setLeagueType(this.value); },
    setManualScoring() { setManualScoring(); },
    setManualPlayoffStart() { const l = getActiveLeague(); if (setManualPlayoffStart(l, this.value)) afterManualResult(l); },
    toggleUploadMode() { toggleUploadMode(this.dataset.type); },
    togglePosInput() { togglePosInput(this.dataset.type, this.dataset.pos); },
    updateMarketSetting() { updateMarketSetting(this.dataset.setting, this.value); },
    updateMarketSettingChecked() { updateMarketSetting(this.dataset.setting, this.checked); },
    updateLineupSetting() { updateLineupSetting(this.dataset.setting, this.checked); },
    addEarlyTeam() { addEarlyTeam(this.value); },
    setEarlyFromSchedule() { setEarlyFromSchedule(this.checked); },
    // 5C: Advanced Settings, Power Rankings, Monte Carlo and Scout tab controls
    toggleMlsHeadshots() { toggleMlsHeadshots(this.checked); },
    // Starter alerts (improvements N2, js/mls/lineup/starterAlert.js).
    toggleStarterAlerts() { toggleStarterAlerts(this.checked); },
    setStarterAlertLead() { setStarterAlertLead(this.value); },
    toggleStaleRankingsAlert() { toggleStaleRankingsAlert(this.checked); },
    importMlsSettings() { importMlsSettings(this); },
    updatePowerSetting() { updatePowerSetting(this.dataset.setting, this.value); },
    setPowerCompeting() { setPowerCompeting(this.checked); },
    // The Roster tab's past-trade drop-down, under the Power Rankings strip (improvements S29).
    selectPastTrade() { selectPastTrade(this.value); },
    updateSimSetting() { updateSimSetting(this.dataset.setting, this.checked); },
    // Rank By is shared with Top Available, which redraws if it's on screen.
    updateWaiverScanSetting() { updateWaiverScanSetting(this.dataset.setting, this.value); if (this.dataset.setting === 'basis') scout.ifLoaded((m) => m.refreshTopAvailable()); },
    updateWaiverScanSettingInt() { updateWaiverScanSetting(this.dataset.setting, parseInt(this.value, 10)); },
    updateWaiverScanSettingChecked() { updateWaiverScanSetting(this.dataset.setting, this.checked); },
    // The SoS card's "My SoS files rank 1 = hardest" switch (js/mls/sos.js).
    setSosReversed() { setSosReversed(this.checked); },
    // Lineup settings' "My matchup files rank 1 = hardest" (improvements S31, js/mls/opponent.js).
    setMatchupReversed() { setMatchupReversed(this.checked); },
    updateTradeSettingChecked() { updateTradeSetting(this.dataset.setting, this.checked); },
    updateTradeSetting() { updateTradeSetting(this.dataset.setting, this.value); },
    toggleDisconnectMode() { toggleDisconnectMode(); },
    toggleDisconnectRankBasis() { toggleDisconnectRankBasis(); },
    // Trade Analyzer: the team drop-down above Players You Receive (trade/picker.js)
    tradeTeamChanged: scout.tap((m) => m.tradeTeamChanged(), { league: true }),
};

// The hero logo hides itself if it fails to load; a player headshot (lineup/headshots.js) removes
// itself, leaving the initials underneath.
const errorActions = {
    hideImage() { this.style.display='none'; },
    ...headshotErrorActions,
};

// The page's static regions, each with one listener per event type it needs. None of them is ever
// re-rendered, so the listeners survive every tab and lineup rebuild.
const drawerOverlay = document.getElementById('drawerOverlay');
const drawer = document.getElementById('drawer');
const header = document.querySelector('body > header.header');
const mainApp = document.getElementById('mainApp');
const navBar = document.querySelector('body > nav.nav-bar');
const rankingsPreviewOverlay = document.getElementById('rankingsPreviewOverlay');

initEasterEggs({ isBusy: startersPlaying }); // improvements E1: quiet around your starters' games
for (const container of [drawerOverlay, drawer, header, mainApp, navBar, rankingsPreviewOverlay]) delegate(container, 'click', clickActions);
initLeaguePanel({ manualResults: (id) => clickActions.goToManualResults.call({ dataset: { leagueId: id } }) }); // All leagues (improvements M20)
wirePlayerNames(openPlayerCard); // a player's name, anywhere on the page or in a sheet, opens his card (U3a)
document.getElementById('marketFileInput')?.addEventListener('change', () => { scout.run((m) => m.processMarketUpload('marketFileInput', 'marketSuccessMsg')); });
delegate(header, 'change', changeActions);
delegate(mainApp, 'change', changeActions);
delegate(mainApp, 'submit', {
    startFindLeagues(e) { e.preventDefault(); startFindLeagues(); },
    startCreateLeague(e) { e.preventDefault(); startCreateLeague(); },
});
delegate(mainApp, 'error', errorActions);
delegate(mainApp, 'load', headshotLoadActions);
// Don't start (improvements S56): press and hold or right-click a lock control.
delegate(mainApp, 'pointerdown', { toggleLock: dontStartGesture.press });
for (const type of ['pointerup', 'pointercancel', 'pointerleave']) delegate(mainApp, type, { toggleLock: dontStartGesture.release });
delegate(mainApp, 'contextmenu', { toggleLock: dontStartGesture.menu });
// The inline onerror was attached while the HTML was parsed. This module runs after parsing, so
// an image in the static HTML (the hero logo) may already have failed: hide it now.
mainApp.querySelectorAll('img[data-action="hideImage"]').forEach(img => {
    if (img.complete && img.naturalWidth === 0) errorActions.hideImage.call(img);
});

// Last, after the listeners above. The head script's module is async, so the page may not be parsed yet.
if (window.__vtEarly) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
    else start();
}
