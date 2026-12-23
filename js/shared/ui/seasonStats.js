// A player's season on his card (improvements U3b): his weeks as a log, the last ones as bars, his season totals and every
// game's line. Shared by both apps' cards. Pure: the weeks come from getPlayerSeason (js/shared/api/sleeperStats.js), the
// points from the caller's scorer. Styles: css/base.css, PLAYER CARD.
import { getByeWeek } from '../data/byes.js';
import { escapeHtml } from '../html.js';

const NO_POINTS = { pts_ppr: 0, pts_half_ppr: 0, pts_std: 0 };
/**
 * Every week from 1 to `through`: [{ week, kind, points, game }]. kind: 'played', 'out' (he didn't play; game is null when
 * Sleeper has no row for it, as for many weeks on injured reserve), 'bye', or 'none' (no row, and that season's byes aren't
 * known). points: score(stats), null unless he played; Sleeper leaves out a total of 0, so the totals start from 0.
 * team: his team now, for a bye before his first row.
 */
export function seasonLog(weeks, { through, season, score, team = '' }) {
    const byWeek = new Map(weeks.map(w => [w.week, w]));
    const log = [];
    for (let week = 1; week <= through; week++) {
        const game = byWeek.get(week) || null;
        if (game) { log.push({ week, kind: game.played ? 'played' : 'out', points: game.played ? score({ ...NO_POINTS, ...game.stats }) : null, game }); continue; }
        // The team he was on then: a traded player's bye is his old team's.
        const near = weeks.filter(w => w.week < week).pop() || weeks.find(w => w.week > week);
        const bye = getByeWeek((near && near.team) || team, season);
        log.push({ week, kind: bye === week ? 'bye' : bye ? 'out' : 'none', points: null, game: null });
    }
    return log;
}

export function seasonAverage(log) {
    const pts = log.filter(w => w.kind === 'played' && typeof w.points === 'number').map(w => w.points);
    return pts.length ? pts.reduce((a, b) => a + b, 0) / pts.length : null;
}

const NO_BAR = { bye: 'BYE', out: 'DNP', none: '–' };
const SPOKEN = { bye: 'bye', out: 'did not play', none: 'no game' };

/** The last `count` weeks as bars, with a dashed line at `average`. '' when he played in none of them. */
export function seasonBarsHTML(log, { count = 8, average = null } = {}) {
    const shown = log.slice(-count);
    if (!shown.some(w => w.kind === 'played')) return '';
    const W = 320, TOP = 16, H = 72, BASE = TOP + H, step = W / shown.length, bar = Math.min(24, step - 4);
    const max = Math.max(1, average || 0, ...shown.map(w => w.points || 0));
    const y = (v) => BASE - Math.max(0, v) / max * H;
    const n = (v) => Math.round(v * 10) / 10;
    const cols = shown.map((w, i) => {
        const mid = n(step * (i + 0.5));
        const label = `<text class="pcard-bar-wk" x="${mid}" y="${BASE + 14}">${w.week}</text>`;
        if (w.kind !== 'played') {
            // A whole season's columns are narrower than the words, so BYE and DNP stand on end there.
            const onEnd = step < 24 && w.kind !== 'none';
            const at = onEnd ? `x="${n(mid + 3.7)}" y="${BASE - 15}" transform="rotate(-90 ${n(mid + 3.7)} ${BASE - 15})"` : `x="${mid}" y="${BASE - 5}"`;
            return `<text class="pcard-bar-none" ${at}>${NO_BAR[w.kind]}</text>${label}`;
        }
        const v = w.points || 0, h = Math.max(2, BASE - y(v)), r = Math.min(4, h), x = n(mid - bar / 2), top = n(BASE - h);
        // Square on the baseline, rounded at the top.
        return `<path class="pcard-bar" d="M${x} ${BASE}V${n(top + r)}q0 ${-r} ${r} ${-r}h${n(bar - 2 * r)}q${r} 0 ${r} ${r}V${BASE}z"></path>`
            + `<text class="pcard-bar-pts" x="${mid}" y="${n(top - 4)}">${w.points == null ? '–' : Math.round(v)}</text>${label}`;
    }).join('');
    const line = average == null ? '' : `<line class="pcard-bar-avg" x1="0" x2="${W}" y1="${n(y(average))}" y2="${n(y(average))}"></line>`;
    const said = shown.map(w => `week ${w.week} ${w.kind === 'played' ? (w.points == null ? 'played' : w.points.toFixed(1)) : SPOKEN[w.kind]}`).join(', ');
    return `<div class="pcard-bars"><svg role="img" aria-label="Points by week: ${said}." viewBox="0 0 ${W} ${BASE + 18}">${line}${cols}</svg>`
        + `${average == null ? '' : `<p class="pcard-bars-note"><span class="pcard-bars-dash" aria-hidden="true"></span><span>Season average: <strong>${average.toFixed(1)}</strong> a game</span></p>`}</div>`;
}

