// --- YOUR PLAYOFF PICTURE: THE TOP OF THE SCOREBOARD'S PLAYOFFS VIEW (improvements S47b) ---
// Pure (no DOM, no app state): week/seasonView.js fetches and draws; unit-tested in tests/unit/playoffPicture.test.mjs.
//
// Owner's idea (2026-12-14, the night week 14 ended): once the regular season is over, one place that says, league by
// league, whether you made the playoffs, your seed, and whether you have a bye; then, through the playoffs, the round
// you're in and who's next, or how it ended. He chose the top of the Playoffs view, from week 14 Final to the end.
//
// Sources (checked on the owner's leagues, 2026-12-14): Sleeper's roster records count the regular season only (a
// finished 2025 league: 14 games each), so the seeding comes from them, plus any regular-season week Sleeper hasn't
// processed yet (Monday night to Wednesday), from that week's final scores. Sleeper fills the winners' bracket from the
// standings as they stand, so until its records include the last week the bracket can be a week stale: before round 1
// is played the picture pairs the seeds itself (k v size+1-k, as Sleeper does), and from then on reads the bracket.
import { applyFinals, bracketSize, byeCount, currentSeeds } from '../sim/playoffs.js';
import { pairsFrom } from '../leagues/playoffData.js';
import { roundWeeks } from './seasonRecap.js';

const ROUND_NAMES = ['Final', 'Semifinal', 'Quarterfinal'];
export const ordinal = (n) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th')}`;
const pts = (r, k) => (Number(r.settings[k]) || 0) + (Number(r.settings[`${k}_decimal`]) || 0) / 100;
// A place game (3rd, 5th): p set, but not 1 (Sleeper marks the final p: 1).
const isPlace = (g) => !!g.p && g.p !== 1;
const pointsOf = (e) => (typeof e.custom_points === 'number' ? e.custom_points : (Number(e.points) || 0));

// The league's regular season: its first week, the playoffs' first week, and the weeks Sleeper's records already hold.
export function regularSeasonOf(settings, rosters) {
    const s = settings || {};
    const start = Number(s.playoff_week_start) || 0;
    const teams = Number(s.playoff_teams) || 0;
    const first = Number(s.start_week) || 1;
    const list = (Array.isArray(rosters) ? rosters : []).filter(r => r && r.settings && r.roster_id != null);
    if (!start || !teams || s.type === 3 || list.length < 2) return null;
    const median = s.league_average_match === 1;
    const played = Math.max(...list.map(r => (Number(r.settings.wins) || 0) + (Number(r.settings.losses) || 0) + (Number(r.settings.ties) || 0)));
    const counted = first + Math.round(played / (median ? 2 : 1));   // the first week the records don't hold
    return { start, teams, first, median, counted, missing: Array.from({ length: Math.max(0, start - counted) }, (_, i) => counted + i) };
}

/**
 * One league's line. settings: Sleeper's league settings; rosters: its rosters; finals: { week: matchups } for the
 * regular-season weeks the records don't hold yet (regularSeasonOf(...).missing); winners: its winners' bracket (or
 * null); rosterId: yours. Returns null when it can't say (no playoffs, a guillotine league, a missing week's scores),
 * else { seed, of, teams, byes, kind, label, opponent, opponentSeed, round, roundName, weeks, place }:
 *   bye        a first-round bye (before round 1 is played)
 *   title      a title-run game to play (round 1 vs a seed, or later rounds from the bracket); opponent null if not set
 *   place      a place game to play (3rd, 5th), or a finished place (place set)
 *   champion   you won the final
 *   out        you lost in the title run (roundName: where), with no place game left
 *   missed     not in the playoffs
 */
