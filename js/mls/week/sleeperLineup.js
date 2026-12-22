// Your lineup and bench as Sleeper has them now, for the auto-sub list (improvements F48). The list used to come from
// whatever was last loaded, so a starter you had just benched in Sleeper still counted as starting and was left out (the
// owner's Apex, 2026-12-20: Brenton Strange, benched that morning, not offered for T.J. Hockenson), as was a player off
// IR or taxi since the last sync. Two small requests for the one league (its matchups and rosters), when a sheet with the
// auto-sub list opens and when you come back to the Lineup tab (say, from setting your lineup in Sleeper's app). No timer;
// when Sleeper doesn't answer, what was loaded stays.
import { getSleeperLeagueRosters, getSleeperMatchups } from '../../shared/api/sleeper.js';
import { State } from '../state.js';
import { getActiveLeague, isBestBallLeague } from '../helpers.js';
import { storeLeagueMatchups } from '../lineup/gameInfo.js';
import { renderLineupUI, renderThisWeek } from '../main.js';
import { allowsAutoSubs } from './autoSubs.js';

// Sent on document when your lineup, bench, IR or taxi turned out different. A sheet that will redraw the Lineup tab
// itself as it closes (statSheet.js) calls preventDefault.
export const LINEUP_CHANGED_EVENT = 'mls-sleeper-lineup-changed';
const AGAIN_MS = 5 * 1000;
const loads = new Map(); // leagueId -> { at, promise }
const offBench = new Map(); // leagueId -> { at, ids }: IR and taxi as last loaded here (a sync saves its own on the roster)

// { entry, starters, players, reserve }: your matchup entry this week (null when not loaded), and the player ids from the
// newer of that matchup and the last sync. reserve: the ids in your IR and taxi slots.
export function sleeperLineupNow(l) {
    const cached = State.lineupActualPoints[l.leagueId];
    const entry = (cached && cached.week === State.currentNflWeek && Array.isArray(cached.matchups)
        && cached.matchups.find(e => e.roster_id === l.rosterId)) || null;
    const roster = l.roster || [], synced = l.lastSyncedAt || 0;
    const useSync = !entry || (synced > cached.fetchedAt && (l.sleeperStarters || []).length === (entry.starters || []).length);
    const off = offBench.get(l.leagueId);
    return {
        entry,
        starters: ((useSync ? l.sleeperStarters : entry.starters) || []).map(String),
        players: ((useSync ? roster.map(p => p.id) : entry.players) || []).map(String),
        reserve: off && off.at > synced ? off.ids : new Set(roster.filter(p => p.isReserve || p.isTaxi).map(p => String(p.id))),
    };
}

const signature = (l) => {
    const { starters, players, reserve } = sleeperLineupNow(l);
    return JSON.stringify([starters, [...players].sort(), [...reserve].sort()]);
};

async function load(l, week) {
    const before = signature(l);
    const [matchups, rosters] = await Promise.all([
        getSleeperMatchups(l.leagueId, week).catch(() => null), getSleeperLeagueRosters(l.leagueId).catch(() => null),
    ]);
    if (State.currentNflWeek !== week) return;
    if (Array.isArray(matchups) && matchups.some(m => m.roster_id === l.rosterId)) storeLeagueMatchups(l, week, matchups);
    const mine = Array.isArray(rosters) && rosters.find(r => r.roster_id === l.rosterId);
    if (mine) offBench.set(l.leagueId, { at: Date.now(), ids: new Set([...(mine.reserve || []), ...(mine.taxi || [])].map(String)) });
    if (signature(l) === before || State.activeLeagueId !== l.leagueId) return;
    renderThisWeek();
    if (document.dispatchEvent(new CustomEvent(LINEUP_CHANGED_EVENT, { cancelable: true })) && onLineupTab()) renderLineupUI();
}

const onLineupTab = () => !!document.getElementById('lineupTab')?.classList.contains('active');

// Asks Sleeper for the active league, unless it did in the last few seconds. Only a league with auto-subs.
export function refreshSleeperLineup() {
    const l = getActiveLeague(), week = State.currentNflWeek;
    if (!l || !allowsAutoSubs(l) || isBestBallLeague(l) || week == null || l.rosterId == null) return Promise.resolve();
    const last = loads.get(l.leagueId);
    if (last && Date.now() - last.at < AGAIN_MS) return last.promise;
    const promise = load(l, week).catch(err => console.warn("Your Sleeper lineup didn't refresh.", err));
    loads.set(l.leagueId, { at: Date.now(), promise });
    return promise;
}

export function initSleeperLineup() {
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && onLineupTab()) refreshSleeperLineup();
    });
}
