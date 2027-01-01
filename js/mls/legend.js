// --- THE BADGE LEGEND (improvements S10) ---
// "What the badges mean", the last numbered step of the Guide tab: every badge, chip, pill and icon
// Lineup Strategist shows, drawn with the app's own markup and CSS, with a sentence on what it means.
// Owner's choices: one place, the Guide (with "What do these mean?" links on the Waiver Wire Assistant
// and the Lineup and Roster tabs, js/mls/main.js openBadgeLegend); grouped by kind; one line per color set.
//
// Samples use the helpers the rows use where one exists (js/mls/badges.js, tierTag), and otherwise the
// rows' own classes, so a later style or wording change shows up here too. They aren't interactive: the
// tappable badges come back as <span>s ({ sample: true }), and .badge-legend-sample turns off pointer
// events. Built once, the first time the Guide tab is shown (nav.js, showTab), into #badgeLegendList.
//
// A new badge or symbol gets a line here in the same change (CLAUDE.md, "Rules that bite").
// tests/unit/badgeLegend.test.mjs fails when a badge class used in js/mls or lineup/index.html isn't in
// the HTML this builds. Imports only modules with no app state, so that test can load it in Node.
import {
    BYE_BADGE_HTML, DISMISS_ICON, PICK_BADGE_HTML, STARTS_ICON, UPGRADE_ICON,
    WARNING_ICON, bestBallBadgeMarkup, edgeBadgeMarkup, injuryBadgeMarkup, irSlotBadgeMarkup, kickoffBadgeMarkup, leagueStatusChipMarkup,
    ROOT_ICONS, autoSubBadgeMarkup, marketMoveChipMarkup, moveChipMarkup, directionBadgeMarkup, paidBadgeMarkup, posCountChipMarkup, rankBadgeParts, rankGapChipMarkup, rootCountBadgeMarkup, rootOfBadgeMarkup, rootShareMarkup, finalChanceMarkup, swingWinsMarkup, scoutPillMarkup, clinchBadgeMarkup,
    DIVISION_LEADER_MARK, lockDotMarkup, opponentBadgeMarkup, rowMoreMarkup, sleeperLineupBadgeMarkup, sosBadgeMarkup, tierGapMarkup, trendBadgeMarkup, waiverChipMarkup, faabBidMarkup, dropBadgeMarkup, weekResultMarkup, weekStatusMarkup, playoffChipMarkup
} from './badges.js';
import { FANTASY_POSITIONS, slotDisplayName, tierTag } from './constants.js';
import { CRUNCH_ICON, crunchRowsHTML } from './lineup/byeCrunch.js';
import { openSheet } from '../shared/ui/sheet.js';
import { openGuideSection } from '../shared/ui/guideToc.js';

const GUIDE_ICON = '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"></path><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"></path></svg>';

const SAMPLE = { sample: true };
const posBadge = (pos, text = pos, extra = '') => `<span class="badge pos-badge ${pos}${extra}">${text}</span>`;
const slotBadge = (slot) => `<span class="slot-badge slot-${slot}">${slotDisplayName(slot)}</span>`;
const pill = scoutPillMarkup;
const moveSince = 'since Tue 9/15, 4:10 PM';

// The sentences that more than one place shows: the legend below and a Lineup player's card (improvements S32,
// js/mls/render/lineupDetails.js), so nothing is worded twice.
export const MEANING = {
    rankBadge: 'On the Lineup and Roster tabs: his rank at his position, then his FLEX rank (Overall on the Roster tab), each with its tier in parentheses.',
    moveChip: 'He moved up or down in your latest upload of these rankings, or he\'s new to them. Tap for more. They go away at the next upload, when a Weekly set\'s week ends, or 7 days after a ROS upload.',
    injury: 'His injury status from Sleeper: questionable, doubtful, out, or on NFL injured reserve. Check before kickoff.',
    bye: 'His team is on bye this week. In Top Available and Auto-Find, once the week\'s games are over: next week.',
    kickoff: 'When his game kicks off, then whether it has started or finished.',
    lock: 'LOCKED: you locked him in that spot, for this NFL week. AUTO-LOCKED: his game has started, so the optimizer leaves him where he is.',
    dontStart: 'DON\'T START: every lineup the app suggests leaves him on the bench for this NFL week, and his slot goes to the next best player. Tap his photo (phone) or the crossed circle (desktop) to let him start again.',
    early: 'He plays before the main Sunday games (a team under Early games: filled in from the schedule, or one you added), so set him first. It goes once his game starts.',
    taxi: 'On your taxi squad. He can\'t start.',
    irSlot: 'In your IR slot on Sleeper. He can\'t start until you move him out of it there. Tap for more.',
    sleeperLineup: 'Your lineup on Sleeper differs from this one for him. Change it on Sleeper to match.',
    opponent: 'This week\'s opponent (vs home, @ away), colored by how tough the matchup is for his position, from your Weekly file\'s matchup rank: 1 = easiest, 32 = hardest. After the kickoff time, on Auto-Find\'s cards, and in the Opp (strength of opponent) column when you view a Weekly set\'s players. Tap for more.',
};

