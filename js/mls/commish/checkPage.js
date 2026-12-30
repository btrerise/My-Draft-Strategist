// --- THE COMMISSIONER PAGE'S LINEUP CHECK (improvements S70) ---
// For one week, every league you run (redraft too, never Best Ball): the teams that left a slot empty or started someone who
// couldn't play, with a season count per team, a way to dismiss one, and a post to copy. The rules are lineupCheck.js.
//
// WHAT IT ASKS SLEEPER. The week's matchups for each league, and the week's stats. Then, for the leagues with something to
// show, the earlier weeks for the season counts; finished weeks are kept in the browser (leagues/finishedWeeks.js,
// sleeperStats.js). The Dashboard's line asks for the latest finished week only.
//
// Dismissed ones are kept on the league object, league.lineupDismissed: { season, keys } (no storage key, so Backup has them).
// So are the posts you've copied, league.lineupCopied: { season, posts }: '11', or '11-live' for one copied while the week was
// being played, since the finished week's post is another one.
import { State, refreshCurrentNflWeek } from '../state.js';
import { saveLeagues } from '../save.js';
import { fantasyPosition } from '../constants.js';
import { isBestBallLeague } from '../helpers.js';
import { getByeWeek } from '../../shared/data/byes.js';
import { eachLimited } from '../../shared/eachLimited.js';
import { escapeHtml } from '../../shared/html.js';
import { getSleeperPlayerMap } from '../../shared/api/sleeper.js';
import { getLiveWeekStats, getPastWeekStats } from '../../shared/api/sleeperStats.js';
import { flashButton } from '../../shared/ui/flashButton.js';
import { openSheet } from '../../shared/ui/sheet.js';
import { isSleeperLeague } from '../leagues/lastSynced.js';
import { leagueMatchups } from '../leagues/finishedWeeks.js';
import { CHECK_ICON } from '../render/rosterShare.js';
import { isWeekOver } from '../scout/waiverStatus.js';
import { activeIds, countedWeeks, postText, slotName, weekIssues } from './lineupCheck.js';

