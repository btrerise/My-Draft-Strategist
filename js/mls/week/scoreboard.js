// --- THIS WEEK: THE SCOREBOARD'S RULES (improvements S21) ---
// The Dashboard's "This week" card (week/thisWeek.js) shows every Sleeper league's matchup, live: the W-L, a line per
// league, and the matchups still in play. This module is its arithmetic, with no app state, DOM or fetches, so
// tests/unit/weekScoreboard.test.mjs can run it under node --test. thisWeek.js turns Sleeper's matchups, the player
// map and the week's game states into the plain objects these functions take.
//
// The rules are the owner's weekly recap skill's (sleeper-weekly-recap, v3), which they ran three times a week
// (before SNF, before MNF, after MNF):
// - A starter is live while his team's game isn't final and he isn't Out or on bye, whatever he has scored so far
//   (a 0.0 whose team still has to play is live). A 0.0 for a team that has played, is on bye or is out is a dead slot.
// - A matchup is in play (a "swing") when the trailing side has live players who could realistically close the gap
//   (typical remaining output: QB ~20, RB/WR ~15, TE ~8), or the lead is under about 25 and the trailing side still
//   has someone live. Trailing with nobody live, or leading while the opponent has nobody live, is effectively decided.
// - In Best Ball the lineup picks itself after the games, so anyone on the roster with a game to come can still count.
// - The whole week is provisional until its last game is final.

// What a live player can still add, by position: the skill's "typical remaining output". K and DEF weren't in the
// skill; 8, like a TE.
export const REACH_BY_POS = { QB: 20, RB: 15, WR: 15, TE: 8, K: 8, DEF: 8 };
// A lead under this is never "effectively decided" while the trailing side has someone live.
export const CLOSE_LEAD = 25;

const round1 = (n) => Math.round(n * 10) / 10;

// p: { team, gameState: 'pre' | 'in' | 'post' | null (unknown), onBye, out }.
// 'live' (still to play or playing), 'done' (his game is final) or 'dead' (no team, on bye, or out before playing).
export function starterState(p) {
    if (!p || !p.team || p.onBye) return 'dead';
    if (p.gameState === 'post') return 'done';
    if (p.out) return 'dead';
    return 'live';
}

// What a live player can still add: his position's typical output, less what he has already scored (a QB on 18 late
// in his game has about 2 left). Never negative.
export function reachOf(p) {
    const typical = REACH_BY_POS[p.pos] ?? 8;
    return Math.max(typical - Math.max(Number(p.points) || 0, 0), 0);
}

// One side of a matchup. starters / bench: [{ id, name, pos, team, points, gameState, onBye, out }].
// Returns { points, starters (each with .state), live, liveBench, reach }: live starters, and in Best Ball the live
// bench players too (any of them can still replace a starter's score). reach: what the live players can add; in
// Best Ball the best `starters.length` of everyone live, since only that many count.
export function sideSummary({ points, starters = [], bench = [], bestBall = false }) {
    const withState = (p) => ({ ...p, state: starterState(p) });
    const all = starters.map(withState);
    const live = all.filter(p => p.state === 'live');
    const liveBench = bestBall ? bench.map(withState).filter(p => p.state === 'live') : [];
    const reaches = [...live, ...liveBench].map(reachOf).sort((a, b) => b - a);
    const reach = round1((bestBall ? reaches.slice(0, Math.max(all.length, 1)) : reaches).reduce((s, n) => s + n, 0));
    return { points: round1(Number(points) || 0), starters: all, live, liveBench, reach };
}

const liveCount = (side) => side.live.length + side.liveBench.length;

// A head-to-head matchup from your side (me) and the opponent's.
// margin: your points less theirs. lead: 'me' | 'opp' | null (tied).
// status: 'done' (nobody live on either side), 'swing' (still in play) or 'decided' (effectively decided).
// underdogLive: whether the side behind has anyone left (for the wording).
export function classifyMatchup(me, opp) {
    const margin = round1(me.points - opp.points);
    const lead = margin > 0 ? 'me' : (margin < 0 ? 'opp' : null);
    if (liveCount(me) + liveCount(opp) === 0) return { margin, lead, status: 'done' };
    if (lead === null) return { margin, lead, status: 'swing' };
    const trailing = lead === 'me' ? opp : me;
    const gap = Math.abs(margin);
    if (liveCount(trailing) === 0) return { margin, lead, status: 'decided' };
    const swing = trailing.reach >= gap || gap < CLOSE_LEAD;
    return { margin, lead, status: swing ? 'swing' : 'decided' };
}

