// A league switch you make yourself (improvements F22). The header and the tab bar never animate; on Lineup, Roster and
// Scout the tab fades to the new league, and on the Dashboard, the Scoreboard, the Guide and Settings (nothing there
// shows the league) the page holds still and only the header's name rolls up (owner's choice). Underneath, a switch no
// longer redraws the Dashboard (only its active card's mark moves, while it shows) or the hidden Scoreboard (drawn when
// it's opened). Elements are told apart by a mark the test puts on them, which a redraw drops.
import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { openApp, expectClean, seedMls, showTab, transitionsDone, FIXTURE_LEAGUE_ID } from './helpers.mjs';

const SECOND_LEAGUE_ID = '1000000000000000002';
const fixture = (name) => JSON.parse(readFileSync(new URL(`./fixtures/sleeper/${name}`, import.meta.url), 'utf8'));

async function twoLeagues(page) {
    await page.route(new RegExp(`sleeper\\.app/v1/league/${SECOND_LEAGUE_ID}$`), route =>
        route.fulfill({ json: { ...fixture('league.json'), league_id: SECOND_LEAGUE_ID, name: 'Second League' } }));
    await seedMls(page);
    await page.fill('#sleeperLeagueId', SECOND_LEAGUE_ID);
    await page.click('#mainSyncBtn');
    await expect(page.locator('#headerLeagueSelect option')).toHaveCount(2);
    await transitionsDone(page);
}

// Taps the header's next-league arrow and returns the view transition's animations once they start, as
// "pseudo-element animation-name" strings.
async function switchAnimations(page) {
    const anims = await page.evaluate(async () => {
        document.getElementById('nextLeagueBtn').click();
        for (let i = 0; i < 60; i++) {
            await new Promise(r => requestAnimationFrame(r));
            const a = document.getAnimations().filter(x => x.effect?.pseudoElement?.startsWith('::view-transition'));
            if (a.length) return a.map(x => `${x.effect.pseudoElement} ${x.animationName || ''}`);
        }
        return [];
    });
    await transitionsDone(page);
    return anims;
}
const on = (anims, name) => anims.filter(a => a.startsWith(`::view-transition-old(${name})`) || a.startsWith(`::view-transition-new(${name})`));

const mark = (page, sel) => page.evaluate((s) => { document.querySelector(s).dataset.probe = '1'; }, sel);
const kept = (page, sel) => page.evaluate((s) => document.querySelector(s)?.dataset.probe === '1', sel);

test.describe('A league switch changes only what belongs to the league', () => {
    test('on Lineup the tab fades and the name rolls; the header and the tab bar hold still', async ({ page }) => {
        const state = await openApp(page, '/lineup/');
        await twoLeagues(page);
        await showTab(page, 'scoreboard');
        await showTab(page, 'lineup');
        const fromId = await page.locator('#headerLeagueSelect').inputValue();
        const toId = fromId === FIXTURE_LEAGUE_ID ? SECOND_LEAGUE_ID : FIXTURE_LEAGUE_ID;
        await mark(page, '#leagueCards > .mls-lc-card');
        await mark(page, '#thisWeekCard > *');

        const anims = await switchAnimations(page);
        expect(on(anims, 'root').sort()).toEqual(['::view-transition-new(root) vt-fade-in-rise', '::view-transition-old(root) vt-fade-out']);
        expect(on(anims, 'vt-league-name').sort()).toEqual(['::view-transition-new(vt-league-name) vt-in-up', '::view-transition-old(vt-league-name) vt-out-up']);
        expect(on(anims, 'vt-header')).toEqual([]);
        expect(on(anims, 'vt-nav')).toEqual([]);
        await expect(page.locator('#headerLeagueSelect')).toHaveValue(toId);
        await expect(page.locator('#headerLeagueLabel')).toHaveText(toId === FIXTURE_LEAGUE_ID ? 'Fixture League' : 'Second League');

        // The hidden Dashboard and Scoreboard weren't redrawn; both are brought up to date when shown.
        expect(await kept(page, '#leagueCards > .mls-lc-card')).toBe(true);
        expect(await kept(page, '#thisWeekCard > *')).toBe(true);
        await showTab(page, 'setup');
        await expect(page.locator(`#leagueCards > .mls-lc-card[data-league-id="${toId}"]`)).toHaveClass(/\bis-active\b/);
        await expect(page.locator(`#leagueCards > .mls-lc-card[data-league-id="${fromId}"]`)).not.toHaveClass(/\bis-active\b/);
        await showTab(page, 'scoreboard');
        expect(await kept(page, '#thisWeekCard > *')).toBe(false);
        await expect(page.locator('#thisWeekCard')).not.toBeEmpty();
        await expectClean(page, state);
    });

    test('on the Dashboard the page holds still: only the name rolls and the active card\'s mark moves', async ({ page }) => {
        const state = await openApp(page, '/lineup/');
        await twoLeagues(page);
        await showTab(page, 'setup');
        const active = (id) => page.locator(`#leagueCards > .mls-lc-card[data-league-id="${id}"]`);
        const fromId = await page.locator('#headerLeagueSelect').inputValue();
        const toId = fromId === FIXTURE_LEAGUE_ID ? SECOND_LEAGUE_ID : FIXTURE_LEAGUE_ID;
        await mark(page, '#leagueCards > .mls-lc-card');

        const anims = await switchAnimations(page);
        expect(on(anims, 'root')).toEqual([]);
        expect(on(anims, 'vt-league-name')).toHaveLength(2);
        expect(on(anims, 'vt-header')).toEqual([]);
        expect(on(anims, 'vt-nav')).toEqual([]);

        // Same card elements; the green edge and aria-current moved.
        expect(await kept(page, '#leagueCards > .mls-lc-card')).toBe(true);
        await expect(active(toId)).toHaveClass(/\bis-active\b/);
        await expect(active(fromId)).not.toHaveClass(/\bis-active\b/);
        await expect(active(toId).locator('.mls-lc-name-btn')).toHaveAttribute('aria-current', 'true');
        await expect(active(fromId).locator('.mls-lc-name-btn')).not.toHaveAttribute('aria-current');
        await expectClean(page, state);
    });

    for (const tab of ['scoreboard', 'guide', 'settings']) {
        test(`on ${tab} the page holds still and only the name rolls`, async ({ page }) => {
            const state = await openApp(page, '/lineup/');
            await twoLeagues(page);
            await showTab(page, tab);
            const anims = await switchAnimations(page);
            expect(on(anims, 'root')).toEqual([]);
            expect(on(anims, 'vt-league-name')).toHaveLength(2);
            expect(await page.evaluate(() => document.documentElement.hasAttribute('data-vt-still'))).toBe(false);
            await expectClean(page, state);
        });
    }

    test('with Reduce Motion a switch is immediate, on any tab', async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        const state = await openApp(page, '/lineup/');
        await twoLeagues(page);
        for (const tab of ['lineup', 'setup']) {
            await showTab(page, tab);
            const before = await page.locator('#headerLeagueSelect').inputValue();
            const after = await page.evaluate(() => {
                document.getElementById('nextLeagueBtn').click();
                return [document.getElementById('headerLeagueSelect').value, document.documentElement.hasAttribute('data-vt')];
            });
            expect(after[0]).not.toBe(before);
            expect(after[1]).toBe(false);
        }
        await expectClean(page, state);
    });
});
