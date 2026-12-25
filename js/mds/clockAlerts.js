// "You're on the clock" (improvements N4): during Live Sync, an alert a few picks before yours and another at yours, once
// each, when you aren't looking at the page (Benton's choice: the Tracker already says how close you are). Off until
// turned on, in Settings or with "Alert me" on the Tracker. The rules and words are clockAlertRules.js, the alert itself is
// js/shared/ui/notify.js. sleeperSync.js calls checkClock after each check, and keeps checking while the page is hidden if
// hiddenEvery() says so.
import { KEYS } from '../shared/storage/keys.js';
import { saveSetting } from './save.js';
import { State, getActiveDraft } from './state.js';
import { showTab } from './main.js'; // not ui.js: tracker.js loads this file before State exists (main.js says why)
import { clearAlert, isLooking, notify, notifyNow, notifyPermission, permissionNote, requestNotifyPermission } from '../shared/ui/notify.js';
import { alertText, clockLeft, dueAlert, hasClock, hiddenCheckEvery, normalizeSettings, watchText } from './clockAlertRules.js';

let settings = null;
function settingsNow() {
    if (!settings) {
        try { settings = normalizeSettings(JSON.parse(localStorage.getItem(KEYS.mds.clockAlerts))); }
        catch (e) { settings = normalizeSettings(null); }
    }
    return settings;
}
function save(change) {
    settings = normalizeSettings({ ...settingsNow(), ...change }); // for this visit, even if it can't be saved
    saveSetting(KEYS.mds.clockAlerts, JSON.stringify(settings));
}

// --- THE CHECK ---
const TAG = 'mds-on-the-clock';
const APP_ICON = '/images/mds-app-icon-512.png';
const looks = () => ({
    tag: TAG, url: '/', icon: APP_ICON,
    action: document.getElementById('trackerTab').classList.contains('active') ? null : { label: 'Open the Tracker', run: () => showTab('tracker') },
    link: { label: 'Alert settings', run: () => showTab('settings').then(() => document.querySelector('.clock-alerts')?.scrollIntoView({ block: 'center' })) },
});
const given = new Set(); // the picks you've been told of, or saw for yourself
let showing = null;      // the key of the alert that's up
let clock = {};          // { draftId, timer }: that draft's seconds a pick
let awaitingStart = false;

/** How often to check while the page is hidden, in ms; 0 for not at all. */
export const hiddenEvery = () => (settingsNow().on && hasClock(getActiveDraft()) ? hiddenCheckEvery(clock.draftId === State.activeDraftId ? clock.timer : undefined) : 0);

/** Whether an alert waits only for the draft to start or go on, so its status is worth asking for more often. */
export const isAwaitingStart = () => awaitingStart;

/** Takes down an alert whose moment has passed. */
export async function clearClockAlert() {
    if (!showing) return;
    showing = null;
    await clearAlert(TAG);
}

function topOfQueue(draft) {
    const taken = new Set(draft.draftedPlayers);
    const id = (draft.queue || []).find(q => !taken.has(q));
    return State.players.find(p => p.id === id)?.name || null;
}

/**
 * After each Live Sync check. draft: as just saved. dInfo: Sleeper's, up to a minute old. askAgain: fetches a fresh one, for
 * the time left on the clock.
 */
export async function checkClock(draft, dInfo, askAgain) {
    const timer = dInfo.settings?.pick_timer;
    clock = { draftId: draft.draftId, timer };
    const { on, ahead } = settingsNow();
    const due = on ? dueAlert(draft, dInfo.status, { ahead }) : null;
    awaitingStart = on && !due && dInfo.status !== 'drafting' && !!dueAlert(draft, 'drafting', { ahead });
    let cleared = null;
    if (showing && due?.key !== showing) {
        given.delete(showing); // paused, or a pick was undone: told again if it comes back
        cleared = clearClockAlert();
    }
    if (!due || given.has(due.key)) return;
    given.add(due.key);
    if (isLooking()) return;
    let left = null;
    if (due.kind === 'now' && timer > 0) {
        const fresh = await askAgain().catch(() => null);
        if (fresh?.status === 'paused') { given.delete(due.key); return; } // told when it goes on
        left = clockLeft(fresh, notifyNow());
    }
    await cleared; // it has the same tag, so closing it late would close the new one
    // Meanwhile: you came back, stopped Live Sync, or the pick was made.
    if (!State.autoSyncTimer || isLooking() || dueAlert(getActiveDraft(), 'drafting', settingsNow())?.key !== due.key) return;
    showing = due.key;
    await notify({ ...alertText(due, { name: draft.name, queued: topOfQueue(draft), left }), ...looks() });
}

// --- THE SWITCH, AND "ALERT ME" ---
/** Settings' part, and the Tracker's button. Drawn again with the board, and when Live Sync goes on or off. */
export function renderClockAlerts() {
    const { on, ahead } = settingsNow();
    const live = !!State.autoSyncTimer;
    const button = document.getElementById('alertMe');
    if (button) {
        button.setAttribute('aria-pressed', String(on && live));
        button.querySelector('span').textContent = on && live ? 'Alerts on' : 'Alert me';
    }
    const toggle = document.getElementById('clockAlertsToggle');
    if (!toggle) return;
    toggle.checked = on;
    document.getElementById('clockAlertsOptions').hidden = !on;
    document.getElementById('clockAlertsAhead').value = String(ahead);
    const say = (id, text) => {
        const el = document.getElementById(id);
        if (el.textContent !== text) el.textContent = text;
        el.hidden = !text;
    };
    say('clockAlertsNow', on ? watchText(getActiveDraft(), live) : '');
    say('clockAlertsStatus', on ? permissionNote(notifyPermission()) : '');
}

/** Turning it on asks for permission, so call it from a tap. The alert works either way (notify.js). */
export async function setClockAlerts(on) {
    save({ on });
    if (!on) clearClockAlert();
    renderClockAlerts();
    if (on) await requestNotifyPermission();
    renderClockAlerts();
}

export function setClockAlertsAhead(value) {
    save({ ahead: Number(value) });
    renderClockAlerts();
}

const TEST_DELAY_MS = 5000;
let testTimer = null;
/** A sample in 5 seconds, by the same path as a real one. */
export function sendTestClockAlert() {
    const status = document.getElementById('clockAlertsTestStatus');
    status.textContent = 'A test alert arrives in 5 seconds. Switch to another tab to see it as you would during a draft.';
    clearTimeout(testTimer);
    testTimer = setTimeout(() => {
        status.textContent = '';
        notify({ ...looks(), tag: `${TAG}-test`, title: "Test: you're on the clock (2.07)", label: 'On the clock',
            lines: ['Example League: about 40 seconds left', 'This is a test. Real alerts name your own draft.'] });
    }, TEST_DELAY_MS);
}
