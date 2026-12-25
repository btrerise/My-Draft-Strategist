// "Your rookie drafts" at the top of the Dashboard (improvements S74): every rookie draft your Sleeper leagues have coming or
// running, in one list, each a tap to open. Hidden when there are none. The rules are in rookieDrafts.js. Redraft
// drafts aren't here; S42's card per draft should build on these rows.
import { State, getActiveDraft } from './state.js';
import { showTab } from './main.js';
import { openSleeperDraft } from './sleeperSync.js';
import { turnBadgeMarkup } from './badges.js';
import { matchRookieRankings } from './rookieRankings.js';
import { saveQuietly } from './save.js';
import { clockLeft, holdsText, isOpenRookieDraft, rookieDraftRow, sortRookieDrafts, timeText } from './rookieDrafts.js';
import { KEYS } from '../shared/storage/keys.js';
import { eachLimited } from '../shared/eachLimited.js';
import { escapeHtml } from '../shared/html.js';
import { getFreshness } from '../shared/freshness.js';
import { findUserRoster, getNflState, getSleeperDraft, getSleeperDraftPicks, getSleeperDraftTradedPicks, getSleeperLeagueRosters, getSleeperLeagueUsers, getSleeperUser, getSleeperUserDrafts, getSleeperUserLeagues } from '../shared/api/sleeper.js';
import { showToast } from '../shared/ui/toast.js';

const MINUTE = 60000;
const ASK_AGAIN = 2 * MINUTE;       // while a rookie draft is listed and the Dashboard is on screen
const ASK_AGAIN_NONE = 30 * MINUTE; // with none
const SOON = 5;                     // picks until yours: the yellow badge
const PARALLEL = 4;
const ROWS_ON_PHONES = 4;           // then "Show all" (Benton's pick); every draft waiting on you shows whatever their number

// What Sleeper last said, { username, at, rows }: saved, so the card is there at once on the next visit.
let list = readJSON(KEYS.mds.rookieDrafts, null);
let asked = { username: '', at: 0 }; // the last time we asked
let asking = 0;                      // the number of the ask on its way, or 0
let failed = false;                  // it didn't answer
let allRows = false;                 // "Show all" was tapped, for this visit
let opening = false;                 // a row's Open is working: its button stays

// --- WHOSE DRAFTS ---
// The username you gave Draft Strategist, else the one Lineup Strategist syncs your leagues with (Benton's choice).
let mls = { raw: null, username: '' };
function sleeperUsername() {
    const own = (localStorage.getItem(KEYS.mds.username) || '').trim();
    if (own) return own;
    const raw = localStorage.getItem(KEYS.mls.leagues);
    if (raw !== mls.raw) {
        const saved = readJSON(KEYS.mls.leagues, []);
        const synced = (Array.isArray(saved) ? saved : []).filter(l => l?.username && l.username !== 'Manual');
        const open = localStorage.getItem(KEYS.mls.activeLeague);
        mls = { raw, username: (synced.find(l => String(l.leagueId) === open) || synced[0])?.username || '' };
    }
    return mls.username;
}

// --- ASKING SLEEPER ---
// What hardly changes while you draft is asked for once an hour: you, the season, your leagues, their teams.
const KEEP = 60 * MINUTE;
const kept = new Map();
async function once(key, ask) {
    const had = kept.get(key);
    if (had && Date.now() - had.at < KEEP) return had.answer;
    const answer = await ask();
    if (!answer) throw new Error(`Sleeper didn't answer: ${key}`);
    kept.set(key, { answer, at: Date.now() });
    return answer;
}