// [group title, [[samples HTML, meaning HTML], ...]]. "Tap for more" marks the badges that explain
// themselves on a tap (rank-change chips, SoS, the IR slot badge; earlier owner's decisions).
const GROUPS = [
    ['Positions and slots', [
        [FANTASY_POSITIONS.map(p => posBadge(p)).join(''),
            'A player\'s position. Each position keeps its color everywhere in the app.'],
        [FANTASY_POSITIONS.map(slotBadge).join(''),
            'A lineup spot on the Lineup tab, in the color of the position it takes.'],
        [['FLEX', 'SFLEX', 'WRTE', 'WRRB'].map(slotBadge).join('') + '<span class="badge flex-blend">FLEX</span>',
            'A flex spot. Its border blends the colors of the positions it takes: FLEX takes an RB, WR or TE, SFLEX also a QB, W/T a WR or TE, and W/R a WR or RB.'],
        [['BN', 'TX', 'IR'].map(slotBadge).join(''),
            'Bench, taxi squad and Sleeper IR spots, at the bottom of the Lineup tab. Players in TX and IR can\'t start.'],
        ['<span class="badge">KC</span>', 'His NFL team.'],
        [PICK_BADGE_HTML, 'A draft pick, in the Trade Analyzer (dynasty and keeper leagues).'],
        [posCountChipMarkup('ALL', 'All', 17, [], 'badge-all', SAMPLE) + posCountChipMarkup('RB', 'RB', 6, ['1 IR', '1 taxi'], 'pos-badge RB', { ...SAMPLE, on: true }),
            'On the Roster tab: how many players you have at each position, with how many of them are on IR or the taxi squad. Tap one there to show only that position; what you picked has a check.'],
    ]],
    ['Ranks and tiers', [
        [`<span class="badge pos-badge RB mls-ta-pos">RB8 <span class="mls-ta-tier">T2</span></span>`,
            'On the Scout tab: his rank at his position in your rankings, then his tier when your file has a Tier column.'],
        [`<span class="badge pos-badge WR mls-ta-pos">WR <span class="mls-ta-tier">UR</span></span>`,
            'Unranked: he isn\'t in your rankings (Top available\'s Trending list).'],
        ['<span class="badge rset-nomatch-badge">No Sleeper match</span>',
            'When you view a ranking set\'s players: the name in your file didn\'t match a Sleeper player, so the app can\'t tell his position or team, or find him on a roster. Tap Fix name beside it to change the spelling in the set, or fix it in your file.'],
        ['<div class="tier-divider">Tier 3</div>',
            'When you view a ranking set\'s players: where the next tier of that list starts.'],
        [`<span class="badge mls-rank-badge">${rankBadgeParts(`Pos: #5${tierTag(3)}`, `Flex: #13${tierTag(3)}`)}</span>`,
            MEANING.rankBadge],
        [`<span class="badge mls-rank-badge mls-rank-dual">${rankBadgeParts(`<span class="mls-nowrap">In-Season</span> WR16${tierTag(8)}`, `Dyn WR20${tierTag(6)}`)}</span>`,
            'On the Roster tab, in dynasty and keeper leagues with In-Season rankings: his position rank in each set, this season\'s first, each with its tier. Tap it (or hover on a computer) for his overall ranks.'],
        [`${tierGapMarkup('is-up', '1 tier up')} ${tierGapMarkup('is-same', 'same tier')} ${tierGapMarkup('is-down', '1 tier down')}`,
            'In the Waiver Wire Assistant: the free agent\'s tier against the player he\'s compared with.'],
        [`<span class="mls-power-chip mls-power-chip-rec">Consider</span><span class="mls-power-chip">Hold</span>`,
            'In All my leagues: whether a league is a good place to make the move you picked under Looking to. Consider marks the best fits.'],
        [`<span class="mls-power-cell-strong">2</span> <span class="mls-power-cell-middle">6</span> <span class="mls-power-cell-weak">11</span>`,
            'Power Rankings colors: green is the top third of your league, red the bottom third.'],
        ['Playoffs <span class="mls-week-chance is-fav">72%</span> <span class="mls-week-chance is-dog">15%</span> <span class="mls-week-chance is-fav">Clinched</span> <span class="mls-week-chance is-dog">Eliminated</span>',
            'In the last weeks of the regular season, on the Dashboard\'s league card (a folded card leaves it out once you\'re eliminated), beside your record on the Roster tab and in its Playoff picture under Power Rankings: the chance to make the playoffs, from 10,000 runs of the weeks left with Sleeper\'s projections and, once games start, this week\'s scores so far. Green when favored, red when not; Clinched and Eliminated only when the records make it certain. Bye and Title are the chances of a first-round bye and of winning it all.'],
        [`${clinchBadgeMarkup('spot')} ${clinchBadgeMarkup('help')} ${clinchBadgeMarkup('bye')}`,
            'Clinch Watch, in the last two weeks of the regular season (on the Scoreboard, and on a Final Window matchup that decides it): the race still open in a league. Playoff spot: a win can get you in. Needs help: a win isn\'t enough on its own. Bye: you\'re in, and the first-round bye is still open.'],
        [`${playoffChipMarkup('title', 'Semifinal')} ${playoffChipMarkup('place', 'For 3rd')} ${playoffChipMarkup('consolation', 'Consolation')} ${playoffChipMarkup('bye', 'Bye')} ${playoffChipMarkup('out', 'Season over')}`,
            'In playoff weeks, on a Scoreboard tile, a Final Window matchup, a Dashboard league card and the Lineup tab\'s matchup strip: the round of the title run the matchup is in (green; those count in the week\'s Playoffs record and come first), or a game that can\'t win the title (grey: a place game or the consolation bracket, with its own record). Bye and Season over: your lineup there doesn\'t count this week, so the Dashboard lists no to-dos for it and puts its card last; the Scoreboard names those leagues under the tiles.'],
        [`${DIVISION_LEADER_MARK}Team`,
            'In the Playoff picture, in a league with divisions: the team leading its division today. Division leaders take the top seeds, ahead of better records elsewhere.'],
    ]],
    ['Changes and trends', [
        [moveChipMarkup('up', 8, 'Weekly rankings', moveSince, '', SAMPLE)
            + moveChipMarkup('down', 4, 'Weekly rankings', moveSince, '', SAMPLE)
            + moveChipMarkup('new', 0, 'Weekly rankings', moveSince, '', SAMPLE),
            MEANING.moveChip],
        [marketMoveChipMarkup(true, 26, '', SAMPLE) + marketMoveChipMarkup(false, 42, '', SAMPLE),
            'Roster tab and Trade Analyzer, dynasty and keeper leagues: how many spots his dynasty market rank (FantasyCalc) has moved since you saved your dynasty rankings. Only big moves show: at least a quarter of his trade value, and 500 points. Tap for more.'],
        [`<span class="mls-change-tier">T3 → T2</span>`,
            'In What changed, after you replace a ranking set: his tier moved.'],
        [trendBadgeMarkup('Added in 4,210 Sleeper leagues in the last 24 hours'),
            'One of Sleeper\'s 50 most-added players in the last 24 hours. Hover for the add count.'],
        [`<span class="mls-ta-starts">${STARTS_ICON}Starts</span>`,
            'In Top available: he\'d make your lineup this week.'],
        [`<span class="mls-ba-player is-upgrade">${UPGRADE_ICON}<span class="mls-ba-name">Player</span></span>`,
            'On the Dashboard\'s Best available: an upgrade over one of your players at his position.'],
        [waiverChipMarkup('free', '', SAMPLE) + waiverChipMarkup('waivers', '', SAMPLE),
            'In a Sleeper league, on Best available, Auto-Find and Check a list: FA, a free agent you can add now (until his game starts); W, on waivers: dropped lately, his game has started, or it\'s a waiver day in that league (Sleeper\'s Custom daily waivers), when every pickup is a claim. Tap for when the claim runs, in your time zone. After the week\'s last game, Best available says once that everyone who played is on waivers until the run, instead of a W on each. Manual leagues show neither: the app can\'t see their waivers.'],
        [`<span class="mls-ba-player is-late"><span class="mls-ba-name">Player</span>${waiverChipMarkup('waivers', '', SAMPLE)}</span> <span class="mls-ba-late">too late for this week</span>`,
            'On Best available (Weekly): on waivers, and his game is before the claim runs, so he can\'t play for you this week. Not counted as an upgrade; the next free agent at his position is checked instead.'],
        [`${waiverChipMarkup('waivers', '', SAMPLE)} ${faabBidMarkup('Bid $9–$14', '', SAMPLE)} ${faabBidMarkup('≈ Bid $2–$5', '', { ...SAMPLE, rough: true })}`,
            'In a FAAB league, after a W: a suggested bid, from what players at his position went for on waivers this season (players ranked near him, and recent bids, count most). Higher if he\'d start for you, lower if not; it also weighs your FAAB left and, outside dynasty, the weeks left. ≈ and grey: a rough guess, from too few bids at his position. Tap it to see why. Off until you turn on FAAB bids in Advanced settings.'],
        [`<span class="btn-bare mls-ba-dismiss">${DISMISS_ICON}</span>`,
            'On Best available: hides him in that league for the rest of the week.'],
        [rankGapChipMarkup('now', '', SAMPLE) + rankGapChipMarkup('later', '', SAMPLE),
            'Roster tab, dynasty and keeper leagues: your In-Season and dynasty rankings are far apart at his position, or one leaves him out. Now &gt; long-term: a sell-high candidate. Long-term &gt; now: buy-low or hold. Tap for more.'],
        [edgeBadgeMarkup(12, true) + edgeBadgeMarkup(-9, false),
            'In the Trade Finder: how far the market\'s rank is from yours. Green is a buy-low target, red a sell-high one.'],
    ]],
    ['Availability and status', [
        [['Q', 'D', 'OUT', 'IR'].map(injuryBadgeMarkup).join(''),
            MEANING.injury],
        [BYE_BADGE_HTML, MEANING.bye],
        [kickoffBadgeMarkup('Sun 1:00 PM') + kickoffBadgeMarkup('Started', true) + kickoffBadgeMarkup('Final', true),
            MEANING.kickoff],
        [`<span class="badge mls-lock-badge">LOCKED</span><span class="badge mls-autolock-badge">AUTO-LOCKED</span>`,
            MEANING.lock],
        [`<span class="badge mls-dontstart-badge">DON'T START</span>`, MEANING.dontStart],
        [lockDotMarkup('off') + lockDotMarkup('on') + lockDotMarkup('auto') + lockDotMarkup('dont'),
            'On a phone, on a player\'s photo: open when he\'s unlocked, green when you locked him, blue when his game has started, a crossed circle when you marked him Don\'t start. Tap his photo or slot badge to lock or unlock him; press and hold it for Don\'t start (on a computer, right-click his lock), and tap it again to let him start.'],
        [rowMoreMarkup(2) + rowMoreMarkup(0),
            'On a phone, after a Lineup player\'s name: how many of his badges wait on his card (LOCKED, TAXI, a rank change). Tap his name, then "What the badges on his row mean", to see them all.'],
        [`<span class="badge early-badge">EARLY</span>`,
            MEANING.early],
        [`<span class="badge taxi-badge">TAXI</span>`, MEANING.taxi],
        [irSlotBadgeMarkup('', SAMPLE),
            MEANING.irSlot],
        [`<span class="badge badge-rookie">R</span>`, 'A rookie.'],
        [`<span class="badge sim-play-tag">Q 71%</span><span class="badge sim-play-tag">D 7%</span>`,
            'In the Matchup Simulator: a starter listed Questionable counts as playing in 71% of simulated weeks, and one listed Doubtful in 7% (the share of players with those final-report listings who played, 2016-2025); otherwise he scores 0. This lowers your chance until his game starts or Sleeper drops his projection. The same goes for This week\'s chances and the playoff chances.'],
        [dropBadgeMarkup(1, '', '', SAMPLE),
            'On the Roster tab: your three most droppable players, Drop 1 first, by his rank at his position (ROS, or your dynasty rankings), your depth and Power Rankings place there, and upside (trending adds, tier, a rookie, a big week, age in dynasty). Never on IR, taxi or a player you locked. Tap it for why. Auto-Find\'s Whole roster drop candidate is the same pick.'],
        [sleeperLineupBadgeMarkup(false) + sleeperLineupBadgeMarkup(true),
            MEANING.sleeperLineup],
        [`<div class="lineup-needs-box has-problems"><div class="lineup-needs-title">${WARNING_ICON}<span>This lineup needs you</span></div><ul class="lineup-needs-list"><li class="lineup-needs-item is-injured">Player is Out: start Other player instead?</li><li class="lineup-needs-item is-ir">Activate Player from IR on Sleeper before kickoff</li></ul></div>`,
            'Above your lineup: what it needs from you before kickoff, in red for an injury and purple for your IR slot, with a button to swap or find a player. Each league\'s card on the Dashboard lists the same.'],
        // The fold as it looks open, with its heading as text (a legend row isn't a control), as the box's sample above.
        [`<ul class="lineup-needs-list"><li class="lineup-needs-item is-crunch"><div class="mls-crunch-fold">${CRUNCH_ICON}<span>Bye Crunch · Week 13: 2 starters short</span>${crunchRowsHTML({ rows: [
            { head: 'RB: 1 short', note: '3 of 4 on bye', players: ['Player (BAL)', 'Player (NYJ)', 'Player (LV)'] },
            { head: 'FLEX: 1 short', note: '', players: ['Player (WR, BAL)'] }] })}</div></li></ul>`,
            'Bye Crunch: in one of the next 2 weeks, byes leave a starting spot nobody on your roster can fill (players Out or on IR now are assumed still out; kickers and defenses aren\'t checked). Folded to its heading: tap to open a line per position, with a Find button, and a bullet per player. Find leaves out players on bye that week, and Got it hides the note for that week. A heads-up in time to add someone; it doesn\'t count as a lineup that needs you.'],
        [pill('mls-verdict-start', 'Would start'),
            'In Auto-Find and Check a list: he\'d make your lineup this week. The line under it names who he\'d replace.'],
        [pill('mls-verdict-bench', 'Bench') + pill('mls-verdict-bench', 'Locked') + pill('mls-verdict-bench', 'No slot'),
            'He wouldn\'t start: he\'d sit on your bench, every spot he fits is locked, or your lineup has no spot for his position.'],
        [pill('mls-verdict-out', 'Out') + pill('mls-verdict-out', 'Bye') + pill('mls-verdict-out', 'Played') + pill('mls-verdict-out', 'Too late') + pill('mls-verdict-out', 'No team'),
            'He can\'t help this week: he\'s injured, on bye, his game already started, he\'s on waivers until after his game (Sleeper leagues), or he isn\'t on an NFL roster.'],
        [pill('status-avail', 'Free agent') + pill('status-mine', 'On your roster') + pill('status-owned', 'Rostered by: Team') + pill('mls-status-unknown', 'Not yours'),
            'Who has him in this league, as of your last sync. Not yours: in a manual league the app only knows your own roster.'],
        ['<span class="rset-rank-chip is-mine">4</span>',
            'When you view a ranking set\'s players: one of yours (his rank in blue). Pick other teams there to see who has the rest.'],
        [`<span class="freshness-stale">Synced 3 days ago</span> <span class="sync-failed">Last sync failed</span>`,
            'Amber: this information is a few days old, so refresh it (Sync and optimize for rosters). Red: the last sync failed. The Dashboard\'s "Last synced" line under Sync and optimize turns amber once your newest sync is over a day old, or when a kickoff is less than 3 hours away and you haven\'t synced since 6 AM that day.'],
        [leagueStatusChipMarkup('warn', 'Rankings', '', SAMPLE) + leagueStatusChipMarkup('good', 'Lineup', '', SAMPLE) + leagueStatusChipMarkup('danger', 'Lineup', '', SAMPLE) + leagueStatusChipMarkup('pending', 'Lineup', '', SAMPLE) + bestBallBadgeMarkup(),
            'On each league\'s card on the Dashboard. Rankings: its Weekly rankings are from an earlier week, or it has none (no chip means they\'re this week\'s). Lineup: green, it matches your Sleeper lineup; red, it differs (the changes are in the card); amber, there\'s no Sleeper lineup to compare yet; grey, not optimized yet. BB: a Best Ball league, with no lineup to set. Tap a chip for more.'],
        [paidBadgeMarkup({ sample: true }),
            'A league you pay for. Mark it with "$ Paid" after tapping Edit on the League Command Center; the Scoreboard splits your record into paid and free.'],
        [autoSubBadgeMarkup({ sample: true }),
            'On a Scoreboard tile and the Lineup tab\'s matchup bar: your score counts an auto-sub you named. On a starter\'s row: his auto-sub counts, so the points are the sub\'s. Sleeper swaps in your auto-sub when your starter is inactive, but its scores here don\'t show the swap. If a starter of yours has an injury tag and you set an auto-sub for him in Sleeper, tap his points on the Lineup tab (on a phone, also the button after his name) and pick the same player. It counts once your starter is ruled out, or his game ends without him. Your opponent\'s auto-subs aren\'t counted: Sleeper doesn\'t share them.'],
        [directionBadgeMarkup('competing', { sample: true }) + directionBadgeMarkup('rebuilding', { sample: true }),
            'On a dynasty or keeper league\'s card on the Dashboard: your own plan for it, from "I\'m competing this year" (on is Competing, off is Rebuilding). Tap it to change it on the Roster tab; Edit on the card and the Settings page also flip it. On the card\'s second line, after the league\'s record and place as of your last sync ("7\u20133 \u00b7 2nd of 12", or your seed with divisions).'],
        [weekResultMarkup('W') + weekResultMarkup('L') + weekResultMarkup('T'),
            'In the Dashboard\'s This week card: each matchup as it stands now, winning, losing or tied. Until every game is final it can still change.'],
        [weekStatusMarkup(false) + weekStatusMarkup(true),
            'This week\'s scores: Provisional while any game of the week is still to finish, then Final (Sleeper can still correct stats for a few days).'],
        [`<span class="mls-root-legend-icons">${ROOT_ICONS.root}${ROOT_ICONS.against}${ROOT_ICONS.both}</span>` + rootCountBadgeMarkup('root', 3) + rootCountBadgeMarkup('against', 2) + rootOfBadgeMarkup(3, 4),
            'On the Scoreboard\'s Who to root for: how many of your matchups a player starts in. Green with a thumbs up, Root for: yours in 2 or more and against you in none. Red with a thumbs down, Against you: your opponents\' in 2 or more and yours in none. Amber with crossing arrows, Both sides: yours in 3 of his 4 (and against you in the other). A player on both sides with 75% or more of his leagues yours is in Root for instead, 25% or less in Against you, with the same "3 of 4 yours" in that color. Dimmed and marked "decided": every matchup he is in is already decided.'],
        [rootShareMarkup(72),
            'Tap a player on both sides for his stake: how much of his weight is in your leagues. Each league weighs more when it\'s paid (1.5 times), when the matchup is close (a decided one counts for nothing) and the bigger his share of his side\'s points still to come, so it can differ from the counts.'],
        [`<span class="mls-fw-legend">${finalChanceMarkup(0.74, '74% to win')}</span><span class="mls-fw-legend">${finalChanceMarkup(0.26, '26% to win')}</span>`,
            'In the Scoreboard\'s Final Window (when only the last night games are left): each matchup\'s chance to win, the bar green for yours, from one simulation of every live player across all your leagues at once. Every chance to win in the app (here, the league tiles, Still in play, the Lineup tab\'s matchup) is green when you\'re favored (50% or more) and red when you\'re not.'],
        [swingWinsMarkup(2),
            'In the Scoreboard\'s Final Window, beside a player\'s name under a matchup: how many of your live matchups his night swings, with everyone else at his projection. It shows only when the players in that matchup swing different numbers; when they all swing the same, one line under the score says so (or one under What each matchup needs, when every matchup agrees). Under his name, the full-game line that flips this matchup, in this league\'s scoring, for his projected TDs; tap his name for no TD, one or two.'],
    ]],
    ['Schedule', [
        [sosBadgeMarkup(1, '', { compact: true, sample: true }) + sosBadgeMarkup(16, '', { compact: true, sample: true }) + sosBadgeMarkup(32, '', { compact: true, sample: true }),
            'Strength of schedule at his position, from your SoS upload: 1 = easiest, 32 = hardest, green to red. On a phone it shows a calendar and the number. Tap for more. If your file ranks 1 = hardest, turn on that switch on the Roster tab\'s SoS card.'],
        [opponentBadgeMarkup({ opp: 'KC', home: true, rank: 3 }, '', SAMPLE) + opponentBadgeMarkup({ opp: 'KC', home: false, rank: 28 }, '', SAMPLE) + opponentBadgeMarkup({ opp: 'KC', home: null, rank: 16 }, '', SAMPLE),
            MEANING.opponent],
    ]],
];