// A matchup counts toward the W-L only once at least this many starters on each side have played (their game has
// kicked off). Before that a W or L is a guess (owner, after the Thursday-night pass: "Predicting W-L before then is
// pointless"; 4 rather than 5 or 6 because some leagues start only 8). It's "too early to call" until then.
export const MIN_PLAYED = 4;
// Without the game states (ESPN's scoreboard didn't load), a starter with points has played.
export const playedCount = (side) => side.starters.filter(p => p.gameState === 'in' || p.gameState === 'post'
    || (p.gameState == null && (Number(p.points) || 0) !== 0)).length;
// Still in play, and a side has fewer than MIN_PLAYED who have played. A matchup that's done or effectively decided is
// never too early: its result is known.
export const tooEarlyToCall = (me, them, status) => status === 'swing' && Math.min(playedCount(me), playedCount(them)) < MIN_PLAYED;

// 'W' | 'L' | 'T' for the matchup as it stands.
export const resultOf = (m) => m.lead === 'me' ? 'W' : (m.lead === 'opp' ? 'L' : 'T');

// Your place this week, for a league that also plays the league median (Sleeper's league_average_match), among the
// OTHER teams' points (otherPoints leaves yours out, so your own score can't count as a team above you: F28, the owner's
// "13th of 12" when yours was rounded and the list's wasn't). rank 1 = most points; above = in the top half, which wins
// the median game. Give every team's score from the same function as yours.
export function medianPlace(myPoints, otherPoints) {
    const of = otherPoints.length + 1;
    const rank = otherPoints.filter(p => p > myPoints).length + 1;
    return { rank, of, above: rank <= of / 2 };
}

// A guillotine league (Sleeper type 3): no opponent, the lowest score among the teams still alive is chopped.
// others: [{ points, alive }] for every OTHER roster (alive: it still has players; yours is left out, as in medianPlace).
// Returns null when your team is out, else { rank, of, against, cushion }: your place among the alive teams, the score
// you're measured against (the lowest of the others: the chop line, or when you're the lowest, the next team up) and how
// far you are above it (negative: below).
export function guillotinePlace(myPoints, others, myAlive = true) {
    if (!myAlive) return null;
    const alive = others.filter(t => t.alive).map(t => Number(t.points) || 0);
    const rank = alive.filter(p => p > myPoints).length + 1;
    const lowestOther = alive.length ? Math.min(...alive) : myPoints;
    return { rank, of: alive.length + 1, against: round1(lowestOther), cushion: round1(myPoints - lowestOther) };
}

// The headline: the W-L as it stands across head-to-head matchups, split paid / free, redraft / dynasty and, for dynasty
// and keeper leagues, competing / rebuilding.
// rows: [{ result: 'W' | 'L' | 'T', paid, group: 'redraft' | 'dynasty', keeper, direction, status, early }]. Keeper
// counts with redraft. direction: leagueDirection's ('competing' | 'rebuilding', or null for a redraft league, which
// isn't in that split). A matchup too early to call (early) is left out of every count and counted in tooEarly instead.
export function summarize(rows) {
    const blank = () => ({ W: 0, L: 0, T: 0 });
    const out = { all: blank(), paid: blank(), free: blank(), redraft: blank(), dynasty: blank(), competing: blank(), rebuilding: blank(), stillLive: 0, tooEarly: 0, keeper: false };
    rows.forEach(r => {
        if (r.keeper) out.keeper = true;
        if (r.early) { out.tooEarly++; return; }
        out.all[r.result]++;
        out[r.paid ? 'paid' : 'free'][r.result]++;
        out[r.group === 'dynasty' ? 'dynasty' : 'redraft'][r.result]++;
        if (r.direction === 'competing' || r.direction === 'rebuilding') out[r.direction][r.result]++;
        if (r.status === 'swing') out.stillLive++;
    });
    return out;
}

// Competing / Rebuilding (improvements S28, the owner's choice): a dynasty or keeper league (kind: the Power Rankings'
// getPowerLeagueKind, so a keeper league set to play as redraft is out) is Competing with the Roster tab's "I'm
// competing this year" on, and Rebuilding otherwise, including a league where it was never touched. Redraft: null.
export function leagueDirection(kind, competing) {
    if (kind !== 'dynasty') return null;
    return competing ? 'competing' : 'rebuilding';
}

