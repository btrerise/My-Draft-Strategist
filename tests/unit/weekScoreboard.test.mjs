// The This week card's rules (improvements S21, js/mls/week/scoreboard.js): who's live, what's a swing, the
// league median, guillotine places, the headline's splits, the order of the swings, and the season record.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    weekFromSearch, starterState, reachOf, sideSummary, classifyMatchup, resultOf, medianPlace, guillotinePlace, summarize, recordText,
    swingOrder, teamNamesFrom, sleeperTeamName, playsMedian, isGuillotine, seasonRecord, ordinal, playedCount, tooEarlyToCall, MIN_PLAYED,
    leagueDirection, stepWeek,
} from '../../js/mls/week/scoreboard.js';

const p = (pos, points, gameState, extra = {}) => ({ id: `${pos}${points}${gameState}`, name: pos, pos, team: 'MIN', points, gameState, onBye: false, out: false, ...extra });
const side = (points, starters, opts = {}) => sideSummary({ points, starters, ...opts });

test('a starter is live until his game is final; bye, no team or Out is a dead slot', () => {
    assert.equal(starterState(p('WR', 0, 'pre')), 'live');
    assert.equal(starterState(p('WR', 7, 'in')), 'live');
    assert.equal(starterState(p('WR', 0, null)), 'live'); // game state unknown: still counts as live
    assert.equal(starterState(p('WR', 0, 'post')), 'done');
    assert.equal(starterState(p('WR', 0, 'pre', { onBye: true })), 'dead');
    assert.equal(starterState(p('WR', 0, 'pre', { out: true })), 'dead');
    assert.equal(starterState(p('WR', 0, 'pre', { team: null })), 'dead');
});

test('reach: the position\'s typical output less what he has scored', () => {
    assert.equal(reachOf(p('QB', 0, 'pre')), 20);
    assert.equal(reachOf(p('QB', 18, 'in')), 2);
    assert.equal(reachOf(p('WR', 0, 'pre')), 15);
    assert.equal(reachOf(p('TE', 10, 'in')), 0);
    assert.equal(reachOf(p('K', 0, 'pre')), 8);
});

test('trailing by 12 with a live WR is a swing; trailing with nobody live is decided', () => {
    const me = side(98, [p('WR', 0, 'pre'), p('QB', 22, 'post')]);
    const them = side(110, [p('QB', 24, 'post')]);
    const m = classifyMatchup(me, them);
    assert.deepEqual([m.margin, m.lead, m.status, resultOf(m)], [-12, 'opp', 'swing', 'L']);

    const lead = classifyMatchup(side(130.4, [p('WR', 0, 'pre')]), side(95.2, [p('QB', 20, 'post')]));
    assert.deepEqual([lead.status, resultOf(lead)], ['decided', 'W']); // leading while the opponent has nobody left
});

test('a lead under 25 is in play while the trailing side has someone; a bigger gap than the reach is decided', () => {
    // Trailing by 20 with a TE left (reach 8): under 25, so still in play.
    assert.equal(classifyMatchup(side(80, [p('TE', 0, 'pre')]), side(100, [p('QB', 1, 'post')])).status, 'swing');
    // Trailing by 30 with a TE left: decided.
    assert.equal(classifyMatchup(side(70, [p('TE', 0, 'pre')]), side(100, [p('QB', 1, 'post')])).status, 'decided');
    // Trailing by 30 with a QB and a WR left (reach 35): in play.
    assert.equal(classifyMatchup(side(70, [p('QB', 0, 'pre'), p('WR', 0, 'pre')]), side(100, [])).status, 'swing');
    // Tied with someone live: in play. Nobody live anywhere: done.
    assert.equal(classifyMatchup(side(90, [p('WR', 0, 'pre')]), side(90, [])).status, 'swing');
    const done = classifyMatchup(side(90, [p('WR', 9, 'post')]), side(91, [p('WR', 9, 'post')]));
    assert.deepEqual([done.status, resultOf(done)], ['done', 'L']);
});

test('Best Ball: a live bench player counts, since the lineup picks itself', () => {
    const me = side(90, [p('WR', 0, 'post')], { bestBall: true, bench: [p('RB', 0, 'pre')] });
    assert.equal(me.liveBench.length, 1);
    assert.equal(me.reach, 15);
    assert.equal(classifyMatchup(me, side(100, [])).status, 'swing');
    // Not Best Ball: the bench is ignored.
    assert.equal(side(90, [p('WR', 0, 'post')], { bench: [p('RB', 0, 'pre')] }).liveBench.length, 0);
});