const icon = (body, size = 16) => `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
const PREV = icon('<polyline points="15 18 9 12 15 6"></polyline>', 18);
const NEXT = icon('<polyline points="9 18 15 12 9 6"></polyline>', 18);
const DISMISS = icon('<line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line>');
export const COPY_ICON = icon('<rect x="9" y="9" width="13" height="13" rx="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>');

const LAST_WEEK = 17; // fantasy seasons end here unless a league says otherwise (league.lastWeek)
const FRESH_MS = 5 * 60 * 1000;

const view = { week: null, during: null }; // the week picked with the arrows, while Sleeper's week was `during`
const matchups = new Map(); // `${leagueId}-${week}` -> { at, over, synced, list } or { ..., error: true }
const actives = new Map(); // week -> { at, over, ids: Set or null }
let players = null; // Sleeper's player map
let drawn = null; // the week on screen
let failed = false; // Sleeper's week or its players didn't load

// The leagues you run that set lineups; and those in the season being played (one renewed for next year has no weeks yet).
export const lineupLeagues = () => (State.leagues || []).filter(l => l.commish && isSleeperLeague(l) && !isBestBallLeague(l));
const checkLeagues = () => lineupLeagues().filter(l => (l.season == null || State.currentNflSeason == null || Number(l.season) === Number(State.currentNflSeason)));

// { finished: the latest week whose games are over (0: none), last: the latest week to show }, or null while the week isn't known.
function weeks() {
    if (State.currentNflWeek == null) return null;
    const end = Math.max(...checkLeagues().map(l => Number(l.lastWeek) || LAST_WEEK), 1);
    const type = State.currentSeasonType, now = Number(State.currentNflWeek);
    if (type === 'pre') return { finished: 0, last: 0 };
    if (type === 'post' || type === 'off') return { finished: end, last: end };
    const finished = isWeekOver(State.gameTimesByTeam, Date.now()) ? now : now - 1;
    return { finished: Math.max(0, Math.min(end, finished)), last: Math.min(end, now) };
}
const duringKey = () => `${State.currentNflSeason}-${State.currentNflWeek}`;
function shownWeek(w) {
    const picked = view.during === duringKey() ? view.week : null;
    return Math.min(picked ?? (w.finished || w.last), w.last);
}

// A tap works on the week on screen, and keeps it there, even if a newer week has finished since it was drawn.
const keepWeek = (week = drawn) => Object.assign(view, { week, during: duringKey() });
// The Dashboard's line is about the latest finished week, so it opens that one.
export const showLatestWeek = () => { view.week = null; };

// --- Loading ---
const slot = (l, week) => `${l.leagueId}-${week}`;
// over: the week's games were over when it was asked for, so it's good for the whole visit.
const isFresh = (hit, over) => !!hit && !hit.error && (hit.over || (!over && Date.now() - hit.at < FRESH_MS));
// An answer from while the week was being played says nothing about it once it's over (Monday's starters looked inactive).
const usable = (hit, week, w) => (hit && (hit.over || week > w.finished) ? hit : null);
const statsOf = (week, w) => usable(actives.get(week), week, w);
const asking = new Map(); // what's being asked for, so the Dashboard's line and the page never ask twice
function once(key, ask) {
    if (!asking.has(key)) asking.set(key, ask().finally(() => asking.delete(key)));
    return asking.get(key);
}
const loadMatchups = (l, week, w) => {
    const key = slot(l, week), hit = matchups.get(key), over = week <= w.finished;
    if (isFresh(hit, over) && hit.synced === l.lastSyncedAt) return Promise.resolve();
    return once(`${key}-${over}`, async () => {
        const about = { at: Date.now(), over, synced: l.lastSyncedAt };
        try {
            const list = await leagueMatchups(l, week);
            if (!Array.isArray(list)) throw new Error("Sleeper didn't send the matchups.");
            matchups.set(key, { ...about, list });
        } catch (err) {
            console.warn(`Lineup check: week ${week} failed for a league.`, err);
            if (!usable(hit, week, w) || hit.error) matchups.set(key, { ...about, error: true });
        }
    });
};
const loadActive = (week, w) => {
    const over = week <= w.finished;
    if (isFresh(actives.get(week), over) && actives.get(week).ids) return Promise.resolve();
    return once(`stats-${week}-${over}`, async () => {
        const about = { at: Date.now(), over };
        // The week being played is never kept: getPastWeekStats stores a week for good.
        const stats = await (week < State.currentNflWeek || State.currentSeasonType !== 'regular' ? getPastWeekStats : getLiveWeekStats)(State.currentNflSeason, week);
        const ids = activeIds(stats);
        if (ids || !statsOf(week, w)) actives.set(week, { ...about, ids });
    });
};
async function loadNflWeek() {
    if (State.currentNflWeek == null) await once('week', () => refreshCurrentNflWeek());
    if (State.currentNflWeek == null) throw new Error("Sleeper didn't send the week.");
}
async function loadBasics() {
    await loadNflWeek();
    if (!players) players = await getSleeperPlayerMap();
    if (!players) throw new Error("Sleeper didn't send the players.");
}
async function loadWeek(week, w) {
    await Promise.all([loadActive(week, w), eachLimited(checkLeagues(), 4, l => loadMatchups(l, week, w))]);
}

// --- What a week says ---
function issuesOf(l, week, w) {
    const hit = usable(matchups.get(slot(l, week)), week, w);
    if (!players || !hit) return null;
    if (hit.error) return 'error';
    return weekIssues({
        week, entries: hit.list, slots: l.starterSlots, autoSubs: Number(l.maxSubs) > 0, guillotine: !!l.guillotine,
        onBye: (id) => getByeWeek(players[id]?.team, State.currentNflSeason) === week,
        active: statsOf(week, w)?.ids || null, over: week <= w.finished,
    });
}
const dismissedOf = (l) => new Set(l.lineupDismissed && Number(l.lineupDismissed.season) === Number(State.currentNflSeason) ? l.lineupDismissed.keys : []);
const postKey = (week, w) => (week <= w.finished ? `${week}` : `${week}-live`);
const copiedOf = (l) => (l.lineupCopied && Number(l.lineupCopied.season) === Number(State.currentNflSeason) ? l.lineupCopied.posts : []);
const listed = (issues, gone) => issues.filter(x => !x.sub && !gone.has(x.key));

// { rosterId: how many this season }, or null until every week is in.
function seasonCounts(l, w) {
    const gone = dismissedOf(l), counts = new Map();
    for (const week of countedWeeks(w.finished, l.playoffStart ?? 15)) {
        const issues = issuesOf(l, week, w);
        if (!Array.isArray(issues) || !statsOf(week, w)?.ids) return null;
        listed(issues, gone).forEach(x => counts.set(x.rosterId, (counts.get(x.rosterId) || 0) + 1));
    }
    return counts;
}

const teamName = (l, id) => l.teamNames?.[id] || `Team ${id}`;
const player = (id) => {
    const p = players?.[id];
    return p ? { name: p.first_name ? `${p.first_name} ${p.last_name}`.trim() : (p.full_name || p.last_name || id), pos: fantasyPosition(p) || p.position || '' } : { name: `Player ${id}`, pos: '' };
};
const joinNames = (names, word) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} ${word} ${names[names.length - 1]}`);

