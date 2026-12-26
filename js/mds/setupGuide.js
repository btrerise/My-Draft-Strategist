// The Dashboard's setup, Draft Strategist's version of Lineup Strategist's updatePulsePrompts (js/mls/init.js): what's
// done, the new visitor's start card, and the way to a step from anywhere. The steps themselves are drawn by
// setupSteps.js, the drafts by draftsCard.js (improvements S42; until then this was refactor 8A's Setup Progress checklist).
// No load-time side effects. renderBoard (tracker.js) and showTab (ui.js) call updateSetupGuidance, so it follows every
// change to the rankings, the active draft and the ADP, and every tab switch.
import { State, getActiveDraft } from './state.js';
import { showTab } from './main.js';
import { goToDraftForm, showDrafts } from './draftsCard.js';
import { renderSetupSteps } from './setupSteps.js';
import { scrollToCard } from '../shared/ui/setupChecklist.js';

    // --- SETUP GUIDANCE ---
    // Where each step gets done on the Dashboard: the form to open and the control to focus. The draft's form has two
    // homes (goToDraftForm).
    const SETUP_STEPS = {
        rankings: { cardId: 'setupRankingsCard', focusId: 'quickStartBtn' },
        adp:      { cardId: 'setupAdpCard',      focusId: 'adpFormatSelect' },
    };

    // A player has an ADP once Quick-Start, Fetch Market Value, the manual paste or an ADP
    // column in the uploaded file gave it one. The import writes "-" for none.
    function hasAdp(p) {
        return p.adp !== undefined && p.adp !== null && p.adp !== '' && p.adp !== '-';
    }

    // The three setup states, read from State. The draft step counts as done once the active
    // draft is one the user added (synced from Sleeper or Create Manual Draft), not the
    // built-in "Main Draft" (draft_default) every new user starts on (ensureDefaultDraft).
    export function getSetupState() {
        const draft = getActiveDraft();
        return {
            rankings: State.players.length > 0,
            draft: !!draft && draft.draftId !== 'draft_default',
            adp: State.players.some(hasAdp),
            playerCount: State.players.length,
            draftName: draft ? draft.name : '',
        };
    }

    // --- START CARD (improvements U2b) ---
    // What a new visitor sees in place of the whole Dashboard. On <html>, so the page's inline script can set it before
    // the first paint; css/mds.css (START CARD) shows and hides by it.
    //   mds-starting  nothing is set up, and the full forms weren't asked for
    //   mds-ready     Quick-Start on the card has just loaded players: the way to the Tracker, once, until they leave
    //   neither       the drafts and the setup steps
    let stage = null;
    let formsAsked = false;
    let readyPool = null; // the players it says are loaded: another upload or Quick-Start ends the card

    function updateStartCard(s) {
        const onSetup = !!document.getElementById('setupTab')?.classList.contains('active');
        const isNew = !s.rankings && State.drafts.every(d => d.draftId === 'draft_default');
        const was = stage;
        if (isNew) stage = formsAsked ? null : 'starting';
        else if (s.rankings && !s.draft && onSetup && (was === 'starting' || (was === 'ready' && State.players === readyPool))) stage = 'ready';
        else stage = null;

        const card = document.getElementById('startCard');
        const hadFocus = !!card && card.contains(document.activeElement);
        document.documentElement.classList.toggle('mds-starting', stage === 'starting');
        document.documentElement.classList.toggle('mds-ready', stage === 'ready');
        if (stage !== 'ready' || !card) return;
        document.getElementById('startReadyTitle').textContent = `${s.playerCount} player${s.playerCount === 1 ? '' : 's'} loaded`;
        if (was === 'ready') return;
        readyPool = State.players;
        const format = document.getElementById('startFormat');
        document.getElementById('startReadyFrom').textContent = `${format.options[format.selectedIndex].text}, from Fantasy Football Calculator.`;
        window.scrollTo(0, 0);
        // The button just used is gone.
        if (hadFocus) document.getElementById('startTrackerBtn').focus({ preventScroll: true });
    }

    // Swaps the start card for the full forms, for the rest of the visit. False when they were already showing.
    export function showSetupForms() {
        if (stage !== 'starting') return false;
        formsAsked = true;
        updateSetupGuidance();
        return true;
    }

    // The card's "Upload or paste my own rankings"
    export function startUpload() {
        showSetupForms();
        document.getElementById('setupRankingsCard').open = true;
        scrollToCard(document.getElementById('uploadOwn'), document.getElementById('fileInput'));
    }

    // Takes the user to a step on the Dashboard: switches tabs if needed, opens the step's form, scrolls to it and
    // focuses its first control. mode: the draft form's (draftsCard.js, setDraftForm).
    export const goToSetupStep = function(step, mode) {
        const cfg = SETUP_STEPS[step];
        if (!cfg && step !== 'draft') return;
        showSetupForms();
        const setupTab = document.getElementById('setupTab');
        // After the tab switch has landed (it can animate, improvements S16), or its scroll to the top
        // would undo this one.
        const shown = setupTab && !setupTab.classList.contains('active') ? showTab('setup') : Promise.resolve();
        shown.then(() => {
            if (!cfg) { goToDraftForm(mode); return; }
            const card = document.getElementById(cfg.cardId);
            card.open = true;
            scrollToCard(card.parentElement, document.getElementById(cfg.focusId));
        });
    };

    export function updateSetupGuidance() {
        const s = getSetupState();
        updateStartCard(s);
        showDrafts();
        renderSetupSteps(s, { autoOpen: !stage });
        // Filled in: the page's inline script kept them unseen until now, so nothing jumps.
        document.documentElement.classList.remove('mds-loading');

        // The restore card (S45): only while nothing is set up yet.
        const restoreCard = document.getElementById('restoreCard');
        if (restoreCard) restoreCard.hidden = s.rankings || s.draft;

        // Logo pulse: only while no rankings are loaded (the Tracker, Team and Board tabs are
        // empty without them) and only when you're on another tab.
        const logo = document.querySelector('.logo-container');
        const setupTab = document.getElementById('setupTab');
        if (logo) logo.classList.toggle('nav-pulse', !s.rankings && !!setupTab && !setupTab.classList.contains('active'));
    }
