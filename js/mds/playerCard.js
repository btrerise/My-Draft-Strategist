// --- THE PLAYER CARD (improvements U3c) ---
// A tap on a player's name anywhere in Draft Strategist opens his card: who he is, your rank beside the market and the
// T-Score, the draft's buttons, then his last season. The shell is shared (js/shared/ui/playerCard.js), and so are the
// season's bars and totals (js/shared/ui/seasonStats.js). The owner's choices: the draft's part first, so a phone shows the
// buttons without scrolling; it opens during a live draft too; a rookie gets a tag and his college.
//
// Pick and Taken close it, as you're done with him; Queue and Undo leave it open. renderBoard() calls refreshOpenCard(), so
// a pick that Live Sync brings in while it's open shows on it.
import { isUnranked } from './moveRankings.js';
import { headshotErrorActions, headshotLoadActions } from '../shared/headshotGuard.js';
import { getSleeperPlayerMap } from '../shared/api/sleeper.js';
import { getPlayerSeason } from '../shared/api/sleeperStats.js';
import { escapeHtml } from '../shared/html.js';
import { normalizeName } from '../shared/names.js';
import { delegate } from '../shared/ui/delegate.js';
import { isShown } from '../shared/ui/hiddenTabs.js';
import { INJURY_STATUS, cardHeadHTML, cardHeadingHTML, cardInjuryHTML, cardTilesHTML, injuryWords, openCard, ordinal, updateCard } from '../shared/ui/playerCard.js';
import { seasonAverage, seasonBarsHTML, seasonLog, seasonTiles, withTeamTargets } from '../shared/ui/seasonStats.js';
import { closeSheet, isSheetOpen } from '../shared/ui/sheet.js';
import { NAME_TIP } from '../shared/ui/tips.js';
import { tips } from './tips.js';
import { isAuction, pricePaid } from './auction.js';
import { valueBadgeMarkup } from './badges.js';
import { adpInfo, isDraftOver, lastSeason, pickOnClock, pickText, scoringOf } from './cardFacts.js';
import { headshotHTML } from './headshots.js';
import { toggleQueue } from './queue.js';
import { buildPickNumberIndex } from './recap.js';
import { State, draftPlayer, getActiveDraft, undoDraft } from './state.js';
import { getEffectiveTScoreData } from './tracker.js';

