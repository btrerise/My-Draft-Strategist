// --- SHARE ROSTER (improvements S39) ---
// The Roster tab's "Share roster": your whole roster, grouped by position (QB, RB, WR, TE, K, DEF, then any other),
// with each player's team, bye week and injury, taxi and IR marked, for trade talk and league chats. As an image (drawn
// like Export Lineup's, js/mls/trade/export.js) or as text. Your own ranks are left out unless "Show my ranks" is on.
//
// The button opens a sheet (js/shared/ui/sheet.js) that draws the image first and shows it. Its Share image button then
// shares the finished file inside that tap: navigator.share needs a fresh tap (transient activation), which a drawing
// that takes a second or two would use up. Where files can't be shared (navigator.canShare({ files }) is false or
// missing, as on most computers) the button saves the PNG instead. Share text opens the share sheet with the text, or
// copies it where there's no share sheet.
//
// Another team's roster (improvements S66): the share icon on each Power Rankings row opens the same sheet for that team.
// The sync keeps only who has each player, so the team is asked of Sleeper on the tap (one request) and nothing more is
// stored: every league mate's teams and injuries would make the saved leagues about 40% bigger (measured on 19 leagues).
// It's then handled as a league whose `roster` is theirs and whose `sharedTeam` is the team's name.
import { escapeHtml } from '../../shared/html.js';
import { getByeWeek } from '../../shared/data/byes.js';
import { State } from '../state.js';
import { rankingIndex, getActiveLeague, rosterPlayersFrom } from '../helpers.js';
import { getSleeperLeagueRosters, getSleeperPlayerMap } from '../../shared/api/sleeper.js';
import { makeOwnerOf } from '../power/pastTrades.js';
import { leagueRankDisplayIndex, displayRanksFor } from '../rankings/displayRanks.js';
import { injuryBadgeMarkup } from '../badges.js';
import { showToast } from '../../shared/ui/toast.js';
import { flashButton } from '../../shared/ui/flashButton.js';
import { openSheet } from '../../shared/ui/sheet.js';
import { SHARE_DATA } from '../../shared/ui/share.js';
import { exportFileName } from '../../shared/exportName.js';
import { ensureHtml2Canvas } from '../../shared/ui/scriptLoader.js';
import { useProportionalDigits, EXPORT_WINDOW, fitClonedPseudoElements } from '../../shared/ui/exportImage.js';

const POS_ORDER = ['QB', 'RB', 'WR', 'TE', 'K', 'DEF'];

// The roster as groups: [{ pos, players: [{ name, team, bye, inj, taxi, ir, posRank, posTier }] }], each group in your
// ROS order (unranked players after, by name), positions in the usual order. Ranks are null without ROS rankings.
export function rosterShareGroups(league) {
    const roster = (league && league.roster) || [];
    const index = State.rosRankings.length ? rankingIndex(State.rosRankings) : null;
    const display = index ? leagueRankDisplayIndex(league, State.rosRankings) : null;
    const byPos = new Map();
    roster.forEach(p => {
        const o = index ? index.get(p.cleanName) : null;
        const shown = index ? displayRanksFor(display, p.cleanName, { posRank: o ? o.posRank : 999, posTier: o ? (o.posTier ?? o.tier ?? null) : null }) : null;
        const row = {
            name: p.name,
            team: p.team || '',
            bye: getByeWeek(p.team, State.currentNflSeason) || null,
            // Sleeper's IR slot says IR already; the injury itself shows when it's something else.
            inj: p.inj && !(p.isReserve && p.inj === 'IR') ? p.inj : null,
            taxi: !!p.isTaxi,
            ir: !!p.isReserve,
            rank: o ? o.rank : 999,
            posRank: shown && shown.posRank != null && shown.posRank !== 999 ? shown.posRank : null,
            posTier: shown ? shown.posTier ?? null : null,
        };
        if (!byPos.has(p.pos)) byPos.set(p.pos, []);
        byPos.get(p.pos).push(row);
    });
    const order = [...POS_ORDER.filter(pos => byPos.has(pos)), ...[...byPos.keys()].filter(pos => !POS_ORDER.includes(pos)).sort()];
    return order.map(pos => ({
        pos,
        players: byPos.get(pos).sort((a, b) => (a.rank - b.rank) || a.name.localeCompare(b.name)),
    }));
}

