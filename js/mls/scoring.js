// --- A PLAYER'S POINTS IN ONE LEAGUE'S SCORING (improvements S49) ---
// Sleeper's projections and week stats carry three ready-made totals (pts_ppr, pts_half_ppr, pts_std), all in Sleeper's
// default scoring. leaguePoints starts from the one nearest the league's reception points and adds what the league scores
// differently: 6-point passing TDs, TE premium, first downs, its own kicker and defense rules. Sleeper names a stat and
// its scoring setting the same, so the difference is (the league's value - the default) x the stat, for every setting.
// Checked against Sleeper's own points on 2026-12-23: week 15 of 2026, 18 leagues, all 3,843 players' scores matched.
// A league on Sleeper's defaults gets Sleeper's total untouched. A projection has no yardage bonuses in it (Sleeper
// doesn't project the chance of a 300-yard game), so those count only once they've happened.
// Pure: no app state, DOM or fetches (tests/unit/scoring.test.mjs).
import { isManualLeague } from './leagues/manualRecord.js';

// Sleeper's default scoring for the offense.
export const DEFAULT_SCORING = Object.freeze({
    pass_yd: 0.04, pass_td: 4, pass_int: -1, pass_2pt: 2,
    rush_yd: 0.1, rush_td: 6, rush_2pt: 2,
    rec_yd: 0.1, rec_td: 6, rec_2pt: 2, fum_lost: -2,
});
// And all of it, with kickers, defenses and returns (its three totals were rebuilt from these, stat by stat).
const ALL_DEFAULTS = Object.freeze({
    ...DEFAULT_SCORING, fum_rec_td: 6,
    fgm_0_19: 3, fgm_20_29: 3, fgm_30_39: 3, fgm_40_49: 4, fgm_50p: 5, xpm: 1, fgmiss: -1, xpmiss: -1,
    sack: 1, int: 2, fum_rec: 2, ff: 1, def_td: 6, safe: 2, blk_kick: 2,
    def_st_td: 6, def_st_ff: 1, def_st_fum_rec: 1, st_td: 6, st_ff: 1, st_fum_rec: 1,
    pts_allow_0: 10, pts_allow_1_6: 7, pts_allow_7_13: 4, pts_allow_14_20: 1, pts_allow_28_34: -1, pts_allow_35p: -4,
});

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

// Points per catch: the league's, else PPR for a manual league that hasn't chosen (the owner's default), else none.
export function receptionPoints(league) {
    if (league && isNum(league.pprVal)) return league.pprVal;
    return isManualLeague(league) ? 1 : 0;
}

const PRESET_REC = { pts_ppr: 1, pts_half_ppr: 0.5, pts_std: 0 };
/** Sleeper's ready-made total for a league's reception points; anything but 1 and 0.5 starts from standard. */
export function presetKey(league) {
    const rec = receptionPoints(league);
    return rec === 1 ? 'pts_ppr' : rec === 0.5 ? 'pts_half_ppr' : 'pts_std';
}

// One scorer per set of rules, so leagues that score alike share it (sim/winChance.js groups its history by scorer).
const scorers = new Map();

/** A league's scorer: (stat row) => points, or null when the row is missing or has no total. */
export function leagueScorer(league) {
    const key = presetKey(league);
    const base = { ...ALL_DEFAULTS, rec: PRESET_REC[key] };
    const own = league && league.scoring;
    // No scoring of its own (synced before S37, or a manual league that hasn't chosen): the defaults with its catches.
    const rules = own && typeof own === 'object' && Object.keys(own).length ? own : { ...ALL_DEFAULTS, rec: receptionPoints(league) };
    const diff = [...new Set([...Object.keys(rules), ...Object.keys(base)])].sort()
        .map(k => [k, (isNum(rules[k]) ? rules[k] : 0) - (base[k] || 0)]).filter(([, d]) => Math.abs(d) > 1e-9);
    const id = `${key}|${diff.map(([k, d]) => `${k}:${d}`).join(',')}`;
    if (!scorers.has(id)) {
        const score = (row) => {
            if (!row || !isNum(row[key])) return null;
            let extra = 0;
            for (const [k, d] of diff) if (isNum(row[k])) extra += d * row[k];
            return extra ? Math.round((row[key] + extra) * 100) / 100 : row[key];
        };
        score.id = id;
        scorers.set(id, score);
    }
    return scorers.get(id);
}

/** One stat row's points in a league's scoring, or null. */
export const leaguePoints = (row, league) => leagueScorer(league)(row);

// --- A manual league's three choices (the owner's, 2026-12-23) ---
export const REC_CHOICES = [0, 0.5, 1];
export const TEP_CHOICES = [0, 0.5, 1];
export const PASS_TD_CHOICES = [4, 6];

/** What the three drop-downs show for a manual league. */
export function manualScoring(league) {
    const s = (league && league.scoring) || {};
    return { rec: receptionPoints(league), tep: isNum(s.bonus_rec_te) ? s.bonus_rec_te : 0, passTd: isNum(s.pass_td) ? s.pass_td : 4 };
}

/** The fields saved on the league for those choices, in the shape a Sleeper sync writes (scoring without its zeros). */
export function manualScoringFields({ rec, tep, passTd }) {
    const scoring = { ...ALL_DEFAULTS, pass_td: passTd };
    if (rec) scoring.rec = rec;
    if (tep) scoring.bonus_rec_te = tep;
    return { pprVal: rec, scoring };
}
