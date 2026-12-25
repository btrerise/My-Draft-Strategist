// Which pick belongs to which team in a draft (improvements F65): pure, so tests/unit/draftOrder.test.mjs can load it in
// Node. A slot is a team's place in the first round, 1 to `teams`, and its column on Draft Strategist's Board.

/**
 * The overall number of a slot's pick in a round. A linear draft (Sleeper's word; rookie drafts) runs the same way every
 * round. Any other turns around each round, and with third-round reversal (`is3RR`) once more at round 3.
 */
export function pickNumberAt(round, slot, { teams, linear = false, is3RR = false }) {
    const forward = linear || ((round % 2 !== 0) !== (is3RR && round >= 3));
    return (round - 1) * teams + (forward ? slot : teams - slot + 1);
}

/**
 * Whether a saved draft is linear. One synced before the type was kept goes by its second round: Sleeper gives each pick
 * its slot.
 */
export function isLinearDraft({ settings, rawDraftPicks } = {}) {
    if (settings?.type) return settings.type === 'linear';
    const teams = settings?.teams || 12;
    const second = (rawDraftPicks || []).filter(p => p.round === 2 && p.draft_slot);
    return second.some(p => p.draft_slot * 2 !== teams + 1) // an odd league's middle team picks at the same time either way
        && second.every(p => p.pick_no === teams + p.draft_slot);
}

/**
 * The picks that aren't their slot's own any more: { [overall pick]: the slot of the team that has it }. A pick already
 * made goes by who made it, one to come by Sleeper's traded picks for the draft.
 * draft: Sleeper's /draft/<id>. picks: its /picks. trades: its /traded_picks, or null when Sleeper didn't answer, and
 * then the picks to come stay as they were in `last` (this function's last answer).
 */
export function tradedPickSlots(draft, picks, trades, last = {}) {
    const rosterAt = draft?.slot_to_roster_id;
    if (!rosterAt || !draft.draft_order || draft.type === 'auction') return {};
    const { teams = 12, rounds = 15, reversal_round } = draft.settings || {};
    const order = { teams, linear: draft.type === 'linear', is3RR: reversal_round === 3 };
    const slotOf = new Map(Object.entries(rosterAt).map(([slot, roster]) => [String(roster), Number(slot)]));
    const madeBy = new Map((picks || []).map(p => [p.pick_no, p.roster_id]));
    const ownerOf = new Map((trades || [])
        .filter(t => !t.season || !draft.season || String(t.season) === String(draft.season))
        .map(t => [`${t.round}|${t.roster_id}`, t.owner_id]));
    const traded = {};
    for (let round = 1; round <= rounds; round++) {
        for (let slot = 1; slot <= teams; slot++) {
            const pick = pickNumberAt(round, slot, order);
            let owner;
            if (madeBy.has(pick)) owner = slotOf.get(String(madeBy.get(pick)));
            else if (trades) owner = slotOf.get(String(ownerOf.get(`${round}|${rosterAt[slot]}`)));
            else owner = last[pick];
            if (owner && owner !== slot) traded[pick] = owner;
        }
    }
    return traded;
}