const leagueTitle = (league) => (league && league.name ? league.name : 'My roster');
// The scoring, so whoever reads it can judge the players ("Redraft 1QB PPR"; owner, 2026-12-12).
const leagueFormat = (league) => (league && league.formatBadge ? String(league.formatBadge).trim() : '');
// "Dana's", "Rancor Wranglers'".
const possessive = (name) => `${name}${/s$/i.test(name) ? "'" : "'s"}`;
const rankText = (pos, p) => p.posRank != null ? `${pos}${p.posRank}${Number.isFinite(p.posTier) && p.posTier > 0 ? ` T${p.posTier}` : ''}` : 'UR';

// The text for a group chat. One line per player: "Justin Jefferson, MIN, bye 6, Q" (then IR or taxi when so).
export function rosterShareText(league, { ranks = false } = {}) {
    const groups = rosterShareGroups(league);
    const count = groups.reduce((n, g) => n + g.players.length, 0);
    const format = leagueFormat(league);
    const lines = [`${leagueTitle(league)}${format ? ` (${format})` : ''}: ${league.sharedTeam ? `${possessive(league.sharedTeam)} roster` : 'my roster'} (${count})`];
    groups.forEach(g => {
        lines.push('', `${g.pos} (${g.players.length})`);
        g.players.forEach(p => {
            const notes = [p.inj, p.ir ? 'IR' : '', p.taxi ? 'taxi' : ''].filter(Boolean);
            lines.push(`${ranks ? `${rankText(g.pos, p)}: ` : ''}${[p.name, p.team, p.bye ? `bye ${p.bye}` : '', ...notes].filter(Boolean).join(', ')}`);
        });
    });
    // The app's name and link (owner, 2026-12-12); ?ref=share is counted once by the analytics loader (K3).
    lines.push('', `Shared from My Lineup Strategist: ${SHARE_DATA.mls.url}`);
    return lines.join('\n');
}

// The image's content: a title, then one group per position under a divider like the bench's Taxi Squad one.
export function rosterShareHTML(league, { ranks = false } = {}) {
    const groups = rosterShareGroups(league);
    const count = groups.reduce((n, g) => n + g.players.length, 0);
    const row = (pos, p) => `
        <div class="mls-roster-share-row">
            <span class="badge pos-badge ${escapeHtml(pos)} mls-pos-badge-sizing">${escapeHtml(pos)}</span>
            <span class="mls-roster-share-name">${escapeHtml(p.name)}</span>
            ${p.inj ? injuryBadgeMarkup(p.inj) : ''}${p.ir ? '<span class="badge ir-slot-badge">IR</span>' : ''}${p.taxi ? '<span class="badge taxi-badge">TAXI</span>' : ''}
            <span class="mls-roster-share-meta">${ranks ? `<span class="badge mls-rank-badge">${escapeHtml(rankText(pos, p))}</span>` : ''}${p.team ? `<span class="badge">${escapeHtml(p.team)}</span>` : ''}<span class="mls-roster-share-bye">${p.bye ? `Bye ${p.bye}` : ''}</span></span>
        </div>`;
    // Another team's image leads with the team, then the league it's in.
    const title = (league && league.sharedTeam) || leagueTitle(league);
    const under = [league && league.sharedTeam ? leagueTitle(league) : '', leagueFormat(league)].filter(Boolean).map(escapeHtml).join(' &middot; ');
    return `
        <div class="mls-roster-share-title"><span>${escapeHtml(title)}${under ? `<span class="mls-roster-share-format">${under}</span>` : ''}</span><span class="mls-roster-share-count">${count} players</span></div>
        ${groups.map(g => `<div class="mls-roster-share-group"><span class="mls-roster-share-rule"></span><span>${escapeHtml(g.pos)} &middot; ${g.players.length}</span><span class="mls-roster-share-rule"></span></div>${g.players.map(p => row(g.pos, p)).join('')}`).join('')}
        <div class="mls-roster-share-brand"><img src="/images/mls-favicon.svg" alt="" width="24" height="24"><strong>My Lineup Strategist</strong><span>mydraftstrategist.com/lineup</span></div>`;
}

