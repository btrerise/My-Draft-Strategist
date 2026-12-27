// Draft Strategist's network features, against stubbed Sleeper and Fantasy Football Calculator
// endpoints (refactor chunk 2C, which moved them onto js/shared/api/*; 7A replaced LeagueLogs
// with FFC). Covers the Sleeper player map's IndexedDB cache, FFC Quick-Start and ADP sync, and
// a live Sleeper draft.
//
// The fixture Sleeper routes come from helpers.mjs. Routes added here are registered later, so
// Playwright tries them first: the draft endpoints, an unknown user, and /api/ffc/ (the
// Cloudflare Pages Function, which the static test server doesn't run).
import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { openApp, expectClean, showTab, RANKINGS_CSV, FIXTURE_LEAGUE_ID, confirmMdsPreview } from './helpers.mjs';

// The fixture player map plus a two-way player the way Sleeper lists Travis Hunter: position
// DB, fantasy_positions DB and WR. Served only by the test that needs him, so the shared
// fixtures (and MLS's rosters and screenshots) stay as they are.
const FIXTURE_PLAYERS = JSON.parse(readFileSync(new URL('./fixtures/sleeper/players-nfl.json', import.meta.url), 'utf8'));
const TWO_WAY_PLAYER = {
    player_id: '12530', first_name: 'Travis', last_name: 'Hunter', full_name: 'Travis Hunter', search_full_name: 'travishunter',
    position: 'DB', fantasy_positions: ['DB', 'WR'], team: 'JAX', years_exp: 0, status: 'Active', active: true, injury_status: null, age: 22, number: 12,
};

const DRAFT_ID = '1100000000000000001';
const toast = (page, text) => page.locator('.toast-message').filter({ hasText: text });

/** Counts requests whose URL matches `re`, from now on. */
function countRequests(page, re) {
    const hits = [];
    page.on('request', (req) => { if (re.test(req.url())) hits.push(req.url()); });
    return hits;
}

/**
 * Answers /api/ffc/<format> (functions/api/ffc/[format].js) with a proxy reply built from
 * `players` (FFC's own row shape), or with `status` and `error` when status isn't 200.
 */
async function stubFfc(page, { players = [], source = 'live', short = false, savedAt = '2026-09-15T10:00:00.000Z', liveCount = null, status = 200, error = 'boom' } = {}) {
    const requests = [];
    await page.route(/^http:\/\/localhost:\d+\/api\/ffc\//, (route) => {
        requests.push(new URL(route.request().url()).pathname);
        if (status !== 200) return route.fulfill({ status, contentType: 'application/json', body: JSON.stringify({ error }) });
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({
            source, short, savedAt, liveCount: liveCount ?? players.length, meta: { type: 'PPR' }, players,
        }) });
    });
    return requests;
}

const ffcRow = (name, position, team, adp, bye = 7) => ({ player_id: 1, name, position, team, adp, adp_formatted: '', times_drafted: 10, high: 1, low: 2, stdev: 0.5, bye });

async function pasteRankings(page) {
    await page.fill('#csvPasteArea', RANKINGS_CSV);
    await page.getByRole('button', { name: 'Process pasted data' }).click();
    await confirmMdsPreview(page);
    await expect(toast(page, 'Loaded 24 players').last()).toBeVisible();
    await page.waitForLoadState('networkidle');
}

/** The active draft's player pool and record, as saved to localStorage. */
async function savedDraft(page) {
    return page.evaluate(() => {
        const active = localStorage.getItem('mds_active_draft_id');
        const drafts = JSON.parse(localStorage.getItem('mds_drafts') || '[]');
        const draft = drafts.find(d => d.draftId === active) || null;
        const pool = JSON.parse(localStorage.getItem('mds_players_' + active) || '[]');
        return { active, draft, pool };
    });
}

const byName = (pool) => Object.fromEntries(pool.map(p => [p.name, p]));

