// Scoring for manual leagues, their players matched to Sleeper by name, and projections in each league's full scoring
// (improvements S49). On main a manual league's players showed a dash, and a 6-point passing TD league's QB showed
// Sleeper's 4-point total.
import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { openApp, expectClean, showTab, seedMls, callApp, routeScoreboard } from './helpers.mjs';

const fixture = (name) => JSON.parse(readFileSync(new URL(`./fixtures/sleeper/${name}`, import.meta.url), 'utf8'));
const ALLEN = '4984', KITTLE = '4217';
// Josh Allen: 2 passing TDs in his 20.0. George Kittle: 5 catches; 13 PPR, 10.5 half, 8 standard.
const ROWS = {
    [ALLEN]: { pass_td: 2, pass_yd: 250, pts_ppr: 20, pts_half_ppr: 20, pts_std: 20 },
    [KITTLE]: { rec: 5, bonus_rec_te: 5, rec_yd: 50, pts_ppr: 13, pts_half_ppr: 10.5, pts_std: 8 },
};
const projections = (page) => page.route(/sleeper\.app\/v1\/projections\/nfl\/regular\/2026\/2$/, r =>
    r.fulfill({ json: { ...fixture('projections-2026-2.json'), ...ROWS } }));
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('mls_leagues')).find(l => l.leagueId.startsWith('manual_')));
const points = (page, name) => page.locator('#lineupTab .lineup-slot').filter({ hasText: name }).locator('.mls-pts-main').first();

async function makeManual(page) {
    await page.fill('#newLeagueName', 'Work League');
    await page.getByRole('button', { name: 'Create Manual' }).click();
    await expect(page.locator('#headerLeagueSelect option:checked')).toHaveText('Work League');
}
async function addPlayer(page, name, pos, team) {
    const before = (await saved(page)).roster.length;
    await page.evaluate(([n, p, t]) => {
        document.getElementById('manualName').value = n;
        document.getElementById('manualPos').value = p;
        document.getElementById('manualTeam').value = t;
    }, [name, pos, team]);
    await page.locator('#manualAddCard [data-action="addManualPlayer"]').dispatchEvent('click');
    await expect.poll(async () => (await saved(page)).roster.length).toBe(before + 1);
}

test('a manual league gets projections by name, and its three scoring choices change them', async ({ page }) => {
    const state = await openApp(page, '/lineup/', { beforeGoto: projections });
    await makeManual(page);
    await expect(page.locator('#manualScoringWrap')).toBeVisible();
    await expect(page.locator('#manualRec')).toHaveValue('1');
    await expect(page.locator('#manualTep')).toHaveValue('0');
    await expect(page.locator('#manualPassTd')).toHaveValue('4');
    await addPlayer(page, 'Josh Allen', 'QB', 'BUF');
    await addPlayer(page, 'George Kittle', 'TE', 'SF');
    await addPlayer(page, 'Nobody Atall', 'WR', 'FA');
    await expect.poll(async () => (await saved(page)).roster.map(p => p.sid)).toEqual([ALLEN, KITTLE, null]);

    // PPR until you choose.
    await showTab(page, 'lineup');
    await expect(points(page, 'Josh Allen')).toHaveText('20.0');
    await expect(points(page, 'George Kittle')).toHaveText('13.0');

    await showTab(page, 'setup');
    await page.locator('#manualRec').selectOption('0.5');
    await page.locator('#manualTep').selectOption('1');
    await page.locator('#manualPassTd').selectOption('6');
    await expect(page.locator('.toast-message').filter({ hasText: 'Work League now scores Half PPR, +1 per TE catch, 6-point passing TDs.' })).toBeVisible();
    await showTab(page, 'lineup');
    await expect(points(page, 'Josh Allen')).toHaveText('24.0');
    await expect(points(page, 'George Kittle')).toHaveText('15.5');

    // Kept after a reload, on the league itself.
    await page.reload();
    await showTab(page, 'setup');
    await expect(page.locator('#manualRec')).toHaveValue('0.5');
    await expect(page.locator('#manualTep')).toHaveValue('1');
    await expect(page.locator('#manualPassTd')).toHaveValue('6');
    await showTab(page, 'lineup');
    await expect(points(page, 'Josh Allen')).toHaveText('24.0');
    await expectClean(page, state);
});

test('players added before this are matched on the next visit', async ({ page }) => {
    const state = await openApp(page, '/lineup/', { beforeGoto: projections });
    await makeManual(page);
    await addPlayer(page, 'Josh Allen', 'QB', 'BUF');
    await expect.poll(async () => (await saved(page)).roster[0].sid).toBe(ALLEN);
    await page.evaluate(() => {
        const all = JSON.parse(localStorage.getItem('mls_leagues'));
        all.forEach(l => l.roster.forEach(p => { delete p.sid; }));
        localStorage.setItem('mls_leagues', JSON.stringify(all));
    });
    await page.reload();
    await expect.poll(async () => (await saved(page)).roster[0].sid).toBe(ALLEN);
    await showTab(page, 'lineup');
    await expect(points(page, 'Josh Allen')).toHaveText('20.0');
    await expectClean(page, state);
});

