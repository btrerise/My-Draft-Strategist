// The Scoreboard's MVPs & LVPs (improvements S22, js/mls/week/playerRecap.js and week/thisWeek.js): a folded section
// under the tiles, built from S21's matchups (no second fetch), with the Boom / Bust lines editable in Settings.
//
// S21's fixtures (tests/fixtures/sleeper/make-fixtures.mjs): Sunday of week 2, both leagues with the same two teams, so
// each of your players is owned in 2 of 2 leagues. Every team in the scoreboard below is final but MIN (Justin Jefferson,
// Sunday night); LAR, ARI, NYJ and SF aren't in it, so their players' games count as not final. Your points:
// Fixture League: Allen 22, Henry 18, Chase 20, Jefferson 0, Bowers 10, Lamb 16 (bench all 0).
// Second Fixture League: Allen 28.4, Henry 22, Chase 25, Jefferson 0, Bowers 12, Lamb 25.
// Round 8: Boom / Bust is one verdict per player on Sleeper's half-PPR points for the week (stats-2026-2.json): Allen 25.0
// and Chase 21.0 boom; Lamb's 25.0 in Second Fixture League is 18.0 in half PPR, so he doesn't; Jefferson has none yet.
import { test, expect } from '@playwright/test';
import { openApp, expectClean, showTab, seedMls, FIXTURE_LEAGUE_ID, FIXTURE_LEAGUE2_ID, routeScoreboard, SCORES_RE } from './helpers.mjs';
import { readFileSync } from 'node:fs';

const SUNDAY = new Date('2026-09-20T22:00:00Z');
const fixture = (name) => readFileSync(new URL(`./fixtures/sleeper/${name}`, import.meta.url), 'utf8');
const GAMES = [['BUF', 'BAL'], ['CIN', 'DAL'], ['LV', 'ATL'], ['DET', 'NYG'], ['HOU', 'PHI'], ['KC', 'DEN'], ['MIN', 'CHI']];
const scoreboard = ({ minFinal = false } = {}) => ({
    events: GAMES.map(([a, b]) => {
        const night = a === 'MIN';
        return {
            date: night ? '2026-09-21T00:20:00Z' : '2026-09-20T17:00:00Z', status: { type: { state: night && !minFinal ? 'pre' : 'post' } },
            competitions: [{ competitors: [{ team: { abbreviation: a }, homeAway: 'away' }, { team: { abbreviation: b }, homeAway: 'home' }] }],
        };
    }),
});

