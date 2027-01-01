// "Your drafts" on the Dashboard (improvements S74 for rookie drafts, S42 for every draft): what your Sleeper leagues have
// coming or running, the drafts you track by hand, and the finished ones in a fold, each a tap to open. The rules are in
// draftRows.js; the drafts saved here, and deleting one, in savedDrafts.js.
import { State, getActiveDraft, switchDraftProfile } from './state.js';
import { showTab } from './main.js';
import { openSleeperDraft } from './sleeperSync.js';
import { turnBadgeMarkup } from './badges.js';
import { matchRookieRankings, warnIfRookieRankings } from './rookieRankings.js';
import { hasOwnDrafts, isFinished, isOwnDraft, savedLine } from './savedDrafts.js';
import { goToSetupStep, updateSetupGuidance } from './setupGuide.js';
import { oldListsText } from './setupSteps.js';
import { isSleeperDraft } from './cardFacts.js';
import { saveQuietly } from './save.js';
import { clockLeft, draftRow, holdsText, isFast, isOpenDraft, isRookieDraft, sortDrafts, timeText } from './draftRows.js';
import { KEYS } from '../shared/storage/keys.js';
import { clearFieldError, showFieldError } from '../shared/ui/fieldError.js';
import { eachLimited } from '../shared/eachLimited.js';
import { isShown } from '../shared/ui/hiddenTabs.js';
import { escapeHtml } from '../shared/html.js';
import { getFreshness } from '../shared/freshness.js';
import { findUserRoster, getNflState, getSleeperDraft, getSleeperDraftPicks, getSleeperDraftTradedPicks, getSleeperLeagueRosters, getSleeperLeagueUsers, getSleeperUser, getSleeperUserDrafts, getSleeperUserLeagues } from '../shared/api/sleeper.js';
import { scrollToCard } from '../shared/ui/setupChecklist.js';
import { showToast } from '../shared/ui/toast.js';

const TRASH = '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path><path d="M10 11v6M14 11v6"></path><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path></svg>';

const DOWN = '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>';

const MINUTE = 60000;
const ASK_AGAIN = 2 * MINUTE;       // while a draft is listed and the Dashboard is on screen
const ASK_AGAIN_FAST = 25000;       // while one runs with a clock of a few minutes: with every look (watchDrafts)
const ASK_AGAIN_NONE = 30 * MINUTE; // with none
const SOON = 5;                     // picks until yours: the yellow badge
const PARALLEL = 4;
const ROWS_ON_PHONES = 3;           // then "Show 5 more" (Benton's pick); the open draft and all waiting on you show too

// What Sleeper last said, { username, at, rows }: saved, so the card is there at once on the next visit.
let list = readJSON(KEYS.mds.rookieDrafts, null);
let asked = { username: '', at: 0 }; // the last time we asked
let asking = 0;                      // the number of the ask on its way, or 0
let finding = false;                 // "Find my drafts" is waiting for its answer
let failed = false;                  // it didn't answer
let allRows = false;                 // "Show 5 more" was tapped, for this visit
let opening = false;                 // a row's Open is working: its button stays
let deleting = false;                // "Delete drafts" was tapped: a trash can on each saved draft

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
    // The season Sleeper is opening leagues for: 2027's drafts are in 2027's leagues.
    const season = nfl.league_create_season || nfl.league_season || nfl.season;
    const [drafts, leagues] = await Promise.all([getSleeperUserDrafts(userId, season), once(`leagues/${userId}/${season}`, () => getSleeperUserLeagues(userId, season))]);
    const leagueById = new Map((leagues || []).map(l => [String(l.league_id), l]));
    const open = (drafts || []).filter(d => isOpenDraft(d, leagueById.get(String(d.league_id))));
    const rows = [];
    await eachLimited(open, PARALLEL, async (listed) => {
        const { draft_id, league_id } = listed;
        const league = leagueById.get(String(league_id));
        const name = (league.name || '').trim() || 'Unnamed league';
        const rookie = isRookieDraft(listed, league);
        try {
            const [draft, trades, users] = await Promise.all([
                getSleeperDraft(draft_id),
                getSleeperDraftTradedPicks(draft_id),
                once(`users/${league_id}`, () => getSleeperLeagueUsers(league_id, { nullIfNotOk: true })),
            ]);
            if (!trades) throw new Error("Sleeper didn't say which picks were traded."); // a wrong list of yours is worse than an old one
            // Your team, when the order doesn't say: there's none yet, or you co-manage.
            const inOrder = draft.type === 'auction' || (draft.draft_order && draft.draft_order[userId] !== undefined);
            const [picks, rosters] = await Promise.all([
                draft.status === 'pre_draft' ? [] : getSleeperDraftPicks(draft_id),
                inOrder ? [] : once(`rosters/${league_id}`, async () => {
                    const answer = await getSleeperLeagueRosters(league_id);
                    return Array.isArray(answer) ? answer : null; // an error's answer isn't kept for the hour
                }),
            ]);
            const row = draftRow({ draft, name, rookie, picks, trades, users, userId, myRoster: findUserRoster(rosters, userId) });
            if (row) rows.push(row);
        } catch (e) {
            // This one didn't load: as it was, if we've seen it, and since when.
            const before = list?.username === username && list.rows.find(r => r.id === draft_id);
            rows.push(before && !before.unknown ? { ...before, staleAt: before.staleAt || list.at } : { id: draft_id, name, rookie, unknown: true });
        }
    });
    return rows;
}

