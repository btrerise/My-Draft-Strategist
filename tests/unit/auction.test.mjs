// Auction drafts on the Board (improvements F67): js/mds/auction.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { auctionBudgets, auctionTeams, isAuction, moneyText, playerFinder, priceOf, pricePaid, yourSlot } from '../../js/mds/auction.js';

const pick = (pick_no, draft_slot, amount) => ({ pick_no, draft_slot, player_id: String(pick_no), metadata: { amount } });
const team = (draft, slot) => {
    const { picks, ...rest } = auctionTeams({ settings: { type: 'auction', teams: 2, rounds: 3 }, budgets: { 1: 200, 2: 200 }, ...draft })[slot - 1];
    return { ...rest, picks: picks.map(p => p.pick_no) };
};

test("a budget per slot, with a commissioner's change to one team's", () => {
    assert.deepEqual(auctionBudgets({ type: 'auction', settings: { teams: 3, budget: 200, budget_2: 180 } }), { 1: 200, 2: 180, 3: 200 });
    assert.equal(auctionBudgets({ type: 'snake', settings: { teams: 3, budget: 200 } }), null);
    assert.equal(auctionBudgets({ type: 'auction', settings: { teams: 3 } }), null);
    assert.equal(auctionBudgets({ type: 'auction' }), null);
});

test('players go to the team that bought them, in the order bought, and the money follows', () => {
    const rawDraftPicks = [pick(3, 1, '7'), pick(1, 1, '60'), pick(2, 2, '45')]; // Sleeper's prices are text
    assert.deepEqual(team({ rawDraftPicks }, 1), { slot: 1, spent: 67, left: 133, open: 1, max: 133, picks: [1, 3] });
    assert.deepEqual(team({ rawDraftPicks }, 2), { slot: 2, spent: 45, left: 155, open: 2, max: 154, picks: [2] });
    assert.deepEqual(team({}, 1), { slot: 1, spent: 0, left: 200, open: 3, max: 198, picks: [] });
});

test('a full roster bids nothing more, and never less than $0', () => {
    assert.equal(team({ rawDraftPicks: [1, 2, 3].map(n => pick(n, 1, '1')) }, 1).max, null);
    assert.deepEqual(team({ rawDraftPicks: [pick(1, 1, '900')] }, 1), { slot: 1, spent: 900, left: -700, open: 2, max: 0, picks: [1] });
});

test('a price Sleeper left out counts as nothing; $0 is a price', () => {
    assert.deepEqual([pick(1, 1, '12'), pick(1, 1, '0'), pick(1, 1, ''), pick(1, 1, undefined), {}, undefined].map(priceOf), [12, 0, null, null, null, null]);
    assert.equal(team({ rawDraftPicks: [{ pick_no: 1, draft_slot: 1 }] }, 1).spent, 0);
});

test('the money as text: left, over, or spent when the budget is not known', () => {
    assert.equal(moneyText({ left: 51, spent: 149 }), '$51 left');
    assert.equal(moneyText({ left: 0, spent: 200 }), '$0 left');
    assert.equal(moneyText({ left: -12, spent: 212 }), '$12 over');
    assert.equal(moneyText(auctionTeams({ settings: { teams: 1, rounds: 2 }, rawDraftPicks: [pick(1, 1, '30')] })[0]), '$30 spent');
});

test('isAuction', () => {
    assert.equal(isAuction({ settings: { type: 'auction' } }), true);
    assert.equal(isAuction({ settings: { type: 'snake' } }), false);
    assert.equal(isAuction({ settings: {} }), false);
    // Synced before the type was kept.
    assert.equal(isAuction({ settings: {}, rawDraftPicks: [pick(1, 1, '5')] }), true);
    assert.equal(isAuction({ settings: {}, rawDraftPicks: [pick(1, 1, undefined)] }), false);
    assert.equal(isAuction({ settings: { type: 'snake' }, rawDraftPicks: [pick(1, 1, '5')] }), false);
    assert.equal(isAuction(null), false);
});

test("a player loaded without Sleeper's ID is found by name, and your slot by your players when Sleeper doesn't say", () => {
    const sold = { pick_no: 1, draft_slot: 2, player_id: '9509', metadata: { first_name: 'Bijan', last_name: 'Robinson', amount: '71' } };
    const byName = { id: 5, name: 'Bijan Robinson', sleeperId: 'custom_0' }, byId = { id: 6, name: 'B. Robinson', sleeperId: '9509' };
    const draft = { settings: { type: 'auction', teams: 2, rounds: 3 }, rawDraftPicks: [sold], myTeam: [5] };
    assert.equal(playerFinder([byName])(sold), byName);
    assert.equal(playerFinder([byName, byId])(sold), byId);
    assert.equal(playerFinder([])(sold), undefined);
    assert.deepEqual([byName, byId, { id: 7, name: 'Josh Allen', sleeperId: '4984' }].map(p => pricePaid(draft, p)), [71, 71, null]);
    assert.equal(yourSlot(draft, playerFinder([byName])), 2);
    assert.equal(yourSlot({ ...draft, mySlot: 1 }, playerFinder([byName])), 1);
    assert.equal(yourSlot({ ...draft, myTeam: [] }, playerFinder([byName])), null);
});

test("open spots are Sleeper's, whatever Settings says the rounds are", () => {
    assert.equal(team({ spots: 4 }, 1).max, 197);
});