const svg = (paths, fill = 'none') => `<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="${fill}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
const CHECK = svg('<polyline points="20 6 9 17 4 12"></polyline>');
const STAR = '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>';

const has = (v) => v !== undefined && v !== null && v !== '' && v !== '-';
// Sleeper's id, or null for a player from an uploaded file that Sleeper doesn't know.
const sleeperId = (p) => (has(p.sleeperId) && !String(p.sleeperId).startsWith('custom_') ? String(p.sleeperId) : null);

const isRookie = (p, meta) => p.posGroup !== 'DEF' && (p.isRookie || meta.years_exp === 0);
const POSITIONS = ['QB', 'RB', 'WR', 'TE', 'K', 'DEF'];
// A rankings file without a position column makes everyone FLEX: Sleeper's position then.
const posOf = (p, meta) => (!POSITIONS.includes(p.posGroup) && POSITIONS.includes(meta.position) ? meta.position : p.posGroup);
const posName = (pos) => (pos === 'DEF' ? 'D/ST' : pos);
const SHORT_STATUS = { Questionable: 'Q', Doubtful: 'D', Out: 'O', Suspended: 'SUSP' }; // as js/mds/import.js writes them
// Sleeper's status now, once his entry is there; until then the one saved with your rankings.
const injuryOf = (p, meta) => (meta.player_id ? SHORT_STATUS[meta.injury_status] || meta.injury_status : p.injury);

// --- Who he is. meta: his entry in Sleeper's player file, {} until it's loaded or when he isn't in it. ---
function headHTML(p, meta) {
    const rookie = isRookie(p, meta);
    const pos = posOf(p, meta), injury = injuryOf(p, meta);
    const line = `<strong><span class="pos-text-${escapeHtml(pos.toLowerCase())}">${escapeHtml(posName(pos))}</span> ${escapeHtml([p.team && p.team !== 'FA' ? p.team : 'Free agent', meta.number ? `#${meta.number}` : ''].filter(Boolean).join(' '))}</strong>`
        + `${has(p.bye) ? ` · Bye ${escapeHtml(p.bye)}` : ''}${rookie ? ' <span class="badge badge-rookie">Rookie</span>' : ''}`;
    const years = !rookie && meta.years_exp > 0 ? `${ordinal(meta.years_exp + 1)} year` : '';
    const sub = p.posGroup === 'DEF' ? '' : [
        [meta.age ? `Age ${meta.age}` : '', years].filter(Boolean).join(', '),
        rookie ? meta.college : '',
        meta.team && meta.depth_chart_order ? `Depth chart ${meta.depth_chart_position || p.posGroup} ${meta.depth_chart_order}` : '',
    ].filter(Boolean).join(' · ');
    const part = meta.injury_body_part && !/^undisclosed$/i.test(meta.injury_body_part) ? injuryWords(meta.injury_body_part) : '';
    return cardHeadHTML({ photo: headshotHTML({ id: p.sleeperId, name: p.name, pos: p.posGroup, team: p.team }, 'roster-avatar'), line, sub: escapeHtml(sub) })
        + (injury ? cardInjuryHTML({ badge: `<span class="badge inj-badge">${escapeHtml(injury)}</span>`, status: INJURY_STATUS[String(injury).toUpperCase()] || injury, part, note: part ? injuryWords(meta.injury_notes) : '' }) : '');
}

// His overall pick, once he's drafted.
function pickOf(p, draft) {
    const { bySleeperId, byPlayerId } = buildPickNumberIndex(draft);
    return bySleeperId.get(p.sleeperId) ?? byPlayerId.get(p.id);
}
const pickLabel = (pick, draft) => pickText(pick, draft.settings?.teams || 12);

// The Tracker's Value or Reach badge: at the pick on the clock, or once he's drafted at the pick he went with.
// Nothing for a player nobody took in a full draft: no pick is on the clock. Nor in an auction, which has no picks to wait for.
function valueHTML(p, draft) {
    if (isAuction(draft)) return '';
    const drafted = draft.draftedPlayers.includes(p.id);
    const pick = drafted ? pickOf(p, draft) : isDraftOver(draft) ? null : pickOnClock(draft);
    return pick ? `<span>${drafted ? 'Went' : 'Now'} ${pickLabel(pick, draft)}</span>${isUnranked(p) ? '' : valueBadgeMarkup(pick - p.rank)}` : '';
}

// --- Your rank, the market and the T-Score ---
function ranksHTML(p) {
    const ranked = Number(p.rank) !== 999; // a pick Sleeper made that your rankings don't have
    const tiles = [ranked
        ? { value: `#${p.rank}`, label: 'Your rank', note: [p.posDisplay, has(p.tier) ? `Tier ${p.tier}` : ''].filter(Boolean).join(' · ') }
        : { value: '–', label: 'Your rank', note: 'Unranked' }];
    const adp = adpInfo(p);
    if (adp) tiles.push(adp.tile);
    const t = ['WR', 'RB'].includes(p.posGroup) && getEffectiveTScoreData()[normalizeName(p.name)];
    if (t) tiles.push({ value: String(Math.round(t.s)), label: 'T-Score', note: t.l });
    return cardHeadingHTML(tiles.length > 1 ? 'Your rank and the market' : 'Your rank', ranked ? valueHTML(p, getActiveDraft()) : '') + cardTilesHTML(tiles);
}

// --- The draft's buttons, or how he went ---
function draftHTML(p) {
    const draft = getActiveDraft();
    const btn = (what, label, icon = '', cls = 'btn-secondary', attrs = '') => `<button type="button" class="btn ${cls} pcard-act" data-draft="${what}"${attrs}>${icon}<span>${label}</span></button>`;
    if (!draft.draftedPlayers.includes(p.id)) {
        const queued = !!(draft.queue && draft.queue.includes(p.id));
        return `<div class="pcard-acts">${btn('pick', 'Pick', CHECK, 'btn-primary', ' data-umami-event="Tool" data-umami-event-tool="pick"')}${btn('taken', 'Taken')}${btn('queue', queued ? 'Queued' : 'Queue', svg(STAR, queued ? 'currentColor' : 'none'), 'btn-secondary', ` aria-pressed="${queued}"`)}</div>`;
    }
    const mine = draft.myTeam.includes(p.id);
    const price = pricePaid(draft, p);
    const at = !isAuction(draft) ? `, pick ${pickLabel(pickOf(p, draft), draft)}` : price === null ? '' : `, $${price}`;
    return `<div class="pcard-acts pcard-drafted"><p class="${mine ? 'is-mine' : ''}">${CHECK}<span>${mine ? 'On your team' : 'Taken'}${at}</span></p>${btn('undo', 'Undo')}</div>`;
}

// --- His last season ---
// teams: { CIN: weeks }, the season of each team he played for (teamSeasons), for his share of its targets.
function seasonHTML(p, meta, got, season, scoring, teams) {
    // Sleeper didn't answer, and the copy kept from during the season stops early: the heading says where.
    const partial = !!got && got.through < 18;
    const heading = (note = '') => cardHeadingHTML('Last season', [partial ? `${season} to week ${got.through}` : season, note].filter(Boolean).join(' · '));
    const note = (text) => `${heading()}<p class="pcard-season-note">${text}</p>`;
    if (!got) return isRookie(p, meta) ? '' : note("Last season didn't load.");
    const log = withTeamTargets(seasonLog(got.weeks, { through: got.through, season, team: p.team, score: (row) => row[scoring.key] ?? 0 }), teams);
    const played = log.filter(w => w.kind === 'played').length;
    if (!played) return isRookie(p, meta) ? '' : note('No games last season.');
    const average = seasonAverage(log);
    const rank = got.total && got.total[scoring.key.replace('pts', 'pos_rank')];
    const pos = posOf(p, meta);
    const tiles = [{ value: average.toFixed(1), label: 'Points a game' }];
    if (!partial && rank > 0 && rank < 999) tiles.push({ value: `${posName(pos)}${rank}`, label: 'Finish' });
    tiles.push({ value: String(played), label: played === 1 ? 'Game' : 'Games' });
    const totals = seasonTiles(log, pos);
    return heading(['K', 'DEF'].includes(pos) ? '' : scoring.label) + cardTilesHTML(tiles)
        + `<div class="pcard-season-bars">${seasonBarsHTML(log, { count: 18, average })}</div>${totals.length ? cardTilesHTML(totals) : ''}`;
}

