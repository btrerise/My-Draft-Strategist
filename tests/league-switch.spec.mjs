// A league switch you make yourself (improvements F22, owner's choices). The content changes at once on every tab and
// only the header's league name rolls up (a CSS animation on the name, no view transition), so every tap on the
// league arrows registers, however quick. Underneath, a switch no longer redraws the Dashboard (only its active card's
// mark moves, while it shows) or the hidden Scoreboard (drawn when it's opened). Elements are told apart by a mark the
// test puts on them, which a redraw drops.
import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { openApp, expectClean, seedMls, showTab, afterGlide, transitionsDone, FIXTURE_LEAGUE_ID, MOTION } from './helpers.mjs';

test.use(MOTION);

const SECOND_LEAGUE_ID = '1000000000000000002';
const THIRD_LEAGUE_ID = '1000000000000000003';
const fixture = (name) => JSON.parse(readFileSync(new URL(`./fixtures/sleeper/${name}`, import.meta.url), 'utf8'));

// Leagues beyond the fixture's, with their own ids and names.
async function addLeagues(page, extra) {
    for (const [id, name] of extra) {
        await page.route(new RegExp(`sleeper\\.app/v1/league/${id}$`), route =>
            route.fulfill({ json: { ...fixture('league.json'), league_id: id, name } }));
    }
    await seedMls(page);
    for (const [i, [id]] of extra.entries()) {
        await page.fill('#sleeperLeagueId', id);
        await page.click('#mainSyncBtn');
        await expect(page.locator('#headerLeagueSelect option')).toHaveCount(2 + i);
    }
    await transitionsDone(page);
}
const twoLeagues = (page) => addLeagues(page, [[SECOND_LEAGUE_ID, 'Second League']]);

const mark = (page, sel) => page.evaluate((s) => { document.querySelector(s).dataset.probe = '1'; }, sel);
const kept = (page, sel) => page.evaluate((s) => document.querySelector(s)?.dataset.probe === '1', sel);
const otherId = (id) => (id === FIXTURE_LEAGUE_ID ? SECOND_LEAGUE_ID : FIXTURE_LEAGUE_ID);
const nameOf = (id) => (id === FIXTURE_LEAGUE_ID ? 'Fixture League' : 'Second League');

// Taps the next-league arrow and reports, in the same task: the drop-down's value, whether a view transition started,
// and the CSS animations the tap started, in the header and in the page (CSS transitions aside: the Dashboard card's
// green edge has one).
const tapNext = (page) => page.evaluate(() => {
    const before = new Set(document.getAnimations());
    document.getElementById('nextLeagueBtn').click();
    const anims = document.getAnimations().filter(a => !before.has(a) && a.constructor.name === 'CSSAnimation')
        .map(a => ({ name: a.animationName, el: a.effect?.target }));
    return {
        value: document.getElementById('headerLeagueSelect').value,
        vt: document.documentElement.hasAttribute('data-vt'),
        header: anims.filter(a => a.el?.closest?.('.header')).map(a => `${a.el.id || 'old'} ${a.name}`).sort(),
        page: anims.filter(a => a.el && !a.el.closest?.('.header')).map(a => a.name),
        labels: [...document.querySelectorAll('.header-picker-label')].map(l => l.textContent),
    };
});

