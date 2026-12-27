// Moved from js/mds.js in refactor chunk 2A:
// STATE MANAGEMENT and INITIALIZE DEFAULT DRAFT FALLBACK, plus
// draftPlayer/undoDraft, which sat at the end of the Sleeper section.
// readJSON is js/boot.js's window.readJSON (boot.js is a plain script, so it can't be imported).
import { draftPoolKey, keepOpenPool, readDraftPlayerPool, savePlayerPool } from './storage.js';
import { initSettingsUI } from './settings.js';
import { saveDrafts, saveQuietly } from './save.js';
import { renderBoard } from './tracker.js';
import { KEYS } from '../shared/storage/keys.js';
import { toggleAutoSync } from './main.js';
import { showToast } from '../shared/ui/toast.js';
import { rollText } from '../shared/ui/viewTransition.js';

    // --- STATE MANAGEMENT ---
    export const State = {
        players: readJSON(KEYS.mds.players, []),
        drafts: readJSON(KEYS.mds.drafts, []),
        activeDraftId: localStorage.getItem(KEYS.mds.activeDraftId) || null,
        // When the open draft's rankings and market values are from: set below.
        rankingsMeta: null,
        adpMeta: null,
        activePosFilter: 'ALL',
        autoSyncTimer: null,
        // Health of the live-draft poll, so the LIVE pill can tell the truth about it.
        // lastLiveSyncAt is the last tick that actually came back from Sleeper (a tick with
        // no new picks still counts -- we heard from them); liveSyncFailStreak is how many
        // silent ticks have failed back to back since then.
        lastLiveSyncAt: null,
        liveSyncFailStreak: 0,
        deferredPrompt: null,
        touchStartX: 0,
        touchEndX: 0
    };

    // The open draft's own pool comes first: with storage full, the shared copy can still be the last draft's (F59).
    State.players = readDraftPlayerPool(State.drafts.find(d => d.draftId === State.activeDraftId)) || State.players;

    // --- WHEN THE LIST IS FROM (improvements S42) ---
    // Each draft has its own rankings, so each keeps their dates: draft.rankingsMeta and draft.adpMeta. State and the shared
    // keys hold the open draft's, beside its list. A draft saved before S42 has none: with several drafts nobody knows
    // whose the shared date was, so it's only used when there's one.
    const LIST_META = { rankingsMeta: KEYS.mds.meta, adpMeta: KEYS.mds.adpMeta };
    {
        const open = State.drafts.find(d => d.draftId === State.activeDraftId) || State.drafts[0];
        for (const [name, key] of Object.entries(LIST_META)) {
            const known = !open || name in open;
            State[name] = open?.[name] ?? (!open || (!known && State.drafts.length === 1) ? readJSON(key, null) : null);
            if (open) open[name] = State[name];
            // Someone else's date: gone, or it would be this draft's once it's the only one left.
            if (!State[name]) localStorage.removeItem(key);
        }
    }
    /** For a draft that starts from the list on screen, or gets it. */
    export const listMeta = () => ({ rankingsMeta: State.rankingsMeta, adpMeta: State.adpMeta });
    /** The shared keys, to save with the shared copy of the list (savePlayerPool's `also`). */
    export const listMetaEntries = () => Object.entries(LIST_META).map(([name, key]) => [key, JSON.stringify(State[name])]);

    // --- INITIALIZE DEFAULT DRAFT FALLBACK ---
    export function ensureDefaultDraft() {
        if (State.drafts.length === 0) {
            const defaultDraft = {
                draftId: 'draft_default',
                name: 'Main Draft',
                username: localStorage.getItem(KEYS.mds.username) || '',
                settings: readJSON(KEYS.mds.draftSettings, { teams: 12, rounds: 15 }),
                limits: readJSON(KEYS.mds.limits, { QB: 1, RB: 2, WR: 3, TE: 1, FLEX: 1, SFLEX: 0, K: 1, DEF: 1, BENCH: 5, TOTAL: 15 }),
                draftedPlayers: readJSON(KEYS.mds.drafted, []),
                myTeam: readJSON(KEYS.mds.myTeam, []),
                rawDraftPicks: readJSON(KEYS.mds.rawPicks, []),
                totalPicks: parseInt(localStorage.getItem(KEYS.mds.totalPicks)) || 0,
                ...listMeta(),
                queue: []
            };
            State.drafts = [defaultDraft];
            State.activeDraftId = 'draft_default';
            // Nothing of yours is in it yet, so a full storage isn't worth a message here (F59).
            saveQuietly(KEYS.mds.drafts, JSON.stringify(State.drafts));
            saveQuietly(KEYS.mds.activeDraftId, 'draft_default');
        } else if (!State.activeDraftId || !State.drafts.some(d => d.draftId === State.activeDraftId)) {
            State.activeDraftId = State.drafts[0].draftId;
            saveQuietly(KEYS.mds.activeDraftId, State.activeDraftId);
        }
    }

    export function getActiveDraft() {
        ensureDefaultDraft();
        return State.drafts.find(d => d.draftId === State.activeDraftId) || State.drafts[0];
    }

    // PERSISTENCE ONLY -- deliberately does NOT render. This used to end with renderBoard() +
    // renderDraftMatrix() + renderDraftRecap(), which meant every one of the dozen callers
    // below repainted the entire app whether or not anything visible had changed, and meant
    // the grid and recap rendered TWICE per mutation, since renderBoard() already calls both
    // of them itself at its tail. It also silently defeated saveSettings' own `skipRender`
    // flag, which could never actually skip a render while the save it wrapped performed one.
    //
    // Callers that genuinely need the UI updated now say so, either by calling renderBoard()
    // themselves (several already did, and were paying for the duplicate) or via
    // saveAndRenderDraftState() below. renderBoard() stays the single full-render entry point
    // -- it still fans out to the grid and recap -- so a mutation is now one save and one
    // paint instead of one call that always did both, twice.
    export function saveActiveDraftState(opts) {
        let activeDraft = getActiveDraft();
        // This used to do `activeDraft.players = [...State.players]` here, which is what put
        // every profile's whole pool into the KEYS.mds.drafts blob below. Pools now live under their
        // own keys and are written by savePlayerPool() when they actually change -- see the
        // storage notes at the top of this file. The delete keeps a v1-format draft (one whose
        // migration was deferred) from silently re-persisting its inline copy.
        if (activeDraft && activeDraft.players) {
            // Only reachable when the migration was deferred (it failed, so the drafts loaded
            // in v1 format). Rescue the inline pool to its own key BEFORE dropping it, or this
            // write would slim the draft down and take the only copy with it -- leaving the
            // profile to fall back to the shared global pool, i.e. silently inheriting
            // whichever rankings another profile last loaded. Guarded so it can never
            // overwrite a key that already holds the newer copy.
            try {
                if (Array.isArray(activeDraft.players) && activeDraft.players.length > 0
                    && !localStorage.getItem(draftPoolKey(activeDraft.draftId))) {
                    localStorage.setItem(draftPoolKey(activeDraft.draftId), JSON.stringify(activeDraft.players));
                }
                delete activeDraft.players;
            } catch (e) {
                // Couldn't write the rescue copy, so keep the inline one rather than dropping
                // both. KEYS.mds.drafts stays fat for now; the migration retries on the next load.
                console.warn('Deferred pool rescue failed; keeping inline copy for now.', e);
            }
        }
        // Never throws: a full storage says so, and the caller still draws the change (F59).
        return saveDrafts(State.drafts, State.activeDraftId, opts);
    }

    // The common "I changed draft state and the screen needs to reflect it" pairing. Exists so
    // the intent is visible at the call site rather than being an invisible side effect of
    // saving -- and so the sites that DON'T need a paint can simply not call it.
    export function saveAndRenderDraftState() {
        saveActiveDraftState();
        renderBoard();
    }

    export function refreshDraftDropdown() {
        const select = document.getElementById('draftProfileSelect');
        if (!select) return;
        // Built as Option elements rather than an HTML string. Draft names are typed by the
        // user or taken from Sleeper (a league's or draft's name, set by whoever runs it), so
        // markup in one would otherwise run as script. Option's text and value are plain strings.
        select.textContent = '';
        State.drafts.forEach(d => {
            const isActive = d.draftId === State.activeDraftId;
            select.appendChild(new Option(d.name, d.draftId, isActive, isActive));
        });
        if (!select.options.length) select.appendChild(new Option('No drafts', ''));
        // The name shown is the label laid over the drop-down (css/base.css, HEADER PICKER; improvements M2).
        const label = document.getElementById('draftProfileLabel');
        const opt = select.options[select.selectedIndex];
        if (label) label.textContent = opt ? opt.textContent : '';
    }

    // `animate`: a switch you make yourself (the header's drop-down): the content changes at once and the header's name
    // rolls up, as in a league switch (improvements F22, S18). Code that switches (init, imports, a new draft, Sleeper
    // sync) passes nothing and doesn't roll.
    export const switchDraftProfile = function(draftId, { animate = false } = {}) {
        if (!draftId) return;
        const oldName = document.getElementById('draftProfileLabel')?.textContent ?? '';
        keepOpenPool();
        State.activeDraftId = draftId;
        saveQuietly(KEYS.mds.activeDraftId, State.activeDraftId);

        let draft = getActiveDraft();
        if (draft) {
            // Load the rankings for this draft, fallback to global if none exist yet.
            // readDraftPlayerPool checks this draft's own key first and falls back to an
            // inline v1 copy, so a profile saved before the storage migration still restores.
            const savedPool = readDraftPlayerPool(draft);
            State.players = savedPool ? [...savedPool] : readJSON(KEYS.mds.players, []);
            // With no list of its own it takes the shared one, which came with the dates on screen.
            for (const name of Object.keys(LIST_META)) State[name] = draft[name] ?? (savedPool ? null : State[name]);
            Object.assign(draft, listMeta());
            // Persists under BOTH the global key and this draft's own key, which also means a
            // profile that fell through to the global fallback now has a pool of its own and
            // won't inherit whatever another profile loads next.
            // With a pool of its own already saved, a failure here loses nothing: a reload reads that one first.
            savePlayerPool({ also: listMetaEntries(), silent: !!savedPool });

            initSettingsUI();
            if (draft.username === "Manual" && State.autoSyncTimer) {
                toggleAutoSync(false);
                const toggleEl = document.getElementById('autoSyncToggle');
                if (toggleEl) toggleEl.checked = false;
            }
        }

        refreshDraftDropdown();
        renderBoard();
        if (animate) rollText(document.getElementById('draftProfileLabel'), oldName);
    };

    export const draftPlayer = function(id, isMine) {
        let draft = getActiveDraft();
        if (!draft) return;
        if (!draft.draftedPlayers.includes(id)) {
            draft.draftedPlayers.push(id);
            if (isMine) draft.myTeam.push(id);
            saveAndRenderDraftState();

            let p = State.players.find(x => x.id === id);
            if (p) showToast(`${p.name} drafted`);
        }
    };

    export const undoDraft = function(id) {
        let draft = getActiveDraft();
        if (!draft) return;
        draft.draftedPlayers = draft.draftedPlayers.filter(pId => pId !== id);
        draft.myTeam = draft.myTeam.filter(pId => pId !== id);
        saveAndRenderDraftState();

        let p = State.players.find(x => x.id === id);
        if (p) showToast(`${p.name} returned to pool`);
    };
