// Moved out of js/mls/scout/engine.js in refactor chunk 3G: runScout's TRADE FAIRNESS VERDICT(S) block,
// now buildTradeVerdictHTML (its lines re-indented, otherwise unchanged), and renderTradeVerdict, which
// only that block calls.
import { TRADE_FINDER_LINK } from '../toolFolds.js';
import { escapeHtml } from '../../shared/html.js';
import { verdictFromValues } from './fairness.js';
import { State } from '../state.js';
import { pickBase } from './entries.js';
import { getFreshness } from '../../shared/freshness.js';
import { openedIdea } from './openedIdea.js';
import { activeOwnRankings, leagueQbMarketPricing, marketFormatWarning } from '../main.js';
import { marketFetchFailed } from '../scout/marketDisconnect.js';
import { getActiveLeague } from '../helpers.js';
import { IN_SEASON, hasSeasonSlot, seasonSetFor } from '../rankings/season.js';
import { dualHeadline, dualVerdictNumbers, qbMarketNoteHTML, SF_QB_NOTE, superflexQbPrices } from '../rankings/nowAndLater.js';

    // The active league's In-Season set when the Trade Analyzer shows two values and two verdicts (improvements
    // S24): a dynasty or keeper league with an In-Season set (S23) and its dynasty set loaded. null everywhere else,
    // and the Trade Analyzer looks exactly as before.
    // In a superflex league whose In-Season set looks 1QB (round 7), its data comes back with superflex QB prices
    // (rankings/nowAndLater.js superflexQbPrices) and sfQbPrices set, so every Now value, verdict and suggestion reads them.
    export function tradeSeasonSet() {
        if (State.rosRankings.length === 0) return null;
        const league = getActiveLeague();
        const set = seasonSetFor(league, State.rankingSets.ros);
        if (!set) return null;
        const posMap = league.globalPosMap || {};
        const priced = superflexQbPrices(league.reqs, set.data, activeOwnRankings(), (c) => posMap[c]);
        return priced ? { ...set, data: priced, sfQbPrices: true } : set;
    }

    const YOUR_METHOD = "This value isn't entered by you: it's estimated from your ROS rank on a 0-10,000 scale that weights top players disproportionately (rank #1 &asymp; 10,000, about 1.8% less per rank), so you can compare players on your own board.";

    // --- TRADE FAIRNESS VERDICT(S) ---
    // Returns the verdict banner(s) runScout puts above the Trade Analyzer's player cards, for a trade
    // with players on both sides. getResults/giveResults are runScout's buildCard results.
    export function buildTradeVerdictHTML(getResults, giveResults) {
        let verdictHTML;
        // A name that matches no player (a typo) counts as 0 in every total, so any verdict would be about a different
        // trade (improvements S19, round 11: "Fair Trade" with a misspelled Gibbs). One banner saying which name to fix,
        // and no verdict until it is; "Did you mean" is on its row below.
        const unknown = unknownNames(getResults, giveResults);
        if (unknown.length) {
            const names = unknown.map(n => `<strong>${escapeHtml(n)}</strong>`).join(', ');
            verdictHTML = `
        <div class="trade-verdict-banner verdict-incomplete" data-verdict-held>
            <div class="trade-verdict-result">No verdict yet</div>
            <div class="trade-verdict-note">Couldn't match ${names} to a player. Fix the name (Did you mean, below) to get a verdict.</div>
        </div>`;
            return verdictHTML + marketAgeHTML();
        }
        // Renders up to two independent verdicts ahead of the player lists: one from the
        // user's own custom ROS rankings (the default/primary lens -- no third-party API
        // needed, since ROS rankings are a core input most users already have from the
        // Roster tab), and one from market consensus if Market Value data has been loaded
        // (Trade Finder section below). Showing both side-by-side is deliberate: it lets a
        // user see "the market" and "how I personally value this" can disagree.
        // A dynasty league with an In-Season set (improvements S24, owner's choice): two verdicts by your rankings, In-Season
        // (this season) and Dynasty (the long run), side by side, with one line above joining them ("Wins now (+2,100),
        // costs long-term (−3,400)"). Each from its own set through the same curve; never one blended number.
        const seasonSet = tradeSeasonSet();
        let yours;
        if (seasonSet) {
            // Two matching tiles, Now (In-Season) and Long-term (Dynasty), side by side at every width, with the market as a
            // slim muted strip under them (round 4, owner's review of round 3: the card's small, tight text looked busy, the
            // market's full banner drew the eye, and the one-sentence headline didn't appeal; the tiles are the headline).
            const now = renderTradeVerdict(`Your ${IN_SEASON} rankings`, '', getResults, giveResults, "seasonValue", "seasonMatched", true, 'your In-Season rankings', true);
            const later = renderTradeVerdict("Your dynasty rankings", '', getResults, giveResults, "userValue", "userMatched", true, 'your dynasty rankings', true);
            const waiver = { on: !!State.tradeSettings.waiverAdjustment, perSpot: State.tradeSettings.waiverAdjustmentValue };
            const both = dualVerdictNumbers(getResults, giveResults, waiver);
            const market = State.marketRankings.length > 0
                ? renderTradeVerdict("Market consensus", '', getResults, giveResults, "marketValue", "marketMatched", true, '', true) : null;
            // Every note about the totals in one box under the tiles, each said once (round 10: a pick missing from the
            // market was said three times, in four boxes): the tiles', the superflex prices', the market's. Each starts
            // with the mark of the card(s) it's about, and those cards carry it (round 17).
            // An opened trade idea judged on next season puts Long-term first (improvements S61): Now isn't what it's about.
            const laterFirst = !!openedIdea()?.nextSeason;
            const own = [
                { key: 'now', shown: !!(now && now.nums), notes: [(now && now.nums && now.unmatchedNote) || '', sfQbNote(seasonSet, getResults, giveResults)] },
                { key: 'later', shown: !!(later && later.nums), notes: [(later && later.nums && later.unmatchedNote) || ''] }
            ];
            const box = markedNoteBox([
                ...(laterFirst ? own.reverse() : own),
                { key: 'market', shown: !!(market && market.nums), notes: [market ? (market.nums ? market.unmatchedNote : market.note) : ''] },
                { key: 'none', shown: false, notes: [missingTileNotes(now, later)] }
            ]);
            const tiles = dualVerdictTiles(seasonSet, now, later, dualHeadline(both.now, both.later), box.marks, laterFirst);
            verdictHTML = tiles + box.html + oneQbNote(getResults, giveResults, seasonSet) + marketStrip(market, box.marks.market) + marketAgeHTML();
            return (verdictHTML || `<div class="trade-verdict-note" style="margin-bottom:1rem;">Load your ROS rankings (Roster tab) and/or market value data <span class="mls-nowrap">(${TRADE_FINDER_LINK}</span> section below) to get a value total and fairness verdict.</div>`) + noMarketFailHTML();
        } else {
            yours = renderTradeVerdict(
                "Your rankings", YOUR_METHOD,
                getResults, giveResults, "userValue", "userMatched", State.rosRankings.length > 0
            );
        }
        const market = renderTradeVerdict(
            "Market consensus",
            "Same estimate, applied to the market-consensus rank you loaded (Trade Finder section below). Only that source's overall rank is stored, not its own value points, so this estimates market value rather than quoting the source's official number.",
            getResults, giveResults, "marketValue", "marketMatched", State.marketRankings.length > 0
        );
        // Both lenses side by side from tablet width up (improvements S19, round 9: stacked, they filled the first
        // screen on desktop); stacked on phones (css/mls.css .trade-verdict-pair).
        verdictHTML = yours && market ? `<div class="trade-verdict-pair">${yours}${market}</div>` : yours + market;

        verdictHTML += oneQbNote(getResults, giveResults, null) + marketAgeHTML();
        // The failed fetch's line right under the verdict it explains (round 3: it sat below the In-Season hint).
        const fail = noMarketFailHTML();
        if (verdictHTML) verdictHTML += fail;
        // A dynasty or keeper league with no In-Season set (S24, owner's report): one verdict by your rankings, as before,
        // and a line saying how to get the this-season one beside it. On screen only (Export Trade doesn't pick it up).
        if (!seasonSet && yours && hasSeasonSlot(getActiveLeague())) {
            // A note in a box with a way there (round 6: as plain text it read like a stray line).
            verdictHTML += `<div class="mls-trade-season-hint" data-season-hint><span>Choose <span class="mls-nowrap">In-Season</span> rankings for this league to get a this-season verdict beside your dynasty one.</span> ${SEASON_PICKER_BTN}</div>`;
        }

        if (!verdictHTML) {
            verdictHTML = `<div class="trade-verdict-note" style="margin-bottom:1rem;">Load your ROS rankings (Roster tab) and/or market value data <span class="mls-nowrap">(${TRADE_FINDER_LINK}</span> section below) to get a value total and fairness verdict.</div>`; + fail;
        }
        return verdictHTML;
    }

    // How old the market values are (improvements S14, round 6, owner's choice): always dated, and amber with a
    // nudge from the day after they were fetched (calendar days since 2026-11, the shared getFreshness), since trade
    // values move with every injury and depth-chart change.
    // On screen only: Export Trade copies the banners and notes, not this line.
    // Analyze Trade fetches market values by itself (improvements S38). When that fails (offline, FantasyCalc down), one
    // line says so, in place of an error toast: the trade is still analyzed by your rankings, and by the market values
    // loaded earlier if there are any.
    function marketFailHTML() {
        if (!marketFetchFailed()) return '';
        return `<div class="mls-trade-market-age is-stale" data-market-fail>${State.marketRankings.length === 0
            ? (State.rosRankings.length > 0 ? "Market values couldn't load, so this is by your rankings only." : "Market values couldn't load.")
            : "Market values couldn't be refreshed: these are the ones loaded earlier."} Analyze again to retry.</div>`;
    }

    // With no market values at all the age line is absent, so the failure goes under whatever the verdict shows.
    const noMarketFailHTML = () => (State.marketRankings.length === 0 ? marketFailHTML() : '');

    // Values with no saved format are an uploaded file, or a fetch from before formats were saved (S23 follow-up): the
    // app can't tell which, so it never replaces them by itself (improvements S38). Once they're a day old the line
    // says so and names the button that does.
    const OLD_FILE_NOTE = `. They're from a file or an earlier fetch, so they aren't refreshed automatically: tap Fetch market value in ${TRADE_FINDER_LINK} (below) for current ones.`;

    function marketAgeHTML() {
        if (State.marketRankings.length === 0) return '';
        const fresh = getFreshness(State.marketUpdatedAt, 0);
        // Values fetched for another format than this league's (S23 follow-up): said under the age, in the same amber.
        const warning = marketFormatWarning();
        // Values fetched from FantasyCalc (State.marketFormat is set only by a fetch; a file upload clears it) name it,
        // with a link, right under the numbers its ranks gave (improvements K8: FantasyCalc's terms ask for a credit
        // near its data; the owner chose this line). An uploaded file keeps the plain wording. With the league size they're
        // for (F71): FantasyCalc's nearest, so a 16-team league reads "for 14 teams".
        const size = State.marketFormat && State.marketFormat.teams ? ` for ${Number(State.marketFormat.teams)} teams` : '';
        const source = State.marketFormat
            ? `Market values from <a href="https://fantasycalc.com" target="_blank" rel="noopener noreferrer">FantasyCalc</a>${size}, ${fresh ? fresh.detail.charAt(0).toLowerCase() + fresh.detail.slice(1) : ''}`
            : `Market values: ${fresh ? fresh.detail : ''}`;
        return (fresh
            ? `<div class="mls-trade-market-age${fresh.isStale ? ' is-stale' : ''}">${source}${fresh.isStale ? (State.marketFormat ? `. Refresh them in ${TRADE_FINDER_LINK} (below) before you trade.` : OLD_FILE_NOTE) : '.'}</div>`
            : '')
            + (warning ? `<div class="mls-trade-market-age is-stale">${escapeHtml(warning)} Fetch again in ${TRADE_FINDER_LINK} (below).</div>` : '')
            + marketFailHTML();
    }

    // The names in a trade that match no player at all (runScout's rows mark them known: false), as shown on their rows.
    export function unknownNames(getResults, giveResults) {
        return getResults.concat(giveResults).filter(r => r.known === false).map(r => (r.exportRow && r.exportRow.name) || '?');
    }

    const SEASON_PICKER_BTN = `<button type="button" class="mls-btn-sm btn-link-inline" data-action="goToSeasonPicker">Choose on the Roster tab</button>`;

    // Superflex QB prices in use (round 7; round 6 warned instead): a quiet note under the tiles, only when a QB in the
    // trade is in the In-Season set, where it changes the numbers (round 14). On screen only.
    function sfQbNote(seasonSet, getResults, giveResults) {
        if (!seasonSet.sfQbPrices) return '';
        // Only a QB the In-Season set ranks takes those prices (a QB it leaves out counts as 0 Now either way).
        if (!getResults.concat(giveResults).some(r => r.exportRow && r.exportRow.pos === 'QB' && r.seasonMatched)) return '';
        return `<div class="trade-verdict-note" data-sf-qb-note>${SF_QB_NOTE.replaceAll('In-Season', '<span class="mls-nowrap">In-Season</span>')}</div>`;
    }

    // A superflex league whose own rankings (the ROS slot: a redraft league's ROS set, a dynasty league's dynasty set) look
    // 1QB, where no superflex prices are borrowed (round 8, the owner's choice (a)): a note with the way there, when a QB
    // is in the trade. Not when round 7's prices are in use (they cover the In-Season side). On screen only.
    function oneQbNote(getResults, giveResults, seasonSet) {
        if (seasonSet && seasonSet.sfQbPrices) return '';
        const league = getActiveLeague();
        if (!league || State.rosRankings.length === 0) return '';
        if (!getResults.concat(giveResults).some(r => r.exportRow && r.exportRow.pos === 'QB')) return '';
        // With its switch (round 9): price QBs by Market Consensus (superflex) instead.
        const q = leagueQbMarketPricing(league, State.rosRankings);
        if (!q.applies) return '';
        const word = hasSeasonSlot(league) ? 'dynasty' : 'ROS';
        return qbMarketNoteHTML(q, word, SEASON_PICKER_BTN.replace('Choose on the Roster tab', 'Change on the Roster tab'));
    }

    const signedPts = (n) => `${n >= 0 ? '+' : '\u2212'}${Math.abs(n).toLocaleString()}`;
    const totalsWaiver = (nums) => nums.bonusGet ? ` Includes a +${nums.bonusGet.toLocaleString()} waiver adjustment on what you get.`
        : nums.bonusGive ? ` Includes a +${nums.bonusGive.toLocaleString()} waiver adjustment on what you give.` : '';

    // The In-Season and Dynasty verdicts as two tiles (S24, round 4): "NOW" / "LONG-TERM", the verdict, the points and
    // swing, and the totals; each tinted by its verdict like the banners, its (i) naming the set. headline: dualHeadline's
    // sentence, for screen readers. laterFirst: Long-term, then Now. parts: renderTradeVerdict's. marks: markedNoteBox's, for each tile's totals.
    function dualVerdictTiles(seasonSet, now, later, headline, marks = {}, laterFirst = false) {
        const tile = (cls, label, set, setTip, p, mark) => {
            if (!p || !p.nums) return '';
            const { nums } = p;
            return `
            <div class="mls-trade-tile ${p.verdictClass} ${cls}">
                <div class="mls-trade-tile-label">${label}
                    <div class="tooltip-container"><div class="tooltip-icon">i</div><span class="tooltip-text">${setTip}${totalsWaiver(nums)} ${YOUR_METHOD}</span></div>
                </div>
                <div class="mls-trade-tile-set">by ${set}</div>
                <div class="trade-verdict-result mls-trade-tile-result">${p.verdictText}</div>
                ${p.incomplete ? '' : `<div class="mls-trade-tile-diff">${signedPts(nums.diff)} pts &middot; ${nums.swingPct.toFixed(0)}%</div>`}
                <div class="mls-trade-tile-totals">Get ${nums.getTotal.toLocaleString()} &middot; Give ${nums.giveTotal.toLocaleString()}${cardMark(mark)}</div>
            </div>`;
        };
        const pair = [tile('is-now', 'Now', '<span class="mls-nowrap">In-Season</span>', `This season, by your In-Season rankings (${escapeHtml(seasonSet.name || '')}).`, now, marks.now),
            tile('is-later', '<span class="mls-nowrap">Long-term</span>', 'dynasty', 'The long run, by your dynasty rankings.', later, marks.later)];
        const tiles = (laterFirst ? pair.reverse() : pair).join('');
        if (!tiles) return '';
        return `<div class="mls-trade-tiles" data-trade-verdict-dual role="group"${headline ? ` aria-label="${escapeHtml(headline)}"` : ''}>${tiles}</div>`;
    }

    // A set that values nothing in the trade has no tile: a note says which is missing and why (round 8).
    function missingTileNotes(now, later) {
        const missing = (p, set, tileName) => p && !p.nums && p.note
            ? `<div class="trade-verdict-note">None of these players are in your ${set} rankings, so there's no ${tileName} verdict.</div>` : '';
        return missing(now, '<span class="mls-nowrap">In-Season</span>', 'Now') + missing(later, 'dynasty', '<span class="mls-nowrap">Long-term</span>');
    }

    // A card's mark (round 17), after its totals: the same mark starts each note about that card. Read aloud as nothing
    // (the notes say what they're about).
    const cardMark = (mark) => mark ? `<span class="mls-note-mark" data-card-mark aria-hidden="true">${mark}</span>` : '';

    // Market Consensus beside your two verdicts (S24, round 4): one muted line, there for comparison, so it doesn't draw
    // the eye from your own. parts: renderTradeVerdict's, or null without market values.
    function marketStrip(p, mark = '') {
        if (!p) return '';
        if (!p.nums) return ''; // its note is in the tiles' notes box
        const { nums } = p;
        return `
        <div class="mls-trade-market-strip ${p.verdictClass}" data-trade-market-strip>
            <span class="mls-trade-market-strip-head"><span class="mls-trade-market-strip-label">Market</span>
                <span class="tooltip-container"><span class="tooltip-icon">i</span><span class="tooltip-text">By market consensus: the same estimate, applied to the market's ranks (Trade Finder below), for comparison.${totalsWaiver(nums)}</span></span></span>
            <span class="mls-trade-market-strip-result">${p.verdictText}</span>
            ${p.incomplete ? '' : `<span class="mls-nowrap">${signedPts(nums.diff)} &middot; ${nums.swingPct.toFixed(0)}%</span>`}
            <span class="mls-nowrap">Get ${nums.getTotal.toLocaleString()} &middot; Give ${nums.giveTotal.toLocaleString()}${cardMark(mark)}</span>
        </div>`;
    }

    // The tiles' notes box (round 10): each note once, in order. Round 17 (owner: "Herbert isn't in your In-Season
    // rankings" sat right under the Long-term tile, which it isn't about): each card with a note gets a mark, *, then
    // † and ‡, in the order the cards stand (Now, Long-term, Market); a note starts with the mark of every card it's about (a pick missing
    // from the market is about all three: "*†‡"). Notes about no card (a missing tile) get none.
    // groups: [{ key, shown (the card is on screen), notes: HTML strings, each holding .trade-verdict-note divs or '' }].
    // { html, marks: { now, later, market } }.
    const MARKS = ['*', '\u2020', '\u2021'];
    function markedNoteBox(groups) {
        const entries = new Map(); // text -> { div, keys }
        groups.forEach(g => g.notes.join('').replace(/<div class="trade-verdict-note"[^>]*>[\s\S]*?<\/div>/g, (div) => {
            const text = div.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
            if (!entries.has(text)) entries.set(text, { div, keys: new Set() });
            if (g.shown) entries.get(text).keys.add(g.key);
            return div;
        }));
        const marks = {};
        let next = 0;
        groups.forEach(g => { if (g.shown && [...entries.values()].some(e => e.keys.has(g.key))) marks[g.key] = MARKS[next++]; });
        const notes = [...entries.values()].map(({ div, keys }) => {
            const mark = groups.filter(g => keys.has(g.key)).map(g => marks[g.key]).join('');
            return mark ? div.replace(/^(<div[^>]*>)/, `$1<span class="mls-note-mark" aria-hidden="true">${mark}</span> `) : div;
        });
        return { marks, html: notes.length ? `<div class="mls-trade-tile-notes" data-tile-notes>${notes.join('')}</div>` : '' };
    }

    // The verdict's numbers, for the banner below and for the Trade Analyzer's headline under it (improvements
    // S14, js/mls/trade/lineupSection.js), so the two never disagree. getTotal/giveTotal include the waiver
    // adjustment (bonusGet/bonusGive). verdict: 'fair' | 'you' | 'them'. Returns null when nothing on either side
    // has a value.
    export function tradeVerdictNumbers(getResults, giveResults, valueKey) {
        // The math is verdictFromValues (trade/fairness.js, improvements S19), so "what would make it fair"
        // checks each suggestion with exactly the banner's numbers.
        return verdictFromValues(getResults.map(r => r[valueKey]), giveResults.map(r => r[valueKey]), {
            on: !!State.tradeSettings.waiverAdjustment, perSpot: State.tradeSettings.waiverAdjustmentValue
        });
    }

    // Draft picks in a note, repeats joined (improvements S38): "2027 1st" and "2027 1st (2)" read "both 2027 1sts".
    function pickListText(names) {
        const groups = new Map();
        names.forEach(n => { const base = pickBase(n); groups.set(base, (groups.get(base) || 0) + 1); });
        return [...groups].map(([base, n]) => escapeHtml(n === 1 ? base : n === 2 ? `both ${base}s` : `all ${n} ${base}s`)).join(', ');
    }

    // A pick in the trade with no value by this source (matchedKey: 'userMatched' | 'seasonMatched' | 'marketMatched'):
    // the total is missing it, so there's no verdict, no "To make it fair" and no value headline until it has one.
    export function hasUnvaluedPick(getResults, giveResults, matchedKey) {
        return getResults.concat(giveResults).some(r => !r[matchedKey] && r.exportRow && r.exportRow.pos === 'Pick');
    }

    // Builds one verdict banner (label + totals + Fair/Favors-You/Favors-Them) from a set of
    // GET/GIVE card results, keyed off whichever value field ("userValue" or "marketValue") and
    // matched flag the caller wants. Returns "" when the underlying data source isn't loaded at
    // all, or when nothing on either side matched it, so callers can concatenate freely and fall
    // back to a single prompt only when BOTH sources come back empty.
    // setWord: how the "isn't in your …" note names the rankings (S24: In-Season or dynasty).
    // asParts (S24, round 3): the pieces instead of the banner, for the In-Season / Dynasty card ({ note } with no total).
    function renderTradeVerdict(label, methodologyText, getResults, giveResults, valueKey, matchedKey, sourceLoaded, setWord = 'your ROS rankings', asParts = false) {
        if (!sourceLoaded) return "";

        const unmatched = getResults.concat(giveResults).filter(r => !r[matchedKey]);
        let unmatchedCount = unmatched.length;
        const nums = tradeVerdictNumbers(getResults, giveResults, valueKey);

        if (!nums) {
            if (asParts) return { note: unmatchedCount > 0 ? `<div class="trade-verdict-note">${label}: none of the players entered were found, so no value total could be calculated.</div>` : '' };
            return unmatchedCount > 0
                ? `<div class="trade-verdict-note" style="margin-bottom:1rem;">${label}: none of the players entered were found, so no value total could be calculated.</div>`
                : "";
        }
        const { getTotal, giveTotal, diff, swingPct } = nums;
        let waiverSubnoteGet = nums.bonusGet ? `<span class="trade-verdict-subnote">+${nums.bonusGet.toLocaleString()} waiver adj.</span>` : "";
        let waiverSubnoteGive = nums.bonusGive ? `<span class="trade-verdict-subnote">+${nums.bonusGive.toLocaleString()} waiver adj.</span>` : "";

        // A draft pick only ever has a market value (your ROS rankings have no picks), so one without a value
        // isn't a typo: say why instead of "not found" (improvements S14, round 6). exportRow is the Trade
        // Analyzer's (scout/engine.js).
        const isPick = (r) => !!(r.exportRow && r.exportRow.pos === 'Pick');
        const picks = unmatched.filter(isPick).map(r => r.exportRow.name);
        const missing = unmatched.filter(r => !isPick(r)).map(r => `<strong>${escapeHtml(r.exportRow ? r.exportRow.name : '?')}</strong>`);
        const plural = missing.length > 1;
        // Real players this source has no value for (round 11; typos never get this far). By your rankings an unranked
        // player is worth 0, by your own board (the Trade Analyzer's rule), so the verdict stands and says so. The market
        // simply doesn't know him, so its total is missing a piece: no verdict from it ("Incomplete").
        // A draft pick with no value (S38, round 3, owner's choice after "Fair Trade" showed over two unvalued 1sts when the
        // market fetch failed): a pick only ever has a market value, so by any source the total is missing it. No verdict.
        const incomplete = (matchedKey === 'marketMatched' && missing.length > 0) || picks.length > 0;
        const marketPlayersMissing = matchedKey === 'marketMatched' && missing.length > 0;
        let unmatchedNote = !missing.length ? ""
            : marketPlayersMissing
                ? `<div class="trade-verdict-note">${missing.join(', ')} ${plural ? "aren't" : "isn't"} in the market consensus data, so this total is missing ${plural ? 'them' : 'him'}.</div>`
                : `<div class="trade-verdict-note">${missing.join(', ')} ${plural ? "aren't" : "isn't"} in ${setWord}, so ${plural ? 'they count' : 'he counts'} as 0.</div>`;
        if (picks.length) {
            // "both 2027 1sts" for a repeated pick, not "2027 1st, 2027 1st (2)". Where the values come from is said by the
            // line under the verdicts (fetched, failed, or a file), so the note only says what's missing.
            const listed = pickListText(picks);
            const names = listed.charAt(0).toUpperCase() + listed.slice(1);
            const many = picks.length > 1;
            unmatchedNote += State.marketRankings.length > 0
                ? `<div class="trade-verdict-note" data-picks-unvalued>${names} ${many ? "aren't" : "isn't"} in the market consensus data, so this total is missing ${many ? 'them' : 'it'}.</div>`
                : `<div class="trade-verdict-note" data-picks-unvalued>${names} ${many ? 'need' : 'needs'} market values, so this total is missing ${many ? 'them' : 'it'}.${marketFetchFailed() ? '' : ` Turn on Auto-fetch market values (Value settings, above), or fetch them in ${TRADE_FINDER_LINK} (below).`}</div>`;
        }

        let verdictClass, verdictText;
        if (incomplete) {
            verdictClass = "verdict-incomplete";
            verdictText = "Incomplete";
        } else if (nums.verdict === 'fair') {
            verdictClass = "verdict-fair";
            verdictText = "Fair trade";
        } else if (nums.verdict === 'you') {
            verdictClass = "verdict-favor-you";
            verdictText = "Favors you";
        } else {
            verdictClass = "verdict-favor-them";
            verdictText = "Favors them";
        }

        if (asParts) return { nums, verdictClass, verdictText, unmatchedNote, incomplete };

        return `
        <div class="trade-verdict-banner ${verdictClass}">
            <div class="trade-verdict-source-label">
                By ${label[0].toLowerCase()}${label.slice(1)}
                <div class="tooltip-container">
                    <div class="tooltip-icon">i</div>
                    <span class="tooltip-text">${methodologyText}</span>
                </div>
            </div>
            <div class="trade-verdict-totals">
                <div class="trade-verdict-side">
                    <span class="trade-verdict-label">You receive</span>
                    <span class="trade-verdict-amount"><span class="trade-verdict-est">est.</span>${getTotal.toLocaleString()}</span>
                    ${waiverSubnoteGet}
                </div>
                <div class="trade-verdict-vs">vs</div>
                <div class="trade-verdict-side">
                    <span class="trade-verdict-label">You give</span>
                    <span class="trade-verdict-amount"><span class="trade-verdict-est">est.</span>${giveTotal.toLocaleString()}</span>
                    ${waiverSubnoteGive}
                </div>
            </div>
            <div class="trade-verdict-result">
                ${verdictText}
                ${incomplete ? '' : `<span class="trade-verdict-diff">(${diff >= 0 ? '+' : ''}${diff.toLocaleString()} pts, ${swingPct.toFixed(0)}%)</span>`}
            </div>
            ${unmatchedNote}
        </div>`;
    }