test.describe('A league switch changes only what belongs to the league', () => {
    for (const tab of ['lineup', 'setup', 'roster', 'scout', 'scoreboard', 'guide', 'settings']) {
        test(`on ${tab}: the content changes at once, the name rolls up, nothing else moves`, async ({ page }) => {
            const state = await openApp(page, '/lineup/');
            await twoLeagues(page);
            await showTab(page, tab);
            const fromId = await page.locator('#headerLeagueSelect').inputValue();
            const r = await tapNext(page);
            expect(r.value).toBe(otherId(fromId));
            expect(r.vt).toBe(false);
            // The new name rolls in, a copy of the old one rolls out; nothing else in the header or the page animates.
            expect(r.header).toEqual(['headerLeagueLabel name-fade-in', 'headerLeagueLabel name-in-move', 'old name-fade-out', 'old name-out-move']);
            expect(r.page).toEqual([]);
            expect(r.labels).toEqual([nameOf(fromId), nameOf(otherId(fromId))]);
            // The old name's copy goes once it has rolled out; the label is still the one the app reads.
            await expect(page.locator('.header-picker-label')).toHaveCount(1);
            await expect(page.locator('#headerLeagueLabel')).toHaveText(nameOf(otherId(fromId)));
            await expect(page.locator('#headerLeagueLabel')).not.toHaveClass(/is-rolling/);
            await expectClean(page, state);
        });
    }

    test('quick taps on the arrow each move one league (a view transition swallowed every other one)', async ({ page }) => {
        const state = await openApp(page, '/lineup/');
        await addLeagues(page, [[SECOND_LEAGUE_ID, 'Second League'], [THIRD_LEAGUE_ID, 'Third League']]);
        for (const tab of ['lineup', 'setup']) {
            await showTab(page, tab);
            const index = () => page.locator('#headerLeagueSelect').evaluate(s => s.selectedIndex);
            const before = await index();
            const box = await page.locator('#nextLeagueBtn').boundingBox();
            for (let i = 0; i < 2; i++) {
                await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
                await page.waitForTimeout(100); // inside the name's 350 ms roll
            }
            expect(await index()).toBe((before + 2) % 3);
            // Only the name just left rolls out: one copy, not one per tap.
            const labels = await page.evaluate(() => {
                document.getElementById('nextLeagueBtn').click();
                document.getElementById('nextLeagueBtn').click();
                return document.querySelectorAll('.header-picker-label').length;
            });
            expect(labels).toBe(2);
            await expect(page.locator('.header-picker-label')).toHaveCount(1);
        }
        await expectClean(page, state);
    });

    test('on Lineup the hidden Dashboard and Scoreboard aren\'t redrawn; showing them brings them up to date', async ({ page }) => {
        const state = await openApp(page, '/lineup/');
        await twoLeagues(page);
        await showTab(page, 'scoreboard');
        await showTab(page, 'lineup');
        const fromId = await page.locator('#headerLeagueSelect').inputValue();
        await mark(page, '#leagueCards > .mls-lc-card');
        await mark(page, '#thisWeekCard > *');
        await tapNext(page);
        expect(await kept(page, '#leagueCards > .mls-lc-card')).toBe(true);
        expect(await kept(page, '#thisWeekCard > *')).toBe(true);
        await showTab(page, 'setup');
        await expect(page.locator(`#leagueCards > .mls-lc-card[data-league-id="${otherId(fromId)}"]`)).toHaveClass(/\bis-active\b/);
        await expect(page.locator(`#leagueCards > .mls-lc-card[data-league-id="${fromId}"]`)).not.toHaveClass(/\bis-active\b/);
        await showTab(page, 'scoreboard');
        expect(await kept(page, '#thisWeekCard > *')).toBe(false);
        await expect(page.locator('#thisWeekCard')).not.toBeEmpty();
        await expectClean(page, state);
    });

    test('on the Dashboard the cards stay; the green edge and aria-current move', async ({ page }) => {
        const state = await openApp(page, '/lineup/');
        await twoLeagues(page);
        await showTab(page, 'setup');
        const card = (id) => page.locator(`#leagueCards > .mls-lc-card[data-league-id="${id}"]`);
        const fromId = await page.locator('#headerLeagueSelect').inputValue();
        const toId = otherId(fromId);
        await mark(page, '#leagueCards > .mls-lc-card');
        await tapNext(page);
        expect(await kept(page, '#leagueCards > .mls-lc-card')).toBe(true);
        await expect(card(toId)).toHaveClass(/\bis-active\b/);
        await expect(card(fromId)).not.toHaveClass(/\bis-active\b/);
        await expect(card(toId).locator('.mls-lc-name-btn')).toHaveAttribute('aria-current', 'true');
        await expect(card(fromId).locator('.mls-lc-name-btn')).not.toHaveAttribute('aria-current');
        await expectClean(page, state);
    });

    test('with Reduce Motion the name doesn\'t move either', async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        const state = await openApp(page, '/lineup/');
        await twoLeagues(page);
        for (const tab of ['lineup', 'setup']) {
            await showTab(page, tab);
            const fromId = await page.locator('#headerLeagueSelect').inputValue();
            const r = await tapNext(page);
            expect(r.value).toBe(otherId(fromId));
            expect(r.vt).toBe(false);
            expect(r.header).toEqual([]);
            expect(r.labels).toEqual([nameOf(otherId(fromId))]);
        }
        await expectClean(page, state);
    });

    // Coming back to the Dashboard (owner, F22): where you left it, or at the active league's card when the league
    // changed meanwhile and its card is off screen. The cards are made tall so the last one is below the fold at every
    // size (the test's own style).
    async function tallDashboard(page) {
        await addLeagues(page, [[SECOND_LEAGUE_ID, 'Second League'], [THIRD_LEAGUE_ID, 'Third League']]);
        await page.addStyleTag({ content: '#leagueCards > .mls-lc-card { min-height: 900px; }' });
        await showTab(page, 'setup');
    }
    const lastCardName = (page) => page.locator(`#leagueCards > .mls-lc-card[data-league-id="${THIRD_LEAGUE_ID}"] .mls-lc-name-btn`);
    const scrollY = (page) => page.evaluate(() => Math.round(window.scrollY));

    // Where a card's name is on screen (its top, in the window): "where you left it" means the same thing in the same place
    // (the browser's scroll anchoring keeps it there when a section above fills in after the Dashboard shows).
    const nameTop = (page, id) => page.evaluate((i) => Math.round(document.querySelector(
        `#leagueCards > .mls-lc-card[data-league-id="${i}"] .mls-lc-name-btn`).getBoundingClientRect().top), id);

    // At a tablet's width too: the header is a size container there (improvements F77), which moved this by 8px in Safari's engine.
    for (const width of [0, 700]) test(`back on the Dashboard from another tab: where you left it${width ? ` (${width}px wide)` : ''}`, async ({ page }) => {
        if (width) await page.setViewportSize({ width, height: 844 });
        const state = await openApp(page, '/lineup/');
        await tallDashboard(page);
        await afterGlide(page, () => page.selectOption('#headerLeagueSelect', SECOND_LEAGUE_ID));
        await page.evaluate((id) => document.querySelector(`#leagueCards > .mls-lc-card[data-league-id="${id}"]`).scrollIntoView(), SECOND_LEAGUE_ID);
        const before = await nameTop(page, SECOND_LEAGUE_ID);
        await showTab(page, 'lineup');
        expect(await scrollY(page)).toBe(0); // other tabs still start at the top
        await showTab(page, 'setup');
        await expect.poll(() => nameTop(page, SECOND_LEAGUE_ID)).toBe(before);
        expect(await scrollY(page)).toBeGreaterThan(0);
        // Tapping the Dashboard while on it still goes to the top.
        await showTab(page, 'setup');
        expect(await scrollY(page)).toBe(0);
        await expectClean(page, state);
    });

    test('with Reduce Motion, the browser\'s Back to the Dashboard: where you left it (F72)', async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        const state = await openApp(page, '/lineup/');
        await tallDashboard(page);
        await page.selectOption('#headerLeagueSelect', SECOND_LEAGUE_ID);
        await page.evaluate((id) => document.querySelector(`#leagueCards > .mls-lc-card[data-league-id="${id}"]`).scrollIntoView(), SECOND_LEAGUE_ID);
        const before = await nameTop(page, SECOND_LEAGUE_ID);
        await showTab(page, 'lineup');
        await page.goBack();
        await expect(page.locator('#setupTab')).toHaveClass(/\bactive\b/);
        await expect.poll(() => nameTop(page, SECOND_LEAGUE_ID)).toBe(before);
        expect(await scrollY(page)).toBeGreaterThan(0);
        await expectClean(page, state);
    });

    // The app saves one place per browser tab, the newest visit's: an earlier visit's is the browser's to put back.
    test('back to an earlier visit to the page, after using Back inside it: the browser still restores your place (F72)', async ({ page, browserName }) => {
        test.skip(browserName !== 'chromium', 'Chrome\'s own restoring');
        await page.emulateMedia({ reducedMotion: 'reduce' });
        const state = await openApp(page, '/lineup/');
        await tallDashboard(page);
        await showTab(page, 'guide');
        await showTab(page, 'setup');
        await page.goBack();
        await expect(page.locator('#guideTab')).toHaveClass(/\bactive\b/);
        await page.evaluate(() => window.scrollTo({ top: 600, behavior: 'instant' }));
        await expect.poll(() => scrollY(page)).toBe(600);
        await page.goto('/t-score/');
        await page.goto('/lineup/');
        await page.waitForLoadState('networkidle');
        await page.goBack();
        await page.waitForLoadState('networkidle');
        await page.goBack();
        await expect(page.locator('#guideTab')).toHaveClass(/\bactive\b/);
        await expect.poll(() => scrollY(page)).toBeGreaterThan(500);
        await expectClean(page, state);
    });

    // The place you left is held while the Dashboard fills in (W7), but not against a scroll that means to go elsewhere.
    test('back on the Dashboard, a scroll to somewhere else stays there while parts above fill in', async ({ page }) => {
        const state = await openApp(page, '/lineup/');
        await tallDashboard(page);
        await afterGlide(page, () => page.selectOption('#headerLeagueSelect', SECOND_LEAGUE_ID));
        await page.evaluate((id) => document.querySelector(`#leagueCards > .mls-lc-card[data-league-id="${id}"]`).scrollIntoView(), SECOND_LEAGUE_ID);
        const before = await nameTop(page, SECOND_LEAGUE_ID);
        // Waits for the browser to report the tab's new height, which it does before it draws it and which is when the app
        // puts the place back. Counting animation frames isn't enough: on a busy computer Chrome can run several before it
        // lays the page out (improvements F66).
        const fillIn = () => page.evaluate(() => new Promise((done) => {
            const tab = document.getElementById('setupTab');
            const seen = new ResizeObserver(() => { seen.disconnect(); done(); });
            seen.observe(tab);
            tab.insertAdjacentHTML('afterbegin', '<div style="height: 120px"></div>');
        }));
        await showTab(page, 'lineup');
        await showTab(page, 'setup');
        await fillIn();
        expect(await nameTop(page, SECOND_LEAGUE_ID)).toBe(before);
        // To the top, as a link to the top of the Dashboard or a tap on an iPhone's status bar does.
        await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
        await fillIn();
        expect(await scrollY(page)).toBeLessThanOrEqual(120); // Chrome's own anchoring may keep what's at the top still
        await expectClean(page, state);
    });

    test('back on the Dashboard after switching league elsewhere: the new league\'s card comes into view', async ({ page }) => {
        const state = await openApp(page, '/lineup/');
        await tallDashboard(page);
        await afterGlide(page, () => page.selectOption('#headerLeagueSelect', FIXTURE_LEAGUE_ID));
        await page.evaluate(() => window.scrollTo(0, 0));
        await showTab(page, 'lineup');
        await page.selectOption('#headerLeagueSelect', THIRD_LEAGUE_ID);
        await showTab(page, 'setup');
        await expect(lastCardName(page)).toBeInViewport();
        // Its name is under the sticky header, not behind it.
        const [nameTop, headerBottom] = await page.evaluate((id) => [
            document.querySelector(`#leagueCards > .mls-lc-card[data-league-id="${id}"] .mls-lc-name-btn`).getBoundingClientRect().top,
            document.querySelector('.header').getBoundingClientRect().bottom,
        ], THIRD_LEAGUE_ID);
        expect(nameTop).toBeGreaterThanOrEqual(headerBottom);
        await expectClean(page, state);
    });

    test('a switch made on the Dashboard brings the new league\'s card into view; one on screen doesn\'t scroll', async ({ page }) => {
        const state = await openApp(page, '/lineup/');
        await tallDashboard(page);
        await afterGlide(page, () => page.selectOption('#headerLeagueSelect', FIXTURE_LEAGUE_ID));
        await page.evaluate(() => window.scrollTo(0, 0));
        await expect(lastCardName(page)).not.toBeInViewport();
        await afterGlide(page, () => page.selectOption('#headerLeagueSelect', THIRD_LEAGUE_ID));
        await expect(lastCardName(page)).toBeInViewport();
        // A card's name tapped where it is, on screen: nothing moves. (A click from code: Playwright's would scroll first.)
        await page.evaluate((id) => document.querySelector(`#leagueCards > .mls-lc-card[data-league-id="${id}"]`).scrollIntoView(), SECOND_LEAGUE_ID);
        const y = await scrollY(page);
        await page.evaluate((id) => document.querySelector(`#leagueCards > .mls-lc-card[data-league-id="${id}"] .mls-lc-name-btn`).click(), SECOND_LEAGUE_ID);
        await expect(page.locator('#headerLeagueSelect')).toHaveValue(SECOND_LEAGUE_ID);
        await page.waitForTimeout(300);
        expect(await scrollY(page)).toBe(y);
        await expectClean(page, state);
    });
});

