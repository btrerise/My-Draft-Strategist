// Your team in a rookie draft (improvements S76): the Team tab's league ranks and whole roster, and the Tracker's Thin tag.
// Only in a synced rookie draft of a league you're in; any other draft keeps its lineup slots. The rules are in rookieTeam.js.
import { State, getActiveDraft } from './state.js';
import { renderBoard } from './tracker.js';
import { THIN_TAG_HTML } from './badges.js';
import { leagueRankings, ordinal, standing, withMissingRookies } from './rookieTeam.js';
import { findUserRoster, getSleeperLeagueRosters, getSleeperPlayerMap } from '../shared/api/sleeper.js';
import { fetchMarketConsensusData } from '../shared/api/market.js';
import { escapeHtml } from '../shared/html.js';
import { normalizeName } from '../shared/names.js';
import { POWER_POSITIONS } from '../shared/power.js';
import { KEYS } from '../shared/storage/keys.js';
import { playerNameHTML } from '../shared/ui/playerCard.js';

const ASK_AGAIN = 10 * 60000; // a trade during a slow draft shows up; Sync asks at once
const RETRY_AFTER = 60000;    // no answer: not asked again at every redraw

// --- ASKING ---
// By league, for this visit: { at, asking, failed, rosters, players, own }. own: the rankings Lineup Strategist uses for it.
const leagues = new Map();
// FantasyCalc's dynasty values by format, asked for only when your rankings don't cover it: { rows, asking, failedAt }.
const markets = new Map();

const redraw = (leagueId) => { if (getActiveDraft()?.leagueId === leagueId) renderBoard(); };

function askLeague(draft) {
    const { leagueId, rookieLeague } = draft;
    const had = leagues.get(leagueId);
    const wait = had?.failed ? RETRY_AFTER : ASK_AGAIN;
    if (had && (had.asking || Date.now() - had.at < wait)) return had;
    const entry = { ...had, at: Date.now(), asking: true, failed: false };
    leagues.set(leagueId, entry);
    Promise.all([getSleeperLeagueRosters(leagueId), getSleeperPlayerMap()]).then(([rosters, players]) => {
        if (!Array.isArray(rosters)) throw new Error("Sleeper didn't send this league's teams.");
        const own = leagueRankings(readJSON(KEYS.mls.leagues, []), readJSON(KEYS.mls.rankingSetsRos, []), { leagueId, previousId: rookieLeague.previousId });
        Object.assign(entry, { rosters, players, own, ownNames: null });
    }).catch((e) => {
        console.warn("Couldn't load your team for this rookie draft", e);
        entry.failed = true;
    }).finally(() => {
        entry.asking = false;
        if (leagues.get(leagueId) === entry) redraw(leagueId);
    });
    return entry;
}

function askMarket(draft) {
    const { ppr, tep } = draft.rookieLeague;
    const qbs = (draft.limits?.SFLEX || 0) > 0 || (draft.limits?.QB || 0) > 1 ? '2' : '1';
    const points = ppr >= 1 ? '1' : ppr > 0 ? '0.5' : '0';
    const key = [qbs, points, tep, draft.settings.teams].join('|');
    const had = markets.get(key);
    if (had && (had.asking || had.rows || Date.now() - had.failedAt < RETRY_AFTER)) return had;
    const entry = { rows: null, asking: true, failedAt: 0 };
    markets.set(key, entry);
    fetchMarketConsensusData('fantasycalc', 'dynasty', qbs, points, String(tep), draft.settings.teams)
        .then(({ parsed }) => {
            if (!parsed.length) throw new Error('No values.');
            entry.rows = parsed.map(r => ({ name: r.name, cleanName: r.cleanName, rank: r.marketVal }));
        })
        .catch((e) => { console.warn("Couldn't load FantasyCalc's values", e); entry.failedAt = Date.now(); })
        .finally(() => { entry.asking = false; redraw(draft.leagueId); });
    return entry;
}

/** After Sync: the league's teams are asked for again, and what's on screen stays until they're here. */
export function forgetRookieTeam(leagueId) {
    const had = leagues.get(leagueId);
    if (had && !had.asking) had.at = 0;
}

/** Try again. */
export function retryRookieTeam() {
    const draft = getActiveDraft();
    forgetRookieTeam(draft?.leagueId);
    markets.forEach((m) => { m.failedAt = 0; });
    renderBoard();
}

// --- YOUR TEAM NOW ---
const cleanOfPick = (p) => normalizeName(`${p.metadata?.first_name || ''} ${p.metadata?.last_name || ''}`);

