// Injury statuses for manual and Draft Strategist hand-off leagues (improvements S11, round 4). Their players
// are typed by hand, so nothing records an injury on them; Sleeper still knows each real NFL player's status,
// matched by name (manualMatch.js). Sync All runs this with its fresh player
// map, then re-optimizes those leagues, so the optimizer and the "lineups need you" boxes see Out players there
// too. Moved from the Global Injury Auditor (js/mls/lineup/injuryAudit.js, removed in this round), which did the
// same lookup on demand.
import { getShortInjuryStatus, isBestBallLeague } from '../helpers.js';
import { buildCleanNameCandidateIndex, sleeperEntryFor } from './manualMatch.js';
import { isManualLeague } from './manualRecord.js';

export { isManualLeague };

// Sets each manual or hand-off league's roster players' injury status (inj, the short code the rest of the app
// reads) from Sleeper's player map. A team defense is matched by its team code. A name that can't be matched
// keeps its status and is listed in the league's injuryUnmatched. Returns the leagues it checked (Best Ball and
// empty ones skipped).
export function refreshManualInjuries(leagues, playerMap) {
    const checked = (leagues || []).filter(l => isManualLeague(l) && !isBestBallLeague(l) && (l.roster || []).length > 0);
    if (checked.length === 0 || !playerMap) return [];
    const candidateIndex = buildCleanNameCandidateIndex(playerMap);
    checked.forEach(l => {
        // Names Sleeper doesn't know (a typo the Add Player autocomplete didn't catch): kept on the league so the
        // "lineups need you" boxes can say their injuries aren't checked, in place of the Auditor's "N unmatched"
        // (S11 round 7). A team defense that can't be resolved has no injury to miss, so it isn't listed.
        const unmatched = [];
        l.roster.forEach(rp => {
            const match = sleeperEntryFor(rp, candidateIndex, playerMap);
            if (!match && rp.pos !== 'DEF' && rp.name) unmatched.push(rp.name);
            if (match) rp.inj = getShortInjuryStatus(match);
        });
        l.injuryUnmatched = unmatched;
    });
    return checked;
}
