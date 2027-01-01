// --- BADGE MARKUP (improvements S10) ---
// The markup of Draft Strategist's badges that carry their own inline styles, in one module with no app
// state, so the Guide's badge legend (js/mds/legend.js) draws its samples with exactly the markup the
// Tracker and Team tabs use, and a later style change shows up in the legend too. The callers
// (tracker.js, team.js) decide whether and what to show. Imports only modules with no app state, so the legend's coverage test
// (tests/unit/badgeLegend.test.mjs) can load it in Node.
import { escapeHtml } from '../shared/html.js';

// A player card's value badge: picked later than his rank (+N Value), earlier (-N Reach), or right at it.
// diff: the current overall pick minus his rank.
export function valueBadgeMarkup(diff) {
    if (diff > 0) return `<span class="badge badge-value">+${diff} Value</span>`;
    if (diff < 0) return `<span class="badge badge-reach">${diff} Reach</span>`;
    return `<span class="badge" style="background:rgb(var(--c-team-chip));">At rank</span>`;
}

// T-Score's label for a WR or RB (Elite, High-End Starter...), colored by its class (label-elite...).
const TSCORE_COLORS = {
    'label-elite': ['var(--purple-text)', 'rgb(var(--c-violet) / 0.15)', 'rgb(var(--c-violet) / 0.3)'],
    'label-high': ['var(--blue-text)', 'rgb(var(--c-blue) / 0.15)', 'rgb(var(--c-blue) / 0.3)'],
    'label-strong': ['rgb(var(--c-green))', 'rgb(var(--c-green) / 0.15)', 'rgb(var(--c-green) / 0.3)'],
    'label-quality': ['rgb(var(--c-amber))', 'rgb(var(--c-amber) / 0.15)', 'rgb(var(--c-amber) / 0.3)'],
    'label-boom': ['var(--red-text)', 'rgb(var(--c-red) / 0.15)', 'rgb(var(--c-red) / 0.3)'],
};
export function tScoreBadgeMarkup(cls, label) {
    const [tsColor, tsBg, tsBorder] = TSCORE_COLORS[cls] || ['rgb(var(--c-text-muted))', 'rgb(var(--c-tint) / 0.1)', 'var(--border)'];
    return `<span class="badge" style="background: ${tsBg}; color: ${tsColor}; border: 1px solid ${tsBorder}; font-weight: 700;">${escapeHtml(label)}</span>`;
}

// "Stack": a WR or TE whose QB you drafted, or a QB whose WR or TE you did (Highlight Stacks).
export const STACK_BADGE_HTML = `<span class="badge" style="background: var(--stack-color); color: var(--bg-color);">Stack</span>`;

// The Team tab's slot label: a strict slot in its position's color, or a flex slot's blend-colored text
// (textClass: flex-blend-text, sflex-blend-text, wt-blend-text, wr-blend-text; css/mds.css).
export const slotLabelMarkup = (label, color, textClass = '') => textClass
    ? `<span class="roster-label ${textClass}"><span class="roster-label-text">${label}</span></span>`
    : `<span class="roster-label" style="color:${color}">${label}</span>`;

// The Team tab's banner when 3 or more of your starters share a bye week.
export const BYE_WARNING_ICON = `<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink: 0;"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>`;
export const byeWarningMarkup = (count, week) =>
    `<div class="bye-warning-banner">${BYE_WARNING_ICON}<span>Warning: you have ${count} starting players on bye in week ${week}!</span></div>`;

// Your team is thin at this position: in the bottom third of a rookie draft's league (improvements S76).
export const THIN_TAG_HTML = '<span class="thin-tag">Thin</span>';

// The Tracker's position chip above the list: the position and its best tier still available, with how
// many are left in it ("T2 (4)"); tapping one filters the list. activeCls: 'active-filter' or ''. thin: a rookie draft
// where your team is thin at the position (improvements S76).
export function tierChipMarkup(pos, tierText, activeCls, { pressed = false, label = '', sample = false, thin = false } = {}) {
    const inner = `<span class="pick-check">${pos}</span><span class="pos-filter-tier">${tierText}</span>${thin ? THIN_TAG_HTML : ''}`;
    if (sample) return `<span class="badge pos-badge ${pos} pos-filter ${activeCls}${pressed ? ' is-picked' : ''}">${inner}</span>`;
    return `<button type="button" class="badge pos-badge ${pos} pos-filter ${activeCls}" data-action="setPosFilter" data-pos="${pos}" aria-pressed="${pressed}" aria-label="${label}">${inner}</button>`;
}

// A player's chance of still being there at your next pick (improvements S75), 0 to 1: "25% at 2.07" over a bar. Never 0% or
// 100%: it's an estimate.
export function lastChanceMarkup(chance, pick) {
    const pct = Math.min(99, Math.max(1, Math.round(chance * 100)));
    const kind = pct < 35 ? 'is-low' : pct < 70 ? 'is-even' : 'is-high';
    return `<span class="last-chance-badge ${kind}"><span class="sr-only">Chance he lasts: </span><b>${pct}%</b> at ${pick}<span class="last-chance-bar" aria-hidden="true"><span style="width:${pct}%"></span></span></span>`;
}

// How far he moved at his position when you replaced your rankings (improvements S4), up or down; delta null: he's new on the
// list. Not a button: Taken and Pick are right beside it. ranks: "WR20 → WR10", from rankLabel.
const moveArrow = (path) => `<svg aria-hidden="true" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;
export function moveBadgeMarkup(delta, ranks = '') {
    if (delta === null) return '<span class="badge badge-move" title="Wasn\'t on your last list">New</span>';
    const up = delta > 0;
    return `<span class="badge badge-move ${up ? 'is-up' : 'is-down'}"${ranks ? ` title="${escapeHtml(ranks)} since your last list"` : ''}>${
        moveArrow(up ? '<path d="M12 19V5"></path><path d="M5 12l7-7 7 7"></path>' : '<path d="M12 5v14"></path><path d="M19 12l-7 7-7-7"></path>')
    }<span class="sr-only">${up ? 'Up' : 'Down'} </span>${Math.abs(delta)}</span>`;
}

// Whose turn it is in one of your rookie drafts (improvements S74). kind: 'now' you're on the clock, 'soon' within a few
// picks, '' anything else.
export const turnBadgeMarkup = (text, kind = '') => `<span class="turn-badge${kind ? ` is-${kind}` : ''}">${text}</span>`;
