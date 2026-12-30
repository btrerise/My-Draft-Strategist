// --- THE COMMISSIONER PAGE (improvements S71) ---
// Opened from the menu and from one line on the Dashboard, both only for someone who runs a league (sync marks it
// from Sleeper's is_owner, co-commissioners included). That decides what shows and protects nothing: all of it is public on
// Sleeper. Its tools are the weekly lineup check (S70, checkPage.js) and, for dynasty leagues, next season's rookie draft order (S71), here: the rules are js/shared/rookieOrder.js, Sleeper's side is
// orderData.js, sharing is share.js. Nothing here changes Sleeper; its API is read-only.
//
// Benton's choices (2026-12-29): four rules per league, Max PF with the finalists last to start with; the rule and the edits
// kept on the league object (league.draftOrder: { rule, season, moves, extras }; no storage key, so Backup has them); arrows
// that move a team in every round and an extra pick at the end of a round, with one Undo for all of it; and a list of later
// picks traded away, on the page but not in what's shared.
import { State } from '../state.js';
import { saveLeagues } from '../save.js';
import { showTab } from '../nav.js';
import { escapeHtml } from '../../shared/html.js';
import { SHARE_ICON } from '../../shared/ui/share.js';
import { ORDER_RULES, applyMoves, laterPicksTraded, ordinal, rookieOrder, rookieRounds, ruleById, slotList } from '../../shared/rookieOrder.js';
import { commishLeagues, loadOrderData, nextDraftSeason, orderInSeason } from './orderData.js';
import { checkActions, checkSummary, lineupLeagues, renderLineupCheck, showLatestWeek } from './checkPage.js';
import { candidateText, copyOrder, openOrderShare } from './share.js';

