// --- ERRORS UNDER THEIR FIELD (improvements M5) ---
// showFieldError(input, text) puts the message under the field it's about, marks the field invalid and focuses it, in
// place of a toast (owner's choice: the toast covered the button you'd tap next). It goes when the field changes, or with
// clearFieldError, which code that fills in the field itself calls. The page isn't told in advance where errors go, so any
// field works. Styles: .field-error and .form-input[aria-invalid] in css/base.css.
//
// Returns false, and shows nothing, when the field isn't on screen (another tab, a folded card) or no longer holds what the
// error is about (`asked`: corrected while Sleeper answered): the caller falls back to a toast.
const ICON = '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>';

const errorId = (input) => `${input.id}-error`;
const describedBy = (input) => (input.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);

function setDescribedBy(input, ids) {
    if (ids.length) input.setAttribute('aria-describedby', ids.join(' '));
    else input.removeAttribute('aria-describedby');
}

export function clearFieldError(input) {
    const error = input && document.getElementById(errorId(input));
    if (!error) return;
    error.remove();
    input.removeAttribute('aria-invalid');
    setDescribedBy(input, describedBy(input).filter(id => id !== errorId(input)));
}

// An input in a closed <details> still has a box in Chromium, so getClientRects alone isn't enough.
const onScreen = (input) => (input.checkVisibility ? input.checkVisibility()
    : input.getClientRects().length > 0 && !input.closest('details:not([open])'));

/** focus: false for a second field with an error, so the first keeps the focus. */
export function showFieldError(input, text, { focus = true, asked = null } = {}) {
    if (!input || !onScreen(input) || (asked !== null && input.value.trim() !== asked)) return false;
    clearFieldError(input);
    const error = document.createElement('p');
    error.id = errorId(input);
    error.className = 'field-error';
    error.setAttribute('role', 'alert');
    error.innerHTML = `${ICON}<span></span>`;
    input.after(error);
    error.lastElementChild.textContent = text; // often quotes what was typed
    input.setAttribute('aria-invalid', 'true');
    setDescribedBy(input, [...describedBy(input), error.id]);
    input.addEventListener('input', () => clearFieldError(input), { once: true });
    if (focus) {
        // Not from another field you've moved on to while Sleeper answered.
        const at = document.activeElement;
        if (!at || at === input || !at.matches('input, select, textarea')) input.focus({ preventScroll: true });
        input.scrollIntoView({ block: 'nearest' }); // clear of the fixed header and bar: scroll-margin in css/base.css
    }
    return true;
}
