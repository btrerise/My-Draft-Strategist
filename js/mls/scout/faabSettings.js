// --- SUGGESTED FAAB BIDS: ON OR OFF, CONSERVATIVE OR AGGRESSIVE (improvements S35, round 6) ---
// The owner's call: the bids add text some will see as clutter, so they're off until turned on (Dashboard, Advanced
// Settings, "FAAB Bids"), and then Conservative (round 5's A: the cheapest bid likely to win) unless Aggressive is picked
// (B: for a player who'd start for you or fill an empty spot, the top end is raised to what winners paid when others
// bid). While off, no bid, no "Bid …" placeholder and no history requests. The group shows only when there's a FAAB
// league. One toast, once, offers to turn them on after Auto-Find or Check a List finds a player on waivers in a FAAB
// league. Stored in KEYS.mls.faabSettings (so Backup / Restore and Factory Reset have it).
// The Settings page (S45) holds the group; the toast says "…in Settings." (HINT_TEXT).
import { KEYS } from '../../shared/storage/keys.js';
import { saveSetting } from '../save.js';
import { showToast } from '../../shared/ui/toast.js';

const DEFAULTS = { on: false, style: 'conservative', hintShown: false };
export const FAAB_STYLES = ['conservative', 'aggressive'];
// S45: the Settings page (it was Advanced Settings on the Dashboard).
export const HINT_TEXT = 'Need help with FAAB bids? Turn on bid suggestions in Settings.';

export function faabSettings() {
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(KEYS.mls.faabSettings) || 'null'); } catch (e) { saved = null; }
    const s = { ...DEFAULTS, ...(saved && typeof saved === 'object' ? saved : {}) };
    if (!FAAB_STYLES.includes(s.style)) s.style = DEFAULTS.style;
    s.on = s.on === true;
    return s;
}

function save(s, opts = { lost: "that setting wasn't saved." }) {
    saveSetting(KEYS.mls.faabSettings, JSON.stringify(s), opts);
}

export const faabBidsOn = () => faabSettings().on;
export const faabStyle = () => faabSettings().style;

export function setFaabBidsOn(on) {
    save({ ...faabSettings(), on: !!on });
    applyFaabSettingsToUI();
}

export function setFaabStyle(style) {
    if (!FAAB_STYLES.includes(style)) return;
    save({ ...faabSettings(), style });
    applyFaabSettingsToUI();
}

// The Settings page's FAAB Bids group: always shown, greyed out without a FAAB league (hasFaab); the switch, and the style choice
// (only while on).
export function applyFaabSettingsToUI(hasFaab) {
    const s = faabSettings();
    const group = document.getElementById('faabSettingsGroup');
    // Always on the page (S45, owner: someone exploring should see it), greyed out and off-limits without a FAAB league.
    if (group && typeof hasFaab === 'boolean') {
        group.classList.toggle('is-unavailable', !hasFaab);
        const note = document.getElementById('faabUnavailableNote');
        if (note) note.hidden = hasFaab;
        const sw = document.getElementById('faabBidsToggle');
        if (sw) sw.disabled = !hasFaab;
        group.querySelectorAll('#faabStyleOptions button').forEach(b => { b.disabled = !hasFaab; });
    }
    const toggle = document.getElementById('faabBidsToggle');
    if (toggle) toggle.checked = s.on;
    const options = document.getElementById('faabStyleOptions');
    if (options) options.hidden = !s.on;
    document.querySelectorAll('#faabStyleOptions [data-style]').forEach(b => {
        const active = b.dataset.style === s.style;
        b.classList.toggle('active', active);
        b.setAttribute('aria-pressed', String(active));
    });
}

// The line under the switch while it's on (round 7): turning it on often changes little on the Dashboard (its bids are
// only on upgrades on waivers; on a real Saturday, 1 in 15 FAAB leagues), so it says how many it shows and where the rest
// are. shown: bids on the Dashboard now; loading: a league's history is still loading; failed / total: FAAB leagues whose
// history couldn't be read from Sleeper (round 8: it used to blame "no winning bid yet").
export function updateFaabStatus({ shown = 0, loading = false, failed = 0, total = 0 } = {}) {
    const el = document.getElementById('faabBidsStatus');
    if (!el) return;
    const rest = 'Auto-Find and Check a List show one for every player on waivers.';
    const failedText = failed > 0 && failed >= total ? 'Couldn\'t read your leagues\' bids from Sleeper; they\'ll load on your next visit.'
        : failed > 0 ? `Couldn't read ${failed} ${failed === 1 ? 'league\'s' : 'leagues\''} bids from Sleeper; they'll load on your next visit.` : '';
    el.textContent = failedText && failed >= total ? failedText
        : loading ? `Loading your leagues' bids… ${rest}`
        : shown > 0 ? `${shown} ${shown === 1 ? 'bid' : 'bids'} on the Dashboard now (upgrades on waivers only). ${rest}`
        : `No bids on the Dashboard now: they show only on upgrades on waivers, once a league has a winning bid. ${rest}`;
    if (failedText && failed < total && !loading) el.textContent += ` ${failedText}`;
}

// After Auto-Find or Check a List, once ever: when bids are off and the scan shows a player on waivers in a FAAB league.
// onEnable runs after "Turn on" (the caller re-runs its scan, so the bids appear).
export function maybeShowFaabHint({ faabLeague, anyWaivers, onEnable }) {
    const s = faabSettings();
    if (s.on || s.hintShown || !faabLeague || !anyWaivers) return false;
    save({ ...s, hintShown: true }, { silent: true });
    showToast(HINT_TEXT, { action: { label: 'Turn on', onClick: () => { setFaabBidsOn(true); if (onEnable) onEnable(); } } });
    return true;
}
