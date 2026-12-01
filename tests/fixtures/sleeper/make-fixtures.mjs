// Regenerates the Sleeper API fixtures in this folder: `node make-fixtures.mjs`.
// One 2-team league (id LEAGUE_ID) owned by user "mds_test", 2026 season, week 2.
// Data is invented but shaped like Sleeper's real responses, trimmed to the fields the apps read.
import { writeFileSync } from 'node:fs';

export const LEAGUE_ID = '1000000000000000001';
const USERS = [
    { user_id: '900001', username: 'mds_test', display_name: 'mds_test' },
    { user_id: '900002', username: 'rival', display_name: 'Rival' },
];

// [id, first, last, pos, team, years_exp]
const PLAYERS = [
    ['4866', "Ja'Marr", 'Chase', 'WR', 'CIN', 5], ['9509', 'Bijan', 'Robinson', 'RB', 'ATL', 3],
    ['6794', 'Justin', 'Jefferson', 'WR', 'MIN', 6], ['9221', 'Jahmyr', 'Gibbs', 'RB', 'DET', 3],
    ['6786', 'CeeDee', 'Lamb', 'WR', 'DAL', 6], ['4892', 'Saquon', 'Barkley', 'RB', 'PHI', 8],
    ['9493', 'Puka', 'Nacua', 'WR', 'LAR', 3], ['11632', 'Malik', 'Nabers', 'WR', 'NYG', 2],
    ['7547', 'Amon-Ra', 'St. Brown', 'WR', 'DET', 5], ['4034', 'Christian', 'McCaffrey', 'RB', 'SF', 9],
    ['11604', 'Brock', 'Bowers', 'TE', 'LV', 2], ['7569', 'Nico', 'Collins', 'WR', 'HOU', 5],
    ['4984', 'Josh', 'Allen', 'QB', 'BUF', 8], ['4881', 'Lamar', 'Jackson', 'QB', 'BAL', 8],
    ['3198', 'Derrick', 'Henry', 'RB', 'BAL', 10], ['7564', 'Drake', 'London', 'WR', 'ATL', 4],
    ['7553', 'Trey', 'McBride', 'TE', 'ARI', 4], ['6904', 'Jalen', 'Hurts', 'QB', 'PHI', 6],
    ['5859', 'A.J.', 'Brown', 'WR', 'PHI', 7], ['9226', "De'Von", 'Achane', 'RB', 'MIA', 3],
    ['7523', 'Garrett', 'Wilson', 'WR', 'NYJ', 4], ['6770', 'Joe', 'Burrow', 'QB', 'CIN', 6],
    ['4217', 'George', 'Kittle', 'TE', 'SF', 9], ['8150', 'Kyren', 'Williams', 'RB', 'LAR', 4],
    ['17', 'Justin', 'Tucker', 'K', 'BAL', 14], ['5095', 'Harrison', 'Butker', 'K', 'KC', 8],
    ['BAL', 'Baltimore', 'Ravens', 'DEF', 'BAL', 0], ['PHI', 'Philadelphia', 'Eagles', 'DEF', 'PHI', 0],
];
// On no roster: the free agents Waiver Insights checks (refactor 3G). tests/fixtures/rankings-waivers.csv
// ranks them after the 24 players in rankings.csv.
const FREE_AGENTS = [
    ['11566', 'Jayden', 'Daniels', 'QB', 'WAS', 2], ['8138', 'James', 'Cook', 'RB', 'BUF', 4],
    ['9224', 'Chase', 'Brown', 'RB', 'CIN', 3], ['9488', 'Jaxon', 'Smith-Njigba', 'WR', 'SEA', 3],
    ['9997', 'Zay', 'Flowers', 'WR', 'BAL', 3], ['9480', 'Sam', 'LaPorta', 'TE', 'DET', 3],
];
const ALL_PLAYERS = [...PLAYERS, ...FREE_AGENTS];
// In the player map only (no stats or projections): a free agent no rankings file ranks, for the
// Trending view's "UR" (improvements S6).
const UNRANKED_FREE_AGENTS = [['10229', 'Tre', 'Tucker', 'WR', 'LV', 3]];

