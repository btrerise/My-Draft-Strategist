import { showToast } from './toast.js';

// --- IMAGE EXPORTS: PROPORTIONAL DIGITS (improvements S19, round 12) ---
// Every page sets font-variant-numeric: tabular-nums on body (css/base.css), so digits line up in columns. html2canvas
// 1.4.1, which all three image exports use (Draft Strategist's Export Team, Lineup Strategist's Export Lineup and
// Export Trade), places each word where the browser laid it out but draws it with the canvas's own text, which
// ignores that setting: a word with digits came out narrower than its slot and left a gap after it ("(0- 10,000 )",
// "(- 868 pts"). Call this from an export's onclone with the clone's root: the image's copy draws proportional
// digits, so what the browser lays out is what the canvas draws. The page itself is untouched.
// tests/export-numerals.spec.mjs checks all three exports.
export function useProportionalDigits(root) {
    if (!root || !root.ownerDocument) return;
    const doc = root.ownerDocument;
    if (!root.id) root.id = 'export-image-root';
    const style = doc.createElement('style');
    style.textContent = `#${root.id}, #${root.id} * { font-variant-numeric: normal !important; }`;
    doc.head.appendChild(style);
}

// --- IMAGE EXPORTS: THE SITE'S OWN COLORS (improvements M14) ---
// html2canvas paints its canvas in a plain color, so a surface token (css/base.css, COLOR) is read off the page:
// surfaceColor('surface-main') is "rgb(24, 34, 55)", the main card's navy, which every Lineup Strategist image sits on.
export function surfaceColor(name) {
    const channels = getComputedStyle(document.documentElement).getPropertyValue(`--c-${name}`).trim();
    return `rgb(${channels.split(/\s+/).join(', ')})`;
}

// --- IMAGE EXPORTS: THE SAME IMAGE ON EVERY DEVICE (improvements M17) ---
// html2canvas draws from a clone of the page in an iframe as wide as the window, so on a phone the clone took the phone
// layout (css/base.css's ROOM ON PHONES: sections without frames, no side padding) and the image came out narrower and
// different from one made on a computer. drawImage() below gives this to html2canvas for every export: the clone is laid out at
// a computer's width, so the image always gets the framed card with flat rows, and each export's onclone pins the
// exported element to a fixed width (480px). An image made at 390px matches one made at 1280px pixel for pixel
// (tests/export-same-everywhere.spec.mjs).
const EXPORT_WINDOW = Object.freeze({ windowWidth: 1280, windowHeight: 900 });

// html2canvas turns each ::before / ::after into a real element and copies its computed style from the live page,
// including its used width in px. A pseudo-element stretched between `left` and `right` (the list rows' dividers,
// css/mls.css) then keeps the live page's width: on a phone the image's dividers stopped at the phone's row width. Call
// this from an export's onclone, after EXPORT_WINDOW's wider clone is laid out: each such element gets its width from
// its two offsets again (improvements M17, round 6).
export function fitClonedPseudoElements(root) {
    if (!root) return;
    root.querySelectorAll('html2canvaspseudoelement').forEach(el => {
        const s = el.style;
        if (s.position === 'absolute' && s.left && s.right && s.left !== 'auto' && s.right !== 'auto') s.width = 'auto';
    });
}

// --- IMAGE EXPORTS: ONLY WHAT'S IN THE IMAGE IS COPIED (improvements S66, F60) ---
// html2canvas copies the whole page into its iframe before it draws one element of it: every tab and every league, 5 to 7
// seconds with 19 leagues on a fast computer. It also asks for every player photo on every tab again (its copies aren't
// lazy) and waits for all of them with no time limit, so one photo that never answered left the export at "Capturing…"
// for good. drawImage() below gives this to html2canvas for every export: only the exported element, the elements around it
// (they carry the styles it inherits) and the page's styles are copied, without other sites' pictures (no export draws them).
// The clone holds nothing else, so an export's onclone reads the live page for anything outside its element.
// swapped: the export's onclone replaces what's inside the element, so that isn't copied either. It must then await
// fontsReady() below.
function exportOptions(target, { swapped = false } = {}) {
    return {
        ...EXPORT_WINDOW,
        ignoreElements: (el) => {
            if (el.contains(target)) return false; // the element itself, or one around it
            if (target.contains(el)) return swapped || (el.tagName === 'IMG' && !!el.src && new URL(el.src, location.href).origin !== location.origin && !/^(data|blob):/.test(el.src));
            return !document.head.contains(el) && !/^(STYLE|LINK)$/.test(el.tagName);
        },
    };
}

// --- IMAGE EXPORTS: COLORS HTML2CANVAS CAN'T READ (F60, round 2) ---
// html2canvas 1.4.1 knows rgb() and hsl(). A computed color-mix() reads "color(srgb 0.2 ...)", and one of those anywhere in the
// element, drawn or not, ends the whole export: "Attempting to parse an unsupported color function". The dotted line under a
// lineup's opponent ("vs CIN 8", css/mls.css) did that to Export Lineup. So the copy's colors are rewritten as rgba() first.
const NEW_COLOR = /\b(?:color|color-mix|oklab|oklch|lab|lch)\((?:[^()]|\([^()]*\))*\)/g;
const COLORED = ['color', 'background-color', 'background-image', 'border-top-color', 'border-right-color', 'border-bottom-color',
    'border-left-color', 'box-shadow', 'text-shadow', 'text-decoration-color', '-webkit-text-stroke-color'];