async function askSleeper(username) {
    const [{ user_id: userId }, nfl] = await Promise.all([
        once(`user/${username}`, () => getSleeperUser(username)),
        once('nfl', getNflState),
    ]);
    // The season Sleeper is opening leagues for: 2027's rookie drafts are in 2027's leagues.
    const season = nfl.league_create_season || nfl.league_season || nfl.season;
    const [drafts, leagues] = await Promise.all([getSleeperUserDrafts(userId, season), once(`leagues/${userId}/${season}`, () => getSleeperUserLeagues(userId, season))]);
    const leagueById = new Map((leagues || []).map(l => [String(l.league_id), l]));
    const open = (drafts || []).filter(d => isOpenRookieDraft(d, leagueById.get(String(d.league_id))));
    const rows = [];
    await eachLimited(open, PARALLEL, async ({ draft_id, league_id }) => {
        const name = (leagueById.get(String(league_id)).name || '').trim() || 'Unnamed league';
        try {
            const [draft, trades, users] = await Promise.all([
                getSleeperDraft(draft_id),
                getSleeperDraftTradedPicks(draft_id),
                once(`users/${league_id}`, () => getSleeperLeagueUsers(league_id, { nullIfNotOk: true })),
            ]);
            if (!trades) throw new Error("Sleeper didn't say which picks were traded."); // a wrong list of yours is worse than an old one
            // Your team, when the order doesn't say: there's none yet, or you co-manage.
            const inOrder = draft.draft_order && draft.draft_order[userId] !== undefined;
            const [picks, rosters] = await Promise.all([
                draft.status === 'pre_draft' ? [] : getSleeperDraftPicks(draft_id),
                inOrder ? [] : once(`rosters/${league_id}`, async () => {
                    const answer = await getSleeperLeagueRosters(league_id);
                    return Array.isArray(answer) ? answer : null; // an error's answer isn't kept for the hour
                }),
            ]);
            const row = rookieDraftRow({ draft, name, picks, trades, users, userId, myRoster: findUserRoster(rosters, userId) });
            if (row) rows.push(row);
        } catch (e) {
            // This one didn't load: as it was, if we've seen it, and since when.
            const before = list?.username === username && list.rows.find(r => r.id === draft_id);
            rows.push(before && !before.unknown ? { ...before, staleAt: before.staleAt || list.at } : { id: draft_id, name, unknown: true });
        }
    });
    return rows;
}

async function refresh(username) {
    const id = asking = Date.now() + Math.random();
    asked = { username, at: Date.now() };
    failed = false;
    try {
        const rows = await askSleeper(username);
        if (id !== asking) return; // another username since
        list = { username, at: Date.now(), rows };
        if (rows.length) saveQuietly(KEYS.mds.rookieDrafts, JSON.stringify(list));
        else localStorage.removeItem(KEYS.mds.rookieDrafts);
    } catch (e) {
        if (id !== asking) return;
        if (e.noSuchUser) list = null;
        else failed = true; // what we had stays, with its age
    }
    asking = 0;
    draw();
}

// --- THE CARD ---
const b = (text) => `<b>${escapeHtml(text)}</b>`;

function badgeFor(row, now) {
    if (row.unknown) return '';
    if (row.state === 'running') {
        if (row.until === 0) return turnBadgeMarkup("You're on the clock", 'now');
        if (row.until == null) return row.inIt ? turnBadgeMarkup('No picks left') : '';
        return row.until === 1 ? turnBadgeMarkup("You're next", 'soon') : turnBadgeMarkup(`In ${row.until} picks`, row.until <= SOON ? 'soon' : '');
    }
    if (!row.order) return turnBadgeMarkup('Order not set');
    if (!row.startsAt || row.startsAt <= now) return turnBadgeMarkup('Not started');
    return turnBadgeMarkup(`Starts ${dayText(row.startsAt)}`);
}

const dayText = (ms) => new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
const timeOfDay = (ms) => new Date(ms).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

function whenLine(row, now) {
    if (row.unknown) return "Couldn't load this one. Open may still work.";
    const size = `${row.teams} teams, ${row.rounds} rounds`;
    if (row.state !== 'running') {
        if (!(row.startsAt > now)) return `No date yet, ${size}`;
        // The badge has the day, once the order is set.
        return row.order ? `${timeOfDay(row.startsAt)} start, ${size}` : `Starts ${dayText(row.startsAt)} at ${timeOfDay(row.startsAt)}, ${size}`;
    }
    const mine = row.until === 0;
    const clock = clockLeft(row, now);
    const time = row.paused ? 'draft paused' : clock ? `${timeText(clock.left)} left${clock.asleep ? ', paused overnight' : ''}` : '';
    if (!mine) return `On the clock: ${b(row.clock.team)}${time ? `, ${time}` : ''}`;
    if (!time) return `Pick ${row.clock.pick} is yours`;
    return row.paused ? `${b('Draft paused')} on ${row.clock.pick}` : `${b(`${timeText(clock.left)} left`)} on ${row.clock.pick}${clock.asleep ? ', paused overnight' : ''}`;
}

function picksLine(row) {
    if (row.unknown) return '';
    if (!row.order) return row.holds ? `You hold ${holdsText(row.holds)}` : '';
    if (!row.picks.length) return row.inIt ? 'You have no picks to come' : '';
    return `You pick ${row.picks.map((p, i) => `${i ? p.pick : b(p.pick)}${p.from ? ` (from ${escapeHtml(p.from)})` : ''}`).join(', ')}`;
}

