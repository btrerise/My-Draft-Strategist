// Moved from js/mls/leagues/picks.js in improvements S76, for js/shared/power.js.

// A pick's key for matching, or null when the name isn't a pick. Player names are matched by normalizeName, which
// drops digits, so every "20xx 1st" would be one pick. Market Consensus (FantasyCalc) prices "2027 1st (Early)",
// "(Mid)", "(Late)" and a plain "2027 1st" separately, so the key keeps that: "2027 1st" -> "pick 2027 1st",
// "2027 1st (Early)" or "2027 Early 1st" -> "pick 2027 1st early". { tier: false } drops it, for who holds a pick
// (Sleeper's picks are plain).
const PICK_RE = /\b((?:19|20)\d{2})\b.*?\b(1st|2nd|3rd|4th)\b/i;
const TIER_RE = /\b(early|mid|late)\b/i;
export function pickKey(name, { tier = true } = {}) {
    const text = String(name || '');
    const m = PICK_RE.exec(text);
    if (!m) return null;
    const t = tier ? TIER_RE.exec(text) : null;
    return `pick ${m[1]} ${m[2].toLowerCase()}${t ? ` ${t[1].toLowerCase()}` : ''}`;
}
