// --- TRADE ANALYZER: THE "TRADE IDEAS" FOLD (improvements S61) ---
// At the top of the Trade Analyzer: a few offers for the active league, each naming the league mate, what you'd give and
// get, and why it suits you both. Open puts one in the Trade Analyzer below and analyzes it. The choosing is
// trade/ideas.js; this file gathers what it needs, says plainly when there's nothing to offer, and draws.
//
// Worked out only while the fold is open, for the league you're in, and again when something it reads changes (a sync,
// your rankings, the market, Competing). Nothing is saved, and nothing is sent to Sleeper.
import { getNflState, getSleeperLeague } from '../../shared/api/sleeper.js';
import { escapeHtml } from '../../shared/html.js';
import { playerNameHTML } from '../../shared/ui/playerCard.js';
import { activePowerRankings, ensureMarketValues, marketFormatWarning, runScout } from '../main.js';
import { PICK_BADGE_HTML } from '../badges.js';
import { getActiveLeague, rankingIndex } from '../helpers.js';
import { assignPowerLabels, getPowerLeagueKind } from '../power/directionLabels.js';
import { powerPickRank, resolvePowerFuture, whenPowerAgesLoaded } from '../power/futureValue.js';
import { computePositionalPower, POWER_DEFAULT_REQS } from '../power/shared.js';
import { getLeagueRankingsStamp } from '../leagues/sync.js';
import { isFullyMappedLeague } from '../scout/allLeaguesSearch.js';
import { updateTradeSetting } from '../settings.js';
import { State } from '../state.js';
import { loadPlayoffBrackets, winnersBracketOf } from '../week/playoffBrackets.js';
import { setFairBasis } from './fairSection.js';
import { ideaReasons, tradeIdeas } from './ideas.js';
import { leagueWeek, stillIn, tradesClosed } from './ideasState.js';
import { powerTradeImpact } from './lineupImpact.js';
import { openedIdea, rememberOpenedIdea } from './openedIdea.js';
import { openTrade } from './picker.js';
import { getMarketValue, rankToTradeValue } from './valueCurve.js';
import { getDynamicWaiverAdjustmentValue } from './waiverValue.js';

const fold = () => document.getElementById('tradeIdeas');
const body = () => document.getElementById('tradeIdeasBody');
const goBtn = (action, text, data = '') => `<button type="button" class="btn btn-secondary mls-btn-sm" data-action="${action}"${data}>${text}</button>`;
const message = (text, button = '') => `<div class="mls-trade-ideas-empty"><p>${text}</p>${button}</div>`;

let _ideas = [];     // the ideas on screen, for Open
let _drawn = null;   // what they were worked out from
let _run = 0;        // a later run (a league switch) drops an earlier one's answer

const keyOf = (league) => league && JSON.stringify([league.leagueId, league.lastSyncedAt, getLeagueRankingsStamp(league), !!league.powerCompeting,
    league.keeperStyle, league.reqs, league.qbMarketPrices, State.rosRankings.length, State.marketUpdatedAt, State.marketRankings.length, State.currentNflWeek, State.lockedPlayersMap[league.leagueId],
    State.dontStartMap[league.leagueId], State.tradeSettings.waiverAdjustment, State.tradeSettings.ideasSeasonFirst]);

// The Scout tab shows, or the active league changed (trade/picker.js syncTradePicker): new ideas if the fold is open and
// the tab is on screen, else none are left behind from another league.
export function syncTradeIdeas() {
    const el = fold();
    if (!el || _drawn === keyOf(getActiveLeague())) return;
    if (el.open && document.getElementById('scoutTab')?.classList.contains('active')) { refreshTradeIdeas(); return; }
    _run++;
    _drawn = null;
    _ideas = [];
    body().innerHTML = '';
}

export function initTradeIdeas() {
    // 'toggle' doesn't bubble, so delegate() can't hear it.
    fold()?.addEventListener('toggle', syncTradeIdeas);
}

// force: Try again, after market values didn't load.
export async function refreshTradeIdeas({ force = false } = {}) {
    const out = body();
    if (!out) return;
    const run = ++_run;
    const league = getActiveLeague();
    _ideas = [];
    _drawn = keyOf(league);
    out.innerHTML = message('Looking through every roster&hellip;');
    out.setAttribute('aria-busy', 'true');
    let html;
    try {
        html = await ideasHTML(league, { force, current: () => run === _run });
    } catch (e) {
        console.warn('Trade ideas: could not be worked out.', e);
        html = message("Couldn't work out ideas for this league. Sync it and try again.", goBtn('retryTradeIdeas', 'Try again'));
    }
    if (run !== _run) return;
    if (getActiveLeague() !== league) { refreshTradeIdeas(); return; } // synced meanwhile: these are the old rosters
    out.innerHTML = html;
    out.removeAttribute('aria-busy');
    _drawn = keyOf(getActiveLeague()); // the market may have come in meanwhile
}

