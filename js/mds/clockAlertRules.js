// When to alert you in a live draft, and what it says (improvements N4). Pure, for tests/unit/clockAlertRules.test.mjs;
// clockAlerts.js runs it.
import { isAuction } from './auction.js';
import { isDraftOver, isSleeperDraft } from './cardFacts.js';
import { myNextPicks } from './stillThere.js';

export const MOST_AHEAD = 3;

/** { on, ahead }: ahead is how many picks before yours the early alert comes, 0 for none. */
export function normalizeSettings(raw) {
    const ahead = raw?.ahead;
    return { on: raw?.on === true, ahead: Number.isInteger(ahead) && ahead >= 0 && ahead <= MOST_AHEAD ? ahead : 2 };
}

/** Whether a draft has a pick order to follow: a Sleeper draft that isn't an auction or over. */
export const hasClock = (draft) => !!draft && isSleeperDraft(draft) && draft.username !== 'Manual' && !isAuction(draft) && !isDraftOver(draft);

/**
 * How often to check while the page is hidden. In a slow draft (10 minutes or more a pick, or no clock at all) once a
 * minute is soon enough, and a page left open for days asks Sleeper for far less.
 */
export const hiddenCheckEvery = (pickTimer) => (pickTimer === 0 || pickTimer >= 600 ? 60000 : 3000);

/** Your picks to come, by Sleeper's picks alone: players you marked before the first one aren't picks. */
const picksToCome = (draft) => myNextPicks(draft.rawDraftPicks?.length ? draft : { ...draft, draftedPlayers: [] });

/**
 * The alert this moment calls for, or null: { kind: 'near' or 'now', key, next }. key names the pick, so each is given once.
 * status: Sleeper's. A draft that hasn't started has pick 1 "on the clock" too, and a paused one isn't waiting for you.
 */
export function dueAlert(draft, status, { ahead }) {
    if (!hasClock(draft)) return null;
    // Sleeper's status is up to a minute old, so picks say sooner that the draft has started.
    if (status !== 'drafting' && !(status === 'pre_draft' && draft.rawDraftPicks?.length)) return null;
    const next = picksToCome(draft);
    if (!next) return null;
    const [{ pick, in: away }] = next.picks;
    const kind = away === 0 ? 'now' : away <= ahead ? 'near' : null;
    return kind && { kind, key: `${draft.draftId}|${pick}|${kind}`, next };
}

/**
 * How long you have left, in ms, by Sleeper's draft; null when it can't be told. An overnight pause stops the clock, so a
 * draft with one has none.
 */
export function clockLeft(dInfo, now) {
    const timer = dInfo?.settings?.pick_timer * 1000;
    const since = dInfo?.last_picked || dInfo?.start_time;
    if (!(timer > 0) || !since || dInfo.settings.autopause_enabled) return null;
    const left = timer - (now - since);
    return left > 0 && left <= timer ? left : null;
}

/** "about 40 seconds left" */
export function leftText(ms) {
    const [n, unit] = ms < 90e3 ? [Math.max(10, Math.floor(ms / 10e3) * 10), 'second'] : ms < 90 * 60e3 ? [Math.floor(ms / 60e3), 'minute'] : [Math.floor(ms / 3600e3), 'hour'];
    return `about ${n} ${unit}${n === 1 ? '' : 's'} left`;
}

/** The alert's words. queued: the name of the first player in your queue who's still there. left: clockLeft's. */
export function alertText({ kind, next }, { name, queued = null, left = null }) {
    const [{ pick, in: away }] = next.picks;
    const title = kind === 'now' ? `You're on the clock (${pick})` : away === 1 ? `You're next (${pick})` : `${away} picks until yours (${pick})`;
    const lines = [kind === 'now' ? `${name}${left === null ? '' : `: ${leftText(left)}`}` : `${name}: ${next.clock} is on the clock`];
    if (queued) lines.push(`Top of your queue: ${queued}`);
    return { title, lines, label: kind === 'now' ? 'On the clock' : away === 1 ? "You're next" : `${away} picks away` };
}

/** The line under the switch in Settings: what the alerts are doing now. */
export function watchText(draft, live) {
    if (!draft || !isSleeperDraft(draft) || draft.username === 'Manual') return 'Open a Sleeper draft to get alerts. Drafts you track by hand don\'t have them.';
    if (isAuction(draft)) return "Auctions don't have alerts: there's no pick order to follow.";
    if (isDraftOver(draft)) return `${draft.name} is complete.`;
    if (!live) return `Turn on Live Sync when ${draft.name} starts. Alerts need it.`;
    const next = picksToCome(draft);
    if (!next) return draft.mySlot ? `You have no picks left in ${draft.name}.` : `Watching ${draft.name}. Sleeper hasn't said which pick is yours yet.`;
    const [{ pick, in: away }] = next.picks;
    return `Watching ${draft.name}. Your next pick is ${pick}, ${away === 0 ? 'on the clock' : away === 1 ? 'next up' : `in ${away} picks`}.`;
}
