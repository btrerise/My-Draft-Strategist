// Lineup Strategist's one-time tips (improvements U3c, U2c): which, where, and when. How they work: js/shared/ui/tips.js.
import { NAME_TIP, createTips } from '../shared/ui/tips.js';
import { KEYS } from '../shared/storage/keys.js';
import { State } from './state.js';

export const tips = createTips(KEYS.mls.tipsSeen, {
    swap: 'Want someone else in? Tap the arrows on one player, then on the other. Your swap stays when you optimize again.',
    autofind: "**Auto-Find** shows free agents who'd beat someone in your lineup, and who they'd replace.",
});

const spots = {
    lineup() {
        const lineup = document.getElementById('optimalLineupContainer');
        const arrows = lineup?.querySelector('.swap-btn');
        const name = lineup?.querySelector('.mls-row-name-line');
        return [
            { id: 'swap', at: arrows?.closest('.lineup-slot'), point: arrows },
            { id: NAME_TIP, at: name, point: name?.querySelector('.player-name-btn') },
        ];
    },
    // Not before there's a league and rankings to look with.
    scout() {
        const league = State.leagues.find(l => l.leagueId === State.activeLeagueId);
        if (!league?.globalRosterMap || !(State.weeklyRankings.length || State.rosRankings.length)) return [];
        return [{ id: 'autofind', at: document.getElementById('waiverModeToggle'), point: document.querySelector('#waiverModeToggle [data-mode="auto"]') }];
    },
};

/** After each drawing of the lineup, and on a tab change: the open tab's tip. */
export function placeTips() {
    const tab = document.querySelector('.tab-content.active')?.id.replace(/Tab$/, '');
    tips.place(spots[tab] ? spots[tab]() : []);
}
