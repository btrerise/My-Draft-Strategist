// --- THE TRADE ANALYZER'S FORM, FITTED TO THE LEAGUE ---
// Start-up code, so the form is right before the rest of the Trade Analyzer (./picker.js) has loaded (js/mls/lazy.js): a
// redraft league never shows draft-pick rows, nor a dynasty one an empty year menu. Moved from picker.js in improvements S20.
import { escapeHtml } from '../../shared/html.js';
import { getActiveLeague, isFullyMappedLeague } from '../helpers.js';
import { scout } from '../lazy.js';
import { isManualLeague } from '../leagues/manualInjuries.js';
import { leagueDraftYears } from '../leagues/picks.js';
import { getPowerLeagueKind } from '../power/directionLabels.js';

export const SIDES = {
    get: { textarea: 'buyInput', tokens: 'tradeGetTokens', search: 'tradeGetSearch', year: 'tradeGetPickYear', round: 'tradeGetPickRound', pickRow: 'tradeGetPickRow' },
    give: { textarea: 'sellInput', tokens: 'tradeGiveTokens', search: 'tradeGiveSearch', year: 'tradeGivePickYear', round: 'tradeGivePickRound', pickRow: 'tradeGivePickRow' }
};
export const TEAM_SELECT = 'tradeGetTeam';

const el = (id) => document.getElementById(id);

// Fits the picker to the active league: the team drop-down's managers (Sleeper leagues only; a manual
// league knows only your roster), and the draft-pick rows (dynasty and keeper leagues only). Run when the
// Scout tab shows and when the active league changes.
export function syncTradePicker() {
    const league = getActiveLeague();
    const select = el(TEAM_SELECT);
    if (select) {
        const full = isFullyMappedLeague(league);
        const owners = full ? [...new Set(Object.values(league.globalRosterMap || {}))].filter(o => o && o !== 'You').sort((a, b) => a.localeCompare(b)) : [];
        const keep = select.value;
        select.innerHTML = `<option value="">Any team</option>` + owners.map(o => `<option value="${escapeHtml(o)}">${escapeHtml(o)}</option>`).join('');
        select.value = owners.includes(keep) ? keep : '';
        select.closest('.mls-trade-team')?.toggleAttribute('hidden', !full);
    }
    // Give's From row (improvements F9): you, by the Sleeper username the league was synced with, so both sides say
    // whose players they are. Only beside the drop-down (Sleeper leagues), and css/mls.css hides it on phones.
    const giveTeam = el('tradeGiveTeam');
    if (giveTeam) {
        const shown = !!select && !select.closest('.mls-trade-team')?.hidden;
        const name = el('tradeGiveTeamName');
        const label = league?.username ? `You (${league.username})` : 'You';
        if (name) { name.textContent = label; name.title = label; }
        giveTeam.toggleAttribute('hidden', !shown);
    }
    // A manual league has no Sleeper league to read picks from (improvements S58).
    const dynasty = !!league && getPowerLeagueKind(league) === 'dynasty' && !isManualLeague(league);
    Object.values(SIDES).forEach(s => el(s.pickRow)?.toggleAttribute('hidden', !dynasty));
    fillPickYears(league);
}

// The year drop-downs: the league's next three drafts (leagueDraftYears; "what would make it fair" offers the
// same picks). Refilled when the league changes, keeping the chosen year when it's still listed.
function fillPickYears(league) {
    const years = leagueDraftYears(league, new Date()).map(String);
    Object.values(SIDES).forEach(s => {
        const year = el(s.year);
        if (!year) return;
        const now = [...year.options].map(o => o.value);
        if (now.join() === years.join()) return;
        const keep = year.value;
        year.innerHTML = years.map(y => `<option value="${y}">${y}</option>`).join('');
        if (years.includes(keep)) year.value = keep;
    });
}

// The draft pick a side's two menus name ("2027 1st"), or null.
export function chosenPick(side) {
    const s = SIDES[side];
    const year = s && el(s.year)?.value, round = s && el(s.round)?.value;
    return year && round ? `${year} ${round}` : null;
}

// Until the Trade Analyzer's code has loaded, its search fields and Trade ideas can't answer, so using one asks for it
// (improvements S20): after a failed download these would otherwise do nothing, with no word why. Once it's loaded they
// have their own listeners (./picker.js, ./ideasSection.js).
export function loadOnUse() {
    Object.values(SIDES).forEach(s => el(s.search)?.addEventListener('focus', () => { if (!scout.loaded()) scout.run(() => {}, { key: 'search' }); }));
    const ideas = el('tradeIdeas');
    ideas?.addEventListener('toggle', () => {
        if (ideas.open && !scout.loaded()) scout.run((m) => m.syncTradeIdeas(), { key: 'ideas', at: () => el('tradeIdeasBody') });
    });
}
