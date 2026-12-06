// The "Processing…" and "Uploaded successfully" status lines, shared in refactor chunk 8B, and Material's loading
// indicator and progress bar (improvements M3).
// showStatusFeedback is from js/mls/helpers.js. SPINNER_SVG and setProcessingStatus are Lineup Strategist's
// UPLOAD_SPINNER_SVG and setUploadStatus (js/mls/rankings/uploadPreview.js), with setUploadStatus taking
// the element instead of finding it by a `${type}ProcessingStatus` id. Styles: .upload-processing and
// .success-feedback in css/base.css. Pure: no load-time side effects.
import { escapeHtml } from '../html.js';

// Shows a role="status" feedback line that sits at display:none until now. Some screen
// readers skip a live region that is revealed with its text already in it, so the box is
// shown empty and the text goes in a beat later -- a content change, which they do announce.
// `text` overrides the message; omitted, the element's current message is reused.
export function showStatusFeedback(el, text, hideAfterMs) {
    if (!el) return;
    const msg = text ?? el._feedbackText ?? el.textContent;
    el._feedbackText = msg;
    clearTimeout(el._feedbackShowT);
    clearTimeout(el._feedbackHideT);
    el.textContent = '';
    el.style.display = 'block';
    el._feedbackShowT = setTimeout(() => { el.textContent = msg; }, 100);
    el._feedbackHideT = setTimeout(() => { el.style.display = 'none'; }, hideAfterMs);
}

// --- LOADING INDICATOR AND PROGRESS BAR (improvements M3, Material 3 Expressive) ---
// Material's loading indicator: a shape that morphs as it turns, for waits of about 200 ms to 5 s. CSS only
// (.m3-loading in css/base.css): it fades in after --motion-loading-delay-ms (200 ms), so a wait shorter than that
// shows nothing, and it holds still under Reduce Motion. `size` is the container; the shape is 38/48 of it, Material's
// 38px in 48px at the default. Inside a button, 20 (a 16px shape, the size of the buttons' icons).
export const loadingShape = (size = 48) =>
    `<span class="m3-loading" style="--m3-loading-size: ${size}px" aria-hidden="true"></span>`;

// The loading shape at a button icon's size, for "Fetching…" buttons and the status lines below.
export const SPINNER_SVG = loadingShape(20);

// Material's linear progress indicator (.m3-progress in css/base.css: a 4px bar and track with rounded ends, a 4px gap
// between them, a 4px stop dot at the track's end), for long waits: Sync All, Import All My Leagues and the Matchup
// Simulator. Determinate once the count is known; before that (max null: Sync All's player file, Import All finding
// your leagues) indeterminate, a segment that slides along the track. The count stays in text (the button's label, the
// Simulator's line); the bar is a role="progressbar" with its own name and value, read as "1 of 5 leagues" (`unit`).
// `continuous`: the value changes every frame (the Simulator's count), so the bar follows it without easing, and its
// value for screen readers moves only every quarter (some, NVDA by default, beep on every change of any progress bar).
export function createProgressBar(label, max, { continuous = false, unit = '' } = {}) {
    const bar = document.createElement('div');
    bar.className = `m3-progress${continuous ? ' is-continuous' : ''}`;
    bar.setAttribute('role', 'progressbar');
    bar.setAttribute('aria-label', label);
    bar.setAttribute('aria-valuemin', '0');
    bar.innerHTML = '<span class="m3-progress-track"></span>';
    bar._unit = unit;
    bar._continuous = continuous;
    setProgress(bar, 0, max);
    return bar;
}

