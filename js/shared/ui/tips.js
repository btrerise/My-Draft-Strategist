// One-time tips, for both apps (improvements U3c and U2c; the rules are in docs/improvements/onboarding.md): in the page
// itself, under what they're about, so they never cover a button. Each app keeps the ids of the tips it's done with in one
// storage key. A tip never takes the focus, and is read out once, politely. Styles: css/base.css, ONE-TIME TIPS.
// The tips themselves: js/mds/tips.js, js/mls/tips.js.
import { escapeHtml } from '../html.js';

const TAP = '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 11V5a2 2 0 0 1 4 0v5l4.6 1.1A2.2 2.2 0 0 1 19 13.6L18 19a3 3 0 0 1-3 2h-2.6a3 3 0 0 1-2.3-1.1L6 14.9a1.6 1.6 0 0 1 2.4-2.1z"></path></svg>';
const CLOSE = '<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>';

// Tap a player's name for his card: one line, a button itself. Everyone sees it once. The other tips are for new users.
export const NAME_TIP = 'names';
const NAME_TEXT = 'Tap a name for his stats';

// In the list beside the ids: whether this browser was new to the app when tips arrived (or asked for them again), already
// knew it, or turned tips off.
const NEW = 'new', KNOWN = 'known', OFF = 'off';

function read(key) {
    try {
        const ids = JSON.parse(localStorage.getItem(key));
        return Array.isArray(ids) ? ids : [];
    } catch { return []; }
}
function write(key, ids) {
    try { localStorage.setItem(key, JSON.stringify([...ids])); } catch { /* full or blocked: until a reload */ }
}
/** Someone who has just brought their data over from another device isn't new here (js/shared/send/device.js). */
export const knowTips = (key) => write(key, [...read(key).filter(id => id !== NEW && id !== KNOWN), KNOWN]);

const onPage = (el) => !!el && el.getClientRects().length > 0;
const dialogOpen = () => [...document.querySelectorAll('[aria-modal="true"]')].some(onPage);

/**
 * An app's tips. key: its storage key. texts: { id: text }, where **a button's name** is bold.
 * place(spots) shows the open tab's tip: the first of spots ({ id, at, inside, point }) that isn't done with and whose `point`
 * is on the page. It goes right after `at`, or in it as the last thing (inside), with its arrow under `point`. A list
 * that's drawn again takes the tip with it, so call place() after each drawing. One tip a visit to a tab: newVisit()
 * when the tab changes.
 */