/** Resolves to 'ok', 'none', 'noUser', 'failed' or 'late' (another username since). `find`: one you're trying (findDrafts). */
async function refresh(username, { find = false } = {}) {
    const id = asking = Date.now() + Math.random();
    const before = asked;
    asked = { username, at: Date.now() };
    let answer;
    if (!find) failed = false;
    try {
        const rows = await askSleeper(username);
        if (id !== asking) return 'late';
        if (find) {
            const yours = sleeperUsername();
            // Nothing there: the drafts you had stay, and so does your username.
            if (!rows.length && yours && yours !== username) { asking = 0; asked = before; return 'none'; }
            saveQuietly(KEYS.mds.username, username);
        }
        failed = false;
        list = { username, at: Date.now(), rows };
        if (rows.length) saveQuietly(KEYS.mds.rookieDrafts, JSON.stringify(list));
        else localStorage.removeItem(KEYS.mds.rookieDrafts);
        answer = rows.length ? 'ok' : 'none';
    } catch (e) {
        if (id !== asking) return 'late';
        answer = e.noSuchUser ? 'noUser' : 'failed';
        if (find) asked = { username: '', at: 0 }; // the list you had is asked for again
        else if (e.noSuchUser) list = null;
        else failed = true; // what we had stays, with its age
    }
    asking = 0;
    updateSetupGuidance(); // the first draft listed takes the setup's "Your draft" step with it
    return answer;
}

// --- THE ROWS ---
const b = (text) => `<b>${escapeHtml(text)}</b>`;

function badgeFor(row, now) {
    if (row.unknown) return '';
    if (row.state === 'running') {
        if (row.auction) return turnBadgeMarkup(row.paused ? 'Paused' : 'Under way');
        if (row.until === 0) return turnBadgeMarkup("You're on the clock", 'now');
        if (row.until == null) return row.inIt ? turnBadgeMarkup('No picks left') : '';
        return row.until === 1 ? turnBadgeMarkup("You're next", 'soon') : turnBadgeMarkup(`In ${row.until} picks`, row.until <= SOON ? 'soon' : '');
    }
    if (!row.order && !row.auction) return turnBadgeMarkup('Order not set');
    if (!row.startsAt || row.startsAt <= now) return turnBadgeMarkup('Not started');
    return turnBadgeMarkup(`Starts ${dayText(row.startsAt)}`);
}

const dayText = (ms) => new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
const timeOfDay = (ms) => new Date(ms).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

