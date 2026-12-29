// Moved from js/utils.js in refactor chunk 1A. Has load-time side effects, so js/shared/globals.js
// imports it on every page (in the old utils.js order); code that uses its exports imports it too.
import { delegate } from './delegate.js';

// One row in the menu that opens the form under it, on all three pages (improvements M15, owner's choice; it was always
// showing, with a second green button in the menu).
function injectFeedbackForm() {
    const container = document.getElementById('shared-feedback-container');
    if (!container) return;

    container.innerHTML = `
        <button type="button" class="nav-btn feedback-row" data-action="toggleFeedbackForm" aria-expanded="false" aria-controls="feedbackForm">
            <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>
            Report a bug
            <svg class="feedback-arrow" aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
        </button>
        <div id="feedbackForm" class="feedback-form">
            <form action="https://formspree.io/f/xaewqqkq" method="POST">
                <input type="email" name="email" class="form-input" placeholder="Your email (optional)" aria-label="Your email (optional)" autocomplete="email">
                <textarea name="message" class="form-input" placeholder="What went wrong?" aria-label="What went wrong?" required></textarea>
                <button type="submit" class="btn btn-primary btn-sm">Submit</button>
            </form>
        </div>
    `;
}

delegate(document, 'click', {
    toggleFeedbackForm() {
        const open = this.getAttribute('aria-expanded') !== 'true';
        this.setAttribute('aria-expanded', String(open));
        if (!open) return;
        const form = document.getElementById('feedbackForm');
        form.scrollIntoView({ block: 'nearest' });
        // Straight to the message, but not on a touch screen, where the keyboard would cover the form at once.
        if (matchMedia('(hover: hover)').matches) form.querySelector('textarea').focus();
    },
});

// Automatically run this when the page loads

document.addEventListener('DOMContentLoaded', injectFeedbackForm);