function plainColors(root) {
    const ctx = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
    const known = new Map();
    const toRgba = (color) => {
        if (!known.has(color)) {
            ctx.clearRect(0, 0, 1, 1);
            ctx.fillStyle = 'transparent'; // stays if the browser can't read it either
            ctx.fillStyle = color;
            ctx.fillRect(0, 0, 1, 1);
            const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
            known.set(color, `rgba(${r}, ${g}, ${b}, ${+(a / 255).toFixed(3)})`);
        }
        return known.get(color);
    };
    const view = root.ownerDocument.defaultView;
    [root, ...root.querySelectorAll('*')].forEach(el => { // parents first: their children inherit the plain color
        if (!el.style) return;
        const style = view.getComputedStyle(el);
        COLORED.forEach(prop => {
            const value = style.getPropertyValue(prop);
            const plain = value.replace(NEW_COLOR, toRgba);
            if (plain === value) return;
            el.style.setProperty('transition', 'none', 'important'); // or the old color is still read while it fades
            el.style.setProperty(prop, plain, 'important');
        });
    });
}

// Every image export draws through here: html2canvas with the options above. Resolves to the canvas.
// target: the element. options: swapped (exportOptions), scale, backgroundColor and onclone, which gets the copied document
// and may be async.
export function drawImage(target, { swapped = false, onclone, ...options }) {
    return html2canvas(target, {
        scale: 2,
        ...options,
        ...exportOptions(target, { swapped }),
        onclone: async (clonedDoc) => {
            if (onclone) await onclone(clonedDoc);
            plainColors(clonedDoc.body); // the copy holds only the element and what's around it
        },
    });
}

// html2canvas waits for the copy's fonts before onclone, but a swapped export's copy has no text yet, so its fonts haven't
// been asked for: measured in the fallback font and drawn in the site's, the words would sit wrong. Await this from its
// onclone once the text is in. At most 3 seconds: a font that never answers mustn't hang the export.
export function fontsReady(clonedDoc) {
    if (!clonedDoc.fonts) return Promise.resolve();
    // Asked for by name: laying the text out isn't enough in Safari, which asks a moment later, after fonts.ready.
    const family = clonedDoc.defaultView.getComputedStyle(clonedDoc.body).fontFamily;
    const asked = clonedDoc.fonts.load(`16px ${family}`, clonedDoc.body.textContent).catch(() => {}); // blocked: the fallback font
    return Promise.race([asked, new Promise(done => setTimeout(done, 3000))]);
}

// --- IMAGE EXPORTS: THE SHARE SHEET ON PHONES, A FILE ON COMPUTERS (F60, owner's choice 2026-12-23) ---
// Can this browser hand a PNG to the share sheet? (K5's test: canShare with a file.)
export function canShareFiles(nav = globalThis.navigator) {
    try {
        if (!nav || typeof nav.share !== 'function' || typeof nav.canShare !== 'function' || typeof File === 'undefined') return false;
        return nav.canShare({ files: [new File([''], 'image.png', { type: 'image/png' })] });
    } catch { return false; }
}

// A phone or tablet that can: the image goes to the share sheet, not to a file.
export const opensShareSheet = () => window.matchMedia('(hover: none) and (pointer: coarse)').matches && canShareFiles();

export function saveImage(canvas, name) {
    const link = document.createElement('a');
    link.download = name;
    link.href = canvas.toDataURL('image/png');
    link.click();
}

// What Export Lineup, Trade, Recap and Team do with the finished image. Don't await it before putting the button back: it
// ends when the share sheet closes. navigator.share needs a recent tap (about 5 seconds in Chrome), which a slow phone or
// a slow first download of html2canvas can use up; then a toast's Share button gives it a new one.
export async function shareOrSaveImage(canvas, name) {
    const save = () => {
        try {
            saveImage(canvas, name);
        } catch (err) { // nobody awaits this, so it says so itself
            console.error('Export failed:', err);
            showToast('Export failed. Please try again.', { isError: true });
        }
    };
    if (!opensShareSheet()) { save(); return; }
    let file = null;
    const share = async (onNoTap) => {
        try {
            file ||= new File([await new Promise((done, fail) => canvas.toBlob(b => (b ? done(b) : fail(new Error('no image'))), 'image/png'))], name, { type: 'image/png' });
            await navigator.share({ files: [file] });
        } catch (err) {
            if (err && err.name === 'AbortError') return; // closed without sharing
            if (err && err.name === 'NotAllowedError' && onNoTap) onNoTap();
            else save();
        }
    };
    await share(() => showToast('Your image is ready.', { duration: 20000, action: { label: 'Share', onClick: () => share() } }));
}
