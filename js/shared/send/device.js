// "Send to another device" and "Have a code?" (improvements S69): both apps' sheets, over the shared sheet. Each app
// passes itself in (js/mds/sendDevice.js, js/mls/sendDevice.js):
//   app, name, path        'MLS', 'Lineup Strategist', '/lineup/'
//   choices()              what can be sent now: [{ what, title, text }], best first; [] when nothing is saved
//   pack(what)             what goes in the parcel beside app, what and sentAt: { data, ... }
//   contents(parcel)       the preview's rows: [[label, value]]
//   replaces(parcel)       a sentence on what this device loses, or '' when it has nothing
//   note(parcel)           anything else worth saying first, or ''
//   summary(parcel)        what arrived, for the message after the reload: '19 leagues and 14 ranking sets'
//   keys                   { done, guide }: where that message waits, and the "New here?" banner's dismissal
//   save(parcel)           'restored', 'kept' or 'lost', as replaceOwnedKeys (js/shared/storage/restoreBackup.js)
// The parcel is locked before it leaves (code.js); functions/api/send.js keeps it for an hour at most.
import { escapeHtml } from '../html.js';
import { delegate } from '../ui/delegate.js';
import { dismissBanner } from '../ui/banners.js';
import { closeSheet, openSheet, replaceSheet } from '../ui/sheet.js';
import { showToast } from '../ui/toast.js';
import { knowTips } from '../ui/tips.js';
import { dashCode, lock, makeCode, openerFor, readCode, showCode, unlock } from './code.js';

const URL_PATH = '/api/send';
const LASTS_MS = 60 * 60 * 1000; // KEEP_SECONDS in functions/api/send.js
const MAX_BYTES = 1024 * 1024;   // and its MAX_BYTES
const APPS = { MDS: { name: 'Draft Strategist', path: '/' }, MLS: { name: 'Lineup Strategist', path: '/lineup/' } };

const TRY_AGAIN = 'Check your connection and try again.';
const call = (method, id, body) => fetch(URL_PATH, { method, headers: { 'x-send-id': id }, body, cache: 'no-store', keepalive: method === 'DELETE' });
const clock = (ms) => new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const linkFor = (code, path) => `${location.origin}${path}#code=${showCode(code)}`;
const errorLine = '<p class="send-error" role="alert" hidden></p>';

let app = null;
let found = null; // what "Have a code?" found: { parcel, id }
let sent = '';    // the code on screen

const part = (selector) => document.querySelector(`.send-sheet ${selector}`);
function say(message) {
    const line = part('.send-error');
    if (!line) return;
    line.textContent = message;
    line.hidden = !message;
}
// The sheet's one main button while it works. False when the sheet was closed or moved on meanwhile.
async function busy(button, label, work) {
    const before = button.textContent;
    say('');
    button.disabled = true;
    button.textContent = label;
    try { return await work(); } finally {
        if (button.isConnected) {
            button.disabled = false;
            button.textContent = before;
        }
    }
}

// --- SEND ---
export function openSend(opener) {
    const choices = app.choices();
    const body = choices.length ? `<p class="send-text">You'll get a code to type on your other device. Your data is locked with it before it leaves this one.</p>
<fieldset class="send-choices"><legend class="sr-only">What to send</legend>${choices.map((c, i) => `<label class="send-choice"><input type="radio" name="sendWhat" value="${c.what}"${i ? '' : ' checked'}><span><strong>${escapeHtml(c.title)}</strong><span>${escapeHtml(c.text)}</span></span></label>`).join('')}</fieldset>
${errorLine}
<button type="button" class="btn btn-primary" data-action="getSendCode" data-umami-event="Tool" data-umami-event-tool="send-device">Get a code</button>`
        : '<p class="send-text">There\'s nothing saved here to send yet. To bring data to this device, use <strong>Have a code?</strong> instead.</p>';
    open('Send to another device', body, opener);
}