test('the league median: your place among the other teams\' points', () => {
    assert.deepEqual(medianPlace(120, [130, 110, 100]), { rank: 2, of: 4, above: true });
    assert.deepEqual(medianPlace(110, [130, 120, 100]), { rank: 3, of: 4, above: false });
    assert.deepEqual(medianPlace(110, [130, 110, 100]), { rank: 2, of: 4, above: true }); // a tie doesn't put you below
});

// F28: the owner's LRD Cucks (12 teams, Best Ball, plays the median; you are roster 3) read "Median: L (13th of 12)".
// Every Best Ball score is a sum of half-PPR points, kept to two decimals; yours was rounded to one before it was ranked
// against all 12, your own unrounded score among them. Last on 63.44 (shown 63.4), your own 63.44 counted as a team above.
test('F28: last place with a two-decimal score is 12th of 12, never 13th', () => {
    const others = [131.06, 118.5, 112.24, 104.9, 101.36, 97.72, 92.18, 88.4, 81.02, 76.66, 70.3];
    assert.deepEqual(medianPlace(63.44, others), { rank: 12, of: 12, above: false });
    // Any score, any league: the place is between 1st and the number of teams.
    for (const me of [0, 63.44, 70.3, 99.99, 131.06, 140]) {
        const m = medianPlace(me, others);
        assert.ok(m.rank >= 1 && m.rank <= m.of && m.of === 12, `${me}: ${m.rank} of ${m.of}`);
        const g = guillotinePlace(me, others.map(points => ({ points, alive: true })));
        assert.ok(g.rank >= 1 && g.rank <= g.of && g.of === 12, `${me}: ${g.rank} of ${g.of} alive`);
    }
});

test('guillotine: your place among the teams still alive and the cushion over the lowest of the others', () => {
    const others = (...pts) => [...pts.map(points => ({ points, alive: true })), { points: 0, alive: false }];
    assert.deepEqual(guillotinePlace(90, others(100, 80)), { rank: 2, of: 3, against: 80, cushion: 10 });
    assert.deepEqual(guillotinePlace(80, others(100, 90)), { rank: 3, of: 3, against: 90, cushion: -10 }); // lowest: behind the next team
    // F28: a two-decimal score below the rest is last of the alive teams, measured against the next one up.
    assert.deepEqual(guillotinePlace(90.04, others(130.4, 95.2)), { rank: 3, of: 3, against: 95.2, cushion: -5.2 });
    assert.equal(guillotinePlace(0, others(100, 90), false), null); // chopped
});

test('the headline: W-L split paid / free and redraft / dynasty, keeper with redraft', () => {
    const s = summarize([
        { result: 'W', paid: true, group: 'dynasty', status: 'decided' },
        { result: 'L', paid: false, group: 'redraft', status: 'swing' },
        { result: 'W', paid: false, group: 'redraft', keeper: true, status: 'done' },
        { result: 'T', paid: false, group: 'redraft', status: 'swing' },
    ]);
    assert.equal(recordText(s.all), '2–1–1');
    assert.equal(recordText(s.paid), '1–0');
    assert.equal(recordText(s.free), '1–1–1');
    assert.equal(recordText(s.redraft), '1–1–1');
    assert.equal(recordText(s.dynasty), '1–0');
    assert.equal(s.stillLive, 2);
    assert.equal(s.keeper, true);
});

// S28 (the owner's choice): dynasty and keeper leagues split by the Roster tab's "I'm competing this year"; on is
// Competing, off (or never touched) Rebuilding; redraft leagues aren't in it.
test('Competing / Rebuilding: dynasty and keeper leagues by the switch, off counting as Rebuilding; redraft left out', () => {
    assert.equal(leagueDirection('dynasty', true), 'competing');
    assert.equal(leagueDirection('dynasty', false), 'rebuilding');
    assert.equal(leagueDirection('dynasty', undefined), 'rebuilding'); // never touched
    assert.equal(leagueDirection('redraft', true), null); // a redraft league (or a keeper set to play as redraft)
    const s = summarize([
        { result: 'W', group: 'dynasty', direction: 'competing', status: 'done' },
        { result: 'L', group: 'dynasty', direction: 'competing', status: 'done' },
        { result: 'W', group: 'redraft', keeper: true, direction: 'rebuilding', status: 'done' }, // keeper: Redraft and Rebuilding
        { result: 'T', group: 'dynasty', direction: 'rebuilding', status: 'swing' },
        { result: 'W', group: 'redraft', direction: null, status: 'done' },
        { result: 'L', group: 'dynasty', direction: 'competing', status: 'swing', early: true }, // too early: in no count
    ]);
    assert.equal(recordText(s.competing), '1–1');
    assert.equal(recordText(s.rebuilding), '1–0–1');
    assert.equal(recordText(s.redraft), '2–0');
    assert.equal(recordText(s.dynasty), '1–1–1');
    assert.equal(recordText(s.all), '3–1–1');
    assert.equal(s.tooEarly, 1);
});