function whenLine(row, now) {
    if (row.unknown) return "Couldn't load this one. Open may still work.";
    const size = row.auction ? `${row.teams} teams, auction` : `${row.teams} teams, ${row.rounds} rounds`;
    if (row.state !== 'running') {
        if (!(row.startsAt > now)) return `No date yet, ${size}`;
        // The badge has the day, once the order is set.
        return row.order || row.auction ? `${timeOfDay(row.startsAt)} start, ${size}` : `Starts ${dayText(row.startsAt)} at ${timeOfDay(row.startsAt)}, ${size}`;
    }
    if (row.auction) return `${row.bought} of ${row.teams * row.rounds} players bought`;
    const mine = row.until === 0;
    const clock = clockLeft(row, now);
    const time = row.paused ? 'draft paused' : clock ? `${timeText(clock.left)} left${clock.asleep ? ', paused overnight' : ''}` : '';
    if (!mine) return `On the clock: ${b(row.clock.team)}${time ? `, ${time}` : ''}`;
    if (!time) return `Pick ${row.clock.pick} is yours`;
    return row.paused ? `${b('Draft paused')} on ${row.clock.pick}` : `${b(`${timeText(clock.left)} left`)} on ${row.clock.pick}${clock.asleep ? ', paused overnight' : ''}`;
}

function picksLine(row) {
    if (row.unknown || row.auction) return '';
    if (!row.order) return row.holds ? `You hold ${holdsText(row.holds)}` : '';
    if (!row.picks.length) return row.inIt ? 'You have no picks to come' : '';
    return `You pick ${row.picks.map((p, i) => `${i ? p.pick : b(p.pick)}${p.from ? ` (from ${escapeHtml(p.from)})` : ''}`).join(', ')}${row.more ? ` and ${row.more} more` : ''}`;
}

function staleLine(row, now) {
    if (!row.staleAt) return '';
    const day = now - row.staleAt > 12 * 60 * MINUTE ? `${dayText(row.staleAt)}, ` : '';
    return `Couldn't update this one. It's from ${day}${timeOfDay(row.staleAt)}.`;
}

// One row, from either source: { id, name, badge, lines (HTML), primary, saved }.
const fromSleeper = (row, now) => ({
    id: row.id, name: row.name, badge: badgeFor(row, now), primary: row.state === 'running' && row.until === 0,
    lines: [whenLine(row, now), picksLine(row), staleLine(row, now)].filter(Boolean),
    saved: State.drafts.some(d => d.draftId === row.id),
});
const fromSaved = (d) => ({
    id: d.draftId, name: d.name, saved: true, lines: [escapeHtml(savedLine(d))],
    over: isFinished(d), badge: isFinished(d) ? '' : turnBadgeMarkup(isSleeperDraft(d) ? 'Sleeper' : 'By hand'),
});

function rowHTML(row, folded = false) {
    const isOpen = row.id === State.activeDraftId;
    const old = isOpen && !deleting && !row.over ? oldListsText() : ''; // phones: the setup may be a scroll away
    const attrs = `data-draft-id="${escapeHtml(row.id)}" aria-label="${deleting ? 'Delete' : 'Open'} ${escapeHtml(row.name)}"`;
    const button = !deleting ? `<button type="button" class="btn ${row.primary ? 'btn-primary' : 'btn-secondary'}" data-action="openDraft" ${attrs}>Open</button>`
        : row.saved ? `<button type="button" class="btn-bare draft-row-delete" data-action="deleteDraft" ${attrs}>${TRASH}</button>` : '';
    return `<li class="${isOpen ? 'is-open' : ''}${folded && !isOpen ? ' is-folded' : ''}">
        <div class="draft-row-text">
            <div class="draft-row-name"><span>${escapeHtml(row.name)}</span>${isOpen ? '<span class="sr-only">, open now</span>' : ''}${row.badge}</div>${row.lines.map(line => `
            <p class="draft-row-line">${line}</p>`).join('')}${old ? `
            <button type="button" class="btn-bare draft-row-old" data-action="goToOldLists">${old}${DOWN}</button>` : ''}
        </div>
        ${button}
    </li>`;
}

function ageText(at, now) {
    const min = Math.floor((now - at) / MINUTE);
    const age = min < 1 ? 'Updated just now' : min < 60 ? `Updated ${min} min ago` : getFreshness(at, 1).detail;
    if (failed) return `Couldn't reach Sleeper. ${age}`;
    return asking && min >= 1 ? 'Updating…' : age;
}

// --- THE CARD ---
// Your Sleeper leagues' drafts, or null before the first answer.
const listed = () => (list && list.username === sleeperUsername() && Array.isArray(list.rows) ? list : null);
/** Whether there's a draft to list: without one, adding the first is a step of the setup (setupSteps.js). */
export const hasDraftsToList = () => hasOwnDrafts() || !!listed()?.rows.length;

