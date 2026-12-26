// --- TRADE ANALYZER: THE TRADE IDEA YOU OPENED (improvements S61) ---
// Remembers which trade idea the trade on the form came from (trade/ideasSection.js Open), for two things in its results:
// "Back to ideas" above the verdict (scout/engine.js), since on a phone the list is far above it, and, for an idea judged
// on next season, the Long-term verdict before Now (trade/verdict.js). In memory only.
import { State } from '../state.js';
import { tradeNames } from './picker.js';

let _opened = null; // { leagueId, partner, nextSeason, get, give }

// get / give: the idea's names. nextSeason: it's judged on next season (you're rebuilding, or out of the playoffs).
export function rememberOpenedIdea({ partner, nextSeason, get, give }) {
    _opened = { leagueId: State.activeLeagueId, partner, nextSeason, get, give };
}

// The idea behind the trade on the form, or null. Adding or taking off a piece keeps it; a trade that no longer has
// anything of the idea on both sides is another trade.
export function openedIdea() {
    if (!_opened || _opened.leagueId !== State.activeLeagueId) return null;
    const now = tradeNames();
    return ['get', 'give'].every(side => _opened[side].some(n => now[side].includes(n))) ? _opened : null;
}

export const backToIdeasHTML = () => (openedIdea() ? `<button type="button" class="btn-bare mls-trade-ideas-back" data-action="backToTradeIdeas"><svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"></polyline></svg>Back to ideas</button>` : '');
