// --- TRADE ANALYZER: "AFTER THE TRADE" SECTION (improvements S14) ---
// Drawn under the trade verdict by runScout (js/mls/scout/engine.js). The math is in
// trade/lineupImpact.js; this file resolves the typed names to players, picks the rankings, and draws.
// Display only: nothing is saved, and the Lineup tab's lineup and locks don't change.
import { playerNameHTML } from '../../shared/ui/playerCard.js';
import { escapeHtml } from '../../shared/html.js';
import { normalizeName } from '../../shared/names.js';
import { slotDisplayName, tierTag } from '../constants.js';
import { State } from '../state.js';
import { rankingIndex } from '../helpers.js';
import { computePositionalPower, POWER_DEFAULT_REQS, POWER_POSITIONS } from '../power/shared.js';
import { futureRankText, futureMoreHTML, powerPicksNote, resolvePowerFuture, whenPowerAgesLoaded } from '../power/futureValue.js';
import { getPowerLeagueKind } from '../power/directionLabels.js';
import { activePowerRankings } from '../main.js';
import { SF_QB_NOTE } from '../rankings/nowAndLater.js';
import { isFullyMappedLeague } from '../scout/allLeaguesSearch.js';
import { getSleeperMetaByName, makeLeagueGetPos } from '../scout/waivers.js';
import { buildRankDisplayIndex } from '../scout/waiverScanner.js';
import { isDraftPickName } from './valueCurve.js';
import { FOLD_CHEVRON } from '../lineup/gameInfo.js';
import { hasUnvaluedPick, tradeSeasonSet, tradeVerdictNumbers, unknownNames } from './verdict.js';
import { tradeAnalysisBasis } from './fairSection.js';
import {
    FUTURE_COLUMN, lineupSlotCount, lineupSummaryText, lineupTradeChanges, POWER_COLUMNS,
    powerSummaryLines, powerTradeImpact, tradeHeadline, tradePartner
} from './lineupImpact.js';

// Notes that explain the screen to you, not the trade to your league: Export Trade (trade/export.js) leaves
// them out of the image. The rest (an empty slot, picks, unranked players) stay in it.
const forYou = (text) => `<span class="mls-trade-impact-help">${text}</span>`;
// How the numbers are worked out (what Future means, picks, injuries left out, a Market Consensus fallback): one
// "How this is worked out" (i) under the notes instead of a bullet each (improvements S19, round 5: on a phone the
// section ended in four bullets of explanation). Notes that need you (a typo, a player not yours) stay as bullets.
const about = (text) => `<span class="mls-trade-impact-help" data-about>${text}</span>`;
const INJURY_NOTE = about('Injuries and byes are left out: this compares your team for the rest of the season, not this week.');

const section = (title, body) => `
    <section class="mls-trade-impact" data-trade-impact>
        <div class="mls-trade-impact-head">${title}</div>
        ${body}
    </section>`;
const notesHTML = (notes) => {
    const shown = notes.filter(n => !n.includes('data-about')), explained = notes.filter(n => n.includes('data-about'));
    return (shown.length ? `<ul class="mls-trade-impact-notes">${shown.map(n => `<li>${n}</li>`).join('')}</ul>` : '')
        + (explained.length ? `
        <div class="mls-trade-impact-about">How this is worked out
            <div class="tooltip-container"><div class="tooltip-icon" aria-label="How this is worked out">i</div>
                <span class="tooltip-text">${explained.map(n => `<span class="mls-trade-impact-about-line">${n}</span>`).join('')}</span></div>
        </div>` : '');
};
const oneLine = (title, text) => section(title, `<div class="mls-trade-impact-empty">${text}</div>`);

const listNames = (names) => names.map(n => `<strong>${escapeHtml(n)}</strong>`).join(', ');