function fromText(mine, byHand, empty, now) {
    const username = sleeperUsername();
    if (!mine && failed) return "Couldn't reach Sleeper. These are the drafts saved on this device.";
    if (!mine) return asking ? 'Looking for your drafts on Sleeper…' : 'The drafts saved on this device.';
    return `From ${username} on Sleeper${byHand ? ', plus drafts you track by hand' : ''}. ${ageText(mine.at, now)}.${empty ? ' None coming or running.' : ''}`;
}

const setText = (id, text) => { const el = document.getElementById(id); if (el.textContent !== text) el.textContent = text; };
const drawn = new Map();
function fill(ul, html) {
    if (drawn.get(ul) === html) return;
    drawn.set(ul, html);
    const focused = ul.contains(document.activeElement) ? document.activeElement.dataset.draftId : null;
    ul.innerHTML = html;
    if (focused) ul.querySelector(`[data-draft-id="${CSS.escape(focused)}"]`)?.focus({ preventScroll: true });
}

export function drawDrafts() {
    const card = document.getElementById('yourDrafts');
    if (!card || opening) return;
    card.hidden = !hasDraftsToList();
    placeDraftForm(!card.hidden);
    if (card.hidden) { deleting = false; return; }
    const now = Date.now();
    const mine = listed();
    const onSleeper = new Set((mine?.rows || []).map(r => r.id));
    // The "Main Draft" every browser starts with is only worth a row with picks in it.
    const saved = State.drafts.filter(d => !onSleeper.has(d.draftId) && (isOwnDraft(d) || d.draftedPlayers?.length)).reverse();
    const finished = saved.filter(isFinished).sort((x, y) => (y.finishedAt || 0) - (x.finishedAt || 0));
    if (!State.drafts.some(d => isOwnDraft(d) || d.draftedPlayers?.length)) deleting = false;

    const rows = [...sortDrafts(mine?.rows || [], now).map(r => fromSleeper(r, now)), ...saved.filter(d => !isFinished(d)).map(fromSaved)];
    setText('yourDraftsFrom', fromText(mine, saved.some(d => !isSleeperDraft(d)), !rows.length, now));
    const shown = Math.max(ROWS_ON_PHONES, rows.filter(r => r.primary).length);
    let extra = new Set(rows.slice(shown).filter(r => r.id !== State.activeDraftId));
    if (extra.size === 1 && !finished.length) extra = new Set(); // the button takes as much room as one row
    // On a phone the list is short, so the setup under it is in view: the rest, the finished drafts and "Delete drafts" wait
    // behind one button (Benton's pick). mds.css, .is-short.
    const more = document.getElementById('yourDraftsMore');
    more.hidden = deleting || !(extra.size || finished.length);
    more.setAttribute('aria-expanded', String(allRows));
    setText('yourDraftsMore', allRows ? 'Show fewer' : `Show ${[extra.size && `${extra.size} more`, finished.length && `${finished.length} finished`].filter(Boolean).join(' and ')}`);
    card.classList.toggle('is-short', !allRows && !deleting);
    document.getElementById('yourDraftsFrom').classList.toggle('is-quiet', !failed && !!rows.length && (!!mine || !asking));
    fill(document.getElementById('yourDraftsList'), rows.map(r => rowHTML(r, extra.has(r) && !allRows && !deleting)).join(''));

    document.getElementById('finishedDrafts').hidden = !finished.length;
    setText('finishedDraftsCount', `${finished.length} draft${finished.length === 1 ? '' : 's'}`);
    fill(document.getElementById('finishedDraftsList'), finished.map(d => rowHTML(fromSaved(d))).join(''));
    const del = document.getElementById('deleteDraftsBtn');
    del.hidden = !State.drafts.some(d => isOwnDraft(d) || d.draftedPlayers?.length);
    setText('deleteDraftsBtn', deleting ? 'Done' : 'Delete drafts');
}

