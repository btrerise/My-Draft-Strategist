// --- THEME (improvements M19) ---
// Settings' Dark / Light / System buttons, in both apps. One choice for the whole site, T-Score included, so its key is in
// neither app's backup and both apps' resets keep it. js/theme.js applies it, on every page and before the first paint.
import { KEYS } from '../storage/keys.js';
import { delegate } from './delegate.js';
import { showToast } from './toast.js';

const KEY = KEYS.shared.theme;
const CHOICES = ['dark', 'light', 'system'];

function savedTheme() {
    let saved = null;
    try { saved = localStorage.getItem(KEY); } catch { /* storage blocked: dark */ }
    return CHOICES.includes(saved) ? saved : 'dark';
}

function markPicked(choice) {
    document.querySelectorAll('[data-action="setTheme"]').forEach(btn => {
        const on = btn.dataset.theme === choice;
        btn.classList.toggle('active', on);
        btn.setAttribute('aria-pressed', String(on));
    });
}

delegate(document, 'click', {
    setTheme() {
        const choice = this.dataset.theme;
        let isSaved = true;
        try {
            if (choice === 'dark') localStorage.removeItem(KEY); // the default
            else localStorage.setItem(KEY, choice);
        } catch {
            isSaved = false;
            showToast("Couldn't save the theme, so it lasts until you leave this page.", { isError: true });
        }
        window.applyTheme(choice, isSaved);
        markPicked(choice);
    },
});

const sync = () => markPicked(savedTheme());
window.addEventListener('storage', (e) => { if (!e.key || e.key === KEY) sync(); }); // another key says nothing about a pick that couldn't be saved
window.addEventListener('pageshow', (e) => { if (e.persisted) sync(); });
sync();
