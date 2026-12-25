// Draft Strategist's side of "Send to another device" (improvements S69; the sheets are js/shared/send/device.js): what
// goes in a parcel, and how it's saved here without touching anything that wasn't sent.
import { KEYS, isDeviceKey, isMdsOwnedKey, isMdsOwnedOrLegacyKey, mdsDraftPoolKey } from '../shared/storage/keys.js';
import { normalizeName } from '../shared/names.js';
import { ownBackupData, replaceOwnedKeys } from '../shared/storage/restoreBackup.js';

const K = KEYS.mds;
// The player list with where it and its ADP came from, and the call-outs (targets, avoids, darts).
const RANKINGS = [K.players, K.meta, K.adpMeta, K.targets, K.avoids, K.darts];

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const listIn = (data, key) => {
    try { const v = JSON.parse(data[key]); return Array.isArray(v) ? v : []; } catch { return []; }
};
const picks = (d) => (d.draftedPlayers || []).length;
// The draft every browser starts with isn't one you made until it has a pick.
const draftsIn = (data) => listIn(data, K.drafts).filter(d => d.draftId !== 'draft_default' || picks(d)).length;
const playersIn = (data) => listIn(data, K.players).length;
const pick = (data, keys) => Object.fromEntries(keys.filter(k => data[k] !== undefined).map(k => [k, data[k]]));

export function readOwned(storage = localStorage) {
    const data = {};
    for (let i = 0; i < storage.length; i++) {
        const k = storage.key(i);
        if (isMdsOwnedKey(k) && !isDeviceKey('mds', k)) data[k] = storage.getItem(k);
    }
    return data;
}

export function choices(data = readOwned()) {
    const drafts = draftsIn(data);
    const players = playersIn(data);
    if (!drafts && !players) return [];
    const rankings = players ? `your rankings (${plural(players, 'player')})` : '';
    const parts = [drafts && plural(drafts, 'draft'), rankings].filter(Boolean).join(', ');
    const all = { what: 'all', title: 'Everything', text: `${parts[0].toUpperCase()}${parts.slice(1)} and your settings. Replaces what Draft Strategist has saved on the other device.` };
    if (!players) return [all];
    return [all, { what: 'rankings', title: 'Rankings only', text: `${plural(players, 'player')}, with your targets, avoids and darts. Drafts and settings on the other device stay as they are.` }];
}

export const pack = (what, data = readOwned()) => ({ data: what === 'all' ? data : pick(data, RANKINGS) });

const sentData = (parcel) => ownBackupData(parcel.data, k => isMdsOwnedKey(k) && !isDeviceKey('mds', k)) || {};
const openDraft = (here) => {
    const drafts = listIn(here, K.drafts);
    return drafts.find(d => d.draftId === here[K.activeDraftId]) || drafts[0] || null;
};
const sleeperIdOf = (p) => (p.sleeperId && !String(p.sleeperId).startsWith('custom_') ? String(p.sleeperId) : '');
const nameOf = (p) => `${normalizeName(p.name)}|${p.posGroup}`;
const UNRANKED = 999; // as Live Sync marks a pick the rankings don't have (sleeperSync.js)

// Finds a player in a list: by Sleeper ID, else by name when either side has no ID (a list uploaded offline has none).
function finder(players) {
    const byId = new Map();
    const byName = new Map();
    const add = (p) => {
        if (sleeperIdOf(p)) byId.set(sleeperIdOf(p), p);
        if (!byName.has(nameOf(p))) byName.set(nameOf(p), p);
    };
    players.forEach(add);
    const find = (p) => {
        const named = byName.get(nameOf(p));
        return byId.get(sleeperIdOf(p)) || (named && !(sleeperIdOf(p) && sleeperIdOf(named)) ? named : null);
    };
    return { add, find };
}