// league2Points: your points to change in Second Fixture League ({ playerId: points }).
// jefferson: his projection (at 6 the Simulator settles his matchup at 0%; at the fixture's own 8.3 it did until Q4a).
// league2BestBall: Second Fixture League is a Best Ball league (Sleeper's settings.best_ball), so the sync marks it so.
// stats: 'final' (Jefferson's 20.5 after the MIN game) or 'fail'; statsHalf: half-PPR points to change ({ playerId: points }).
async function routeWeek(page, { minFinal = false, matchups = 'live', league2Points = null, league2 = 'ok', jefferson = null, league2BestBall = false, stats = null, statsHalf = null } = {}) {
    if (stats || statsHalf) {
        await page.route(/sleeper\.app\/v1\/stats\/nfl\/regular\/2026\/2$/, route => {
            if (stats === 'fail') return route.fulfill({ status: 500, body: '' });
            const data = JSON.parse(fixture(stats === 'final' ? 'stats-2026-2-final.json' : 'stats-2026-2.json'));
            Object.entries(statsHalf || {}).forEach(([id, half]) => { data[id] = { ...(data[id] || {}), pts_half_ppr: half, pts_ppr: half + 1, pts_std: Math.max(half - 1, 0) }; });
            return route.fulfill({ json: data });
        });
    }
    if (league2BestBall) {
        await page.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE2_ID}$`), route => {
            const l = JSON.parse(fixture('league2.json'));
            l.settings = { ...l.settings, best_ball: 1 };
            return route.fulfill({ json: l });
        });
    }
    if (jefferson != null) {
        await page.route(/sleeper\.app\/v1\/projections\/nfl\/regular\/2026\/2$/, route => {
            const proj = JSON.parse(fixture('projections-2026-2.json'));
            proj['6794'] = { ...proj['6794'], pts_ppr: jefferson };
            return route.fulfill({ json: proj });
        });
    }
    await routeScoreboard(page, route => route.fulfill({ json: scoreboard({ minFinal }) }));
    await page.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE_ID}/matchups/\\d+$`), route =>
        route.fulfill({ contentType: 'application/json', body: fixture(matchups === 'final' ? 'league-matchups-final.json' : 'league-matchups-live.json') }));
    await page.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE2_ID}/matchups/\\d+$`), route => {
        if (league2 === 'fail') return route.fulfill({ status: 500, body: '' });
        const data = JSON.parse(fixture('league2-matchups.json'));
        if (league2Points) Object.assign(data.find(e => e.roster_id === 1).players_points, league2Points);
        return route.fulfill({ json: data });
    });
}

async function setup(page, opts = {}) {
    await page.clock.setFixedTime(SUNDAY);
    const state = await openApp(page, '/lineup/');
    await page.clock.setFixedTime(SUNDAY);
    await routeWeek(page, opts);
    // Only the Sunday night game is left, so this is the week's Final Window (S36); while it's open, Player Scoreboard
    // (which holds MVPs & LVPs) starts folded. These tests are about MVPs & LVPs, so the window starts folded.
    await page.evaluate(() => localStorage.setItem('mls_scoreboard_folds', JSON.stringify({ final: false })));
    await seedMls(page);
    await page.fill('#sleeperLeagueId', FIXTURE_LEAGUE2_ID);
    await page.click('#mainSyncBtn');
    await expect(page.locator('#headerLeagueSelect option')).toHaveCount(2);
    await page.waitForLoadState('networkidle');
    await showTab(page, 'scoreboard');
    await expect(page.locator('#thisWeekCard .mls-week-tile')).toHaveCount(opts.league2 === 'fail' ? 1 : 2);
    return state;
}

const section = (page) => page.locator('#thisWeekCard .mls-recap');
const rowsOf = (page, kind) => section(page).locator(`.mls-recap-table.is-${kind} .mls-recap-row:not(.mls-recap-headrow)`);
const cells = (row) => row.locator('.mls-recap-cell').evaluateAll(cs => cs.map(c => {
    const label = c.querySelector('.mls-recap-cell-label');
    return (label ? c.textContent.slice(label.textContent.length) : c.textContent).replace(/\s+/g, ' ').trim();
}));
async function openRecap(page) {
    const toggle = section(page).locator('.mls-week-fold-toggle');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await toggle.click();
    await expect(section(page).locator('.mls-week-fold-toggle')).toHaveAttribute('aria-expanded', 'true');
}

test.describe('Scoreboard: MVPs & LVPs', () => {
    test('folded until opened: the counts on its line (the pill only in the card\'s header); both tables and the extra lines inside', async ({ page }) => {
        const state = await setup(page);
        const toggle = section(page).locator('.mls-week-fold-toggle');
        await expect(toggle).toContainText('MVPs & LVPs');
        await expect(toggle).toContainText('2 MVPs · 0 LVPs');
        // No pill of its own since S28 round 2: the header's Provisional, a line above, says it.
        await expect(toggle.locator('.mls-week-status')).toHaveCount(0);
        await expect(page.locator('#thisWeekCard .mls-week-head .mls-week-status')).toHaveText('Provisional');
        await expect(section(page).locator('#mlsWeekFold-recap')).toBeHidden();

        await openRecap(page);
        // What the columns mean is in the (i) beside MVPs (round 5), not a paragraph above the table.
        await expect(section(page).locator('.mls-recap-info .tooltip-text')).toContainText('Own: of your 2 leagues on Sleeper');
        await expect(section(page).locator('.mls-recap-info .tooltip-text')).toContainText('the one number Boom and bust are judged on, the same in every league');
        // A lead line and four bullets (round 10, then F19), not five paragraphs.
        expect(await section(page).locator('.mls-recap-info .tooltip-text').evaluate(el => el.querySelectorAll(':scope > .tt-lead').length + el.querySelectorAll(':scope > ul > li').length)).toBe(5);
        await expect(section(page).locator('.mls-recap-intro')).toHaveCount(0);
        // MVPs (round 8): Allen 25.0 and Chase 21.0 in half PPR, both started in 2 of 2. Lamb scored 25.0 in Second Fixture
        // League's own scoring but 18.0 in half PPR, so he isn't one; nor is Henry (22.0 there, 18.0 in half PPR).
        const mvps = rowsOf(page, 'mvp');
        await expect(mvps.locator('.mls-recap-name')).toHaveText(['Josh Allen QB', "Ja'Marr Chase WR"]);
        await expect(section(page).locator('.mls-recap-table.is-mvp .mls-recap-headrow .mls-recap-verdict')).toHaveText('Half PPR');
        expect(await cells(mvps.first())).toEqual(['Josh Allen QB', '100% (2)', '25.0', '22.0–28.4', '100% (2)']);
        // No LVPs: the two under their line (A.J. Brown 0.0, St. Brown 0.4) were on your benches (round 5: an LVP busted
        // where you started him).
        await expect(rowsOf(page, 'lvp')).toHaveCount(0);
        await expect(section(page)).toContainText('No LVPs yet: nobody you started, whose game is final, is under his Bust line.');

        const extra = section(page).locator('.mls-recap-extra > li');
        await expect(extra.filter({ hasText: 'Dead weight' })).toContainText('A.J. Brown WR · on 2 benches, 0.0');
        // St. Brown scored 0.4 in half PPR: not dead weight, which is nothing scored.
        await expect(extra.filter({ hasText: 'Dead weight' }).locator('li')).toHaveText(['A.J. Brown WR · on 2 benches, 0.0']);
        // Jefferson plays tonight; the four whose games aren't in the scoreboard aren't final either.
        // A bullet each, three of them, then "and N more" (owner, round 3).
        await expect(extra.filter({ hasText: 'Still open' }).locator('li')).toHaveText(['Justin Jefferson WR · 2 leagues', 'Garrett Wilson WR · 2 leagues', 'George Kittle TE · 2 leagues', 'and 2 more']);
        await expect(extra.filter({ hasText: 'Started zeros' })).toHaveCount(0);
        await expect(extra.filter({ hasText: 'Benched booms' })).toHaveCount(0);
        await expect(section(page)).toContainText('Provisional until the week\'s last game is final.');

        // Open survives a reload.
        await page.reload();
        await routeWeek(page);
        await showTab(page, 'scoreboard');
        await expect(section(page).locator('.mls-week-fold-toggle')).toHaveAttribute('aria-expanded', 'true');
        await expect(rowsOf(page, 'mvp')).toHaveCount(2);
        await expectClean(page, state);
    });

    // S28 round 2: an earlier week is over, so its LVPs show even when that week's ESPN scoreboard doesn't load (before,
    // every game's state was unknown, nobody's game was "final", and the LVP list stayed empty beside a Final pill).
    test('an earlier week\'s LVPs show even without its ESPN scoreboard', async ({ page }) => {
        const state = await setup(page, { league2Points: { 11604: 0, 6786: 8, 7547: 24 }, statsHalf: { 11604: 4, 7547: 21 } });
        await page.route(/sleeper\.app\/v1\/stats\/nfl\/regular\/2026\/1$/, route => {
            const data = JSON.parse(fixture('stats-2026-2.json'));
            data['11604'] = { ...(data['11604'] || {}), pts_half_ppr: 4, pts_ppr: 5, pts_std: 3 };
            return route.fulfill({ json: data });
        });
        await page.route(/api\.sleeper\.app\/scores\/nfl\/regular\/\d+\/1$/, route => route.abort());
        await page.locator('#thisWeekCard .mls-week-step[data-step="-1"]').click();
        await expect(page.locator('#thisWeekCard .mls-week-title')).toHaveText('Week 1 recap');
        await expect(page.locator('#thisWeekCard .mls-week-head .mls-week-status')).toHaveText('Final');
        await openRecap(page);
        // Week 1 serves the same matchups here, with Jefferson's game never played (0.0): over, so he busted too.
        await expect(rowsOf(page, 'lvp').locator('.mls-recap-name')).toHaveText(['Justin Jefferson WR', 'Brock Bowers TE']);
        await expect(section(page)).not.toContainText('Still open');
        await expectClean(page, state);
    });

    test('a started zero, an LVP who started, a boom on the bench (not an MVP) and a worst benching by slot', async ({ page }) => {
        // Second Fixture League: Bowers (LV, final) on 0.0 in your lineup; Lamb 8 in FLEX while St. Brown (DET, final)
        // scored 24 on your bench. Half PPR: Bowers 4.0 (under TE's 5.5), St. Brown 21.0 (a boom).
        const state = await setup(page, { league2Points: { 11604: 0, 6786: 8, 7547: 24 }, statsHalf: { 11604: 4, 7547: 21 } });
        await openRecap(page);
        // St. Brown boomed only on your bench: not an MVP (owner, round 2), but named on a line of his own.
        await expect(rowsOf(page, 'mvp').locator('.mls-recap-name')).toHaveText(['Josh Allen QB', "Ja'Marr Chase WR"]);
        // Bowers busted (4.0 in half PPR) and you started him in both: an LVP, his half-PPR points in their own column.
        const lvps = rowsOf(page, 'lvp');
        await expect(lvps.locator('.mls-recap-name')).toHaveText(['Brock Bowers TE']);
        expect(await cells(lvps.first())).toEqual(['Brock Bowers TE', '100% (2)', '4.0', '0.0–10.0', '100% (2)']);
        const extra = section(page).locator('.mls-recap-extra > li');
        await expect(extra.filter({ hasText: 'Started zeros' })).toContainText('Brock Bowers TE · 1 league');
        await expect(extra.filter({ hasText: 'Started zeros' })).toContainText("the app can't check that");
        // One list since round 10 (St. Brown was on both "Boomed on your bench" and "Worst benchings"): his benching with
        // what it cost, once.
        // The league's slot order is saved at sync (round 2), so the benching names the slot when it's a flex (round 4: "(WR)"
        // for a WR slot read as his position): Lamb was in the FLEX.
        await expect(extra.filter({ hasText: 'Benched booms' }).locator('li')).toHaveText(['Amon-Ra St. Brown WR 24.0 over CeeDee Lamb WR in FLEX 8.0 (−16.0) · Second Fixture League']);
        await expect(extra.filter({ hasText: /Boomed on your bench|Worst benchings/ })).toHaveCount(0);
        // Headings as written, not in capitals (round 7).
        expect(await section(page).locator('.mls-recap-sub').evaluateAll(hs => hs.map(h => h.innerText))).toEqual(['MVPs', 'LVPs']);
        const slots = await page.evaluate(() => JSON.parse(localStorage.getItem('mls_leagues')).map(l => l.starterSlots));
        expect(slots[0]).toEqual(['QB', 'RB', 'RB', 'WR', 'WR', 'TE', 'FLEX', 'K', 'DEF']);
        await expectClean(page, state);
    });

    test('Final once every game is: the section says so and Jefferson leaves Still open', async ({ page }) => {
        const state = await setup(page);
        await page.unroute(SCORES_RE);
        await page.unroute(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE_ID}/matchups/\\d+$`));
        await page.unroute(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE2_ID}/matchups/\\d+$`));
        await page.clock.setFixedTime(new Date('2026-09-21T04:00:00Z'));
        await routeWeek(page, { matchups: 'final', minFinal: true, stats: 'final' });
        await page.locator('#thisWeekCard [data-action="refreshThisWeek"]').click();
        await expect(page.locator('#thisWeekCard .mls-week-head .mls-week-status')).toHaveText('Final');
        await expect(section(page).locator('.mls-week-fold-toggle .mls-week-status')).toHaveCount(0);
        await openRecap(page);
        // Jefferson: 20.5 in half PPR after the MIN game, a boom, started in both.
        await expect(rowsOf(page, 'mvp').locator('.mls-recap-name')).toContainText(['Justin Jefferson WR']);
        await expect(section(page).locator('.mls-recap-extra > li').filter({ hasText: 'Still open' })).not.toContainText('Jefferson');
        await expect(section(page)).not.toContainText('Provisional until');
        await expectClean(page, state);
    });

    test('a league that fails to load is left out of the ownership count', async ({ page }) => {
        const state = await setup(page, { league2: 'fail' });
        await openRecap(page);
        // One league counted, so the one-league table (round 10): no Own or Started.
        expect(await cells(rowsOf(page, 'mvp').first())).toEqual(['Josh Allen QB', '25.0', '22.0']);
        await expect(section(page).locator('.mls-recap-table.is-single')).toHaveCount(1);
        await expectClean(page, state);
    });

    test('the lines in Settings: validation, Save, Show all, Reset', async ({ page }) => {
        // Jefferson has 3 so far (half PPR too), so six of your starters have points.
        const state = await setup(page, { league2Points: { 6794: 3 }, statsHalf: { 6794: 3 } });
        await openRecap(page);
        await showTab(page, 'settings');
        await page.locator('summary', { hasText: 'MVP / LVP lines' }).click();
        await expect(page.locator('#recapLineWRBoom')).toHaveValue('20');
        await expect(page.locator('#recapLineWRBust')).toHaveValue('7.5');

        // Boom must be above Bust: nothing is saved.
        await page.fill('#recapLineQBBoom', '10');
        await page.click('[data-action="saveRecapLines"]');
        await expect(page.locator('#recapLinesMsg')).toHaveText('QB Boom must be above its Bust line.');
        await expect(page.locator('#recapLineQBBoom')).toHaveAttribute('aria-invalid', 'true');
        expect(await page.evaluate(() => localStorage.getItem('mls_recap_lines'))).toBeNull();

        // Every line at 1 / 0.5: all six starters who scored are MVPs, so the table shows 5 and "Show all 6".
        for (const pos of ['QB', 'RB', 'WR', 'TE']) {
            await page.fill(`#recapLine${pos}Boom`, '1');
            await page.fill(`#recapLine${pos}Bust`, '0.5');
        }
        await page.click('[data-action="saveRecapLines"]');
        await expect(page.locator('#recapLinesMsg')).toContainText('Saved');
        expect(JSON.parse(await page.evaluate(() => localStorage.getItem('mls_recap_lines'))).WR).toEqual({ boom: 1, bust: 0.5 });
        await showTab(page, 'scoreboard');
        await expect(section(page)).toContainText('WR 1 / 0.5');
        await expect(rowsOf(page, 'mvp')).toHaveCount(5);
        const more = section(page).locator('[data-action="showAllRecap"][data-list="mvp"]');
        await more.click();
        await expect(rowsOf(page, 'mvp')).toHaveCount(6);
        // Show less folds it back (improvements S27 round 2), with focus kept on the button.
        await expect(more).toHaveText('Show less');
        await expect(more).toBeFocused();
        await more.click();
        await expect(rowsOf(page, 'mvp')).toHaveCount(5);
        await expect(more).toHaveText('Show all 6');
        await more.click();
        await expect(rowsOf(page, 'mvp')).toHaveCount(6);
        await expect(section(page).locator('[data-action="showAllRecap"]')).toHaveText(['Show less']);

        await showTab(page, 'settings');
        await page.click('[data-action="resetRecapLines"]');
        await expect(page.locator('#recapLineWRBoom')).toHaveValue('20');
        expect(await page.evaluate(() => localStorage.getItem('mls_recap_lines'))).toBeNull();
        await showTab(page, 'scoreboard');
        await expect(rowsOf(page, 'mvp')).toHaveCount(2);

        // The scale (round 8): Full PPR instead of half; the column and the numbers follow (Allen 26.0).
        await showTab(page, 'settings');
        await page.selectOption('#recapLineScale', 'ppr');
        await page.click('[data-action="saveRecapLines"]');
        expect(JSON.parse(await page.evaluate(() => localStorage.getItem('mls_recap_lines'))).scale).toBe('ppr');
        await showTab(page, 'scoreboard');
        await expect(section(page).locator('.mls-recap-table.is-mvp .mls-recap-headrow .mls-recap-verdict')).toHaveText('Full PPR');
        expect(await cells(rowsOf(page, 'mvp').first())).toEqual(['Josh Allen QB', '100% (2)', '26.0', '22.0–28.4', '100% (2)']);
        await expectClean(page, state);
    });

    // Export Recap (rounds 2-3): a summary image, not a tile per league (owner: "a TL;DR"), with no league named in it,
    // from a purple camera button at the bottom of the card like Export Trade, saved under a matching name.
    test('Export recap saves a summary image: record, splits, MVPs and LVPs, no league names; the page is unchanged', async ({ page }) => {
        const state = await setup(page, { jefferson: 12.5 });
        await expect(page.locator('#thisWeekCard .mls-week-swing .mls-week-chance')).toHaveText(/^\d+% to win$/, { timeout: 15000 });
        await page.route(/\/js\/vendor\/html2canvas\.min\.js$/, (route) => route.fulfill({
            status: 200, contentType: 'text/javascript', body: readFileSync(new URL('./node_modules/html2canvas/dist/html2canvas.min.js', import.meta.url), 'utf8') + `
;(() => {
    const original = window.html2canvas;
    window.html2canvas = (element, options = {}) => original(element, { ...options, onclone: async (doc) => {
        if (options.onclone) await options.onclone(doc);
        const root = doc.getElementById(element.id);
        window.__shareText = root.innerText;
        window.__shareWidth = root.getBoundingClientRect().width;
        window.__tabular = [...root.querySelectorAll('*')].some(el => /\\d/.test([...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('')) && /tabular/.test(doc.defaultView.getComputedStyle(el).fontVariantNumeric));
    } });
})();` }));
        const btn = page.locator('#thisWeekCard .mls-week-export #exportScoreboardBtn');
        await expect(btn).toHaveText('Share recap');
        await expect(btn).toHaveClass(/\bbtn-purple\b/);
        const download = page.waitForEvent('download');
        await btn.click();
        expect((await download).suggestedFilename()).toBe('Week_2_Recap_MLS.png');
        const text = (await page.evaluate(() => window.__shareText)).replace(/\s+/g, ' ');
        for (const part of ['Week 2 recap', 'Record 1–1 · 1 still live', 'Redraft 0–1', 'Dynasty 1–0', 'Competing 0–0', 'Rebuilding 1–0',
            'MVPs Josh Allen QB started 2 of 2 25.0', "Ja'Marr Chase WR started 2 of 2 21.0", '2 Sleeper leagues · Boom / Bust on Half PPR points · provisional']) {
            expect(text).toContain(part);
        }
        expect(text).not.toContain('Every league'); // no tiles
        for (const gone of ['LVPs', 'Fixture League', 'STILL IN PLAY', 'to win', 'Biggest win', 'Worst loss']) expect(text).not.toContain(gone);
        expect(await page.evaluate(() => window.__shareWidth)).toBe(480);
        expect(await page.evaluate(() => window.__tabular)).toBe(false);
        await expect(page.locator('#thisWeekCard .mls-week-tile')).toHaveCount(2);
        await expectClean(page, state);
    });

    // Round 3: Still in play folds too, and both folds turn their chevron in place, as a Dashboard league card does.
    test('Still in play and MVPs & LVPs fold in place: the same chevron turns, remembered after a reload', async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        const state = await setup(page, { jefferson: 12.5 });
        const inplay = page.locator('#thisWeekCard .mls-week-fold[data-fold="swings"]');
        const toggle = inplay.locator('.mls-week-fold-toggle');
        await expect(toggle).toHaveAttribute('aria-expanded', 'true');
        await expect(inplay.locator('.mls-week-swing')).toHaveCount(1);
        const chevron = await inplay.locator('.mls-week-chevron').elementHandle();
        // The chevron eases over the league cards' time (--vt-ms), not a jump.
        expect(await chevron.evaluate(el => getComputedStyle(el).transitionProperty)).toContain('transform');
        await toggle.click();
        await expect(toggle).toHaveAttribute('aria-expanded', 'false');
        await expect(inplay.locator('.mls-week-fold-body')).toBeHidden();
        // Folded in place: the same element, now turned.
        expect(await chevron.evaluate(el => el.isConnected)).toBe(true);
        await expect.poll(() => chevron.evaluate(el => getComputedStyle(el).transform)).not.toBe('none');
        await openRecap(page);
        expect(await page.evaluate(() => [localStorage.getItem('mls_still_in_play_folded'), localStorage.getItem('mls_player_recap_open')])).toEqual(['1', '1']);
        await page.reload();
        await routeWeek(page, { jefferson: 12.5 });
        await showTab(page, 'scoreboard');
        await expect(page.locator('#thisWeekCard .mls-week-fold[data-fold="swings"] .mls-week-fold-toggle')).toHaveAttribute('aria-expanded', 'false');
        await expect(section(page).locator('.mls-week-fold-toggle')).toHaveAttribute('aria-expanded', 'true');
        await expectClean(page, state);
    });

    // Round 4: Biggest win and Worst loss under the record, among matchups already settled.
    test('Biggest win and Worst loss: settled matchups only, each opening its league\'s lineup', async ({ page }) => {
        // Jefferson projected 2: the Simulator settles Fixture League's −12.0 as a loss.
        const state = await setup(page, { jefferson: 2 });
        const ext = page.locator('#thisWeekCard .mls-week-extremes .mls-week-extreme');
        await expect(ext).toHaveCount(2, { timeout: 15000 });
        await expect(ext.nth(0)).toHaveText(/Biggest win\s*Second Fixture League\s*\+35\.2/);
        await expect(ext.nth(1)).toHaveText(/Worst loss\s*Fixture League\s*−12\.0/);
        // Above Still in play and the tiles, under the splits.
        // In League Scoreboard since S27 (the card's body is two folding halves).
        const order = await page.locator('#thisWeekCard .mls-week-fold[data-fold="league"] > .mls-week-fold-body').evaluate(b => [...b.children].map(c => c.className.split(' ')[0]));
        expect(order.indexOf('mls-week-extremes')).toBeGreaterThan(order.indexOf('mls-week-splits-row'));
        expect(order.indexOf('mls-week-extremes')).toBeLessThan(order.indexOf('mls-week-tiles'));
        await ext.nth(1).click();
        await expect(page.locator('#lineupTab')).toHaveClass(/\bactive\b/);
        await expect(page.locator('#headerLeagueSelect')).toHaveValue(FIXTURE_LEAGUE_ID);
        await expectClean(page, state);
    });

    test('a loss still in play isn\'t the Worst loss', async ({ page }) => {
        const state = await setup(page, { jefferson: 12.5 });
        await expect(page.locator('#thisWeekCard .mls-week-swing .mls-week-chance')).toHaveText(/% to win/, { timeout: 15000 });
        const ext = page.locator('#thisWeekCard .mls-week-extremes .mls-week-extreme');
        await expect(ext).toHaveCount(1);
        await expect(ext).toContainText('Biggest win');
        await expectClean(page, state);
    });

    // Round 5: in Best Ball, Sleeper's mid-week score is the lineup as it was left. With the slot order saved at sync, the
    // Scoreboard scores each side by the lineup Best Ball would pick, as Sleeper will after the games.
    test('a Best Ball league scores the lineup it would pick, not the one left in Sleeper', async ({ page }) => {
        // Your lineup in Sleeper: Lamb (8.0) in the FLEX, St. Brown (24.0) and Jefferson (0.0) as you left them. Sleeper's
        // own total stays 130.4 (the fixture's). Best Ball's pick: Allen 28.4, Henry 22, Chase 25, St. Brown 24, Bowers 12,
        // Lamb 8 in the FLEX, Tucker 10, BAL 8 = 137.4. Rival's best lineup is the one Sleeper has: 95.2.
        const state = await setup(page, { league2BestBall: true, league2Points: { 6786: 8, 7547: 24 }, statsHalf: { 7547: 21 } });
        const tile = page.locator('#thisWeekCard .mls-week-tile').filter({ hasText: 'Second Fixture League' });
        await expect(tile.locator('.mls-week-tile-pts')).toHaveText(['137.4', '95.2']);
        await expect(tile.locator('.mls-week-tile-margin')).toHaveText('+42.2');
        await expect(tile).toContainText('Best Ball');
        // The Scoreboard's (i) says why a Best Ball score can differ from the Sleeper app (round 6).
        await expect(page.locator('#thisWeekCard .mls-week-head .tooltip-text')).toContainText('the lineup Best Ball would pick from the points so far');
        // St. Brown counts in Best Ball's lineup, so he's an MVP there (started in 1 of 2), not a bench boom.
        await openRecap(page);
        const asb = rowsOf(page, 'mvp').filter({ hasText: 'Amon-Ra St. Brown' });
        expect(await cells(asb)).toEqual(['Amon-Ra St. Brown WR', '100% (2)', '21.0', '0.0–24.0', '50% (1)']);
        // Best Ball counted his 24.0 (started), and its benchings are never costly: nothing benched.
        await expect(section(page).locator('.mls-recap-extra > li').filter({ hasText: 'Benched booms' })).toHaveCount(0);
        await expectClean(page, state);
    });

    // Round 8: if Sleeper's week stats don't load, each league's own points decide, as before, and the section says so.
    test('without the week\'s stats: each league\'s own points, Boomed counts, and a note', async ({ page }) => {
        const state = await setup(page, { stats: 'fail' });
        await openRecap(page);
        await expect(section(page).locator('.mls-recap-table.is-mvp .mls-recap-headrow .mls-recap-verdict')).toHaveText('Boomed');
        await expect(rowsOf(page, 'mvp').locator('.mls-recap-name')).toHaveText(["Ja'Marr Chase WR", 'Josh Allen QB', 'CeeDee Lamb WR', 'Derrick Henry RB']);
        expect(await cells(rowsOf(page, 'mvp').first())).toEqual(["Ja'Marr Chase WR", '100% (2)', '2 of 2', '20.0–25.0', '100% (2)']);
        await expect(section(page).locator('.mls-recap-extra > li').filter({ hasText: "Week stats didn't load" })).toHaveCount(1);
        await expectClean(page, state);
    });

    // Round 10, from the one-league look: no Own or Started columns, no Biggest win / Worst loss (it repeated the only
    // tile), no "Dynasty 0–0" for someone with no dynasty league, no "started 1 of 1" in the image.
    test('one league: no Own or Started, no extremes, no empty Dynasty split', async ({ page }) => {
        await page.clock.setFixedTime(SUNDAY);
        const state = await openApp(page, '/lineup/');
        await page.clock.setFixedTime(SUNDAY);
        await routeWeek(page, {});
        await page.evaluate(() => localStorage.setItem('mls_scoreboard_folds', JSON.stringify({ final: false }))); // as setup does (S36)
        await seedMls(page);
        await showTab(page, 'scoreboard');
        await expect(page.locator('#thisWeekCard .mls-week-tile')).toHaveCount(1);
        await expect(page.locator('#thisWeekCard .mls-week-split')).toHaveText(['Redraft 0–1']);
        await expect(page.locator('#thisWeekCard .mls-week-extremes')).toHaveCount(0);
        await openRecap(page);
        await expect(section(page).locator('.mls-recap-table.is-mvp .mls-recap-headrow .mls-recap-cell')).toHaveText(['Player', 'Half PPR', 'Pts']);
        expect(await cells(rowsOf(page, 'mvp').first())).toEqual(['Josh Allen QB', '25.0', '22.0']);
        await expect(section(page).locator('.mls-recap-info .tooltip-text')).not.toContainText('Own:');
        await expectClean(page, state);
    });

    test('before the first kickoff there is no MVPs & LVPs section and no Export', async ({ page }) => {
        const state = await openApp(page, '/lineup/');
        await seedMls(page);
        await showTab(page, 'scoreboard');
        await expect(page.locator('#thisWeekCard .mls-week-title')).toHaveText('Week 2 matchups');
        await expect(section(page)).toHaveCount(0);
        await expect(page.locator('#exportScoreboardBtn')).toHaveCount(0);
        await expectClean(page, state);
    });

    for (const width of [375, 1280]) {
        test(`at ${width}px: names whole, nothing past the edge${width < 600 ? ', Started on a second line' : ''}`, async ({ page }) => {
            await page.setViewportSize({ width, height: 800 });
            // Points changed so both tables have rows: 2 MVPs and Bowers, a started LVP.
            const state = await setup(page, { league2Points: { 11604: 0, 6786: 8, 7547: 24 }, statsHalf: { 11604: 4, 7547: 21 } });
            await openRecap(page);
            // Found and measured in one step in the page: between a locator's two, the win chances landing could redraw the Scoreboard,
            // and a replaced row measures 0 everywhere.
            const rows = await page.evaluate(() => [...document.querySelectorAll('#thisWeekCard .mls-recap .mls-recap-row:not(.mls-recap-headrow)')].map(r => {
                const name = r.querySelector('.mls-recap-name'), started = r.querySelector('.mls-recap-started');
                const nb = name.getBoundingClientRect(), sb = started.getBoundingClientRect();
                // Every cell inside the section (S22: at first the Pts column ran past the card's edge on phones).
                const edge = r.closest('.mls-recap').getBoundingClientRect().right;
                const right = Math.max(...[...r.querySelectorAll('.mls-recap-cell')].map(c => c.getBoundingClientRect().right));
                const cut = [...r.querySelectorAll('.mls-recap-cell')].some(c => c.scrollWidth > c.clientWidth + 1);
                return { right, edge, cut, nameWhole: name.scrollWidth <= name.clientWidth + 1, nameTop: nb.top, startedTop: sb.top, mvp: !!r.closest('.is-mvp') };
            }));
            expect(rows.length).toBe(3);
            for (const r of rows) {
                expect(r.right).toBeLessThanOrEqual(r.edge + 0.5);
                expect(r.cut).toBe(false);
                expect(r.nameWhole).toBe(true);
                // Both tables since round 8 (LVPs have five columns too).
                if (width < 600) expect(r.startedTop).toBeGreaterThan(r.nameTop + 5);
                else expect(Math.abs(r.startedTop - r.nameTop)).toBeLessThan(6);
            }
            expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
            // The (i) beside MVPs (round 5) opens on the screen, in normal case.
            await section(page).locator('.mls-recap-info .tooltip-icon').click();
            const tip = section(page).locator('.mls-recap-info .tooltip-text');
            await expect(tip).toBeVisible();
            const box = await tip.boundingBox();
            expect(box.x).toBeGreaterThanOrEqual(-0.5);
            expect(box.x + box.width).toBeLessThanOrEqual(width + 0.5);
            expect(await tip.evaluate(el => getComputedStyle(el).textTransform)).toBe('none');
            await expectClean(page, state);
        });
    }
});
