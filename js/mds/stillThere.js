// Who'll still be there at your next pick (improvements S75): your picks to come, and each player's chance of lasting until
// then. Pure, for tests/unit/stillThere.test.mjs; tracker.js draws it.
import { isLinearDraft, pickNumberAt } from '../shared/draftOrder.js';
import { pickText } from './cardFacts.js';
import { isAuction } from './auction.js';

// Each pick takes the k-th player left with a weight of k ^ -falloff, within a reach. Both loosen every round: managers care
// less about cost the later it gets (Benton's point). Set on 2026's drafts, each redraft checked against settings from the
// other three: 12 superflex rookie drafts (error 0.164, against 0.229 for "the next N on the list go"; 0 is perfect) and four
// 1QB redrafts (0.162). With one fixed spread, players given under 20% from round 9 on lasted 43% of the time. See S75 in
// docs/improvements/LOG.md, and look at it again after 2027's first drafts.
const falloffIn = (round) => 1.3 / (1 + 0.1 * (round - 1));
const reachIn = (round) => 25 + 3 * (round - 1);

/** upTo[k]: the chance that a pick in this round is one of the first k players left. */
function takenUpTo(round) {
    const upTo = [0];
    for (let k = 1; k <= reachIn(round); k++) upTo[k] = upTo[k - 1] + k ** -falloffIn(round);
    return upTo.map(w => w / upTo.at(-1));
}

/**
 * The chances of the first `count` players left still being there after `picks` more picks, best first. round: the one the
 * draft is in.
 * A pick above a player moves him up a place, a pick below leaves him where he is, and his own takes him.
 */
export function chancesToLast(picks, count, round = 1) {
    const upTo = takenUpTo(round);
    const takenAbove = (k) => upTo[k] ?? 1;
    let last = Array(count).fill(1);
    for (let n = 0; n < picks; n++) {
        last = last.map((stays, i) => (1 - takenAbove(i + 1)) * stays + (i ? takenAbove(i) * last[i - 1] : 0));
    }
    return last;
}

/**
 * Each player's chance of lasting `picks` more picks: Map of player id to chance. left: the players still there, in the
 * order they're likely to go (likelyOrder).
 */
export function chancesByPlayer(left, picks, round = 1) {
    const near = chancesToLast(picks, Math.min(left.length, reachIn(round) + picks), round); // anyone further down can't be reached
    return new Map(left.map((p, i) => [p.id, near[i] ?? 1]));
}

/**
 * The order players are likely to go in: your list, averaged with ADP in a redraft when it's loaded. In the redrafts that made
 * rounds 1 to 8 about 10% more accurate; ADP alone was no better than a list. Rookie drafts have no ADP of their own;
 * there, a list that's mostly veterans (a full dynasty one) counts its rookies only, the ones being drafted.
 * A player with no fetched ADP goes by your list alone. Only a fetched ADP counts (adpFrom, js/mds/market.js): a market value from your own file can be anything, such as a price.
 */
export function likelyOrder(players, draft) {
    if (draft?.rookie) {
        const rookies = players.filter(p => p.isRookie);
        if (rookies.length && rookies.length < players.length / 2) return rookies;
        // A long list with no rookies known (Sleeper's player file didn't load with it): veterans would count as going first.
        return !rookies.length && players.length > ROOKIE_LIST ? [] : players;
    }
    if (!countsAdp(players, draft)) return players;
    const priced = players.filter(hasAdp);
    const adpPlace = new Map([...priced].sort((a, b) => a.adp - b.adp).map((p, i) => [p.id, i]));
    const place = new Map(players.map((p, i) => [p.id, i + (adpPlace.get(p.id) ?? i)]));
    return [...players].sort((a, b) => place.get(a.id) - place.get(b.id));
}
const ROOKIE_LIST = 100;
const hasAdp = (p) => !!p.adpFrom && p.adp > 0 && p.adp < 999;
const ENOUGH_ADP = 100; // fewer is a list that hasn't filled up yet

/** Whether ADP counts in this draft's chances. */
export const countsAdp = (players, draft) => !draft?.rookie && players.filter(hasAdp).length >= ENOUGH_ADP;

/**
 * Whether the chances fit this draft: not an auction, nor a dynasty startup, where they didn't hold up. A league's draft whose
 * kind isn't known yet (synced before S75, or its league didn't load) waits for the next sync.
 */
export const hasChances = (draft) => !!draft && !isAuction(draft) && !draft.startup
    && !(draft.leagueId && draft.startup == null);

/**
 * Your picks to come in a synced draft: { round, clock, onClock, picks: [{ pick, in, from }], target, between }. Null when your place in
 * it isn't known, or you have none left.
 * clock: the pick on the clock ("2.05"). in: how many picks from now, 0 for the one on the clock. from: the slot it was traded from. target: the pick the chances
 * are for, your next one after the pick on the clock (null when there's none); between: other teams' picks before it.
 */
export function myNextPicks(draft) {
    const { teams, is3RR } = draft?.settings || {};
    const rounds = draft?.draftRounds || draft?.settings?.rounds; // the settings' own follow your roster slots when you edit them
    if (!draft?.mySlot || !(teams > 0) || !(rounds > 0)) return null;
    const order = { teams, linear: isLinearDraft(draft), is3RR };
    // With none from Sleeper yet, the ones you marked, as pickOnClock counts them.
    const synced = draft.rawDraftPicks || [];
    const made = new Set(synced.length ? synced.map(p => p.pick_no) : (draft.draftedPlayers || []).map((_, i) => i + 1));
    const toCome = [];
    for (let round = 1; round <= rounds; round++) {
        for (let slot = 1; slot <= teams; slot++) {
            const no = pickNumberAt(round, slot, order);
            if (!made.has(no)) toCome.push({ no, slot, mine: (draft.tradedPicks?.[no] || slot) === draft.mySlot });
        }
    }
    toCome.sort((a, b) => a.no - b.no);
    const picks = toCome.flatMap((p, i) => (p.mine ? [{ pick: pickText(p.no, teams), in: i, from: p.slot === draft.mySlot ? null : p.slot }] : []));
    if (!picks.length) return null;
    const target = picks.find(p => p.in > 0) || null;
    return { round: Math.ceil(toCome[0].no / teams), clock: pickText(toCome[0].no, teams), onClock: picks[0].in === 0, picks, target, between: target ? toCome.slice(0, target.in).filter(p => !p.mine).length : 0 };
}
