// Your drafts, the rules (improvements S74, S42): which of your Sleeper drafts are coming or running and which are rookie
// drafts, whose turn it is, how long is left and which picks are yours. Pure, for tests/unit/draftRows.test.mjs;
// draftsCard.js asks Sleeper and draws the Dashboard's card.
import { pickNumberAt, tradedPickSlots } from '../shared/draftOrder.js';

export const DYNASTY = 2;         // Sleeper's league settings.type
const ROOKIES_ONLY = 1;           // a draft's settings.player_type
const VETERANS_ONLY = 2;
const MOST_ROUNDS = 8;            // a startup draft fills a whole roster
const NO_CLOCK = 32767;           // Sleeper's pick_timer, in seconds, when there's no limit (0 too)
const PICKS_SHOWN = 3;            // of a long draft's: a redraft has 15
const MINUTE = 60000, DAY = 86400000;

/**
 * Is this a rookie draft, over or not? `draft` is Sleeper's draft (or a row of its /user/<id>/drafts), `league` its league.
 * Linear and short, in a dynasty league: not every league turns on Sleeper's rookies-only setting (2 of 13 hadn't). With
 * that setting, a snake counts too.
 */
export function isRookieDraft(draft, league) {
    if (!draft || league?.settings?.type !== DYNASTY) return false;
    const { rounds, player_type } = draft.settings || {};
    if (!(rounds >= 1 && rounds <= MOST_ROUNDS) || player_type === VETERANS_ONLY) return false;
    return draft.type === 'linear' || (draft.type === 'snake' && player_type === ROOKIES_ONLY);
}

/**
 * One of your leagues' drafts that's coming or running. A draft Sleeper made beside a season already being played (a
 * league that drafted elsewhere) never starts, so one still waiting there is left out, unless it's a rookie draft.
 */
export function isOpenDraft(draft, league) {
    if (!draft || !league || draft.status === 'complete') return false;
    if (draft.status !== 'pre_draft' || isRookieDraft(draft, league)) return true;
    return !['in_season', 'post_season', 'complete'].includes(league.status);
}

/** A pick every few minutes, not every few hours: the list has to be asked for more often. */
export const isFast = (row) => row.state === 'running' && row.limit > 0 && row.limit < 10 * MINUTE;

/**
 * What a row needs, from Sleeper's answers, small enough to save.
 * draft: /draft/<id>; picks and trades: its /picks and /traded_picks; users and rosters: the league's; myRoster: your team
 * among the rosters (undefined when they weren't asked for or you have none). Null once every pick is in.
 */
export function draftRow({ draft, name, rookie, picks, trades, users, userId, myRoster }) {
    const { teams = 12, rounds = 4, reversal_round, pick_timer, autopause_enabled, autopause_start_time, autopause_end_time } = draft.settings || {};
    const started = draft.status === 'drafting' || draft.status === 'paused';
    const auction = draft.type === 'auction';
    const row = {
        id: draft.draft_id, name, rookie, teams, rounds,
        // With no order there's no saying whose turn it is, whatever the status. An auction has none.
        state: started && (auction || draft.draft_order) ? 'running' : 'coming',
        paused: draft.status === 'paused',
        startsAt: draft.start_time || null,
    };
    if (auction) return { ...row, auction, bought: (picks || []).length };
    const rosterAt = draft.slot_to_roster_id || {};
    const mySlot = draft.draft_order?.[userId]
        ?? (Number(Object.keys(rosterAt).find(slot => myRoster && String(rosterAt[slot]) === String(myRoster.roster_id))) || null);

    if (!draft.draft_order) return { ...row, order: false, holds: rounds > MOST_ROUNDS ? null : roundsHeld({ rounds, trades, myRoster, season: draft.season }) };

    const order = { teams, linear: draft.type === 'linear', is3RR: reversal_round === 3 };
    const traded = tradedPickSlots(draft, picks, trades);
    const userById = new Map((users || []).map(u => [u.user_id, u]));
    const nameAt = {};
    Object.entries(draft.draft_order).forEach(([id, slot]) => {
        const user = userById.get(id);
        if (user) nameAt[slot] = user.metadata?.team_name || user.display_name;
    });
    const made = new Set((picks || []).map(p => p.pick_no));
    const toCome = [];
    for (let round = 1; round <= rounds; round++) {
        for (let slot = 1; slot <= teams; slot++) {
            const no = pickNumberAt(round, slot, order);
            if (!made.has(no)) toCome.push({ no, round, slot, owner: traded[no] || slot });
        }
    }
    if (!toCome.length) return null;
    toCome.sort((a, b) => a.no - b.no);
    const label = (p) => `${p.round}.${String(p.no - (p.round - 1) * teams).padStart(2, '0')}`;
    const teamName = (slot) => nameAt[slot] || `Team ${slot}`;
    const now = toCome[0];
    const until = toCome.findIndex(p => p.owner === mySlot);
    const mine = mySlot ? toCome.filter(p => p.owner === mySlot) : [];
    const shown = rounds > MOST_ROUNDS ? mine.slice(0, PICKS_SHOWN) : mine;
    return {
        ...row, order: true, inIt: !!mySlot,
        until: until === -1 ? null : until, // picks before yours; 0 is you, null none left
        clock: { pick: label(now), team: teamName(now.owner) },
        picks: shown.map(p => ({ pick: label(p), from: p.slot === mySlot ? null : teamName(p.slot) })),
        more: mine.length - shown.length,
        // The clock on this pick runs from the last one, or from the start.
        since: draft.last_picked || draft.start_time || null,
        limit: pick_timer > 0 && pick_timer < NO_CLOCK ? pick_timer * 1000 : null,
        // Minutes after midnight, UTC: 300 to 1020 is 1 AM to 1 PM in New York.
        night: autopause_enabled ? [autopause_start_time, autopause_end_time] : null,
    };
}