test.describe('Draft Strategist network features', () => {
    test('the Sleeper player map is downloaded once and kept in IndexedDB across reloads', async ({ page }) => {
        const state = await openApp(page, '/');
        const playerMapHits = countRequests(page, /api\.sleeper\.app\/v1\/players\/nfl$/);

        await pasteRankings(page);
        await pasteRankings(page);
        expect(playerMapHits, 'second upload in the same session reuses the map').toHaveLength(1);

        const cached = await page.evaluate(() => new Promise((resolve) => {
            const req = indexedDB.open('mls_sleeper_cache');
            req.onsuccess = () => {
                const get = req.result.transaction('players').objectStore('players').get('nfl_player_map');
                get.onsuccess = () => resolve(get.result ? Object.keys(get.result.data).length : 0);
            };
            req.onerror = () => resolve(-1);
        }));
        expect(cached, 'players in the IndexedDB cache').toBe(Object.keys(FIXTURE_PLAYERS).length);

        await page.reload();
        await page.waitForLoadState('networkidle');
        await pasteRankings(page);
        expect(playerMapHits, 'an upload after a reload reads IndexedDB').toHaveLength(1);

        // The map is still applied: Sleeper IDs and the injury/rookie fields come from it.
        const { pool } = await savedDraft(page);
        expect(byName(pool)["Ja'Marr Chase"].sleeperId).toBe('4866');
        await expectClean(page, state);
    });

    test('Quick-Start builds the pool from Fantasy Football Calculator through the upload path', async ({ page }) => {
        const state = await openApp(page, '/');
        const ffcRequests = await stubFfc(page, {
            players: [
                ffcRow("Ja'Marr Chase", 'WR', 'CIN', 2.2, 10),
                ffcRow('Bijan Robinson', 'RB', 'ATL', 1.4, 5),
                ffcRow('Baltimore Defense', 'DEF', 'BAL', 190.5, 7), // Sleeper names it "Baltimore Ravens"
                ffcRow('Justin Tucker', 'PK', 'BAL', 160, 7),         // FFC's "PK" is K
                ffcRow('Josh Allen', 'QB', 'BUF', 15, 7),
                ffcRow('Some Rookie', 'WR', 'FA', 120, 0),            // not in the Sleeper map: kept, no Sleeper ID
            ],
        });
        await page.selectOption('#quickFormat', 'ffc|half-ppr');
        await page.getByRole('button', { name: /Quick-Start/ }).first().click();
        await expect(toast(page, 'Quick-Start loaded 6 players from Fantasy Football Calculator (Half-PPR ADP).')).toBeVisible();

        expect(ffcRequests).toEqual(['/api/ffc/half-ppr']);
        const { pool } = await savedDraft(page);
        expect(pool.map(p => [p.rank, p.name, p.posDisplay, p.team, String(p.bye), p.adp, p.isRookie, p.sleeperId])).toEqual([
            [1, 'Bijan Robinson', 'RB1', 'ATL', '5', '1.4', false, '9509'],
            [2, "Ja'Marr Chase", 'WR1', 'CIN', '10', '2.2', false, '4866'],
            [3, 'Josh Allen', 'QB1', 'BUF', '7', '15.0', false, '4984'],
            [4, 'Some Rookie', 'WR2', 'FA', '-', '120.0', false, 'custom_3'],
            [5, 'Justin Tucker', 'K1', 'BAL', '7', '160.0', false, '17'],
            [6, 'Baltimore Ravens', 'DEF1', 'BAL', '7', '190.5', true, 'BAL'],
        ]);
        const meta = await page.evaluate(() => JSON.parse(localStorage.getItem('mds_adp_meta')));
        expect(meta.format).toBe('FFC: Redraft - 1QB (half-PPR)');
        await expectClean(page, state);
    });

    test('Quick-Start for a rookie draft: a two-way player matches by fantasy position, defensive players are dropped', async ({ page }) => {
        const state = await openApp(page, '/');
        await page.route(/^https:\/\/api\.sleeper\.app\/v1\/players\/nfl$/, (route) => route.fulfill({
            status: 200, contentType: 'application/json', body: JSON.stringify({ ...FIXTURE_PLAYERS, 12530: TWO_WAY_PLAYER }),
        }));
        const ffcRequests = await stubFfc(page, {
            players: [
                ffcRow('Travis Hunter', 'WR', 'JAX', 2.1, 8),
                ffcRow('Some Edge Rusher', 'OLB', 'NYG', 20.4, 14), // IDP: dropped
                ffcRow('Some Rookie RB', 'RB', 'LV', 5.5, 8),
            ],
        });
        await page.selectOption('#quickFormat', 'ffc|rookie');
        await page.getByRole('button', { name: /Quick-Start/ }).first().click();
        await expect(toast(page, 'Quick-Start loaded 2 players from Fantasy Football Calculator (Dynasty Rookie ADP).')).toBeVisible();

        expect(ffcRequests).toEqual(['/api/ffc/rookie']);
        const { pool } = await savedDraft(page);
        expect(pool.map(p => [p.rank, p.name, p.posDisplay, p.team, p.adp, p.isRookie, p.sleeperId])).toEqual([
            [1, 'Travis Hunter', 'WR1', 'JAX', '2.1', true, '12530'],
            [2, 'Some Rookie RB', 'RB1', 'LV', '5.5', false, 'custom_1'],
        ]);
        const meta = await page.evaluate(() => JSON.parse(localStorage.getItem('mds_adp_meta')));
        expect(meta.format).toBe('FFC: Dynasty - rookie draft');
        await expectClean(page, state);
    });

    test('Quick-Start replaces the pool even with the aggregate toggle on', async ({ page }) => {
        const state = await openApp(page, '/');
        await pasteRankings(page);
        await page.evaluate(() => { document.getElementById('aggregateToggle').checked = true; });
        await stubFfc(page, { players: [ffcRow('Josh Allen', 'QB', 'BUF', 15)] });
        await page.getByRole('button', { name: /Quick-Start/ }).first().click();
        await expect(toast(page, 'Quick-Start loaded 1 players')).toBeVisible();
        expect((await savedDraft(page)).pool.map(p => p.name)).toEqual(['Josh Allen']);
        await expectClean(page, state);
    });

    test('Quick-Start says when it used the last saved full list, and warns on a short one', async ({ page }) => {
        const state = await openApp(page, '/');
        await stubFfc(page, { source: 'saved', savedAt: '2026-09-12T10:00:00.000Z', liveCount: 29, players: [ffcRow('Josh Allen', 'QB', 'BUF', 15)] });
        await page.getByRole('button', { name: /Quick-Start/ }).first().click();
        const saved = toast(page, 'Quick-Start loaded 1 players from Fantasy Football Calculator (PPR ADP).');
        await expect(saved).toContainText("last full PPR list, from Sep 12, 2026. Today's list only has 29 players");
        const meta = await page.evaluate(() => JSON.parse(localStorage.getItem('mds_adp_meta')));
        expect(meta.format).toBe('FFC: Redraft - 1QB (PPR) (list from Sep 12, 2026)');

        await page.unroute(/^http:\/\/localhost:\d+\/api\/ffc\//);
        await stubFfc(page, { short: true, players: [ffcRow('Josh Allen', 'QB', 'BUF', 15), ffcRow('Bijan Robinson', 'RB', 'ATL', 1.4)] });
        await page.getByRole('button', { name: /Quick-Start/ }).first().click();
        await expect(toast(page, 'Quick-Start loaded only 2 players.')).toContainText("Fantasy Football Calculator's PPR list is short right now");
        await expect(page.locator('.toast-error').filter({ hasText: 'loaded only 2 players' }), 'a short list is shown as an error').toBeVisible();
        await expectClean(page, state);
    });

    test('Quick-Start reports an FFC error, and loads the format beside it whatever Live Market Value has', async ({ page }) => {
        const state = await openApp(page, '/');
        await stubFfc(page, { status: 502, error: "Fantasy Football Calculator couldn't be reached (HTTP 503)." });
        await page.getByRole('button', { name: /Quick-Start/ }).first().click();
        await expect(toast(page, 'Failed to load Quick-Start.')).toContainText("Fantasy Football Calculator error: Fantasy Football Calculator couldn't be reached (HTTP 503).");
        // The app logs the failure itself, and the stubbed 502 counts as a local error; both expected here.
        state.errors.splice(0, state.errors.length, ...state.errors.filter(e => !e.includes('HTTP 503') && !e.includes('/api/ffc/') && !e.includes('502')));

        // An empty list (a format nobody mock-drafts this time of year, nothing saved).
        await page.unroute(/^http:\/\/localhost:\d+\/api\/ffc\//);
        await stubFfc(page, { short: true, players: [] });
        await page.getByRole('button', { name: /Quick-Start/ }).first().click();
        await expect(toast(page, 'Failed to load Quick-Start.')).toContainText("Fantasy Football Calculator's PPR list is empty right now because few mock drafts happen this time of year.");
        state.errors.splice(0, state.errors.length, ...state.errors.filter(e => !e.includes('list is empty right now')));

        await page.unroute(/^http:\/\/localhost:\d+\/api\/ffc\//);
        const asked = await stubFfc(page, { players: [ffcRow('Bijan Robinson', 'RB', 'ATL', 1)] });
        await page.selectOption('#adpFormatSelect', 'sleeper|adp_ppr');
        await page.selectOption('#quickFormat', 'ffc|standard');
        await page.getByRole('button', { name: /Quick-Start/ }).first().click();
        await expect(toast(page, 'Quick-Start loaded 1 players')).toBeVisible();
        expect(asked).toEqual(['/api/ffc/standard']);
        await expect(page.locator('#adpFormatSelect')).toHaveValue('ffc|standard'); // the ADP now loaded
        await expectClean(page, state);
    });

    test('ADP sync applies FFC ADP by name, and reports errors', async ({ page }) => {
        const state = await openApp(page, '/');
        await pasteRankings(page);
        const ffcRequests = await stubFfc(page, {
            players: [
                ffcRow("Ja'Marr Chase", 'WR', 'CIN', 3.2),
                ffcRow('Bijan Robinson', 'RB', 'ATL', 1),
                ffcRow('AJ Brown', 'WR', 'PHI', 40.4), // the pool says "A.J. Brown"
            ],
        });
        await page.selectOption('#adpFormatSelect', 'ffc|2qb');
        await page.click('#fetchMarketValueBtn');
        await expect(toast(page, 'Market value (ADP) updated')).toBeVisible();
        expect(ffcRequests).toEqual(['/api/ffc/2qb']);
        const players = byName((await savedDraft(page)).pool);
        expect([players["Ja'Marr Chase"].adp, players['Bijan Robinson'].adp, players['A.J. Brown'].adp, players['Josh Allen'].adp]).toEqual(['3.2', '1.0', '40.4', '-']);
        const meta = await page.evaluate(() => JSON.parse(localStorage.getItem('mds_adp_meta')));
        expect(meta.format).toBe('FFC: Redraft - 2QB/Superflex');

        await page.unroute(/^http:\/\/localhost:\d+\/api\/ffc\//);
        await stubFfc(page, { status: 500, error: 'boom' });
        await page.click('#fetchMarketValueBtn');
        await expect(toast(page, 'Failed to fetch live market value.')).toContainText('Fantasy Football Calculator error: boom');
        state.errors.splice(0, state.errors.length, ...state.errors.filter(e => !e.includes('Fantasy Football Calculator error: boom') && !e.includes('/api/ffc/') && !e.includes('500')));
        await expectClean(page, state);
    });

    test("an empty FFC list says so and keeps the market values you have (F38: a new year's rookies)", async ({ page }) => {
        const state = await openApp(page, '/');
        await pasteRankings(page);
        await stubFfc(page, { players: [ffcRow('Bijan Robinson', 'RB', 'ATL', 1.4)] });
        await page.click('#fetchMarketValueBtn');
        await expect(toast(page, 'Market value (ADP) updated')).toBeVisible();

        await page.unroute(/^http:\/\/localhost:\d+\/api\/ffc\//);
        await stubFfc(page, { short: true, players: [] });
        await page.selectOption('#adpFormatSelect', 'ffc|rookie');
        await page.click('#fetchMarketValueBtn');
        await expect(toast(page, 'Failed to fetch live market value.')).toContainText("Fantasy Football Calculator's Dynasty Rookie list is empty right now because few mock drafts happen this time of year. Your market values haven't changed.");
        expect(byName((await savedDraft(page)).pool)['Bijan Robinson'].adp).toBe('1.4');
        const meta = await page.evaluate(() => JSON.parse(localStorage.getItem('mds_adp_meta')));
        expect(meta.format).toBe('FFC: Redraft - 1QB (PPR)');
        state.errors.splice(0, state.errors.length, ...state.errors.filter(e => !e.includes('list is empty right now')));
        await expectClean(page, state);
    });

    test('ADP sync from Sleeper Native ADP applies stats.<key> by Sleeper ID, and reports errors', async ({ page }) => {
        const state = await openApp(page, '/');
        await pasteRankings(page);
        const adpRequests = [];
        let adpStatus = 200;
        await page.route(/^https:\/\/api\.sleeper\.com\/projections\/nfl\/2026\?/, (route) => {
            adpRequests.push(route.request().url());
            if (adpStatus !== 200) return route.fulfill({ status: adpStatus, contentType: 'application/json', body: '{"error":"bad-request"}' });
            return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([
                { player_id: '9509', stats: { adp_half_ppr: 1.94, adp_ppr: 2.1 } },
                { player_id: '4866', stats: { adp_half_ppr: 3.25, adp_ppr: 1.2 } },
                { player_id: '4984', stats: { adp_ppr: 20, adp_half_ppr: 999 } }, // Sleeper's 999, nobody drafts him: left as "-"
            ]) });
        });
        await page.selectOption('#adpFormatSelect', 'sleeper|adp_half_ppr');
        await page.click('#fetchMarketValueBtn');
        await expect(toast(page, 'Market value (ADP) updated')).toBeVisible();
        expect(adpRequests).toEqual(['https://api.sleeper.com/projections/nfl/2026?season_type=regular&position[]=QB&position[]=RB&position[]=TE&position[]=WR&order_by=adp_half_ppr']);
        const players = byName((await savedDraft(page)).pool);
        expect([players['Bijan Robinson'].adp, players["Ja'Marr Chase"].adp, players['Josh Allen'].adp]).toEqual(['1.9', '3.3', '-']);
        const meta = await page.evaluate(() => JSON.parse(localStorage.getItem('mds_adp_meta')));
        expect(meta.format).toBe('Sleeper 2026 ADP: Redraft - 1QB (half-PPR)');

        adpStatus = 400;
        await page.click('#fetchMarketValueBtn');
        await expect(toast(page, 'Failed to fetch live market value.')).toContainText('Sleeper API Error: 400');
        state.errors.splice(0, state.errors.length, ...state.errors.filter(e => !e.includes('Sleeper API Error: 400')));
        await expectClean(page, state);
    });

    test("Sleeper Native ADP: next season's once Sleeper opens it, else this season's; a synced draft uses its own (F38)", async ({ page }) => {
        const state = await openApp(page, '/');
        await pasteRankings(page);
        await page.route(/api\.sleeper\.app\/v1\/state\/nfl$/, (route) => route.fulfill({ json: { week: 16, season: '2026', league_season: '2026', league_create_season: '2027' } }));
        await page.route(new RegExp(`api\\.sleeper\\.app/v1/draft/${DRAFT_ID}$`), (route) => (draftGone
            ? route.fulfill({ status: 404, json: null }) : route.fulfill({ json: { draft_id: DRAFT_ID, season: '2026' } })));
        let draftGone = false;
        // 120 players with an ADP is a season Sleeper has started on; 999 is a player nobody drafts.
        const rows = (bijan, n) => [{ player_id: '9509', stats: { adp_ppr: bijan } },
            ...Array.from({ length: 120 }, (_, i) => ({ player_id: `x${i}`, stats: { adp_ppr: i < n ? i + 10 : 999 } }))];
        const answers = { 2026: rows(1.5, 120), 2027: rows(2.5, 120) };
        const asked = [];
        await page.route(/^https:\/\/api\.sleeper\.com\/projections\/nfl\/\d+\?/, (route) => {
            const season = route.request().url().match(/nfl\/(\d+)/)[1];
            asked.push(season);
            return route.fulfill({ json: answers[season] });
        });
        await page.selectOption('#adpFormatSelect', 'sleeper|adp_ppr');
        const fetched = async () => {
            asked.length = 0;
            await page.click('#fetchMarketValueBtn');
            await expect(page.locator('#fetchMarketValueBtn')).toHaveText('Complete!');
            await expect(page.locator('#fetchMarketValueBtn')).toHaveText('Fetch market value');
            const format = await page.evaluate(() => JSON.parse(localStorage.getItem('mds_adp_meta')).format);
            return [asked.join(), byName((await savedDraft(page)).pool)['Bijan Robinson'].adp, format.split(':')[0]];
        };
        expect(await fetched()).toEqual(['2027', '2.5', 'Sleeper 2027 ADP']);

        answers[2027] = rows(999, 0);
        expect(await fetched(), '2027 has no ADP yet').toEqual(['2027,2026', '1.5', 'Sleeper 2026 ADP']);

        answers[2027] = rows(2.6, 30);
        answers[2026] = rows(1.6, 5);
        expect(await fetched(), 'both thin: the fuller one').toEqual(['2027,2026', '2.6', 'Sleeper 2027 ADP']);
        answers[2027] = rows(999, 0);
        answers[2026] = rows(1.5, 120);
        await fetched();

        answers[2026] = rows(999, 0);
        await page.click('#fetchMarketValueBtn');
        await expect(toast(page, 'Failed to fetch live market value.')).toContainText("Sleeper has no 2027 ADP for this format yet. Your market values haven't changed.");
        expect(byName((await savedDraft(page)).pool)['Bijan Robinson'].adp, 'the values you had stay').toBe('1.5');
        state.errors.splice(0, state.errors.length, ...state.errors.filter(e => !e.includes('Sleeper has no 2027 ADP')));

        // The active draft becomes one synced from Sleeper for 2026.
        answers[2026] = rows(1.7, 120);
        await page.evaluate((id) => {
            const was = localStorage.getItem('mds_active_draft_id');
            const drafts = JSON.parse(localStorage.getItem('mds_drafts'));
            Object.assign(drafts.find(d => d.draftId === was), { draftId: id, username: 'mds_test' });
            localStorage.setItem('mds_drafts', JSON.stringify(drafts));
            localStorage.setItem('mds_players_' + id, localStorage.getItem('mds_players_' + was));
            localStorage.setItem('mds_active_draft_id', id);
        }, DRAFT_ID);
        await page.reload();
        await page.selectOption('#adpFormatSelect', 'sleeper|adp_ppr');
        expect(await fetched()).toEqual(['2026', '1.7', 'Sleeper 2026 ADP']);

        // A draft Sleeper no longer has: the usual season, and the toast says so.
        draftGone = true;
        answers[2027] = rows(2.7, 120);
        expect(await fetched()).toEqual(['2027', '2.7', 'Sleeper 2027 ADP']);
        await expect(toast(page, "Sleeper didn't say which season this draft is for, so this is its 2027 ADP.")).toBeVisible();
        state.errors.splice(0, state.errors.length, ...state.errors.filter(e => !e.includes('404')));
        await expectClean(page, state);
    });

    test('live Sleeper draft: sync, poll picks every 3s without refetching draft metadata, stop', async ({ page }) => {
        const state = await openApp(page, '/');
        await pasteRankings(page);

        // Shaped like Sleeper's /draft/<id>/picks rows; 2 teams, snake order.
        const pick = (pick_no, player_id, picked_by, first_name, last_name, position, team) => ({
            pick_no, round: Math.ceil(pick_no / 2), draft_slot: picked_by === '900001' ? 1 : 2,
            player_id, picked_by, metadata: { first_name, last_name, position, team },
        });
        const picks = [
            pick(1, '9509', '900001', 'Bijan', 'Robinson', 'RB', 'ATL'),
            pick(2, '4866', '900002', "Ja'Marr", 'Chase', 'WR', 'CIN'),
        ];
        const draft = {
            draft_id: DRAFT_ID, league_id: FIXTURE_LEAGUE_ID, status: 'drafting',
            settings: { teams: 2, rounds: 15 }, draft_order: { 900001: 1, 900002: 2 },
            metadata: { name: 'Fixture Draft' },
        };
        await page.route(new RegExp(`api\\.sleeper\\.app/v1/draft/${DRAFT_ID}(/picks)?$`), (route) => {
            const body = route.request().url().endsWith('/picks') ? picks : draft;
            return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
        });
        const metaHits = countRequests(page, /api\.sleeper\.app\/v1\/(user\/[^/]+|draft\/\d+|league\/\d+|league\/\d+\/users)$/);
        const pickHits = countRequests(page, /api\.sleeper\.app\/v1\/draft\/\d+\/picks$/);

        await page.fill('#sleeperUsername', 'mds_test');
        await page.fill('#sleeperDraftId', `https://sleeper.com/draft/nfl/${DRAFT_ID}`);
        await page.click('#syncBtn');
        await expect(page.locator('#syncBtn')).toContainText('Sync complete!');
        let saved = await savedDraft(page);
        expect(saved.active).toBe(DRAFT_ID);
        expect(saved.draft.name).toBe('Fixture League');
        expect(saved.draft.draftedPlayers).toHaveLength(2);
        expect(saved.draft.myTeam).toHaveLength(1);
        expect(saved.draft.draftSlotNames).toEqual({ 1: 'mds_test Team', 2: 'Rival Team' });
        expect(metaHits).toHaveLength(5); // user, draft, league, league users; and the rookie drafts' own look at the user (S74)

        // Live sync: the toggle forces one full sync, then the 3s poll is silent.
        await page.evaluate(() => {
            const el = document.getElementById('autoSyncToggle');
            el.checked = true;
            el.dispatchEvent(new Event('change'));
        });
        await expect(page.locator('#headerSyncBtn')).toHaveClass(/is-live/);
        await expect.poll(() => metaHits.length).toBe(9);

        // A pick for a player who isn't in the rankings arrives; the poll adds him unranked.
        picks.push(pick(3, '17', '900002', 'Justin', 'Tucker', 'K', 'BAL'));
        await expect.poll(async () => (await savedDraft(page)).draft.draftedPlayers.length, { timeout: 8000 }).toBe(3);
        saved = await savedDraft(page);
        expect(saved.draft.myTeam).toHaveLength(1);
        expect(byName(saved.pool)['Justin Tucker']).toMatchObject({ rank: 999, sleeperId: '17' });
        expect(metaHits, 'silent ticks reuse the cached user/draft/league').toHaveLength(9);

        await page.evaluate(() => {
            const el = document.getElementById('autoSyncToggle');
            el.checked = false;
            el.dispatchEvent(new Event('change'));
        });
        await expect(page.locator('#headerSyncBtn')).not.toHaveClass(/is-live/);
        const picksAtStop = pickHits.length;
        await page.waitForTimeout(4000);
        expect(pickHits, 'no polling after stop').toHaveLength(picksAtStop);

        await showTab(page, 'board');
        await expect(page.locator('#boardTab')).toContainText('Tucker');
        await expectClean(page, state);
    });

    test('live Sleeper draft: a team you co-manage is yours, whichever manager made the pick (improvements F41)', async ({ page }) => {
        const state = await openApp(page, '/');
        await pasteRankings(page);
        // The draft order and the picks name the team's owner (900009); the user, 900001, is its co-manager.
        const pick = (pick_no, player_id, picked_by, roster_id) => ({ pick_no, round: 1, draft_slot: roster_id, roster_id, player_id, picked_by, metadata: {} });
        const answers = {
            [`/v1/draft/${DRAFT_ID}`]: { draft_id: DRAFT_ID, league_id: FIXTURE_LEAGUE_ID, status: 'drafting', settings: { teams: 2, rounds: 15 },
                draft_order: { 900009: 1, 900002: 2 }, slot_to_roster_id: { 1: 1, 2: 2 }, metadata: {} },
            [`/v1/draft/${DRAFT_ID}/picks`]: [pick(1, '9509', '900009', 1), pick(2, '4866', '900002', 2)],
            [`/v1/league/${FIXTURE_LEAGUE_ID}/rosters`]: [{ roster_id: 1, owner_id: '900009', co_owners: ['900001'] }, { roster_id: 2, owner_id: '900002', co_owners: null }],
        };
        await page.route((url) => url.hostname === 'api.sleeper.app' && url.pathname in answers, (route) =>
            route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(answers[new URL(route.request().url()).pathname]) }));
        await page.fill('#sleeperUsername', 'mds_test');
        await page.fill('#sleeperDraftId', DRAFT_ID);
        await page.click('#syncBtn');
        await expect(page.locator('#syncBtn')).toContainText('Sync complete!');
        const { draft } = await savedDraft(page);
        expect(draft.draftedPlayers).toHaveLength(2);
        expect(draft.myTeam, 'the first pick, Robinson').toEqual([draft.draftedPlayers[0]]);
        await expectClean(page, state);
    });

    test('an unknown Sleeper user is named under the username field', async ({ page }) => {
        const state = await openApp(page, '/');
        await page.route(/api\.sleeper\.app\/v1\/user\/nobody_here$/, (route) =>
            route.fulfill({ status: 404, contentType: 'application/json', body: 'null' }));
        await page.fill('#sleeperUsername', 'nobody_here');
        await page.fill('#sleeperDraftId', DRAFT_ID);
        await page.click('#syncBtn');
        await expect(page.locator('#sleeperUsername-error')).toContainText('No Sleeper user named "nobody_here".');
        state.errors.splice(0, state.errors.length, ...state.errors.filter(e => !e.includes('No Sleeper user named')));
        await expectClean(page, state);
    });
});
