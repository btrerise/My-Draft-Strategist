// What on a lineup needs you before kickoff (improvements S11). One rule for the Lineup tab's "This lineup needs
// you" box (gameInfo.js) and the Dashboard's league cards (js/mls/render/dashboard.js and leagueCards.js), so the two can't
// disagree. Pure: no State, no DOM, so tests/unit/lineupIssues.test.mjs runs it in Node. gameInfo.js's
// getLineupIssues supplies the State-backed parts (statuses, kickoffs, byes, locks, the league's IR rules).
import { SLOT_POSITIONS, slotDisplayName } from '../constants.js';
import { pickForSlot } from './flexChoice.js';
import { crunchGroups } from './byeCrunch.js';

const slotTypeOf = (slot) => String(slot || '').replace(/[0-9]/g, '');
const accepts = (slotType, pos) => !!(SLOT_POSITIONS[slotType] && SLOT_POSITIONS[slotType].includes(pos));

// The Scout tab's Top Available position chip that finds a player for a slot type: strict slots their own
// position, the RB/WR/TE flex slots FLEX, SFLEX (QB too) All.
const FIND_CHIP = { FLEX: 'FLEX', WRTE: 'FLEX', WRRB: 'FLEX', SFLEX: 'ALL' };
export const findChipFor = (slotType) => FIND_CHIP[slotType] || slotType;

// "A", "A and B", "A, B and C" (or "or").
export function joinAnd(items, word = 'and') {
    if (items.length <= 1) return items.join('');
    return `${items.slice(0, -1).join(', ')} ${word} ${items[items.length - 1]}`;
}

// May a player with this short status sit in this league's IR slot? NFL Injured Reserve always; Out, Doubtful,
// Suspended, DNR, COVID and NA only where the league allows them (Sleeper's reserve_allow_* settings, recorded
// at sync as irRules.allow). PUP and NFI: unknown (null), since it isn't clear which setting covers them, so the
// box neither suggests moving them to IR nor says they must come out. Healthy and Questionable: no.
export function irEligible(inj, irRules) {
    if (!irRules) return null;
    if (inj === 'IR') return true;
    if (inj === 'PUP' || inj === 'NFI') return null;
    if (!inj || inj === 'Q') return false;
    return irRules.allow ? irRules.allow[inj] === true : null;
}

