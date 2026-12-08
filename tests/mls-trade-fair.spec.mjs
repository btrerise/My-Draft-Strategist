// "To make it fair" in the Trade Analyzer (improvements S19): under a lopsided verdict, the gap in words and players
// from the roster of the side that has to add, each with Add; Add puts him on the trade, which re-runs in place.
// The picking itself is unit-tested (tests/unit/makeFair.test.mjs); this covers the screen on the fixture league.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test, expect } from '@playwright/test';
import { openApp, expectClean, showTab, seedMls, loadMlsRankings, callApp } from './helpers.mjs';

async function runTrade(page, get, give) {
    await callApp(page, 'setTradePlayers', 'get', get);
    await callApp(page, 'setTradePlayers', 'give', give);
    await page.evaluate(() => document.activeElement && document.activeElement.blur());
    const btn = page.locator('[data-action="runScout"][data-scout-type="trade"]');
    await btn.evaluate(el => el.scrollIntoView({ block: 'center' }));
    await btn.click();
    await expect(page.locator('#tradeOutput')).toContainText(get.length && give.length ? 'You Receive' : 'only one side');
}

const fair = (page) => page.locator('#tradeOutput [data-trade-fair]');
// The suggestions to add, and (round 5) the pieces to take off; the names without the "Fair · ..." line under them.
const adds = (page) => fair(page).locator('[data-fair-adds] .mls-trade-fair-item');
const removals = (page) => fair(page).locator('[data-fair-removals] .mls-trade-fair-item');
const undoLine = (page) => page.locator('#tradeOutput [data-trade-fair-undo]');
// Round 10 and 14: on a row of the box nothing overlaps (badges, names, value, button), and each name stays whole and
// inside its column. The column's box stays narrow (min-width 0) while its text spills, so the names' text is measured.
const rowOverlaps = (rows) => rows.evaluateAll(lis => lis.flatMap(li => {
            const boxes = ['.mls-trade-fair-badges', '.mls-trade-fair-names', '.mls-trade-fair-val', 'button'].map(sel => li.querySelector(sel).getBoundingClientRect());
            const out = [];
            for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
                const a = boxes[i], b = boxes[j];
                if (a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5) out.push(`${li.innerText.split('\n')[0]}: ${i} over ${j}`);
            }
            // The value and its button stay together on one line (round 14: the button alone wrapped, to the left).
            const v = li.querySelector('.mls-trade-fair-val').getBoundingClientRect(), btn = li.querySelector('button').getBoundingClientRect();
            if (Math.abs((v.top + v.bottom) / 2 - (btn.top + btn.bottom) / 2) > 8) out.push(`${li.innerText.split('\n')[0]}: value and button on different lines`);
            if (btn.right > li.getBoundingClientRect().right + 0.5) out.push(`${li.innerText.split('\n')[0]}: button past the row`);
            // Names stay whole (each player on one line) and inside their column: the column's own box stays narrow
            // (min-width: 0) while its text spills over the value, so measure the text.
            const col = li.querySelector('.mls-trade-fair-names').getBoundingClientRect();
            li.querySelectorAll('.mls-trade-fair-player').forEach(p => {
                if (p.getClientRects().length > 1) out.push(`${p.innerText} broken`);
                const r = p.getBoundingClientRect();
                if (r.right > col.right + 0.5) out.push(`${p.innerText} runs ${Math.round(r.right - col.right)}px past its column`);
            });
            return out;
        }));

const yourVerdict = (page) => page.locator('#tradeOutput .trade-verdict-banner').first();
const at375 = (page) => test.info().project.name === 'phone' ? page.setViewportSize({ width: 375, height: 844 }) : null;
const noSideScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
// Who has each player in the active league (clean name -> owner, "You" for you).
const ownerMap = (page) => page.evaluate(async () => {
    const { State } = await import('/js/mls/state.js');
    return State.leagues.find(l => l.leagueId === State.activeLeagueId).globalRosterMap;
});
const clean = (n) => n.toLowerCase().replace(/[^a-z]/g, '');

async function setup(page) {
    await at375(page);
    const state = await openApp(page, '/lineup/');
    await seedMls(page);
    await loadMlsRankings(page);
    await showTab(page, 'scout');
    return state;
}

