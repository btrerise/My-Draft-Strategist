// Lineup Strategist's side of "Send to another device" (improvements S69; the sheets are js/shared/send/device.js): what
// goes in a parcel, and how it's saved here without touching anything that wasn't sent.
import { KEYS, isDeviceKey, isMlsOwnedKey, isMlsOwnedOrLegacyKey } from '../shared/storage/keys.js';
import { ownBackupData, replaceOwnedKeys } from '../shared/storage/restoreBackup.js';

const K = KEYS.mls;
const SETS = [K.rankingSetsRos, K.rankingSetsWeekly];
const SOS = [K.sos, K.sosUpdated, K.sosSource, K.sosReversed];
const RANKINGS = [...SETS, K.ros, K.rosUpdated, K.weekly, K.weeklyUpdated, K.matchupReversed];
// Which rankings a league uses is saved on the league: these fields go with "Rankings only", by league id.
const LINK_FIELDS = ['rosRankingSetId', 'weeklyRankingSetId', 'seasonRankingSetId', 'rosRankings', 'weeklyRankings', 'rosRankingsUpdatedAt', 'weeklyRankingsUpdatedAt',
    'seasonMovedToRos']; // whose set sits in the ROS slot (leagues/sync.js), so it goes with the slots

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const listIn = (data, key) => {
    try { const v = JSON.parse(data[key]); return Array.isArray(v) ? v : []; } catch { return []; }
};
const countSets = (data) => SETS.reduce((n, k) => n + listIn(data, k).length, 0);
const hasSos = (data) => { try { return Object.keys(JSON.parse(data[K.sos])).length > 0; } catch { return false; } };
// Rankings that aren't in a named set (from before sets).
const hasLoose = (data) => [K.ros, K.weekly].some(k => listIn(data, k).length > 0);
const pick = (data, keys) => Object.fromEntries(keys.filter(k => data[k] !== undefined).map(k => [k, data[k]]));

export function readOwned(storage = localStorage) {
    const data = {};
    for (let i = 0; i < storage.length; i++) {
        const k = storage.key(i);
        if (isMlsOwnedKey(k) && !isDeviceKey('mls', k)) data[k] = storage.getItem(k);
    }
    return data;
}

const rankingsText = (data) => {
    const sets = countSets(data);
    return sets ? plural(sets, 'ranking set') : hasLoose(data) ? 'your rankings' : '';
};

export function choices(data = readOwned()) {
    const leagues = listIn(data, K.leagues).length;
    const rankings = rankingsText(data);
    if (!leagues && !rankings) return [];
    const parts = [leagues && plural(leagues, 'league'), rankings].filter(Boolean).join(', ');
    const all = { what: 'all', title: 'Everything', text: `${parts} and your settings. Replaces what Lineup Strategist has saved on the other device.` };
    if (!rankings) return [all];
    const only = `${rankings[0].toUpperCase()}${rankings.slice(1)}${hasSos(data) ? ' and your SoS' : ''}. Leagues and settings on the other device stay as they are.`;
    return [all, { what: 'rankings', title: 'Rankings only', text: only }];
}

export function pack(what, data = readOwned()) {
    if (what === 'all') return { data };
    const links = Object.fromEntries(listIn(data, K.leagues).map(l => [l.leagueId, Object.fromEntries(LINK_FIELDS.map(f => [f, l[f] ?? null]))]));
    // Until its switch is first set, the matchup ranks' direction follows the SoS one (state.js), which may not go: say it.
    const matchup = { [K.matchupReversed]: data[K.matchupReversed] ?? (data[K.sosReversed] === '1' ? '1' : '0') };
    return { data: { ...pick(data, [...RANKINGS, ...(hasSos(data) ? SOS : [])]), ...matchup }, links };
}

const sentData = (parcel) => ownBackupData(parcel.data, k => isMlsOwnedKey(k) && !isDeviceKey('mls', k)) || {};

