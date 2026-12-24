// START CARD (improvements U2a): what a new visitor sees in place of the long Dashboard: add your leagues, get rankings,
// open the lineup. Its state is a class on <html>, so lineup/index.html's inline script can set it before the first paint;
// css/mls.css (START CARD) shows and hides by it.
//   mls-starting  no leagues, and the full forms weren't asked for
//   mls-ready     leagues were just added on it: step 2, then the way to the lineup, once, until they leave the Dashboard
//   neither       the Dashboard as it always was
import { showToast } from '../shared/ui/toast.js';
import { dismissBanner } from '../shared/ui/banners.js';
import { KEYS } from '../shared/storage/keys.js';
import { scrollToCard } from '../shared/ui/setupChecklist.js';
import { getActiveLeague } from './helpers.js';
import { updatePulsePrompts } from './init.js';
import { importAllSleeperLeagues } from './leagues/importAll.js';
import { isManualLeague } from './leagues/manualInjuries.js';
import { openSetupFold } from './leagues/setupFolds.js';
import { createManualLeague } from './leagues/sync.js';
import { showTab, updateDrawerActiveState } from './nav.js';
import { updateRankingsMetaDisplay } from './rankings/engine.js';
import { filledText } from './rankings/marketFormats.js';
import { loadMarketRankingsForLeagues, redoLineups } from './rankings/marketForLeagues.js';
import { saveQuietly } from './save.js';
import { leagueMarketFormat } from './scout/marketDisconnect.js';
import { State } from './state.js';

const byId = (id) => document.getElementById(id);

let stage = null; // 'starting', 'rankings' (step 2), 'loaded', or null
let formsAsked = false;
let appReady = false;
let finding = false; // the import adds leagues one by one; the card waits for the last
let loadedFrom = ''; // what "Rankings loaded" says; only after Use market rankings

function nextStage(hasRos) {
    if (finding) return stage;
    if (!State.leagues.length) return formsAsked ? null : 'starting';
    if (!stage || !byId('setupTab')?.classList.contains('active')) return null;
    if (!hasRos) return 'rankings';
    return loadedFrom ? 'loaded' : null;
}

// From updatePulsePrompts (init.js), which every change to the leagues, rankings and tab goes through. True while the card
// shows, in place of Setup Progress.
export function updateStartCard({ ros }) {
    const was = stage;
    stage = nextStage(ros);
    const card = byId('startCard');
    if (!card) return false;
    if (stage === 'starting' || stage === null) loadedFrom = '';
    const root = document.documentElement.classList;
    // Find my leagues is disabled while it works, which drops the focus.
    const hadFocus = card.contains(document.activeElement) || (was === 'starting' && document.activeElement === document.body);
    root.toggle('mls-starting', stage === 'starting');
    if (!appReady) {
        appReady = true;
        // Sent while the app was still loading (lineup/index.html's inline script kept it).
        if (stage === 'starting') setTimeout(() => card.querySelector('form[data-sent]')?.requestSubmit(), 0);
    }
    root.toggle('mls-ready', stage === 'rankings' || stage === 'loaded');
    // Added from the card, which links the Guide: the Dashboard doesn't ask again (Benton's pick).
    if (was === 'starting' && State.leagues.length) hideGuideBanner();
    if (stage === null || stage === 'starting') return stage !== null;

    const n = State.leagues.length;
    byId('startLeaguesTitle').textContent = `${n} league${n === 1 ? '' : 's'} added`;
    byId('startRankings').hidden = stage !== 'rankings';
    byId('startLoaded').hidden = stage !== 'loaded';
    byId('startLoadedFrom').textContent = loadedFrom;
    byId('startLineupBtn').textContent = needsPlayers() ? 'Add my players' : 'Open my lineup';
    if (stage !== was) {
        window.scrollTo({ top: 0, behavior: 'instant' });
        // The button just used is gone.
        if (hadFocus) byId(stage === 'loaded' ? 'startLineupBtn' : 'startMarketBtn').focus({ preventScroll: true });
    }
    return true;
}