/** How many picks you hold in each round, before the order is set: [1, 1, 2]. Null when your team isn't known. */
function roundsHeld({ rounds, trades, myRoster, season }) {
    if (!myRoster || !Array.isArray(trades)) return null;
    const me = String(myRoster.roster_id);
    const held = Array(rounds).fill(1);
    trades.filter(t => !t.season || !season || String(t.season) === String(season)).forEach(t => {
        if (t.round < 1 || t.round > rounds) return;
        const was = String(t.roster_id) === me, is = String(t.owner_id) === me;
        held[t.round - 1] += (is ? 1 : 0) - (was ? 1 : 0);
    });
    return held;
}

/**
 * The clock on the current pick: { left (ms), asleep (paused for the night) }. It stands still during the overnight pause.
 * Null when there's no clock to show: no limit, nothing started, or time that's already up (a pause the commissioner made
 * isn't in Sleeper's answer, so a clock past its end says nothing).
 */
export function clockLeft({ since, limit, night }, now) {
    if (!since || !limit || now < since) return null;
    let stood = 0, asleep = false;
    if (night && night[0] !== night[1]) {
        const [from, to] = night;
        const long = ((to - from + 1440) % 1440) * MINUTE;
        for (let day = Math.floor(since / DAY) - 1; day * DAY <= now; day++) {
            const start = day * DAY + from * MINUTE;
            stood += Math.max(0, Math.min(now, start + long) - Math.max(since, start));
            if (now >= start && now < start + long) asleep = true;
        }
    }
    const left = limit - (now - since - stood);
    return left > 0 ? { left, asleep } : null;
}

export function timeText(ms) {
    const min = Math.floor(ms / MINUTE);
    if (min < 1) return 'under a minute';
    const d = Math.floor(min / 1440), h = Math.floor(min / 60) % 24, m = min % 60;
    if (d) return h ? `${d}d ${h}h` : `${d}d`;
    if (h) return m ? `${h}h ${m}m` : `${h}h`;
    return `${m}m`;
}

/** You on the clock first (least time left), then by how soon you pick (an auction needs you now), then the ones to come by date. */
export function sortDrafts(rows, now) {
    const group = (r) => (r.state === 'running' ? (r.until === 0 ? 0 : r.until != null || r.auction ? 1 : 4) : r.startsAt ? 2 : 3);
    const within = (r) => {
        const g = group(r);
        if (g === 0) return clockLeft(r, now)?.left ?? Infinity;
        return g === 1 ? r.until ?? 0 : g === 2 ? r.startsAt : 0;
    };
    const cmp = (a, b) => (a === b ? 0 : a < b ? -1 : 1);
    return [...rows].sort((a, b) => cmp(group(a), group(b)) || cmp(within(a), within(b)) || a.name.localeCompare(b.name));
}

const ORDINALS = ['1st', '2nd', '3rd'];
const COUNTS = ['no', 'a', 'two', 'three', 'four', 'five', 'six'];
/** [1, 1, 2] -> "a 1st, a 2nd and two 3rds" */
export function holdsText(holds) {
    const parts = holds.map((n, i) => {
        const round = ORDINALS[i] || `${i + 1}th`;
        return n > 0 && `${n === 1 ? (i === 7 ? 'an' : 'a') : COUNTS[n] || n} ${round}${n === 1 ? '' : 's'}`;
    }).filter(Boolean);
    return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0] || 'no picks';
}
