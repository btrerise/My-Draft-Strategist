// --- EASTER EGGS (improvements E1) ---
// Hidden surprises, both apps: the coach octopus (8 taps on the Guide's "About this project"), the version line on the
// Dashboard (8 taps, then 18), and "hut hut hike" (typed, or three quick taps on the Dashboard's logo), which throws a
// football. Two more live where they show and take only their words from here: an early kicker or defense in the Draft
// Recap (js/mds/recap.js) and a matchup within a point on the Scoreboard (js/mls/week/thisWeek.js).
//
// They never get in the way: nothing here covers a control, needs closing or is saved, and initEasterEggs' isBusy()
// (Live Sync, the hours around your starters' games) or an open dialog keeps them quiet.
import { showToast } from './toast.js';
import { octopusSVG } from './easterEggArt.js';
import { countTitles, titleSeasons } from '../titles.js';

// --- The rules (pure: tests/unit/easterEggs.test.mjs) ---

// Counts taps in a row; a longer pause than `gap` starts over. Returns the count after each tap. `pauses` allows a longer
// one after a given count (time to read the 8-tap message on the way to 18).
export function tapCounter({ gap = 2000, pauses = {} } = {}) {
    let count = 0, last = -Infinity;
    return {
        tap(now) {
            count = now - last > (pauses[count] ?? gap) ? 1 : count + 1;
            last = now;
            return count;
        },
        reset() { count = 0; },
    };
}

// Follows a phrase typed key by key, spaces and commas optional. key() returns 'done' on the last letter, 'part' while
// the letters so far start the phrase, or 'no'.
export function phraseDetector(phrase, { gap = 2000 } = {}) {
    const want = phrase.toLowerCase().replace(/[^a-z]/g, '');
    let typed = '', last = -Infinity;
    return {
        key(key, now) {
            if (now - last > gap) typed = '';
            if (key === ' ' || key === ',') { if (typed) last = now; return typed ? 'part' : 'no'; }
            last = now;
            typed += String(key).toLowerCase();
            // The longest ending that could still be the start: "hhut" is "hut" after a stray h.
            while (typed && !want.startsWith(typed)) typed = typed.slice(1);
            if (typed === want) { typed = ''; return 'done'; }
            return typed ? 'part' : 'no';
        },
        reset() { typed = ''; },
        length: () => typed.length,
    };
}

// The Draft Recap's line for your first kicker or defense taken in rounds 1 to 3, or ''. picks: [{ pos, pick }].
export function boldPickLine(picks, teams) {
    const early = picks.map(p => ({ pos: p.pos, pick: Number(p.pick), round: Math.ceil(p.pick / teams) }))
        .filter(p => (p.pos === 'K' || p.pos === 'DEF') && p.round >= 1 && p.round <= 3)
        .sort((a, b) => a.pick - b.pick)[0];
    return early ? `A ${early.pos === 'K' ? 'kicker' : 'defense'} in round ${early.round}. Bold strategy. We respect it, but don’t recommend it.` : '';
}

// The Scoreboard's line for a final matchup decided by a point or less, or ''. A tie has none. Under 0.05 it needs
// Sleeper's second decimal ("Won by 0.0" says nothing).
export function closeCallLine(margin) {
    const by = Math.round(Math.abs(Number(margin)) * 100) / 100;
    if (!by || by > 1) return '';
    const text = by.toFixed(by < 0.05 ? 2 : 1);
    return margin > 0 ? `Won by ${text}. Whew.` : `Lost by ${text}. That one stings.`;
}

// The octopus's second sentence: the coach's, or the champion's with your titles.
const NUMBERS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
export const octopusLine = (titles) => (titles > 0
    ? `Eight taps, eight arms, ${NUMBERS[titles - 1] || titles} ${titles === 1 ? 'trophy' : 'trophies'}.`
    : 'Eight taps, eight arms.');

// More trophies than arms.
export const moreArmsLine = (titles) => (titles > 8 ? 'We’re going to need more arms.' : '');

// Under the champion's line, so the count isn't a riddle: the season of each title, or the first when there are too many to list.
export function titlesTag(seasons) {
    if (!seasons.length) return '';
    const label = seasons.length === 1 ? 'League title' : 'League titles';
    const years = [...new Set(seasons)];
    if (years.length > 5) return `${label} since ${years[0]}`;
    return `${label}: ${years.map(y => { const n = seasons.filter(s => s === y).length; return n > 1 ? `${y}\u00a0×${n}` : y; }).join(', ')}`;
}

// --- On the page ---
// The ball flies nose first; its laces cross it top to bottom, over and over, so it looks like a spiral.
const FOOTBALL = `<svg aria-hidden="true" viewBox="-32 -22 64 44" fill="none" stroke-linecap="round">
<defs><clipPath id="eggBall"><path d="M-30 0 C-17 -22 17 -22 30 0 C17 22 -17 22 -30 0 Z"/></clipPath></defs>
<path d="M-30 0 C-17 -22 17 -22 30 0 C17 22 -17 22 -30 0 Z" fill="#9a4a16"/>
<g clip-path="url(#eggBall)" stroke="#fff"><path d="M-19 -13 Q-15 0 -19 13 M19 -13 Q15 0 19 13" stroke-width="2.6"/>
<path class="egg-laces" d="M-9 0 H9 M-6 -4 V4 M0 -4 V4 M6 -4 V4" stroke-width="2.4"/></g></svg>`;
let busy = () => false;
const dialogOpen = () => [...document.querySelectorAll('[aria-modal="true"]')].some(el => el.getClientRects().length > 0);
const quiet = () => busy() || dialogOpen();

