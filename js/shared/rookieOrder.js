// --- NEXT SEASON'S ROOKIE DRAFT ORDER (improvements S71) ---
// Pure (no DOM, no fetching): js/mls/commish/ asks Sleeper and draws it; unit-tested in tests/unit/rookieOrder.test.mjs.
// In js/shared/ so Draft Strategist's list of rookie drafts can show a projected slot too.
//
// Benton's rules (2026-12-29), checked against 12 real 2026 rookie drafts and the 2025 seasons behind them:
//   finalists  Max PF, finalists last: every pick matched in 4 leagues. The default.
//   missed     the teams that missed the playoffs by Max PF, then playoff teams by final place, the champion last (F78): the
//              first part matched in all 7 leagues that use it. A place is open until its game is over; the worse record
//              goes first only where no game settles it.
//   everyone   Max PF for everyone, finalists too: 1 league.
//   standings  worst regular-season record first: none of the 12, but a common rule.
// Sleeper's Max PF, record and points on a roster stop at the end of the regular season (checked).

export const ORDER_RULES = [
    { id: 'finalists', label: 'Max PF, finalists last', help: 'Lowest Max PF picks first. The title game loser and the champion pick last.' },
    { id: 'missed', label: 'Max PF, then playoff teams', help: 'Teams that missed the playoffs pick first, lowest Max PF first. Then playoff teams by where they finish, the champion last.' },
    { id: 'everyone', label: 'Max PF for everyone', help: 'Lowest Max PF picks first, finalists included.' },
    { id: 'standings', label: 'Reverse standings', help: 'Worst regular-season record picks first; fewer points breaks a tie.' },
];
export const ruleById = (id) => ORDER_RULES.find(r => r.id === id) || ORDER_RULES[0];

const points = (r, k) => (Number(r.settings[k]) || 0) + (Number(r.settings[`${k}_decimal`]) || 0) / 100;

// Sleeper's rosters as this module reads them. maxPf is null when Sleeper doesn't send it.
export function orderTeams(rosters) {
    return (Array.isArray(rosters) ? rosters : []).filter(r => r && r.settings && r.roster_id != null).map(r => ({
        id: r.roster_id, maxPf: r.settings.ppts == null ? null : points(r, 'ppts'), pf: points(r, 'fpts'),
        wins: (Number(r.settings.wins) || 0) + (Number(r.settings.ties) || 0) / 2,
        games: (Number(r.settings.wins) || 0) + (Number(r.settings.losses) || 0) + (Number(r.settings.ties) || 0),
    }));
}

// Whether the records hold the whole regular season. Until then Sleeper redraws the bracket as the standings move.
export function regularSeasonDone(league, teams) {
    if (league.status === 'complete') return true;
    const s = league.settings || {};
    const start = Number(s.playoff_week_start) || 0;
    if (!start) return false;
    const played = Math.max(0, ...teams.map(t => t.games)) / (s.league_average_match === 1 ? 2 : 1);
    return played >= start - (Number(s.start_week) || 1);
}

const byMaxPf = (a, b) => a.maxPf - b.maxPf || byRecord(a, b);
const byRecord = (a, b) => a.wins - b.wins || a.pf - b.pf || a.id - b.id;
const isPlace = (g) => Number(g.p) > 1;
// More teams than this still in it, and there are too many ways it can end to try them all: nothing is called set yet.
const MOST_ALIVE = 8;

// The title run so far: { rounds, exits: Map(id -> the round it lost in), alive: [ids], pairs: [[id, id]] (games to be
// played with both teams known), round (the one being played) }, or null when the bracket doesn't hold every playoff
// team yet. winnerOf(game): the winner Sleeper hasn't written down yet, from the final scores, or null.
export function titleRun(winners, playoffTeams, winnerOf = () => null) {
    const games = (Array.isArray(winners) ? winners : []).filter(g => g && Number(g.r) && !isPlace(g)).sort((a, b) => a.r - b.r);
    const inIt = new Set(games.flatMap(g => [g.t1, g.t2]).filter(id => id != null));
    if (!games.length || !playoffTeams || inIt.size < playoffTeams) return null;
    const rounds = Math.max(...games.map(g => Number(g.r)));
    const exits = new Map();
    let pairs = [], round = rounds;
    for (let r = 1; r <= rounds; r++) {
        pairs = [];
        const out = [];
        games.filter(g => Number(g.r) === r && g.t1 != null && g.t2 != null).forEach(g => {
            // Seven playoff teams: round 2 has a losers' game Sleeper doesn't mark. Its teams are out already.
            if (exits.has(g.t1) || exits.has(g.t2)) return;
            const w = g.w ?? winnerOf(g);
            if (w === g.t1 || w === g.t2) out.push(w === g.t1 ? g.t2 : g.t1);
            else pairs.push([g.t1, g.t2]);
        });
        out.forEach(id => exits.set(id, r));
        round = r;
        if (inIt.size - exits.size > 2 ** (rounds - r)) break; // this round isn't over
    }
    return { rounds, round, exits, pairs, alive: [...inIt].filter(id => !exits.has(id)) };
}