async function teamSeasons(weeks, season) {
    const teams = [...new Set(weeks.filter(w => w.played).map(w => w.team))].filter(Boolean);
    return Object.fromEntries(await Promise.all(teams.map(async t => [t, ((await getPlayerSeason(`TEAM_${t}`, season, { totals: false })) || {}).weeks || []])));
}

let open = null; // the open card: { root, id, opener }

const playerOf = (id) => State.players.find(p => p.id === id);
// His name on the page: what opened the card is gone once the board has been drawn again.
const nameOnPage = (id) => [...document.querySelectorAll(`#main .player-name-btn[data-id="${id}"]`)].find(isShown);

/** renderBoard(): the draft changed while a card is open. */
export function refreshOpenCard() {
    if (!open || !open.root.isConnected) return;
    const p = playerOf(open.id);
    if (!p) { closeSheet(); return; } // another draft's or a new upload's players
    const focused = open.root.contains(document.activeElement) && document.activeElement.closest('[data-section="draft"]');
    updateCard(open.root, 'ranks', ranksHTML(p));
    updateCard(open.root, 'draft', draftHTML(p));
    if (focused) open.root.querySelector('[data-draft="queue"], [data-draft="undo"]').focus({ preventScroll: true });
}

function onTap(e) {
    const btn = e.target.closest('[data-draft]');
    if (!btn || !open) return;
    const { id, opener } = open;
    const what = btn.dataset.draft;
    if (what === 'queue') return toggleQueue(id);
    if (what === 'undo') return undoDraft(id);
    open = null;
    // Focus goes back to his name first: when the pick takes him off the list, renderBoard moves it to the next player's.
    const back = opener.isConnected ? opener : nameOnPage(id);
    closeSheet({ restoreFocus: false });
    if (back) back.focus({ preventScroll: true });
    tips.done('pick');
    draftPlayer(id, what === 'pick');
}

/** data-action="openPlayerCard" (js/mds/main.js): a player's name. */
export function openPlayerCard(el) {
    const id = Number(el.dataset.id);
    const p = playerOf(id);
    if (!p || isSheetOpen()) return;
    tips.done(NAME_TIP);
    const sid = sleeperId(p), season = lastSeason(), scoring = scoringOf(State.adpMeta);
    const adp = adpInfo(p);
    const { root, closed } = openCard({
        name: p.name, opener: el,
        sections: [
            { key: 'head', html: headHTML(p, {}) },
            { key: 'ranks', html: ranksHTML(p) },
            { key: 'draft', html: draftHTML(p) },
            { key: 'season', html: sid && !isRookie(p, {}) ? `${cardHeadingHTML('Last season', String(season))}<p class="pcard-season-note">Loading…</p>` : '' },
        ],
        credit: [sid ? 'Stats: Sleeper.' : '', adp && adp.credit].filter(Boolean).join(' '),
    });
    const mine = open = { root, id, opener: el };
    // The sheet is outside #main, whose listeners handle the other photos.
    delegate(root, 'error', headshotErrorActions);
    delegate(root, 'load', headshotLoadActions);
    root.addEventListener('click', onTap);
    if (sid) {
        let meta = {}, got, teams = {};
        const drawSeason = () => { if (got !== undefined) updateCard(root, 'season', seasonHTML(p, meta, got, season, scoring, teams)); };
        // In memory once anything has used it; on a first visit the rest of his top lines come when it has downloaded.
        getSleeperPlayerMap().then(map => {
            if (!map || !map[sid]) return;
            meta = map[sid];
            updateCard(root, 'head', headHTML(p, meta));
            drawSeason(); // a rookie, or his position, that only Sleeper knows
        }).catch(() => {});
        getPlayerSeason(sid, season).then(async answer => {
            got = answer;
            drawSeason();
            if (!got || ['QB', 'K', 'DEF'].includes(p.posGroup)) return;
            teams = await teamSeasons(got.weeks, season);
            drawSeason();
        });
    }
    closed.then(() => {
        if (open !== mine) return;
        open = null;
        if (!el.isConnected && document.activeElement === document.body) nameOnPage(id)?.focus({ preventScroll: true });
    });
}
