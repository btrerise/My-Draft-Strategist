// Auction drafts (improvements F67): who bought whom, for how much, and what each team can still spend. Pure, so
// tests/unit/auction.test.mjs can load it in Node. An auction has no pick order: a player's `draft_slot` is the team that
// bought him, and his `round` and `pick_no` only count the players sold, so nothing here goes through draftOrder.js.
import { normalizeName } from '../shared/names.js';

/** A draft synced before its type was kept goes by its prices: only an auction's picks have one. */
export const isAuction = (draft) => (draft?.settings?.type ? draft.settings.type === 'auction' : (draft?.rawDraftPicks || []).some(p => priceOf(p) !== null));

/** What each slot started with, { [slot]: dollars }, from Sleeper's /draft/<id>, or null: not an auction, or it doesn't say. */
export function auctionBudgets({ type, settings = {} } = {}) {
    if (type !== 'auction' || !(settings.budget > 0)) return null;
    // A commissioner can change one team's: budget_7 is slot 7's (a slot, not a roster: checked on real auctions).
    return Object.fromEntries(Array.from({ length: settings.teams || 12 }, (_, i) => [i + 1, settings[`budget_${i + 1}`] ?? settings.budget]));
}

/** The price of one of Sleeper's picks, or null without one. */
export function priceOf(pick) {
    const amount = pick?.metadata?.amount;
    return amount === undefined || amount === null || amount === '' || isNaN(amount) ? null : Number(amount);
}

/** What a player went for in this draft, or null: not an auction, or he's marked by hand. */
export function pricePaid(draft, player) {
    if (!isAuction(draft)) return null;
    const picks = draft.rawDraftPicks || [], name = normalizeName(player.name);
    return priceOf(picks.find(p => p.player_id === player.sleeperId) || picks.find(p => pickName(p) === name));
}

const pickName = (pick) => (pick.metadata ? normalizeName(`${pick.metadata.first_name} ${pick.metadata.last_name}`) : null);

/** Finds a pick's player in your rankings as the sync does: by Sleeper ID, else by name (rankings loaded without Sleeper's IDs). */
export function playerFinder(players) {
    const byId = new Map(), byName = new Map();
    players.forEach(p => {
        if (p.sleeperId && !byId.has(p.sleeperId)) byId.set(p.sleeperId, p);
        const name = normalizeName(p.name);
        if (!byName.has(name)) byName.set(name, p);
    });
    return (pick) => byId.get(pick.player_id) || byName.get(pickName(pick));
}

/** Your slot in an auction: Sleeper's, else the team that bought a player of yours. findPlayer: playerFinder's. */
export function yourSlot(draft, findPlayer) {
    if (draft.mySlot) return draft.mySlot;
    const mine = new Set(draft.myTeam || []);
    return (draft.rawDraftPicks || []).find(p => mine.has(findPlayer(p)?.id))?.draft_slot ?? null;
}

/**
 * Each team of a saved auction, by slot: { slot, picks, spent, left, max, open }.
 * picks: Sleeper's, in the order bought. left: null when the budget isn't known (a draft synced before F67). open: spots to
 * fill. max: the most it can bid with $1 kept for each other open spot; null with nothing left to fill, or no budget known.
 */
export function auctionTeams(draft) {
    const { teams = 12, rounds = 15 } = draft.settings || {};
    const spots = draft.spots || rounds; // Sleeper's; settings.rounds changes with your roster slots in Settings
    const bySlot = new Map();
    [...(draft.rawDraftPicks || [])].sort((a, b) => a.pick_no - b.pick_no).forEach(p => {
        if (!bySlot.has(p.draft_slot)) bySlot.set(p.draft_slot, []);
        bySlot.get(p.draft_slot).push(p);
    });
    return Array.from({ length: teams }, (_, i) => {
        const slot = i + 1, picks = bySlot.get(slot) || [];
        const spent = picks.reduce((sum, p) => sum + (priceOf(p) || 0), 0);
        const budget = draft.budgets?.[slot];
        const left = budget === undefined ? null : budget - spent;
        const open = Math.max(0, spots - picks.length);
        return { slot, picks, spent, left, open, max: left === null || !open ? null : Math.max(0, left - (open - 1)) };
    });
}

/** "$51 left", or how far over: a commissioner's edit can take a team past its budget. Without a budget, what it has spent. */
export function moneyText({ left, spent }) {
    if (left === null) return `$${spent} spent`;
    return left < 0 ? `$${-left} over` : `$${left} left`;
}
