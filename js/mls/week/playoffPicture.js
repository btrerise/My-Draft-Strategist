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
//
// F52: Sleeper writes a round's winners hours after its last game (week 15 of 2026: still none at 9 AM Phoenix on the
// Tuesday). Until it does, your own result comes from the round's final scores (`results`), and only yours: who you play
// next stays "to be decided", since some leagues re-seed each round. Once the bracket has the round, the bracket wins.
import { applyFinals, bracketSize, byeCount, currentSeeds } from '../sim/playoffs.js';
import { pairsFrom } from '../leagues/playoffData.js';
import { losersGame, placeAhead, roundWeeks } from './seasonRecap.js';

const ROUND_NAMES = ['Final', 'Semifinal', 'Quarterfinal'];
export const ordinal = (n) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th')}`;
const pts = (r, k) => (Number(r.settings[k]) || 0) + (Number(r.settings[`${k}_decimal`]) || 0) / 100;
// A place game (3rd, 5th): p set, but not 1 (Sleeper marks the final p: 1).
const isPlace = (g) => !!g.p && g.p !== 1;
const pointsOf = (e) => (typeof e.custom_points === 'number' ? e.custom_points : (Number(e.points) || 0));

// Your next game in the winners' bracket that Sleeper has no winner for yet: { game, weeks } or null. The Scoreboard loads
// those weeks' scores once they're over (seasonView.js), for `results` below.
export function undecidedGame({ settings, winners, rosterId }) {
    const games = (Array.isArray(winners) ? winners : []).filter(g => g && g.r != null);
    const game = games.filter(g => g.w == null && (g.t1 === rosterId || g.t2 === rosterId)).sort((a, b) => a.r - b.r)[0];
    if (!game) return null;
    const rounds = Math.max(0, ...games.filter(g => !isPlace(g)).map(g => g.r));
    return { game, weeks: roundWeeks(settings, game.r, rounds) };
}

// How that game went, from the final scores of all its weeks (a two-week round is their sum): 'W', 'L', 'T', or null when
// the scores can't say (a week not over or not loaded, or Sleeper paired you with someone else that week).
function resultFrom({ game, weeks }, results, rosterId) {
    const opponent = (game.t1 === rosterId ? game.t2 : game.t1) ?? null;
    const played = weeks.map(w => results && results[w]);
    if (opponent == null || !played.length || !played.every(x => x && x.opponent === opponent)) return null;
    const sum = (k) => Math.round(played.reduce((t, x) => t + (Number(x[k]) || 0), 0) * 100);
    const mine = sum('mine'), theirs = sum('theirs');
    if (!mine && !theirs) return null;
    return mine > theirs ? 'W' : mine < theirs ? 'L' : 'T';
}

// What the loser of `game` plays for next round: { place } (null: a losers' game with no place Sleeper names), or null when
// the bracket has nothing for them. Sleeper links a place game, or an unmarked losers' game, to the game it takes losers
// from. Without links (a league that re-seeds), a semifinal's losers play for 3rd, and an earlier round's place game counts
// only if every loser of the round has a spot in it; a losers' game's loser only follows a link.
function afterLoss(games, game, { inLosersGame = false } = {}) {
    const next = games.filter(g => g.r === game.r + 1);
    const linked = next.find(g => [g.t1_from, g.t2_from].some(f => f && f.l === game.m));
    if (linked) return { place: isPlace(linked) ? linked.p : placeAhead(games, linked) };
    if (inLosersGame) return null;
    // More games next round than the title run needs: losers' games Sleeper hasn't marked or linked yet (seven playoff teams,
    // F54). Their winners' place is the one linked to them; the loser who skips the round plays for the same place.
    const titleRound = Math.max(...games.filter(g => !isPlace(g)).map(g => g.r));
    const unmarked = next.filter(g => !isPlace(g));
    if (game.r < titleRound && unmarked.length > 2 ** (titleRound - next[0].r)) {
        return { place: unmarked.map(g => placeAhead(games, g)).find(p => p != null) ?? null };
    }
    const bare = next.filter(g => isPlace(g) && !g.t1_from && !g.t2_from);
    if (game.r === titleRound - 1) { const third = bare.find(g => g.p === 3); return third ? { place: 3 } : null; }
    const losers = games.filter(g => !isPlace(g) && g.r === game.r).length;
    return bare.length === 1 && losers === 2 ? { place: bare[0].p } : null;
}

// Where winning or losing `game` (how: 'W' or 'L') leaves you: { next: 'title' | 'place', place } (a game next round), or
// { end: 'champion' | 'place' | 'out', place } (no more games). place: null for a losers' game with no place Sleeper names.
function stepAfter(games, game, how, rosterId) {
    const won = how === 'W';
    if (isPlace(game)) return { end: 'place', place: won ? game.p : game.p + 1 };
    const after = losersGame(games, game, rosterId);
    if (after) {
        const ahead = won ? (after.place ? after : null) : afterLoss(games, game, { inLosersGame: true });
        return ahead ? { next: 'place', place: ahead.place } : { end: 'out' };
    }
    if (game.r === Math.max(...games.filter(g => !isPlace(g)).map(g => g.r))) return won ? { end: 'champion' } : { end: 'place', place: 2 };
    if (won) return { next: 'title' };
    const ahead = afterLoss(games, game);
    return ahead ? { next: 'place', place: ahead.place } : { end: 'out' };
}