async function asPngImage(img) {
    try {
        await img.decode();
        const size = img.width * 2;
        const c = document.createElement('canvas');
        c.width = c.height = size;
        c.getContext('2d').drawImage(img, 0, 0, size, size);
        img.src = c.toDataURL('image/png');
        await img.decode();
    } catch { /* no logo: the name still shows */ }
}

// Draws the image: a 480px card, as Export Lineup's (M17: the same image on every device). Resolves to a canvas.
export async function drawRosterImage(league, opts = {}) {
    if (!(await ensureHtml2Canvas())) throw new Error('html2canvas');
    const host = document.createElement('div');
    host.id = 'rosterShareImage';
    host.className = 'mls-roster-share-image';
    host.setAttribute('aria-hidden', 'true');
    host.innerHTML = rosterShareHTML(league, opts);
    document.body.appendChild(host);
    // html2canvas 1.4.1 leaves an SVG <img> out of the image, so the logo goes in as a PNG drawn here first.
    await Promise.all([...host.querySelectorAll('img')].map(asPngImage));
    try {
        return await html2canvas(host, {
            backgroundColor: '#1c2541',
            scale: 2,
            ...EXPORT_WINDOW,
            // html2canvas copies the whole page before it draws one element of it: seconds, with 20 leagues loaded. Only
            // the image's own card is copied (and the page's styles, which sit in <head>).
            ignoreElements: (el) => el.parentElement === document.body && el !== host && !/^(STYLE|LINK)$/.test(el.tagName),
            onclone: (doc) => {
                const clone = doc.getElementById('rosterShareImage');
                if (!clone) return;
                useProportionalDigits(clone);
                fitClonedPseudoElements(clone);
                clone.classList.add('is-drawing');
            },
        });
    } finally {
        host.remove();
    }
}

export const rosterImageName = (league) => exportFileName({ name: league && league.sharedTeam ? league.sharedTeam : (league && league.name && !league.name.includes('Manual') ? league.name : ''), week: State.currentNflWeek, thing: 'Roster', app: 'MLS' });

const SHARE_ICON = '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"></path><polyline points="16 6 12 2 8 6"></polyline><line x1="12" y1="2" x2="12" y2="15"></line></svg>';
const TEXT_ICON = '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="4" y1="6" x2="20" y2="6"></line><line x1="4" y1="12" x2="20" y2="12"></line><line x1="4" y1="18" x2="14" y2="18"></line></svg>';

const CHECK_ICON = '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>';

// Can this browser hand a PNG to the share sheet? (K5's test: canShare with a file.)
export function canShareFiles(nav = globalThis.navigator) {
    try {
        if (!nav || typeof nav.share !== 'function' || typeof nav.canShare !== 'function' || typeof File === 'undefined') return false;
        return nav.canShare({ files: [new File([''], 'roster.png', { type: 'image/png' })] });
    } catch { return false; }
}