// getNames / giveNames: the Trade Analyzer's two lists as typed. Returns '' when there's nothing
// to show: no league, or a side with no players (draft picks only, or empty). In a Sleeper league whose picks
// were synced, picks count toward Future value (improvements S19, round 3), so a side of picks only is enough.
export async function buildTradeImpactHTML(league, getNames, giveNames, { getResults = null, giveResults = null } = {}) {
    if (!league) return '';
    const getTyped = getNames.filter(n => !isDraftPickName(n));
    const giveTyped = giveNames.filter(n => !isDraftPickName(n));
    const getPicks = getNames.filter(n => isDraftPickName(n));
    const givePicks = giveNames.filter(n => isDraftPickName(n));
    const picksCount = !!league.picks && isFullyMappedLeague(league);
    const hasSide = (players, picks) => players.length > 0 || (picksCount && picks.length > 0);
    if (!hasSide(getTyped, getPicks) || !hasSide(giveTyped, givePicks)) return '';
    const picks = getPicks.concat(givePicks);

    const fullLeague = isFullyMappedLeague(league) && !!league.globalPosMap;
    const title = fullLeague ? 'Power Rankings after the trade' : 'Your lineup after the trade';

    let meta = null;
    try { meta = await getSleeperMetaByName(); } catch (e) { meta = null; }
    const getPos = makeLeagueGetPos(league, meta);
    const rosIndex = rankingIndex(State.rosRankings);
    const nameOf = (typed, clean) => (rosIndex.get(clean) && rosIndex.get(clean).name) || typed;

    const notes = [];
    const rosterMap = league.globalRosterMap || {};
    const mine = new Set((league.roster || []).map(p => p.cleanName));
    const isMine = (clean) => mine.has(clean) || rosterMap[clean] === 'You';

    const unmatched = [], notYours = [], alreadyYours = [];
    const give = [];
    giveTyped.forEach(n => {
        const clean = normalizeName(n);
        if (!isMine(clean)) { (getPos(clean) === 'UNK' ? unmatched : notYours).push(n); return; }
        if (!give.some(g => g.cleanName === clean)) give.push({ cleanName: clean, name: nameOf(n, clean), pos: getPos(clean) });
    });
    const get = [];
    getTyped.forEach(n => {
        const clean = normalizeName(n);
        const pos = getPos(clean);
        if (pos === 'UNK') { unmatched.push(n); return; }
        if (isMine(clean)) { alreadyYours.push(n); return; }
        if (!get.some(g => g.cleanName === clean)) get.push({ cleanName: clean, name: nameOf(n, clean), pos });
    });
    if (unmatched.length) notes.push(forYou(`Couldn't match ${listNames(unmatched)} to a player, so ${unmatched.length > 1 ? 'they take' : 'he takes'} no spot.`));
    if (notYours.length) notes.push(forYou(`${listNames(notYours)} ${notYours.length > 1 ? "aren't" : "isn't"} on your roster, so ${notYours.length > 1 ? "they're" : "he's"} left out.`));
    if (alreadyYours.length) notes.push(forYou(`${listNames(alreadyYours)} ${alreadyYours.length > 1 ? 'are' : 'is'} already on your roster.`));
    if (picks.length) notes.push(`${listNames(picks)} ${picks.length > 1 ? 'are draft picks' : 'is a draft pick'}: no lineup spot.`);

    if (!hasSide(give, givePicks) || !hasSide(get, getPicks)) {
        return section(title, `<div class="mls-trade-impact-empty">No players on one side of this trade could be matched, so there's nothing to compare.</div>${notesHTML(notes)}`);
    }

    return fullLeague
        ? await powerSection(league, title, give, get, notes, { getResults, giveResults }, picksCount ? { give: givePicks, get: getPicks } : null)
        : manualSection(league, title, give, get, notes, getPos);
}