// Moves the bar to value / max, or makes it indeterminate (max null or undefined). Material draws no gap at 0 (the
// track is whole) or at the end (no track left).
export function setProgress(bar, value, max) {
    if (!bar) return;
    if (max == null) {
        bar.classList.add('is-indeterminate');
        bar.style.setProperty('--m3-progress', '0');
        bar.style.setProperty('--m3-progress-gap', '0px');
        // ARIA's indeterminate progress bar: no value at all.
        ['aria-valuenow', 'aria-valuemax', 'aria-valuetext'].forEach(a => bar.removeAttribute(a));
        describe(bar);
        return;
    }
    if (bar.classList.contains('is-indeterminate')) {
        // From the sliding segment to the count: start from the new value, don't ease down from the segment's width.
        bar.classList.add('is-continuous');
        bar.classList.remove('is-indeterminate');
        bar.style.setProperty('--m3-progress', max > 0 ? String(Math.max(0, Math.min(value, max)) / max) : '0');
        getComputedStyle(bar, '::before').width; // applies it now, with no transition
        if (!bar._continuous) bar.classList.remove('is-continuous');
    }
    const v = Math.max(0, Math.min(value, max));
    bar.style.setProperty('--m3-progress', max > 0 ? String(v / max) : '0');
    bar.style.setProperty('--m3-progress-gap', v > 0 && v < max ? '4px' : '0px');
    let said = v;
    if (bar.classList.contains('is-continuous') && max > 0) said = Math.floor((v / max) * 4) * max / 4;
    if (bar.getAttribute('aria-valuenow') === String(said) && bar.getAttribute('aria-valuemax') === String(max)) return;
    bar.setAttribute('aria-valuemax', String(max));
    bar.setAttribute('aria-valuenow', String(said));
    const unit = max === 1 ? bar._unit.replace(/s$/, '') : bar._unit; // "0 of 1 league"
    bar.setAttribute('aria-valuetext', `${said.toLocaleString()} of ${max.toLocaleString()}${unit ? ` ${unit}` : ''}`);
    describe(bar);
}

// The button's description while its bar shows (showProgressUnder): the bar's name and value in a hidden line, since a
// description that pointed at the bar itself would read only its name. Not a live region: it's read when the button is.
function describe(bar) {
    if (!bar._desc) return;
    const value = bar.getAttribute('aria-valuetext');
    bar._desc.textContent = value ? `${bar.getAttribute('aria-label')}: ${value}` : `${bar.getAttribute('aria-label')}…`;
}

let progressIds = 0;

// A bar just under `btn`, for the length of a long wait: removed by the returned element's remove(). In a two-button
// row (.button-row-dual, a grid) it hangs below its own button without moving the other one (css/base.css); elsewhere
// (Import All) it sits in the space the button's own bottom margin keeps (.m3-progress-under), so nothing below moves.
export function showProgressUnder(btn, label, max, opts) {
    if (!btn || !btn.parentElement) return null;
    btn.parentElement.querySelectorAll(':scope > .m3-progress').forEach(endProgress);
    const bar = createProgressBar(label, max, opts);
    if (btn.parentElement.classList.contains('button-row-dual')) {
        // Both lines: an absolutely placed grid child's `auto` end line is the grid's edge, not the next line.
        const col = [...btn.parentElement.children].indexOf(btn) + 1;
        bar.style.gridColumn = `${col} / ${col + 1}`;
    } else {
        bar.classList.add('m3-progress-under');
    }
    // The button points at the progress (aria-describedby), so a screen reader on it hears "Syncing your leagues: 1 of
    // 2 leagues" as well as its "Syncing 2/2…" label (improvements M3).
    const desc = document.createElement('span');
    desc.className = 'sr-only';
    desc.id = `m3-progress-desc-${++progressIds}`;
    bar._desc = desc;
    bar._describes = btn;
    describe(bar);
    btn.setAttribute('aria-describedby', [btn.getAttribute('aria-describedby'), desc.id].filter(Boolean).join(' '));
    btn.after(bar, desc);
    return bar;
}

// Takes a bar away when its wait ends: the bar, its hidden description and the button's pointer to it.
export function endProgress(bar) {
    if (!bar) return;
    const btn = bar._describes;
    if (btn && bar._desc) {
        const ids = (btn.getAttribute('aria-describedby') || '').split(' ').filter(id => id && id !== bar._desc.id);
        if (ids.length) btn.setAttribute('aria-describedby', ids.join(' '));
        else btn.removeAttribute('aria-describedby');
    }
    bar._desc?.remove();
    bar.remove();
}

// Shows/hides an inline "Processing..." status line (a .upload-processing element). Lineup
// Strategist uses it for single-file rankings uploads (setUploadStatus in
// js/mls/rankings/uploadPreview.js); Draft Strategist for rankings imports and ADP fetches.
export function setProcessingStatus(statusEl, isProcessing, label) {
    if (!statusEl) return;
    // role="status" region (index.html): shown empty first, filled a beat later, so screen
    // readers that ignore a live region revealed with its content already in place still
    // announce it. The timer is cleared on hide so a fast parse can't refill it afterward.
    clearTimeout(statusEl._fillT);
    statusEl.innerHTML = '';
    statusEl.style.display = isProcessing ? 'flex' : 'none';
    if (isProcessing) {
        statusEl._fillT = setTimeout(() => {
            statusEl.innerHTML = `${loadingShape()}<span>${escapeHtml(label || 'Processing…')}</span>`;
        }, 100);
    }
}
