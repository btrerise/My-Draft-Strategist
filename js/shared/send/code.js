// The one-time code of "Send to another device" (improvements S69), and the lock made from it. No page or storage here:
// tests/unit/sendDevice.test.mjs runs it in Node.
//
// 12 characters from 32 (60 bits). 0/O and 1/I/L can't be mixed up: the code never holds O, I, L or U, and a typed O
// reads as 0, a typed I or L as 1. PBKDF2 makes two things from it: the name the locked copy is stored under, and the key
// it's locked with (AES-GCM). They're separate blocks of its output, so knowing the name says nothing about the key.
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export const CODE_LENGTH = 12;
const ROUNDS = 300_000;
const SALT = 'mydraftstrategist.com/send/1'; // the same for everyone: the other device has only the code
const GZIP = 1;
const PLAIN = 2; // a browser with no CompressionStream
const IV_BYTES = 12;

export function makeCode() {
    // 32 divides 256, so every character is equally likely.
    return [...crypto.getRandomValues(new Uint8Array(CODE_LENGTH))].map((b) => ALPHABET[b % 32]).join('');
}

/** What was typed or pasted as the bare 12 characters, or null when it can't be a code. */
export function readCode(text) {
    const code = String(text).toUpperCase().replace(/[\s\-\u2010-\u2015]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
    return code.length === CODE_LENGTH && [...code].every((c) => ALPHABET.includes(c)) ? code : null;
}

/** The code box's text with its dashes put in as you type. Anything that can't be the start of a code stays as it is. */
export function dashCode(text) {
    const typed = text.replace(/[\s-]/g, '');
    if (!/^[0-9a-z]*$/i.test(typed) || typed.length > CODE_LENGTH) return text;
    return typed.replace(/.{4}(?=.)/g, '$&-');
}

export const showCode = (code) => code.match(/.{4}/g).join('-');

/** { id, key } for a code. Slow on purpose (guessing codes has to be), so do it once per code. */
export async function openerFor(code) {
    const bytes = (s) => new TextEncoder().encode(s);
    const base = await crypto.subtle.importKey('raw', bytes(code), 'PBKDF2', false, ['deriveBits']);
    const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: bytes(SALT), iterations: ROUNDS }, base, 512));
    return {
        id: [...bits.slice(0, 32)].map((b) => b.toString(16).padStart(2, '0')).join(''),
        key: await crypto.subtle.importKey('raw', bits.slice(32), 'AES-GCM', false, ['encrypt', 'decrypt']),
    };
}

const through = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());

/** The parcel (any JSON) compressed and locked: a format byte, the IV, then the locked bytes. */
export async function lock(parcel, key) {
    const text = new TextEncoder().encode(JSON.stringify(parcel));
    const zip = typeof CompressionStream === 'function';
    const body = zip ? await through(text, new CompressionStream('gzip')) : text;
    const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
    const locked = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, body));
    const out = new Uint8Array(1 + IV_BYTES + locked.length);
    out[0] = zip ? GZIP : PLAIN;
    out.set(iv, 1);
    out.set(locked, 1 + IV_BYTES);
    return out;
}

/** The parcel back. Throws when the bytes were changed or cut short, or this browser can't unpack them. */
export async function unlock(bytes, key) {
    const all = new Uint8Array(bytes);
    const body = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: all.slice(1, 1 + IV_BYTES) }, key, all.slice(1 + IV_BYTES)));
    const text = all[0] === GZIP ? await through(body, new DecompressionStream('gzip')) : body;
    return JSON.parse(new TextDecoder().decode(text));
}
