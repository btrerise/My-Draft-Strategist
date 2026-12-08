// --- CLINCH WATCH: THE SCOREBOARD SECTION (improvements S59) ---
// In the last two regular-season weeks, a section above League Scoreboard (under the Final Window while it's there):
// one card per league whose playoff spot, or bye once the spot is safe, is still open, with what has to happen in words
// (sim/clinch.js), your chance if you win and if you lose, and up to two other games to root for with their live score.
// Leagues already settled share one line under the cards. The numbers are S55's (sim/playoffOdds.js clinchFor): the
// section appears once they're in and redraws as they re-run with live scores.
//
// Owner's choices (2026-12-08, from the proposals page): the Scoreboard is its home and the Dashboard card's line leads
// here; byes too, one race a league; "points for" as Sleeper says it; the name. Usability pass: paid leagues first, then
// the closest race; the order holds for the visit, so cards don't jump as scores come in; never a table of results.
import { escapeHtml } from '../../shared/html.js';
import { RUNS, clinchFor, teamNameOf } from '../sim/playoffOdds.js';
import { branchLabel, branchesOf, cardLines, scenarioLines } from '../sim/clinch.js';
import { clinchBadgeMarkup, paidBadgeMarkup } from '../badges.js';
import { recordLineText } from './scoreboard.js';

export const CLINCH_ICON = '<svg class="mls-cw-icon" aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"></path><line x1="4" y1="22" x2="4" y2="15"></line></svg>';

// The order cards were first shown in this visit (leagueId -> place), so a re-run doesn't reshuffle them.
const shownOrder = new Map();

const nameHTML = (l) => (rid) => `<strong>${escapeHtml(teamNameOf(l, rid))}</strong>`;
const pointsOf = (e) => (typeof e.custom_points === 'number' ? e.custom_points : (Number(e.points) || 0));
const fmt = (n) => (Number(n) || 0).toFixed(1);

// Which chip a race gets: the bye, a spot your win settles (or that's still open two weeks out), or one that needs help.
export function chipKind(sc) {
    if (!sc || !sc.race) return null;
    if (sc.race === 'bye') return 'bye';
    const n = sc.win && sc.win.needs;
    if (n && n.kind !== 'in') return 'help';
    if (!n && sc.win && sc.win.share < 0.5) return 'help';
    return 'spot';
}

// Every league's scenario this week, split into races (cards) and settled leagues, in the card order.
export function clinchList(leagues) {
    const races = [], settled = [];
    leagues.forEach(l => {
        const sc = clinchFor(l);
        if (!sc) return;
        (sc.race ? races : settled).push({ league: l, sc });
    });
    // Owner's backup pass: a paid long shot (3%) sat above a free coin flip. Races under 5% or over 95% go last, then
    // paid first, then the closest.
    const chanceOf = (x) => {
        const b = branchesOf(x.sc).map(y => y.b);
        return b.length ? b.reduce((a, y) => a + y.share, 0) / b.length : 0.5;
    };
    const fringe = (x) => (chanceOf(x) < 0.05 || chanceOf(x) > 0.95 ? 1 : 0);
    races.sort((a, b) => (fringe(a) - fringe(b)) || (Number(!!b.league.paid) - Number(!!a.league.paid)) || (Math.abs(chanceOf(a) - 0.5) - Math.abs(chanceOf(b) - 0.5)));
    races.forEach(x => { if (!shownOrder.has(x.league.leagueId)) shownOrder.set(x.league.leagueId, shownOrder.size); });
    races.sort((a, b) => shownOrder.get(a.league.leagueId) - shownOrder.get(b.league.leagueId));
    return { races, settled };
}

// A game to root for, with its score once the week has started: "Root for A over B · 71.4–64.0".
function rootHTML(l, root, matchups, started) {
    const name = nameHTML(l);
    const byRid = new Map((matchups || []).map(e => [e.roster_id, e]));
    return root.map(g => {
        const a = byRid.get(g.winner), b = byRid.get(g.loser);
        const score = started && a && b ? `<span class="mls-cw-live${pointsOf(a) > pointsOf(b) ? ' is-going' : (pointsOf(a) < pointsOf(b) ? ' is-not' : '')}">${fmt(pointsOf(a))}–${fmt(pointsOf(b))}</span>` : '';
        return `<p class="mls-cw-root"><span>Root for ${name(g.winner)} over ${name(g.loser)}</span>${score}</p>`;
    }).join('');
}

// The chances, one a branch: "Win In · Lose 38%", or with the median game "Win both 44% · Split 26% · Lose both Out".
function splitHTML(sc) {
    const cell = ({ verb, b }) => {
        const text = branchLabel(sc, b);
        // Proved: green for in, red for out; otherwise the chance's own color (a 58% that hinges on points for is green).
        const good = b.needs && b.needs.kind === 'in' ? true : (b.needs && b.needs.kind === 'out' ? false : b.share >= 0.5);
        return `<span class="mls-cw-branch"><span class="mls-cw-branch-label">${verb}</span> <b class="mls-week-chance ${good ? 'is-fav' : 'is-dog'}">${escapeHtml(text)}</b></span>`;
    };
    return `<div class="mls-cw-split">${branchesOf(sc).map(cell).join('')}</div>`;
}