/** With every redraw of the Dashboard (setupGuide.js): draws what we have, and asks Sleeper when that's old. */
export function showDrafts() {
    if (document.getElementById('setupTab')?.classList.contains('active')) {
        const username = sleeperUsername();
        const rows = list?.username === username ? list.rows : null;
        const wait = rows?.some(isFast) ? ASK_AGAIN_FAST : rows && !rows.length ? ASK_AGAIN_NONE : ASK_AGAIN;
        if (username && !opening && !finding && (asked.username !== username || (!asking && Date.now() - asked.at >= wait))) refresh(username);
    }
    drawDrafts();
}

/** Keeps the times right while the Dashboard is on screen. Called once, by main.js. */
export function watchDrafts() {
    const look = () => { if (!document.hidden) showDrafts(); };
    setInterval(look, MINUTE / 2);
    document.addEventListener('visibilitychange', look);
}

/** "Show 5 more and 2 finished" / "Show fewer", on phones. */
export function toggleAllDrafts() {
    allRows = !allRows;
    if (allRows) document.getElementById('finishedDrafts').open = true;
    drawDrafts();
}

// --- DELETING ---
export function toggleDeleteDrafts() {
    deleting = !deleting;
    // The finished ones are what's usually in the way.
    if (deleting) document.getElementById('finishedDrafts').open = allRows = true;
    drawDrafts();
}
/** From the storage-full message (savedDrafts.js). */
export function showDeleteDrafts() {
    if (!deleting) toggleDeleteDrafts();
    scrollToCard(document.getElementById('yourDrafts'), document.querySelector('#yourDrafts .draft-row-delete'));
}
/** The next row's trash can, else the button that ends deleting, else the way to add one. */
export function focusAfterDelete(row) {
    const buttons = document.querySelectorAll('#yourDrafts .draft-row-delete');
    const next = buttons[Math.min(Math.max(row, 0), buttons.length - 1)] || addButtons().find(isShown) || document.getElementById('addDraftBtn');
    (isShown(next) ? next : document.querySelector('#setupDraftCard > summary'))?.focus({ preventScroll: true });
}

// --- ADDING ---
// The same form in two places: a step of the setup until there's a draft to list, then under this card's "Add a draft".
function placeDraftForm(inList) {
    const slot = document.getElementById('addDraftSlot');
    const form = document.getElementById('draftForm');
    const home = inList ? slot : document.querySelector('#setupDraftCard > .dash-step-body');
    if (form.parentElement === home) return;
    // In use, it stays open and keeps your place: Sleeper can answer while you type.
    const field = form.contains(document.activeElement) ? document.activeElement : null;
    const inUse = !!field || finding || (isShown(form) && form.dataset.mode !== 'sleeper');
    const caret = field?.matches('input') ? [field.selectionStart, field.selectionEnd] : null;
    home.append(form);
    document.getElementById('setupDraftCard').open = !inList && inUse;
    showAddDraft(inList && inUse);
    if (!field) return;
    field.focus({ preventScroll: true });
    if (caret) field.setSelectionRange(...caret);
    field.scrollIntoView({ block: 'nearest' });
}
// Beside the title on a phone, under the list elsewhere; the form opens under the one that shows.
const addButtons = () => [...document.querySelectorAll('#yourDrafts [data-action="toggleAddDraft"]')];
function showAddDraft(show) {
    const slot = document.getElementById('addDraftSlot');
    if (show && slot.hidden) {
        const above = document.querySelector(matchMedia('(max-width: 599.98px)').matches ? '#yourDrafts > .card-header' : '.your-drafts-foot');
        if (above.nextElementSibling !== slot) above.after(slot);
    }
    slot.hidden = !show;
    addButtons().forEach(b => b.setAttribute('aria-expanded', String(show)));
}
export function toggleAddDraft() {
    showAddDraft(document.getElementById('addDraftSlot').hidden);
}
/** Shows the form's fields for a Sleeper username, a draft's link or ID, or a draft tracked by hand. */
export function setDraftForm(mode, { focus = true } = {}) {
    const form = document.getElementById('draftForm');
    form.dataset.mode = mode;
    sayFindDrafts('');
    clearFieldError(document.getElementById('sleeperDraftId'));
    if (!focus) return;
    const username = document.getElementById('sleeperUsername');
    const first = mode === 'hand' ? 'newDraftName' : mode === 'link' && username.value.trim() ? 'sleeperDraftId' : 'sleeperUsername';
    document.getElementById(first).focus({ preventScroll: true });
}
/** Opens the form where it is now, and goes to it. */
export function goToDraftForm(mode) {
    const inList = !document.getElementById('yourDrafts').hidden;
    if (inList) showAddDraft(true); else document.getElementById('setupDraftCard').open = true;
    if (mode) setDraftForm(mode, { focus: false });
    scrollToCard(document.getElementById(inList ? 'addDraftSlot' : 'draftStep'), document.querySelector('#draftForm input:not([hidden])'));
}
/** A draft was added from the form. */
export const closeDraftForm = () => showAddDraft(false);

