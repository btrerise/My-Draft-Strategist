// --- LEAGUES YOU'VE LEFT, IN PAST SEASONS (improvements S78) ---
// The Scoreboard's year menu (S63) follows your saved leagues back, so a league you left isn't in any year. "Add leagues
// you've left", last in that menu and at the foot of an earlier season, lists every other league Sleeper has for you, one row for all its
// seasons; the checked ones are kept (State.pastLeagues) and show in their years, read-only like the rest.
// The owner's choice (2026-12-24): you pick, because Sleeper also lists old mock drafts and one-off leagues.
import { escapeHtml } from '../../shared/html.js';
import { getSleeperUserLeagues } from '../../shared/api/sleeper.js';
import { showConfirm } from '../../shared/ui/confirm.js';
import { showToast } from '../../shared/ui/toast.js';
import { State } from '../state.js';
import { saveParts } from '../save.js';
import { eachLimited } from '../../shared/eachLimited.js';
import { isManualLeague } from './manualRecord.js';
import { lookUpPastSeasons, userIdOf } from './pastSeasonData.js';
import { groupLeftLeagues, isAdded, saveLeftLeagues } from './pastSeasons.js';

const FIRST_SEASON = 2017; // Sleeper's first
const PARALLEL = 5;

const syncedLeagues = () => (State.leagues || []).filter(l => l && l.leagueId && !isManualLeague(l));
// Whether there's a Sleeper username to look with, and Sleeper's season is known.
export const canAddLeft = () => !!Number(State.currentNflSeason) && syncedLeagues().some(l => l.username);

// Every league Sleeper has for you before this season that isn't one of your saved leagues' own. Rejects when Sleeper
// doesn't answer: a list with a year missing would split a league in two. A username nobody has any more (you renamed your
// account) is skipped, unless it's the only one.
async function findLeft() {
    await lookUpPastSeasons(); // your saved leagues' own earlier seasons, to leave out
    const saved = syncedLeagues();
    const usernames = [...new Map([...saved, ...(State.pastLeagues || [])].filter(l => l.username).map(l => [l.username.toLowerCase(), l.username])).values()];
    const now = Number(State.currentNflSeason);
    const users = [];
    let unknown = null;
    await eachLimited(usernames, PARALLEL, async (username) => {
        try { users.push({ username, id: await userIdOf(username) }); } catch (e) { if (!e.noSuchUser) throw e; unknown = e; }
    });
    if (!users.length && unknown) throw unknown;
    const asks = users.flatMap(({ username, id }) => Array.from({ length: Math.max(0, now - FIRST_SEASON) }, (_, i) => ({ username, id, season: now - 1 - i })));
    const found = [];
    await eachLimited(asks, PARALLEL, async ({ username, id, season }) => {
        const list = await getSleeperUserLeagues(id, season);
        (Array.isArray(list) ? list : []).forEach(l => found.push({ id: String(l.league_id), previousId: String(l.previous_league_id || ''), name: (l.name || '').trim() || 'Unnamed league', season, username }));
    });
    return groupLeftLeagues(found, saved);
}

const yearsText = (l) => {
    const first = l.pastSeasons.length ? l.pastSeasons[l.pastSeasons.length - 1].season : l.season;
    return first === l.season ? String(l.season) : `${first} to ${l.season}`;
};
function rowHTML(l, picked) {
    const note = [yearsText(l), l.was ? `was ${l.was}` : ''].filter(Boolean).join(' · ');
    return `<label class="mls-league-picker-row">
            <input type="checkbox" value="${escapeHtml(l.leagueId)}"${picked ? ' checked' : ''}>
            <span class="mls-league-picker-text">
                <span class="mls-league-picker-name">${escapeHtml(l.name)}</span>
                <span class="mls-league-picker-note">${escapeHtml(note)}</span>
            </span>
        </label>`;
}

// Opens the list. Resolves to whether the leagues in past seasons changed. stillHere: whether you're still on the tab you
// asked from; the search takes a few seconds on a phone, and its window mustn't open over another tab.
let opening = false;
export async function chooseLeftLeagues(stillHere = () => true) {
    if (opening) return false;
    opening = true;
    try {
        let left;
        try { left = await findLeft(); } catch (e) {
            if (stillHere()) showToast(e.noSuchUser ? e.message : "Your old leagues didn't load from Sleeper. Check your connection and try again.", { isError: true });
            return false;
        }
        if (!stillHere()) return false;
        if (!left.length) { showToast('Sleeper has no other leagues of yours from earlier seasons.'); return false; }
        const yes = await showConfirm('Check the ones to show in past seasons, in every year you were in them. Mock drafts are listed too.', {
            title: "Leagues you've left", confirmText: 'Save', cancelText: 'Cancel',
            bodyHTML: `<div class="mls-league-picker mls-renewal-picker mls-left-picker"><div class="mls-league-picker-list">${left.map(l => rowHTML(l, isAdded(l, State.pastLeagues))).join('')}</div></div>`,
        });
        if (!yes) return false;
        const checked = new Set([...document.querySelectorAll('#mds-confirm-body .mls-renewal-picker input:checked')].map(b => b.value));
        const { next, added, removed } = saveLeftLeagues(State.pastLeagues, left, checked);
        if (!added.length && !removed.length) return false;
        State.pastLeagues = next;
        saveParts(['pastLeagues']);
        const say = (list, verb) => (list.length === 1 ? `${verb} ${list[0].name}${verb === 'Added' ? `, ${yearsText(list[0])}` : ''}.` : `${verb} ${list.length} leagues.`);
        showToast([added.length ? say(added, 'Added') : '', removed.length ? say(removed, 'Removed') : ''].filter(Boolean).join(' '));
        return true;
    } finally { opening = false; }
}