export function pictureFor({ settings, rosters, finals = {}, winners = null, rosterId }) {
    const rs = regularSeasonOf(settings, rosters);
    if (!rs || rosterId == null) return null;
    const list = rosters.filter(r => r && r.settings && r.roster_id != null);
    const divisions = Number(settings.divisions) > 1 && list.every(r => Number(r.settings.division) > 0);
    let standings = list.map(r => ({
        rid: r.roster_id, w: Number(r.settings.wins) || 0, l: Number(r.settings.losses) || 0, t: Number(r.settings.ties) || 0,
        pf: Math.round(pts(r, 'fpts') * 100) / 100, div: divisions ? Number(r.settings.division) : 0,
    }));
    if (rs.missing.length) {
        const done = [];
        for (const w of rs.missing) {
            const m = finals && finals[w];
            if (!Array.isArray(m) || !m.length) return null;
            const points = {};
            m.forEach(e => { points[e.roster_id] = pointsOf(e); });
            done.push({ games: pairsFrom(m), points });
        }
        standings = applyFinals(standings, done, rs.median);
    }
    const seeds = currentSeeds({ standings, divisions });
    const at = seeds.findIndex(t => t.rid === rosterId);
    if (at < 0) return null;
    const P = Math.min(rs.teams, seeds.length);
    const base = { seed: at + 1, of: seeds.length, teams: P, byes: byeCount(P) };
    const games = (Array.isArray(winners) ? winners : []).filter(g => g && g.r != null);
    const titleRounds = Math.max(0, ...games.filter(g => !isPlace(g)).map(g => g.r));
    const rounds = titleRounds || Math.round(Math.log2(bracketSize(P)));
    const nameOf = (r) => ROUND_NAMES[rounds - r] || `Round ${r}`;
    const weeksOf = (r) => roundWeeks(settings, r, rounds);
    const started = games.some(g => g.r === 1 && g.w != null);

    // Before round 1 is played: from the seeds.
    if (!started) {
        if (at >= P) return { ...base, kind: 'missed', label: 'Missed playoffs' };
        if (at < base.byes) return { ...base, kind: 'bye', label: 'Bye', round: 1, roundName: nameOf(2), weeks: weeksOf(1), nextWeeks: weeksOf(2) };
        const size = bracketSize(P);
        const oppSeed = size + 1 - (at + 1);
        const opp = seeds[oppSeed - 1];
        return { ...base, kind: 'title', label: nameOf(1), round: 1, roundName: nameOf(1), weeks: weeksOf(1), opponent: opp ? opp.rid : null, opponentSeed: oppSeed };
    }
    // From round 1 on: the bracket.
    const mine = games.filter(g => g.t1 === rosterId || g.t2 === rosterId);
    if (!mine.length) return { ...base, kind: 'missed', label: 'Missed playoffs' };
    const seedOf = (rid) => { const k = seeds.findIndex(t => t.rid === rid); return k < 0 ? null : k + 1; };
    const other = (g) => (g.t1 === rosterId ? g.t2 : g.t1) ?? null;
    const final = mine.find(g => g.p === 1 && g.w != null);
    if (final) return final.w === rosterId ? { ...base, kind: 'champion', label: 'Champion' } : { ...base, kind: 'place', label: '2nd place', place: 2 };
    const open = mine.filter(g => g.w == null).sort((a, b) => a.r - b.r)[0];
    if (open && !isPlace(open)) {
        const opponent = other(open);
        return { ...base, kind: 'title', label: nameOf(open.r), round: open.r, roundName: nameOf(open.r), weeks: weeksOf(open.r), opponent, opponentSeed: opponent == null ? null : seedOf(opponent) };
    }
    const lost = mine.filter(g => !isPlace(g) && g.l === rosterId).sort((a, b) => a.r - b.r)[0];
    const outIn = lost ? nameOf(lost.r) : null;
    if (open) {
        const opponent = other(open);
        return { ...base, kind: 'place', label: `For ${ordinal(open.p)}`, round: open.r, roundName: outIn, weeks: weeksOf(open.r), opponent, opponentSeed: opponent == null ? null : seedOf(opponent), forPlace: open.p };
    }
    const placed = mine.filter(g => isPlace(g) && g.w != null).sort((a, b) => b.r - a.r)[0];
    if (placed) { const place = placed.w === rosterId ? placed.p : placed.p + 1; return { ...base, kind: 'place', label: `${ordinal(place)} place`, place, roundName: outIn }; }
    if (lost) return { ...base, kind: 'out', label: 'Out', roundName: outIn, round: lost.r };
    return { ...base, kind: 'title', label: 'Playoffs', opponent: null, opponentSeed: null };
}

// "Playoffs in 12 of 18 leagues · 4 byes" before round 1; "Alive in 5 of 12 · Champion in 1" after.
export function pictureHeadline(rows) {
    const made = rows.filter(r => r.kind !== 'missed');
    const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
    if (!rows.length) return '';
    const started = rows.some(r => r.kind === 'out' || r.kind === 'champion' || (r.kind === 'place') || (r.kind === 'title' && r.round > 1));
    if (!started) {
        const byes = rows.filter(r => r.kind === 'bye').length;
        return `Playoffs in ${made.length} of ${plural(rows.length, 'league')}${byes ? ` · ${plural(byes, 'bye')}` : ''}`;
    }
    const alive = rows.filter(r => r.kind === 'title' || r.kind === 'bye').length;
    const champs = rows.filter(r => r.kind === 'champion').length;
    return `Alive in ${alive} of ${plural(made.length, 'playoff league')}${champs ? ` · Champion in ${champs}` : ''}`;
}