test('the Scoreboard\'s arrows: week 1 up to this week, nothing past either end', () => {
    assert.equal(stepWeek(7, -1, 7), 6);
    assert.equal(stepWeek(7, 1, 7), null); // this week: no Next
    assert.equal(stepWeek(1, -1, 7), null); // week 1: no Previous
    assert.equal(stepWeek(6, 1, 7), 7);
    assert.equal(stepWeek(null, -1, 7), null);
    assert.equal(stepWeek(3, 1, null), null);
});

test('swings: the most uncertain first by win chance, then the smallest gap', () => {
    const rows = [
        { name: 'a', margin: -5, winChance: 10 },  // 10% upset chance
        { name: 'b', margin: 20, winChance: 55 },  // 45%
        { name: 'c', margin: -2, winChance: null },
        { name: 'd', margin: -1, winChance: null },
    ];
    assert.deepEqual(rows.sort(swingOrder).map(r => r.name), ['b', 'a', 'd', 'c']);
    // No chance (Best Ball) but what the side behind can still add: a rough one from the gap, so it sorts in among them.
    const bb = [
        { name: 'chance20', margin: -5, winChance: 20 },
        { name: 'bbClose', margin: -3, winChance: null, trailReach: 30 }, // 50 x (1 - 3/30) = 45
        { name: 'bbFar', margin: -27, winChance: null, trailReach: 30 },  // 5
    ];
    assert.deepEqual(bb.sort(swingOrder).map(r => r.name), ['bbClose', 'chance20', 'bbFar']);
});

test('from a sync: team names, median, guillotine and your season record', () => {
    const users = [{ user_id: 'u1', display_name: 'BTrerise' }, { user_id: 'u2', display_name: 'Rival' }];
    const rosters = [
        { roster_id: 1, owner_id: 'u1', settings: { wins: 5, losses: 2, ties: 0, fpts: 812, fpts_decimal: 40, fpts_against: 760, fpts_against_decimal: 10 } },
        { roster_id: 2, owner_id: 'u2', settings: { wins: 2, losses: 5, ties: 0, fpts: 900, fpts_against: 700 } },
        { roster_id: 3, owner_id: null, settings: { wins: 0, losses: 0, ties: 0, fpts: 600, fpts_against: 800 } },
    ];
    assert.deepEqual(teamNamesFrom(users, rosters), { 1: 'BTrerise', 2: 'Rival', 3: 'Team 3' });
    assert.deepEqual(teamNamesFrom([{ user_id: 'u2', display_name: 'Rival', metadata: { team_name: 'Gridiron Gang' } }], rosters)[2], 'Gridiron Gang');
    // Teams go by their team names (S59), the user's name when there's none.
    assert.equal(sleeperTeamName({ display_name: 'Rival', metadata: { team_name: ' Gridiron Gang ' } }), 'Gridiron Gang');
    assert.equal(sleeperTeamName({ display_name: 'Rival', metadata: { team_name: '' } }), 'Rival');
    assert.equal(sleeperTeamName({ username: 'rival' }), 'rival');
    assert.equal(playsMedian({ league_average_match: 1 }), true);
    assert.equal(playsMedian({ league_average_match: 0 }), false);
    assert.equal(isGuillotine({ type: 3 }), true);
    assert.equal(isGuillotine({ type: 0 }), false);
    assert.deepEqual(seasonRecord(rosters, 1), { wins: 5, losses: 2, ties: 0, pf: 812.4, pa: 760.1, standing: 1, pfRank: 2, paRank: 2, of: 3,
        division: null, divisionRank: null, seed: null, playoffTeams: null });
    assert.equal(seasonRecord(rosters, 2).standing, 2);
    // Same record: points for breaks the tie; a tie counts as half a win.
    const tied = [
        { roster_id: 1, settings: { wins: 4, losses: 3, ties: 0, fpts: 800 } },
        { roster_id: 2, settings: { wins: 4, losses: 3, ties: 0, fpts: 850 } },
        { roster_id: 3, settings: { wins: 4, losses: 2, ties: 1, fpts: 700 } },
    ];
    assert.deepEqual([1, 2, 3].map(id => seasonRecord(tied, id).standing), [3, 2, 1]);
    // Nobody has played (a guillotine league's rosters, or week 1): no record.
    assert.equal(seasonRecord([{ roster_id: 1, settings: { wins: 0, losses: 0, ties: 0 } }], 1), null);
    assert.equal(seasonRecord(rosters, 9), null);
    assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21, 22].map(ordinal), ['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd']);
});