// One team as the league it's in with their players for its roster. A name two teams share is one Power Rankings row, so
// it's both teams' players here too. Throws when Sleeper can't be reached.
async function leagueAsTeam(league, owner) {
    const [rosters, playerMap] = await Promise.all([getSleeperLeagueRosters(league.leagueId), getSleeperPlayerMap()]);
    if (!Array.isArray(rosters)) throw new Error("Sleeper's rosters came back in an unexpected format.");
    // A league not synced since the sync started keeping teams' names (S21), or an old backup's, has none to match by: there
    // it's the team most of whose players the last sync gave this owner.
    const ownerOf = makeOwnerOf(league);
    const isTheirs = league.teamNames ? (r) => ownerOf(r.roster_id) === owner : (r) => {
        const players = rosterPlayersFrom(r, playerMap);
        return players.filter(p => league.globalRosterMap[p.cleanName] === owner).length > players.length / 2;
    };
    return { ...league, sharedTeam: owner, roster: rosters.filter(isTheirs).flatMap(r => rosterPlayersFrom(r, playerMap)) };
}

// A Power Rankings row's share icon (data-action="shareTeamRoster"). Your own row is Share roster.
export function openTeamRosterShare(owner, btn) {
    const league = getActiveLeague();
    if (!league || !owner) return;
    if (owner === 'You') openRosterShare(btn);
    else openShareSheet({ ...league, sharedTeam: owner, roster: [] }, btn, () => leagueAsTeam(league, owner));
}

let _sheet = null; // { league, ranks, canvas, blob, seq }

// "Share roster" (data-action="shareRoster"): the sheet with the image drawn, Share image and Share text.
export async function openRosterShare(btn) {
    const league = getActiveLeague();
    if (!league || !league.roster || !league.roster.length) {
        showToast('No players on this roster to share.', { isError: true });
        return;
    }
    await openShareSheet(league, btn);
}

// load: for another team, fetches the league-shaped object to share; the sheet is open and says so meanwhile.
async function openShareSheet(league, btn, load = null) {
    const hasRanks = State.rosRankings.length > 0;
    const files = canShareFiles();
    const body = `
        ${hasRanks ? `<div class="toggle-row mls-roster-share-ranks"><div class="toggle-info"><label class="toggle-title" for="rosterShareRanks">Show my ranks</label><span class="toggle-desc">Your own rankings' position rank and tier on each player.</span></div><input type="checkbox" id="rosterShareRanks" class="toggle-switch"></div>` : ''}
        <div class="mls-roster-share-actions">
            <button type="button" class="btn btn-purple" data-roster-share="image" disabled>${SHARE_ICON}<span>${files ? 'Share image' : 'Save image'}</span></button>
            <button type="button" class="btn btn-secondary" data-roster-share="text"${load ? ' disabled' : ''}>${TEXT_ICON}<span>${typeof navigator.share === 'function' ? 'Share text' : 'Copy text'}</span></button>
        </div>
        <div class="mls-roster-share-preview" aria-live="polite"><p class="mls-roster-share-wait">${load ? 'Getting the roster from Sleeper…' : 'Drawing your roster…'}</p></div>`;
    const s = { league, ranks: false, canvas: null, blob: null, seq: 0, ready: !load };
    _sheet = s;
    const done = openSheet({ title: league.sharedTeam ? `Share ${possessive(league.sharedTeam)} roster` : 'Share your roster', body, opener: btn, className: 'mls-roster-share-sheet' });
    // The sheet sits outside the containers delegate() watches (as the Drop sheet's button, scout/dropPicks.js).
    const root = document.querySelector('.mls-roster-share-sheet');
    root.querySelector('[data-roster-share="image"]').addEventListener('click', shareRosterImage);
    root.querySelector('[data-roster-share="text"]').addEventListener('click', shareRosterText);
    const toggle = root.querySelector('#rosterShareRanks');
    if (toggle) toggle.addEventListener('change', () => { s.ranks = toggle.checked; redraw(root); });
    done.then(() => { if (_sheet === s) _sheet = null; });
    if (load && !(await loadTeam(s, root, load))) return;
    await redraw(root);
}

// Fills the sheet's roster. False when there's nothing to draw: the sheet was closed, Sleeper couldn't be reached (it
// says so, with Try again), or the team has no players.
async function loadTeam(s, root, load) {
    const preview = root.querySelector('.mls-roster-share-preview');
    preview.innerHTML = '<p class="mls-roster-share-wait">Getting the roster from Sleeper…</p>';
    let league;
    try {
        league = await load();
    } catch (err) {
        if (_sheet !== s) return false;
        console.warn('Team roster failed:', err);
        preview.innerHTML = `<div class="mls-roster-share-failed"><p class="mls-roster-share-wait">Couldn't get this roster from Sleeper. Check your connection.</p><button type="button" class="btn btn-secondary">Try again</button></div>`;
        preview.querySelector('button').addEventListener('click', async () => {
            root.querySelector('.sheet-title').focus({ preventScroll: true }); // the button goes away
            if (await loadTeam(s, root, load)) redraw(root);
        });
        return false;
    }
    if (_sheet !== s) return false;
    if (!league.roster.length) {
        preview.innerHTML = '<p class="mls-roster-share-wait">This team has no players right now.</p>';
        return false;
    }
    s.league = league;
    s.ready = true;
    root.querySelector('[data-roster-share="text"]').disabled = false;
    return true;
}

