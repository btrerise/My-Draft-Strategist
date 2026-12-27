// Moved from js/mds.js in refactor chunk 2A:
// INITIALIZE SETTINGS INPUTS (settings form, save, reset picks).
import { State, getActiveDraft, saveActiveDraftState, saveAndRenderDraftState } from './state.js';
import { renderBoard } from './tracker.js';
import { KEYS } from '../shared/storage/keys.js';
import { clearFieldError } from '../shared/ui/fieldError.js';
import { saveEntries } from './save.js';
import { flashButton } from '../shared/ui/flashButton.js';
import { showConfirm } from '../shared/ui/confirm.js';
import { showToast } from '../shared/ui/toast.js';
import { isLinearDraft } from '../shared/draftOrder.js';
import { isAuction } from './auction.js';
import { isSleeperDraft } from './cardFacts.js';

    // --- INITIALIZE SETTINGS INPUTS ---
    export function initSettingsUI() {
        const setVal = (id, val) => { const el = document.getElementById(id); if (el) el.value = val; };
        const setCheck = (id, val) => { const el = document.getElementById(id); if (el) el.checked = val; };

        let draft = getActiveDraft();

        // The open Sleeper draft's, else yours (which "Find my drafts" saves).
        const yours = localStorage.getItem(KEYS.mds.username) || "";
        const its = draft && draft.username !== "Manual" ? draft.username || "" : "";
        setVal('sleeperUsername', draft && isSleeperDraft(draft) ? its || yours : yours || its);
        setVal('sleeperDraftId', draft && !draft.draftId.startsWith('manual_') && !draft.draftId.startsWith('draft_') ? draft.draftId : (localStorage.getItem(KEYS.mds.draftId) || ""));
        ['sleeperUsername', 'sleeperDraftId'].forEach(id => clearFieldError(document.getElementById(id)));
        setVal('targetList', localStorage.getItem(KEYS.mds.targets) || "");
        setVal('avoidList', localStorage.getItem(KEYS.mds.avoids) || "");
        setVal('dartList', localStorage.getItem(KEYS.mds.darts) || "");
        setCheck('stackToggle', localStorage.getItem(KEYS.mds.stacks) === 'true');
        setCheck('byeWarningToggle', localStorage.getItem(KEYS.mds.byeWarnings) === 'true');
        setCheck('tscoreToggle', localStorage.getItem(KEYS.mds.tscore) === 'true');
        
        let settings = draft ? draft.settings : { teams: 12, rounds: 15, is3RR: false };
        fillOrderToggles(draft);
        let limits = draft ? draft.limits : { QB: 1, RB: 2, WR: 3, TE: 1, FLEX: 1, SFLEX: 0, K: 1, DEF: 1, BENCH: 5, TOTAL: 15 };

        setVal('leagueTeams', settings.teams || 12);
        setVal('leagueRounds', settings.rounds || 15);
        setVal('limitQB', limits.QB);
        setVal('limitRB', limits.RB);
        setVal('limitWR', limits.WR);
        setVal('limitTE', limits.TE);
        setVal('limitFLEX', limits.FLEX);
        setVal('limitSFLEX', limits.SFLEX);
        setVal('limitK', limits.K !== undefined ? limits.K : 1);
        setVal('limitDEF', limits.DEF !== undefined ? limits.DEF : 1);
        setVal('limitBENCH', limits.BENCH);
    }

    export function updateTotalRounds() {
        const getNum = id => parseInt(document.getElementById(id)?.value) || 0;
        const total = getNum('limitQB') + getNum('limitRB') + getNum('limitWR') + getNum('limitTE') + getNum('limitFLEX') + getNum('limitSFLEX') + getNum('limitK') + getNum('limitDEF') + getNum('limitBENCH');
        const roundsEl = document.getElementById('leagueRounds');
        if (roundsEl) roundsEl.value = total;
    }

    // The two draft order switches, as the draft has them. A Live Sync check that changes them calls this too: saving any
    // setting reads the switches back.
    export function fillOrderToggles(draft) {
        const linear = document.getElementById('linearDraftToggle');
        const reversal = document.getElementById('thirdRoundReversalToggle');
        if (linear) linear.checked = isLinearDraft(draft || undefined);
        if (reversal) reversal.checked = !!draft?.settings?.is3RR;
        updateOrderToggles();
    }

    // Third-round reversal means nothing when every round runs the same way.
    export function updateOrderToggles() {
        const linear = document.getElementById('linearDraftToggle');
        const reversal = document.getElementById('thirdRoundReversalToggle');
        if (!linear || !reversal) return;
        reversal.disabled = linear.checked;
        if (linear.checked) reversal.checked = false;
    }

    /**
     * Keeps the draft form's username and draft ID, for a sync that uses them. The username says whose drafts the Dashboard
     * lists, so a draft synced as someone else, whose name the form fills in by itself, doesn't replace yours (improvements S42).
     */
    export function saveSleeperLogin() {
        const typed = document.getElementById('sleeperUsername')?.value.trim() || "";
        const entries = [[KEYS.mds.draftId, document.getElementById('sleeperDraftId')?.value.trim() || ""]];
        if (typed && (!localStorage.getItem(KEYS.mds.username) || typed !== getActiveDraft()?.username)) entries.push([KEYS.mds.username, typed]);
        saveEntries(entries);
    }

    export const saveSettings = function(btnElement, skipRender = false) {
        const getVal = id => document.getElementById(id)?.value.trim() || "";
        const getCheck = id => document.getElementById(id)?.checked || false;

        let saved = saveEntries([
            [KEYS.mds.targets, document.getElementById('targetList')?.value || ""],
            [KEYS.mds.avoids, document.getElementById('avoidList')?.value || ""],
            [KEYS.mds.darts, document.getElementById('dartList')?.value || ""],
            [KEYS.mds.stacks, String(getCheck('stackToggle'))],
            [KEYS.mds.byeWarnings, String(getCheck('byeWarningToggle'))],
            [KEYS.mds.tscore, String(getCheck('tscoreToggle'))],
        ]);

        let draft = getActiveDraft();
        if (draft) {
            draft.settings = {
                teams: parseInt(getVal('leagueTeams')) || 12,
                rounds: parseInt(getVal('leagueRounds')) || 15,
                is3RR: getCheck('thirdRoundReversalToggle'),
                // Sleeper's type, or this form's switch; one that isn't known stays unknown. An auction has no order to switch.
                type: isAuction(draft) ? 'auction' : getCheck('linearDraftToggle') ? 'linear' : isLinearDraft(draft) ? 'snake' : draft.settings?.type
            };
            draft.limits = {
                QB: parseInt(getVal('limitQB')) || 0,
                RB: parseInt(getVal('limitRB')) || 0,
                WR: parseInt(getVal('limitWR')) || 0,
                TE: parseInt(getVal('limitTE')) || 0,
                WT: draft.limits?.WT || 0,
                WRRB: draft.limits?.WRRB || 0, // like WT: set by Sleeper sync, not editable here
                FLEX: parseInt(getVal('limitFLEX')) || 0,
                SFLEX: parseInt(getVal('limitSFLEX')) || 0,
                K: parseInt(getVal('limitK')) || 0,
                DEF: parseInt(getVal('limitDEF')) || 0,
                BENCH: parseInt(getVal('limitBENCH')) || 0,
            };
            draft.limits.TOTAL = draft.limits.QB + draft.limits.RB + draft.limits.WR + draft.limits.TE + draft.limits.WT + draft.limits.WRRB + draft.limits.FLEX + draft.limits.SFLEX + draft.limits.K + draft.limits.DEF + draft.limits.BENCH;
            saved = saveActiveDraftState() && saved;
        }

        if (!skipRender) renderBoard();
        if (btnElement) flashButton(btnElement, saved ? "Settings saved" : "Not saved", !saved);
    };

    export const resetPicksOnly = async function() {
        let draft = getActiveDraft();
        if (!draft) return;
        const what = isAuction(draft) ? 'This clears every player bought.' : 'This puts the draft back at pick 1.01.';
        if (await showConfirm(`${what} Your rankings and settings aren't affected.`, { title: `Reset picks in ${draft.name}?`, confirmText: 'Reset picks', danger: true })) {
            draft.draftedPlayers = [];
            draft.myTeam = [];
            draft.rawDraftPicks = [];
            draft.totalPicks = 0;
            draft.complete = false;
            saveAndRenderDraftState();
            
            // The timeout ensures the heavy DOM render doesn't swallow the animation
            setTimeout(() => {
                showToast(isAuction(draft) ? 'Draft picks reset' : 'Draft picks reset to 1.01');
            }, 100);
        }
    };