// Under the username when that's what's wrong (improvements M5), else under the button. '' clears both.
function sayFindDrafts(text, { aboutUser = false, asked = null } = {}) {
    const field = document.getElementById('sleeperUsername');
    clearFieldError(field);
    const shown = aboutUser && showFieldError(field, text, { asked });
    document.getElementById('findDraftsStatus').textContent = shown ? '' : text;
}
/** "Find my drafts": every draft that username has coming or running, in the list. */
export async function findDrafts(btn) {
    const field = document.getElementById('sleeperUsername');
    const username = field.value.trim();
    if (!username) { sayFindDrafts('Type your Sleeper username first.', { aboutUser: true }); return; }
    if (btn.disabled) return;
    const label = btn.textContent;
    const hadFocus = document.activeElement === btn;
    sayFindDrafts('');
    btn.disabled = true;
    btn.textContent = 'Looking…';
    for (const key of kept.keys()) if (key === `user/${username}` || key.startsWith('leagues/')) kept.delete(key); // a league you just joined
    let answer;
    finding = true;
    try { answer = await refresh(username, { find: true }); } finally {
        finding = false;
        btn.disabled = false;
        btn.textContent = label;
        if (hadFocus && document.activeElement === document.body) btn.focus({ preventScroll: true });
    }
    if (answer === 'ok') {
        closeDraftForm();
        const n = list.rows.length;
        showToast(`Found ${n} draft${n === 1 ? '' : 's'}`);
        scrollToCard(document.getElementById('yourDrafts'), document.getElementById('yourDraftsTitle'));
    } else if (answer === 'none') sayFindDrafts(`${username} has no drafts coming or running in Sleeper leagues. For a mock draft or an old one, use its link.`, { aboutUser: true, asked: username });
    else if (answer === 'noUser') sayFindDrafts(`Sleeper has no user named "${username}". Check the spelling.`, { aboutUser: true, asked: username });
    else sayFindDrafts("Couldn't reach Sleeper. Try again in a moment.");
}

// --- OPENING ---
/** A row's Open. A Sleeper draft syncs, as pasting its ID does; then the Tracker, or the Team tab for one that's over. */
export async function openDraft(draftId, btn) {
    if (opening) return;
    const row = listed()?.rows.find(r => r.id === draftId);
    const saved = State.drafts.find(d => d.draftId === draftId);
    const from = State.activeDraftId;
    if (row || (saved && isSleeperDraft(saved) && !isFinished(saved))) {
        let opened = false;
        opening = true;
        try { opened = await openSleeperDraft(row ? sleeperUsername() : saved.username, draftId, btn, { yours: !!row }); } finally { opening = false; }
        // The sync said why. A draft saved here opens all the same, with the picks it has.
        if (!opened && !(saved && State.activeDraftId === draftId)) return;
        if (!saved && row.rookie !== false) matchRookieRankings(from);
        else if (!saved) warnIfRookieRankings(from);
    } else if (saved) {
        if (from !== draftId) switchDraftProfile(draftId, { animate: true });
    } else return;
    // With no rankings the Tracker has nothing to show, and the Dashboard has the way to load them.
    const draft = getActiveDraft();
    const drafted = new Set(draft.draftedPlayers); // a pick your rankings don't have is added to the list
    if (isFinished(draft)) showTab('team');
    else if (State.players.some(p => !drafted.has(p.id))) showTab('tracker');
    else {
        showToast(`${saved ? '' : 'Draft added. '}Load your ${row && row.rookie !== false ? 'rookie ' : ''}rankings next.`);
        goToSetupStep('rankings');
    }
}