const sum = (games, ...keys) => games.reduce((t, g) => t + keys.reduce((a, k) => a + (Number(g.stats[k]) || 0), 0), 0);
const snapShare = (games) => {
    const with_ = games.filter(g => g.stats.tm_off_snp > 0);
    return with_.length ? Math.round(sum(with_, 'off_snp') / sum(with_, 'tm_off_snp') * 100) : null;
};
/**
 * The log with each game's team targets, for his share of them: { ...game, teamTargets }. teams: { CIN: weeks }, the
 * offenses' own seasons (getPlayerSeason of TEAM_CIN); a traded player's games each count against the team he was on.
 */
export function withTeamTargets(log, teams) {
    return log.map(w => {
        const team = w.kind === 'played' && (teams[w.game.team] || []).find(t => t.week === w.week);
        return team && team.stats.rec_tgt > 0 ? { ...w, game: { ...w.game, teamTargets: team.stats.rec_tgt } } : w;
    });
}
// His share of the team's targets in the games he played, or null when they aren't known.
const targetShare = (games) => {
    const known = games.filter(g => g.teamTargets > 0);
    return known.length ? Math.round(sum(known, 'rec_tgt') / known.reduce((t, g) => t + g.teamTargets, 0) * 100) : null;
};
const targets = (g) => { const s = targetShare(g); return ['Targets', sum(g, 'rec_tgt'), s == null ? '' : `${s}% share`]; };
const whole = (v) => Math.round(v).toLocaleString('en-US');
const TILES = {
    QB: (g) => [['Pass yds', whole(sum(g, 'pass_yd'))], ['Pass TDs', sum(g, 'pass_td')], ['INT', sum(g, 'pass_int')], ['Rush yds', whole(sum(g, 'rush_yd'))], ['Rush TDs', sum(g, 'rush_td')]],
    RB: (g) => [['Carries', sum(g, 'rush_att')], targets(g), ['Catches', sum(g, 'rec')], ['Yards', whole(sum(g, 'rush_yd', 'rec_yd'))], ['TDs', sum(g, 'rush_td', 'rec_td')]],
    WR: (g) => [targets(g), ['Catches', sum(g, 'rec')], ['Yards', whole(sum(g, 'rush_yd', 'rec_yd'))], ['TDs', sum(g, 'rush_td', 'rec_td')], ['Snaps', snap(g)]],
    K: (g) => [['Field goals', `${sum(g, 'fgm')}/${sum(g, 'fga')}`], ['From 50+', sum(g, 'fgm_50p')], ['Longest', Math.max(0, ...g.map(x => x.stats.fgm_lng || 0))], ['Extra pts', `${sum(g, 'xpm')}/${sum(g, 'xpa')}`]],
    DEF: (g) => [['Sacks', sum(g, 'sack')], ['INT', sum(g, 'int')], ['Fum rec', sum(g, 'fum_rec')], ['TDs', sum(g, 'def_td', 'def_st_td')], ['Allowed', (sum(g, 'pts_allow') / g.length).toFixed(1)]],
};
TILES.TE = TILES.WR;
const snap = (g) => { const s = snapShare(g); return s == null ? '–' : `${s}%`; };

/** His season totals by position, for cardTilesHTML: [{ label, value, note? }]; [] before his first game or for another position. */
export function seasonTiles(log, pos) {
    const games = log.filter(w => w.kind === 'played').map(w => w.game);
    return games.length && Object.hasOwn(TILES, pos) ? TILES[pos](games).map(([label, value, note]) => ({ label, value: String(value), ...(note ? { note } : {}) })) : [];
}

const MISSED = { bye: 'Bye', out: 'Did not play', none: 'No game' };
/** Every week, newest first: opponent, his line (lineOf(stats): text parts), snaps, targets and points. Missed games in a row are one line. */
export function seasonGamesHTML(log, lineOf) {
    const item = (weeks, opp, body, points = null) => `<li class="pcard-game"><span class="pcard-game-wk"><b>Wk ${weeks}</b>${opp ? `<small>${escapeHtml(opp)}</small>` : ''}</span><span class="pcard-game-line">${body}</span>${points == null ? '' : `<span class="pcard-game-pts">${points.toFixed(1)}</span>`}</li>`;
    const none = (text) => `<span class="pcard-game-none">${text}</span>`;
    const oppOf = (g) => `${g.away ? '@' : 'vs'} ${g.opponent}`;
    const rows = [];
    for (let i = log.length - 1; i >= 0; i--) {
        const w = log[i], g = w.game;
        if (w.kind !== 'played') {
            const last = i;
            while (i > 0 && log[i - 1].kind === w.kind) i--;
            rows.push(item(i === last ? w.week : `${log[i].week}–${w.week}`, i === last && g ? oppOf(g) : '', none(MISSED[w.kind])));
        } else {
            // No snaps on offense says nothing about a kicker, or a player used on special teams.
            const parts = lineOf(g.stats), snaps = g.stats.off_snp > 0 ? snapShare([g]) : null, share = targetShare([g]);
            const note = [snaps == null ? '' : `${snaps}% of snaps`, share == null ? '' : `${share}% of targets`].filter(Boolean).join(' · ');
            rows.push(item(w.week, oppOf(g), (parts.map(t => `<span class="pcard-game-part">${escapeHtml(t)}</span>`).join(' ') || none('No stats')) + (note ? `<small>${note}</small>` : ''), w.points));
        }
    }
    return `<ul class="pcard-games">${rows.join('')}</ul>`;
}
