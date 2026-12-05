// --- STEALS OF YOUR DRAFTS (improvements S47, round 9) ---
// Pure: no DOM, no network. What each player you drafted cost, in his own position's terms, against where he finished.
//   Cost: his position rank among the picks of that draft when he went (the 3rd RB taken is RB3), averaged over the leagues
//   where you drafted him. Finish: his rank by points per game among every player at his position with enough games.
//   Fell short = the same gap the other way, from first-half picks only, and finishing below the tier (TIER) he was taken in.
//   Steal = cost rank - finish rank, finishing inside STARTABLE for his position (RB3 who finished RB14 is -11; RB30 who finished RB12 is +18).
// Only QB, RB, WR and TE. Keeper picks and auction drafts are left out by the caller (an auction's pick number isn't a price).
// Players under the games minimum get no finish rank; the ones you drafted early are listed as missed time instead.
export const POSITIONS = ['QB', 'RB', 'WR', 'TE'];
export const MIN_GAP = 3;            // a steal or a fall-short is at least this many spots
// A steal has to finish where it helps you: inside this many at his position (a late pick who climbed to RB40 isn't one).
export const STARTABLE = { QB: 12, RB: 24, WR: 30, TE: 12 };
// A fall-short has to finish below the tier he was taken in (blocks of 12: RB1 to RB12, RB13 to RB24, ...): a WR1 who finished WR7 hasn't.
export const TIER = 12;
export const MIN_GAMES_FLOOR = 4;
export const MIN_GAMES_SHARE = 0.5;
// Half of the weeks played, at least four, so a 14-week regular season asks for seven.
export const minGames = (weekCount) => Math.max(MIN_GAMES_FLOOR, Math.ceil(weekCount * MIN_GAMES_SHARE));
const round1 = (n) => Math.round(n * 10) / 10;

// weeks: [{ [playerId]: { pts, gp } }] (the chosen scale's points per player, one object per week loaded).
// drafts: [{ id, name, rounds, picks: [{ pick_no, round, roster_id, player_id, is_keeper }], rosterId }]
// posOf(id) -> 'QB' | ... | other; nameOf(id) -> display name.
export function buildDraftValue({ weeks, drafts, posOf, nameOf }) {
    const weekCount = weeks.length;
    const min = minGames(weekCount);
    const totals = new Map();
    weeks.forEach(w => Object.keys(w || {}).forEach(id => {
        const s = w[id];
        if (!s || typeof s.pts !== 'number') return;
        const played = s.gp != null ? s.gp > 0 : s.pts !== 0;
        if (!played) return;
        const pos = posOf(id);
        if (!POSITIONS.includes(pos)) return;
        const t = totals.get(id) || { pos, pts: 0, games: 0 };
        t.pts += s.pts; t.games++;
        totals.set(id, t);
    }));
    const finish = new Map();
    POSITIONS.forEach(pos => {
        const pool = [...totals.entries()].filter(([, t]) => t.pos === pos && t.games >= min)
            .map(([id, t]) => ({ id, ppg: t.pts / t.games, games: t.games }))
            .sort((a, b) => b.ppg - a.ppg || a.id.localeCompare(b.id));
        pool.forEach((p, i) => finish.set(p.id, { rank: i + 1, of: pool.length, ppg: round1(p.ppg), games: p.games }));
    });
    const byPlayer = new Map();
    drafts.forEach(d => {
        const counts = {};
        const half = Math.ceil((d.rounds || 0) / 2);
        (d.picks || []).slice().sort((a, b) => a.pick_no - b.pick_no).forEach(p => {
            const pos = posOf(p.player_id);
            if (!POSITIONS.includes(pos)) return;
            counts[pos] = (counts[pos] || 0) + 1;
            if (p.roster_id !== d.rosterId || p.is_keeper) return;
            const g = byPlayer.get(p.player_id) || { id: p.player_id, name: nameOf(p.player_id), pos, picks: [] };
            g.picks.push({ league: { id: d.id, name: d.name }, round: p.round, pickNo: p.pick_no, posRank: counts[pos], early: !d.rounds || p.round <= half });
            byPlayer.set(p.player_id, g);
        });
    });
    const avg = (picks) => picks.reduce((s, p) => s + p.posRank, 0) / picks.length;
    const steals = [], fellShort = [], missed = [];
    byPlayer.forEach(g => {
        const f = finish.get(g.id);
        const early = g.picks.filter(p => p.early);
        if (!f) {
            const t = totals.get(g.id);
            if (early.length) missed.push({ id: g.id, name: g.name, pos: g.pos, games: t ? t.games : 0, picks: g.picks });
            return;
        }
        const row = (picks) => ({ id: g.id, name: g.name, pos: g.pos, picks: g.picks, drafted: round1(avg(picks)), finish: f.rank, of: f.of, ppg: f.ppg, games: f.games, gap: round1(avg(picks) - f.rank) });
        const all = row(g.picks);
        if (all.gap >= MIN_GAP && f.rank <= STARTABLE[g.pos]) steals.push(all);
        // A late pick that flopped cost you little: only the early rounds (the first half of each draft) count against him.
        if (early.length) { const e = row(early); if (e.gap <= -MIN_GAP && e.finish > Math.ceil(Math.round(e.drafted) / TIER) * TIER) fellShort.push(e); }
    });
    steals.sort((a, b) => b.gap - a.gap || a.name.localeCompare(b.name));
    fellShort.sort((a, b) => a.gap - b.gap || a.name.localeCompare(b.name));
    missed.sort((a, b) => a.games - b.games || a.name.localeCompare(b.name));
    return { weekCount, minGames: min, draftCount: drafts.length, steals, fellShort, missed };
}