const aboutTaps = tapCounter();
const versionTaps = tapCounter({ pauses: { 8: 8000 } });
const logoTaps = tapCounter({ gap: 600 });
const hike = phraseDetector('hut hut hike');

// 8 taps on "About this project": the coach (the champion, once you've won a league) rises from the note's bottom edge and
// waves, until the tab changes. The first time, counting your titles can take a few seconds: he waits up to COUNT_WAIT_MS
// under "You found the octopus.", then goes by the titles found so far.
const COUNT_WAIT_MS = 6000;
let titles = null; // the count under way or done, from the 4th tap
function tapAbout(heading) {
    const n = aboutTaps.tap(performance.now());
    if (n === 4) titles = countTitles(); // a head start
    if (n !== 8 || quiet()) return;
    const note = heading.closest('.about-project');
    if (!note || note.querySelector('.egg-coach')) return;
    const coach = document.createElement('div');
    coach.className = 'egg-coach';
    coach.innerHTML = '<p class="egg-coach-says" role="status"></p><div class="egg-octopus"></div>';
    note.append(coach);
    const says = coach.firstElementChild;
    says.innerHTML = '<span>You found the octopus.</span>';
    Promise.race([titles, new Promise(r => setTimeout(r, COUNT_WAIT_MS))]).then(() => {
        if (coach.isConnected) showOctopus(coach.lastElementChild, says, titleSeasons());
    });
    bringIntoView(coach);
    const tab = heading.closest('.tab-content');
    if (!tab) return;
    const leave = new MutationObserver(() => {
        if (tab.classList.contains('active')) return;
        leave.disconnect();
        coach.remove();
    });
    leave.observe(tab, { attributes: true, attributeFilter: ['class'] });
}

// On a phone the note's foot can be below the screen, behind the tab bar.
function bringIntoView(coach) {
    coach.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}

// The coach rises and waves. If you've won a league, the neon then flickers on and he's the champion, with your trophies.
// With Reduce Motion the champion is just there.
function showOctopus(octopus, says, seasons) {
    const won = seasons.length;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const found = says.innerHTML;
    const joke = moreArmsLine(won);
    const championSays = `${found} <span>${octopusLine(won)}</span>${joke && ` <span class="egg-joke">${joke}</span>`} <span class="egg-titles">${titlesTag(seasons)}</span>`;
    const coachSays = `${found} <span>${octopusLine(0)}</span>`;
    octopus.innerHTML = octopusSVG(won && still ? 'champion' : 'coach');
    octopus.classList.add(won && still ? 'is-champion' : 'is-coach', 'is-ready');
    says.innerHTML = won ? championSays : coachSays;
    if (won && !still) {
        // Room for the champion's words from the start, so nothing moves when he arrives.
        const coach = says.parentElement;
        coach.style.minHeight = `${coach.offsetHeight}px`;
        says.innerHTML = coachSays;
        octopus.classList.add('is-winner');
        octopus.querySelector('.egg-arm').addEventListener('animationend', () => {
            octopus.classList.replace('is-coach', 'is-champion');
            octopus.insertAdjacentHTML('beforeend', octopusSVG('champion'));
            says.innerHTML = championSays;
        }, { once: true });
    }
    bringIntoView(says.parentElement); // again, now that he has his height
}

function tapVersion() {
    const n = versionTaps.tap(performance.now());
    if ((n !== 8 && n !== 18) || quiet()) return;
    if (n === 8) showToast('You’ve unlocked… nothing. Everything was already unlocked.');
    else showToast('18. Best route-runner in football.', { className: 'toast-eighteen' });
}

function tapLogo() {
    if (logoTaps.tap(performance.now()) < 3) return;
    logoTaps.reset();
    throwFootball();
}

function throwFootball() {
    if (quiet() || document.querySelector('.egg-throw')) return;
    const field = document.createElement('div');
    field.className = 'egg-throw';
    field.setAttribute('aria-hidden', 'true');
    field.innerHTML = `<div class="egg-ball">${FOOTBALL}</div>`;
    const done = () => field.remove();
    const ball = field.firstElementChild;
    ball.addEventListener('animationend', (e) => { if (e.target === ball) done(); });
    setTimeout(done, 4000); // in case the animation never runs (a hidden tab)
    document.body.append(field);
}

// Runs before the apps' own shortcuts (capture): part of the phrase isn't also a shortcut (Draft Strategist's T filters
// tight ends) and its spaces don't scroll the page or press a button.
function onKey(e) {
    // Chrome filling in a field sends a keydown with no key.
    if (!e.key || e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1) return;
    const at = document.activeElement;
    if ((at && (/^(input|select|textarea)$/i.test(at.tagName) || at.isContentEditable)) || quiet()) { hike.reset(); return; }
    const got = hike.key(e.key, performance.now());
    if (got === 'done') throwFootball();
    if (got === 'done' || (got === 'part' && hike.length() >= 3)) { e.preventDefault(); e.stopPropagation(); }
}

export function initEasterEggs({ isBusy } = {}) {
    if (isBusy) busy = isBusy;
    document.addEventListener('keydown', onKey, true);
}

// For each app's click table (delegate.js). The logo's own data-action is its error handler, so its box has this one.
export const easterEggActions = {
    tapAbout() { tapAbout(this); },
    tapVersion() { tapVersion(); },
    tapLogo(e) { if (e.target.closest('.hero-logo')) tapLogo(); },
};
