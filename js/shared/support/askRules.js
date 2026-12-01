// --- THE POLITE RULES (improvements K4; docs/improvements/support.md, sections 2 and 3) ---
// When the sites may ask for a tip on Ko-fi. Pure: no DOM, no storage, no clock (tests pass fixed dates). The page
// reads and writes its own key (KEYS.mls.supportAsk; Draft Strategist's comes with K6) and hands the object here.
//
// The object (one per app, `normalizeAsk` fills the gaps and starts a new season at zero):
//   { season, moments: { weeks: [week], drafts: [draftId], waiver: n, trade: n }, lastAskAt (ms | null),
//     asksThisSeason, snoozeUntil (ms | null), chippedIn, thanked, shown: { id, kind } | null }
// moments are what counts (weeks seen Final, drafts completed, tool runs), never page opens. A new season clears the
// counts, asksThisSeason, thanked and shown; chippedIn, lastAskAt and snoozeUntil stay.
//
// Lineup (app 'mls', moment 'weekFinal'): from the 2nd week seen Final this season (3rd from 2027), weeks 4 to the end of
// the user's season, one ask a season, the thank-you once at the championship week. Draft (app 'mds', moment
// 'draftComplete'; K6 only adds the page's side): after a completed draft, 15 July to 15 September, two asks a season 15
// days apart. Maybe later: 30 days (Lineup), 15 (Draft). I already chipped in: never again. Never inside the quiet window.

export const DAY_MS = 24 * 60 * 60 * 1000;
export const QUIET_LEAD_MS = 3 * 60 * 60 * 1000;   // the ask stays away from this long before a starter's kickoff
export const UNKNOWN_GAME_MS = 6 * 60 * 60 * 1000; // a game whose state we don't know counts as over this long after kickoff
export const MLS_FIRST_WEEK = 4;
export const GAP_DAYS = { mls: 30, mds: 15 };      // between two asks
export const SNOOZE_DAYS = { mls: 30, mds: 15 };   // Maybe later
export const DRAFT_ASKS_PER_SEASON = 2;

// How many weeks seen Final before the first ask: 2 this season, 3 from 2027 (a constant by season).
export const finalWeeksNeeded = (season) => Number(season) >= 2027 ? 3 : 2;

const list = (v) => Array.isArray(v) ? v.filter(x => x != null) : [];
const count = (v) => Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;
const stamp = (v) => Number.isFinite(v) && v > 0 ? v : null;

export function normalizeAsk(raw, season) {
    const r = raw && typeof raw === 'object' ? raw : {};
    const s = Number(season);
    const same = Number(r.season) === s;
    const m = same && r.moments && typeof r.moments === 'object' ? r.moments : {};
    const shown = same && r.shown && typeof r.shown === 'object' && r.shown.id != null && (r.shown.kind === 'ask' || r.shown.kind === 'thanks')
        ? { id: String(r.shown.id), kind: r.shown.kind } : null;
    return {
        season: s,
        moments: { weeks: list(m.weeks).map(Number).filter(Number.isFinite), drafts: list(m.drafts).map(String), waiver: count(m.waiver), trade: count(m.trade) },
        lastAskAt: stamp(r.lastAskAt),
        asksThisSeason: same ? count(r.asksThisSeason) : 0,
        snoozeUntil: stamp(r.snoozeUntil),
        chippedIn: r.chippedIn === true,
        thanked: same && r.thanked === true,
        shown,
    };
}

// --- Changes to the object (each returns a new one) ---
export function recordWeekFinal(raw, season, week) {
    const st = normalizeAsk(raw, season);
    const w = Number(week);
    if (Number.isFinite(w) && !st.moments.weeks.includes(w)) st.moments.weeks = [...st.moments.weeks, w].sort((a, b) => a - b);
    return st;
}
export function recordDraftComplete(raw, season, draftId) {
    const st = normalizeAsk(raw, season);
    const id = String(draftId);
    if (!st.moments.drafts.includes(id)) st.moments.drafts = [...st.moments.drafts, id];
    return st;
}
// A Waiver Wire or Trade Analyzer run: counted, never asked on.
export function recordRun(raw, season, tool) {
    const st = normalizeAsk(raw, season);
    if (tool === 'waiver' || tool === 'trade') st.moments[tool] += 1;
    return st;
}
// The card appears: it counts as the ask (the thank-you doesn't use up the season's ask, but it is "the last ask").
export function markShown(raw, season, nowMs, { id, kind }) {
    const st = normalizeAsk(raw, season);
    st.lastAskAt = nowMs;
    if (kind === 'thanks') st.thanked = true; else st.asksThisSeason += 1;
    st.shown = { id: String(id), kind };
    return st;
}
// A button: 'later' (also ×), 'chipped' or 'kofi' (counts as asked, even if the card never recorded its showing).
export function answerAsk(raw, season, nowMs, answer, app = 'mls') {
    const st = normalizeAsk(raw, season);
    const kind = st.shown ? st.shown.kind : 'ask';
    if (!st.lastAskAt || st.lastAskAt < nowMs - DAY_MS) { st.lastAskAt = nowMs; if (kind === 'thanks') st.thanked = true; else st.asksThisSeason = Math.max(1, st.asksThisSeason); }
    if (answer === 'later') st.snoozeUntil = nowMs + (SNOOZE_DAYS[app] || SNOOZE_DAYS.mls) * DAY_MS;
    if (answer === 'chipped') st.chippedIn = true;
    st.shown = null;
    return st;
}