// --- The page ---
const el = () => document.getElementById('commishCheck');
const showing = () => !el()?.hidden && !!document.getElementById('commishTab')?.classList.contains('active');

// page.js says whether it's the tool on screen; hidden, it draws and loads nothing. onWeek: called once Sleeper's week comes
// in, when the page opened before it was known (page.js picks the tool by it).
export function renderLineupCheck({ load = true, onWeek = null } = {}) {
    const card = el();
    if (!card) return;
    if (card.hidden) { card.innerHTML = ''; return; }
    const leagues = checkLeagues();
    const w = weeks();
    drawn = w && shownWeek(w);
    const from = card.contains(document.activeElement) ? document.activeElement : null;
    const key = from?.dataset.key, action = from?.dataset.action;
    const at = from ? [...card.querySelectorAll(`[data-action="${action}"]`)].indexOf(from) : -1;
    card.innerHTML = `<header class="card-header card-header-flush"><h3 id="commishCheckTitle"><span>Lineup check</span></h3></header>${bodyHTML(leagues, w)}`;
    // The button you used is redrawn: focus goes to its new copy, or after a dismissal to the next one.
    if (from) {
        const same = card.querySelector(`[data-key="${CSS.escape(key || '')}"]:not(:disabled)`);
        const next = [...card.querySelectorAll(`[data-action="${action}"]:not(:disabled)`)];
        (same || next[Math.min(at, next.length - 1)] || card.querySelector('[data-action="commishCheckRestore"]') || card.querySelector('.mls-week-step:not(:disabled)'))?.focus({ preventScroll: true });
    }
    if (load && showing()) loadPage(onWeek);
}

let run = 0;
async function loadPage(onWeek) {
    const mine = ++run;
    const early = State.currentNflWeek == null;
    const redraw = () => { if (mine === run && showing()) renderLineupCheck({ load: false }); };
    try {
        await loadNflWeek();
        if (early && onWeek) { failed = false; if (mine === run && showing()) onWeek(); return; }
        await loadBasics();
        failed = false;
    } catch (err) {
        console.warn('Lineup check failed:', err);
        failed = true;
        redraw();
        return;
    }
    const w = weeks(), week = shownWeek(w);
    if (!(w.last >= 1)) { redraw(); return; }
    await loadWeek(week, w);
    redraw();
    // The season counts, for the leagues with a team to show one on.
    const jobs = checkLeagues().flatMap(l => {
        const issues = issuesOf(l, week, w);
        return Array.isArray(issues) && issues.some(x => !x.sub) ? countedWeeks(w.finished, l.playoffStart ?? 15).map(n => ({ l, n })) : [];
    });
    if (!jobs.length) return;
    await Promise.all([
        eachLimited([...new Set(jobs.map(j => j.n))], 3, n => loadActive(n, w)),
        eachLimited(jobs, 6, ({ l, n }) => (mine === run ? loadMatchups(l, n, w) : null)),
    ]);
    redraw();
}