// --- Sleeper leagues: Power Rankings before and after ---
async function powerSection(league, title, give, get, notes, cards, tradedPicks) {
    // A dynasty league's In-Season set (improvements S23) scores Start, and the rooms with "I'm competing", as on the
    // Roster tab's table; Future stays on the dynasty set. All three are State.rosRankings without an In-Season set.
    // A league whose only rankings are its In-Season set (round 12) is scored by it, as the Roster tab's table is.
    const powered = activePowerRankings();
    const own = powered.rooms.length > 0 ? { ...powered } : null;
    // Which set gave what (round 5). Since S24 the headline's value is the In-Season one, beside the lineup it's
    // paired with, whenever the Trade Analyzer shows both values (the dynasty verdict is above, with the market's).
    const seasonValues = !!tradeSeasonSet();
    // With both values on screen (round 16, owner: "rely on the switch the user sees"), Ovr and the rooms follow "More
    // analysis"'s Value by switch, whose default is the Roster tab's choice ("I'm competing"); Start stays In-Season and
    // Future dynasty. There's no headline then, so no value to name.
    const dualSets = own && seasonValues && own.start !== own.future;
    if (dualSets) own.rooms = tradeAnalysisBasis(league) === 'season' ? own.start : own.future;
    let rankings = own ? own.rooms : State.rosRankings, via = 'by your ROS rankings';
    if (own && State.rosRankings.length === 0) via = 'by your In-Season rankings (no dynasty rankings loaded)';
    const powerOpts = own ? { startRankings: own.start, futureRankings: own.future } : {};
    if (dualSets) via = own.rooms === own.start ? 'Start, Ovr and position rooms by In-Season; Future by dynasty'
        : 'Start by In-Season; Ovr, position rooms and Future by dynasty';
    else if (own && own.start !== own.future) via = own.rooms === own.start
        ? 'Start, Ovr and position rooms by In-Season; value and Future by dynasty'
        : 'Start by In-Season; value, Ovr, position rooms and Future by dynasty';
    if (rankings.length === 0) {
        if (State.marketRankings.length === 0) {
            return oneLine(title, 'Load your ROS rankings (Roster tab) or market consensus data (Trade Finder below) to see how this trade changes your Power Rankings.');
        }
        rankings = State.marketRankings;
        via = 'by market consensus';
        notes.unshift(about('No ROS rankings loaded, so this uses market consensus. Upload ROS rankings on the Roster tab for your own board.'));
    }
    const idx = rankingIndex(rankings);
    const rosterMap = league.globalRosterMap || {};
    // A trade for picks only has no player to name the partner: the From drop-down's team, then.
    const partner = tradePartner(rosterMap, get.map(p => p.cleanName))
        || (get.length === 0 && tradedPicks ? (document.getElementById('tradeGetTeam')?.value || null) : null);
    const owners = new Set(get.map(p => rosterMap[p.cleanName]).filter(o => o && o !== 'You'));
    if (owners.size > 1) notes.push('The players you get come from more than one team, so only your team is shown.');

    // Dynasty and keeper leagues: the Roster tab's Future column, from the same source (rankings value x
    // Sleeper age, else dynasty Market Consensus). Waits for the ages, which the Roster tab loads lazily.
    let futureInfo = { future: null, label: 'none' };
    const dynasty = getPowerLeagueKind(league) === 'dynasty';
    if (dynasty) {
        try { await whenPowerAgesLoaded(); } catch (e) { /* resolvePowerFuture says what's left */ }
        futureInfo = resolvePowerFuture();
    }

    const reqs = Object.assign({}, POWER_DEFAULT_REQS, league.reqs || {});
    const impact = powerTradeImpact(league, { give: give.map(p => p.cleanName), get, partner, reqs, picks: tradedPicks },
        (l) => computePositionalPower(l, rankings, { future: futureInfo.future, ...powerOpts }));
    if (!impact) return oneLine(title, 'Not enough roster data to score this league yet. Try re-syncing it.');
    const hasFuture = Number.isFinite(impact.you.before.futureRank) && Number.isFinite(impact.you.after.futureRank);
    const columns = hasFuture ? [...POWER_COLUMNS, FUTURE_COLUMN] : POWER_COLUMNS;
    if (hasFuture) {
        notes.push(about(futureInfo.label === 'market'
            ? "<strong>Future</strong> is each roster's dynasty market consensus value (player ages from Sleeper couldn't be loaded), as on the Roster tab."
            : `<strong>Future</strong> is each roster's value from ${own && own.start !== own.future ? 'your dynasty rankings' : 'these rankings'}, adjusted for player age (from Sleeper), as on the Roster tab: younger players count a bit more, older players less.`));
        const picksNote = powerPicksNote(league, futureInfo.picks);
        if (picksNote) notes.push(about(picksNote));
    } else if (dynasty) {
        notes.push(about("Couldn't load player ages from Sleeper, so there's no Future column. Dynasty market consensus data (Trade Finder below) gives a fallback."));
    }

    // Which set the rooms read, by name (round 14: "these rankings" sat under a tile note naming the In-Season set).
    const roomsSet = rankings === State.marketRankings ? 'Market consensus'
        : own && (State.rosRankings.length === 0 || (own.start !== own.future && own.rooms === own.start)) ? 'your In-Season rankings'
        : own && own.start !== own.future ? 'your dynasty rankings' : 'your ROS rankings';
    const unranked = give.concat(get).filter(p => !idx.get(p.cleanName)).map(p => p.name);
    if (unranked.length) notes.push(`${listNames(unranked)} ${unranked.length > 1 ? "aren't" : "isn't"} in ${roomsSet}, so ${unranked.length > 1 ? 'they count' : 'he counts'} as unranked (almost no value).`);
    const holes = (side, whose) => side.newHoles.length
        ? [`Leaves ${whose} ${[...new Set(side.newHoles)].map(s => slotDisplayName(s)).join(' and ')} empty.`] : [];
    notes.unshift(...holes(impact.you, 'your'));
    notes.push(INJURY_NOTE);

    // Picks leaving show under the Future column's room only (roomTooltip); picks coming in are marked there by moved.
    const pickRows = (names) => (tradedPicks ? names : []).map(n => ({ name: n, pos: 'Pick' }));
    const youIn = new Set(get.map(p => p.cleanName)), youOut = give.concat(pickRows(tradedPicks ? tradedPicks.give : []));
    // The value verdict by the same rankings as these ranks (yours, or the market's when that's what's
    // loaded), and the lineup change, in one sentence (round 4).
    // No headline while a name matches no player, or while the market (when it's what's used) lacks a piece: the
    // banner above has no verdict then either (round 11).
    // The trade's values ("Your rankings") come from the dynasty set; without one, the market's (S23, round 12).
    const valueKey = own && State.rosRankings.length > 0 ? (seasonValues ? 'seasonValue' : 'userValue') : 'marketValue';
    const settled = cards.getResults && cards.giveResults && !unknownNames(cards.getResults, cards.giveResults).length
        && (valueKey !== 'marketValue' || cards.getResults.concat(cards.giveResults).every(r => r.marketMatched || (r.exportRow && r.exportRow.pos === 'Pick')))
        // ... or while a pick has no value (S38, round 3): the banner says Incomplete.
        && !hasUnvaluedPick(cards.getResults, cards.giveResults, valueKey.replace('Value', 'Matched'));
    const value = settled ? tradeVerdictNumbers(cards.getResults, cards.giveResults, valueKey) : null;
    // Short and the same in every Sleeper league (S24, rounds 4 and 5, owner: busy on a phone; "have Redraft leagues match"):
    // the summary as labeled lines, the source line in "How this is worked out", a shorter key. A league with both sets
    // has no headline either (the Now / Long-term tiles above carry the value); the others keep it, the only line there
    // that joins value and lineup.
    const dual = seasonValues && own;
    const headline = dual ? null : tradeHeadline(value, impact.you);
    notes.unshift(about(via.startsWith('by ') ? `Ranked ${via}.` : `Which rankings: ${via}.`));
    // Superflex QB prices for a 1QB-looking In-Season set (round 7).
    if (own && own.sfQbPrices) notes.splice(1, 0, about(SF_QB_NOTE.replaceAll('In-Season', '<span class="mls-nowrap">In-Season</span>')));
    const summary = summaryLines(impact.you, impact.teams, { pct: !headline });
    const key = `1 = strongest of ${impact.teams}. <span class="mls-trade-rank-up">Green</span> better, <span class="mls-trade-rank-down">red</span> worse.`;
    let body = `
        ${headline ? `<div class="mls-trade-impact-headline">${escapeHtml(headline)}</div>` : ''}
        ${summary}
        ${powerTable([impact.you], impact.teams, youIn, youOut, columns)}
        <div class="mls-trade-impact-key">${key}</div>`;
    if (impact.partner) {
        const pIn = new Set(give.map(p => p.cleanName));
        const pOut = get.filter(p => rosterMap[p.cleanName] === partner).concat(pickRows(tradedPicks ? tradedPicks.get : []));
        const pHoles = holes(impact.partner, 'their');
        body += `
        <details class="mls-trade-impact-partner">
            <summary class="chevron-summary">${FOLD_CHEVRON}<span>Their team: ${escapeHtml(partner)}</span></summary>
            ${summaryLines(impact.partner, impact.teams)}
            ${powerTable([impact.partner], impact.teams, pIn, pOut, columns)}
            ${notesHTML(pHoles)}
        </details>`;
    }
    return section(title, body + notesHTML(notes));
}