const icon = (body, size = 16) => `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
const CHEVRON = '<svg class="chevron" aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>';
const COPY = icon('<rect x="9" y="9" width="13" height="13" rx="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>');
const PENCIL = icon('<path d="M12 20h9"></path><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"></path>');
const UP = icon('<polyline points="18 15 12 9 6 15"></polyline>');
const DOWN = icon('<polyline points="6 9 12 15 18 9"></polyline>');
const SHIELD = icon('<path d="M12 2l8 4v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6z"></path><polyline points="9 12 11 14 15 10"></polyline>', 18);
const ARROW = icon('<polyline points="9 18 15 12 9 6"></polyline>');

// What's on screen, for this visit: the open league (undefined: not chosen yet), the league picked at the top when it was
// opened, the phone's round, editing. tool: 'check' or 'order' once you've tapped its button (null: the one in season).
const view = { tool: null, open: undefined, active: null, round: 1, editing: false, extra: {} }; // extra: the team and round chosen for an extra pick
const data = new Map(); // leagueId -> orderData's answer, or { error: true }

const leagueById = (id) => commishLeagues().find(l => l.leagueId === id);
const yearsText = (leagues) => { const years = new Set(leagues.map(nextDraftSeason)); return years.size === 1 ? `${[...years][0]} ` : ''; };

// The menu's item, all year, and the Dashboard's line: the lineup check during the season, then the draft order from the
// playoffs until the rookie draft (Benton's choices, S70 and S71). Leagues with no draft order keep the check to the end.
// Called as the Dashboard draws its cards, which every sync, add and delete does, and once the NFL week is known.
export function renderCommishLinks() {
    const leagues = commishLeagues();
    const nav = document.getElementById('commishNavBtn');
    const line = document.getElementById('commishLine');
    if (nav) nav.hidden = !leagues.length && !lineupLeagues().length;
    if (!line) return;
    const due = leagues.filter(l => orderInSeason(l));
    const check = due.length ? null : checkSummary(renderCommishLinks);
    const count = (n) => `${n} league${n === 1 ? '' : 's'}`;
    const text = due.length ? `${yearsText(due)}draft order &middot; ${count(due.length)}`
        : !check ? '' : check.total == null ? `Week ${check.week} lineup check`
        : check.total ? `Week ${check.week}: ${check.total} worth a look in ${count(check.leagues)}` : `Week ${check.week}: nothing to look at`;
    line.hidden = !text;
    line.innerHTML = !text ? '' : `${SHIELD}<span class="mls-week-summary-title">Commissioner</span>`
        + `<span class="mls-week-summary">${text}</span>`
        + `<span class="mls-week-summary-go">Open ${ARROW}</span>`;
}

// Your edits, unless they were for a draft that's been held since.
function editsOf(l, season) {
    const o = l.draftOrder;
    return o && o.season === season ? { moves: o.moves || [], extras: o.extras || [] } : { moves: [], extras: [] };
}
function saveOrder(l, d, change) {
    const next = { rule: ruleById(l.draftOrder?.rule).id, season: d.season, ...editsOf(l, d.season), ...change };
    if (next.rule === ORDER_RULES[0].id && !next.moves.length && !next.extras.length) delete l.draftOrder;
    else l.draftOrder = next;
    saveLeagues();
    renderCommishPage();
}

function orderOf(l, d) {
    const rule = ruleById(l.draftOrder?.rule);
    const base = rookieOrder({ rule: rule.id, league: d.league, rosters: d.rosters, winners: d.winners, winnerOf: (g) => d.results[g.m] ?? null });
    const { moves, extras } = editsOf(l, d.season);
    const slots = applyMoves(base.slots, moves);
    return {
        rule, state: base.state, base: base.slots, slots, moves, extras,
        edited: extras.length > 0 || slots.some((s, i) => s !== base.slots[i]),
        // Moves kept for teams whose own pick isn't set yet: they count once it is.
        waiting: [...new Set(moves.map(m => m.id))].filter(id => !base.slots.some(s => s.id === id)),
        rounds: rookieRounds({ slots, rounds: d.rounds, traded: d.traded, season: d.season, extras }),
    };
}

const teamName = (l, id) => l.teamNames?.[id] || `Team ${id}`;
const onPage = (l) => (id) => (id === l.rosterId ? 'You' : teamName(l, id));

export function renderCommishPage() {
    const card = document.getElementById('commishOrder');
    if (!card) return;
    const leagues = commishLeagues();
    // One tool at a time, with a button for each when you have both: the lineup check, until the draft order is in season.
    const both = leagues.length > 0 && lineupLeagues().length > 0;
    const tool = both ? view.tool || (leagues.some(l => orderInSeason(l)) ? 'order' : 'check') : lineupLeagues().length ? 'check' : 'order';
    const tools = document.getElementById('commishTools');
    tools.hidden = !both;
    tools.querySelectorAll('.segmented-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.tool === tool);
        b.setAttribute('aria-pressed', String(b.dataset.tool === tool));
    });
    document.getElementById('commishCheck').hidden = tool !== 'check';
    card.hidden = tool !== 'order';
    renderLineupCheck({ onWeek: renderCommishPage });
    if (card.hidden) { card.innerHTML = ''; return; }
    // It opens on the league picked at the top, if you run it, and follows it when you pick another; else on the first.
    const picked = State.activeLeagueId !== view.active && leagueById(State.activeLeagueId);
    view.active = State.activeLeagueId;
    const open = picked ? picked.leagueId : view.open === undefined || (view.open && !leagueById(view.open)) ? leagues[0]?.leagueId : view.open;
    if (open !== view.open) Object.assign(view, { open, round: 1, editing: false, extra: {} });
    // The button you used is redrawn: focus goes to its new copy, or to the league's name when it's gone.
    const from = card.contains(document.activeElement) ? document.activeElement : null;
    const key = from?.dataset.key;
    card.innerHTML = `
        <header class="card-header card-header-flush"><h3 id="commishOrderTitle"><span>${leagues.length ? `${yearsText(leagues) || 'Next '}rookie draft order` : 'For commissioners'}</span></h3></header>
        <p class="mls-commish-intro">${leagues.length ? 'The dynasty leagues you run. Nothing here changes Sleeper.'
            : 'For the leagues you run on Sleeper, co-commissioners included. None of your leagues here is one yet. If you run one, sync it on the Dashboard.'}</p>
        ${leagues.length ? '' : '<button type="button" class="btn btn-secondary" data-action="showTab" data-tab="setup">Go to the Dashboard</button>'}
        ${leagues.map(leagueHTML).join('')}`;
    if (from) {
        const next = (key && [...card.querySelectorAll('[data-key]')].find(e => e.dataset.key === key && !e.disabled)) || card.querySelector('.mls-commish-fold[aria-expanded="true"]');
        next?.focus({ preventScroll: true });
    }
    // After an error, Try again asks (or opening the league again), not every redraw.
    if (view.open && !data.get(view.open)?.error && document.getElementById('commishTab')?.classList.contains('active')) load(view.open);
}

function load(id) {
    loadOrderData(id).then(
        (d) => { if (data.get(id) === d) return; data.set(id, d); if (view.open === id) renderCommishPage(); },
        (err) => {
            const now = data.get(id);
            if (now && !now.error) return; // what's on screen is still good
            console.warn('Draft order failed:', err);
            data.set(id, { error: true });
            if (view.open === id) renderCommishPage();
        });
}

function leagueHTML(l) {
    const open = l.leagueId === view.open;
    const id = escapeHtml(l.leagueId);
    return `<div class="mls-commish-league">
        <h4><button type="button" class="btn-bare mls-commish-fold${open ? ' is-open' : ''}" data-action="commishToggle" data-key="fold-${id}" data-league-id="${id}" aria-expanded="${open}">
            ${CHEVRON}<span>${escapeHtml(l.name)}</span><small>${l.teamCount ? `${l.teamCount} teams` : ''}</small></button></h4>
        ${open ? `<div class="mls-commish-body">${bodyHTML(l, data.get(l.leagueId))}</div>` : ''}
    </div>`;
}

function bodyHTML(l, d) {
    if (!d) return '<p class="mls-commish-intro" role="status">Getting the order from Sleeper…</p>';
    if (d.error) return `<p class="mls-commish-intro" role="status">Couldn't get this league from Sleeper. Check your connection.</p>
        <button type="button" class="btn btn-secondary" data-action="commishRetry" data-key="retry">Try again</button>`;
    const o = orderOf(l, d);
    if (o.state === 'empty') return '<p class="mls-commish-intro">The order shows once this league has played a game.</p>';
    return view.editing && o.slots.length ? editHTML(l, d, o) : orderHTML(l, d, o);
}

function statusHTML(o) {
    if (o.state === 'final') return '<p class="mls-commish-note is-final"><b>Final.</b> Nothing left to play can change it.</p>';
    const numbers = (open) => o.slots.flatMap((s, i) => (!!s.open === open ? [i + 1] : []));
    const waiting = numbers(true), set = numbers(false);
    // Each game still to be played with its picks, once both its teams are known: "7 and 8 wait for the 3rd place game".
    const open = o.slots.filter(s => s.open);
    const games = open.every(s => s.game && s.candidates.length === 2) ? [...new Set(open.map(s => s.game))] : [];
    const waits = !games.length ? `${slotList(waiting)} wait${waiting.length === 1 ? 's' : ''} for the playoffs`
        : games.map((g, i) => `${slotList(waiting.filter(n => o.slots[n - 1].game === g))}${i ? '' : ' wait'} for the ${g}`).join(', ');
    const text = o.state === 'noBracket' ? 'Sleeper didn\'t send how the playoffs went, so this leaves them out.'
        : o.state === 'season' ? 'The playoffs aren\'t set yet, so this is by today\'s numbers and will change.'
        : `${set.length ? `Pick${set.length === 1 ? ` ${set[0]} is` : `s ${slotList(set)} are`} set. ` : ''}${waits}.`;
    return `<p class="mls-commish-note"><b>Provisional.</b> ${text}</p>`;
}

function orderHTML(l, d, o) {
    const name = onPage(l);
    const nm = (id) => escapeHtml(name(id));
    const rule = `<div class="mls-commish-rule"><label for="commishRule">Order by</label>
        <select id="commishRule" class="form-input" data-action="commishRule" data-key="rule" aria-describedby="commishRuleHelp">${ORDER_RULES.map(r => `<option value="${r.id}"${r === o.rule ? ' selected' : ''}>${r.label}</option>`).join('')}</select>
        <p id="commishRuleHelp">${o.rule.help}</p></div>`;
    if (o.state === 'noMaxPf') return `${rule}<p class="mls-commish-intro">Sleeper didn't send Max PF for this league. Reverse standings doesn't need it.</p>`;
    const byRecord = o.rule.id === 'standings';
    const roster = new Map(d.rosters.map(r => [r.roster_id, r.settings]));
    const stat = (id) => {
        const s = roster.get(id);
        return byRecord ? `${s.wins}\u2013${s.losses}${s.ties ? `\u2013${s.ties}` : ''}` : Math.round(s.ppts + (s.ppts_decimal || 0) / 100).toLocaleString('en-US');
    };
    const statName = byRecord ? 'Record' : 'Max PF';
    const round = Math.min(view.round, d.rounds);
    const extra = '<span class="mls-commish-from">Extra pick</span>';

    // Phones: one round at a time, who picks and where the pick came from.
    const phoneRow = (p) => `<tr${p.open ? ' class="is-open"' : ''}><td class="mls-commish-pick">${p.label}</td>${p.open
        ? `<td colspan="2">${p.open}<span class="mls-commish-from">${escapeHtml(candidateText(p.candidates, name))}</span></td>`
        : `<td><span${p.holder !== p.team ? ' class="mls-commish-traded"' : ''}>${nm(p.holder)}</span>${p.extra ? extra : p.holder !== p.team ? `<span class="mls-commish-from">from ${p.team === l.rosterId ? 'you' : nm(p.team)}</span>` : ''}</td><td class="mls-commish-stat">${p.extra ? '' : stat(p.team)}</td>`}</tr>`;
    const phone = `<div class="mls-commish-phone">
        ${d.rounds > 1 ? `<div class="segmented" role="group" aria-label="Round">${o.rounds.map(r => `<button type="button" class="segmented-btn${r.round === round ? ' active' : ''}" data-action="commishRound" data-round="${r.round}" data-key="round-${r.round}" aria-pressed="${r.round === round}">${d.rounds > 4 ? r.round : `Round ${r.round}`}</button>`).join('')}</div>` : ''}
        <table class="mls-commish-table"><thead><tr><th scope="col">Pick</th><th scope="col">Team</th><th scope="col" class="mls-commish-stat">${statName}</th></tr></thead>
        <tbody>${o.rounds[round - 1].picks.map(phoneRow).join('')}</tbody></table></div>`;

    // Wider: a row per team, a column per round.
    const cell = (p) => (p.holder === p.team ? '<span class="mls-commish-own">own</span>' : `<span class="mls-commish-traded">${nm(p.holder)}</span>`);
    const wideRow = (s, i) => (s.open
        ? `<tr class="is-open"><td class="mls-commish-pick">${i + 1}</td><td colspan="${d.rounds + 2}">${s.label}<span class="mls-commish-from">${escapeHtml(candidateText(o.rounds[0].picks[i].candidates, name))}</span></td></tr>`
        : `<tr><td class="mls-commish-pick">${i + 1}</td><td>${nm(s.id)}</td><td class="mls-commish-stat">${stat(s.id)}</td>${o.rounds.map(r => `<td>${cell(r.picks[i])}</td>`).join('')}</tr>`);
    const extras = o.rounds.flatMap(r => r.picks.filter(p => p.extra));
    const wide = `<div class="mls-commish-wide">
        <table class="mls-commish-table"><thead><tr><th scope="col"><span class="sr-only">Slot</span></th><th scope="col">Team</th><th scope="col" class="mls-commish-stat">${statName}</th>${o.rounds.map(r => `<th scope="col">Round ${r.round}</th>`).join('')}</tr></thead>
        <tbody>${o.slots.map(wideRow).join('')}${extras.map(p => `<tr><td class="mls-commish-pick">${p.label}</td><td colspan="${d.rounds + 2}">${nm(p.team)}${extra}</td></tr>`).join('')}</tbody></table></div>`;

    const later = laterPicksTraded(d.traded, d.season);
    const edits = [o.edited ? 'With your edits.' : '', o.waiting.length ? `Your move of ${o.waiting.map(id => (id === l.rosterId ? 'your own team' : nm(id))).join(', ')} counts once that pick is set.` : ''].filter(Boolean).join(' ');
    const edited = edits ? `<p class="mls-commish-intro">${edits}</p>` : '';
    return `${rule}${statusHTML(o)}${edited}${phone}${wide}
        <div class="mls-commish-actions">
            <button type="button" class="btn btn-primary" data-action="commishShare" data-key="share" data-umami-event="Share" data-umami-event-where="commish">${SHARE_ICON}<span>Share image</span></button>
            <button type="button" class="btn btn-secondary" data-action="commishCopy" data-key="copy">${COPY}<span>Copy text</span></button>
            <button type="button" class="btn btn-secondary" data-action="commishEdit" data-key="edit">${PENCIL}<span>Edit order</span></button>
        </div>
        ${later.length ? `<div class="mls-commish-later"><h5>Later picks traded away</h5><ul>${later.map(t => `<li><b>${nm(t.id)}</b>: ${t.picks.map(p => `${p.season} ${ordinal(p.round)}`).join(', ')}</li>`).join('')}</ul></div>` : ''}`;
}

function editHTML(l, d, o) {
    const nm = (id) => escapeHtml(onPage(l)(id));
    const was = (id) => o.base.findIndex(s => s.id === id) + 1;
    const slot = (n) => `1.${String(n).padStart(2, '0')}`;
    const movedIds = new Set(o.moves.map(m => m.id));
    const row = (s, i) => {
        if (s.open) return `<li class="is-open"><span class="mls-commish-pick">${slot(i + 1)}</span><span class="mls-commish-who">${s.label}</span></li>`;
        const arrow = (step, svg, word) => `<button type="button" class="btn btn-secondary" data-action="commishMove" data-roster-id="${s.id}" data-slot="${i + 1 + step}" data-key="move-${s.id}-${word}" aria-label="Move ${nm(s.id)} ${word}"${i + step < 0 || i + step >= o.slots.length ? ' disabled' : ''}>${svg}</button>`;
        return `<li><span class="mls-commish-pick">${slot(i + 1)}</span><span class="mls-commish-who">${nm(s.id)}${movedIds.has(s.id) && was(s.id) !== i + 1 ? `<span class="mls-commish-from">Moved from ${slot(was(s.id))}</span>` : ''}</span><span class="mls-commish-arrows">${arrow(-1, UP, 'up')}${arrow(1, DOWN, 'down')}</span></li>`;
    };
    const extras = o.rounds.flatMap(r => r.picks.filter(p => p.extra));
    const teams = d.rosters.map(r => r.roster_id).sort((a, b) => onPage(l)(a).localeCompare(onPage(l)(b)));
    return `<p class="mls-commish-intro">For house rules. A move counts in every round.</p>
        <ol class="mls-commish-edit">${o.slots.map(row).join('')}
        ${extras.map(p => `<li><span class="mls-commish-pick">${p.label}</span><span class="mls-commish-who">${nm(p.team)}<span class="mls-commish-from">Extra pick</span></span><button type="button" class="btn btn-secondary" data-action="commishRemoveExtra" data-index="${p.index}" aria-label="Remove ${nm(p.team)}'s extra pick ${p.label}">Remove</button></li>`).join('')}</ol>
        <div class="mls-commish-add" role="group" aria-label="Add an extra pick">
            <div><label for="commishExtraTeam">Extra pick for</label><select id="commishExtraTeam" class="form-input" data-action="commishExtraPick" data-extra="team">${teams.map(id => `<option value="${id}"${id === view.extra.team ? ' selected' : ''}>${nm(id)}</option>`).join('')}</select></div>
            <div><label for="commishExtraRound">At the end of</label><select id="commishExtraRound" class="form-input" data-action="commishExtraPick" data-extra="round">${o.rounds.map(r => `<option value="${r.round}"${r.round === view.extra.round ? ' selected' : ''}>Round ${r.round}</option>`).join('')}</select></div>
            <button type="button" class="btn btn-secondary" data-action="commishAddExtra" data-key="add">Add</button>
        </div>
        <div class="mls-commish-actions">
            <button type="button" class="btn btn-primary" data-action="commishDone" data-key="edit">Done</button>
            <button type="button" class="btn btn-secondary" data-action="commishUndo" data-key="undo"${o.moves.length || o.extras.length ? '' : ' disabled'}>Undo all edits</button>
        </div>`;
}

// The open league with its data, for the actions below.
function current() {
    const l = leagueById(view.open), d = data.get(view.open);
    return l && d && !d.error ? { l, d, o: orderOf(l, d) } : null;
}
function shareView({ l, d, o }) {
    return { league: l.name, season: d.season, rule: o.rule.label, edited: o.edited, provisional: o.state !== 'final', rounds: o.rounds, name: (id) => teamName(l, id) };
}

export const commishActions = {
    ...checkActions,
    // The Dashboard's line opens the tool it's about, whatever was open here before.
    commishOpen() { view.tool = null; showLatestWeek(); showTab('commish'); },
    commishTool() { view.tool = this.dataset.tool; renderCommishPage(); },
    commishToggle() {
        const id = this.dataset.leagueId;
        if (data.get(id)?.error) data.delete(id);
        Object.assign(view, { open: view.open === id ? null : id, round: 1, editing: false, extra: {} });
        renderCommishPage();
    },
    commishRetry() {
        loadOrderData(view.open, { force: true }).catch(() => {}); // the redraw's load waits for this one, and shows how it went
        data.delete(view.open);
        renderCommishPage();
    },
    commishRound() { view.round = Number(this.dataset.round); renderCommishPage(); },
    commishEdit() { view.editing = true; renderCommishPage(); },
    commishDone() { view.editing = false; renderCommishPage(); },
    commishMove() {
        const c = current();
        if (!c) return;
        const id = Number(this.dataset.rosterId), slot = Number(this.dataset.slot);
        const before = c.o.moves[c.o.moves.length - 1]?.id === id ? c.o.moves.slice(0, -1) : c.o.moves; // the same team again: one move
        const moves = [...before, { id, slot }];
        const same = applyMoves(c.o.base, moves).every((s, i) => s === c.o.base[i]);
        // A move that's waiting for its team's pick to be set isn't in the order, so it's no reason to drop it.
        saveOrder(c.l, c.d, { moves: same ? moves.filter(m => c.o.waiting.includes(m.id)) : moves });
    },
    commishAddExtra() {
        const c = current();
        if (!c) return;
        const id = Number(document.getElementById('commishExtraTeam').value), round = Number(document.getElementById('commishExtraRound').value);
        saveOrder(c.l, c.d, { extras: [...c.o.extras, { id, round }] });
    },
    commishRemoveExtra() {
        const c = current();
        if (c) saveOrder(c.l, c.d, { extras: c.o.extras.filter((_, i) => i !== Number(this.dataset.index)) });
    },
    commishUndo() { const c = current(); if (c) saveOrder(c.l, c.d, { moves: [], extras: [] }); },
    commishShare() { const c = current(); if (c) openOrderShare(shareView(c), this); },
    commishCopy() { const c = current(); if (c) copyOrder(shareView(c), this); },
};
export const commishChangeActions = {
    commishExtraPick() { view.extra[this.dataset.extra] = Number(this.value); },
    commishRule() { const c = current(); if (c) saveOrder(c.l, c.d, { rule: this.value }); },
};