// "9–6", or "9–6–1" with a tie.
export const recordText = (r) => `${r.W}–${r.L}${r.T ? `–${r.T}` : ''}`;

// The order of the matchups still in play: the most uncertain first, by the Simulator's win chance when it has one
// (the underdog side's chance: a comeback when you trail, a collapse when you lead), else by the gap left once the
// trailing side's reach is counted.
// A matchup with no win chance (Best Ball, or before the Simulator answers) but with trailReach (what the side behind
// can still add) gets a rough one from the gap: 50 when the gap is nothing, 0 when it takes everything they have left.
export function swingOrder(a, b) {
    const upset = (m) => m.winChance != null ? Math.min(m.winChance, 100 - m.winChance)
        : (m.trailReach > 0 ? 50 * Math.max(0, 1 - Math.abs(m.margin) / m.trailReach) : null);
    const ua = upset(a), ub = upset(b);
    if (ua != null && ub != null && ua !== ub) return ub - ua;
    if (ua != null && ub == null) return -1;
    if (ua == null && ub != null) return 1;
    return Math.abs(a.margin) - Math.abs(b.margin);
}

// The week in the address: /lineup/?week=6 opens the Scoreboard on week 6 (improvements S21, for testing; since S28 the
// Scoreboard's arrows choose the week, and the tests still use this). 1-18, else null.
export function weekFromSearch(search) {
    const raw = new URLSearchParams(search || '').get('week');
    if (raw == null || !/^\d{1,2}$/.test(raw)) return null;
    const n = Number(raw);
    return n >= 1 && n <= 18 ? n : null;
}

// The Scoreboard's arrows (S28): the week a step lands on, between week 1 and `last` (this week's recap, or the
// address's week when that's later), or null when there's no week that way.
export function stepWeek(week, step, last) {
    if (week == null || last == null) return null;
    const next = week + step;
    return next >= 1 && next <= last ? next : null;
}

// --- FROM A SLEEPER SYNC (leagues/sync.js) ---
// Saved on the league at sync, so the card needn't fetch them again (a league synced before S21 has none until its
// next sync; thisWeek.js then reads them from Sleeper once per visit).

// { roster_id: owner's display name } for every team, from the league's users and rosters.
// A Sleeper user's team name (metadata.team_name), or their name when they haven't set one: what every team is
// called in the app (S59).
export function sleeperTeamName(u) {
    const team = u && u.metadata && typeof u.metadata.team_name === 'string' ? u.metadata.team_name.trim() : '';
    return team || (u && (u.display_name || u.username)) || '';
}

export function teamNamesFrom(users, rosters) {
    const byUser = {};
    (Array.isArray(users) ? users : []).forEach(u => { if (u && u.user_id) byUser[u.user_id] = sleeperTeamName(u); });
    const out = {};
    (Array.isArray(rosters) ? rosters : []).forEach(r => {
        if (!r || r.roster_id == null) return;
        out[r.roster_id] = byUser[r.owner_id] || `Team ${r.roster_id}`;
    });
    return out;
}

// Whether the league also plays the league median each week (Sleeper's league_average_match), and whether it's a
// guillotine league (type 3; a redraft league with no opponent, where the lowest score is chopped each week).
export const playsMedian = (settings) => !!(settings && settings.league_average_match === 1);
export const isGuillotine = (settings) => !!(settings && settings.type === 3);