const waitHTML = '<p class="mls-commish-intro" role="status">Getting lineups from Sleeper…</p>';
const retryHTML = '<button type="button" class="btn btn-secondary" data-action="commishCheckRetry" data-key="check-retry">Try again</button>';

function bodyHTML(leagues, w) {
    if (failed) return `<p class="mls-commish-intro" role="status">Couldn't get the week from Sleeper. Check your connection.</p>${retryHTML}`;
    if (!w) return waitHTML;
    if (!(w.last >= 1) || !leagues.length) return '<p class="mls-commish-intro">The check starts with week 1.</p>';
    const week = shownWeek(w), over = week <= w.finished;
    const step = (dir, label, svg) => `<button type="button" class="btn-bare mls-week-step" data-action="commishCheckStep" data-step="${dir}" data-key="check-step${dir}" aria-label="${label}"${week + dir < 1 || week + dir > w.last ? ' disabled' : ''}>${svg}</button>`;
    const rows = leagues.map(l => {
        const all = issuesOf(l, week, w), gone = dismissedOf(l), issues = Array.isArray(all) ? all : [];
        return { l, all, open: listed(issues, gone), subs: issues.filter(x => x.sub && !gone.has(x.key)), gone: issues.filter(x => gone.has(x.key)).length };
    });
    const loading = rows.some(r => r.all === null) || (over && !statsOf(week, w));
    const total = rows.reduce((n, r) => n + r.open.length, 0);
    const head = `<div class="mls-commish-week"><span class="mls-week-nav">${step(-1, 'Previous week', PREV)}<b class="mls-week-title">Week ${week}</b>${step(1, 'Next week', NEXT)}</span>
        <span class="mls-week-summary" role="status">${loading ? '' : total ? `${total} worth a look` : 'Nothing to look at'}</span></div>
        ${over ? '' : '<p class="mls-commish-note"><b>Lineups can still change.</b> Not counted yet. Only byes and empty slots show until the week\'s games are over.</p>'}`;
    if (loading) return head + waitHTML;
    const names = (list) => escapeHtml(joinNames(list.map(r => r.l.name), 'or'));
    const bad = rows.filter(r => r.all === 'error'), clear = rows.filter(r => r.all !== 'error' && !r.open.length);
    const subs = rows.flatMap(r => r.subs.map(x => ({ ...x, l: r.l })));
    const gone = rows.reduce((n, r) => n + r.gone, 0);
    const byes = rows.some(r => r.open.some(x => x.kind === 'bye'));
    return `${head}
        <div class="mls-commish-checks">${rows.filter(r => r.open.length).map(r => leagueHTML(r, w, week)).join('')}</div>
        ${bad.length ? `<div class="mls-commish-clear" role="status"><p class="mls-commish-small">Couldn't get ${names(bad)} from Sleeper.</p>${retryHTML}</div>` : ''}
        ${clear.length && total ? `<p class="mls-commish-clear mls-commish-small">Nothing in ${names(clear)}.</p>` : ''}
        ${over && !statsOf(week, w).ids ? '<p class="mls-commish-clear mls-commish-small">Inactive starters aren\'t listed: the week\'s stats didn\'t load.</p>' : ''}
        ${subs.length ? `<div class="mls-commish-subs"><h4>Check in Sleeper</h4>
            <p class="mls-commish-small">These starters were inactive. An auto-sub may have covered them, and Sleeper doesn't share that. They aren't counted or in the post.</p>
            <ul class="mls-commish-checks">${subs.map(x => itemHTML(x.l, x, `<span class="mls-commish-from">${escapeHtml(who(x.l, x.rosterId))}, ${escapeHtml(x.l.name)}</span>`)).join('')}</ul></div>` : ''}
        ${gone ? `<p class="mls-commish-clear mls-commish-small">${gone} dismissed this week. <button type="button" class="btn-bare mls-week-back" data-action="commishCheckRestore" data-key="check-restore">Put back</button></p>` : ''}
        ${byes ? '<p class="mls-commish-clear mls-commish-small">Byes go by each player\'s team today, so someone who changed teams midseason can show here by mistake.</p>' : ''}`;
}

const who = (l, id) => (id === l.rosterId ? 'You' : teamName(l, id));

function itemHTML(l, x, more = '') {
    const p = x.id ? player(x.id) : null;
    const what = p ? `${escapeHtml(p.name)}${x.sub ? '' : ` <em>${x.kind === 'bye' ? 'on bye' : 'inactive'}</em>`}` : '<em>Empty slot</em>';
    return `<li class="mls-commish-item"><span class="mls-commish-slot">${escapeHtml(slotName(x.slot))}</span><span class="mls-commish-who">${what}${more}</span>
        <button type="button" class="btn-bare mls-commish-dismiss" data-action="commishCheckDismiss" data-key="${escapeHtml(`${l.leagueId}-${x.key}`)}" data-league-id="${escapeHtml(l.leagueId)}" data-issue="${escapeHtml(x.key)}" aria-label="Dismiss ${escapeHtml(`${who(l, x.rosterId)}'s ${p ? p.name : `empty ${slotName(x.slot)} slot`}`)}">${DISMISS}</button></li>`;
}

function leagueHTML({ l, open }, w, week) {
    const copied = copiedOf(l).includes(postKey(week, w));
    const counts = seasonCounts(l, w);
    const teams = [...new Set(open.map(x => x.rosterId))];
    return `<section class="mls-commish-check">
        <div class="mls-commish-check-head"><h4>${escapeHtml(l.name)}</h4><button type="button" class="btn btn-secondary btn-sm${copied ? ' is-copied' : ''}" data-action="commishCheckPost" data-key="post-${escapeHtml(l.leagueId)}" data-league-id="${escapeHtml(l.leagueId)}" aria-label="${copied ? 'Copied. Open the' : 'Copy'} post for ${escapeHtml(l.name)}${copied ? ' again' : ''}">${copied ? `${CHECK_ICON}<span>Copied</span>` : `${COPY_ICON}<span>Copy post</span>`}</button></div>
        ${teams.map(id => `<div class="mls-commish-team"><h5><span>${escapeHtml(who(l, id))}</span>${counts?.get(id) ? `<small>${counts.get(id)} this season</small>` : ''}</h5>
            <ul>${open.filter(x => x.rosterId === id).map(x => itemHTML(l, x)).join('')}</ul></div>`).join('')}
    </section>`;
}

// --- The Dashboard's line ---
// The latest finished week (this week, before one is): { week, total, leagues } once it's in, { week } until then, null with nothing to say.
export function checkSummary(onLoaded) {
    const w = weeks(), leagues = checkLeagues();
    if (!w || !leagues.length || !(w.last >= 1) || State.currentSeasonType !== 'regular') return null;
    const week = w.finished || w.last;
    const rows = leagues.map(l => ({ l, issues: issuesOf(l, week, w) }));
    const over = week <= w.finished, noStats = !statsOf(week, w)?.ids;
    const stale = !players || noStats || !isFresh(actives.get(week), over) || leagues.some(l => !isFresh(matchups.get(slot(l, week)), over));
    if (stale && w.finished && !asking.has('line') && Date.now() - lineAskedAt > 60 * 1000) {
        lineAskedAt = Date.now();
        once('line', async () => {
            try { await loadBasics(); await loadWeek(week, w); } catch (err) { console.warn("The lineup check's line failed:", err); return; }
            onLoaded();
        });
    }
    if (!w.finished || noStats || rows.some(r => !Array.isArray(r.issues))) return { week };
    const open = rows.map(r => listed(r.issues, dismissedOf(r.l)).length).filter(Boolean);
    return { week, total: open.reduce((a, b) => a + b, 0), leagues: open.length };
}
let lineAskedAt = 0;

// --- Actions ---
const leagueById = (id) => checkLeagues().find(l => l.leagueId === id);
const leagueOf = (btn) => leagueById(btn.dataset.leagueId);
function saveDismissed(l, keys) {
    if (keys.length) l.lineupDismissed = { season: Number(State.currentNflSeason), keys };
    else delete l.lineupDismissed;
}
function openPost(l, btn) {
    keepWeek();
    const w = weeks(), week = shownWeek(w), issues = issuesOf(l, week, w);
    if (!Array.isArray(issues)) { renderLineupCheck(); return; } // the week finished since it was drawn: asked again
    const leagueId = l.leagueId;
    const text = postText({ week, over: week <= w.finished, issues: listed(issues, dismissedOf(l)), teamName: (id) => teamName(l, id), player });
    openSheet({
        title: 'Post for your league chat', opener: btn, className: 'mls-commish-post-sheet', expanded: true,
        body: `<p class="mls-commish-intro">For ${escapeHtml(l.name)}. Change anything you like, then copy it and paste it in Sleeper.</p>
            <textarea class="scout-textarea" aria-label="The post">${escapeHtml(text)}</textarea>
            <button type="button" class="btn btn-primary">${COPY_ICON}<span>Copy</span></button>`,
    }).then(() => {
        if (copied) renderLineupCheck({ load: false });
        // Focus is back on this league's button, unless the page was redrawn meanwhile (the season counts came in).
        if (!btn.isConnected && document.activeElement === document.body) el()?.querySelector(`[data-key="${CSS.escape(btn.dataset.key)}"]`)?.focus({ preventScroll: true });
    });
    let copied = false;
    // The sheet sits outside the containers delegate() watches.
    const root = document.querySelector('.mls-commish-post-sheet');
    const box = root.querySelector('textarea');
    box.style.height = `${box.scrollHeight + 2}px`; // all of it shows; the sheet scrolls when it's long
    const copy = root.querySelector('.sheet-body .btn');
    const rest = copy.innerHTML;
    copy.addEventListener('click', async () => {
        try {
            await navigator.clipboard.writeText(box.value);
            flashButton(copy, `${CHECK_ICON}<span>Copied!</span>`, false, rest);
            copied = true;
            const now = leagueById(leagueId); // a sync since the sheet opened put a new object in its place
            if (!now) return;
            now.lineupCopied = { season: Number(State.currentNflSeason), posts: [...new Set([...copiedOf(now), postKey(week, w)])] };
            saveLeagues();
        } catch {
            flashButton(copy, "<span>Couldn't copy. Select the text instead.</span>", true, rest);
        }
    });
}

export const checkActions = {
    commishCheckStep() {
        const w = weeks();
        if (!w) return;
        keepWeek(Math.max(1, Math.min(w.last, (drawn ?? shownWeek(w)) + Number(this.dataset.step))));
        renderLineupCheck();
    },
    commishCheckDismiss() {
        const l = leagueOf(this);
        if (!l) return;
        keepWeek();
        saveDismissed(l, [...new Set([...dismissedOf(l), this.dataset.issue])]);
        saveLeagues();
        renderLineupCheck();
    },
    commishCheckRestore() {
        const week = drawn;
        keepWeek();
        checkLeagues().forEach(l => { if (l.lineupDismissed) saveDismissed(l, [...dismissedOf(l)].filter(k => !k.startsWith(`${week}-`))); });
        saveLeagues();
        renderLineupCheck();
    },
    commishCheckPost() { const l = leagueOf(this); if (l) openPost(l, this); },
    commishCheckRetry() { failed = false; renderLineupCheck(); },
};
