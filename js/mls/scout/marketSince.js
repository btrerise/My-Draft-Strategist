// The "Mkt" chips' data and markup (improvements S25; the rules are in ../rankings/marketMoves.js): keeps the dynasty
// market of the day a dynasty set was saved, and compares it with today's on the Roster tab and in the Trade Analyzer.
// Reads and fills the stored market sets (./marketSets.js), never the values in use: those may be another format's, or
// your own file. With "Auto-fetch market values" off it asks for nothing. A failed fetch shows no chips and says nothing.
import { fetchMarketConsensusData } from '../../shared/api/market.js';
import { playerNameHTML } from '../../shared/ui/playerCard.js';
import { KEYS } from '../../shared/storage/keys.js';
import { marketMoveChipMarkup } from '../badges.js';
import { getActiveLeague } from '../helpers.js';
import { marketMove, moveDay, moveText, putSnapshot, snapshotFor, snapshotRanks } from '../rankings/marketMoves.js';
import { hasSeasonSlot } from '../rankings/season.js';
import { saveQuietly } from '../save.js';
import { State } from '../state.js';
import { keepMarketSet, leagueMarketFormat } from './marketDisconnect.js';
import { isMarketStale, marketFormatKey, marketFormatOf } from './marketSets.js';

const RETRY_MS = 60 * 1000;
// Past a day (offline, or auto-fetch off) a stored market isn't "now": no chips, as the Trade Analyzer turns its age amber.
const MARKET_TOO_OLD_MS = 24 * 60 * 60 * 1000;
const failedAt = new Map(); // format key -> when its last fetch failed

const dynastySet = (league) => (hasSeasonSlot(league) && State.rankingSets.ros.find(s => s.id === league.rosRankingSetId)) || null;
const dynastyFormat = (league) => marketFormatOf({ ...State.marketSettings, ...leagueMarketFormat(league), type: 'dynasty' }, league.settings?.teams);
const storedMarket = (key) => {
    const stored = State.marketSets && State.marketSets[key];
    return stored && stored.rows && stored.rows.length ? stored : null;
};

// The market for one format: { rows, updatedAt }, or null when it can't be had now.
async function freshMarket(format, key) {
    const stored = storedMarket(key);
    if (stored && !isMarketStale(stored.updatedAt)) return stored;
    if (State.tradeSettings.autoMarket === false || Date.now() - (failedAt.get(key) || 0) < RETRY_MS) return null;
    try {
        const { parsed } = await fetchMarketConsensusData('fantasycalc', 'dynasty', format.qbs, format.ppr, String(format.tep), format.teams);
        if (!parsed.length) throw new Error('no values');
        failedAt.delete(key);
        return { rows: parsed, updatedAt: Date.now() };
    } catch (e) {
        console.warn('Market moves: market values unavailable.', e && e.message ? e.message : e);
        failedAt.set(key, Date.now());
        return null;
    }
}

async function catchUp(activeToo) {
    const wanted = new Map(); // format key -> { format, sets: the dynasty sets with no market saved for it }
    const want = (league) => {
        const format = dynastyFormat(league), key = marketFormatKey(format);
        if (!wanted.has(key)) wanted.set(key, { format, sets: new Set() });
        return wanted.get(key);
    };
    State.leagues.forEach(l => {
        const set = dynastySet(l);
        if (!set || snapshotFor(State.marketSnapshots, set, marketFormatKey(dynastyFormat(l)))) return;
        want(l).sets.add(set);
    });
    const league = getActiveLeague();
    const activeKey = dynastySet(league) ? marketFormatKey(dynastyFormat(league)) : null;
    if (activeToo && activeKey) want(league);

    let snapped = false;
    await Promise.all([...wanted].map(async ([key, { format, sets }]) => {
        const market = await freshMarket(format, key);
        if (!market) return;
        if (key === activeKey && market !== storedMarket(key)) keepMarketSet(format, market.rows, market.updatedAt);
        sets.forEach(set => {
            // Deleted or replaced while the market loaded: a replaced one is asked for again next time.
            if (!State.rankingSets.ros.includes(set)) return;
            State.marketSnapshots = putSnapshot(State.marketSnapshots, State.rankingSets.ros, set, key, snapshotRanks(market.rows), market.updatedAt);
            snapped = true;
        });
    }));
    // Quietly: with no room it lasts for this visit, and the next visit starts it again.
    if (snapped) saveQuietly(KEYS.mls.marketSnapshots, JSON.stringify(State.marketSnapshots));
}

// What the open league's chips compare, for telling whether a drawing of them is out of date.
function movesStamp() {
    const league = getActiveLeague(), set = dynastySet(league);
    if (!set) return '';
    const key = marketFormatKey(dynastyFormat(league));
    return [set.id, key, snapshotFor(State.marketSnapshots, set, key)?.at, storedMarket(key)?.updatedAt].join('@');
}

// Saves any missing market, and with activeToo brings the open league's up to date. Resolves true when what the chips
// compare has changed since the call, whichever call changed it, so the caller redraws; never rejects. One run at a time.
let chain = Promise.resolve();
export function ensureMarketMoves({ activeToo = true } = {}) {
    const before = movesStamp();
    chain = chain.then(() => catchUp(activeToo)).catch(e => console.warn('Market moves unavailable.', e));
    return chain.then(() => movesStamp() !== before);
}

// The chip for one of the open league's players, or ''.
const rankCache = new WeakMap(); // market rows -> { cleanName: rank }
export function marketMoveChip(cleanName, opts) {
    const league = getActiveLeague();
    const set = dynastySet(league);
    if (!set || !cleanName) return '';
    const key = marketFormatKey(dynastyFormat(league));
    const then = snapshotFor(State.marketSnapshots, set, key), now = storedMarket(key);
    if (!then || !now || now.updatedAt <= then.at || Date.now() - now.updatedAt > MARKET_TOO_OLD_MS) return '';
    if (!rankCache.has(now.rows)) rankCache.set(now.rows, snapshotRanks(now.rows));
    const move = marketMove(then.ranks, rankCache.get(now.rows), cleanName);
    return move ? marketMoveChipMarkup(move.up, move.spots, moveText(move, then.at, set.updatedAt), opts) : '';
}

// FantasyCalc's terms ask for its name and a link near its data.
const SOURCE = '<a class="mls-mkt-source" href="https://fantasycalc.com" target="_blank" rel="noopener noreferrer">FantasyCalc</a>';

// Above the roster list: who has a chip, so you needn't scroll for them. '' when nobody has. players: in the list's order.
export function marketMovesLine(players) {
    const movers = players.map(p => [p, marketMoveChip(p.cleanName, { word: false })]).filter(([, chip]) => chip);
    if (!movers.length) return '';
    const league = getActiveLeague();
    const { at } = snapshotFor(State.marketSnapshots, dynastySet(league), marketFormatKey(dynastyFormat(league)));
    return `<div class="mls-mkt-line"><span>Market moves since ${moveDay(at)}, by ${SOURCE}:</span>${
        movers.map(([p, chip]) => `<span class="mls-mkt-mover">${playerNameHTML(p)}${chip}</span>`).join('')}</div>`;
}

// Under a trade's players. html: the rows, for whether any has a chip.
export function marketMovesCredit(html) {
    if (!html.includes('mls-mkt-chip')) return '';
    return '<div class="mls-mkt-credit">Mkt: big moves on the dynasty market since your rankings, from ' + SOURCE + '.</div>';
}