function choose(list, n) {
    if (n === 0) return [[]];
    if (list.length < n) return [];
    const [first, ...rest] = list;
    return [...choose(rest, n - 1).map(c => [first, ...c]), ...choose(rest, n)];
}

// Every way the title run can still end, each as Map(id -> round it went out in; the champion's is rounds + 1).
function endings({ rounds, round, exits, pairs, alive }) {
    if (round > rounds || alive.length === 1) return [new Map([...exits, ...alive.map(id => [id, rounds + 1])])];
    const losers = alive.length - 2 ** (rounds - round);
    const ways = pairs.length === losers
        ? pairs.reduce((all, [a, b]) => all.flatMap(w => [[...w, a], [...w, b]]), [[]])
        // Not every game's teams are known, but the known ones still send one team out each.
        : choose(alive, losers).filter(w => pairs.every(p => p.filter(id => w.includes(id)).length === 1));
    return ways.flatMap(w => endings({
        rounds, round: round + 1, pairs: [], alive: alive.filter(id => !w.includes(id)),
        exits: new Map([...exits, ...w.map(id => [id, round])]),
    }));
}

function orderFor(rule, teams, exits, rounds) {
    const exit = (t) => exits.get(t.id) || 0;
    if (rule === 'everyone') return teams.slice().sort(byMaxPf);
    if (rule === 'standings') return teams.slice().sort(byRecord);
    const final = (t) => Math.max(0, exit(t) - rounds + 1); // 1: lost the title game, 2: won it
    return teams.slice().sort((a, b) => final(a) - final(b) || byMaxPf(a, b));
}

// Who can still finish where, for one way the title run can end: Map(place -> [ids]). Teams out in the same round share a run
// of places, and the bracket's place games (`p`: its winner's place) settle them. seasonOver: no more games are coming.
function finalPlaces({ teams, exits, winners, winnerOf, seasonOver }) {
    const games = winners.filter(Boolean);
    const winner = (g) => g.w ?? winnerOf(g);
    // A side Sleeper hasn't filled in yet, from the game it links to.
    const side = (g, k) => {
        if (g[k] != null) return g[k];
        const from = g[`${k}_from`];
        const game = from && games.find(x => x.m === (from.w ?? from.l));
        const won = game && winner(game);
        if (won == null) return null;
        return from.w != null ? won : won === game.t1 ? game.t2 : game.t1;
    };
    const places = new Map();
    let first = 1;
    [...new Set(exits.values())].sort((a, b) => b - a).forEach(round => {
        const tier = teams.filter(t => exits.get(t.id) === round).sort((a, b) => byRecord(b, a)).map(t => t.id);
        const last = first + tier.length - 1;
        let free = tier;
        const undecided = [];
        games.filter(g => isPlace(g) && Number(g.p) >= first && Number(g.p) < last).forEach(g => {
            const p = Number(g.p);
            const known = [side(g, 't1'), side(g, 't2')].filter(id => tier.includes(id));
            const w = winner(g);
            if (known.length === 2 && known.includes(w)) {
                places.set(p, [w]);
                places.set(p + 1, known.filter(id => id !== w));
            } else if (seasonOver) return;
            else if (known.length === 2) [p, p + 1].forEach(n => places.set(n, known));
            else undecided.push({ p, known });
            free = free.filter(id => !known.includes(id));
        });
        undecided.forEach(({ p, known }) => [p, p + 1].forEach(n => places.set(n, [...known, ...free])));
        const left = free.slice();
        for (let n = first; n <= last; n++) if (!places.has(n)) places.set(n, undecided.length ? free : [left.shift()]);
        first = last + 1;
    });
    return places;
}

// What a playoff pick waits for: the game that settles its place, and what the slot is called until then.
function openSlot(place, winners, rule) {
    if (place <= 2) return { game: 'title game', label: place === 1 ? 'Champion' : 'Title game loser' };
    const p = rule === 'missed' && [place, place - 1].find(n => winners.some(g => g && Number(g.p) === n && n > 1));
    return p ? { game: `${ordinal(p)} place game`, label: `${ordinal(p)} place game ${p === place ? 'winner' : 'loser'}` }
        : { game: null, label: 'Waiting for the playoffs' };
}

/**
 * The order of the teams' own picks: { state, slots: [{ id } or { open: true, game, label, candidates: [ids] }] }.
 * game: the one game an open slot waits for ("title game", "3rd place game"), or null.
 * state: 'empty' (no games yet), 'noMaxPf' (the rule needs it and Sleeper didn't send it), 'season' (the regular season
 * isn't over: today's numbers, playoffs left out), 'noBracket' (the season is over and Sleeper's bracket doesn't say how the
 * playoffs went: the rule without them), 'playoffs' (some slots wait for games) or 'final'.
 */