// The fixture league as a dynasty league, synced, so the sync reads its traded picks (Rival's 2027 1st is yours, your
// 2027 2nd is Rival's: tests/fixtures/sleeper/make-fixtures.mjs), with two draft rounds.
async function setupDynasty(page) {
    await at375(page);
    const state = await openApp(page, '/lineup/');
    const league = JSON.parse(readFileSync(fileURLToPath(new URL('./fixtures/sleeper/league.json', import.meta.url)), 'utf8'));
    league.settings = { ...league.settings, type: 2, draft_rounds: 2 };
    await page.route(/^https:\/\/api\.sleeper\.app\/v1\/league\/\d+$/, (route) => route.fulfill({ json: league }));
    await seedMls(page);
    await loadMlsRankings(page);
    return state;
}

test.describe('Trade Analyzer: what would make it fair', () => {
    test('favors them: suggestions from Rival\'s roster; Add puts one on the trade and it turns Fair', async ({ page }) => {
        const state = await setup(page);
        // Bijan (Rival's) for your two best: Favors Them by Your Rankings.
        await runTrade(page, ['Bijan Robinson'], ["Ja'Marr Chase", 'Justin Jefferson']);
        await expect(yourVerdict(page)).toContainText('Favors Them');
        const box = fair(page);
        await expect(box).toHaveCount(1);
        await expect(box).toContainText(/To make it fair, they'd add [\d,]+–[\d,]+/);
        // 1 for 2: one more player on your side ends the waiver credit, so the "about" figure is bigger than the gap.
        await expect(box).toContainText("By Your Rankings, from Rival Team's roster (waiver adjustment included):");
        const items = adds(page);
        const count = await items.count();
        expect(count).toBeGreaterThan(0);
        expect(count).toBeLessThanOrEqual(3);

        // Every suggestion is Rival's, ranked, and not already in the trade.
        const owners = await ownerMap(page);
        const names = await items.locator('.mls-trade-fair-player').allInnerTexts();
        const byClean = Object.fromEntries(Object.entries(owners).map(([k, v]) => [clean(k), v]));
        names.forEach(n => {
            expect(byClean[clean(n)]).toBe('Rival Team');
            expect(n).not.toBe('Bijan Robinson');
        });
        await expect(items.first().locator('.mls-trade-fair-num')).toHaveText(/^[\d,]+$/);
        // Round 9: the head gives the fair range, and every suggestion's value is inside it.
        const [low, high] = (await box.locator('.mls-trade-fair-head strong').innerText()).split('–').map(v => Number(v.replace(/,/g, '')));
        for (const v of await items.locator('.mls-trade-fair-num').allInnerTexts()) {
            const n = Number(v.replace(/,/g, ''));
            expect(n).toBeGreaterThanOrEqual(low);
            expect(n).toBeLessThanOrEqual(high);
        }
        // Each says where it lands the trade (round 5), and they read most valuable first.
        for (const t of await items.locator('.mls-trade-fair-lands').allInnerTexts()) expect(t).toMatch(/^Fair · (even|\d+% (your|their) way)$/);
        const vals = (await items.locator('.mls-trade-fair-num').allInnerTexts()).map(v => Number(v.replace(/,/g, '')));
        expect(vals).toEqual([...vals].sort((a, b) => b - a));

        // Below the verdicts, above "Power Rankings after the trade".
        expect(await page.locator('#tradeOutput').evaluate(el => {
            const f = el.querySelector('[data-trade-fair]'), banners = el.querySelectorAll('.trade-verdict-banner');
            const after = !!(banners[banners.length - 1].compareDocumentPosition(f) & Node.DOCUMENT_POSITION_FOLLOWING);
            const impact = el.querySelector('[data-trade-impact]');
            return after && !!(f.compareDocumentPosition(impact) & Node.DOCUMENT_POSITION_FOLLOWING);
        })).toBe(true);

        // Phone width: one suggestion per line, names whole, Add inside the screen.
        if (test.info().project.name === 'phone') {
            const rows = await items.evaluateAll(lis => lis.map(li => {
                const r = li.getBoundingClientRect(), add = li.querySelector('button').getBoundingClientRect();
                const name = li.querySelector('.mls-trade-fair-player');
                const lh = parseFloat(getComputedStyle(name).lineHeight) || 20;
                return { left: r.left, width: r.width, addRight: add.right, nameOneLine: name.getBoundingClientRect().height < lh * 1.5 };
            }));
            const parentWidth = await box.locator('[data-fair-adds]').evaluate(ul => ul.getBoundingClientRect().width);
            rows.forEach(r => {
                expect(Math.round(r.width)).toBe(Math.round(parentWidth));
                expect(r.addRight).toBeLessThanOrEqual(375);
                expect(r.nameOneLine).toBe(true);
            });
            expect(await noSideScroll(page)).toBe(true);
        }

        // Add: the first suggestion becomes a token on what you get, and the trade re-runs where it is.
        const first = names[0];
        await items.first().locator('[data-action="addFairSuggestion"]').click();
        await expect(page.locator('#tradeGetTokens .mls-trade-token')).toHaveCount(2);
        await expect(page.locator('#tradeGetTokens')).toContainText(first);
        await expect(page.locator('#tradeOutput .mls-trade-row')).toHaveCount(4);
        await expect(yourVerdict(page)).toContainText('Fair Trade');
        await expect(fair(page)).toHaveCount(0);

        // Undo (round 5): a line where the box was puts the trade back as it was.
        await expect(undoLine(page)).toContainText(`Added ${first}.`);
        await undoLine(page).locator('[data-action="undoFairChange"]').click();
        await expect(page.locator('#tradeGetTokens .mls-trade-token')).toHaveCount(1);
        await expect(yourVerdict(page)).toContainText('Favors Them');
        await expect(fair(page)).toHaveCount(1);
        await expect(undoLine(page)).toHaveCount(0);

        // Or take off your side: either of your two players alone makes it fair; Remove takes him off and re-runs.
        await expect(fair(page)).toContainText('Or take off your side:');
        await expect(removals(page)).toHaveCount(2);
        const off = await removals(page).first().locator('.mls-trade-fair-player').innerText();
        await removals(page).first().locator('[data-action="removeFairPiece"]').click();
        await expect(page.locator('#tradeGiveTokens .mls-trade-token')).toHaveCount(1);
        await expect(page.locator('#tradeGiveTokens')).not.toContainText(off);
        await expect(yourVerdict(page)).toContainText('Fair Trade');
        await expect(undoLine(page)).toContainText(`Took off ${off}.`);
        // The search didn't take focus (a phone's keyboard would cover the result).
        expect(await page.evaluate(() => document.activeElement && document.activeElement.id)).not.toBe('tradeGiveSearch');
        // Any other change drops the Undo.
        await callApp(page, 'setTradePlayers', 'get', ['Bijan Robinson', 'Jahmyr Gibbs']);
        await page.locator('[data-action="runScout"][data-scout-type="trade"]').click();
        await expect(page.locator('#tradeOutput .mls-trade-row')).toHaveCount(3);
        await expect(undoLine(page)).toHaveCount(0);
        await expectClean(page, state);
    });

    test('favors you: you\'d add, from your roster', async ({ page }) => {
        const state = await setup(page);
        await runTrade(page, ['Bijan Robinson', 'Jahmyr Gibbs'], ["Ja'Marr Chase"]);
        await expect(yourVerdict(page)).toContainText('Favors You');
        await expect(fair(page)).toContainText(/To make it fair, you'd add [\d,]+–[\d,]+/);
        await expect(fair(page)).toContainText('from your roster');
        const owners = await ownerMap(page);
        const byClean = Object.fromEntries(Object.entries(owners).map(([k, v]) => [clean(k), v]));
        const names = await adds(page).locator('.mls-trade-fair-player').allInnerTexts();
        expect(names.length).toBeGreaterThan(0);
        // Or ask for less: one of the two you'd get.
        await expect(fair(page)).toContainText('Or ask for less:');
        names.forEach(n => { expect(byClean[clean(n)]).toBe('You'); expect(n).not.toBe("Ja'Marr Chase"); });
        await adds(page).first().locator('[data-action="addFairSuggestion"]').click();
        await expect(page.locator('#tradeGiveTokens .mls-trade-token')).toHaveCount(2);
        await expect(yourVerdict(page)).toContainText('Fair Trade');
        await expect(fair(page)).toHaveCount(0);
        await expectClean(page, state);
    });

    test('a fair trade, a one-sided entry and no rankings show none', async ({ page }) => {
        const state = await setup(page);
        await runTrade(page, ['Bijan Robinson'], ["Ja'Marr Chase"]);
        await expect(yourVerdict(page)).toContainText('Fair Trade');
        await expect(fair(page)).toHaveCount(0);
        await runTrade(page, ['Bijan Robinson'], []);
        await expect(fair(page)).toHaveCount(0);
        await page.evaluate(async () => {
            const { State } = await import('/js/mls/state.js');
            State.rosRankings = []; State.marketRankings = [];
        });
        await runTrade(page, ['Bijan Robinson'], ["Ja'Marr Chase", 'Justin Jefferson']);
        await expect(page.locator('#tradeOutput')).toContainText('to get a value total and fairness verdict');
        await expect(fair(page)).toHaveCount(0);
        await expectClean(page, state);
    });

    test('pairs when no single player fits; Add both puts both on the trade', async ({ page }) => {
        const state = await setup(page);
        await page.evaluate(async () => { (await import('/js/mls/state.js')).State.tradeSettings.waiverAdjustment = false; });
        await runTrade(page, ['Bijan Robinson'], ["Ja'Marr Chase", 'Justin Jefferson', 'CeeDee Lamb']);
        await expect(yourVerdict(page)).toContainText('Favors Them');
        // The same numbers as the head's range (round 10: it said "closes a 19,100 gap" under "16,220–22,340").
        const range = await fair(page).locator('.mls-trade-fair-head strong').innerText();
        await expect(fair(page)).toContainText(`No single player on Rival Team's roster is worth ${range.split('–')[0]} or more. By Your Rankings, these pairs would:`);
        // Round 10 (my review as a user): at 375px a pair's names ran over its value. Nothing in a line may overlap.
        expect(await rowOverlaps(adds(page))).toEqual([]);
        const pair = adds(page).first();
        await expect(pair.locator('.mls-trade-fair-player')).toHaveCount(2);
        await expect(pair.locator('.pos-badge')).toHaveCount(2);
        await expect(pair.locator('button')).toHaveText('Add both');
        await pair.locator('button').click();
        await expect(page.locator('#tradeGetTokens .mls-trade-token')).toHaveCount(3);
        await expect(yourVerdict(page)).toContainText('Fair Trade');
        await expect(fair(page)).toHaveCount(0);
        await expectClean(page, state);
    });

    test('nobody fits: a one-line note', async ({ page }) => {
        const state = await setup(page);
        // Rival keeps only two players: one too small alone, and nothing else to pair with. The waiver adjustment is
        // off: its auto value comes from the best free agents, which Rival's dropped players would become.
        await page.evaluate(async () => {
            const { State } = await import('/js/mls/state.js');
            State.tradeSettings.waiverAdjustment = false;
            const league = State.leagues.find(l => l.leagueId === State.activeLeagueId);
            const keep = new Set(['bijanrobinson', 'kyrenwilliams']);
            Object.keys(league.globalRosterMap).forEach(k => { if (league.globalRosterMap[k] === 'Rival Team' && !keep.has(k)) delete league.globalRosterMap[k]; });
        });
        await runTrade(page, ['Bijan Robinson'], ["Ja'Marr Chase", 'Justin Jefferson', 'CeeDee Lamb']);
        await expect(yourVerdict(page)).toContainText('Favors Them');
        await expect(fair(page)).toContainText(/No player or pair on Rival Team's roster adds up to [\d,]+–[\d,]+ by Your Rankings\./);
        await expect(adds(page)).toHaveCount(0);
        await expectClean(page, state);
    });

    test('manual league: suggests only when you\'re the one who adds, and says so otherwise', async ({ page }) => {
        const state = await setup(page);
        await page.evaluate(async () => {
            const { State } = await import('/js/mls/state.js');
            const league = State.leagues.find(l => l.leagueId === State.activeLeagueId);
            State.tradeSettings.waiverAdjustment = false; // as above: the other teams' players read as free agents
            league.username = 'Manual';
            league.globalRosterMap = Object.fromEntries(Object.entries(league.globalRosterMap).filter(([, o]) => o === 'You'));
        });
        await runTrade(page, ['Bijan Robinson'], ["Ja'Marr Chase", 'Justin Jefferson']);
        await expect(fair(page)).toContainText("they'd add ");
        await expect(fair(page)).toContainText("This is a manual league: the app knows only your roster, so it can't suggest what they'd add.");
        await expect(adds(page)).toHaveCount(0);
        // Taking a piece off your side needs no other roster, so that still shows.
        await expect(removals(page)).toHaveCount(2);
        await runTrade(page, ['Bijan Robinson', 'Jahmyr Gibbs'], ["Ja'Marr Chase"]);
        await expect(fair(page)).toContainText("you'd add ");
        expect(await adds(page).count()).toBeGreaterThan(0);
        await expectClean(page, state);
    });

    test('Export Trade leaves the suggestions out', async ({ page }) => {
        const here = (p) => fileURLToPath(new URL(p, import.meta.url));
        const body = readFileSync(here('./node_modules/html2canvas/dist/html2canvas.min.js'), 'utf8') + `
;(() => { const o = window.html2canvas; window.html2canvas = (el, opts = {}) => o(el, { ...opts, onclone: async (doc) => {
    if (opts.onclone) await opts.onclone(doc); window.__tradeCloneText = doc.getElementById('tradeOutput').innerText; } }); })();`;
        const state = await openApp(page, '/lineup/');
        await page.route(/^https:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\/html2canvas\/1\.4\.1\/html2canvas\.min\.js$/,
            (route) => route.fulfill({ status: 200, contentType: 'text/javascript', body }));
        await seedMls(page);
        await loadMlsRankings(page);
        await showTab(page, 'scout');
        // Market values that see it as fair, so both verdicts show (side by side since round 9) and the market line too.
        await page.evaluate(async () => {
            const { State } = await import('/js/mls/state.js');
            const { normalizeName } = await import('/js/shared/names.js');
            State.marketRankings = [['Bijan Robinson', 1], ["Ja'Marr Chase", 30], ['Justin Jefferson', 35]].map(([name, marketVal]) => ({ name, cleanName: normalizeName(name), marketVal, pos: '' }));
        });
        await runTrade(page, ['Bijan Robinson'], ["Ja'Marr Chase", 'Justin Jefferson']);
        await expect(fair(page)).toHaveCount(1);
        await expect(page.locator('#tradeOutput [data-trade-market-note]')).toHaveCount(1);
        const download = page.waitForEvent('download');
        await page.locator('#exportTradeBtn').click();
        await download;
        const text = await page.evaluate(() => window.__tradeCloneText);
        expect(text).toContain('Favors Them');
        expect(text).toMatch(/by your rankings/i);
        expect(text).toMatch(/by market consensus/i);
        expect(text).not.toContain('To make it fair');
        expect(text).not.toContain('By Market Consensus it');
        // F14: FantasyCalc's credit is on the image only when the market values came from FantasyCalc (a fetch sets
        // State.marketFormat; an uploaded file leaves it null), beside the market column's legend.
        expect(text).not.toContain('Market values: FantasyCalc');
        await page.evaluate(async () => { (await import('/js/mls/state.js')).State.marketFormat = { type: 'redraft', qbs: '1', ppr: '1', tep: false }; });
        await runTrade(page, ['Bijan Robinson'], ["Ja'Marr Chase", 'Justin Jefferson']);
        const second = page.waitForEvent('download');
        await page.locator('#exportTradeBtn').click();
        expect((await second).suggestedFilename()).toMatch(/^Fixture_League_(Week_\d+_)?Trade_MLS\.png$/);
        expect(await page.evaluate(() => window.__tradeCloneText)).toContain('Market values: FantasyCalc');
        await expect(fair(page)).toHaveCount(1);
        await expectClean(page, state);
    });

    test('dynasty league: picks synced from Sleeper decide which picks are suggested, and the rows say who holds them', async ({ page }) => {
        const state = await setupDynasty(page);
        const picks = await page.evaluate(async () => {
            const { State } = await import('/js/mls/state.js');
            const league = State.leagues.find(l => l.leagueId === State.activeLeagueId);
            return Object.fromEntries(Object.entries(league.picks).map(([o, l]) => [o, l.map(p => p.from ? `${p.name} (${p.from})` : p.name)]));
        });
        expect(picks.You).toEqual(['2027 1st', '2027 1st (Rival Team)', '2028 1st', '2028 2nd', '2029 1st', '2029 2nd']);
        expect(picks['Rival Team']).toEqual(['2027 2nd (You)', '2027 2nd', '2028 1st', '2028 2nd', '2029 1st', '2029 2nd']);

        // Market values for two picks, the 1st worth a little more: both would close the gap, but Rival has no 1st.
        await page.evaluate(async () => {
            const { State } = await import('/js/mls/state.js');
            const { normalizeName } = await import('/js/shared/names.js');
            State.marketRankings = [['2027 1st', 62], ['2027 2nd', 64]].map(([name, marketVal]) => ({ name, cleanName: normalizeName(name), marketVal, pos: '' }));
            State.tradeSettings.waiverAdjustment = false;
        });
        await showTab(page, 'scout');
        // 2 for 2, Favors Them by about 3,200; Rival's other players are all worth too much to add alone.
        await runTrade(page, ['Bijan Robinson', 'Kyren Williams'], ["Ja'Marr Chase", 'Justin Jefferson']);
        await expect(yourVerdict(page)).toContainText('Favors Them');
        const box = fair(page);
        await expect(adds(page).locator('.mls-trade-fair-names')).toHaveText([/^2027 2nd\*/]);
        await expect(box).toContainText('* Market value. Picks as of the last sync.');
        await expect(box).not.toContainText('2027 1st');
        await box.locator('[data-action="addFairSuggestion"]').click();
        await expect(page.locator('#tradeGetTokens')).toContainText('2027 2nd');
        await expect(yourVerdict(page)).toContainText('Fair Trade');
        await expect(fair(page)).toHaveCount(0);

        // The rows: a pick you hold, one you traded away, and one Rival doesn't hold.
        await page.locator('#tradeGetTeam').selectOption('Rival Team');
        await runTrade(page, ['Bijan Robinson', '2027 1st'], ["Ja'Marr Chase", '2027 1st', '2027 2nd']);
        const row = (side, name) => page.locator(`#tradeOutput .mls-trade-side:has(.mls-trade-side-${side}) .mls-trade-row`, { hasText: name });
        await expect(row('give', '2027 1st')).toContainText('Yours');
        await expect(row('give', '2027 2nd')).toContainText("Not yours (you don't hold it)");
        await expect(row('get', '2027 1st')).toContainText("Rival Team doesn't hold it");
        await runTrade(page, ['Bijan Robinson', '2027 2nd'], ["Ja'Marr Chase"]);
        await expect(row('get', '2027 2nd')).toContainText("Rival Team's");
        await expectClean(page, state);
    });

    // Bug found in S19 round 2: names are matched with digits stripped, so every "20xx 1st" was the same pick to the
    // market lookup and got one value, whatever its year.
    test('each draft pick has its own market value', async ({ page }) => {
        const state = await setup(page);
        await page.evaluate(async () => {
            const { State } = await import('/js/mls/state.js');
            const { normalizeName } = await import('/js/shared/names.js');
            // Named as FantasyCalc names them: Early / Mid / Late and a plain pick, each priced on its own (round 4:
            // the plain 2027 1st must not take the Early 1st's value).
            State.marketRankings = [['2027 1st (Early)', 5], ['2027 1st', 10], ['2027 1st (Late)', 15], ['2027 2nd (Early)', 20], ['2027 2nd', 30], ['2029 1st', 40]]
                .map(([name, marketVal]) => ({ name, cleanName: normalizeName(name), marketVal, pos: '' }));
        });
        await runTrade(page, ['Bijan Robinson', '2027 1st', '2029 1st', '2027 1st (Late)'], ["Ja'Marr Chase", '2027 2nd']);
        const value = (rank) => Math.round(10000 * Math.pow(0.982, rank - 1)).toLocaleString('en-US');
        const exact = (name) => new RegExp(`^${name.replace(/[()]/g, '\\$&')}$`);
        const row = (name) => page.locator('#tradeOutput .mls-trade-row').filter({ has: page.locator('.mls-trade-row-name', { hasText: exact(name) }) });
        await expect(row('2027 1st').locator('.mls-trade-row-mkt')).toHaveText(`Mkt ${value(10)}`);
        await expect(row('2029 1st').locator('.mls-trade-row-mkt')).toHaveText(`Mkt ${value(40)}`);
        await expect(row('2027 2nd').locator('.mls-trade-row-mkt')).toHaveText(`Mkt ${value(30)}`);
        await expect(row('2027 1st (Late)').locator('.mls-trade-row-mkt')).toHaveText(`Mkt ${value(15)}`);
        await expectClean(page, state);
    });

    // Round 3 (owner's choice): the picks each team holds count toward the Power Rankings' Future column, by the market's
    // value when dynasty Market Consensus is loaded, else a set table (a 1st like the 48th player, a 2nd the 100th).
    test('dynasty league: picks count in the Future column, on the Roster tab and after a trade', async ({ page }) => {
        const state = await setupDynasty(page);
        await showTab(page, 'roster');
        const card = page.locator('#powerRankingsOutput');
        await expect(card.locator('.mls-power-table th', { hasText: 'Future' })).toHaveCount(1);
        await expect(card).toContainText('Draft picks each team holds (from Sleeper) count too, by a set table');
        // Your Future tooltip lists your picks, Rival's 1st marked as coming from Rival, each "like" a player rank.
        const youRow = card.locator('.mls-power-table tr.mls-power-you').first();
        const futureTip = youRow.locator('td').last().locator('.tooltip-text');
        const tipText = await futureTip.evaluate(el => el.textContent.replace(/\s+/g, ' '));
        // The fixture's players are all top-24, so the picks are past the top 8 rows: named on their own line.
        expect(tipText).toMatch(/\+ \d+ more players?\s*Picks: 2027 1st, 2027 1st \(via Rival Team\), 2028 1st/);

        // A trade of picks only now has a section: your two 2027 1sts for their two 2027 2nds turns the Future column.
        await showTab(page, 'scout');
        await page.locator('#tradeGetTeam').selectOption('Rival Team');
        await runTrade(page, ['2027 2nd'], ['2027 1st']);
        const impact = page.locator('#tradeOutput [data-trade-impact]');
        await expect(impact).toHaveCount(1);
        await expect(impact).toContainText('Draft picks each team holds (from Sleeper) count too');
        const futureCell = impact.locator('tr.mls-power-you td').last();
        const after = await futureCell.locator('.tooltip-text').evaluate(el => el.textContent.replace(/\s+/g, ' '));
        expect(after).toContain('+ 2027 2nd (via you)');
        expect(after).toContain('Leaving: 2027 1st');
        await expectClean(page, state);
    });

    // Round 6 (owner's request): each suggestion and removal shows the market's value under yours, as the rows do.
    test('suggestions show the market value under yours; none without market data', async ({ page }) => {
        const state = await setup(page);
        await runTrade(page, ['Bijan Robinson'], ["Ja'Marr Chase", 'Justin Jefferson']);
        await expect(fair(page).locator('.mls-trade-row-mkt')).toHaveCount(0);
        await page.evaluate(async () => {
            const { State } = await import('/js/mls/state.js');
            const { normalizeName } = await import('/js/shared/names.js');
            State.marketRankings = [['Saquon Barkley', 3], ["Ja'Marr Chase", 1]].map(([name, marketVal]) => ({ name, cleanName: normalizeName(name), marketVal, pos: '' }));
        });
        await runTrade(page, ['Bijan Robinson'], ["Ja'Marr Chase", 'Justin Jefferson']);
        const value = (rank) => Math.round(10000 * Math.pow(0.982, rank - 1)).toLocaleString('en-US');
        const item = (list, name) => list.filter({ has: page.locator('.mls-trade-fair-player', { hasText: name }) });
        await expect(item(adds(page), 'Saquon Barkley').locator('.mls-trade-row-mkt')).toHaveText(`Mkt ${value(3)}`);
        const others = adds(page).filter({ hasNot: page.locator('.mls-trade-fair-player', { hasText: 'Saquon Barkley' }) });
        for (const t of await others.locator('.mls-trade-row-mkt').allInnerTexts()) expect(t).toBe('Mkt –');
        await expect(item(removals(page), "Ja'Marr Chase").locator('.mls-trade-row-mkt')).toHaveText(`Mkt ${value(1)}`);
        await expectClean(page, state);
    });

    // Round 9: when Market Consensus disagrees with Your Rankings (which decide), one line says how the market sees it.
    test('the market\'s view when it disagrees: alone under a fair verdict, inside the box otherwise', async ({ page }) => {
        const state = await setup(page);
        const setMarket = (rows) => page.evaluate(async (rows) => {
            const { State } = await import('/js/mls/state.js');
            const { normalizeName } = await import('/js/shared/names.js');
            State.marketRankings = rows.map(([name, marketVal]) => ({ name, cleanName: normalizeName(name), marketVal, pos: '' }));
        }, rows);
        const note = page.locator('#tradeOutput [data-trade-market-note]');
        // Bijan for Chase is fair by your rankings (9,820 vs 10,000); the market has Bijan 1st and Chase 20th.
        await setMarket([['Bijan Robinson', 1], ["Ja'Marr Chase", 20], ['Justin Jefferson', 2]]);
        await runTrade(page, ['Bijan Robinson'], ["Ja'Marr Chase"]);
        await expect(yourVerdict(page)).toContainText('Fair Trade');
        await expect(fair(page)).toHaveCount(0);
        await expect(note).toHaveText(/^By Market Consensus this favors you \(\d+%\): they may ask you to add about [\d,]+\.$/);
        // Lopsided by yours, fair by the market: the line sits in the box.
        await runTrade(page, ['Bijan Robinson'], ["Ja'Marr Chase", 'Justin Jefferson']);
        await expect(yourVerdict(page)).toContainText('Favors Them');
        await setMarket([['Bijan Robinson', 1], ["Ja'Marr Chase", 30], ['Justin Jefferson', 35]]);
        await runTrade(page, ['Bijan Robinson'], ["Ja'Marr Chase", 'Justin Jefferson']);
        await expect(fair(page).locator('[data-trade-market-note]')).toHaveText("By Market Consensus it's already fair as it stands.");
        // The market can't price every piece: no line.
        await setMarket([['Bijan Robinson', 1], ["Ja'Marr Chase", 20]]);
        await runTrade(page, ['Bijan Robinson'], ["Ja'Marr Chase", 'Justin Jefferson']);
        await expect(note).toHaveCount(0);

        // Round 9: the two verdicts side by side on desktop, stacked on phones.
        const tops = await page.locator('#tradeOutput .trade-verdict-pair > .trade-verdict-banner').evaluateAll(els => els.map(e => Math.round(e.getBoundingClientRect().top)));
        expect(tops.length).toBe(2);
        if (test.info().project.name === 'phone') expect(tops[1]).toBeGreaterThan(tops[0]);
        else expect(tops[1]).toBe(tops[0]);
        await expectClean(page, state);
    });

    // Round 13 (my review as a user): the re-run after Add, Remove or Undo replaced the box, and keyboard focus fell to
    // the top of the page. Focus now lands where the next step is: Undo after a change, the first suggestion after Undo.
    test('keyboard: focus stays with the box through Add, Undo and Remove', async ({ page }) => {
        const state = await setup(page);
        await runTrade(page, ['Bijan Robinson'], ["Ja'Marr Chase", 'Justin Jefferson']);
        const focused = () => page.evaluate(() => document.activeElement && (document.activeElement.dataset.action || document.activeElement.tagName));
        await adds(page).first().locator('button').focus();
        await page.keyboard.press('Enter');
        await expect(undoLine(page)).toHaveCount(1);
        await expect.poll(focused).toBe('undoFairChange');
        await page.keyboard.press('Enter');
        await expect(fair(page)).toHaveCount(1);
        await expect.poll(focused).toBe('addFairSuggestion');
        await removals(page).first().locator('button').focus();
        await page.keyboard.press('Enter');
        await expect.poll(focused).toBe('undoFairChange');
        // Nothing scrolled the page to get there (focus moves without scrolling).
        await expectClean(page, state);
    });

    // Round 14 (my review as a user, a 12-team league): a single long name ran over its value on phones, worst on a
    // Remove row (the wider button). Real names: Amon-Ra St. Brown is on your side here.
    test('long names on single rows fit at 375px, suggestions and removals alike', async ({ page }) => {
        const state = await setup(page);
        await runTrade(page, ['Bijan Robinson'], ["Ja'Marr Chase", 'Amon-Ra St. Brown']);
        await expect(removals(page).filter({ hasText: 'Amon-Ra St. Brown' })).toHaveCount(1);
        expect(await rowOverlaps(adds(page))).toEqual([]);
        expect(await rowOverlaps(removals(page))).toEqual([]);
        // F14: a single row is two lines however long the name: the name whole on the first; under it the "Fair · …"
        // line, the value and the button on the second, all on one line.
        const lines = await page.locator('#tradeOutput .mls-trade-fair-item:not(.is-pair)').evaluateAll(lis => lis.map(li => {
            const mid = (sel) => { const r = li.querySelector(sel).getBoundingClientRect(); return (r.top + r.bottom) / 2; };
            const name = li.querySelector('.mls-trade-fair-player').getBoundingClientRect();
            return { name: li.querySelector('.mls-trade-fair-player').innerText, below: mid('.mls-trade-fair-lands') > name.bottom, sameLine: Math.abs(mid('.mls-trade-fair-lands') - mid('button')) < 12, whole: li.querySelector('.mls-trade-fair-player').getClientRects().length === 1 };
        }));
        expect(lines.length).toBeGreaterThan(1);
        for (const l of lines) expect(l, l.name).toEqual({ name: l.name, below: true, sameLine: true, whole: true });
        await expectClean(page, state);
    });
});