// A team's change as short labeled lines (S24, round 4): Lineup, Rooms, Future (powerSummaryLines).
const summaryLines = (side, teams, opts) =>
    `<dl class="mls-trade-impact-lines">${powerSummaryLines(side, teams, opts).map(l => `<div><dt>${l.label}</dt><dd>${escapeHtml(l.text)}</dd></div>`).join('')}</dl>`;

// One row per team: each column's rank before -> after (one number when it doesn't move). Each
// number opens the room after the trade, as the Roster tab's table does: players coming in marked +,
// players leaving listed underneath. With the Future column it's one rank per line on a phone (css/mls.css, improvements
// F76); the roles keep it a table for screen readers there.
function powerTable(sides, teams, incoming, leaving, columns) {
    const rows = sides.map(s => {
        const cells = columns.map(([label, key, room], col) => {
            const b = s.before[key], a = s.after[key];
            const cls = a < b ? 'mls-trade-rank-up' : a > b ? 'mls-trade-rank-down' : '';
            const text = a === b ? `${a}` : `${b}&rarr;${a}`;
            return `
            <td role="cell" class="${cls}">
                <div class="tooltip-container mls-tooltip-center">
                    <span class="mls-dotted-underline">${text}</span>
                    ${roomTooltip(s.after, label, room, incoming, leaving, col < 3)}
                </div>
            </td>`;
        }).join('');
        return `<tr role="row" class="${s.owner === 'You' ? 'mls-power-you' : ''}"><td role="cell" class="mls-power-manager"><span class="mls-power-owner">${escapeHtml(s.owner)}</span></td>${cells}</tr>`;
    }).join('');
    const short = sides.every(s => columns.every(([, key]) => s.before[key] < 10 && s.after[key] < 10)); // leaves more room for the name
    return `
        <div class="mls-power-table-wrap">
        <table class="mls-power-table mls-trade-impact-table${columns.includes(FUTURE_COLUMN) ? ' mls-trade-impact-future' : ''}${short ? ' is-short' : ''}" role="table">
            <thead role="rowgroup"><tr role="row"><th role="columnheader" class="mls-power-manager" title="Ranked 1-${teams}, 1 = strongest">Team</th>${columns.map(c => `<th role="columnheader"${c === FUTURE_COLUMN ? ' title="Future value: roster value adjusted for age - who holds up beyond this season"' : ''}>${c[0]}</th>`).join('')}</tr></thead>
            <tbody role="rowgroup">${rows}</tbody>
        </table>
        </div>`;
}