export function rookieOrder({ rule = 'finalists', league, rosters, winners, winnerOf = () => null }) {
    const teams = orderTeams(rosters);
    if (!teams.length || !teams.some(t => t.games)) return { state: 'empty', slots: [] };
    if (rule !== 'standings' && teams.some(t => t.maxPf == null)) return { state: 'noMaxPf', slots: [] };
    const plain = (state) => ({ state, slots: orderFor(rule, teams, new Map(), 0).map(t => ({ id: t.id })) });
    if (!regularSeasonDone(league, teams)) return plain('season');
    if (rule === 'everyone' || rule === 'standings') return plain('final');
    const playoffTeams = Number(league.settings?.playoff_teams) || 0;
    if (!playoffTeams) return plain(league.status === 'complete' ? 'final' : 'season');
    const run = titleRun(winners, playoffTeams, winnerOf);
    if (!run) return plain(league.status === 'complete' ? 'noBracket' : 'season');
    if (run.alive.length > MOST_ALIVE) return plain('season');
    // Each ending as the teams that can have each pick. The playoff teams' picks count back from the last: the champion's.
    const orders = endings(run).map(exits => {
        if (rule !== 'missed') return orderFor(rule, teams, exits, run.rounds).map(t => [t.id]);
        const places = finalPlaces({ teams, exits, winners, winnerOf, seasonOver: league.status === 'complete' });
        const missed = teams.filter(t => !exits.has(t.id)).sort(byMaxPf).map(t => [t.id]);
        return [...missed, ...Array.from({ length: places.size }, (_, i) => places.get(places.size - i))];
    });
    const slots = teams.map((_, i) => {
        const ids = [...new Set(orders.flatMap(o => o[i]))];
        if (ids.length === 1) return { id: ids[0] };
        return { open: true, ...openSlot(teams.length - i, winners, rule), candidates: ids };
    });
    return { state: slots.some(s => s.open) ? 'playoffs' : 'final', slots };
}

// The commissioner's moves, in the order made: each takes a team to a slot (1-based) and the teams between shift.
export function applyMoves(slots, moves) {
    const out = slots.slice();
    (moves || []).forEach(({ id, slot }) => {
        const from = out.findIndex(s => s.id === id);
        if (from < 0) return; // its slot isn't settled
        const [team] = out.splice(from, 1);
        out.splice(Math.min(Math.max(slot, 1), out.length + 1) - 1, 0, team);
    });
    return out;
}

// Who has a team's pick in a round, from Sleeper's traded picks.
export function pickHolder(traded, season) {
    const at = new Map((traded || []).filter(t => t && Number(t.season) === Number(season)).map(t => [`${t.round}|${t.roster_id}`, t.owner_id]));
    return (id, round) => at.get(`${round}|${id}`) ?? id;
}

export const ordinal = (n) => `${n}${{ 1: 'st', 2: 'nd', 3: 'rd' }[n] || 'th'}`;
export const pickLabel = (round, n) => `${round}.${String(n).padStart(2, '0')}`;

/**
 * The draft, round by round: [{ round, picks: [{ label, team (whose pick it was), holder, extra } or { label, open: the
 * slot's label, candidates: [{ team, holder }] }] }]. A rookie draft is linear: every round runs the same way.
 */
export function rookieRounds({ slots, rounds, traded, season, extras = [] }) {
    const holder = pickHolder(traded, season);
    return Array.from({ length: rounds }, (_, i) => i + 1).map(round => ({
        round,
        picks: [
            ...slots.map(s => (s.open
                ? { open: s.label, candidates: s.candidates.map(id => ({ team: id, holder: holder(id, round) })) }
                : { team: s.id, holder: holder(s.id, round) })),
            ...extras.map((x, index) => ({ ...x, index })).filter(x => x.round === round)
                .map(x => ({ team: x.id, holder: x.id, extra: true, index: x.index })),
        ].map((p, i) => ({ label: pickLabel(round, i + 1), ...p })),
    }));
}

// Picks after this draft that teams have traded away: [{ id, picks: [{ season, round }] }], most picks first.
export function laterPicksTraded(traded, season) {
    const by = new Map();
    (traded || []).filter(t => t && Number(t.season) > Number(season) && t.owner_id !== t.roster_id).forEach(t => {
        if (!by.has(t.roster_id)) by.set(t.roster_id, []);
        by.get(t.roster_id).push({ season: Number(t.season), round: Number(t.round) });
    });
    return [...by].map(([id, picks]) => ({ id, picks: picks.sort((a, b) => a.season - b.season || a.round - b.round) }))
        .sort((a, b) => b.picks.length - a.picks.length || a.id - b.id);
}

// "1 to 10", "1, 3 and 5 to 7".
export function slotList(numbers) {
    const runs = [];
    numbers.forEach(n => {
        const last = runs[runs.length - 1];
        if (last && last[1] === n - 1) last[1] = n; else runs.push([n, n]);
    });
    const parts = runs.flatMap(([a, b]) => (a === b ? [`${a}`] : b === a + 1 ? [`${a}`, `${b}`] : [`${a} to ${b}`]));
    return parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}