const players = {};
for (const [id, first, last, pos, team, exp] of [...ALL_PLAYERS, ...UNRANKED_FREE_AGENTS]) {
    players[id] = {
        player_id: id, first_name: first, last_name: last, full_name: `${first} ${last}`,
        search_full_name: `${first}${last}`.toLowerCase().replace(/[^a-z]/g, ''),
        position: pos, fantasy_positions: [pos], team, years_exp: exp, status: 'Active', active: true,
        injury_status: null, age: 21 + exp, number: 1,
    };
}

const ids = PLAYERS.map(p => p[0]);
// Alternate players between the two teams so each roster has every position.
const rosterIds = [ids.filter((_, i) => i % 2 === 0), ids.filter((_, i) => i % 2 === 1)];
const rosters = rosterIds.map((pl, i) => ({
    roster_id: i + 1, owner_id: USERS[i].user_id, league_id: LEAGUE_ID, players: pl,
    starters: [], reserve: [], taxi: [],
    settings: { wins: i, losses: 1 - i, ties: 0, fpts: 120 - i * 10, fpts_against: 110 },
}));

const league = {
    league_id: LEAGUE_ID, name: 'Fixture League', season: '2026', status: 'in_season', sport: 'nfl',
    total_rosters: 2, draft_id: '2000000000000000001',
    roster_positions: ['QB', 'RB', 'RB', 'WR', 'WR', 'TE', 'FLEX', 'K', 'DEF', 'BN', 'BN', 'BN', 'BN', 'BN'],
    scoring_settings: { rec: 1, pass_td: 4, rush_td: 6, rec_td: 6 },
    // Sleeper's waiver settings (improvements S34): FAAB, 2-day clears, weekly waivers (Wednesday 12 AM PT), so
    // unrostered players are free agents except recent drops and those whose game has started. (Daily-waiver
    // schedules: tests/mls-waiver-status.spec.mjs sets one.)
    settings: { type: 0, playoff_week_start: 15, waiver_type: 2, waiver_budget: 100, waiver_clear_days: 2, waiver_day_of_week: 2, daily_waivers: 0, daily_waivers_hour: 0, daily_waivers_days: 5461 },
};

// Each team's Sleeper starters, filled slot by slot from its roster in order (refactor 3G), so the
// matchup simulator has an opponent lineup and runs end to end.
const startersFor = (pl) => {
    const left = [...pl];
    const fits = { FLEX: ['RB', 'WR', 'TE'] };
    return league.roster_positions.filter(s => s !== 'BN').map(slot => {
        const i = left.findIndex(id => (fits[slot] || [slot]).includes(PLAYERS.find(x => x[0] === id)[3]));
        return i === -1 ? '0' : left.splice(i, 1)[0];
    });
};
const matchups = rosters.map(r => ({ roster_id: r.roster_id, matchup_id: 1, points: 0, starters: startersFor(r.players), players: r.players }));

// Deterministic pseudo-random points, so variance-based features (sim, boom/bust) have
// something to work with and every run produces the same numbers.
const BASE = { QB: 20, RB: 14, WR: 13, TE: 9, K: 8, DEF: 7 };
function points(id, season, week) {
    let h = 0;
    for (const c of `${id}|${season}|${week}`) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const p = ALL_PLAYERS.find(x => x[0] === id);
    const ppr = Math.round((BASE[p[3]] * (0.5 + (h % 1000) / 1000)) * 10) / 10;
    return { pts_ppr: ppr, pts_half_ppr: Math.round(ppr * 0.9 * 10) / 10, pts_std: Math.round(ppr * 0.8 * 10) / 10, gp: 1 };
}
const weekFile = (season, week) => Object.fromEntries(ALL_PLAYERS.map(p => [p[0], points(p[0], season, week)]));

// Sleeper's trending adds (players/nfl/trending/add, improvements S6), most adds first as Sleeper sends
// them: free agents (ranked and not), a rostered player the Trending view must leave out, and an id
// the player map doesn't have.
const trendingAdd = [
    { player_id: '9224', count: 8214 },   // Chase Brown, free, ranked
    { player_id: '4866', count: 7012 },   // Ja'Marr Chase, rostered
    { player_id: '10229', count: 5120 },  // Tre Tucker, free, unranked
    { player_id: '9480', count: 2010 },   // Sam LaPorta, free, ranked
    { player_id: '99999', count: 1500 },  // not in the player map
    { player_id: '9997', count: 640 },    // Zay Flowers, free, ranked
];

