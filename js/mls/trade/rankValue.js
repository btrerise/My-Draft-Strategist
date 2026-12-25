// The trade value curve (moved out of ./valueCurve.js in improvements S25, so pure modules and unit tests can use it).
// Pure: no DOM, no State.

// Converts an overall rank -- either the user's own ROS ranking or a market-consensus rank
// from State.marketRankings -- into an approximate point value for the Trade Analyzer's side
// totals. Raw rank isn't summable in a meaningful way -- the value gap between rank #1 and
// #2 is enormous compared to the gap between #150 and #151, exactly like how KTC/FantasyCalc's
// own dollar-style trade values are NOT linear with rank. This exponential decay approximates
// that shape from rank alone. Decay factor is tuned so rank #1 ~= 10000 and value trails off
// to near-zero by the deep bench (~rank 300+), mirroring typical dynasty value charts. Shared
// by both lenses so "Your Value" and "Mkt Value" are on the same 0-10000 scale and directly
// comparable.
export function rankToTradeValue(rank) {
    if (!rank || rank < 1) return 0;
    return Math.round(10000 * Math.pow(0.982, rank - 1));
}
