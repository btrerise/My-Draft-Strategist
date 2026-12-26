// Which of your players fills which roster spot: the Team tab's rows, and your team beside the Tracker (improvements M13).
// Pure, so tests/unit/lineupSlots.test.mjs can load it in Node.

const STRICT = ['QB', 'RB', 'WR', 'TE', 'K', 'DEF'];
// Most restrictive first: W/R, W/T, then FLEX and SFLEX. `first`: who goes in ahead of a WR, who fits both W/R and W/T, so
// neither is left open with an RB or TE on the bench (as Roster Limits counts them, tracker.js). `group`: every flex spot but SFLEX counts as FLX (Roster Limits does too).
const FLEX = [
    { key: 'WRRB', label: 'W/R', group: 'FLX', takes: ['WR', 'RB'], first: 'RB', textClass: 'wr-blend-text' },
    { key: 'WT', label: 'W/T', group: 'FLX', takes: ['WR', 'TE'], first: 'TE', textClass: 'wt-blend-text' },
    { key: 'FLEX', label: 'FLX', group: 'FLX', takes: ['RB', 'WR', 'TE'], textClass: 'flex-blend-text' },
    { key: 'SFLEX', label: 'SFLX', group: 'SFLX', takes: ['QB', 'RB', 'WR', 'TE'], textClass: 'sflex-blend-text' },
];

/**
 * players: yours, in the order picked; the first who fits takes the spot (see `first` above). Returns { slots, bench }; a slot is
 * { label, group, color, textClass, player }, player null when it's open.
 */
export function lineupSlots(limits, players) {
    const bench = [...players], slots = [];
    const add = (count, slot, takes, first) => {
        for (let i = 0; i < (count || 0); i++) {
            let at = first ? bench.findIndex(p => p.posGroup === first) : -1;
            if (at === -1) at = bench.findIndex(p => takes.includes(p.posGroup));
            slots.push({ ...slot(i), player: at === -1 ? null : bench.splice(at, 1)[0] });
        }
    };
    STRICT.forEach(pos => add(limits[pos], (i) => ({ label: `${pos}${i + 1}`, group: pos, color: pos === 'DEF' ? 'var(--pos-def-text)' : `var(--pos-${pos.toLowerCase()}-border)`, textClass: '' }), [pos]));
    FLEX.forEach(({ key, label, group, takes, first, textClass }) => add(limits[key], () => ({ label, group, color: null, textClass }), takes, first));
    return { slots, bench };
}

/** Spots filled at each position: [{ group, filled, total }], only the ones this league starts. */
export function slotCounts(slots) {
    return ['QB', 'RB', 'WR', 'TE', 'FLX', 'SFLX', 'K', 'DEF'].map(group => {
        const spots = slots.filter(s => s.group === group);
        return { group, filled: spots.filter(s => s.player).length, total: spots.length };
    }).filter(c => c.total);
}