// Traded rookie picks (league/<id>/traded_picks, improvements S19 round 2), read only when the league is dynasty or
// keeper (the fixture league is redraft; specs switch it): Rival's 2027 1st now yours, your 2027 2nd now Rival's.
const tradedPicks = [
    { season: '2027', round: 1, roster_id: 2, previous_owner_id: 2, owner_id: 1 },
    { season: '2027', round: 2, roster_id: 1, previous_owner_id: 1, owner_id: 2 },
];

// The Dashboard's This week card (improvements S21, tests/mls-this-week.spec.mjs): Sunday of week 2, with only the
// MIN game (Justin Jefferson, yours in both leagues) still to play. Fixture League (redraft): you trail Rival 98.0 to
// 110.0, a swing (Jefferson can close 12). Second Fixture League (LEAGUE2_ID, dynasty, same teams): you lead 130.4 to
// 95.2 and Rival has nobody left, so it's decided. "Final" is the same Sunday after the MIN game: Jefferson 20.0.
// The default league-matchups.json above stays at 0 points (before kickoff), which is what the screenshots show.
export const LEAGUE2_ID = '1000000000000000021';
const league2 = { ...league, league_id: LEAGUE2_ID, name: 'Second Fixture League', settings: { ...league.settings, type: 2 } };
const withPoints = (pts) => matchups.map(m => {
    const players_points = Object.fromEntries(m.players.map(id => [id, pts[id] ?? 0]));
    const points = Math.round(m.starters.filter(id => id !== '0').reduce((s, id) => s + (pts[id] ?? 0), 0) * 100) / 100;
    return { ...m, points, players_points, starters_points: m.starters.map(id => pts[id] ?? 0) };
});
// [Allen, Henry, Chase, Jefferson, Bowers, Lamb, Tucker, BAL] for you; [Lamar, Bijan, Gibbs, Nabers, Collins, Saquon, Butker, PHI] for Rival.
const pointsFor = (mine, theirs) => Object.fromEntries([
    ...['4984', '3198', '4866', '6794', '11604', '6786', '17', 'BAL'].map((id, i) => [id, mine[i]]),
    ...['4881', '9509', '9221', '11632', '7569', '4892', '5095', 'PHI'].map((id, i) => [id, theirs[i]]),
]);
const live1 = pointsFor([22, 18, 20, 0, 10, 16, 7, 5], [24, 19, 17, 14, 12, 13, 6, 5]);
const live2 = pointsFor([28.4, 22, 25, 0, 12, 25, 10, 8], [20.2, 15, 14, 11, 10, 12, 7, 6]);

// A third league for the Scoreboard's Who to root for (improvements S27, tests/mls-root-for.spec.mjs): "Third Fixture
// League" (LEAGUE3_ID, redraft), the same two teams except that Josh Allen (4984) and Lamar Jackson (4881) have swapped,
// so each is your starter in two leagues and your opponent's in the third (Both sides). Everyone else starts on the same
// side in all three (Root for / Against you). Its points are the first league's, player by player.
export const LEAGUE3_ID = '1000000000000000031';
const league3 = { ...league, league_id: LEAGUE3_ID, name: 'Third Fixture League' };
const swap3 = { 4984: '4881', 4881: '4984' };
const rosters3 = rosters.map(r => ({ ...r, league_id: LEAGUE3_ID, players: r.players.map(id => swap3[id] || id) }));
const matchups3 = rosters3.map(r => {
    const starters = startersFor(r.players);
    const players_points = Object.fromEntries(r.players.map(id => [id, live1[id] ?? 0]));
    const points = Math.round(starters.filter(id => id !== '0').reduce((t, id) => t + (live1[id] ?? 0), 0) * 100) / 100;
    return { roster_id: r.roster_id, matchup_id: 1, points, starters, players: r.players, players_points, starters_points: starters.map(id => live1[id] ?? 0) };
});

