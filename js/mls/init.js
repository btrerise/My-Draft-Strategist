// Moved from lineup/mls.js in refactor chunk 3A: INITIALIZATION (the setup checklist and the
// pulse prompts). Chunk 3E added the page's window.onload handler (from legacy.js, where 3A-3D left
// it) and STARTUP CLEANUP.
import { tips } from './tips.js';
import { applyWaiverScanSettingsToUI } from './scout/waiverShared.js';
import { prefetchLazyCode } from './lazy.js';
import { loadOnUse, syncTradePicker } from './trade/form.js';
import { State, refreshCurrentNflWeek, applyLineupSettingsToUI } from './state.js';
import { getActiveLeague, isFullyMappedLeague } from './helpers.js';
import { setupState } from './setupState.js';
import { updateDrawerActiveState } from './nav.js';
import { setRankingsCardExpanded, updateRankingsMetaDisplay } from './rankings/engine.js';
import { RANKING_TYPE_CONFIG } from './constants.js';
import { attachPlayerAutocomplete, attachScoutSuggestionHandler } from './players.js';
import { populateEarlyGameDropdown } from './lineup/earlyGames.js';
import { getLeagueRankings, loadActiveLeagueData, refreshLeagueDropdown, syncHeaderLeagueLabel } from './leagues/sync.js';
import { renderSetupFolds } from './leagues/setupFolds.js';
import { renderToolFolds } from './toolFolds.js';
import { initJumpRows } from './jumpRow.js';
import { initManualAddForm } from './leagues/addPlayer.js';
import { syncByeCrunchToggles } from './lineup/gameInfo.js';
import { syncEarlyFromScheduleToggles } from './lineup/earlyGames.js';
import { applySimSettingsToUI, applyTradeSettingsToUI, applyMarketSettingsToUI } from './settings.js';
import { applyRecapLinesToUI } from './week/recapLines.js';
import { checkForDraftStrategistHandoff, matchNewManualPlayers, generateSoSGrid, updateMarketMetaDisplay, renderSyncLogs, showTab, lookupSimPlayer, initStarterAlerts, ensureMarketMoves, goToStartCard, isStarting, updateStartCard } from './main.js';
import { updateSeasonBackup } from './seasonBackup.js';
import { initWeekWatch } from './week/weekWatch.js';
import { KEYS, RETIRED_KEYS } from '../shared/storage/keys.js';
import { keepStorage } from '../shared/storage/keepStorage.js';
import { getTabFromHash } from '../shared/ui/tabHash.js';
import { guideSectionFromHash } from '../shared/ui/guideToc.js';
import { renderSetupStep as renderChecklistStep, scrollToCard } from '../shared/ui/setupChecklist.js';

    // --- INITIALIZATION ---
    // Where each setup step gets done: the tab it lives on, the card to reveal, and the control
    // to focus once there. Shared by the checklist's buttons and goToSetupStep.
    const SETUP_STEPS = {
        leagues: { tab: 'setup',  tabLabel: 'Dashboard', cardId: 'setupSyncCard',      focusId: 'sleeperUsername' },
        ros:     { tab: 'roster', tabLabel: 'Roster',    cardId: 'rosRankingsCard',    focusId: 'rosFileInput' },
        weekly:  { tab: 'lineup', tabLabel: 'Lineup',    cardId: 'weeklyRankingsCard', focusId: 'weeklyFileInput' },
    };

    // Takes the user to where a setup step gets done: switches tab if needed, opens the
    // rankings card if it's collapsed, scrolls it into view and focuses its first control.
    export const goToSetupStep = function(step) {
        const cfg = SETUP_STEPS[step];
        if (!cfg) return;
        const activeTab = document.querySelector('.tab-content.active');
        let shown = Promise.resolve();
        if (!activeTab || activeTab.id !== cfg.tab + 'Tab') {
            shown = showTab(cfg.tab);
            updateDrawerActiveState(cfg.tab);
        }
        // After the tab switch has landed (it can animate, improvements S16), or its scroll to the top
        // would undo this one.
        if (step !== 'leagues') setRankingsCardExpanded(cfg.cardId, true);
        if (step === 'leagues' && isStarting()) { shown.then(goToStartCard); return; } // the forms are behind the start card (U2a)
        shown.then(() => scrollToCard(document.getElementById(cfg.cardId), document.getElementById(cfg.focusId)));
    };

    // Fills one setup-checklist <li> (js/shared/ui/setupChecklist.js builds it, since 8A). The jump
    // button reads "Show me ↓" on the step's own tab and "Go to <tab> tab →" elsewhere.
    function renderSetupStep(id, step, done, text, how, activeTabId) {
        const li = document.getElementById(id);
        if (!li) return;
        const cfg = SETUP_STEPS[step];
        renderChecklistStep(li, {
            done, label: text, how,
            goLabel: activeTabId === cfg.tab + 'Tab' ? 'Show me ↓' : `Go to ${cfg.tabLabel} tab →`,
            goClass: 'mls-btn-sm',
            onGo: () => goToSetupStep(step),
        });
    }

    export function updatePulsePrompts() {
        // The three setup states. The checklist states them in words; the pulses below
        // highlight whichever card is next.
        const leagueCount = State.leagues.length;
        const activeLeague = getActiveLeague();
        const { leagues: hasLeagues, ros: hasRos, weekly: hasWeekly, weeklyNotNeeded } = setupState();

        const startCardShows = updateStartCard({ ros: hasRos }); // a new visitor's Dashboard, in place of the checklist (U2a)

        // Setup Checklist. A league and ROS rankings are the two steps it counts; Weekly rankings are
        // optional (the lineup uses ROS without them), so they're listed but not counted (improvements F56).
        // Dashboard shows it until both are in place; Roster shows its own step (ROS), and Lineup the
        // rankings steps while the league has none at all -- or the league step in their place, since
        // rankings are per-league and can't be added before one exists. Hidden on every other tab.
        const checklist = document.getElementById('setupChecklist');
        if (checklist) {
            const activeTab = document.querySelector('.tab-content.active');
            const activeTabId = activeTab ? activeTab.id : '';
            const needed = [hasLeagues, hasRos];
            const allDone = needed.every(Boolean);
            let visibleSteps = [];
            if (activeTabId === 'setupTab') visibleSteps = allDone || startCardShows ? [] : ['leagues', 'ros', 'weekly'];
            else if (activeTabId === 'rosterTab') visibleSteps = !hasLeagues ? ['leagues'] : (!hasRos ? ['ros'] : []);
            else if (activeTabId === 'lineupTab') visibleSteps = !hasLeagues ? ['leagues'] : (!hasRos && !hasWeekly ? ['ros', 'weekly'] : []);
            checklist.style.display = visibleSteps.length > 0 ? '' : 'none';
            [['setupStepLeagues', 'leagues'], ['setupStepRos', 'ros'], ['setupStepWeekly', 'weekly']].forEach(([id, step]) => {
                const li = document.getElementById(id);
                if (li) li.style.display = visibleSteps.includes(step) ? '' : 'none';
            });
            const title = document.getElementById('setupChecklistTitle');
            if (title) title.textContent = `Setup progress · ${needed.filter(Boolean).length} of ${needed.length} done`;
            renderSetupStep('setupStepLeagues', 'leagues', hasLeagues,
                hasLeagues ? `${leagueCount} league${leagueCount === 1 ? '' : 's'} synced` : 'Sync or create a league',
                "In Add/sync league, enter your Sleeper username and tap Import all my leagues. Not on Sleeper? Tap Create manual instead.",
                activeTabId);
            // Rankings belong to each league, so with several leagues the ROS/Weekly steps name
            // the active one -- otherwise switching to a new league reads as "1 of 3 done" for
            // the whole app. renderSetupStep appends labels as text, so no escaping needed.
            const forLeague = leagueCount > 1 && activeLeague ? ` for ${activeLeague.name || 'this league'}` : '';
            renderSetupStep('setupStepRos', 'ros', hasRos, `ROS rankings${forLeague}`,
                hasLeagues ? "Upload a .csv or .xlsx of rest-of-season rankings, or tap Auto-Fetch ROS rankings to pull market values." : null,
                activeTabId);
            renderSetupStep('setupStepWeekly', 'weekly', hasWeekly,
                weeklyNotNeeded ? `Weekly rankings${forLeague}: not needed for Best Ball` : `Weekly rankings${forLeague} (optional)`,
                hasLeagues ? "Upload this week's as a .csv or .xlsx, each week. Without them, the Lineup tab uses your ROS rankings." : null,
                activeTabId);
        }

        // Sync Button Pulse
        const syncBtn = document.getElementById('mainSyncBtn');
        if (syncBtn) syncBtn.classList.toggle('btn-pulse', !hasLeagues);

        // Dashboard Sync Card Pulse
        const syncCard = document.getElementById('setupSyncCard');
        if (syncCard) syncCard.classList.toggle('pulse-border', !hasLeagues);

        // Add/Sync League and Active League Requirements fold once a league exists (U4).
        renderSetupFolds();

        // Scout's Sleeper Sync banner: only while there are leagues and none is a synced Sleeper one (with
        // none at all, Top Available has the button: U2a); dismissing it still hides it for good (U4).
        const syncBanner = document.getElementById('sleeperSyncBanner');
        if (syncBanner) {
            let dismissed = false;
            try { dismissed = localStorage.getItem(KEYS.mls.hideSleeperSyncBanner) === 'true'; } catch (e) { /* shown */ }
            syncBanner.style.display = dismissed || !hasLeagues || State.leagues.some(isFullyMappedLeague) ? 'none' : 'flex';
        }

        // The restore card (S45): only while nothing is added yet.
        const restoreCard = document.getElementById('restoreCard');
        if (restoreCard) restoreCard.hidden = hasLeagues;

        updateSeasonBackup();

        // ROS Rankings Pulse
        const rosCard = document.getElementById('rosRankingsCard');
        if (rosCard) rosCard.classList.toggle('pulse-border', hasLeagues && !hasRos);

        // Weekly Rankings Pulse
        const weeklyCard = document.getElementById('weeklyRankingsCard');
        if (weeklyCard) weeklyCard.classList.toggle('pulse-border', hasLeagues && !hasRos && !hasWeekly);

        // Navigation Element Pulses (Only Logo, and only when NOT on Dashboard tab)
        const setupNav = document.querySelector('.logo-container');
        const setupTab = document.getElementById('setupTab');
        
        if (setupNav) {
            setupNav.classList.remove('nav-pulse');
            // Only pulse the logo if they have zero leagues AND they are currently on another tab
            if (State.leagues.length === 0 && setupTab && !setupTab.classList.contains('active')) {
                setupNav.classList.add('nav-pulse');
            }
        }
    }

    // Runs `fn` after the page has painted: start-up runs at the load event, when the stylesheets are in, so the frame
    // after it is the first paint (or a later one); two frames later the browser has drawn it. A background tab draws no
    // frames until it's shown, so it also runs after 3 s at the latest.
    function afterFirstPaint(fn) {
        let done = false;
        const run = () => { if (!done) { done = true; fn(); } };
        requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(run, 0)));
        setTimeout(run, 3000);
    }

    export const onload = function() {
        renderToolFolds(); // before the page is put back where you left it: an open card is part of its height
        initJumpRows();
        tips.start(!!(State.leagues.length || State.rosRankings.length || State.weeklyRankings.length));
        initManualAddForm();
        syncTradePicker();
        loadOnUse();
        attachPlayerAutocomplete(document.getElementById('simPlayerSearch'), (p) => {
            lookupSimPlayer(p);
        }, { searchBar: true });
        attachScoutSuggestionHandler('waiverOutput');
        attachScoutSuggestionHandler('tradeOutput');
        populateEarlyGameDropdown();
        refreshLeagueDropdown();
        // State starts from the flat global rankings keys -- the last upload for ANY league --
        // and only switchActiveLeague() used to replace them with the active league's own set.
        // So after a reload, a league on set A showed set B's players until you switched away
        // and back, while its dropdown (and now the card header) said A. Hydrate up front, per
        // type, from the league's own rankings (a saved set that still exists, or legacy data).
        // A league with none of its own loads none, the same as switching to it, whenever any
        // league has rankings of that type of its own: keeping the global copy there let a new
        // league pick up another league's rankings after a reload, and its first save copied
        // them into its legacy slots (improvements F4, owner's choice). The global copy is kept
        // only when no league has any of its own (a setup from before per-league rankings,
        // where it's the only copy).
        {
            const bootLeague = getActiveLeague() || State.leagues[0] || null;
            if (bootLeague) {
                ['ros', 'weekly'].forEach(t => {
                    const cfg = RANKING_TYPE_CONFIG[t];
                    const own = getLeagueRankings(bootLeague, t);
                    if (own) {
                        State[cfg.stateKey] = [...own.data];
                        State[cfg.updatedAtKey] = own.updatedAt;
                    } else if (State.leagues.some(l => getLeagueRankings(l, t))) {
                        State[cfg.stateKey] = [];
                        State[cfg.updatedAtKey] = null;
                    }
                });
            }
        }
        updateRankingsMetaDisplay();
        // Market data persists across reloads, but this was only ever called right after a
        // fetch/upload -- so on a fresh page load the Trade Finder showed no count or age at all.
        updateMarketMetaDisplay();
        generateSoSGrid();
        checkForDraftStrategistHandoff();
        applyMarketSettingsToUI();
        applyTradeSettingsToUI();
        applyLineupSettingsToUI();
        applySimSettingsToUI();
        applyRecapLinesToUI();
        applyWaiverScanSettingsToUI();
        // The switches that are in two places (improvements S52 round 8): Bye Crunch and Early Games' schedule.
        syncByeCrunchToggles();
        syncEarlyFromScheduleToggles();
        // Starter alerts (improvements N2): the Settings controls, and the first check's timer if they're on.
        initStarterAlerts();
        updatePulsePrompts();
        // The NFL week from Sleeper, then the week's kickoff times from the scores feed (refreshCurrentNflWeek chains them),
        // only once the page has painted (owner's choice, improvements S17): on a first visit their ~22 KB and two new
        // connections were competing with the stylesheets and the logo on a slow phone.
        afterFirstPaint(() => refreshCurrentNflWeek().then(updateSeasonBackup));
        // Leagues saved on an earlier visit: ask the browser to keep them (F55); a new one asks when it's saved (save.js).
        if (State.leagues.length) keepStorage();
        // Manual players from before S49, and any whose lookup failed last time.
        afterFirstPaint(matchNewManualPlayers);
        // Dynasty sets with no market saved beside them yet (improvements S25): nothing to ask once each has one.
        afterFirstPaint(() => ensureMarketMoves({ activeToo: false }));
        // Scout's and the Simulator's code, which start-up leaves out (improvements S20).
        afterFirstPaint(prefetchLazyCode);
        // A page left open across the week change picks up the new week when you come back (improvements F24).
        initWeekWatch();
        if (typeof renderSyncLogs === 'function') renderSyncLogs();

        // None open, or one that isn't here: a full browser can keep the open league's id without the league (F40).
        if (State.leagues.length > 0 && !getActiveLeague()) {
            State.activeLeagueId = State.leagues[0].leagueId;
        }
        if (State.activeLeagueId) {
            const leagueSelect = document.getElementById('headerLeagueSelect');
            if (leagueSelect) leagueSelect.value = State.activeLeagueId;
            syncHeaderLeagueLabel();
            loadActiveLeagueData();
        }
        // Deep link: open the tab named in the URL hash (a reload, or a shared #lineup link),
        // else the Dashboard. skipHistory + replaceState instead of a push: pushing here added
        // a second history entry on every page load, so the first Back press went nowhere.
        // Stamping this entry with its tab also means Back to it restores the right tab.
        const initialTab = getTabFromHash() || 'setup';
        showTab(initialTab, true, { instant: true });
        // A Guide section's address (#guide-trade-analyzer, improvements G1) stays as it is.
        history.replaceState({ tab: initialTab }, '', initialTab === 'guide' && guideSectionFromHash() ? window.location.hash : `#${initialTab}`);

        // Last line of init on purpose: tells the safety net in js/boot.js that this module --
        // and every module it imports -- evaluated all the way through and the page is
        // genuinely usable, so a later uncaught error gets logged instead of covering a
        // working screen with the fatal-boot banner. If any of the seven files in this
        // module graph 404s, or anything above throws, this never runs and the banner stays
        // armed, which is exactly the behavior we want.
        if (typeof window.markAppReady === 'function') window.markAppReady();
    };


    // --- STARTUP CLEANUP ---
document.addEventListener('DOMContentLoaded', () => {
    // Keys MLS no longer uses (RETIRED_KEYS in keys.js), so a leftover copy doesn't stay in
    // this browser or ride along in every backup. Idempotent.
    RETIRED_KEYS.mls.forEach(k => { try { localStorage.removeItem(k); } catch (e) {} });

    // Tooltip tap/keyboard handling moved to js/shared/ui/tooltips.js, shared with MDS
    // and T-Score. The per-icon listeners that lived here only covered icons present at load.
});
