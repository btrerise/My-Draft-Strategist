// --- THE PLAYER CARD (improvements U3a) ---
// A tap on a player's name anywhere in Lineup Strategist opens his card: who he is, his week, what you can do with him,
// your ranks and the market, his last games and where he stands in each of your leagues. The shell is shared
// (js/shared/ui/playerCard.js); this builds the sections from what the app already has. The owner's choices: names are
// plain text buttons, a Lineup row's points open the card too, one action row under This week, and the auto-sub and the
// badge meanings folded to a line each.
//
// It's about one league: the one whose card, tile or list the name is in, else the active one. The rest of your leagues are
// listed at the bottom, each a way there. A section with nothing to show is left out: no toast, no error.
import { getSleeperPlayerMap, getSleeperTrendingAdds } from '../shared/api/sleeper.js';
import { getByeWeek } from '../shared/data/byes.js';
import { escapeHtml } from '../shared/html.js';
import { normalizeName } from '../shared/names.js';
import { cardFoldHTML, cardHeadHTML, cardHeadingHTML, cardInjuryHTML, cardTilesHTML, openCard, redrawCard, updateCard } from '../shared/ui/playerCard.js';
import { closeSheet, isSheetOpen, sheetOpener } from '../shared/ui/sheet.js';
import { injuryBadgeMarkup } from './badges.js';
import { FANTASY_POSITIONS, fantasyPosition, slotDisplayName } from './constants.js';
import { getActiveLeague, getShortInjuryStatus, rankingIndex } from './helpers.js';
import { hasSeasonSlot } from './rankings/season.js';
import { earlierUploadWeek } from './rankings/uploadWeek.js';
import { getLeagueRankings, getLeagueSeasonRankings, switchActiveLeague } from './leagues/sync.js';
import { sleeperIdOf } from './leagues/manualMatch.js';
import { ensureHeadshotNameIndex, playerHeadshotHTML } from './lineup/headshots.js';
import { showTab, updateDrawerActiveState } from './nav.js';
import { rankedOpponentBadgeHTML, weeklyOpponentInfo } from './opponent.js';
import { getCleanNameToIdIndex } from './players.js';
import { displayRanksFor, leagueRankDisplayIndex } from './rankings/displayRanks.js';
import { openLeagueLineup } from './render/dashboard.js';
import { overrideAutoLock, setPlayerMark } from './render/lineup.js';
import { rowBadgesHTML, rowMarks } from './render/lineupDetails.js';
import { isFullyMappedLeague } from './scout/allLeaguesSearch.js';
import { runScout } from './scout/engine.js';
import { recentDropsFor } from './scout/recentDrops.js';
import { compactCount, setWaiverMode } from './scout/topAvailable.js';
import { shortWhen, waiverStatus } from './scout/waiverStatus.js';
import { setWaiverScope } from './scout/waivers.js';
import { State } from './state.js';
import { addTradeNames, tradeTeamChanged } from './trade/picker.js';
import { statPart } from './week/statSheet.js';