// Sleeper's auto-subs (improvements F18, tests/mls-auto-sub.spec.mjs): CeeDee Lamb (6786, your FLEX) is inactive. In
// Fixture League, which has auto-subs on (settings.max_subs), Sleeper has moved your sub Amon-Ra St. Brown (7547, DET)
// into Lamb's slot: `starters` lists St. Brown, `points` counts his 24.0, and Lamb is on the bench with 0. Second Fixture
// League has no auto-subs, so Lamb stays in FLEX on 0.0 and St. Brown's 24.0 is on the bench. Everything else is live1 /
// live2. Sleeper's matchups never name the swap (docs/improvements/LOG.md, F18). F32 found Sleeper's matchups don't show an
// auto-sub at all: league2-matchups-inactive.json is what they look like (tests/mls-auto-sub-pick.spec.mjs serves it in a
// league with auto-subs on).
const withLineup = (base, pts, swap = {}) => base.map(m => {
    const starters = m.starters.map(id => swap[id] || id);
    const players_points = Object.fromEntries(m.players.map(id => [id, pts[id] ?? 0]));
    const starters_points = starters.map(id => pts[id] ?? 0);
    const points = Math.round(starters_points.reduce((t, v) => t + v, 0) * 100) / 100;
    return { ...m, starters, points, players_points, starters_points };
});
const leagueAutoSub = { ...league, settings: { ...league.settings, max_subs: 1 } };
const matchupsAutoSub = withLineup(matchups, { ...live1, 6786: 0, 7547: 24 }, { 6786: '7547' });
const matchups2Inactive = withLineup(matchups, { ...live2, 6786: 0, 7547: 24 });

// Sleeper's stats for week 2 as the Scoreboard's MVPs & LVPs read them (improvements S22, round 8: one Boom / Bust verdict
// per player on half-PPR points, the same in every league). Set apart from the leagues' own points on purpose: Lamb's 25.0
// in Second Fixture League is 18.0 in half PPR (no boom), Allen 25.0 and Chase 21.0 are booms. A player whose game hasn't
// started has no entry (Jefferson until the MIN game; LAR, ARI, NYJ and SF aren't in the spec's scoreboard). "Final" adds
// Jefferson's 20.5. [id, half PPR]; full PPR is a point more and standard a point less.
const statsLine = (half) => ({ pts_half_ppr: half, pts_ppr: Math.round((half + 1) * 10) / 10, pts_std: Math.round(Math.max(half - 1, 0) * 10) / 10, gp: 1 });
const week2Half = {
    4984: 25, 3198: 18, 4866: 21, 11604: 11, 6786: 18, 17: 7, BAL: 5, 7547: 0.4, 5859: 0,
    4881: 23, 9509: 18, 9221: 16, 11632: 13, 7569: 11, 4892: 12, 5095: 6, PHI: 5,
};
const week2Stats = (extra = {}) => Object.fromEntries(Object.entries({ ...week2Half, ...extra }).map(([id, half]) => [id, statsLine(half)]));

// A trade in week 1 (league/<id>/transactions/<week>, improvements S29, tests/mls-past-trade.spec.mjs): you sent Rival
// your three best WRs (Chase, Jefferson, Lamb) for Rival's three best RBs (Bijan, Gibbs, Saquon). league-transactions.json
// (served by default) has no moves; league-rosters-traded.json is the rosters after the trade, which the spec serves
// with league-transactions-trade.json, so undoing the trade gives back league-rosters.json.
const TRADE_YOU_GET = ['9509', '9221', '4892'], TRADE_YOU_GIVE = ['4866', '6794', '6786'];
const rostersTraded = rosters.map(r => ({
    ...r,
    players: r.roster_id === 1
        ? r.players.filter(id => !TRADE_YOU_GIVE.includes(id)).concat(TRADE_YOU_GET)
        : r.players.filter(id => !TRADE_YOU_GET.includes(id)).concat(TRADE_YOU_GIVE),
}));
const tradeTx = {
    transaction_id: '3000000000000000001', type: 'trade', status: 'complete', leg: 1, roster_ids: [1, 2],
    adds: Object.fromEntries([...TRADE_YOU_GET.map(id => [id, 1]), ...TRADE_YOU_GIVE.map(id => [id, 2])]),
    drops: Object.fromEntries([...TRADE_YOU_GET.map(id => [id, 2]), ...TRADE_YOU_GIVE.map(id => [id, 1])]),
    draft_picks: [], waiver_budget: [], consenter_ids: [1, 2], creator: '900001',
    created: Date.parse('2026-09-08T18:00:00Z'), status_updated: Date.parse('2026-09-08T19:30:00Z'),
};
// A waiver claim that failed (moves nobody) in the same week, which the Roster tab must skip.
const failedClaim = { transaction_id: '3000000000000000002', type: 'waiver', status: 'failed', leg: 1, roster_ids: [1],
    adds: { 8138: 1 }, drops: { 17: 1 }, draft_picks: [], created: Date.parse('2026-09-09T10:00:00Z'), status_updated: Date.parse('2026-09-10T10:00:00Z') };