// The legend's HTML: one titled list per group, each line a sample and its meaning.
export function buildBadgeLegendHTML() {
    return GROUPS.map(([title, rows]) => `<div class="badge-legend-group">
    <h5 class="badge-legend-group-title">${title}</h5>
    <dl class="badge-legend-list">${rows.map(([samples, text]) => `
        <div class="badge-legend-row"><dt class="badge-legend-sample">${samples}</dt><dd class="badge-legend-text">${text}</dd></div>`).join('')}
    </dl>
</div>`).join('');
}

// Fills the Guide's legend once, the first time the Guide is shown (nav.js, showTab). Not at start-up,
// so its samples aren't in the page, hidden, while you use the other tabs. Nothing redraws it.
export function renderBadgeLegend() {
    const el = document.getElementById('badgeLegendList');
    if (el && !el.dataset.built) {
        el.innerHTML = buildBadgeLegendHTML();
        el.dataset.built = '1';
    }
}

// "What do these mean?" (data-action="openBadgeLegend", js/mls/main.js): after the Guide tab is shown,
// scroll its legend into view and move focus to the legend's heading, so a keyboard or screen-reader
// user lands on it too.
export function focusBadgeLegend() {
    renderBadgeLegend();
    openGuideSection('what-the-badges-mean');
}