function hideGuideBanner() {
    dismissBanner('guideBanner');
    saveQuietly(KEYS.mls.hideGuideBanner, 'true');
}

// A league made by hand has nobody on it yet, so there's no lineup to open.
function needsPlayers() {
    const league = getActiveLeague();
    return isManualLeague(league) && !(league.roster || []).length;
}

export const isStarting = () => stage === 'starting';

// Swaps the card for the full forms, for the rest of the visit.
export function showSetupForms() {
    if (stage !== 'starting') return;
    formsAsked = true;
    updatePulsePrompts();
}

// To the card's own field, from "Add my leagues" on an empty tab and Setup Progress.
export function goToStartCard() {
    window.scrollTo({ top: 0, behavior: 'instant' });
    byId(byId('startSleeper').hidden ? 'startLeagueName' : 'startUsername').focus({ preventScroll: true });
}

// "Not on Sleeper?" and back
export function startByHand(byHand) {
    byId('startSleeper').hidden = byHand;
    byId('startByHand').hidden = !byHand;
    byId(byHand ? 'startLeagueName' : 'startUsername').focus();
}

// Under the username field, until the next try; '' clears it. The field gets the focus, unless they've moved on.
function showUserError(text) {
    const el = byId('startUserError');
    const input = byId('startUsername');
    el.textContent = text;
    el.hidden = !text;
    input.removeAttribute('aria-invalid');
    if (!text) return;
    input.setAttribute('aria-invalid', 'true');
    if (byId('setupTab').classList.contains('active')) input.focus();
}

// Import All My Leagues, by the card's username.
export async function startFindLeagues() {
    if (finding) return;
    const input = byId('startUsername');
    showUserError('');
    if (!input.value.trim()) { showUserError('Type your Sleeper username first.'); return; }
    byId('sleeperUsername').value = input.value.trim();
    let error = '';
    finding = true;
    input.readOnly = true;
    try {
        await importAllSleeperLeagues(byId('startFindBtn'), { quiet: true, onError: (text) => { error = text; } }); // the card says how many
    } finally {
        finding = false;
        input.readOnly = false;
        updatePulsePrompts();
        if (error) showUserError(error);
    }
}

export function startCreateLeague() {
    byId('newLeagueName').value = byId('startLeagueName').value;
    createManualLeague();
    if (State.leagues.length) byId('startLeagueName').value = '';
}

let loading = false;
export async function startMarketRankings() {
    if (loading) return;
    loading = true;
    const btn = byId('startMarketBtn');
    btn.setAttribute('aria-disabled', 'true'); // not disabled: it keeps the focus for the next step's button
    btn.classList.add('mls-btn-busy');
    btn.textContent = 'Getting rankings…';
    try {
        const filled = await loadMarketRankingsForLeagues();
        if (!filled) return;
        if (filled.length) loadedFrom = filledText(filled.map(leagueMarketFormat));
        updateRankingsMetaDisplay(); // and with it this card
        redoLineups(filled);
    } catch (err) {
        console.warn('Market rankings:', err);
        showToast(`Could not load market rankings.\n\n${err.message}`, { isError: true });
    } finally {
        loading = false;
        btn.removeAttribute('aria-disabled');
        btn.classList.remove('mls-btn-busy');
        btn.textContent = 'Use market rankings';
    }
}

export function startSkip() {
    stage = null;
    updatePulsePrompts();
    byId('setupStepRos')?.querySelector('button')?.focus({ preventScroll: true });
}

export function startOpenLineup() {
    if (needsPlayers()) {
        openSetupFold('reqs');
        const add = byId('manualAddCard');
        add.querySelector('details').open = true;
        scrollToCard(add, byId('manualName'));
        return;
    }
    updateDrawerActiveState('lineup');
    // To the lineup itself: with no Weekly rankings, that card is open above it and fills a phone's screen.
    showTab('lineup').then(() => byId('optimalLineupContainer').closest('.settings-card').scrollIntoView({ behavior: 'instant', block: 'start' }));
}