// --- The quiet window ---
// true from 3 hours before the kickoff of any game with one of your starters until that game is final. teams: the
// starters' teams (all synced leagues); times: { team: ISO kickoff } (State.gameTimesByTeam); games: { team: { state:
// 'pre' | 'in' | 'post' } } (State.gamesByTeam). No kickoff data: quiet (no data, no ask). No starters known (a lineup
// Sleeper hasn't filled for the new week): every game counts, the safe side.
export function inQuietWindow(teams, times, games, nowMs) {
    if (!times || !Object.keys(times).length) return true;
    const known = [...new Set(list(teams))];
    const mine = known.length ? known : Object.keys(times);
    return mine.some(team => {
        const kick = new Date(times[team]).getTime();
        if (!Number.isFinite(kick)) return false; // bye, or no game
        const state = games && games[team] ? games[team].state : null;
        if (state === 'post') return false;
        if (!state && nowMs >= kick + UNKNOWN_GAME_MS) return false;
        return nowMs >= kick - QUIET_LEAD_MS;
    });
}

// --- The rule ---
// ctx: { app: 'mls' | 'mds', season, moment: 'weekFinal' | 'draftComplete', momentId ('2026-w9', or the draft id),
//        quiet (false only when the page knows it's outside the window), week, lastWeek (the end of the user's season) }.
// Returns { show: false, reason } or { show: true, kind: 'ask' | 'thanks', reason }.
export function shouldAsk(raw, now, ctx = {}) {
    const no = (reason) => ({ show: false, reason });
    const nowMs = +now;
    const season = Number(ctx.season);
    if (!Number.isFinite(nowMs) || !Number.isFinite(season)) return no('no date or season');
    const st = normalizeAsk(raw, season);
    const app = ctx.app === 'mds' ? 'mds' : 'mls';
    if (st.chippedIn) return no('chipped in');
    if (ctx.quiet !== false) return no('quiet window');
    // A card already showing for this moment stays until answered.
    if (st.shown && st.shown.id === String(ctx.momentId)) return { show: true, kind: st.shown.kind, reason: 'open' };
    const sinceAsk = st.lastAskAt == null ? Infinity : nowMs - st.lastAskAt;
    const snoozed = st.snoozeUntil != null && nowMs < st.snoozeUntil;

    if (app === 'mds') {
        if (ctx.moment !== 'draftComplete') return no('not a Draft moment');
        if (!st.moments.drafts.includes(String(ctx.momentId))) return no('draft not counted');
        const d = new Date(nowMs), md = (d.getUTCMonth() + 1) * 100 + d.getUTCDate();
        if (md < 715 || md > 915) return no('outside 15 July to 15 September');
        if (st.asksThisSeason >= DRAFT_ASKS_PER_SEASON) return no('asked twice this season');
        if (snoozed) return no('maybe later');
        if (sinceAsk < GAP_DAYS.mds * DAY_MS) return no('asked in the last 15 days');
        return { show: true, kind: 'ask', reason: 'ok' };
    }

    if (ctx.moment !== 'weekFinal') return no('not a Lineup moment');
    const week = Number(ctx.week), last = Number(ctx.lastWeek) || 17;
    if (!Number.isFinite(week) || !st.moments.weeks.includes(week)) return no('week not counted');
    if (week >= last && !st.thanked && sinceAsk >= GAP_DAYS.mls * DAY_MS) return { show: true, kind: 'thanks', reason: 'championship week' };
    if (week < MLS_FIRST_WEEK || week > last) return no('outside week 4 to the end of the season');
    if (st.moments.weeks.length < finalWeeksNeeded(season)) return no('too few Final weeks');
    if (st.asksThisSeason >= 1) return no('asked this season');
    if (snoozed) return no('maybe later');
    if (sinceAsk < GAP_DAYS.mls * DAY_MS) return no('asked in the last 30 days');
    return { show: true, kind: 'ask', reason: 'ok' };
}
