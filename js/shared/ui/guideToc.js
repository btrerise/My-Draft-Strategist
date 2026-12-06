// The Guide's table of contents (improvements G1), both apps. Built from the Guide's own headings the first time the
// Guide is shown, so a new section joins it by being written (a `.guide-step` with an `h4.step-title`, or the About
// box): nothing is listed twice.
//
// Every section carries data-guide-slug (its heading's words, "Trade Finder & Market Disconnects" ->
// "trade-finder-market-disconnects"), and the address for it is #guide-<slug>. A link changes the address (so a
// section can be shared and Back returns to where you were), scrolls to the section and moves focus to its heading.
// Opening the page, or Back/Forward, on such an address lands there too: getTabFromHash (tabHash.js) reads it as the
// Guide tab, and each app's showTab calls revealGuideHash once the Guide is showing. Slugs come from the heading's
// text, so renaming a heading changes its address; give the section data-guide-slug itself to keep the old one.
// "Back to contents" ends every section on phones and tablets; from 1024px the list is a column beside the Guide
// that stays in view, with the section being read marked.

const CONTENTS = 'contents';
// On phones and tablets the list shows this many rows until "Show all" (from 1024px it's always whole, beside the Guide).
const COLLAPSED_ROWS = 6;
const MORE_ICON = '<svg class="chevron" aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>';
const BACK_ICON = '<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="19" x2="12" y2="5"></line><polyline points="5 12 12 5 19 12"></polyline></svg>';