// What "Rankings only" writes here. The leagues on both devices use the sets they use on the sender; a league only this
// device has keeps its own, so those sets stay.
function rankingsPlan(parcel, here) {
    const sent = pick(sentData(parcel), [...RANKINGS, ...SOS]);
    const links = parcel.links || {};
    const known = (l) => Object.hasOwn(links, l.leagueId);
    const leagues = listIn(here, K.leagues);
    const data = { ...sent };
    const needed = new Set(leagues.filter(l => !known(l)).flatMap(l => [l.rosRankingSetId, l.seasonRankingSetId, l.weeklyRankingSetId]));
    let replaced = 0;
    SETS.forEach(key => {
        const incoming = listIn(sent, key);
        const mine = listIn(here, key);
        const kept = mine.filter(s => needed.has(s.id) && !incoming.some(x => x.id === s.id));
        replaced += mine.length - kept.length;
        data[key] = JSON.stringify([...incoming, ...kept]);
    });
    if (leagues.length) {
        data[K.leagues] = JSON.stringify(leagues.map(l => (known(l)
            ? { ...l, ...Object.fromEntries(LINK_FIELDS.filter(f => links[l.leagueId][f] !== undefined).map(f => [f, links[l.leagueId][f]])) } : l)));
    }
    const keys = [...RANKINGS, ...(sent[K.sos] ? SOS : []), ...(leagues.length ? [K.leagues] : [])];
    return { data, keys, replaced, leagues, matched: leagues.filter(known).length };
}

export function contents(parcel) {
    const data = sentData(parcel);
    const rows = [];
    if (parcel.what === 'all') rows.push(['Leagues', String(listIn(data, K.leagues).length)]);
    const sets = countSets(data);
    if (sets || !hasLoose(data)) rows.push(['Ranking sets', String(sets)]);
    else rows.push(['Rankings', 'Included']);
    if (parcel.what === 'all') rows.push(['Settings', 'Included']);
    else if (hasSos(data)) rows.push(['SoS', 'Included']);
    return rows;
}

export function summary(parcel) {
    const data = sentData(parcel);
    const leagues = parcel.what === 'all' ? listIn(data, K.leagues).length : 0;
    return [leagues && plural(leagues, 'league'), rankingsText(data).replace('your rankings', leagues ? 'rankings' : 'Rankings')].filter(Boolean).join(' and ');
}

export function replaces(parcel, here = readOwned()) {
    const sets = countSets(here);
    if (parcel.what === 'all') {
        const leagues = listIn(here, K.leagues).length;
        const mine = [leagues && plural(leagues, 'league'), rankingsText(here).replace('your rankings', 'the rankings')].filter(Boolean).join(' and ');
        const what = mine.replace(/^the /, '') || (hasSos(here) ? 'SoS and settings' : Object.keys(here).length ? 'settings' : '');
        return what ? `This replaces the ${what} saved on this device.` : '';
    }
    const { replaced } = rankingsPlan(parcel, here);
    const lost = [
        replaced ? `${replaced === sets ? 'the ' : ''}${plural(replaced, 'ranking set')}` : !sets && hasLoose(here) ? 'the rankings' : '',
        hasSos(here) && hasSos(sentData(parcel)) ? 'the SoS' : '',
    ].filter(Boolean).join(' and ');
    return lost ? `This replaces ${lost} saved on this device. Its leagues and settings stay.` : '';
}

// Rankings only, for leagues the sender doesn't have.
export function note(parcel, here = readOwned()) {
    if (parcel.what === 'all') return '';
    const { leagues, matched } = rankingsPlan(parcel, here);
    if (!leagues.length) return "This device has no leagues yet. Send Everything to bring those too.";
    const left = leagues.length - matched;
    return left ? `${plural(left, 'league')} here ${left === 1 ? "isn't" : "aren't"} on the other device, so ${left === 1 ? 'it keeps its' : 'they keep their'} own rankings.` : '';
}

export function save(parcel, storage = localStorage) {
    if (parcel.what === 'all') {
        return replaceOwnedKeys('mls', sentData(parcel), k => isMlsOwnedOrLegacyKey(k) && !isDeviceKey('mls', k), storage);
    }
    const { data, keys } = rankingsPlan(parcel, readOwned(storage));
    return replaceOwnedKeys('mls', data, k => keys.includes(k), storage);
}

export const sendConfig = { app: 'MLS', name: 'Lineup Strategist', path: '/lineup/', choices: () => choices(), pack: (what) => pack(what), contents, summary, keys: { done: K.sendDone, guide: K.hideGuideBanner, tips: K.tipsSeen }, replaces: (p) => replaces(p), note: (p) => note(p), save: (p) => save(p) };