// Your season record from the league's rosters, for the Roster tab:
// { wins, losses, ties, pf, pa, standing, pfRank, paRank, of, division, divisionRank, seed, playoffTeams }.
// pfRank / paRank: 1 = the most points for (or against) in the league. standing: your place in the whole league,
// 1 = first. Sleeper sends no standings, so they're worked out here the way Sleeper orders them: win percentage (a tie
// counts as half a win), then points for, then points against.
// With divisions (league.settings.divisions over 1, and a division on the rosters): division is its name from the
// league's metadata (division_1, ...; "Division 2" without one), divisionRank your place in it, and seed your place in
// the playoff order as Sleeper seeds a league with divisions: the division winners take the top seeds, in that order,
// then the best of the rest regardless of division. playoffTeams is how many get in (null if Sleeper doesn't say); a
// seed above it means you're out for now.
// Without divisions those four are null. null before anyone has played, or without your roster.
export function seasonRecord(rosters, rosterId, league) {
    const list = Array.isArray(rosters) ? rosters.filter(r => r && r.settings) : [];
    const mine = list.find(r => r.roster_id === rosterId);
    if (!mine) return null;
    const pts = (r, k) => (Number(r.settings[k]) || 0) + (Number(r.settings[`${k}_decimal`]) || 0) / 100;
    const s = mine.settings;
    const wins = Number(s.wins) || 0, losses = Number(s.losses) || 0, ties = Number(s.ties) || 0;
    if (wins + losses + ties === 0) return null;
    const pf = round1(pts(mine, 'fpts')), pa = round1(pts(mine, 'fpts_against'));
    const rankBy = (k, mineVal) => list.filter(r => round1(pts(r, k)) > mineVal).length + 1;
    const winPct = (r) => {
        const w = Number(r.settings.wins) || 0, l = Number(r.settings.losses) || 0, t = Number(r.settings.ties) || 0;
        return (w + l + t) ? (w + t / 2) / (w + l + t) : 0;
    };
    // Best first; roster id last, so the order is the same on every sync.
    const better = (a, b) => (winPct(b) - winPct(a)) || (pts(b, 'fpts') - pts(a, 'fpts'))
        || (pts(b, 'fpts_against') - pts(a, 'fpts_against')) || (a.roster_id - b.roster_id);
    const table = list.slice().sort(better);
    const standing = table.indexOf(mine) + 1;

    let division = null, divisionRank = null, seed = null, playoffTeams = null;
    const settings = (league && league.settings) || {};
    const myDiv = Number(s.division) || 0;
    if (Number(settings.divisions) > 1 && myDiv) {
        const meta = (league && league.metadata) || {};
        division = meta[`division_${myDiv}`] || `Division ${myDiv}`;
        divisionRank = table.filter(r => Number(r.settings.division) === myDiv).indexOf(mine) + 1;
        const winners = [];
        table.forEach(r => {
            const d = Number(r.settings.division) || 0;
            if (d && !winners.some(w => Number(w.settings.division) === d)) winners.push(r);
        });
        const order = winners.concat(table.filter(r => !winners.includes(r)));
        playoffTeams = Number(settings.playoff_teams) || null;
        seed = order.indexOf(mine) + 1;
    }
    return { wins, losses, ties, pf, pa, standing, pfRank: rankBy('fpts', pf), paRank: rankBy('fpts_against', pa), of: list.length,
        division, divisionRank, seed, playoffTeams };
}

// The words of your season record (league.record, from seasonRecord), shared by the Roster tab's line and the Dashboard
// card's so the two never disagree (improvements S51). wl: "7–3" (or "7–3–1"). standing: "2nd of 12" when there are no
// divisions (null otherwise, or before the standing was stored). With divisions the seed stands in: seed "4th seed of
// 6", or, below the playoff line, seed "Out of playoffs (7th)" with out: true. Null record (manual league, synced before
// S21, nobody has played yet): null.
export function recordParts(r) {
    if (!r) return null;
    const wl = `${r.wins}\u2013${r.losses}${r.ties ? `\u2013${r.ties}` : ''}`;
    const divisions = !!(r.division && r.divisionRank);
    let seed = null, out = false;
    if (divisions && r.seed) {
        out = !!(r.playoffTeams && r.seed > r.playoffTeams);
        seed = out ? `Out of playoffs (${ordinal(r.seed)})` : `${ordinal(r.seed)} seed${r.playoffTeams ? ` of ${r.playoffTeams}` : ''}`;
    }
    const standing = r.standing && !seed ? `${ordinal(r.standing)} of ${r.of}` : null;
    return { wl, standing, seed, out, divisions };
}

// "7–3 · 2nd of 12", "7–3 · 2nd seed of 6" or "7–3" alone; null with no record. The Dashboard card's line.
export function recordLineText(r) {
    const p = recordParts(r);
    return p ? [p.wl, p.seed || p.standing].filter(Boolean).join(' \u00b7 ') : null;
}

// 1st, 2nd, 3rd, 4th... 11th, 12th, 13th, 21st.
export function ordinal(n) {
    const v = n % 100;
    const suffix = (v >= 11 && v <= 13) ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th');
    return `${n}${suffix}`;
}