export function createTips(key, texts) {
    let ids = null, turn = null, held = null;
    const said = new Set();
    const seen = () => (ids ??= new Set(read(key)));
    const isDone = (id) => seen().has(OFF) || seen().has(id) || (id !== NAME_TIP && !seen().has(NEW));
    const add = (id) => { write(key, new Set([...read(key), ...seen().add(id)])); };
    const hide = () => document.querySelectorAll('.one-tip').forEach(el => el.remove());

    function done(id) {
        if (isDone(id)) return;
        add(id);
        document.querySelectorAll(`.one-tip[data-tip="${id}"]`).forEach(el => el.remove());
    }

    // A tap on the tip's own button, or Escape in it: a keyboard goes on from what the tip was about.
    function close(tip, spot, finish) {
        const focused = tip.contains(document.activeElement);
        finish();
        const next = focused && spot.point;
        if (next) next.focus({ preventScroll: true });
    }

    function draw(spot) {
        const { id, at, inside } = spot;
        const oneLine = id === NAME_TIP;
        const tip = document.createElement(oneLine ? 'button' : 'div');
        tip.className = oneLine ? 'one-tip' : 'one-tip one-tip-box';
        tip.dataset.tip = id;
        const arrow = '<span class="one-tip-arrow" aria-hidden="true"></span>';
        if (oneLine) {
            tip.type = 'button';
            tip.innerHTML = `${arrow}${TAP}<span>${NAME_TEXT}</span>${CLOSE}<span class="sr-only">Hide this tip</span>`;
        } else {
            tip.setAttribute('role', 'group');
            tip.setAttribute('aria-label', 'Tip');
            tip.innerHTML = `${arrow}<p>${escapeHtml(texts[id]).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')}</p>
                <div class="one-tip-acts"><button type="button" data-tip-act="done">Got it</button><button type="button" data-tip-act="off">Turn off tips</button></div>`;
        }
        tip.addEventListener('click', (e) => {
            e.stopPropagation(); // the card or row it's in has taps of its own
            const act = oneLine ? 'done' : e.target.closest('[data-tip-act]')?.dataset.tipAct;
            if (act) close(tip, spot, act === 'off' ? () => { add(OFF); hide(); } : () => done(id));
        });
        tip.addEventListener('keydown', (e) => {
            if (e.key !== 'Escape') return;
            e.stopPropagation();
            close(tip, spot, () => done(id));
        });
        // Which of its buttons has the focus, for a redraw. A redraw can fire focusout too, but takes the tip off the page.
        tip.addEventListener('focusin', (e) => { held = e.target.dataset.tipAct || 'tip'; });
        tip.addEventListener('focusout', () => queueMicrotask(() => { if (tip.isConnected && !tip.contains(document.activeElement)) held = null; }));
        if (inside) at.append(tip); else at.after(tip);
        if (!oneLine) aim(tip, spot);
        return tip;
    }

    // Under what it points at, as far as the edges of `at` let it.
    function aim(tip, { at, point }) {
        const css = getComputedStyle(at), edge = at.getBoundingClientRect(), to = point.getBoundingClientRect();
        const left = edge.left + parseFloat(css.paddingLeft), right = edge.right - parseFloat(css.paddingRight);
        tip.style.marginLeft = '0px';
        tip.style.maxWidth = `${Math.min(440, right - left)}px`;
        const box = tip.getBoundingClientRect();
        const middle = to.left + to.width / 2;
        const x = Math.max(left, Math.min(right - box.width, middle - box.width / 2));
        tip.style.marginLeft = `${x - box.left}px`;
        tip.querySelector('.one-tip-arrow').style.left = `${Math.max(12, Math.min(box.width - 24, middle - x - 6))}px`;
    }

    function say(id) {
        if (said.has(id)) return;
        said.add(id);
        const live = document.createElement('div');
        live.className = 'sr-only';
        live.setAttribute('role', 'status');
        document.body.append(live);
        const text = id === NAME_TIP ? NAME_TEXT : texts[id].replaceAll('**', '');
        setTimeout(() => { live.textContent = `Tip: ${text}`; }, 500); // a region has to exist before its text to be read
        setTimeout(() => live.remove(), 5000);
    }

    let shown = null;
    window.addEventListener('resize', () => { if (shown?.tip.isConnected && shown.spot.point?.isConnected) aim(shown.tip, shown.spot); });

    function place(spots) {
        const focus = held;
        hide();
        held = null;
        const ready = spots.filter(s => !isDone(s.id) && s.at && onPage(s.point));
        // One that's out stays out as its list is drawn again; a new one waits while a dialog or a sheet is open.
        const spot = turn ? ready.find(s => s.id === turn) : !dialogOpen() && ready[0];
        if (!spot) return;
        turn = spot.id;
        shown = { spot, tip: draw(spot) };
        if (focus && (!document.activeElement || document.activeElement === document.body)) {
            (shown.tip.querySelector(`[data-tip-act="${focus}"]`) || shown.tip).focus({ preventScroll: true });
        }
        if (spot.id === NAME_TIP) shown = null;
        say(spot.id);
    }

    return {
        place, done,
        newVisit() { turn = null; hide(); },
        /** Once, as the app starts, before anything new is saved. knowsApp: it already has leagues, rankings or a draft. */
        start(knowsApp) { if (!seen().has(NEW) && !seen().has(KNOWN)) add(knowsApp ? KNOWN : NEW); },
        /** Settings' "Show tips again": all of them, for everyone. */
        again() { ids = new Set([NEW]); write(key, ids); said.clear(); turn = null; },
    };
}
