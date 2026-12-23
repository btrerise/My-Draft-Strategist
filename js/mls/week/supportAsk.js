// --- THE FINAL-WEEK ASK AND THE SEASON THANK-YOU (improvements K4) ---
// A small card under the Scoreboard's recap (#supportAskCard, after #thisWeekCard in lineup/index.html), in the page's
// flow: never a modal, a toast or over a control. The rules are js/shared/support/askRules.js's (pure, unit-tested);
// this file reads and writes KEYS.mls.supportAsk, works out the quiet window from the starters' kickoffs, and draws.
//
// Shown only for the week the Scoreboard is on when it is this week's recap and Final (not Provisional, not a past
// week from the arrows or ?week=). Each time the Scoreboard draws, the week is counted as seen Final; the ask is
// recorded as made the first time the card appears, and stays up until a button answers it (or the week moves on).
//
// The season's last week (the thank-you's "championship week") is what sync saves on each league: `lastWeek`
// (scout/faab.js seasonLastWeek: Sleeper's playoff_week_start plus a round for each halving of playoff_teams, else 17),
// the latest of them across leagues. league.playoffs isn't enough (null once the regular season is over) and sync keeps
// no league status.
import { KEYS } from '../../shared/storage/keys.js';
import { answerAsk, inQuietWindow, markShown, recordRun, recordWeekFinal, shouldAsk } from '../../shared/support/askRules.js';
import { State } from '../state.js';
import { sleeperLineup } from '../lineup/starterAlertRules.js';

const HEART = `<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>`;
const CUP = `<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8h1a4 4 0 0 1 0 8h-1"></path><path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z"></path><line x1="6" y1="1" x2="6" y2="4"></line><line x1="10" y1="1" x2="10" y2="4"></line><line x1="14" y1="1" x2="14" y2="4"></line></svg>`;
const SHARE = `<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"></path><polyline points="16 6 12 2 8 6"></polyline><line x1="12" y1="2" x2="12" y2="15"></line></svg>`;
const CLOSE = `<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>`;

const TEXT = {
    ask: 'Lineup Strategist is one person’s hobby, with no ads and nothing locked. If it saved you time this season, a tip on Ko-fi helps cover the site.',
    thanks: 'Thanks for setting your lineups here. If it helped, a tip on Ko-fi pays for next season’s domain; sharing it with your league helps too.',
};

const read = () => {
    try { return JSON.parse(localStorage.getItem(KEYS.mls.supportAsk) || 'null'); } catch (e) { return null; }
};
const write = (st) => {
    try { localStorage.setItem(KEYS.mls.supportAsk, JSON.stringify(st)); } catch (e) { /* storage blocked: the card just won't remember */ }
};
const seasonNow = () => Number(State.currentNflSeason);

// A Waiver Wire run or a Trade Analyzer run: counted, never asked on.
export function countSupportRun(tool) {
    const season = seasonNow();
    if (Number.isFinite(season)) write(recordRun(read(), season, tool));
}

// The NFL teams of your starters in every synced league (Sleeper's lineup as of the last sync).
function starterTeams() {
    const teams = [];
    (State.leagues || []).forEach(l => {
        const lineup = sleeperLineup(l);
        if (lineup) lineup.starters.forEach(s => { if (s.player && s.player.team) teams.push(s.player.team); });
    });
    return teams;
}
// The easter eggs' quiet time (improvements E1): the ask's window, but only when it's known: without a Sleeper league or
// kickoff times there's nothing to stay out of the way of.
export function startersPlaying() {
    const times = State.gameTimesByTeam;
    return (State.leagues || []).some(l => sleeperLineup(l)) && !!times && Object.keys(times).length > 0 && inQuietWindow(starterTeams(), times, State.gamesByTeam, Date.now());
}
function seasonLastWeek() {
    const ends = (State.leagues || []).map(l => Number(l.lastWeek)).filter(n => n > 0);
    return ends.length ? Math.max(...ends) : 17;
}

