// One-time tips, for both apps (improvements U3c; the write-up is docs/improvements/onboarding.md, and U2c's tips can use
// it): a small line in the page itself, under what it's about, so it never covers a button. It's a button: a tap on it, or
// doing what it says, puts it away for good. Each app keeps the ids of the tips it's done with in one storage key.
// It never takes the focus, and is read out once, politely. Styles: css/base.css, ONE-TIME TIPS.
import { escapeHtml } from '../html.js';

const TAP = '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 11V5a2 2 0 0 1 4 0v5l4.6 1.1A2.2 2.2 0 0 1 19 13.6L18 19a3 3 0 0 1-3 2h-2.6a3 3 0 0 1-2.3-1.1L6 14.9a1.6 1.6 0 0 1 2.4-2.1z"></path></svg>';
const CLOSE = '<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>';

export const NAME_TIP = 'names'; // tap a player's name for his card

function readSeen(key) {
    try {
        const ids = JSON.parse(localStorage.getItem(key));
        return Array.isArray(ids) ? ids : [];
    } catch (e) { return []; }
}

/**
 * One tip. key: the app's storage key (KEYS.mds.tipsSeen, KEYS.mls.tipsSeen).
 * place(el) puts it right after el, unless it's done with or el is missing. A list that's drawn again takes the tip with
 * it, so call place() after each drawing. hide() takes it off for now, done() for good.
 */
export function oneTimeTip({ id, key, text }) {
    let seen = null, said = false;
    const isDone = () => (seen ??= readSeen(key).includes(id));
    const hide = () => document.querySelectorAll(`.one-tip[data-tip="${id}"]`).forEach(el => el.remove());
    const done = () => {
        if (isDone()) return;
        seen = true;
        hide();
        try { localStorage.setItem(key, JSON.stringify([...readSeen(key), id])); } catch (e) { /* full or blocked: gone until a reload */ }
    };
    const place = (el) => {
        hide();
        if (isDone() || !el) return;
        const tip = document.createElement('button');
        tip.type = 'button';
        tip.className = 'one-tip';
        tip.dataset.tip = id;
        tip.innerHTML = `<span class="one-tip-arrow" aria-hidden="true"></span>${TAP}<span>${escapeHtml(text)}</span>${CLOSE}<span class="sr-only">Hide this tip</span>`;
        tip.addEventListener('click', (e) => {
            e.stopPropagation();
            const next = document.activeElement === tip && el.querySelector('button, a[href], [tabindex="0"]');
            done();
            if (next) next.focus({ preventScroll: true });
        });
        el.after(tip);
        if (said || !tip.getClientRects().length) return; // not while its tab is hidden
        said = true;
        const live = document.createElement('div');
        live.className = 'sr-only';
        live.setAttribute('role', 'status');
        document.body.append(live);
        setTimeout(() => { live.textContent = `Tip: ${text}`; }, 500); // a region has to exist before its text to be read
        setTimeout(() => live.remove(), 5000);
    };
    return { place, hide, done };
}
