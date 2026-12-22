// --- PLAYERS' STAT LINES (improvements S57) ---
// Sleeper's week stats (/stats/nfl/regular/<season>/<week>, the Scoreboard's one fetch, week/thisWeek.js) as the short
// line under a player's points, in football terms: "28/40, 306 yds, 2 TD, 1 INT · 4 rush, 31 yds". Pure: no state, DOM,
// storage or fetch, so tests/unit/statLine.test.mjs runs it under node --test, and S37 can reuse it. NFL facts, not
// league points: the same line in every league.
//
// Keys read (a real week's response; pos = QB, RB, WR, TE, K, DEF):
//   QB / RB / WR / TE: pass_cmp pass_att pass_yd pass_td pass_int, rush_att rush_yd rush_td, rec rec_tgt rec_yd rec_td,
//     fum_lost. (`int` is a defense's interceptions, not a QB's.)
//   K: fgm fga fgm_lng xpm xpa.
//   DEF (keyed by team code, "BUF"): int sack fum_rec def_td def_st_td safe blk_kick pts_allow.
// A player with none of them (only snaps, or no entry) gets '' and no line.

const n = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const has = (s, ...keys) => keys.some(k => n(s[k]) !== 0);
const count = (v, one, many) => `${v} ${v === 1 ? one : many}`;

const passing = (s) => {
    if (!has(s, 'pass_att', 'pass_yd', 'pass_td')) return '';
    return [`${n(s.pass_cmp)}/${n(s.pass_att)}`, `${n(s.pass_yd)} yds`,
        n(s.pass_td) > 0 ? `${s.pass_td} TD` : '', n(s.pass_int) > 0 ? `${s.pass_int} INT` : ''].filter(Boolean).join(', ');
};
const rushing = (s) => {
    if (!has(s, 'rush_att', 'rush_yd', 'rush_td')) return '';
    return [`${n(s.rush_att)} rush`, `${n(s.rush_yd)} yds`, n(s.rush_td) > 0 ? `${s.rush_td} TD` : ''].filter(Boolean).join(', ');
};
const receiving = (s) => {
    if (!has(s, 'rec', 'rec_yd', 'rec_td', 'rec_tgt')) return '';
    const base = [`${n(s.rec)} rec`, `${n(s.rec_yd)} yds`, n(s.rec_td) > 0 ? `${s.rec_td} TD` : ''].filter(Boolean).join(', ');
    return n(s.rec_tgt) > 0 ? `${base} (${s.rec_tgt} tgt)` : base;
};
const fumbles = (s) => (n(s.fum_lost) > 0 ? `${s.fum_lost} fum lost` : '');

// What a box score leads with, by position: a QB's passing, a back's rushing, a pass catcher's receiving.
const ORDER = {
    QB: [passing, rushing, receiving, fumbles],
    RB: [rushing, receiving, passing, fumbles],
    WR: [receiving, rushing, passing, fumbles],
    TE: [receiving, rushing, passing, fumbles],
};

// Whether a position has a box score here at all (an IDP player never gets a line, so there's nothing to look up).
export const hasBoxScore = (pos) => pos === 'K' || pos === 'DEF' || Object.hasOwn(ORDER, pos);

function kicker(s) {
    const fg = n(s.fga) > 0 || n(s.fgm) > 0
        ? `${n(s.fgm)}/${n(s.fga)} FG${n(s.fgm) > 0 && n(s.fgm_lng) > 0 ? `, long ${s.fgm_lng}` : ''}` : '';
    const xp = n(s.xpa) > 0 || n(s.xpm) > 0 ? `${n(s.xpm)}/${n(s.xpa)} XP` : '';
    return [fg, xp].filter(Boolean).join(' · ');
}

function defense(s) {
    const tds = n(s.def_td) + n(s.def_st_td);
    const plays = [n(s.int) > 0 ? `${s.int} INT` : '', n(s.sack) > 0 ? count(s.sack, 'sack', 'sacks') : '',
        n(s.fum_rec) > 0 ? `${s.fum_rec} fum rec` : '', tds > 0 ? `${tds} TD` : '',
        n(s.safe) > 0 ? count(s.safe, 'safety', 'safeties') : '', n(s.blk_kick) > 0 ? `${s.blk_kick} blk` : ''].filter(Boolean).join(', ');
    const allowed = typeof s.pts_allow === 'number' ? `${s.pts_allow} pts allowed` : '';
    return [plays, allowed].filter(Boolean).join(' · ');
}

// stats: one player's entry in Sleeper's week stats; pos: his fantasy position. '' when there's nothing to say.
export function formatStatLine(stats, pos) {
    if (!stats || typeof stats !== 'object') return '';
    if (pos === 'K') return kicker(stats);
    if (pos === 'DEF') return defense(stats);
    const order = ORDER[pos];
    if (!order) return '';
    return order.map(f => f(stats)).filter(Boolean).join(' · ');
}

// The stat sheet's earlier games, newest first: [{ week, line, points }] (points on `key`, null when Sleeper has none).
// The last `count` games he played within `lookback` weeks before `week`: a bye week, or a week with no line, is skipped
// (and costs a week of lookback); a week that fails to load (load gives null) ends the list with what there is.
// load(season, week) gives that week's stats; isOpen() turns false once the sheet is gone, which stops the loading.
export const EARLIER_GAMES = 3;
export const LOOKBACK_WEEKS = 6;
// pointsFor(week) (optional) gives his points in that week in this league's own scoring, or null; without it, or null,
// Sleeper's `key` total from the stats (Sleeper's standard scoring for that format).
export async function earlierGames(p, { season, week, key, load, byeWeek = null, isOpen = () => true, count = EARLIER_GAMES, lookback = LOOKBACK_WEEKS, pointsFor = null }) {
    const out = [];
    for (let w = week - 1; w >= 1 && w >= week - lookback && out.length < count; w--) {
        if (byeWeek === w) continue;
        const stats = await load(season, w);
        if (!isOpen()) return out;
        if (!stats) break;
        const mine = stats[p.id];
        const line = formatStatLine(mine, p.pos);
        if (!line) continue;
        const own = pointsFor ? await pointsFor(w) : null;
        if (!isOpen()) return out;
        out.push({ week: w, line, points: typeof own === 'number' ? own : (typeof mine[key] === 'number' ? mine[key] : null) });
    }
    return out;
}
