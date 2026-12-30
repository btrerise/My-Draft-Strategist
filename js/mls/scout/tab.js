// --- THE SCOUT TAB'S CODE, AS ONE MODULE (improvements S20) ---
// What js/mls/lazy.js loads the first time Scout is opened, or a button that needs it is tapped: everything the rest of the
// app calls in the Waiver Wire Assistant, the Trade Analyzer, Trade ideas and the Trade Finder. Reach it through lazy.js's
// `scout`, never with an import.
import { initTradePicker } from '../trade/picker.js';
import { initTradeIdeas, syncTradeIdeas } from '../trade/ideasSection.js';
import { onScoutTabShown } from './topAvailable.js';

export { runScout } from './engine.js';
export { autoFindWaiverUpgrades, rerunWaiverScanForFaab, setWaiverCompare, setWaiverIntent, setWaiverScope } from './waivers.js';
export { clearTopAvailableWeek, refreshTopAvailable, setTopAvailableView, setTopAvailableWeek, setWaiverMode, setWaiverPos, showMoreTopAvailable } from './topAvailable.js';
export { scoutGoToLeague } from './allLeaguesSearch.js';
export { fetchMarketValue, findTradeTargets, processMarketUpload, runMarketDisconnectAnalysis, toggleDisconnectMode, toggleDisconnectRankBasis } from './marketDisconnect.js';
export { addTradeNames, addTradePick, clearTradeSide, removeTradeNames, removeTradeToken, restoreTrade, setTradePlayers, tradeNames, tradeTeamChanged } from '../trade/picker.js';
export { rememberFairChange, setFairBasis, takeFairUndo } from '../trade/fairSection.js';
export { backToTradeIdeas, openTradeIdea, refreshTradeIdeas, setIdeasSeasonFirst, syncTradeIdeas } from '../trade/ideasSection.js';
export { onScoutTabShown };

// Once, as soon as it's loaded: what start-up did for these before S20.
export function initScout() {
    // Someone in a player search while this loaded: setting the search up moves the field, which drops the focus, so it goes
    // back, and the suggestions for what's typed come now, not at the next letter.
    const typing = document.activeElement?.matches('#scoutTab .mls-trade-form-sides input') ? document.activeElement : null;
    const caret = typing && typing.selectionStart;
    initTradePicker();
    initTradeIdeas();
    if (!typing) return;
    typing.focus({ preventScroll: true });
    typing.setSelectionRange(caret, caret);
    typing.dispatchEvent(new Event('input', { bubbles: true }));
}

// The tab is on screen, now or (on a first open) by the time this had loaded.
export function showScout() {
    if (!document.getElementById('scoutTab')?.classList.contains('active')) return; // you've moved on
    onScoutTabShown();
    syncTradeIdeas();
}