// A name in a tooltip: a player's opens his card, a pick's is only text.
const tipName = (p) => (p.isPick || p.pos === 'Pick' ? escapeHtml(p.name) : playerNameHTML(p));

function roomTooltip(team, label, room, incoming, leaving, opensRight) {
    if (room === 'future') return futureTooltip(team, incoming, leaving);
    const slotted = room === null && label === 'Start';
    const players = slotted ? team.starters
        : room ? team.players[room]
        : POWER_POSITIONS.flatMap(pos => team.players[pos]).sort((a, b) => a.rank - b.rank).slice(0, 8);
    const title = slotted ? 'Starting lineup after' : room ? `${room} room after` : 'Top of the roster after';
    let html = `<div class="tooltip-text mls-power-tooltip ${opensRight ? 'mls-power-tooltip-left' : 'mls-power-tooltip-right'}">`;
    html += `<div class="mls-power-tooltip-title">${title}</div>`;
    html += players.length === 0 ? `<div class="mls-power-tooltip-empty">No players rostered.</div>` : players.map(p => `
        <div class="mls-power-tooltip-row${incoming.has(p.cleanName) ? ' mls-trade-in' : ''}">
            <span class="mls-power-tooltip-name">${slotted ? `<span class="mls-power-tooltip-slot">${p.slot === 'SFLEX' ? 'SF' : slotDisplayName(p.slot)}</span>` : ''}${incoming.has(p.cleanName) ? '+ ' : ''}${tipName(p)}</span>
            <span class="mls-power-tooltip-rank">#${p.rank}${tierTag(p.tier)}</span>
        </div>`).join('');
    const out = room ? leaving.filter(p => p.pos === room) : leaving.filter(p => p.pos !== 'Pick');
    if (out.length) html += `<div class="mls-power-tooltip-more mls-trade-out">Leaving: ${out.map(p => tipName(p)).join(', ')}</div>`;
    return html + `</div>`;
}