// starters: a lineup's [{ slot, player }] (player null for an empty slot); bench: its bench players. ctx:
//   bestBall      true for a Best Ball league: nobody sets a lineup there, so nothing is listed.
//   outStatuses   short injury statuses that count as unlikely to play (SIM_EXCLUDE_STATUSES).
//   kickedOff(p)  true once his game has started: nothing left to change, so he's left out.
//   onBye(p)      true when his team is on bye this week.
//   kickoffMs(p)  his game's kickoff in ms, or NaN when unknown (for the urgency).
//   dontStart(p)  true for a bench player you marked Don't start: never the stand-in in a swap (optional).
//   kept(p)       true when you locked him in (a lock, or a swap, which locks): your call, so he's shown muted.
//   irRules       the league's IR slot ({ slots, allow }, from Sleeper) or null (manual leagues, old syncs).
//   rosterSize    starting + bench spots (Sleeper's roster_positions), or null.
//   unmatched     names on a manual league's roster Sleeper doesn't know, so their injuries aren't checked.
//   projOf(p)     Sleeper's projection for him this week, or null (the slot rule's tiebreak between positions).
//   autoSubs      true in a league with Sleeper's auto-subs on (improvements F32; optional).
//   hasAutoSub(p) true when you named his auto-sub in the app this week (optional).
// Returns:
//   injured, bye   starters (not kept), in lineup order; one injured isn't also listed on bye.
//   kept           [{ player, what }]: injured or bye starters you locked in ("is Doubtful", "is on bye").
//   irSlot         healthy-enough starters still in your Sleeper IR slot: activate them. One who's injured is
//                  listed as injured only (owner's decision, S11 round 3).
//   irStuck        bench players in your IR slot who aren't eligible there any more (healthy, Questionable, or a
//                  status this league's IR doesn't take): Sleeper blocks adds and drops until they come out.
//   moveToIr       bench players whose status this league's IR takes, while an IR slot is open: room to free.
//   irSlotsOpen    open IR slots (0 when unknown).
//   rosterFull     no open active spot, so an activation needs a drop first (false when unknown).
//   empty          slot types ('TE', 'FLEX'...) of empty starting slots.
//   swaps          [{ out, in }]: for an injured or bye starter, the healthy bench player the optimizer would put in
//                  his slot (pickForSlot; owner's choice: suggest, don't decide). Each bench player once.
//   noSwap         [{ player, slotType }]: injured or bye starters nobody on the bench can replace.
//   firstKickoffMs the earliest kickoff among the injured and IR-slot starters (NaN when none is known).
//   autoSubTips    with ctx.autoSubs: starters still to play who may sit, Questionable or an injured one you kept in,
//                  with no auto-sub named in the app: a note to set one in Sleeper (improvements F32).
export function lineupIssues(starters, ctx, bench = []) {
    const issues = { injured: [], bye: [], kept: [], irSlot: [], irStuck: [], moveToIr: [], irSlotsOpen: 0, rosterFull: false,
        empty: [], swaps: [], noSwap: [], firstKickoffMs: NaN, autoSubTips: [] };
    if (!starters || ctx.bestBall) return issues;
    const outOf = (p) => ctx.outStatuses.includes(p.inj);
    const kept = (p) => !!(ctx.kept && ctx.kept(p));
    const canStepIn = (q) => q && !q.isTaxi && !q.isReserve && !outOf(q) && !ctx.onBye(q) && !ctx.kickedOff(q) && !(ctx.dontStart && ctx.dontStart(q));
    const used = new Set();
    const noteKickoff = (p) => {
        const ms = ctx.kickoffMs ? ctx.kickoffMs(p) : NaN;
        if (Number.isFinite(ms) && !(issues.firstKickoffMs <= ms)) issues.firstKickoffMs = ms;
    };
    // Who the optimizer would put in that slot from the healthy bench: pickForSlot (lineup/flexChoice.js; owner's
    // choice, S12 round 3: the suggestion follows the same rule as the lineup, projections included). Before, it took
    // his own position first, then the best FLEX rank.
    const rank = (v) => (Number.isFinite(v) ? v : 999);
    const replacementFor = (p, slotType) => {
        const pool = (bench || []).filter(q => canStepIn(q) && !used.has(q.id) && accepts(slotType, q.pos))
            .map(q => ({ ...q, posRank: rank(q.posRank), flexRank: rank(q.flexRank), ref: q }));
        const best = pickForSlot(slotType, pool, (q) => (ctx.projOf ? ctx.projOf(q.ref) : null));
        return best ? best.ref : null;
    };
    const swapOrPickup = (p, slotType) => {
        const q = replacementFor(p, slotType);
        if (q) { used.add(q.id); issues.swaps.push({ out: p, in: q }); }
        else issues.noSwap.push({ player: p, slotType });
    };

    starters.forEach(s => {
        if (!s) return;
        const p = s.player;
        const slotType = slotTypeOf(s.slot);
        if (!p) {
            if (slotType) issues.empty.push(slotType);
            return;
        }
        if (ctx.kickedOff(p)) return;
        if (outOf(p) || ctx.onBye(p)) {
            if (kept(p)) { issues.kept.push({ player: p, what: outOf(p) ? statusPhrase(p.inj) : 'is on bye' }); return; }
            if (outOf(p)) { issues.injured.push(p); noteKickoff(p); } else issues.bye.push(p);
            swapOrPickup(p, slotType);
        } else if (p.isReserve) {
            issues.irSlot.push(p);
            noteKickoff(p);
        }
    });

    // The IR slot itself, where the league's rules are known (Sleeper leagues synced since round 4).
    const roster = ctx.roster || [];
    if (ctx.irRules) {
        const starting = new Set(starters.filter(s => s && s.player).map(s => s.player.id));
        const inReserve = roster.filter(p => p.isReserve);
        issues.irSlotsOpen = Math.max(0, (ctx.irRules.slots || 0) - inReserve.length);
        inReserve.forEach(p => {
            if (!starting.has(p.id) && !ctx.kickedOff(p) && irEligible(p.inj, ctx.irRules) === false) issues.irStuck.push(p);
        });
        if (issues.irSlotsOpen > 0) {
            roster.forEach(p => {
                if (p.isReserve || p.isTaxi || starting.has(p.id) || ctx.kickedOff(p)) return;
                if (irEligible(p.inj, ctx.irRules) === true) issues.moveToIr.push(p);
            });
        }
    }
    // A reminder before kickoff (improvements F32): Sleeper swaps in an auto-sub only if you set one there.
    if (ctx.autoSubs) {
        issues.autoSubTips = starters.map(s => s && s.player).filter(p => p && !p.isReserve && !ctx.kickedOff(p)
            && (p.inj === 'Q' || (kept(p) && outOf(p))) && !(ctx.hasAutoSub && ctx.hasAutoSub(p)));
    }
    issues.unmatched = ctx.unmatched || [];
    // Players you locked in whose game started while they were on your Sleeper bench (improvements F7): the lineup
    // benches them, since Sleeper won't let them in now, and says so in a note.
    issues.lockEnded = ctx.lockEnded ? roster.filter(p => ctx.lockEnded(p)) : [];
    if (Number.isFinite(ctx.rosterSize) && ctx.rosterSize > 0) {
        issues.rosterFull = roster.filter(p => !p.isReserve && !p.isTaxi).length >= ctx.rosterSize;
    }
    return issues;
}