// The same from your final scores alone, for the round Sleeper has no winner for yet: { round (the one just played), next |
// end, place }, or null when the scores can't say. The Dashboard, Lineup tab and Scoreboard chips (playoffStatus.js, F54).
export function settledStep({ settings, winners, rosterId, results }) {
    const undecided = undecidedGame({ settings, winners, rosterId });
    const how = undecided ? resultFrom(undecided, results, rosterId) : null;
    if (how !== 'W' && how !== 'L') return null;
    return { round: undecided.game.r, ...stepAfter(winners.filter(g => g && g.r != null), undecided.game, how, rosterId) };
}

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
 * null); rosterId: yours; results: { week: { mine, theirs, opponent } }, your final scores in the playoff weeks that are
 * over; overThrough: the last week that's over (0: none in the playoffs). Returns null when it can't say (no playoffs, a guillotine league, a missing week's scores),
 * else { seed, of, teams, byes, kind, label, opponent, opponentSeed, round, roundName, weeks, place }:
 *   bye        a first-round bye (before round 1 is played)
 *   title      a title-run game to play (round 1 vs a seed, or later rounds from the bracket); opponent null if not set
 *   place      a place game to play (3rd, 5th), or a finished place (place set)
 *   champion   you won the final
 *   out        you lost in the title run (roundName: where), with no place game left
 *   missed     not in the playoffs
 * From the final scores, before Sleeper's bracket has the round (F52): `won` names the round you just won (a title line
 * for the next round, opponent null), and `tied` marks a game that ended level (Sleeper settles it).
 */
export function pictureFor({ settings, rosters, finals = {}, winners = null, rosterId, results = null, overThrough = 0 }) {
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

    // The bracket has no winner yet for a game of yours whose weeks are over: your result from the final scores.
    const undecided = undecidedGame({ settings, winners, rosterId });
    const result = undecided ? resultFrom(undecided, results, rosterId) : null;
    if (result === 'W' || result === 'L') return fromScores(undecided.game, result);
    // Round 1's weeks are over and you had a bye: on to round 2.
    if (!started && undecided && undecided.game.r > 1 && overThrough >= Math.max(...weeksOf(1))) {
        const r = undecided.game.r;
        return { ...base, kind: 'title', label: nameOf(r), round: r, roundName: nameOf(r), weeks: weeksOf(r), opponent: null, opponentSeed: null };
    }
    const tied = result === 'T' ? { tied: true } : {};

    // Before round 1 is played: from the seeds.
    if (!started && !tied.tied) {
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
    const after = open && losersGame(games, open, rosterId);   // a losers' game Sleeper doesn't mark as one
    if (open && !isPlace(open) && !after) {
        const opponent = other(open);
        return { ...base, kind: 'title', label: nameOf(open.r), round: open.r, roundName: nameOf(open.r), weeks: weeksOf(open.r), opponent, opponentSeed: opponent == null ? null : seedOf(opponent), ...tied };
    }
    const lost = mine.filter(g => !isPlace(g) && g.l === rosterId).sort((a, b) => a.r - b.r)[0];
    const outIn = lost ? nameOf(lost.r) : null;
    if (open) {
        const opponent = other(open);
        const p = after ? after.place : open.p;
        return { ...base, kind: 'place', label: p ? `For ${ordinal(p)}` : 'Consolation', round: open.r, roundName: outIn, weeks: weeksOf(open.r), opponent, opponentSeed: opponent == null ? null : seedOf(opponent), forPlace: p, ...tied };
    }
    const placed = mine.filter(g => isPlace(g) && g.w != null).sort((a, b) => b.r - a.r)[0];
    if (placed) { const place = placed.w === rosterId ? placed.p : placed.p + 1; return { ...base, kind: 'place', label: `${ordinal(place)} place`, place, roundName: outIn }; }
    if (lost) return { ...base, kind: 'out', label: 'Out', roundName: outIn, round: lost.r };
    return { ...base, kind: 'title', label: 'Playoffs', opponent: null, opponentSeed: null };

    // Your line once the scores have settled `game`, worded as the bracket's will be when Sleeper updates it.
    function fromScores(game, how) {
        const r = game.r, step = stepAfter(games, game, how, rosterId);
        // The title round you lost in: this one, or an earlier one when this was a place or losers' game.
        const lost = games.find(g => !isPlace(g) && g.l === rosterId);
        const lostIn = lost ? nameOf(lost.r) : isPlace(game) ? null : nameOf(r);
        if (step.end === 'champion') return { ...base, kind: 'champion', label: 'Champion' };
        if (step.end === 'place') return { ...base, kind: 'place', label: `${ordinal(step.place)} place`, place: step.place, ...(isPlace(game) ? { roundName: lostIn } : {}) };
        if (step.end === 'out') return { ...base, kind: 'out', label: 'Out', roundName: lostIn, ...(lost ? {} : { round: r }) };
        const next = { round: r + 1, weeks: weeksOf(r + 1), opponent: null, opponentSeed: null };
        if (step.next === 'title') return { ...base, ...next, kind: 'title', label: nameOf(r + 1), roundName: nameOf(r + 1), won: nameOf(r) };
        return { ...base, ...next, kind: 'place', label: step.place ? `For ${ordinal(step.place)}` : 'Consolation', roundName: lostIn, forPlace: step.place };
    }
}

// "Playoffs in 12 of 18 leagues · 4 byes" before round 1; "Alive in 5 of 12 · Champion in 1" after.
// over: an earlier season (S63), where nobody is alive any more.
export function pictureHeadline(rows, { over = false } = {}) {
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
    if (over) return `Made the playoffs in ${made.length} of ${plural(rows.length, 'league')}${champs ? ` · Champion in ${champs}` : ''}`;
    return `Alive in ${alive} of ${plural(made.length, 'playoff league')}${champs ? ` · Champion in ${champs}` : ''}`;
}