async function ideasHTML(league, { force, current }) {
    await null; // a league switch calls this before it has put the new league's rankings in State
    if (!league) return message('Sync a Sleeper league to get trade ideas for it.');
    if (!isFullyMappedLeague(league) || !league.globalPosMap) {
        return message("Trade ideas need every team's roster, and in a manual league the app knows only yours.");
    }
    const rosterTab = goBtn('showTab', 'Open the Roster tab', ' data-tab="roster"');
    const dynasty = getPowerLeagueKind(league) === 'dynasty';
    if (State.rosRankings.length === 0) {
        return message(`Load your ${dynasty ? 'dynasty' : 'ROS'} rankings for this league first: ideas have to be good for you by your own board.`, rosterTab);
    }

    // Where the league's season stands, from Sleeper now. When it doesn't answer, the ideas come anyway and a note says so.
    const [info, nfl] = await Promise.all([getSleeperLeague(league.leagueId).catch(() => null), getNflState().catch(() => null)]);
    if (!current()) return '';
    const settings = (info && info.settings) || {};
    const week = leagueWeek({ status: info && info.status, week: nfl ? nfl.week : State.currentNflWeek, seasonType: nfl ? nfl.season_type : State.currentSeasonType });
    const closed = tradesClosed({ status: info && info.status, season: info && info.season, nflSeason: nfl && nfl.season, deadline: settings.trade_deadline, week });
    if (closed === 'over') return message("This league's season is over. Ideas come back once it's renewed on Sleeper for next season and synced here.");
    if (closed) return message(`Trades are closed: this league's trade deadline was week ${Number(settings.trade_deadline)}.${dynasty ? ' Ideas come back once the league is renewed for next season and synced here.' : ''}`);
    await loadPlayoffBrackets(league, week);
    const inIt = stillIn({ start: league.playoffStart, roundType: league.playoffRoundType, winners: winnersBracketOf(league), week, rosterIds: Object.keys(league.teamNames || {}).map(Number) });
    const inPlayoffs = league.playoffStart > 0 && week >= league.playoffStart;
    const ownerIds = new Map(Object.entries(league.teamNames || {}).map(([rid, name]) => [Number(rid) === Number(league.rosterId) ? 'You' : name, Number(rid)]));
    const alive = (owner) => !inIt || !ownerIds.has(owner) || inIt.has(ownerIds.get(owner));
    if (!dynasty && !alive('You')) return message("Your season is over in this league, so there's nothing left to trade for.");

    await ensureMarketValues({ force });
    if (!current()) return '';
    if (State.marketRankings.length === 0) {
        return message(State.tradeSettings.autoMarket === false
            ? 'Ideas need market values, to know what the other manager would call fair. Turn on Auto-fetch market values under Value settings below.'
            : "Couldn't get market values, and without them there's no telling what the other manager would call fair.", goBtn('retryTradeIdeas', 'Try again'));
    }
    const picksCount = dynasty && !!league.picks;
    if (dynasty) await whenPowerAgesLoaded().catch(() => {});
    if (!current()) return '';

    // The rankings, as Power Rankings after the trade reads them.
    const own = activePowerRankings();
    const ages = (dynasty && resolvePowerFuture().future?.ages) || {};
    const pickRank = picksCount ? powerPickRank : null;
    const future = dynasty ? { mode: 'age', ages, pickRank } : null;
    const reqs = { ...POWER_DEFAULT_REQS, ...(league.reqs || {}) };
    const scored = { ...league, reqs };
    const power = (l, rankings) => computePositionalPower(l, rankings, { startRankings: rankings, futureRankings: own.future, future });
    const lensBy = (rankings) => {
        const teams = power(scored, rankings);
        assignPowerLabels(teams, dynasty ? 'dynasty' : 'redraft');
        return { teams, rankings };
    };
    const now = lensBy(own.start);
    const lenses = { now, next: own.start === own.future ? now : lensBy(own.future) };
    const competing = !dynasty || !!league.powerCompeting;
    const ownIdx = rankingIndex(own.future), seasonIdx = rankingIndex(own.start);
    // Playing for this season with two sets, whether an offer may cost you long-term is your choice.
    const twoSets = lenses.now !== lenses.next;
    const thisSeason = dynasty && competing && alive('You');
    const seasonFirst = !!State.tradeSettings.ideasSeasonFirst;
    const market = (a) => (a.isPick ? getMarketValue(null, a.name) : getMarketValue(a.cleanName))?.value || 0;
    const valueBy = (idx) => (a) => { const r = !a.isPick && idx.get(a.cleanName); return a.isPick ? market(a) : r ? rankToTradeValue(r.rank) : 0; };
    const kept = new Set([...(State.lockedPlayersMap[league.leagueId] || []), ...(State.dontStartMap[league.leagueId] || [])].map(String));
    const ts = State.tradeSettings, marketIdx = rankingIndex(State.marketRankings);
    _ideas = tradeIdeas({
        league: scored, lenses, competing, alive, seasonOnly: !dynasty, nameFor: (c) => marketIdx.get(c)?.name || '', futureRankings: own.future, ages, pickRank, market,
        // A pick has no place in your rankings, so it's worth the market's value to you too, as in the Trade Analyzer.
        value: valueBy(ownIdx), seasonValue: valueBy(seasonIdx), longTerm: !seasonFirst,
        waiver: { on: !!ts.waiverAdjustment, perSpot: (ts.waiverAdjustment && getDynamicWaiverAdjustmentValue()?.value) || ts.waiverAdjustmentValue },
        skip: new Set((league.roster || []).filter(p => kept.has(String(p.id))).map(p => p.cleanName)),
    });

    const plan = planLine(league, { dynasty, competing, alive: alive('You'), some: _ideas.length > 0 });
    const notes = [];
    if (!info) notes.push("Sleeper didn't answer, so the trade deadline wasn't checked.");
    if (inPlayoffs && !inIt) notes.push("The playoff bracket didn't load, so every team counts as still in it.");
    if (thisSeason && !twoSets) notes.push('This league has no In-Season rankings, so this season is judged by your dynasty rankings. Pick a set on the Roster tab.');
    const warning = marketFormatWarning();
    if (warning) notes.push(`Market values: ${escapeHtml(warning)}`);
    const note = notes.length ? `<p class="mls-trade-ideas-note">${notes.join(' ')}</p>` : '';
    const choice = thisSeason && twoSets ? longTermHTML(seasonFirst) : '';
    if (!_ideas.length) {
        return `<p class="mls-trade-ideas-plan">${plan}</p>${choice}${note}` + message('Nothing worth offering right now: no 1-for-1 or 2-for-1 trade is fair by the market, good for you and good for them.');
    }
    const rows = _ideas.map((idea, i) => {
        const names = (list) => list.filter(a => !a.isPick), picks = (list) => list.filter(a => a.isPick).map(a => a.name);
        const trade = { give: names(idea.give).map(a => a.cleanName), get: names(idea.get).map(a => ({ cleanName: a.cleanName, pos: a.pos })),
            partner: idea.partner, reqs, picks: { give: picks(idea.give), get: picks(idea.get) } };
        const impactBy = (lens) => powerTradeImpact(scored, trade, (l) => power(l, lenses[lens].rankings));
        const mine = impactBy(idea.yourLens);
        const theirs = idea.theirLens === idea.yourLens ? mine : impactBy(idea.theirLens);
        return ideaHTML(idea, i, ideaReasons(idea, { teams: mine.teams, you: mine.you, partner: theirs.partner }, competing, { twoSets }), dynasty, thisSeason && twoSets);
    });
    return `<p class="mls-trade-ideas-plan">${plan} Each one is fair by the market and helps them too.</p>${choice}${note}<ul class="mls-trade-ideas-list">${rows.join('')}</ul>`;
}

