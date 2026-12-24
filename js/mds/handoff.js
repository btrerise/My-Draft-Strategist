// Moved from js/mds/legacy.js (the second half of the old js/mds.js) in refactor chunk 2B:
// SEND ROSTER TO LINEUP STRATEGIST.
import { State, getActiveDraft } from './state.js';
import { KEYS } from '../shared/storage/keys.js';
import { saveQuietly, saveSetting } from './save.js';
import { getSleeperDraft } from '../shared/api/sleeper.js';
import { showToast } from '../shared/ui/toast.js';

    // --- SEND ROSTER TO LINEUP STRATEGIST ---
    // MDS (mydraftstrategist.com) and MLS (mydraftstrategist.com/lineup/) are same-origin, so
    // they already share localStorage directly -- no URL params or backend needed. This writes
    // the drafted roster to a shared key that MLS's Setup tab checks for on load and offers to
    // import as a new league. See checkForDraftStrategistHandoff() in js/mls/leagues/handoff.js.
    //
    // A draft synced from a Sleeper league also sends that league's id and your username, so MLS adds the real, synced
    // league (improvements F21). A mock or manual draft has no league and sends neither.
    export const sendRosterToLineupStrategist = async function() {
        const draft = getActiveDraft();
        if (!draft || !draft.myTeam || draft.myTeam.length === 0) {
            showToast("Draft a roster first before sending it to Lineup Strategist.");
            return;
        }

        const myPlayers = draft.myTeam.map(id => State.players.find(p => p.id === id)).filter(Boolean);
        const players = myPlayers.map(p => ({ name: p.name, pos: p.posGroup, team: p.team || "FA" }));

        const limits = draft.limits || {};
        // W/T and W/R go over as MLS's own slot types (WRTE, WRRB; improvements S1). W/T used to be
        // folded into FLEX, which let MLS's optimizer start an RB there.
        const reqs = {
            QB: limits.QB || 0,
            RB: limits.RB || 0,
            WR: limits.WR || 0,
            TE: limits.TE || 0,
            FLEX: limits.FLEX || 0,
            WRTE: limits.WT || 0,
            WRRB: limits.WRRB || 0,
            SFLEX: limits.SFLEX || 0,
            K: limits.K || 0,        // NEW
            DEF: limits.DEF || 0
        };

        const payload = {
            sourceLeagueName: draft.name || "Drafted Team",
            players: players,
            reqs: reqs,
            timestamp: Date.now()
        };
        if (draft.leagueId) {
            const { teams, rounds } = draft.settings || {};
            payload.leagueId = String(draft.leagueId);
            payload.username = draft.username || '';
            // Going by this draft's last sync; Sleeper is asked below. It adds the picks to its rosters once the draft is over.
            payload.stillDrafting = (draft.totalPicks || 0) < (teams || 0) * (rounds || 0);
        }

        if (!saveSetting(KEYS.shared.handoffRoster, JSON.stringify(payload), { lost: "this team wasn't sent to Lineup Strategist." })) return;

        showToast(payload.leagueId ? `Taking "${payload.sourceLeagueName}" to Lineup Strategist…` : `Sending ${players.length} players to Lineup Strategist…`);
        const wait = (ms) => new Promise(done => setTimeout(done, ms));
        // An auction can end with spots unfilled, and the last sync may be older than the last pick, so the draft's own
        // status decides whether it's over. No answer in 2.5 seconds: the pick count above stands.
        const status = !payload.leagueId ? null : Promise.race([getSleeperDraft(draft.draftId).then(d => d && d.status, () => null), wait(2500)]);
        await wait(700);
        const known = await status;
        if (known) {
            payload.stillDrafting = known !== 'complete';
            saveQuietly(KEYS.shared.handoffRoster, JSON.stringify(payload));
        }
        window.location.href = './lineup/';
    };