function cardHTML({ league: l, sc }, matchupsOf, started) {
    // What has to happen, a line a result (settled ones are in the boxes below), and the points-for gaps once.
    const { lines, pf } = cardLines(sc, nameHTML(l));
    const record = recordLineText(l.record);
    return `<li class="mls-cw-card">
        <button type="button" class="btn-bare mls-cw-head" data-action="openLeagueLineup" data-league-id="${escapeHtml(l.leagueId)}" aria-label="${escapeHtml(l.name || 'Unnamed league')}: open its lineup">
            <span class="mls-week-line-name">${l.paid ? paidBadgeMarkup() + ' ' : ''}<span class="mls-week-name">${escapeHtml(l.name || 'Unnamed league')}</span></span>${record ? `<span class="mls-cw-record">${escapeHtml(record)}</span>` : ''}${clinchBadgeMarkup(chipKind(sc))}
        </button>
        ${lines.map(x => `<p class="mls-cw-line"><strong>${escapeHtml(x.verb)}:</strong> ${x.text}</p>`).join('')}
        ${pf ? `<p class="mls-cw-pf">Points for: ${pf}.</p>` : ''}
        ${splitHTML(sc)}
        ${sc.root.length ? rootHTML(l, sc.root, matchupsOf(l), started) : ''}
    </li>`;
}

// The settled leagues, folded to one line (owner's backup pass: 14 names in one paragraph was the longest thing in the
// section): "13 other leagues settled: 5 clinched (1 with a bye), 5 eliminated, 3 all but settled", the names inside.
function settledHTML(settled) {
    if (!settled.length) return '';
    const of = (kinds) => settled.filter(x => kinds.includes(x.sc.settled));
    const names = (list, tag = () => '') => list.map(x => `${escapeHtml(x.league.name || 'Unnamed league')}${tag(x)}`).join(', ');
    const clinched = of(['clinched', 'bye']), out = of(['eliminated']), near = of(['lock', 'longshot']);
    const counts = [
        clinched.length ? `${clinched.length} clinched${of(['bye']).length ? ` (${of(['bye']).length} with a bye)` : ''}` : '',
        out.length ? `${out.length} eliminated` : '',
        near.length ? `${near.length} all but settled` : '',
    ].filter(Boolean).join(', ');
    const rows = [
        clinched.length ? `<li><strong>Clinched:</strong> ${names(clinched, x => (x.sc.settled === 'bye' ? ' (bye)' : ''))}</li>` : '',
        out.length ? `<li><strong>Eliminated:</strong> ${names(out)}</li>` : '',
        near.length ? `<li><strong>All but settled:</strong> ${names(near, x => (x.sc.settled === 'lock' ? ' (in, &gt;99%)' : ' (out, &lt;1%)'))}</li>` : '',
    ].join('');
    const n = settled.length;
    return `<details class="mls-cw-settled"><summary>${n} other league${n === 1 ? '' : 's'} settled: ${counts}</summary><ul>${rows}</ul></details>`;
}

/**
 * The section's parts, or null when no league has a race open. leagues: your Sleeper leagues; matchupsOf(l): this
 * week's raw matchups (for the root-for scores); started: games have kicked off this week.
 */
export function clinchWatchModel(leagues, { matchupsOf = () => null, started = false } = {}) {
    const { races, settled } = clinchList(leagues);
    if (!races.length) return null;
    const n = races.length;
    const summary = `${n} league${n === 1 ? '' : 's'} on the line`;
    const how = `<p class="text-helper mls-cw-note">Chances from ${RUNS.toLocaleString('en-US')} runs of the weeks left${started ? ", with this week's scores so far" : ''}. ${races.some(x => x.sc.exact) ? 'The words go by the records; points for breaks a tie, as Sleeper seeds.' : 'In the last week, what has to happen is spelled out.'}</p>`;
    const body = `<ul class="mls-cw-list">${races.map(x => cardHTML(x, matchupsOf, started)).join('')}</ul>${settledHTML(settled)}${how}`;
    return { summary, body, races };
}

// One Final Window card's addition: the chip and what the matchup decides, in one line.
export function finalWindowClinch(l) {
    const sc = clinchFor(l);
    if (!sc || !sc.race) return null;
    const lines = scenarioLines(sc, nameHTML(l));
    const what = sc.race === 'bye' ? 'Bye' : 'Playoff spot';
    const line = lines.length ? lines.join(' ')
        : `${what}: ${escapeHtml(branchesOf(sc).map(x => `${branchLabel(sc, x.b)} if you ${x.when}`).join(', '))}.`;
    return { chip: clinchBadgeMarkup(chipKind(sc)), line };
}