// What the ideas aim for, and the switch that decides it. some: whether there are any.
function planLine(league, { dynasty, competing, alive, some }) {
    const so = (what) => (some ? `these ${what}` : `an idea has to ${what}`);
    if (!dynasty) return `${so('make your starting lineup better').replace(/^./, c => c.toUpperCase())}.`;
    const change = (word) => `<button type="button" class="btn-bare mls-trade-ideas-change" data-action="openCompetingSwitch" data-league-id="${escapeHtml(league.leagueId)}" aria-label="${word}: change on the Roster tab">${word}</button>`;
    if (!competing) return `You're ${change('Rebuilding')} here, so ${so('add future value')}.`;
    return alive ? `You're ${change('Competing')} here, so ${so('make your starting lineup better this season')}.`
        : `You're ${change('Competing')} here but out of this season's playoffs, so ${so("make next season's lineup better")}.`;
}

// The choice for a team playing for this season (Benton, 2026-12-26). Kept with the Trade Analyzer's settings, for every league.
function longTermHTML(seasonFirst) {
    const btn = (first, text) => `<button type="button" class="mls-segmented-btn${first === seasonFirst ? ' active' : ''}" data-action="setIdeasSeasonFirst" data-first="${first}" aria-pressed="${first === seasonFirst}">${text}</button>`;
    return `<div class="mls-trade-ideas-choice"><div class="mls-segmented" role="group" aria-label="What an idea may cost you long-term">${btn(false, 'Fair both ways')}${btn(true, 'This season first')}</div>
        <span>${seasonFirst ? 'Win now: an idea can cost you long-term.' : "Never lopsided against you long-term."}</span></div>`;
}
export async function setIdeasSeasonFirst(first) {
    if (first === !!State.tradeSettings.ideasSeasonFirst) return;
    updateTradeSetting('ideasSeasonFirst', first);
    await refreshTradeIdeas();
    body()?.querySelector('[data-action="setIdeasSeasonFirst"].active')?.focus({ preventScroll: true });
}