// Players you marked as yours that Sleeper's picks don't have (yet).
function markedByHand(draft) {
    const raw = draft.rawDraftPicks || [];
    const ids = new Set(raw.map(p => String(p.player_id)));
    const names = new Set(raw.map(cleanOfPick));
    const mine = new Set(draft.myTeam);
    return State.players.filter(p => mine.has(p.id) && !ids.has(String(p.sleeperId)) && !names.has(normalizeName(p.name)));
}

let last = { key: [], team: null };
/**
 * Your team in the open draft, or null when it isn't a rookie draft of a league you're in.
 * state: 'loading' | 'failed' | 'ready'. Ready has standing()'s answer, and `source`: where the values came from.
 */
export function rookieTeam(draft) {
    if (!draft?.rookie || !draft.rookieLeague || !draft.leagueId) return null;
    const league = askLeague(draft);
    if (!league.rosters) return { state: league.failed ? 'failed' : 'loading' };
    const roster = findUserRoster(league.rosters, draft.rookieLeague.userId);
    if (!roster) return null;

    const picks = draft.rawDraftPicks || [];
    const byHand = markedByHand(draft);
    const byHandId = (p) => String(p.sleeperId || `pool:${p.id}`);
    const infoById = new Map(byHand.map(p => [byHandId(p), { name: p.name, pos: p.posGroup, team: p.team }]));
    picks.forEach(p => infoById.set(String(p.player_id), { name: `${p.metadata?.first_name || ''} ${p.metadata?.last_name || ''}`.trim(), pos: p.metadata?.position || '', team: p.metadata?.team || 'FA' }));
    // Sleeper's player list first: a pick keeps the position and team he had on draft day.
    const infoOf = (id) => infoFromSleeper(league.players[id]) || infoById.get(id);
    // A pick with no roster is its picker's, as in the sync.
    const all = [...picks.map(p => (p.roster_id != null ? p : { ...p, roster_id: findUserRoster(league.rosters, p.picked_by)?.roster_id })),
        ...byHand.map(p => ({ player_id: byHandId(p), roster_id: roster.roster_id, poolId: p.id }))];
    const names = all.map(p => normalizeName(infoOf(String(p.player_id)).name));
    const market = needMarket(draft, league, names);
    const key = [league.rosters, league.own, picks, draft.complete, market?.rows, market?.asking, byHand.map(p => p.id).join()];
    if (last.team && key.every((k, i) => k === last.key[i])) return last.team;

    const own = league.own && withMissingRookies(league.own.data, market?.rows, names);
    const rankings = own ? own.rankings : market?.rows || [];
    const team = {
        state: 'ready',
        ...standing({ rosters: league.rosters, picks: all, complete: draft.complete, mine: roster.roster_id, rankings, infoOf, teamsInDraft: draft.settings?.teams }),
        source: { own: league.own ? league.own.name : null, asking: !!market?.asking, ranked: rankings.length > 0, missing: own ? own.missing : 0, added: own ? own.added : 0 },
    };
    last = { key, team };
    return team;
}

// FantasyCalc's values: always without rankings of your own, else only for drafted rookies your list doesn't have.
function needMarket(draft, league, names) {
    if (league.own) {
        league.ownNames ||= new Set(league.own.data.map(r => r.cleanName));
        const has = league.ownNames;
        if (!names.some(n => n && !has.has(n))) return null;
    }
    return askMarket(draft);
}

const FANTASY = [...POWER_POSITIONS, 'K', 'DEF'];
function infoFromSleeper(p) {
    if (!p) return null;
    // A two-way player counts at the position he scores at.
    const pos = FANTASY.includes(p.position) ? p.position : (p.fantasy_positions || []).find(x => FANTASY.includes(x)) || p.position || '';
    return { name: p.full_name || `${p.first_name || ''} ${p.last_name || ''}`.trim(), pos, team: p.team || 'FA' };
}

// --- THE TEAM TAB ---
const rankText = (pos, teams) => `${ordinal(pos.rank)} of ${teams}`;