// "What do these mean?" (data-action="openBadgeLegend") opens the legend in the shared sheet over the tab you're on
// (improvements M11; js/shared/ui/sheet.js), scrolled to the group named by the link's data-legend-group. The same
// HTML as the Guide's copy (buildBadgeLegendHTML), so nothing is worded twice. Its foot links to the Guide.
export function openBadgeLegendSheet(opener, openGuide) {
    const group = opener && opener.dataset ? opener.dataset.legendGroup : '';
    return openSheet({
        title: 'What the badges mean',
        body: `<div class="badge-legend-body">${buildBadgeLegendHTML()}</div>`,
        opener,
        className: 'badge-legend-sheet',
        scrollTo: (body) => group ? [...body.querySelectorAll('.badge-legend-group')]
            .find(g => g.querySelector('.badge-legend-group-title').textContent === group) : null,
        footer: { label: 'Open the Guide', icon: GUIDE_ICON, onClick: openGuide },
    });
}

// A tooltip's "More in the Guide" link (improvements F19): shows the Guide tab and scrolls to the step or paragraph
// whose id the link names (data-guide), then focuses it (those headings carry tabindex="-1").
export function focusGuideSection(id) {
    const target = id && document.getElementById(id);
    if (!target) return;
    renderBadgeLegend();
    const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    target.focus({ preventScroll: true });
}