async function redraw(root) {
    const s = _sheet;
    if (!s || !s.ready) return; // the ranks switch, flipped before another team's roster is in
    const seq = ++s.seq;
    const shareBtn = root.querySelector('[data-roster-share="image"]');
    const preview = root.querySelector('.mls-roster-share-preview');
    shareBtn.disabled = true;
    s.canvas = null; s.blob = null;
    try {
        const canvas = await drawRosterImage(s.league, { ranks: s.ranks });
        const blob = await new Promise(res => canvas.toBlob(res, 'image/png'));
        if (_sheet !== s || seq !== s.seq) return;
        s.canvas = canvas; s.blob = blob;
        const img = document.createElement('img');
        img.src = canvas.toDataURL('image/png');
        img.alt = s.league.sharedTeam ? `${possessive(s.league.sharedTeam)} roster as an image` : `Your ${s.league.name || ''} roster as an image`;
        img.className = 'mls-roster-share-img';
        preview.replaceChildren(img);
        shareBtn.disabled = false;
    } catch (err) {
        if (_sheet !== s || seq !== s.seq) return;
        console.warn('Roster image failed:', err);
        preview.innerHTML = `<p class="mls-roster-share-wait">Couldn't draw the image. Check your connection, or share the text instead.</p>`;
    }
}

// Inside the tap: the image is already drawn, so navigator.share still has the tap's activation.
async function shareRosterImage() {
    const s = _sheet;
    if (!s || !s.blob) return;
    const name = rosterImageName(s.league);
    if (canShareFiles()) {
        try {
            await navigator.share({ files: [new File([s.blob], name, { type: 'image/png' })], title: `${s.league.sharedTeam || leagueTitle(s.league)} roster` });
            return;
        } catch (err) {
            if (err && err.name === 'AbortError') return;
            // Anything else: save it instead.
        }
    }
    const link = document.createElement('a');
    link.download = name;
    link.href = s.canvas.toDataURL('image/png');
    link.click();
}

async function shareRosterText(e) {
    const btn = e && e.currentTarget;
    const s = _sheet;
    if (!s || !s.ready) return;
    const text = rosterShareText(s.league, { ranks: s.ranks });
    if (typeof navigator.share === 'function') {
        try {
            await navigator.share({ text });
            return;
        } catch (err) {
            if (err && err.name === 'AbortError') return;
        }
    }
    try {
        await navigator.clipboard.writeText(text);
        // On the button: a toast would wait until the sheet closes (js/shared/ui/toast.js).
        flashButton(btn, `${CHECK_ICON}<span>Copied!</span>`);
    } catch {
        flashButton(btn, "<span>Couldn't copy</span>", true);
    }
}