// "Rankings only" goes to the draft that's open, as an upload does; the other drafts keep their own lists. A draft knows
// its players by their place in the list, so its picks and queue move to the same players' new places. A picked or queued
// player the new list doesn't have goes on the end of it, unranked.
export function rankingsPlan(parcel, here) {
    const data = pick(sentData(parcel), RANKINGS);
    const draft = openDraft(here);
    const keys = [...RANKINGS];
    if (!draft) return { data, keys };

    const poolKey = mdsDraftPoolKey(draft.draftId);
    const before = new Map((listIn(here, poolKey).length ? listIn(here, poolKey) : listIn(here, K.players)).map(p => [p.id, p]));
    const players = listIn(data, K.players);
    const list = finder(players);
    let last = players.reduce((n, p) => Math.max(n, p.id), 0);
    const move = (id) => {
        const p = before.get(id);
        if (!p) return id;
        const there = list.find(p);
        if (there) return there.id;
        last += 1;
        const added = { ...p, id: last, rank: UNRANKED, tier: '-' };
        players.push(added);
        list.add(added);
        return last;
    };
    const moved = { ...draft };
    ['draftedPlayers', 'myTeam', 'queue'].forEach(f => { if (Array.isArray(draft[f])) moved[f] = draft[f].map(move); });
    data[K.players] = data[poolKey] = JSON.stringify(players);
    data[K.drafts] = JSON.stringify(listIn(here, K.drafts).map(d => (d === draft || d.draftId === draft.draftId ? moved : d)));
    return { data, keys: [...keys, poolKey, K.drafts] };
}

export function contents(parcel) {
    const data = sentData(parcel);
    const players = ['Ranked players', String(playersIn(data))];
    return parcel.what === 'all' ? [['Drafts', String(draftsIn(data))], players, ['Settings', 'Included']] : [players, ['Targets, avoids, darts', 'Included']];
}

export function summary(parcel) {
    const data = sentData(parcel);
    const drafts = parcel.what === 'all' ? draftsIn(data) : 0;
    const players = playersIn(data);
    return [drafts && plural(drafts, 'draft'), players && plural(players, 'ranked player')].filter(Boolean).join(' and ');
}

const filled = (v) => !!v && v !== '[]' && v !== '""';
const hasCallouts = (data) => [K.targets, K.avoids, K.darts].some(k => filled(data[k]));
// What every browser has from its first visit isn't a setting anyone chose.
const FROM_THE_START = [K.storageVersion, K.drafts, K.activeDraftId];
const hasOwnSettings = (data) => Object.keys(data).some(k => !FROM_THE_START.includes(k) && filled(data[k]) && !(k === K.showHeadshots && data[k] === 'true'));

export function replaces(parcel, here = readOwned()) {
    const drafts = draftsIn(here);
    const players = playersIn(here);
    if (parcel.what === 'all') {
        const mine = [drafts && plural(drafts, 'draft'), players && 'rankings'].filter(Boolean).join(' and ');
        return mine || hasOwnSettings(here) ? `This replaces the ${mine || 'settings'} saved on this device.` : '';
    }
    if (players) return 'This replaces the rankings in the draft open on this device. Its picks and settings stay.';
    return hasCallouts(here) ? 'This replaces the targets, avoids and darts saved on this device.' : '';
}

// The other drafts keep their own lists, as after an upload.
export function note(parcel, here = readOwned()) {
    return parcel.what === 'rankings' && listIn(here, K.drafts).length > 1 ? 'Your other drafts keep their own rankings.' : '';
}

export function save(parcel, storage = localStorage) {
    if (parcel.what === 'all') {
        return replaceOwnedKeys('mds', sentData(parcel), k => isMdsOwnedOrLegacyKey(k) && !isDeviceKey('mds', k), storage);
    }
    const { data, keys } = rankingsPlan(parcel, readOwned(storage));
    return replaceOwnedKeys('mds', data, k => keys.includes(k), storage);
}

export const sendConfig = { app: 'MDS', name: 'Draft Strategist', path: '/', choices: () => choices(), pack: (what) => pack(what), contents, summary, keys: { done: K.sendDone, guide: K.hideGuideBanner, tips: K.tipsSeen }, replaces: (p) => replaces(p), note: (p) => note(p), save: (p) => save(p) };