export const swapFor = (issues, p) => (issues.swaps.find(x => x.out === p) || {}).in || null;

// The short statuses, spelled out for a sentence ("Josh Allen is Doubtful"), on both the Lineup tab and the
// Dashboard (owner's choice, S11 round 4; the Lineup tab used to say "is D").
const STATUS_PHRASES = {
    D: 'is Doubtful', OUT: 'is Out', IR: 'is on IR', PUP: 'is on PUP', SUS: 'is suspended',
    NFI: 'is on NFI', DNR: "hasn't reported",
};
export const statusPhrase = (inj) => STATUS_PHRASES[inj] || `is ${inj}`;

// "RB", "RB, WR or TE": who can take a slot, for "no healthy RB on your bench".
const slotWho = (slotType) => joinAnd(SLOT_POSITIONS[slotType] || [slotType], 'or');

// What to do, one item per thing: [{ kind, text, muted?, note?, swap?: { out, in }, find?: chip, rows?: [{ text, find }] }]. kind is for
// the item's color: 'ir' (the IR badge's purple: activations and moves), 'injured' (red), 'bye', 'empty', 'kept'
// (muted), 'crunch' (Bye Crunch, a note). Neither a muted item (a starter you kept) nor a note (an IR move: a tip, not a job before kickoff;
// owner's choice, S11 round 6) counts toward "needs you". text is plain (the caller escapes it: player names are Sleeper's); names use no-break
// spaces, so a phone wraps between words but never inside a name. Order: activations (Sleeper won't start him
// until you do it), injuries, byes, empty slots, IR moves, Bye Crunch, then what you kept.
export function lineupIssueItems(issues) {
    const name = (p) => String((p && p.name) || 'Unknown player').replace(/ /g, ' ');
    const full = issues.rosterFull ? ' (roster full: drop someone first)' : '';
    const items = [];
    issues.irSlot.forEach(p => items.push({ kind: 'ir', text: `Activate ${name(p)} from IR on Sleeper${full}` }));
    issues.irStuck.forEach(p => items.push({ kind: 'ir',
        text: `Activate ${name(p)} from IR: no longer eligible, and it blocks your adds and drops${full}` }));
    const startOrPickup = (p, what) => {
        const q = swapFor(issues, p);
        if (q) return { text: `${name(p)} ${what}: start ${name(q)} instead?`, swap: { out: p, in: q } };
        const miss = issues.noSwap.find(x => x.player === p);
        const slotType = miss ? miss.slotType : p.pos;
        return { text: `${name(p)} ${what}: no healthy ${slotWho(slotType)} on your bench`, find: findChipFor(slotType) };
    };
    issues.injured.forEach(p => items.push({ kind: 'injured', ...startOrPickup(p, statusPhrase(p.inj)) }));
    issues.bye.forEach(p => items.push({ kind: 'bye', ...startOrPickup(p, 'is on bye') }));
    // Counted per slot type, in lineup order: "TE slot is empty", "2 FLEX slots are empty".
    const counts = new Map();
    issues.empty.forEach(t => counts.set(t, (counts.get(t) || 0) + 1));
    counts.forEach((n, t) => items.push({ kind: 'empty', find: findChipFor(t),
        text: `${n > 1 ? `${n} ` : ''}${slotDisplayName(t)} ${n > 1 ? 'slots are' : 'slot is'} empty` }));
    const more = issues.moveToIr.length > issues.irSlotsOpen
        ? ` (${issues.irSlotsOpen} IR slot${issues.irSlotsOpen === 1 ? '' : 's'} open)` : '';
    issues.moveToIr.forEach(p => items.push({ kind: 'ir', note: true, text: `Move ${name(p)} to IR to free a spot${more}` }));
    // Bye Crunch (improvements S52): a coming week when byes leave a slot you can't fill. A note, not a job before
    // kickoff (owner's choice). One item per week (round 4): its heading in text, and a row per slot with its own Find
    // chip. issues.crunch is byeCrunch's entries (byeCrunch.js), added by gameInfo.js's getLineupIssues.
    crunchGroups(issues.crunch || [], slotDisplayName).forEach(g => items.push({ kind: 'crunch', note: true, week: g.week,
        text: g.text, rows: g.rows.map(r => ({ ...r, find: findChipFor(r.slotType) })) }));
    // A note, not a job (F32): he may play, so it's insurance.
    (issues.autoSubTips || []).forEach(p => items.push({ kind: 'autosub', note: true,
        text: `${name(p)} ${p.inj === 'Q' ? 'is Questionable' : statusPhrase(p.inj)}: set an auto-sub for him in Sleeper in case he sits` }));
    issues.kept.forEach(k => items.push({ kind: 'kept', muted: true, text: `${name(k.player)} ${k.what} (you locked him in)` }));
    // A note, not a job (improvements F7). The lineup reads who started from your last sync, hence the second sentence.
    (issues.lockEnded || []).forEach(p => items.push({ kind: 'kept', muted: true, note: true,
        text: `Your lock on ${name(p)} no longer applies: his game started with him on your Sleeper bench. If that's not your Sleeper lineup, sync again to update.` }));
    // A note, not a job: a manual league's player Sleeper doesn't know (S11 round 7).
    const unmatched = issues.unmatched || [];
    if (unmatched.length) items.push({ kind: 'unmatched', note: true,
        text: `No injury news for ${joinAnd(unmatched.map(n => String(n).replace(/ /g, '\u00a0')))}: ${unmatched.length === 1 ? 'name' : 'names'} not found on Sleeper` });
    return items;
}