async function getCode(button) {
    const what = part('input[name="sendWhat"]:checked').value;
    await busy(button, 'Locking your data…', async () => {
        try {
            const parcel = { app: app.app, what, sentAt: new Date().toISOString(), ...app.pack(what) };
            const code = makeCode();
            const { id, key } = await openerFor(code);
            const bytes = await lock(parcel, key);
            if (bytes.length > MAX_BYTES) {
                say(`That's too much for a code.${what === 'all' ? ' Send your rankings only, or use Export Backup.' : ' Use Export Backup instead.'}`);
                return;
            }
            const res = await call('PUT', id, bytes);
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            if (button.isConnected) showSent(code);
        } catch (err) {
            console.warn('Send to another device failed:', err);
            say(`Couldn't make a code. ${TRY_AGAIN}`);
        }
    });
}

function showSent(code) {
    sent = code;
    replaceSheet({ title: 'Send to another device', body: `<p class="send-code" aria-label="Your code: ${[...code].join(' ')}">${showCode(code)}</p>
<p class="send-until">Works once, until ${clock(Date.now() + LASTS_MS)}</p>
<ol class="send-steps"><li>On your other device, open ${app.name}</li><li>Go to <strong>Settings</strong>, then <strong>Have a code?</strong></li><li>Type the code</li></ol>
<button type="button" class="btn btn-secondary" data-action="copySendLink">Copy a link instead</button>
<p class="send-text send-copied" role="status"></p>
<p class="send-text send-foot">On an iPhone's Home Screen app, type the code: a link opens in Safari, which keeps its own data.</p>` });
}

// Said in the sheet: a toast would wait until it closes (toast.js).
async function copyLink(button) {
    const line = part('.send-copied');
    const link = linkFor(sent, app.path);
    try {
        await navigator.clipboard.writeText(link);
        button.textContent = 'Link copied';
        line.textContent = 'Open it on your other device. It works once.';
    } catch {
        line.textContent = `Couldn't copy it. The link is ${link}`;
    }
}

// --- RECEIVE ---
export function openReceive(opener, typed = '') {
    open('Have a code?', `<p class="send-text">On the device that has your data, open Settings and tap <strong>Send to another device</strong>.</p>
<form data-action="findSentData">
<label class="send-label" for="sendCode">Code</label>
<input type="text" id="sendCode" data-action="typeSendCode" class="form-input send-input" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" placeholder="XXXX-XXXX-XXXX" value="${escapeHtml(typed)}">
${errorLine}
<button type="submit" class="btn btn-primary">Find my data</button>
</form>`, opener);
    if (typed) part('form').requestSubmit();
    else part('#sendCode').focus({ preventScroll: true });
}

async function find(form) {
    const button = form.querySelector('button');
    if (button.disabled) return;
    const code = readCode(form.querySelector('input').value);
    if (!code) {
        say('A code is 12 letters and numbers, like K7QM-2XRP-9DFT.');
        return;
    }
    await busy(button, 'Looking…', async () => {
        let bytes, opener;
        try {
            opener = await openerFor(code);
            const res = await call('POST', opener.id);
            if (res.status === 404) {
                say('Nothing found for that code. Check the letters, or try again in a minute if you just made it. Codes work once and stop after an hour.');
                return;
            }
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            bytes = await res.arrayBuffer();
        } catch (err) {
            console.warn('Have a code? failed:', err);
            say(`Couldn't look up that code. ${TRY_AGAIN}`);
            return;
        }
        try {
            const parcel = await unlock(bytes, opener.key);
            if (form.isConnected) showFound(parcel, opener.id, code);
        } catch (err) {
            console.warn('Could not open what was sent:', err);
            say("Found it, but this browser couldn't open it. Update your browser, or use Export Backup on the other device.");
        }
    });
}

function showFound(parcel, id, code) {
    if (parcel.app !== app.app) {
        const other = APPS[parcel.app] || APPS.MDS;
        replaceSheet({ title: `That's from ${other.name}`, body: `<p class="send-text">Each app sends its own data. Open ${other.name} on this device to bring it in. The code still works.</p>
<a class="btn btn-primary" href="${linkFor(code, other.path)}">Open ${other.name}</a>` });
        return;
    }
    found = { parcel, id };
    const at = new Date(parcel.sentAt);
    const day = at.toDateString() === new Date().toDateString() ? 'today' : at.toLocaleDateString();
    const losing = app.replaces(parcel);
    const note = app.note(parcel);
    replaceSheet({ title: losing ? 'Ready to replace' : 'Ready to add', body: `<p class="send-text">Sent ${day} at ${clock(at)}.</p>
<dl class="send-rows">${app.contents(parcel).map(([label, value]) => `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`).join('')}</dl>
${losing || note ? `<p class="send-warning">${escapeHtml([losing, note].filter(Boolean).join(' '))}</p>` : ''}
${errorLine}
<button type="button" class="btn btn-primary" data-action="saveSentData" data-umami-event="Tool" data-umami-event-tool="receive-device">${losing ? 'Replace my data' : 'Add to this device'}</button>
<button type="button" class="btn btn-secondary" data-action="cancelSentData">Cancel</button>` });
}