const signed = (n) => { const d = Math.round(n); return d === 0 ? 'even' : `${d > 0 ? '+' : '&minus;'}${Math.abs(d).toLocaleString('en-US')}`; };
const badge = (a) => (a.isPick ? PICK_BADGE_HTML : `<span class="badge pos-badge ${escapeHtml(a.pos)} mls-pos-badge-sizing">${escapeHtml(a.pos)}</span>`);
const side = (label, list) => `<dt>${label}</dt><dd class="mls-trade-idea-side">${list.map(a =>
    `<span class="mls-trade-idea-piece">${badge(a)} ${a.isPick ? escapeHtml(a.name) : playerNameHTML(a)}</span>`).join('')}</dd>`;

function ideaHTML(idea, i, why, dynasty, twoNumbers) {
    const mine = twoNumbers ? `By your rankings:<br>${signed(idea.own.diff)} this season, ${signed(idea.later ? idea.later.diff : 0)} long-term`
        : `${signed(idea.own.diff)} by your rankings`;
    // He counts as 0 by your rankings, here and in the Trade Analyzer, so the total beside this says more than you did.
    const missing = idea.give.filter(a => !a.isPick && !a.mine).map(a => escapeHtml(a.name));
    const unranked = missing.length ? `<br>${missing.join(' and ')} ${missing.length > 1 ? "aren't" : "isn't"} in your ${twoNumbers ? 'dynasty ' : ''}rankings, so ${missing.length > 1 ? 'they count' : 'he counts'} as 0${twoNumbers ? ' long-term' : ''}` : '';
    return `<li class="mls-trade-idea">
        <div class="mls-trade-idea-head"><strong>${escapeHtml(idea.partner)}</strong>${dynasty ? `<span class="mls-trade-idea-plan">${why.plan}</span>` : ''}</div>
        <dl class="mls-trade-idea-lines">${side('Give', idea.give)}${side('Get', idea.get)}
            <dt>You</dt><dd>${escapeHtml(why.you)}</dd><dt>Them</dt><dd>${escapeHtml(why.them)}</dd></dl>
        <div class="mls-trade-idea-foot"><span>Fair by the market${twoNumbers ? '. ' : ' &middot; '}${mine}${unranked}</span>
            <button type="button" class="btn btn-secondary mls-btn-sm" data-action="openTradeIdea" data-idx="${i}" aria-label="Open the trade with ${escapeHtml(idea.partner)} in the Trade Analyzer">Open</button></div>
    </li>`;
}

// Open: the trade in the Trade Analyzer below, analyzed, with its verdict on screen.
export async function openTradeIdea(i) {
    const idea = _ideas[i];
    if (!idea) return;
    openTrade({ team: idea.partner, get: idea.get, give: idea.give });
    rememberOpenedIdea({ partner: idea.partner, nextSeason: idea.yourLens === 'next', get: idea.get.map(a => a.name), give: idea.give.map(a => a.name) });
    // More analysis reads the rankings the idea was judged by: a Competing team out of its playoffs would otherwise be
    // told the trade is lopsided by this season's.
    setFairBasis(idea.yourLens === 'now' ? 'season' : 'dynasty', { focus: false });
    await runScout('trade');
    document.getElementById('tradeOutput')?.scrollIntoView({ block: 'start' });
}

// Back to ideas: the offer you opened, back on screen, or the top of the list when it's no longer in it.
export function backToTradeIdeas() {
    const el = fold();
    if (!el) return;
    el.open = true;
    const i = _ideas.findIndex(idea => idea.partner === openedIdea()?.partner);
    const btn = i >= 0 ? body().querySelector(`[data-action="openTradeIdea"][data-idx="${i}"]`) : el.querySelector('summary');
    (btn.closest('.mls-trade-idea') || el).scrollIntoView({ block: 'start' });
    btn.focus({ preventScroll: true });
}