test('season record in a league with divisions: division place, and seeds with the division winners first', () => {
    // Draft Scouts of America after week 8 (Sleeper, 2026-11-06): 3 divisions, 6 playoff teams. [roster, division,
    // W, L, PF]. You (6) are 3rd overall, 2nd in Troop 269 behind roster 5 on points for, and the 4th seed: roster 1
    // (5-3) wins Troop 510 and takes a top seed ahead of you.
    const teams = [[4, 3, 7, 1, 1362.37], [5, 2, 6, 2, 1249.97], [6, 2, 6, 2, 1152.35], [1, 1, 5, 3, 1326.22],
        [8, 2, 5, 3, 1254.64], [11, 1, 4, 4, 1119.38], [9, 3, 4, 4, 1026.4], [3, 3, 3, 5, 1076.61], [7, 2, 3, 5, 1005.59],
        [12, 1, 2, 6, 1058.06], [2, 3, 2, 6, 879.36], [10, 1, 1, 7, 835.24]];
    const rosters = teams.map(([id, division, wins, losses, pf]) => ({ roster_id: id, settings: {
        division, wins, losses, ties: 0, fpts: Math.floor(pf), fpts_decimal: Math.round((pf % 1) * 100), fpts_against: 1000 } }));
    const league = { settings: { divisions: 3, playoff_teams: 6 },
        metadata: { division_1: 'Troop 510', division_2: 'Troop 269', division_3: 'Troop 415' } };
    const me = seasonRecord(rosters, 6, league);
    assert.deepEqual([me.standing, me.division, me.divisionRank, me.seed, me.playoffTeams], [3, 'Troop 269', 2, 4, 6]);
    // The division winners are seeds 1-3 in record order; the best of the rest follow, whatever their division.
    assert.deepEqual([4, 5, 1, 6, 8, 11].map(id => seasonRecord(rosters, id, league).seed), [1, 2, 3, 4, 5, 6]);
    // Outside the playoff spots: the place in the playoff order, past playoffTeams.
    assert.equal(seasonRecord(rosters, 9, league).seed, 7);
    assert.equal(seasonRecord(rosters, 9, league).divisionRank, 2);
    // A division with no name in the metadata.
    assert.equal(seasonRecord(rosters, 6, { settings: { divisions: 3 } }).division, 'Division 2');
    // No divisions (or no league): the overall standing only.
    const plain = seasonRecord(rosters, 6, { settings: { divisions: 0, playoff_teams: 6 } });
    assert.deepEqual([plain.standing, plain.division, plain.divisionRank, plain.seed], [3, null, null, null]);
    assert.equal(seasonRecord(rosters, 6).seed, null);
    // Same record and points for: points against breaks it.
    const pa = [{ roster_id: 1, settings: { wins: 1, losses: 0, fpts: 100, fpts_against: 90 } },
        { roster_id: 2, settings: { wins: 1, losses: 0, fpts: 100, fpts_against: 95 } }];
    assert.deepEqual([1, 2].map(id => seasonRecord(pa, id).standing), [2, 1]);
});

test('?week= in the address picks the week to show (for testing); anything else is ignored', () => {
    assert.equal(weekFromSearch('?week=6'), 6);
    assert.equal(weekFromSearch('?foo=1&week=18'), 18);
    assert.equal(weekFromSearch(''), null);
    assert.equal(weekFromSearch('?week=0'), null);
    assert.equal(weekFromSearch('?week=19'), null);
    assert.equal(weekFromSearch('?week=six'), null);
    assert.equal(weekFromSearch('?week=6.5'), null);
});

test('too early to call: a matchup in play counts only once 4 players a side have played', () => {
    assert.equal(MIN_PLAYED, 4);
    const played = (n, live) => [...Array(n)].map((_, i) => p('WR', i, i % 2 ? 'post' : 'in')).concat([...Array(live)].map(() => p('WR', 0, 'pre')));
    const three = side(20, played(3, 6)), four = side(30, played(4, 5)), five = side(40, played(5, 4));
    assert.equal(playedCount(three), 3);
    assert.equal(tooEarlyToCall(four, three, 'swing'), true); // one side short
    assert.equal(tooEarlyToCall(four, five, 'swing'), false);
    assert.equal(tooEarlyToCall(three, three, 'decided'), false); // a known result is never too early
    assert.equal(tooEarlyToCall(three, three, 'done'), false);
    // Without game states, a starter with points has played; one on 0 hasn't.
    assert.equal(playedCount(side(10, [p('WR', 5, null), p('WR', 0, null)])), 1);
    // Left out of the record, counted on their own.
    const s = summarize([
        { result: 'W', group: 'redraft', status: 'swing' },
        { result: 'T', group: 'redraft', status: 'swing', early: true },
        { result: 'L', group: 'dynasty', status: 'swing', early: true, keeper: true },
    ]);
    assert.deepEqual([recordText(s.all), s.tooEarly, s.stillLive, s.keeper], ['1–0', 2, 1, true]);
});