test("Sleeper's players not loading leaves the dash, and the player is still added", async ({ page }) => {
    await openApp(page, '/lineup/', { beforeGoto: async (p) => {
        await projections(p);
        await p.route(/sleeper\.app\/v1\/players\/nfl/, r => r.fulfill({ status: 503, body: '' }));
    } });
    await makeManual(page);
    await addPlayer(page, 'Josh Allen', 'QB', 'BUF');
    await showTab(page, 'lineup');
    await expect(points(page, 'Josh Allen')).toHaveText('—');
    expect((await saved(page)).roster[0].sid).toBeUndefined(); // asked again next visit
});

test("a Sleeper league's projections use its full scoring, and it has no scoring drop-downs", async ({ page }) => {
    const state = await openApp(page, '/lineup/', { beforeGoto: async (p) => {
        await projections(p);
        await p.route(/sleeper\.app\/v1\/league\/\d+$/, r => {
            const l = fixture('league.json');
            return r.fulfill({ json: { ...l, scoring_settings: { rec: 1, pass_yd: 0.04, pass_td: 6, pass_int: -1, rush_yd: 0.1, rush_td: 6, rec_yd: 0.1, rec_td: 6, bonus_rec_te: 0.5 } } });
        });
    } });
    await seedMls(page);
    await expect(page.locator('#manualScoringWrap')).toBeHidden();
    await showTab(page, 'lineup');
    await callApp(page, 'optimizeLineup', true);
    await expect(points(page, 'Josh Allen')).toHaveText('24.0');
    await expect(points(page, 'George Kittle')).toHaveText('15.5');
    await expectClean(page, state);
});

test("a manual player's team and position are filled in from Sleeper, in his lineup too", async ({ page }) => {
    const state = await openApp(page, '/lineup/', { beforeGoto: projections });
    await makeManual(page);
    await addPlayer(page, 'George Kittle', 'WR', 'FA');
    await expect.poll(async () => (await saved(page)).roster.map(p => [p.pos, p.team])).toEqual([['TE', 'SF']]);
    await showTab(page, 'lineup');
    await expect(points(page, 'George Kittle')).toHaveText('13.0');
    await expect(page.locator('#lineupTab .lineup-slot').filter({ hasText: 'George Kittle' })).toContainText('SF');

    // Saved with an old team, as after a trade: put right on the next visit.
    await page.evaluate(() => {
        for (const key of ['mls_leagues', 'mls_manual_starters', 'mls_manual_bench']) {
            const raw = localStorage.getItem(key);
            if (raw) localStorage.setItem(key, raw.replaceAll('"team":"SF"', '"team":"KC"'));
        }
    });
    await page.reload();
    await expect.poll(async () => (await saved(page)).roster[0].team).toBe('SF');
    await showTab(page, 'lineup');
    await expect(page.locator('#lineupTab .lineup-slot').filter({ hasText: 'George Kittle' })).toContainText('SF');
    await expectClean(page, state);
});

for (const failing of [false, true]) {
    test(`once his game is final a manual player shows ${failing ? 'his projection when the stats fail' : 'his real points, in the league\'s scoring'}`, async ({ page }) => {
        const asked = { matchups: 0 };
        const state = await openApp(page, '/lineup/', { beforeGoto: async (p) => {
            await projections(p);
            await routeScoreboard(p, r => r.fulfill({ json: { events: [
                { date: '2026-09-17T17:00Z', competitions: [{ competitors: [{ homeAway: 'home', team: { abbreviation: 'BUF' } }, { homeAway: 'away', team: { abbreviation: 'SF' } }], status: { type: { state: 'post' } } }] },
            ] } }));
            await p.route(/sleeper\.app\/v1\/stats\/nfl\/regular\/2026\/2$/, r => (failing ? r.fulfill({ status: 503, body: '' })
                : r.fulfill({ json: { [ALLEN]: { pass_td: 3, pts_ppr: 25.5, pts_half_ppr: 25.5, pts_std: 25.5 } } })));
            p.on('request', r => { if (/league\/manual_/.test(r.url())) asked.matchups++; });
        } });
        await makeManual(page);
        await addPlayer(page, 'Josh Allen', 'QB', 'BUF');
        await addPlayer(page, 'George Kittle', 'TE', 'SF');
        await showTab(page, 'setup');
        await page.locator('#manualPassTd').selectOption('6');
        await showTab(page, 'lineup');
        await expect(points(page, 'Josh Allen')).toHaveText(failing ? '24.0' : '31.5');
        await expect(points(page, 'George Kittle')).toHaveText(failing ? '13.0' : '0.0'); // didn't play
        if (!failing) { // his card says the same
            await page.locator('#lineupTab .lineup-slot').filter({ hasText: 'Josh Allen' }).locator('.player-name-btn').first().click();
            await expect(page.locator('.mls-statsheet-pts')).toHaveText(/^31\.5/);
        }
        expect(asked.matchups).toBe(0); // Sleeper has no such league
        if (!failing) await expectClean(page, state);
    });
}

test('without projections, a corrected position still moves him to a slot he can fill', async ({ page }) => {
    await openApp(page, '/lineup/', { beforeGoto: (p) => p.route(/sleeper\.app\/v1\/projections\//, r => r.fulfill({ status: 503, body: '' })) });
    await makeManual(page);
    await addPlayer(page, 'George Kittle', 'WR', 'FA');
    await expect.poll(() => page.evaluate(() => {
        const all = JSON.parse(localStorage.getItem('mls_manual_starters'));
        const mine = Object.entries(all).find(([id]) => id.startsWith('manual_'))[1];
        return mine.filter(s => s.player).map(s => [s.slot, s.player.pos]);
    })).toEqual([['TE1', 'TE']]);
});