function save(button) {
    const { parcel, id } = found;
    button.disabled = true;
    const outcome = app.save(parcel);
    if (outcome !== 'restored') {
        button.disabled = false;
        say(outcome === 'kept' ? "Couldn't save it: this browser's storage may be full. Your data is as it was."
            : "Couldn't save it, and some of your data couldn't be put back: this browser's storage may be full.");
        return;
    }
    // Used: the copy goes now rather than when its hour is up (which ends it anyway if this fails). Not waited for:
    // keepalive finishes it while the page reloads.
    call('DELETE', id).catch(() => {});
    try { sessionStorage.setItem(app.keys.done, `${app.summary(parcel)} added.`); } catch { /* only the message is lost */ }
    knowTips(app.keys.tips); // someone with data to bring knows these screens
    // The page still holds the old data until it's gone, and a sync that's under way (Live Sync, Sync All) or the reload's
    // own saved place would write it over what just arrived.
    Storage.prototype.setItem = Storage.prototype.removeItem = () => {};
    location.reload();
}

// After that reload: say what arrived. Someone who has just brought their data over isn't new here, so the Guide banner
// goes; Lineup Strategist's other banner, which takes its place, waits for the next visit (js/shared/ui/banners.js).
function sayDone() {
    let message = null;
    try {
        message = sessionStorage.getItem(app.keys.done);
        sessionStorage.removeItem(app.keys.done);
    } catch { /* storage is blocked */ }
    if (!message) return;
    try { dismissBanner('guideBanner', app.keys.guide); } catch { /* storage is full: hidden for this visit only */ }
    showToast(message);
}

// Only while typing at the end: a dash put in anywhere else, or while deleting, would move what's being edited.
function addDashes(input, event) {
    if (!event.inputType?.startsWith('insert') || input.selectionEnd !== input.value.length) return;
    const dashed = dashCode(input.value);
    if (dashed !== input.value) input.value = dashed;
}

// --- WIRING ---
// The listeners are on the document: Lineup Strategist's start-up can run before the page is parsed (js/mls/main.js).
function open(title, body, opener) {
    found = null;
    // Tall on a phone: a half-height sheet would sit behind the keyboard.
    openSheet({ title, body, opener, className: 'send-sheet', expanded: true });
}

// The code in a link (/lineup/#code=K7QM-2XRP-9DFT), taken out of the address: start-up would replace it, and a reload
// shouldn't ask again.
function takeLinkCode() {
    const m = location.hash.match(/^#code=([^&]*)$/);
    if (!m) return null;
    history.replaceState(history.state, '', location.pathname + location.search);
    let typed = m[1];
    try { typed = decodeURIComponent(typed); } catch { /* as it is */ }
    const code = readCode(typed);
    return code ? showCode(code) : typed;
}

export function initSendDevice(config) {
    app = config;
    delegate(document, 'click', {
        openSendDevice() { openSend(this); },
        openHaveCode() { openReceive(this); },
        getSendCode() { getCode(this); },
        copySendLink() { copyLink(this); },
        saveSentData() { save(this); },
        cancelSentData() { closeSheet(); },
    });
    delegate(document, 'input', { typeSendCode(event) { say(''); addDashes(this, event); } });
    delegate(document, 'submit', { findSentData(event) { event.preventDefault(); find(this); } });
    if (document.readyState === 'complete') sayDone();
    else document.addEventListener('DOMContentLoaded', sayDone);
    const typed = takeLinkCode();
    // After the page's own start-up, which sets the address and the first history entry.
    if (typed !== null) window.addEventListener('load', () => setTimeout(() => openReceive(null, typed), 0));
    // A link pasted into a tab that's already here.
    window.addEventListener('hashchange', () => {
        const again = takeLinkCode();
        if (again !== null) openReceive(null, again);
    });
}
