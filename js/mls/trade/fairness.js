// --- IS A TRADE FAIR? ---
// Pure: the one rule behind the verdicts, "To make it fair" and Trade ideas. Moved from ./makeFair.js in improvements S20,
// because the Roster tab's Now and Later uses it from start-up and the rest of that file loads with Scout (js/mls/lazy.js).

// The verdict's numbers from each side's values (improvements S14's tradeVerdictNumbers, moved here unchanged so
// a suggestion is checked with the banner's own math). waiver: { on, perSpot }. getTotal/giveTotal include the
// waiver adjustment (bonusGet/bonusGive). verdict: 'fair' | 'you' | 'them'. null when nothing has a value.
export function verdictFromValues(getValues, giveValues, waiver) {
    let getTotal = getValues.reduce((sum, v) => sum + v, 0);
    let giveTotal = giveValues.reduce((sum, v) => sum + v, 0);
    if (getTotal === 0 && giveTotal === 0) return null;

    // --- WAIVER ADJUSTMENT ---
    // Credits whichever side of the trade includes FEWER total players. A straight sum of
    // player values overvalues the many-piece side of an uneven trade: consolidating value
    // into fewer roster spots is worth something on its own, since the newly-freed bench
    // spot(s) can be refilled off waivers. This mirrors the "waiver adjustment" concept sites
    // like FantasyCalc apply to their own trade calculators, though the credit amount here is
    // a flat, user-configurable estimate (see the Trade Analyzer's settings above) rather
    // than one derived from real trade data.
    let bonusGet = 0, bonusGive = 0;
    if (waiver && waiver.on) {
        let spotDiff = giveValues.length - getValues.length; // >0 = you're sending more pieces than you receive
        let perSpot = parseFloat(waiver.perSpot) || 0;
        if (spotDiff !== 0 && perSpot > 0) {
            let bonus = Math.abs(spotDiff) * perSpot;
            if (spotDiff > 0) { getTotal += bonus; bonusGet = bonus; }
            else { giveTotal += bonus; bonusGive = bonus; }
        }
    }

    let diff = getTotal - giveTotal;
    let biggerSide = Math.max(getTotal, giveTotal, 1); // avoid div-by-zero
    let swingPct = (Math.abs(diff) / biggerSide) * 100;

    // Within 10% of the larger side's value counts as a fair trade -- outside that, it
    // clearly favors whoever's receiving more value.
    const verdict = swingPct < 10 ? 'fair' : (diff > 0 ? 'you' : 'them');
    return { getTotal, giveTotal, bonusGet, bonusGive, diff, swingPct, verdict };
}