function cardHTML({ kind, week, won }) {
    const where = kind === 'thanks' ? 'thanks' : 'ask-final';
    const title = kind === 'thanks' ? 'That’s a wrap on the season.' : `Week ${week} is final. ${won ? 'Glad it helped.' : 'On to next week.'}`;
    return `<div class="mls-support-ask-head">
        <h3 class="mls-support-ask-title" id="supportAskTitle">${HEART}<span>${title}</span></h3>
        <button type="button" class="btn-bare mls-support-ask-x" data-action="supportAskLater" data-umami-event="Maybe later" data-umami-event-where="${where}" aria-label="Maybe later (close this card)">${CLOSE}</button>
    </div>
    <p class="mls-support-ask-text">${TEXT[kind]}</p>
    <div class="support-actions">
        <a href="https://ko-fi.com/btrerise" target="_blank" rel="noopener noreferrer" class="btn btn-primary kofi-btn" data-action="supportAskKofi" data-umami-event="Ko-fi" data-umami-event-where="${where}">${CUP}Support on Ko-fi</a>
        <button type="button" class="btn share-btn" data-action="shareSite" data-share="mls" data-umami-event="Share" data-umami-event-where="${where}">${SHARE}Share with your league</button>
    </div>
    <div class="mls-support-ask-quiet">
        <button type="button" class="btn-bare mls-support-ask-link" data-action="supportAskLater" data-umami-event="Maybe later" data-umami-event-where="${where}">Maybe later</button>
        <button type="button" class="btn-bare mls-support-ask-link" data-action="supportAskChipped" data-umami-event="Chipped in" data-umami-event-where="${where}">I already chipped in</button>
    </div>`;
}

function hide(host) {
    host.hidden = true;
    host.innerHTML = '';
    delete host.dataset.shown;
}

// Called each time the Scoreboard is drawn (renderThisWeek), with its model: shows, keeps or hides the card.
export function syncSupportAsk(m) {
    const host = document.getElementById('supportAskCard');
    if (!host) return;
    try {
        const ctx = m.ctx, season = seasonNow(), week = ctx.week;
        const thisWeekFinal = m.final && !ctx.past && !ctx.chosen && !ctx.asked && week != null && Number.isFinite(season) && (m.sleeperLeagues || []).length > 0;
        if (!thisWeekFinal) return hide(host);

        const nowMs = Date.now();
        let st = recordWeekFinal(read(), season, week);
        const id = `${season}-w${week}`;
        const quiet = inQuietWindow(starterTeams(), State.gameTimesByTeam, State.gamesByTeam, nowMs);
        const res = shouldAsk(st, new Date(nowMs), { app: 'mls', season, moment: 'weekFinal', momentId: id, quiet, week, lastWeek: seasonLastWeek() });
        if (!res.show) { write(st); return hide(host); }
        if (res.reason !== 'open') {
            st = markShown(st, season, nowMs, { id, kind: res.kind });
            try { window.umami?.track('Ask shown', { where: res.kind === 'thanks' ? 'thanks' : 'ask-final' }); } catch (e) { /* counting is optional */ }
        }
        write(st);
        const won = !!(m.sum && m.sum.all && m.sum.all.W > m.sum.all.L);
        const key = `${res.kind}-${week}-${won}`;
        if (host.dataset.shown === key && !host.hidden) return;
        host.dataset.shown = key;
        host.innerHTML = cardHTML({ kind: res.kind, week, won });
        host.hidden = false;
    } catch (e) {
        console.warn('Support ask failed; leaving it out.', e);
        hide(host);
    }
}

function answer(what) {
    const season = seasonNow();
    if (Number.isFinite(season)) write(answerAsk(read(), season, Date.now(), what, 'mls'));
    const host = document.getElementById('supportAskCard');
    // After the click's own default action (the Ko-fi link opening in a new tab) has run.
    if (host) setTimeout(() => hide(host), 0);
}
export const supportAskLater = () => answer('later');
export const supportAskChipped = () => answer('chipped');
export const supportAskKofi = () => answer('kofi');
