// Who'll still be there at your next pick (improvements S75): your picks to come, and each player's chance of lasting until
// then. Pure, for tests/unit/stillThere.test.mjs; tracker.js draws it.
import { isLinearDraft, pickNumberAt } from '../shared/draftOrder.js';
import { pickText } from './cardFacts.js';

// Each pick takes the k-th player left on your list with a weight of k ^ -1.09, within the first 25. Set on 12 of 2026's
// superflex rookie drafts (552 picks): docs/improvements/rookie-drafts.md, "The replay". Its error there was 0.163, against
// 0.240 for "the next N on the list go" (0 is perfect). Look at it again after 2027's first drafts.
const FALLOFF = 1.09;
const REACH = 25;

// TAKEN_ABOVE[k]: the chance that a pick is one of the first k players left.
const TAKEN_ABOVE = [0];
for (let k = 1; k <= REACH; k++) TAKEN_ABOVE[k] = TAKEN_ABOVE[k - 1] + k ** -FALLOFF;
const TOTAL = TAKEN_ABOVE[REACH];
const takenAbove = (k) => TAKEN_ABOVE[Math.min(k, REACH)] / TOTAL;

/**
 * The chances of the first `count` players left on your list still being there after `picks` more picks, best first.
 * A pick above a player moves him up a place, a pick below leaves him where he is, and his own takes him.
 */
export function chancesToLast(picks, count) {
    let last = Array(count).fill(1);
    for (let n = 0; n < picks; n++) {
        last = last.map((stays, i) => (1 - takenAbove(i + 1)) * stays + (i ? takenAbove(i) * last[i - 1] : 0));
    }
    return last;
}

/**
 * Each player's chance of lasting `picks` more picks: Map of player id to chance. left: the players still there, in your
 * list's order. A list that's mostly veterans (a full dynasty one) counts its rookies only, the ones being drafted.
 */
export function chancesByPlayer(left, picks) {
    const rookies = left.filter(p => p.isRookie);
    const pool = rookies.length && rookies.length < left.length / 2 ? rookies : left;
    const near = chancesToLast(picks, Math.min(pool.length, REACH + picks)); // anyone further down can't be reached
    return new Map(pool.map((p, i) => [p.id, near[i] ?? 1]));
}

/**
 * Your picks to come in a synced draft: { onClock, picks: [{ pick, in, from }], target, between }. Null when your place in
 * it isn't known, or you have none left.
 * in: how many picks from now, 0 for the one on the clock. from: the slot it was traded from. target: the pick the chances
 * are for, your next one after the pick on the clock (null when there's none); between: other teams' picks before it.
 */
export function myNextPicks(draft) {
    const { teams, rounds, is3RR } = draft?.settings || {};
    if (!draft?.mySlot || !(teams > 0) || !(rounds > 0)) return null;
    const order = { teams, linear: isLinearDraft(draft), is3RR };
    const made = new Set((draft.rawDraftPicks || []).map(p => p.pick_no));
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
    return { onClock: picks[0].in === 0, picks, target, between: target ? toCome.slice(0, target.in).filter(p => !p.mine).length : 0 };
}
