// What's set up so far, asked in one place (improvements F42): the Setup Progress box (js/mls/init.js) and the welcome
// lists on the Roster and Lineup tabs, which show the same steps and used to stay unticked.
import { escapeHtml } from '../shared/html.js';
import { State } from './state.js';
import { getActiveLeague, isBestBallLeague } from './helpers.js';
import { activeSeasonRankings } from './leagues/sync.js';

// { leagues, ros, weekly, weeklyNotNeeded }. The rankings are the active league's.
export function setupState() {
    // Best Ball sets its own lineups, so there's no weekly lineup to rank for -- the rest of
    // the app skips it too (Optimize All, the injury audit). Count the step as done there.
    const weeklyNotNeeded = isBestBallLeague(getActiveLeague());
    return {
        leagues: State.leagues.length > 0,
        // An In-Season set counts (improvements S23, round 14): after the one-tap FantasyCalc fetch it can be a dynasty
        // league's only rankings, and Power Rankings, the lineup and the Waiver Wire already use it.
        ros: State.rosRankings.length > 0 || activeSeasonRankings().length > 0,
        weekly: State.weeklyRankings.length > 0 || weeklyNotNeeded,
        weeklyNotNeeded,
    };
}

const BOX = '<rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>';

// The welcome box for a league with no players yet. steps: [{ text, done }].
export function welcomeListHTML(title, steps) {
    return `
            <div style="background: var(--surface-raise); border: 1px dashed var(--border); border-radius: var(--corner-s); padding: 1.5rem; text-align: left; color: var(--text-muted);">
                <div style="font-weight: 600; color: var(--text-main); margin-bottom: 1rem; text-align: center;">${escapeHtml(title)}</div>
                <div style="display: flex; flex-direction: column; gap: 0.75rem; font-size: var(--type-body-m);">${steps.map((s, i) => `
                    <div class="welcome-step" style="display: flex; align-items: center; gap: 0.5rem;"><span style="color:var(--primary-green); display:flex;"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">${BOX}${s.done ? '<polyline points="7.5 12.5 10.5 15.5 16.5 9"></polyline>' : ''}</svg></span> ${s.done ? '<span class="sr-only">Done:</span>' : ''}${i + 1}. ${escapeHtml(s.text)}</div>`).join('')}
                </div>
            </div>`;
}

// An empty tab with no league yet (Scoreboard, Scout): what it will show, and the way to the first step (improvements U2a).
export const addLeaguesHTML = (text) => `<div class="mls-start-empty"><p class="start-text">${escapeHtml(text)}</p>`
    + '<button type="button" class="btn btn-primary" data-action="goToSetupStep" data-step="leagues">Add my leagues</button></div>';