// Something to do before kickoff (not only starters you kept, or IR moves).
// How many items count (not a starter you kept, not a note); a league card shows it as "2 to do" (S12).
export const needsYouCount = (items) => items.filter(i => !i.muted && !i.note).length;
export const needsYou = (items) => needsYouCount(items) > 0;

// Whether a league's lineup needs you, and why (improvements F12): the one rule the Dashboard's strip, each league card,
// the Lineup tab's box and the Sync All / Optimize All summaries count from. M10's navigation badge is to count from it too.
//   items     the league's lineupIssueItems (or [] / null).
//   sleeper   its Sleeper changes ({ start, bench, urgent }, getSleeperLineupChanges in gameInfo.js), or null. A player
//             whose game has started is never in them (improvements F7), so a change Sleeper won't allow never counts.
//   bestBall  true for a Best Ball league: nobody sets a lineup there, so it never needs you.
// Returns { needs, fix, set }:
//   fix   how many things to fix before kickoff: the counted items (an injured, bye or IR-slot starter, an empty slot,
//         an IR-slot player who must come out), plus one for an injured or bye player still starting on Sleeper.
//   set   true when the lineup differs from Sleeper otherwise: your rankings now prefer another starter. Counted
//         always, whatever it gains (owner's choice, F12): lock a player to keep him.
//   needs fix > 0 or set. Starters you kept and notes (IR moves, an ended lock, unmatched names) never count.
export function leagueNeeds({ items = [], sleeper = null, bestBall = false } = {}) {
    if (bestBall) return { needs: false, fix: 0, set: false };
    const changed = !!(sleeper && ((sleeper.start || []).length + (sleeper.bench || []).length) > 0);
    const urgent = changed && !!sleeper.urgent;
    const fix = needsYouCount(items || []) + (urgent ? 1 : 0);
    const set = changed && !urgent;
    return { needs: fix > 0 || set, fix, set };
}

// The keys the strip's ✕ remembers for a league (improvements F12): one per kind of need, so a league that gains a
// change to set (or a fix) while hidden brings the strip back.
export const leagueNeedKeys = (leagueId, need) => [need.fix > 0 ? `fix:${leagueId}` : '', need.set ? `set:${leagueId}` : ''].filter(Boolean);

// The kinds after the count, for the strip and the toasts: "1 to fix · 2 to set on Sleeper" (owner's choice (a), F12).
export function needKindsText(fixLeagues, setLeagues) {
    return [fixLeagues > 0 ? `${fixLeagues} to fix` : '', setLeagues > 0 ? `${setLeagues} to set on Sleeper` : ''].filter(Boolean).join(' · ');
}

// Which buttons a league's Dashboard line gets (owner's choice): Open lineup when its Lineup tab can act on it
// (a suggested swap, or a starter to activate), and a Find button per position nobody on the bench can fill.
export const needsLineupButton = (issues) => issues.irSlot.length > 0 || issues.swaps.length > 0;
export const findChips = (items) => [...new Set(items.filter(i => i.find && !i.muted).map(i => i.find))];

// Your lineup against the one on Sleeper (as of the last sync): who to start there and who to bench.
// optimizedIds, sleeperIds: starter id lists. Empty lists both ways means they match.
// frozen(id): true for a player whose game has started (kickoffFreeze, lineup/gameInfo.js). Sleeper won't let you
// move him, so he's never a change, on either side (improvements F7).
export function sleeperLineupChanges(optimizedIds, sleeperIds, frozen = () => false) {
    const opt = new Set(optimizedIds), slp = new Set(sleeperIds);
    return { start: [...opt].filter(id => !slp.has(id) && !frozen(id)), bench: [...slp].filter(id => !opt.has(id) && !frozen(id)) };
}