// The Future column's room: the roster's top future values after the trade, with age, as the Roster tab's
// Future tooltip shows them.
function futureTooltip(team, incoming, leaving) {
    const players = (team.futurePlayers || []).slice(0, 8);
    let html = `<div class="tooltip-text mls-power-tooltip mls-power-tooltip-right">`;
    html += `<div class="mls-power-tooltip-title">Future value after</div>`;
    html += players.map(p => `
        <div class="mls-power-tooltip-row${incoming.has(p.cleanName) || p.moved ? ' mls-trade-in' : ''}">
            <span class="mls-power-tooltip-name">${incoming.has(p.cleanName) || p.moved ? '+ ' : ''}${tipName(p)}</span>
            <span class="mls-power-tooltip-rank">${futureRankText(p)}</span>
        </div>`).join('');
    html += futureMoreHTML(team.futurePlayers, players.length, escapeHtml);
    if (leaving.length) html += `<div class="mls-power-tooltip-more mls-trade-out">Leaving: ${leaving.map(p => tipName(p)).join(', ')}</div>`;
    return html + `</div>`;
}

// --- Manual leagues: your starters before and after ---
function manualSection(league, title, give, get, notes, getPos) {
    if (State.rosRankings.length === 0) {
        return oneLine(title, 'Load your ROS rankings (Roster tab) to see how this trade changes your starting lineup.');
    }
    if (!league.reqs || lineupSlotCount(league.reqs) === 0) {
        return oneLine(title, "Set this league's lineup slots (Active league requirements, Settings tab) to see how this trade changes your starting lineup.");
    }
    const byName = {};
    State.rosRankings.forEach(r => { if (r && r.cleanName && !byName[r.cleanName]) byName[r.cleanName] = r; });
    const display = buildRankDisplayIndex(State.rosRankings, getPos);
    const rankOf = (p) => (p && display[p.cleanName]) || null;
    const nameOf = (p) => (byName[p.cleanName] && byName[p.cleanName].name) || p.name || p.cleanName;
    const { rows } = lineupTradeChanges(league.reqs, league.roster || [], new Set(give.map(p => p.cleanName)), get,
        { getPos, rankOf: (p) => byName[p.cleanName] || null });

    const unranked = give.concat(get).filter(p => !byName[p.cleanName]).map(p => p.name);
    if (unranked.length) notes.push(`${listNames(unranked)} ${unranked.length > 1 ? "aren't" : "isn't"} in your ROS rankings, so ${unranked.length > 1 ? 'they only start' : 'he only starts'} when nobody else fits.`);
    notes.push(INJURY_NOTE);

    const rankText = (p) => {
        const d = rankOf(p);
        return d && d.posRank ? `${p.pos}${d.posRank}` : 'UR';
    };
    const line = (sign, p, cls) => `
            <div class="mls-trade-lineup-line ${cls}">
                <span class="mls-trade-lineup-sign" aria-hidden="true">${sign}</span>
                <span class="mls-trade-lineup-name">${p ? playerNameHTML({ id: p.id, name: nameOf(p), pos: p.pos, team: p.team }) : '<em>empty</em>'}</span>
                <span class="mls-trade-lineup-rank">${p ? rankText(p) : ''}</span>
            </div>`;
    const rowsHTML = rows.map(r => `
        <div class="mls-trade-lineup-row">
            <span class="mls-trade-lineup-slot">${r.slotType === 'SFLEX' ? 'SF' : slotDisplayName(r.slotType)}</span>
            <div class="mls-trade-lineup-change">
                ${line('&minus;', r.out, 'mls-trade-out')}${line('+', r.in, 'mls-trade-in')}
            </div>
        </div>`).join('');
    return section(title, `
        <div class="mls-trade-impact-via">by your ROS rankings</div>
        <div class="mls-trade-impact-summary">${escapeHtml(lineupSummaryText(rows, rankOf, nameOf))}</div>
        ${rowsHTML}
        ${notesHTML(notes)}`);
}

