// --- WHAT A RANKINGS FILE LEAVES OUT ---
// For the upload preview (./uploadPreview.js): names Sleeper doesn't know, and ranks the app will have to derive. Moved from
// scout/waivers.js in improvements S20, unchanged.
import { getActiveLeague } from '../helpers.js';
import { buildRankDisplayIndex } from '../scout/waiverScanner.js';
import { getSleeperMetaByName } from '../scout/waiverShared.js';
import { isDraftPickName } from '../trade/valueCurve.js';

// What a file actually leaves the app to infer -- and whether that's worth saying at all,
// which depends on the rankings type:
//   ROS exports normally carry an Overall rank and a Positional rank, and no FLEX list. A
//     derived FLEX rank there is the expected shape, not a problem, so it isn't flagged --
//     and telling someone to "upload a FLEX file" for ROS would be bad advice.
//   Weekly exports normally DO carry a FLEX list (that's the sheet FLEX starts come from),
//     so a missing one there is worth mentioning.
// A missing positional rank column is worth mentioning either way. Returns null when there's
// nothing notable, so callers show no notice at all.
export function derivedRanksWording(derivedPos, derivedFlex, isWeekly) {
    const flexNotable = !!isWeekly && derivedFlex;
    if (!derivedPos && !flexNotable) return null;

    const typeName = isWeekly ? 'Weekly' : 'ROS';
    if (derivedPos && flexNotable) return {
        title: 'Position and FLEX ranks will be derived',
        short: 'position ranks (WR1, RB2, …) or FLEX ranks',
        detail: `This file is one overall list with no positional rank column and no FLEX list, so both are derived from its order - positions by ordering each position group, FLEX by ordering RB/WR/TE. ${typeName} exports usually include both; re-exporting with a "Pos rank" column and a FLEX list (or uploading per-position files) would use your source's own numbers.`
    };
    if (derivedPos) return {
        title: 'Position ranks will be derived',
        short: 'position ranks (WR1, RB2, …)',
        detail: `This file has no positional rank column, so position ranks are derived by ordering each position group by overall rank. ${typeName} exports usually include one; re-exporting with a "Pos rank" column, or uploading per-position files, would use your source's own numbers.`
    };
    return {
        title: 'FLEX ranks will be derived',
        short: 'FLEX ranks',
        detail: 'Position ranks come straight from this file\'s own positional rank column. It has no FLEX list, though, so FLEX ranks are derived by ordering your RB/WR/TE by overall rank. Weekly exports usually include a FLEX list; if yours does, re-export with it (or upload it as the FLEX file in per-position mode) to use your source\'s numbers.'
    };
}

// Which names in a just-parsed rankings file don't correspond to any Sleeper player. Every
// cross-reference in this app (roster, lineup, waivers) matches on normalized name, so an
// unmatched name means that player silently stays unranked everywhere -- worth surfacing at
// upload time, while the file is still easy to fix. Draft picks are excluded (dynasty files
// legitimately list them and they're not Sleeper players). Returns an empty list if the
// player map can't be fetched, so this never blocks or fails an upload.
// Also reports whether this file's Pos/Flex ranks will have to be derived (see
// buildRankDisplayIndex) -- both answers come off the same player-map fetch, and both are
// things worth knowing while the file is still easy to re-export.
export async function analyzeRankingsFile(parsedData) {
    let meta;
    try {
        meta = await getSleeperMetaByName();
    } catch (e) {
        return { names: [], total: 0, checked: false, derivedPos: false, derivedFlex: false };
    }
    const league = getActiveLeague();
    const posMap = (league && league.globalPosMap) || {};
    const names = [];
    (parsedData || []).forEach(p => {
        if (!p || !p.cleanName || isDraftPickName(p.name)) return;
        if (meta[p.cleanName] || posMap[p.cleanName]) return;
        names.push(p.name);
    });

    const getPos = (clean) => posMap[clean] || (meta[clean] ? meta[clean].pos : 'UNK');
    const display = Object.values(buildRankDisplayIndex(parsedData, getPos));
    return {
        names, total: names.length, checked: true,
        derivedPos: display.some(d => d.posDerived),
        derivedFlex: display.some(d => d.flexDerived)
    };
}