function sourceText({ source, positions }) {
    const fc = '<a href="https://fantasycalc.com" target="_blank" rel="noopener">FantasyCalc</a>';
    if (source.asking && !source.ranked) return "Loading player values…";
    if (!source.ranked) return "Couldn't load player values, so there are no ranks yet. Dynasty rankings loaded for this league in Lineup Strategist work too.";
    const by = source.own == null ? `Players are valued by ${fc}'s dynasty values. Load dynasty rankings for this league in Lineup Strategist to use yours.`
        : `Players are valued by ${source.own ? `your ${escapeHtml(source.own)} rankings` : "this league's rankings"} from Lineup Strategist.`;
    const unranked = source.missing - source.added;
    const rookies = !source.missing ? '' : source.asking ? ' Loading values for rookies not in it…'
        : ` ${source.added ? `Drafted rookies not in it use ${fc}'s values.` : ''}${unranked && !source.added ? `${unranked} drafted rookie${unranked === 1 ? " isn't in it and counts" : "s aren't in it and count"} as unranked.` : ''}`;
    const thin = POWER_POSITIONS.some(pos => positions[pos].thin) ? ' Thin is the bottom third of the league.' : '';
    return `${by}${rookies}${thin}`;
}

export const retryHTML = '<button type="button" class="btn btn-secondary" data-action="retryRookieTeam">Try again</button>';

const DOWN_SVG = '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>';

/** A tap on a rank: that position's players in the roster below, its heading lit for a moment. pane: the Tracker's (M13). */
export function showRookiePosition(pos, pane) {
    const heading = (pane || document.getElementById('myTeamList')).querySelector(`.rookie-group[data-pos="${pos}"]`);
    if (!heading) return;
    const behavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    // The pane alone: scrollIntoView would scroll the Tracker's list with it.
    if (pane) pane.scrollTo({ top: pane.scrollTop + heading.getBoundingClientRect().top - pane.getBoundingClientRect().top - 12, behavior });
    else heading.scrollIntoView({ behavior, block: 'start' });
    heading.focus({ preventScroll: true }); // a keyboard or screen reader carries on from there
    heading.classList.add('is-lit');
    setTimeout(() => heading.classList.remove('is-lit'), 1600);
}

// A name that opens the player card when your rankings have the player.
function poolFinder() {
    const bySleeper = new Map(), byName = new Map();
    State.players.forEach(p => {
        if (p.sleeperId) bySleeper.set(String(p.sleeperId), p);
        const clean = normalizeName(p.name);
        if (!byName.has(clean)) byName.set(clean, p);
    });
    return (p) => {
        const pool = bySleeper.get(p.id) || byName.get(normalizeName(p.name));
        return pool ? playerNameHTML({ id: pool.id, name: p.name }) : escapeHtml(p.name);
    };
}
const pickNumber = (no, teams) => `${Math.ceil(no / teams)}.${String((no - 1) % teams + 1).padStart(2, '0')}`;

const yourPicks = (team) => (team?.state !== 'ready' ? [] : [...POWER_POSITIONS.flatMap(pos => team.positions[pos].players), ...team.others.flatMap(g => g.players)]
    .filter(p => p.pick).sort((a, b) => (a.pick.pick_no || 1e9) - (b.pick.pick_no || 1e9)));

// Your picks, first on the tab and apart from the rest: a block each in its position's color, in the order you made them.
function drawRookiePicks(team) {
    const mine = yourPicks(team);
    document.getElementById('rookiePicksCard').hidden = !mine.length;
    if (!mine.length) return;
    const nameOf = poolFinder(), teams = getActiveDraft()?.settings?.teams || 12;
    document.getElementById('rookiePicksCount').textContent = `${mine.length} pick${mine.length === 1 ? '' : 's'}`;
    document.getElementById('rookiePicksList').innerHTML = mine.map(p => `<li class="${escapeHtml(p.pos)}"><small><span class="badge pos-badge ${escapeHtml(p.pos)}">${escapeHtml(p.pos)}</span>${p.pick.pick_no ? pickNumber(p.pick.pick_no, teams) : ''}</small><span>${nameOf(p)}</span></li>`).join('');
}