// Rival dropped James Cook (BUF) on Saturday of week 2 (improvements S34, tests/mls-waiver-status.spec.mjs): in a 2-day
// league he's on waivers until Monday, after his Sunday game, so he can't play for anyone this week.
const cookDrop = { transaction_id: '3000000000000000003', type: 'free_agent', status: 'complete', leg: 2, roster_ids: [2],
    adds: null, drops: { 8138: 2 }, draft_picks: [], created: Date.parse('2026-09-19T16:00:00Z'), status_updated: Date.parse('2026-09-19T16:00:00Z') };

// FAAB claims in week 1 (improvements S35, tests/mls-faab-bid.spec.mjs): winning bids on four RBs ranked near James
// Cook (RB5 in the spec's rankings: McCaffrey 30, Achane 12, Kyren Williams 8, Chase Brown 20), a losing bid that doesn't
// count, a WR claim and a free-agent add with no bid. The fixture league has a 100 budget.
const faabClaim = (n, pid, roster, bid, status = 'complete') => ({ transaction_id: `30000000000000001${n}`, type: 'waiver', status, leg: 1,
    roster_ids: [roster], adds: { [pid]: roster }, drops: null, draft_picks: [], settings: { waiver_bid: bid },
    created: Date.parse('2026-09-15T20:00:00Z'), status_updated: Date.parse('2026-09-16T07:05:00Z') });
const faabClaims = [
    faabClaim(10, '4034', 2, 30), faabClaim(11, '9226', 2, 12), faabClaim(12, '9226', 1, 40, 'failed'),
    faabClaim(13, '8150', 1, 8), faabClaim(14, '9224', 2, 20), faabClaim(15, '10229', 1, 3),
    { transaction_id: '3000000000000000116', type: 'free_agent', status: 'complete', leg: 1, roster_ids: [1], adds: { 9997: 1 },
        drops: null, draft_picks: [], created: Date.parse('2026-09-17T20:00:00Z'), status_updated: Date.parse('2026-09-17T20:00:00Z') },
];

const out = {
    'players-nfl.json': players,
    'league.json': league,
    'league-users.json': USERS.map(u => ({ ...u, league_id: LEAGUE_ID, metadata: { team_name: `${u.display_name} Team` } })),
    'league-rosters.json': rosters,
    'league-matchups.json': matchups,
    'league-traded-picks.json': tradedPicks,
    'league-transactions.json': [],
    'league-transactions-trade.json': [tradeTx, failedClaim],
    'league-transactions-drop.json': [cookDrop],
    'league-transactions-faab.json': faabClaims,
    'league-rosters-traded.json': rostersTraded,
    'league-matchups-live.json': withPoints(live1),
    'league-matchups-final.json': withPoints({ ...live1, 6794: 20 }),
    'league2.json': league2,
    'league2-matchups.json': withPoints(live2),
    'league3.json': league3,
    'league3-rosters.json': rosters3,
    'league3-matchups.json': matchups3,
    'league-autosub.json': leagueAutoSub,
    'league-matchups-autosub.json': matchupsAutoSub,
    'league2-matchups-inactive.json': matchups2Inactive,
    'user.json': USERS[0],
    'user-leagues.json': [league],
    'trending-add.json': trendingAdd,
    'projections-2026-2.json': weekFile('2026-proj', 2),
    'stats-2026-1.json': weekFile('2026', 1),
    'stats-2026-2.json': week2Stats(),
    'stats-2026-2-final.json': week2Stats({ 6794: 20.5 }),
};
for (let w = 1; w <= 18; w++) out[`stats-2025-${w}.json`] = weekFile('2025', w);
for (const [file, data] of Object.entries(out)) writeFileSync(new URL(file, import.meta.url), JSON.stringify(data, null, 1) + '\n');
console.log('wrote', Object.keys(out).join(', '));
