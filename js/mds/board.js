// Moved from js/mds/legacy.js (the second half of the old js/mds.js) in refactor chunk 2B:
// RENDER DRAFT MATRIX.
import { escapeHtml } from '../shared/html.js';
import { State, getActiveDraft } from './state.js';
import { playerNameHTML } from '../shared/ui/playerCard.js';
import { headshotHTML } from './headshots.js';
import { isLinearDraft, pickNumberAt } from '../shared/draftOrder.js';
import { isDraftOver, pickText } from './cardFacts.js';
import { auctionTeams, isAuction, moneyText, playerFinder, priceOf, yourSlot } from './auction.js';
import { auctionHeaderHTML, priceHTML } from './auctionCells.js';
import { pickOwnerHTML } from './pickOwner.js';
import { inHiddenTab, isShown } from '../shared/ui/hiddenTabs.js';

    // On a phone the grid is wider than the screen: it opens with your column in the middle (improvements F65), each time
    // you open the Board (ui.js) and when you switch drafts on it. A new pick leaves it where you scrolled.
    let placedDraftId = null;
    export function showMyColumn() {
        const container = document.getElementById('draftMatrixContainer');
        const header = document.querySelector('#boardTab .draft-col-header.mine');
        if (!isShown(container)) return; // another tab is showing
        placedDraftId = getActiveDraft()?.draftId;
        const box = container.getBoundingClientRect(), col = header?.getBoundingClientRect();
        container.scrollTo({ left: col ? header.parentElement.parentElement.scrollLeft + col.left - box.left - (box.width - col.width) / 2 : 0, behavior: 'instant' });
        alignHead(); // already there, it fires no scroll event
    }

    // An auction's headers are a strip above the grid that stays under the page's header (css/mds.css, improvements F67).
    // It follows the grid sideways: on phones the container scrolls, on a narrow computer window the grid itself does.
    const headEl = () => document.getElementById('draftMatrixHead');
    function alignHead() {
        const head = headEl(), container = document.getElementById('draftMatrixContainer');
        const headGrid = head?.firstElementChild, grid = container?.querySelector('.draft-grid');
        if (!headGrid || !grid) return;
        head.scrollLeft = container.scrollLeft;
        headGrid.scrollLeft = grid.scrollLeft;
    }
    let headReady = false;
    function initHead() {
        const header = document.querySelector('.header'), container = document.getElementById('draftMatrixContainer');
        if (headReady || !header) return;
        headReady = true;
        container.addEventListener('scroll', alignHead, { capture: true, passive: true }); // capture: the grid's own scroll doesn't bubble
        new ResizeObserver(() => headEl().style.setProperty('--mds-header-h', `${header.offsetHeight}px`)).observe(header);
    }

    // --- RENDER DRAFT MATRIX ---
    export function renderDraftMatrix() {
        const container = document.getElementById('draftMatrixContainer');
        if (!container) return;

        let currentScroll = 0;
        const existingGrid = container.querySelector('.draft-grid');
        if (inHiddenTab(container)) { /* not read: it would lay the hidden tab out, and opening it finds your column */ }
        else if (existingGrid) {
            currentScroll = existingGrid.scrollLeft;
        } else {
            currentScroll = container.scrollLeft; 
        }

        let draft = getActiveDraft();
        const head = headEl(), auction = !!draft && isAuction(draft);
        head.hidden = !auction;
        const findPlayer = auction ? playerFinder(State.players) : null, mySlot = auction ? yourSlot(draft, findPlayer) : null;
        head.innerHTML = auction ? auctionHeadHTML(draft, mySlot) : '';
        if (auction) initHead();
        if (!draft) {
            container.innerHTML = `<div class="empty-state-card"><p>Select or create a draft on the Dashboard to view the grid.</p></div>`;
            return;
        }

        container.innerHTML = auction ? auctionHTML(draft, mySlot, findPlayer) : gridHTML(draft);

        if (draft.draftId !== placedDraftId) { showMyColumn(); return; }

        const newGrid = container.querySelector('.draft-grid');
        if (newGrid && currentScroll > 0) {
            newGrid.scrollLeft = currentScroll;
        } else if (currentScroll > 0) {
            container.scrollLeft = currentScroll;
        }
        alignHead();
    }

    const pickedClass = (pos, mine) => ` picked ${escapeHtml(pos)}${mine ? ' mine' : ''}`;

    // A drafted player: his photo, and his name, which opens his card (playerCard.js); its tap area is the whole cell
    // (css/mds.css). player: his entry in your rankings, if he has one.
    function playerHTML(player, name, pos) {
        const [first, ...rest] = name.split(' ');
        const nameHTML = `<div class="draft-cell-name">
                            <div class="draft-cell-first" title="${escapeHtml(name)}">${escapeHtml(first)}</div>
                            <div class="draft-cell-last" title="${escapeHtml(name)}">${escapeHtml(rest.join(' '))}</div>
                        </div>`;
        return `
                        ${headshotHTML({ id: player ? (player.sleeperId || player.id) : null, name, pos, team: player?.team }, 'draft-cell-img')}
                        ${player ? playerNameHTML({ id: player.id, name }, nameHTML) : nameHTML}
                    `;
    }

    const pickedName = (pick, player) => (player ? player.name : `${pick.metadata?.first_name || ''} ${pick.metadata?.last_name || ''}`.trim() || 'Player');

    const columnsHTML = (teams, minWidth) => `<div class="draft-grid" style="--num-teams: ${teams}; grid-template-columns: repeat(${teams}, minmax(${minWidth}px, 1fr));">`;

    // --- AN AUCTION (improvements F67) ---
    // A column per team: its money, then its players in the order it bought them, each with his price.
    function auctionHeadHTML(draft, mySlot) {
        const teams = auctionTeams(draft), over = isDraftOver(draft);
        return `${columnsHTML(teams.length, 72)}${teams.map(t => {
            const name = escapeHtml(draft.draftSlotNames?.[t.slot] || `T${t.slot}`);
            return `<div class="draft-col-header${t.slot === mySlot ? ' mine' : ''}">${auctionHeaderHTML(name, moneyText(t), over || t.left === null ? '' : t.open ? `Max $${t.max}` : 'Full')}</div>`;
        }).join('')}</div>`;
    }

    function auctionHTML(draft, mySlot, findPlayer) {
        const teams = auctionTeams(draft);
        let html = columnsHTML(teams.length, 72);
        const rows = Math.max(draft.spots || draft.settings?.rounds || 15, ...teams.map(t => t.picks.length));
        for (let r = 0; r < rows; r++) {
            teams.forEach(t => {
                const pick = t.picks[r];
                if (!pick) { html += '<div class="draft-cell"></div>'; return; }
                const player = findPlayer(pick);
                const pos = player ? player.posGroup : pick.metadata?.position || '';
                html += `<div class="draft-cell${pickedClass(pos, t.slot === mySlot)}">${playerHTML(player, pickedName(pick, player), pos)}${priceHTML(priceOf(pick))}</div>`;
            });
        }
        return `${html}</div>`;
    }

    // --- EVERY OTHER DRAFT: rounds down, teams across ---
    function gridHTML(draft) {
        let totalTeams = draft.settings?.teams || 12;
        let totalRounds = draft.settings?.rounds || 15;
        const order = { teams: totalTeams, linear: isLinearDraft(draft), is3RR: draft.settings?.is3RR || false };

        // Three indexes built once for the whole grid. Both loops below visit every cell
        // (teams x rounds, e.g. 180), and each cell previously ran rawDraftPicks.find() by
        // pick number AND State.players.find() by sleeperId AND myTeam.includes() -- so a
        // single grid render cost on the order of a quarter-million comparisons, and it ran
        // twice per mutation and on every search keystroke via renderBoard's tail.
        // First entry wins throughout, matching the .find() calls these replace -- relevant if
        // the pool ever ends up holding two entries for one sleeperId (the sync path can
        // synthesize players for picks it can't match against the rankings).
        const hasRawPicks = !!(draft.rawDraftPicks && draft.rawDraftPicks.length > 0);
        const pickByNumber = new Map();
        if (hasRawPicks) draft.rawDraftPicks.forEach(p => { if (!pickByNumber.has(p.pick_no)) pickByNumber.set(p.pick_no, p); });
        const playerBySleeperId = new Map();
        const playerById = new Map();
        State.players.forEach(p => {
            if (p.sleeperId !== undefined && p.sleeperId !== null && !playerBySleeperId.has(p.sleeperId)) playerBySleeperId.set(p.sleeperId, p);
            if (!playerById.has(p.id)) playerById.set(p.id, p);
        });
        const myTeamSet = new Set(draft.myTeam || []);

        let html = columnsHTML(totalTeams, 64);

        // Your column: your slot when Sleeper said which. Else any column with a player of yours, which a traded pick would get wrong.
        const isMyCol = (t) => {
            if (draft.mySlot) return t === draft.mySlot;
            for (let r = 1; r <= totalRounds; r++) {
                let pNum = pickNumberAt(r, t, order);
                if (hasRawPicks) {
                    let matched = pickByNumber.get(pNum);
                    if (matched) {
                        let pl = playerBySleeperId.get(matched.player_id);
                        if (pl && myTeamSet.has(pl.id)) return true;
                    }
                } else {
                    let manualPId = draft.draftedPlayers[pNum - 1];
                    if (manualPId && myTeamSet.has(manualPId)) return true;
                }
            }
            return false;
        };
        const myCols = Array.from({ length: totalTeams }, (_, i) => i + 1).filter(isMyCol);
        // Whose picks to come are highlighted. A manual draft with your players in two columns doesn't say which is yours.
        const mySlot = myCols.length === 1 && !isDraftOver(draft) ? myCols[0] : null;

        for (let t = 1; t <= totalTeams; t++) {
            // Apply custom team name if we fetched it, otherwise fallback gracefully to T1, T2
            let headerText = escapeHtml((draft.draftSlotNames && draft.draftSlotNames[t]) || `T${t}`);
            
            html += `<div class="draft-col-header ${myCols.includes(t) ? 'mine' : ''}" title="${headerText}">${headerText}</div>`;
        }


        for (let r = 1; r <= totalRounds; r++) {
            for (let t = 1; t <= totalTeams; t++) {
                let pickNum = pickNumberAt(r, t, order);

                let pObj = null;
                let pName = "";
                let pPos = "";

                if (hasRawPicks) {
                    let matchedPick = pickByNumber.get(pickNum);
                    if (matchedPick) {
                        pObj = playerBySleeperId.get(matchedPick.player_id);
                        pName = pObj ? pObj.name : (matchedPick.metadata?.first_name?.[0] + ". " + matchedPick.metadata?.last_name) || "Player";
                        pPos = pObj ? pObj.posGroup : matchedPick.metadata?.position || "";
                    }
                } else {
                    let manualPlayerId = draft.draftedPlayers[pickNum - 1];
                    if (manualPlayerId) {
                        pObj = playerById.get(manualPlayerId);
                        if (pObj) { pName = pObj.name; pPos = pObj.posGroup; }
                    }
                }

                let cellClass = "draft-cell";
                let cellContent = `<span class="draft-cell-num">${pickText(pickNum, totalTeams)}</span>`;

                if (pName) {
                    cellClass += pickedClass(pPos, pObj && myTeamSet.has(pObj.id));
                    cellContent = playerHTML(pObj, pName, pPos);
                }

                // A traded pick: who made it, or who will.
                const ownerSlot = draft.tradedPicks?.[pickNum];
                if (!pName && mySlot && (ownerSlot || t) === mySlot) cellClass += " my-next";
                if (ownerSlot) {
                    const isYou = ownerSlot === draft.mySlot;
                    cellContent += pickOwnerHTML(isYou ? 'You' : draft.draftSlotNames?.[ownerSlot] || `T${ownerSlot}`, { isYou });
                }

                html += `<div class="${cellClass}">${cellContent}</div>`;
            }
        }

        return `${html}</div>`;
    }