function staleLine(row, now) {
    if (!row.staleAt) return '';
    const day = now - row.staleAt > 12 * 60 * MINUTE ? `${dayText(row.staleAt)}, ` : '';
    return `Couldn't update this one. It's from ${day}${timeOfDay(row.staleAt)}.`;
}

function rowHTML(row, now, folded) {
    const more = [picksLine(row), staleLine(row, now)].filter(Boolean);
    return `<li${folded ? ' class="is-folded"' : ''}>
        <div class="rookie-draft-text">
            <div class="rookie-draft-name"><span>${escapeHtml(row.name)}</span>${badgeFor(row, now)}</div>
            <p class="rookie-draft-line">${whenLine(row, now)}</p>${more.map(line => `
            <p class="rookie-draft-line">${line}</p>`).join('')}
        </div>
        <button type="button" class="btn ${row.until === 0 ? 'btn-primary' : 'btn-secondary'}" data-action="openRookieDraft" data-draft-id="${escapeHtml(row.id)}" aria-label="Open ${escapeHtml(row.name)}">Open</button>
    </li>`;
}

function ageText(at, now) {
    const min = Math.floor((now - at) / MINUTE);
    const age = min < 1 ? 'Updated just now' : min < 60 ? `Updated ${min} min ago` : getFreshness(at, 1).detail;
    if (failed) return `Couldn't reach Sleeper. ${age}`;
    return asking && min >= 1 ? 'Updating…' : age;
}

let drawn = '';
function draw() {
    const card = document.getElementById('rookieDrafts');
    if (!card || opening) return;
    const mine = list && list.username === sleeperUsername() && Array.isArray(list.rows) ? list : null;
    card.hidden = !mine?.rows.length;
    if (card.hidden) return;
    const now = Date.now();
    const from = `From ${mine.username} on Sleeper. ${ageText(mine.at, now)}.`;
    const fromEl = document.getElementById('rookieDraftsFrom');
    if (fromEl.textContent !== from) fromEl.textContent = from;
    const rows = sortRookieDrafts(mine.rows, now);
    const shown = Math.max(ROWS_ON_PHONES, rows.filter(r => r.until === 0).length);
    const more = document.getElementById('rookieDraftsMore');
    more.hidden = rows.length <= shown;
    more.setAttribute('aria-expanded', String(allRows));
    more.textContent = allRows ? 'Show fewer' : `Show all ${rows.length}`;
    const html = rows.map((r, i) => rowHTML(r, now, !allRows && i >= shown)).join('');
    if (html === drawn) return;
    drawn = html;
    const ul = document.getElementById('rookieDraftsList');
    const focused = ul.contains(document.activeElement) ? document.activeElement.dataset.draftId : null;
    ul.innerHTML = html;
    if (focused) ul.querySelector(`[data-draft-id="${CSS.escape(focused)}"]`)?.focus({ preventScroll: true });
}

/** With every redraw of the Dashboard (setupGuide.js): draws what we have, and asks Sleeper when that's old. */
export function showRookieDrafts() {
    if (!document.getElementById('setupTab')?.classList.contains('active')) return;
    const username = sleeperUsername();
    const wait = list?.username === username && !list.rows?.length ? ASK_AGAIN_NONE : ASK_AGAIN;
    if (username && !opening && (asked.username !== username || (!asking && Date.now() - asked.at >= wait))) refresh(username);
    draw();
}

/** Keeps the times right while the Dashboard is on screen. Called once, by main.js. */
export function watchRookieDrafts() {
    const look = () => { if (!document.hidden) showRookieDrafts(); };
    setInterval(look, MINUTE / 2);
    document.addEventListener('visibilitychange', look);
}

/** "Show all 8" / "Show fewer", on phones. */
export function toggleRookieDrafts() {
    allRows = !allRows;
    draw();
}

/** A row's Open: syncs the draft as pasting its ID does, then shows the Tracker. */
export async function openRookieDraft(draftId, btn) {
    if (opening) return;
    opening = true;
    let opened = false;
    const from = State.activeDraftId;
    const isNew = !State.drafts.some(d => d.draftId === draftId);
    try { opened = await openSleeperDraft(sleeperUsername(), draftId, btn); } finally { opening = false; }
    if (!opened) return; // the sync said why
    if (isNew) matchRookieRankings(from);
    // With no rankings the Tracker has nothing to show, and the Dashboard has the way to load them.
    const drafted = new Set(getActiveDraft().draftedPlayers); // a pick your rankings don't have is added to the list
    if (State.players.some(p => !drafted.has(p.id))) showTab('tracker');
    else showToast('Draft added. Load your rookie rankings next.');
}