const guideTab = () => document.getElementById('guideTab');
const reduceMotion = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
const escapeHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function slugify(text) {
    return String(text).toLowerCase().replace(/&/g, ' ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

// The Guide's sections, in page order: { section, heading, num, label, slug }.
export function guideSections(root = guideTab()) {
    if (!root) return [];
    const used = new Set([CONTENTS]);
    const out = [];
    for (const heading of root.querySelectorAll('.guide-content .about-project > h4, .guide-content > .guide-step > .step-title')) {
        const section = heading.parentElement;
        const numEl = heading.querySelector('.step-num');
        const clone = heading.cloneNode(true);
        clone.querySelector('.step-num')?.remove();
        const label = clone.textContent.replace(/\s+/g, ' ').trim();
        let slug = section.dataset.guideSlug || slugify(label);
        for (let n = 2; used.has(slug); n++) slug = `${slugify(label)}-${n}`;
        used.add(slug);
        const num = numEl && /^\d+$/.test(numEl.textContent.trim()) ? numEl.textContent.trim() : '';
        out.push({ section, heading, num, label, slug });
    }
    return out;
}

// Builds the list, marks the sections and ends each with its "Back to contents" link. Does nothing the second time.
export function renderGuideToc() {
    const root = guideTab();
    const content = root && root.querySelector('.guide-content');
    if (!content || content.querySelector('.guide-toc')) return;
    const sections = guideSections(root);
    if (!sections.length) return;
    const items = sections.map(s => `<li><a class="${s.num ? '' : 'no-num'}" href="#guide-${s.slug}" data-action="guideJump" data-guide-target="${s.slug}">` +
        `<span class="guide-toc-num" aria-hidden="true">${s.num}</span><span>${escapeHtml(s.label)}</span></a></li>`).join('');
    const nav = document.createElement('nav');
    nav.className = 'guide-toc';
    nav.dataset.guideSlug = CONTENTS;
    nav.setAttribute('aria-labelledby', 'guideTocTitle');
    nav.innerHTML = `<h4 class="guide-toc-title" id="guideTocTitle" tabindex="-1">In this guide</h4><ol class="guide-toc-list">${items}</ol>` +
        (sections.length > COLLAPSED_ROWS ? `<button type="button" class="guide-toc-more" data-action="guideTocMore" aria-expanded="false">` +
            `<span>Show all ${sections.length} sections</span>${MORE_ICON}</button>` : '');
    const first = sections[0].section;
    first.parentElement.insertBefore(nav, first);
    for (const s of sections) {
        s.section.dataset.guideSlug = s.slug;
        s.heading.tabIndex = -1;
        if (s.section.classList.contains('guide-step')) {
            const back = document.createElement('a');
            back.className = 'guide-back';
            back.href = `#guide-${CONTENTS}`;
            back.dataset.action = 'guideJump';
            back.dataset.guideTarget = CONTENTS;
            back.innerHTML = `${BACK_ICON} Back to contents`;
            s.section.appendChild(back);
        }
    }
    watchCurrentSection(nav, sections);
}

// The list marks the section being read (aria-current), which only shows from 1024px, where the list stays beside it.
function watchCurrentSection(nav, sections) {
    if (typeof IntersectionObserver === 'undefined') return;
    const visible = new Set();
    const mark = () => {
        const current = sections.find(s => visible.has(s.section));
        nav.querySelectorAll('a[aria-current]').forEach(a => a.removeAttribute('aria-current'));
        if (current) nav.querySelector(`a[data-guide-target="${current.slug}"]`)?.setAttribute('aria-current', 'location');
    };
    const io = new IntersectionObserver((entries) => {
        for (const e of entries) (e.isIntersecting ? visible.add(e.target) : visible.delete(e.target));
        mark();
    }, { rootMargin: '-15% 0px -70% 0px' });
    sections.forEach(s => io.observe(s.section));
}

function headingOf(section) {
    return section.querySelector('.guide-toc-title, .step-title, h4');
}

// `ring`: focus shows its outline (a keyboard jump). A tap or a reload moves focus just the same, without the box.
function reveal(slug, smooth, ring = false) {
    const root = guideTab();
    const section = root && [...root.querySelectorAll('[data-guide-slug]')].find(s => s.dataset.guideSlug === slug);
    if (!section) return false;
    section.scrollIntoView({ behavior: smooth && !reduceMotion() ? 'smooth' : 'auto', block: 'start' });
    const heading = headingOf(section);
    if (heading) {
        if (!ring) {
            heading.classList.add('guide-quiet-focus');
            heading.addEventListener('blur', () => heading.classList.remove('guide-quiet-focus'), { once: true });
        }
        heading.focus({ preventScroll: true });
    }
    return true;
}

// A contents link, or a "Back to contents" link: scroll there, focus the heading, and put the section in the address.
// `replace`: the Guide was just opened for this (the legend's links), so its history entry is rewritten, not added to.
export function goToGuideSection(slug, { replace = false, ring = false } = {}) {
    renderGuideToc();
    if (!reveal(slug, true, ring)) return false;
    const hash = `#guide-${slug}`;
    if (window.location.hash !== hash) history[replace ? 'replaceState' : 'pushState']({ tab: 'guide' }, '', hash);
    return true;
}

// The section named by the address (#guide-<slug>), or null.
export function guideSectionFromHash() {
    let h = '';
    try { h = decodeURIComponent((window.location.hash || '').slice(1)); } catch (e) { return null; }
    return h.startsWith('guide-') && h.length > 6 ? h.slice(6) : null;
}

// On a page load the browser restores its old scroll position, and the page can still be filling in, after the first
// jump. For the first moments, until you touch the page, a jump that has been undone is made again.
function settleAt(slug) {
    let touched = false;
    const touch = () => { touched = true; };
    const events = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
    events.forEach(e => window.addEventListener(e, touch, { once: true, passive: true }));
    const again = () => {
        if (touched || guideSectionFromHash() !== slug || !guideTab()?.classList.contains('active')) return;
        const section = [...guideTab().querySelectorAll('[data-guide-slug]')].find(s => s.dataset.guideSlug === slug);
        if (section && Math.abs(section.getBoundingClientRect().top) > 120) reveal(slug, false);
    };
    window.addEventListener('load', () => requestAnimationFrame(again), { once: true });
    [150, 500, 1200].forEach(ms => setTimeout(again, ms));
    setTimeout(() => events.forEach(e => window.removeEventListener(e, touch)), 1300);
}

// Called by each app's showTab once the Guide is showing: scrolls to the section the address names, without a new
// history entry (the address already has it).
export function revealGuideHash() {
    const slug = guideSectionFromHash();
    if (!slug) return false;
    renderGuideToc();
    settleAt(slug);
    return reveal(slug, false);
}

// The legend's "What do these mean?" (and its sheet's "Open the Guide") land on a section the same way a link does.
export function openGuideSection(slug) {
    return goToGuideSection(slug, { replace: true, ring: true });
}

// "Show all N sections" / "Show fewer" under the list on phones and tablets.
export function toggleGuideToc(button) {
    const nav = button.closest('.guide-toc');
    const open = nav.classList.toggle('is-open');
    button.setAttribute('aria-expanded', String(open));
    button.querySelector('span').textContent = open ? 'Show fewer' : `Show all ${nav.querySelectorAll('.guide-toc-list li').length} sections`;
}
