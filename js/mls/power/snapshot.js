// Moved from js/mls/legacy.js (lineup/mls.js before 3A) in refactor chunk 3F: ACTIVE ROSTER: POWER
// RANKINGS SNAPSHOT (renderRosterPowerStrip, and scrollToPowerRankings, the strip's link to the
// card).
import { escapeHtml } from '../../shared/html.js';
import { powerTier } from './shared.js';

// --- ACTIVE ROSTER: POWER RANKINGS SNAPSHOT ---
// Your own row of the Positional Power Rankings, shown under the league name at the top of the
// Active Roster card (#rosterPowerStrip) -- the full table sits far enough down the Roster tab
// that people could miss it entirely. Ranks only, no tooltips: this is a glance, and the link
// underneath jumps to the table, which has the player-level detail and the explanations.
// Rendered from the exact same teams array as the table, so the two can't disagree.
export function renderRosterPowerStrip(teams, ctx = {}) {
    const el = document.getElementById('rosterPowerStrip');
    if (!el) return;
    const you = teams ? teams.find(t => t.owner === 'You') : null;
    if (!you) {
        el.innerHTML = '';
        el.style.display = 'none';
        return;
    }
    const N = teams.length;
    const hasFuture = teams.every(t => Number.isFinite(t.futureRank));
    const stats = [
        ['Start', you.starterRank], ['Ovr', you.overallRank],
        ['QB', you.qbRank], ['RB', you.rbRank], ['WR', you.wrRank], ['TE', you.teRank]
    ];
    if (hasFuture) stats.push(['Future', you.futureRank]);
    const labelInner = `${escapeHtml(you.label)}${you.labelNote ? ` <span class="mls-power-label-note">&middot; ${escapeHtml(you.labelNote)}</span>` : ''}`;
    const labelCls = you.label ? `mls-power-label mls-power-label-${String(you.label).toLowerCase()}` : '';
    // A dynasty or keeper league's badge is your own plan, the "I'm competing this year" switch, in the Dashboard card's
    // colours; tapped, it scrolls to the switch (improvements S53). The roster's Contender / Retool / Rebuild label is
    // in the Your Team card below, beside the suggestion. Redraft keeps its label here.
    const label = ctx.competing
        ? `<button type="button" class="badge mls-direction-badge is-${ctx.competing.toLowerCase()}" data-action="scrollToCompetingSwitch" title="Your plan for this league: tap to change it" aria-label="${ctx.competing}: go to the switch">${ctx.competing}<svg class="mls-direction-go" aria-hidden="true" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg></button>`
        : (you.label ? `<span class="${labelCls}">${labelInner}</span>` : '');
    const via = ctx.source && ctx.source.source === 'market' ? ' &middot; via market consensus' : '';
    // A dynasty league's In-Season set gives Start (and more with "I'm competing"; improvements S23): ctx.tag says so.
    const tag = ctx.tag ? ` &middot; ${escapeHtml(ctx.tag)}` : '';
    el.innerHTML = `
        <div class="mls-roster-power-head">
            <span class="mls-roster-power-title">Positional Power Rankings</span>
            ${label}
            <span class="mls-roster-power-of">out of ${N} teams${via}${tag}</span>
        </div>
        <div class="mls-roster-power-stats" style="grid-template-columns: repeat(${stats.length}, minmax(0, 1fr));">
            ${stats.map(([name, rank]) => `
            <div class="mls-roster-power-stat">
                <span class="mls-roster-power-stat-name">${name}</span>
                <span class="mls-roster-power-stat-rank mls-power-cell-${powerTier(rank, N)}">${rank}</span>
            </div>`).join('')}
        </div>
        <button type="button" class="mls-roster-power-link btn-bare" data-action="scrollToPowerRankings">See the full league breakdown and explanations<span class="mls-below"> below &darr;</span></button>`;
    el.style.display = 'block';
}

// Scrolls the Roster tab's Power Rankings card into view (the snapshot's link above). #powerRankingsCard carries a
// scroll-margin-top in css/mls.css so the sticky header doesn't cover the card title.
export const scrollToPowerRankings = function() {
    const card = document.getElementById('powerRankingsCard');
    if (card) card.scrollIntoView({ behavior: 'smooth', block: 'start' });
};