const svg = (paths, size = 16, cls = '') => `<svg${cls ? ` class="${cls}"` : ''} aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
const LOCK_BOX = '<rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>';
const ICONS = {
    lock: svg(`${LOCK_BOX}<path d="M7 11V7a5 5 0 0 1 10 0v4"></path>`),
    unlock: svg(`${LOCK_BOX}<path d="M7 11V7a5 5 0 0 1 9.9-1"></path>`),
    dont: svg('<circle cx="12" cy="12" r="9"></circle><line x1="5.6" y1="5.6" x2="18.4" y2="18.4"></line>'),
    trade: svg('<polyline points="17 1 21 5 17 9"></polyline><path d="M3 11V9a4 4 0 0 1 4-4h14"></path><polyline points="7 23 3 19 7 15"></polyline><path d="M21 13v2a4 4 0 0 1-4 4H3"></path>'),
    find: svg('<circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line>'),
    trend: svg('<polyline points="23 6 13.5 15.5 8.5 10.5 1 18"></polyline><polyline points="17 6 23 6 23 12"></polyline>', 14),
    go: svg('<polyline points="9 18 15 12 9 6"></polyline>', 14, 'pcard-chev'),
};

// --- Who he is ---
// The player behind a name: { id, name, cleanName, pos, team, inj, meta }. id is Sleeper's (null when Sleeper doesn't know
// him), meta his entry in Sleeper's player file (null until it's loaded, or when he isn't in it). rowId is the id his
// Lineup row uses (a manual league's players have made-up ones).
async function resolvePlayer({ id, name, pos: said, team }) {
    const pos = plainPos(said);
    // In memory once anything has used it. On a first visit the card opens without waiting for the whole download.
    const map = (await soon(getSleeperPlayerMap())) || {};
    const clean = normalizeName(name || '');
    let sid = id && map[id] ? String(id) : null;
    if (!sid && Object.keys(map).length) {
        const found = ((await getCleanNameToIdIndex().catch(() => null)) || {})[clean];
        // A namesake at another position isn't him (a rankings row says which he is).
        if (found && (!pos || fantasyPosition(map[found]) === pos)) sid = found;
    }
    const meta = sid ? map[sid] : null;
    return {
        id: sid || (/^\d+$/.test(String(id || '')) ? String(id) : null), name, cleanName: clean, meta, mapLoaded: Object.keys(map).length > 0,
        pos: pos || (meta && fantasyPosition(meta)) || '', team: (meta && meta.team) || team || '',
    };
}
// An uploaded file's position as the app's: "WR12" is WR, "D/ST" DEF; '' for one it doesn't know.
function plainPos(pos) {
    const p = String(pos || '').toUpperCase().replace(/[^A-Z]/g, '');
    return p === 'DST' ? 'DEF' : FANTASY_POSITIONS.includes(p) ? p : '';
}
const soon = (promise, ms = 400) => Promise.race([promise.catch(() => null), new Promise(r => setTimeout(r, ms))]);

const ordinal = (n) => { const t = n % 100; return `${n}${(t > 10 && t < 14) ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th')}`; };
const INJURY_STATUS = { Q: 'Questionable', D: 'Doubtful', OUT: 'Out', IR: 'Injured reserve', PUP: 'PUP list', SUS: 'Suspended', NFI: 'Non-football injury list', DNR: 'Did not report' };
// Sleeper's words in lower case, keeping its abbreviations ("ACL", "AC Joint" -> "AC joint").
const injuryWords = (s) => String(s || '').split(' ').map(w => (/^[A-Z]{2,4}$/.test(w) ? w : w.toLowerCase())).join(' ');

function headHTML(p, league) {
    const m = p.meta || {};
    const bye = getByeWeek(p.team, State.currentNflSeason);
    const pos = p.pos ? `<span class="pos-text-${escapeHtml(p.pos.toLowerCase())}">${escapeHtml(p.pos === 'DEF' ? 'D/ST' : p.pos)}</span> ` : '';
    const line = `<strong>${pos}${escapeHtml([p.team && p.team !== 'FA' ? p.team : 'Free agent', m.number ? `#${m.number}` : ''].filter(Boolean).join(' '))}</strong>${bye ? ` · Bye ${bye}` : ''}`;
    const years = Number.isInteger(m.years_exp) ? (m.years_exp === 0 ? 'rookie' : `${ordinal(m.years_exp + 1)} year`) : '';
    const age = [m.age ? `Age ${m.age}` : '', years].filter(Boolean).join(', ');
    const depth = m.team && m.depth_chart_order ? `Depth chart ${m.depth_chart_position || p.pos} ${m.depth_chart_order}` : '';
    const sub = p.pos === 'DEF' ? '' : [age, depth].filter(Boolean).join(' · ');
    const inj = getShortInjuryStatus(p.meta) || (p.meta ? null : rosterInjury(p, league));
    const part = m.injury_body_part && !/^undisclosed$/i.test(m.injury_body_part) ? injuryWords(m.injury_body_part) : '';
    return cardHeadHTML({ photo: playerHeadshotHTML(p), line, sub: escapeHtml(sub) })
        + (inj ? cardInjuryHTML({ badge: injuryBadgeMarkup(inj), status: INJURY_STATUS[inj] || inj, part, note: part ? injuryWords(m.injury_notes) : '' }) : '');
}
const rosterInjury = (p, league) => ((league && league.roster) || []).find(r => r.cleanName === p.cleanName)?.inj || null;

// Only for the most-added players, the same list Top Available's Trending reads (cached an hour).
async function trendHTML(p) {
    if (!p.id) return '';
    const hit = (await getSleeperTrendingAdds().catch(() => [])).find(t => t.player_id === p.id);
    return hit ? `<p class="pcard-note-line pcard-trend">${ICONS.trend}<span>${compactCount(hit.count)} adds on Sleeper in the last day</span></p>` : '';
}

// --- Your ranks and the market ---
function ranksHTML(p, league) {
    const tiles = [];
    const add = (rows, label) => {
        if (!rows || !rows.length) return;
        const raw = rankingIndex(rows).get(p.cleanName);
        const index = raw && leagueRankDisplayIndex(league, rows);
        const d = raw ? displayRanksFor(index, p.cleanName, raw) : null;
        const ranked = d && Number.isFinite(d.posRank) && d.posRank < 999;
        const t = ranked && [d.posTier, raw.tier].find(x => Number.isFinite(x) && x > 0); // a single file's overall tier stands in (S8)
        const tier = t ? `Tier ${t}` : '';
        tiles.push(ranked ? { value: `${p.pos}${d.posRank}`, label, note: tier } : { value: '–', label, note: 'Unranked' });
    };
    const dataOf = (found) => (found && found.data) || null;
    const ros = dataOf(getLeagueRankings(league, 'ros'));
    const season = hasSeasonSlot(league) ? dataOf(getLeagueSeasonRankings(league)) : null;
    const weekly = getLeagueRankings(league, 'weekly');
    const oldWeek = weekly && earlierUploadWeek(weekly, State.currentNflWeek, State.gameTimesByTeam);
    add(dataOf(weekly), oldWeek ? `Week ${oldWeek}` : 'Weekly');
    if (season && season !== ros) add(season, 'In-Season');
    add(ros, hasSeasonSlot(league) ? 'Dynasty' : 'ROS');
    const market = rankingIndex(State.marketRankings).get(p.cleanName);
    if (market && Number.isFinite(market.marketVal)) {
        const pos = plainPos(market.pos); // none when an uploaded file has no position column
        const place = State.marketRankings.filter(r => plainPos(r.pos) === pos && r.marketVal <= market.marketVal).length;
        const label = State.marketFormat ? 'FantasyCalc' : 'Market';
        tiles.push(pos ? { value: `${pos}${place}`, label, note: `#${market.marketVal} overall` } : { value: `#${market.marketVal}`, label, note: 'Overall' });
    }
    return tiles.length ? cardHeadingHTML('Your ranks and the market') + cardTilesHTML(tiles) : '';
}

// " Market rank: FantasyCalc, as of Oct 25.": where the market values are from and the day they were loaded, since they stay
// until you fetch new ones. Values with no format kept (an uploaded file, or fetched before formats were) may not be
// FantasyCalc's, so they get the date alone.
function marketCredit() {
    if (!State.marketRankings.length) return '';
    const at = new Date(Number(State.marketUpdatedAt));
    const year = at.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' };
    const date = State.marketUpdatedAt && !Number.isNaN(at.getTime())
        ? `as of\u00a0${at.toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...year }).replace(' ', '\u00a0')}` : '';
    if (State.marketFormat) return ` Market rank: FantasyCalc${date && `, ${date}`}.`;
    return date && ` Market rank ${date}.`;
}

// --- Your leagues ---
const ownerIn = (l, clean) => (l.globalRosterMap || {})[clean] || ((l.roster || []).some(r => r.cleanName === clean) ? 'You' : null);
// 'mine', 'theirs', 'free', or null when the league can't say (a manual league knows only your roster).
const standingIn = (l, clean) => { const o = ownerIn(l, clean); return o === 'You' ? 'mine' : o ? 'theirs' : isFullyMappedLeague(l) ? 'free' : null; };

function mineText(l, clean) {
    const spot = (State.manualStartersMap[l.leagueId] || []).find(s => s.player && s.player.cleanName === clean);
    if (spot) return `Starting ${slotDisplayName(String(spot.slot).replace(/\d+$/, ''))}`;
    const r = (l.roster || []).find(x => x.cleanName === clean) || {};
    return r.isTaxi ? 'Taxi squad' : r.isReserve ? 'IR slot' : 'Bench';
}
function freeText(l, p, drops) {
    const st = l.waivers ? waiverStatus({ cleanName: p.cleanName, team: p.team }, l.waivers, drops[l.leagueId] || null, State.gameTimesByTeam, Date.now()) : null;
    return !st ? 'Available' : st.status === 'free' ? 'Free agent' : `Waivers until ${shortWhen(st.clearsAt)}`;
}
function leaguesHTML(p, league, drops, openOthers) {
    const row = (l) => {
        const at = standingIn(l, p.cleanName);
        const text = at === 'mine' ? mineText(l, p.cleanName) : at === 'theirs' ? ownerIn(l, p.cleanName) : at === 'free' ? freeText(l, p, drops) : 'Not on your roster';
        return `<li><button type="button" class="btn-bare pcard-league" data-league="${escapeHtml(String(l.leagueId))}"><span class="pcard-league-name">${escapeHtml(l.name || 'Unnamed league')}</span><span class="pcard-league-at${at ? ` is-${at}` : ''}">${escapeHtml(text)}</span>${ICONS.go}</button></li>`;
    };
    const list = (ls) => `<ul class="pcard-leagues">${ls.map(row).join('')}</ul>`;
    const group = (title, ls, n = true) => (ls.length ? `<h4 class="pcard-group">${title}${n ? ` <span>${ls.length}</span>` : ''}</h4>${list(ls)}` : '');
    const rest = (State.leagues || []).filter(l => l !== league);
    const at = (where) => rest.filter(l => standingIn(l, p.cleanName) === where);
    const others = at('theirs');
    const html = (league ? group('This league', [league], false) : '') + group('Also on your team', at('mine')) + group('Available', at('free'))
        + (others.length ? cardFoldHTML('others', 'On another team', `${others.length} league${others.length === 1 ? '' : 's'}`, list(others), openOthers) : '');
    return html ? cardHeadingHTML('Your leagues') + html : '';
}

// --- What you can do with him ---
// By who has him in this league: yours, shop him; another team's, trade for him; nobody's, check him on waivers. From a
// Lineup row, his lock and Don't start first.
function actionsHTML(p, league, row) {
    const btn = (action, icon, label) => `<button type="button" class="btn btn-secondary pcard-act" ${action}>${ICONS[icon]}<span>${label}</span></button>`;
    const marks = rowMarks(row);
    const at = league ? standingIn(league, p.cleanName) : null;
    const go = at === 'mine' ? btn('data-go="shop"', 'trade', 'Shop him') : at === 'theirs' ? btn('data-go="trade"', 'trade', 'Trade for him')
        : at === 'free' ? btn('data-go="waivers"', 'find', 'Check him on waivers') : '';
    const buttons = marks.buttons.map(b => btn(`data-mark="${b.mark}"`, b.icon, b.label)).join('') + go;
    return buttons ? `<div class="pcard-acts">${buttons}</div>${marks.note ? `<p class="pcard-acts-note">${marks.note}</p>` : ''}` : '';
}

// To a card on the Scout tab in that league, once its tab shows.
async function onScout(league, run) {
    if (league.leagueId !== State.activeLeagueId) await switchActiveLeague(league.leagueId);
    updateDrawerActiveState('scout');
    await showTab('scout');
    const target = document.getElementById(run());
    const card = target && (target.closest('.settings-card') || target);
    if (card) card.scrollIntoView({ block: 'start' });
}
const GO = {
    shop: (p, league) => onScout(league, () => { addTradeNames('give', [p.name]); return 'tradeGiveTokens'; }),
    trade: (p, league) => onScout(league, () => {
        const team = document.getElementById('tradeGetTeam');
        const owner = ownerIn(league, p.cleanName);
        if (team && [...team.options].some(o => o.value === owner)) { team.value = owner; tradeTeamChanged(); }
        addTradeNames('get', [p.name]);
        return 'tradeGetTokens';
    }),
    waivers: (p, league) => onScout(league, () => {
        setWaiverMode('list');
        setWaiverScope('league');
        const input = document.getElementById('waiverInput');
        input.value = p.name;
        runScout('waiver');
        return 'waiverInput';
    }),
};
// A league in the list: your lineup there when he's on your team, else what the action would be there.
function goToLeague(p, league) {
    const at = standingIn(league, p.cleanName);
    if (at === 'theirs') return GO.trade(p, league);
    if (at === 'free') return GO.waivers(p, league);
    return openLeagueLineup(league.leagueId);
}

// The league a name is about: the card, tile or list it sits in, else the active one.
function leagueOf(el) {
    const id = el.closest('[data-league-id]')?.dataset.leagueId;
    return (State.leagues || []).find(l => String(l.leagueId) === id) || getActiveLeague() || null;
}

/**
 * data-action="openPlayerCard" (js/mls/main.js): a player's name, or his points on a Lineup row. show: 'autosub' opens
 * that fold and scrolls to it. Resolves once the card has closed.
 */
let opening = false;
export async function openPlayerCard(el, { show = null } = {}) {
    if (!el || opening) return;
    opening = true;
    try {
        const row = el.closest('#optimalLineupContainer .lineup-slot, #benchContainer .lineup-slot');
        const league = leagueOf(el);
        const rowId = el.dataset.id || null;
        // A manual player goes by his Sleeper match (S49).
        const p = await resolvePlayer({ id: sleeperIdOf(rowId, league), name: el.dataset.name, pos: el.dataset.pos, team: el.dataset.team });
        // From a name inside another sheet: that one closes, and focus goes back to what opened it.
        let opener = el;
        // From a name in a tooltip, which has closed: focus goes back to what shows it.
        const tip = el.closest('.tooltip-text');
        if (tip) opener = tip.previousElementSibling?.matches('.tooltip-icon') ? tip.previousElementSibling : tip.parentElement;
        if (isSheetOpen()) {
            opener = sheetOpener();
            await closeSheet({ restoreFocus: false });
        }
        return showCard(p, { opener, row, rowId, league, show });
    } finally { opening = false; }
}

function showCard(p, { opener, row, rowId, league, show }) {
    let drops = {}, afterSub = null;
    const sectionsOf = (stats) => [
        { key: 'head', html: headHTML(p, league) },
        { key: 'trend', html: '' },
        { key: 'week', html: stats.now },
        { key: 'actions', html: actionsHTML(p, league, row) },
        { key: 'ranks', html: ranksHTML(p, league) },
        { key: 'games', html: stats.games },
        { key: 'row', html: row ? stats.autoSub + rowBadgesHTML(row, p) : '' },
        { key: 'leagues', html: leaguesHTML(p, league, drops) },
    ];
    const statsOf = () => statPart(p, { league, matchup: rankedOpponentBadgeHTML(weeklyOpponentInfo(p), p.pos) });

    // What loads or answers taps once the card is on the page. Everything it updates is in `root`.
    const start = (root, stats) => {
        ensureHeadshotNameIndex([p]);
        afterSub = stats.start(root);
        trendHTML(p).then(html => { if (html) updateCard(root, 'trend', html); });
        // Who was dropped lately (loaded with the page, for the waiver chips): "Waivers until Wed 1 AM".
        const free = (State.leagues || []).filter(l => l.waivers && standingIn(l, p.cleanName) === 'free');
        if (free.length) recentDropsFor(free, State.currentNflWeek).then(found => {
            drops = found;
            updateCard(root, 'leagues', leaguesHTML(p, league, drops, !!root.querySelector('[data-fold="others"][open]')));
        }).catch(() => {});
        root.addEventListener('click', onTap);
    };
    const onTap = async (e) => {
        const act = e.target.closest('[data-mark], [data-go], [data-league]');
        if (!act) return;
        await closeSheet({ restoreFocus: false });
        const { mark, go, league: toLeague } = act.dataset;
        if (go) return GO[go](p, league);
        if (toLeague) return goToLeague(p, State.leagues.find(l => String(l.leagueId) === toLeague));
        if (mark === 'override') await overrideAutoLock(rowId); else setPlayerMark(rowId, mark);
        // The rows were drawn again: focus goes back to his name.
        const again = [...document.querySelectorAll('#lineupTab .lineup-slot .player-name-btn')].find(b => b.dataset.id === rowId);
        if (again) again.focus({ preventScroll: true });
    };

    const stats = statsOf();
    const { root, closed } = openCard({
        name: p.name, opener, sections: sectionsOf(stats),
        credit: `Stats and projections: Sleeper.${marketCredit()}`,
        scrollTo: show ? (body) => { const fold = body.querySelector(`[data-fold="${show}"]`); if (fold) fold.open = true; return fold; } : null,
    });
    start(root, stats);
    closed.then(() => afterSub(opener));

    // Sleeper's player file was still downloading: the whole card again once it's in, since his stats, team and injury
    // all come from who he is there.
    if (!p.mapLoaded) getSleeperPlayerMap().then(async () => {
        const known = await resolvePlayer(p);
        if (!root.isConnected || !known.mapLoaded) return;
        p = { ...known, id: known.id || p.id };
        const again = statsOf();
        start(redrawCard(root, sectionsOf(again)), again);
    }).catch(() => {});
    return closed;
}