/** The card in place of Roster Limits. Called with every redraw; `team`: rookieTeam()'s answer. */
export function drawRookieStanding(team) {
    const card = document.getElementById('rookieTeamCard');
    if (!card) return;
    drawRookiePicks(team);
    card.hidden = !team;
    document.getElementById('rosterLimitsCard').hidden = !!team;
    document.getElementById('myTeamTitle').textContent = team ? 'Your roster' : 'Starting Lineup & Bench';
    if (!team) return;
    let html;
    if (team.state === 'ready') {
        const ranked = team.source.ranked && team.positions.QB.rank != null; // no players yet: no ranks
        const rooms = !ranked ? '' : `<ul class="rookie-rooms">${POWER_POSITIONS.map(pos => {
            const p = team.positions[pos];
            const under = p.thin ? THIN_TAG_HTML : p.was ? `<small>was ${ordinal(p.was)}</small>` : '';
            return `<li><button type="button" class="${p.thin ? 'is-thin' : ''}" data-action="showRookiePosition" data-pos="${pos}"><span class="badge pos-badge ${pos}">${pos}</span><strong>${ordinal(p.rank)}</strong>${under}${DOWN_SVG}</button></li>`;
        }).join('')}</ul><p class="card-desc rookie-rooms-hint">Tap a position to see its players.</p>`;
        html = `${rooms}<p class="card-desc">${ranked ? `Out of ${team.teams} teams, with every pick made so far. ` : team.source.ranked ? 'Your ranks show once you have players. ' : ''}${sourceText(team)}</p>${team.source.ranked || team.source.asking ? '' : retryHTML}`;
    } else if (team.state === 'loading') {
        html = '<p class="card-desc">Loading your team from Sleeper…</p>';
    } else {
        html = `<p class="card-desc">Couldn't load your team from Sleeper.</p>${retryHTML}`;
    }
    const body = document.getElementById('rookieTeamBody');
    if (body.dataset.drawn === html) return; // keeps focus on Try again
    body.dataset.drawn = html;
    body.innerHTML = html;
}

// A player's row. withPos: his position in front instead of the R after his name, where the rows aren't under one.
function rosterRow(draft, team, { withPos = false } = {}) {
    const teams = draft.settings?.teams || 12, nameOf = poolFinder();
    const ranked = team.state === 'ready' && team.source.ranked;
    return (p) => {
        const no = p.pick?.pick_no;
        const how = no ? `<span class="rookie-pick">Picked ${pickNumber(no, teams)}</span>`
            : p.pick?.poolId != null ? `<button type="button" class="mds-btn-sm btn-draft" data-action="undoDraft" data-id="${p.pick.poolId}" aria-label="Undo ${escapeHtml(p.name)}">Undo</button>` : '';
        const badge = withPos ? `<span class="badge pos-badge ${escapeHtml(p.pos)}">${escapeHtml(p.pos)}</span>` : '';
        return `<li${p.pick ? ' class="is-picked"' : ''}>${badge}<span class="rookie-row-name">${nameOf(p)}${p.rookie && !withPos ? ' <span class="badge badge-rookie">R</span>' : ''}</span>${how}<span class="badge">${escapeHtml(p.team || 'FA')}</span>${ranked && 'thin' in (team.positions[p.pos] || {}) ? `<span class="rookie-row-rank">${p.rank ? `#${escapeHtml(p.rank)}` : 'unranked'}</span>` : ''}</li>`;
    };
}

/** Your picks in this draft, for the top of the Tracker's pane (improvements M13). */
export function rookiePicksHTML(draft, team) {
    const mine = yourPicks(team);
    return mine.length ? `<section class="team-pane-picks rookie-roster"><h4 class="rookie-group">Your picks</h4><ul>${mine.map(rosterRow(draft, team, { withPos: true })).join('')}</ul></section>` : '';
}

/** Your whole roster by position, in place of the lineup slots. */
export function rookieRosterHTML(draft, team) {
    const ready = team.state === 'ready';
    const ranked = ready && team.source.ranked;
    // Until Sleeper answers: the players you've picked.
    const mine = new Set(draft.myTeam);
    const picked = ready ? [] : State.players.filter(p => mine.has(p.id)).map(p => ({ id: String(p.sleeperId), name: p.name, pos: p.posGroup, team: p.team, rookie: !!p.isRookie }));
    const groups = [
        ...POWER_POSITIONS.map(pos => ({ pos, ...(ready ? team.positions[pos] : { players: picked.filter(p => p.pos === pos) }) })),
        ...(ready ? team.others : []),
    ].filter(g => g.players.length || ranked);
    if (!groups.length) return `<p class="card-desc">${ready ? 'Sleeper has no players on your team yet.' : 'Your picks show here.'}</p>`;

    const row = rosterRow(draft, team);
    return `<div class="rookie-roster">${groups.map(g => `<section>
        <h4 class="rookie-group" data-pos="${escapeHtml(g.pos)}" tabindex="-1"><span class="badge pos-badge ${escapeHtml(g.pos)}">${escapeHtml(g.pos)}</span>${g.rank ? `<span>${rankText(g, team.teams)}</span>` : ''}${g.thin ? THIN_TAG_HTML : ''}<span class="rookie-group-count">${g.players.length} player${g.players.length === 1 ? '' : 's'}</span></h4>
        <ul>${g.players.map(row).join('')}</ul>
    </section>`).join('')}</div>`;
}