// Safari puts a reloaded page back before the app has drawn anything, and the app then scrolled to the top (improvements
// W7). By what's on screen, not the offset: parts above can come back a little taller, and the page moves with them.
for (const [tab, sel] of [['setup', '#leagueCards > .mls-lc-card'], ['lineup', '#optimalLineupContainer'], ['scoreboard', '#thisWeekCard [data-league-id]']]) {
    test(`reloading keeps your place on the ${tab} tab; a fresh visit starts at the top`, async ({ page }) => {
        const state = await openApp(page, '/lineup/');
        await twoLeagues(page);
        await showTab(page, tab);
        await page.waitForLoadState('networkidle');
        const spot = () => page.evaluate((s) => Math.round(document.querySelector(s)?.getBoundingClientRect().top ?? 9999), sel);
        await page.evaluate(() => window.scrollTo(0, 250));
        await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(100); // the desktop Scoreboard is short
        const before = await spot();
        await page.reload();
        await page.waitForLoadState('networkidle');
        await expect.poll(async () => Math.abs(await spot() - before)).toBeLessThanOrEqual(70);
        expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(100);
        await page.goto('/t-score/');
        await page.goto(`/lineup/#${tab}`);
        await page.waitForLoadState('networkidle');
        expect(await page.evaluate(() => window.scrollY)).toBe(0);
        await expectClean(page, state);
    });
}
