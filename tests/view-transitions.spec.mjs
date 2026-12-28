// View transitions (improvements S16, js/shared/ui/viewTransition.js). Tab switches in both apps (a league switch no
// longer has one, F22: league-switch.spec.mjs) and the League Command Center's folds and moves animate with
// document.startViewTransition; the DOM change lands a frame after the tap. What's checked here: a switch really starts a transition and ends on the right tab,
// several taps in a row end on the last one with each tap's work done once (one history entry and one announcement
// each), the tab bar's marker ends under the active tab, the cards' names come off afterwards, and with Reduce
// Motion or without the API nothing animates and the switch is immediate.
import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { openApp, preparePage, expectClean, seedMls, loadMlsRankings, transitionsDone, showTab, showTScoreTab, seedMds, MDS_TABS, TSCORE_TABS, FIXTURE_LEAGUE_ID, MOTION } from './helpers.mjs';

test.use(MOTION);

const SECOND_LEAGUE_ID = '1000000000000000002';
const fixture = (name) => JSON.parse(readFileSync(new URL(`./fixtures/sleeper/${name}`, import.meta.url), 'utf8'));

// Counts the transitions the page starts and the updates they run, by kind (data-vt when it starts).
async function countTransitions(page) {
    await page.addInitScript(() => {
        window.__vt = { starts: 0, updates: 0, kinds: [] };
        if (typeof document.startViewTransition !== 'function') return;
        const start = document.startViewTransition.bind(document);
        document.startViewTransition = (update) => {
            window.__vt.starts++;
            window.__vt.kinds.push(document.documentElement.dataset.vt);
            return start(() => { window.__vt.updates++; return update(); });
        };
    });
}
const vt = (page) => page.evaluate(() => window.__vt);

const activeTabs = (page) => page.evaluate(() => [...document.querySelectorAll('.tab-content.active')].map(t => t.id));
const activeNav = (page) => page.evaluate(() => [...document.querySelectorAll('.nav-bar .nav-btn.active')].map(b => b.dataset.target));

// Taps tab-bar buttons in one go, inside a single task, so every tap after the first lands mid-transition.
const tapTabs = (page, tabs) => page.evaluate((ids) => {
    const before = history.length;
    ids.forEach(t => document.querySelector(`.nav-bar .nav-btn[data-target="${t}"]`).click());
    return before;
}, tabs);

// The marker's middle ends by the active tab's middle (it slides there, so this waits for it): along the bottom bar,
// or down the navigation rail on wider screens (improvements S26).
async function expectMarkerUnder(page, tab) {
    await expect.poll(() => page.evaluate((t) => {
        const bar = document.querySelector('.nav-bar');
        const marker = bar.querySelector('.nav-marker');
        const m = marker.getBoundingClientRect();
        const b = bar.querySelector(`.nav-btn[data-target="${t}"]`).getBoundingClientRect();
        if (getComputedStyle(bar).flexDirection.startsWith('column')) {
            return !marker.hidden && m.height > 0 && Math.abs((m.top + m.height / 2) - (b.top + b.height / 2)) < 2;
        }
        return !marker.hidden && m.width > 0 && Math.abs((m.left + m.width / 2) - (b.left + b.width / 2)) < 2;
    }, tab)).toBe(true);
}

test.describe('Lineup Strategist', () => {
    test('a tab switch animates; rapid taps end on the last tab, each tap\'s work done once', async ({ page }) => {
        await countTransitions(page);
        const state = await openApp(page, '/lineup/');
        await seedMls(page);
        await transitionsDone(page);
        await page.evaluate(() => { window.__vt.starts = 0; window.__vt.updates = 0; window.__vt.kinds = []; });

        // One tap: the switch waits for the transition's update, then lands.
        await page.locator('.nav-bar .nav-btn[data-target="roster"]').click();
        await transitionsDone(page);
        expect(await activeTabs(page)).toEqual(['rosterTab']);
        expect(await vt(page)).toEqual({ starts: 1, updates: 1, kinds: ['tab'] });
        await expectMarkerUnder(page, 'roster');

        // Three taps before the first has drawn: each starts a transition (the earlier ones are skipped, their
        // updates still run, in order), and the page ends on the last tab tapped.
        const historyBefore = await tapTabs(page, ['lineup', 'scout', 'lineup']);
        await transitionsDone(page);
        expect(await activeTabs(page)).toEqual(['lineupTab']);
        expect(await activeNav(page)).toEqual(['lineup']);
        expect(await vt(page)).toMatchObject({ starts: 4, updates: 4 });
        // Each tap's work ran once: one history entry each, and the announcement names the last.
        expect(await page.evaluate(() => history.length)).toBe(historyBefore + 3);
        await expect(page).toHaveURL(/#lineup$/);
        await expect(page.locator('#tabChangeAnnouncer')).toHaveText('Lineup tab');
        await expect(page.locator('#optimalLineupContainer > *').first()).toBeAttached();
        await expectMarkerUnder(page, 'lineup');

        // Back runs through the same switch, animated.
        await page.goBack();
        await transitionsDone(page);
        expect(await activeTabs(page)).toEqual(['scoutTab']);
        expect((await vt(page)).starts).toBe(5);
        expect(await page.evaluate(() => document.documentElement.hasAttribute('data-vt'))).toBe(false);
        await expectClean(page, state);
    });

    test('a league switch starts no view transition, yours or Sync all\'s (improvements F22)', async ({ page }) => {
        await countTransitions(page);
        const state = await openApp(page, '/lineup/');
        await page.route(new RegExp(`sleeper\\.app/v1/league/${SECOND_LEAGUE_ID}$`), route =>
            route.fulfill({ json: { ...fixture('league.json'), league_id: SECOND_LEAGUE_ID, name: 'Second League' } }));
        await seedMls(page);
        await page.fill('#sleeperLeagueId', SECOND_LEAGUE_ID);
        await page.click('#mainSyncBtn');
        await expect(page.locator('#headerLeagueSelect option')).toHaveCount(2);
        await transitionsDone(page);

        // A switch from code (as Sync All and Optimize All make): immediate, no transition.
        const before = (await vt(page)).starts;
        const active = await page.evaluate(async (id) => {
            const m = await import('/js/mls/main.js');
            m.switchActiveLeague(id);
            return document.getElementById('headerLeagueSelect').value;
        }, FIXTURE_LEAGUE_ID);
        expect(active).toBe(FIXTURE_LEAGUE_ID);
        expect((await vt(page)).starts).toBe(before);

        // The header's arrow: no view transition either (F22: the content changes at once, the name rolls).
        await page.locator('#nextLeagueBtn').click();
        await transitionsDone(page);
        await expect(page.locator('#headerLeagueSelect')).toHaveValue(SECOND_LEAGUE_ID);
        // The header's name is a label over the drop-down (so a long name can end in "…"); it follows the switch.
        await expect(page.locator('#headerLeagueLabel')).toHaveText('Second League');
        expect((await vt(page)).starts).toBe(before);

        // The drop-down: the same.
        await page.selectOption('#headerLeagueSelect', FIXTURE_LEAGUE_ID);
        await transitionsDone(page);
        await expect(page.locator('#headerLeagueSelect')).toHaveValue(FIXTURE_LEAGUE_ID);
        await expect(page.locator('#headerLeagueLabel')).toHaveText('Fixture League');
        expect((await vt(page)).starts).toBe(before);
        await expectClean(page, state);
    });

    test('the header shows the whole league name when it fits, and ends a long one in "…"', async ({ page }) => {
        const state = await openApp(page, '/lineup/');
        await seedMls(page);
        const label = page.locator('#headerLeagueLabel');
        await expect(label).toHaveText('Fixture League');
        const fits = (l) => l.evaluate(e => e.scrollWidth <= e.clientWidth);
        expect(await fits(label)).toBe(true);
        expect(await label.evaluate(e => getComputedStyle(e).textOverflow)).toBe('ellipsis');
        // A long name: the label is cut with an ellipsis, inside the drop-down, and nothing runs past the screen.
        await page.evaluate(() => {
            const ls = JSON.parse(localStorage.getItem('mls_leagues'));
            ls[0].name = 'The Long-Named Dynasty League of Champions and Friends';
            localStorage.setItem('mls_leagues', JSON.stringify(ls));
        });
        await page.reload();
        await expect(label).toHaveText('The Long-Named Dynasty League of Champions and Friends');
        expect(await fits(label)).toBe(false);
        const box = await page.evaluate(() => {
            const r = (id) => document.getElementById(id).getBoundingClientRect();
            return { label: r('headerLeagueLabel'), select: r('headerLeagueSelect'), next: r('nextLeagueBtn'), page: document.documentElement.scrollWidth, vw: innerWidth };
        });
        expect(box.label.right).toBeLessThanOrEqual(box.select.right);
        expect(box.select.right).toBeLessThanOrEqual(box.next.left);
        expect(box.page).toBeLessThanOrEqual(box.vw);
        await expectClean(page, state);
    });

    test('a league card folds in a "cards" transition, and its name comes off afterwards', async ({ page }) => {
        await countTransitions(page);
        const state = await openApp(page, '/lineup/');
        await seedMls(page);
        await transitionsDone(page);
        const card = page.locator('#leagueCards > .mls-lc-card').first();
        const folded = await card.evaluate(c => c.classList.contains('is-collapsed'));
        const before = (await vt(page)).starts;

        // During the transition the card carries a name built from its league id.
        const nameDuring = await card.evaluate((c) => {
            c.querySelector('[data-action="toggleLeagueCard"]').click();
            return c.style.getPropertyValue('view-transition-name');
        });
        expect(nameDuring).toBe(`vt-lc-${FIXTURE_LEAGUE_ID}`);
        await transitionsDone(page);
        await expect(card).toHaveClass(folded ? /^(?!.*\bis-collapsed\b)/ : /\bis-collapsed\b/);
        const after = await vt(page);
        expect(after.starts).toBe(before + 1);
        expect(after.kinds.at(-1)).toBe('cards');
        expect(await card.evaluate(c => c.style.getPropertyValue('view-transition-name'))).toBe('');
        expect(await page.locator('#dashboardCommandCenter').evaluate(c => c.style.getPropertyValue('view-transition-name'))).toBe('');
        await expectClean(page, state);
    });

    test('with Reduce Motion nothing animates and a switch is immediate', async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await countTransitions(page);
        const state = await openApp(page, '/lineup/');
        await seedMls(page);
        // showTab's change is already there when it returns.
        const active = await page.evaluate(async () => {
            const m = await import('/js/mls/main.js');
            m.showTab('lineup');
            return document.querySelector('.tab-content.active').id;
        });
        expect(active).toBe('lineupTab');
        // A card's fold: immediate too.
        const folded = await page.evaluate(() => {
            const c = document.querySelector('#leagueCards > .mls-lc-card');
            const was = c.classList.contains('is-collapsed');
            c.querySelector('[data-action="toggleLeagueCard"]').click();
            return [was, c.classList.contains('is-collapsed')];
        });
        expect(folded[1]).toBe(!folded[0]);
        await tapTabs(page, ['roster', 'scout']);
        expect(await activeTabs(page)).toEqual(['scoutTab']);
        expect((await vt(page)).starts).toBe(0);
        expect(await page.evaluate(() => document.documentElement.hasAttribute('data-vt-busy'))).toBe(false);
        await expectClean(page, state);
    });

    test('a browser without View Transitions switches at once', async ({ page }) => {
        await page.addInitScript(() => { delete Document.prototype.startViewTransition; });
        const state = await openApp(page, '/lineup/');
        await seedMls(page);
        await tapTabs(page, ['roster', 'lineup']);
        expect(await activeTabs(page)).toEqual(['lineupTab']);
        await expectMarkerUnder(page, 'lineup');
        await expectClean(page, state);
    });
});

// Found with the owner's data (round 5): on a phone the Lineup tab was 8px wider than the screen (the Optimize / Copy /
// PNG row), so a mobile browser widened the page while it showed, and Chrome aborted every transition into it ("invalid
// state": the viewport changed size between the two pictures). With mobile emulation, each tab fits the screen and
// switching to it really animates.
for (const width of [320, 390]) test.describe(`Lineup Strategist on a ${width}px phone (mobile emulation)`, () => {
    test.use({ viewport: { width, height: 844 }, isMobile: true, hasTouch: true });
    test('every tab fits the screen, and switching to it animates instead of being skipped', async ({ page }, info) => {
        test.skip(info.project.name !== 'phone', 'one width is enough: the viewport is set here');
        await page.addInitScript(() => {
            window.__vtSkipped = [];
            const start = document.startViewTransition.bind(document);
            document.startViewTransition = (update) => {
                const t = start(update);
                const kind = document.documentElement.dataset.vt;
                t.ready.catch(e => window.__vtSkipped.push(`${kind}: ${e.message}`));
                return t;
            };
        });
        const state = await openApp(page, '/lineup/');
        await seedMls(page);
        await loadMlsRankings(page);
        for (const tab of ['roster', 'lineup', 'scout', 'lineup', 'setup']) {
            await page.locator(`.nav-bar .nav-btn[data-target="${tab}"]`).tap();
            await transitionsDone(page);
            await expect(page.locator(`#${tab}Tab`)).toHaveClass(/\bactive\b/);
            const widths = await page.evaluate(() => ({ page: document.documentElement.scrollWidth, screen: document.documentElement.clientWidth }));
            expect(widths.page, `${tab} tab is wider than the screen`).toBeLessThanOrEqual(widths.screen);
        }
        // The tabs that aren't in the tab bar.
        for (const tab of ['scoreboard', 'settings', 'guide']) {
            await showTab(page, tab);
            const widths = await page.evaluate(() => ({ page: document.documentElement.scrollWidth, screen: document.documentElement.clientWidth }));
            expect(widths.page, `${tab} tab is wider than the screen`).toBeLessThanOrEqual(widths.screen);
        }
        expect(await page.evaluate(() => window.__vtSkipped)).toEqual([]);
        await expectClean(page, state);
    });
});

test.describe('Draft Strategist', () => {
    test('tab switches animate and rapid taps end on the last tab', async ({ page }) => {
        await countTransitions(page);
        const state = await openApp(page, '/');
        // The Dashboard (Setup) is the first tab in the bar since improvements S26, so the marker starts there.
        await expectMarkerUnder(page, 'setup');
        const historyBefore = await tapTabs(page, ['tracker', 'team', 'board']);
        await transitionsDone(page);
        expect(await activeTabs(page)).toEqual(['boardTab']);
        expect(await activeNav(page)).toEqual(['board']);
        expect(await vt(page)).toMatchObject({ starts: 3, updates: 3 });
        expect(await page.evaluate(() => history.length)).toBe(historyBefore + 3);
        await expectMarkerUnder(page, 'board');
        await expectClean(page, state);
    });

    test('with Reduce Motion nothing animates', async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await countTransitions(page);
        const state = await openApp(page, '/');
        await tapTabs(page, ['team', 'tracker']);
        expect(await activeTabs(page)).toEqual(['trackerTab']);
        expect((await vt(page)).starts).toBe(0);
        await expectClean(page, state);
    });
});

// Going between the three pages (improvements S18): `@view-transition { navigation: auto; }` in css/base.css, inside
// no-preference. Each page records its own `pagereveal` event (an init script; the log lives in sessionStorage, which
// survives the page changes): `event.viewTransition` is set when the browser animates the change, null otherwise.
const recordReveals = (page) => page.addInitScript(() => {
    addEventListener('pagereveal', (e) => {
        const log = JSON.parse(sessionStorage.getItem('__reveals') || '[]');
        log.push({ path: location.pathname, vt: !!e.viewTransition, anim: '', label: (document.getElementById('headerLeagueLabel') || document.getElementById('draftProfileLabel'))?.textContent ?? null });
        sessionStorage.setItem('__reveals', JSON.stringify(log));
        // Once the transition is running: the animation the new page's picture got (css/base.css, "soft + rise").
        e.viewTransition?.ready.then(() => {
            log[log.length - 1].anim = getComputedStyle(document.documentElement, '::view-transition-new(root)').animationName;
            sessionStorage.setItem('__reveals', JSON.stringify(log));
        }).catch(() => {});
    });
});
const reveals = (page) => page.evaluate(() => JSON.parse(sessionStorage.getItem('__reveals') || '[]'));

async function walkPages(page) {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await page.locator('a[href="./lineup/"]').first().evaluate(a => a.click());
    await page.waitForURL('**/lineup/');
    await page.waitForLoadState('networkidle');
    await page.locator('a[href="../t-score/"]').first().evaluate(a => a.click());
    await page.waitForURL('**/t-score/');
    await page.waitForLoadState('networkidle');
    await backTo(page, '/lineup/');
    await backTo(page, '/');
}
// The apps push a history entry per tab, so one Back may stay on the page: go back until the path is the one asked for.
async function backTo(page, path) {
    for (let i = 0; i < 5 && new URL(page.url()).pathname !== path; i++) {
        await page.goBack();
        await page.waitForLoadState('networkidle');
    }
    expect(new URL(page.url()).pathname).toBe(path);
}

test.describe('Between the three pages', () => {
    test('a page change is a view transition (a plain load only the first time)', async ({ page }) => {
        await preparePage(page);
        await recordReveals(page);
        await walkPages(page);
        const log = await reveals(page);
        expect(log.map(r => r.path)).toEqual(['/', '/lineup/', '/t-score/', '/lineup/', '/']);
        expect(log.map(r => r.vt)).toEqual([false, true, true, true, true]);
        expect(log.slice(1).map(r => r.anim)).toEqual(Array(4).fill('vt-fade-in-rise'));
    });

    // Chrome takes the new page's first picture at its first render. Both apps fill in the header's name and the Dashboard
    // from their startup, which used to run after that, so the fade ended on "No Leagues" / "No Drafts" and an empty
    // shell. A visit from another page loads the app render-blocking (head script in index.html, lineup/index.html).
    test('the new page\'s first picture already has its league and draft', async ({ page }) => {
        const state = await preparePage(page);
        await page.goto('/lineup/');
        await seedMls(page);
        await recordReveals(page);
        await page.goto('/');
        await page.waitForLoadState('networkidle');
        await page.locator('a[href="./lineup/"]').first().evaluate(a => a.click());
        await page.waitForURL('**/lineup/');
        await page.waitForLoadState('networkidle');
        await backTo(page, '/');
        const log = await reveals(page);
        const at = (path) => log.filter(r => r.path === path && r.vt).pop();
        expect(at('/lineup/')?.label).toBe('Fixture League');
        expect(at('/')?.label).toBe('Main Draft');
    });

    test('a direct visit still starts as before (nothing render-blocking)', async ({ page }) => {
        await preparePage(page);
        await page.goto('/lineup/');
        await page.waitForLoadState('networkidle');
        expect(await page.evaluate(() => window.__vtEarly)).toBeUndefined();
        expect(await page.locator('script[blocking="render"]').count()).toBe(0);
    });

    test('with Reduce Motion no transition starts', async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await preparePage(page);
        await recordReveals(page);
        await walkPages(page);
        const log = await reveals(page);
        expect(log).toHaveLength(5);
        expect(log.map(r => r.vt)).toEqual([false, false, false, false, false]);
    });
});

// Chrome aborts a transition when the page is wider than the screen (round 5 above), so every tab of / and /t-score/ has
// to fit a phone as well. 320px is the narrowest phone; 390px a common one.
for (const width of [320, 390]) {
    test.describe(`Pages fit a ${width}px phone (mobile emulation)`, () => {
        test.use({ viewport: { width, height: 800 }, isMobile: true, hasTouch: true });
        const fits = async (page, what) => {
            const w = await page.evaluate(() => ({ page: document.documentElement.scrollWidth, screen: document.documentElement.clientWidth }));
            // The widest things, so a failure says what pushed the page out.
            const wide = w.page <= w.screen ? [] : await page.evaluate(() => {
                const edge = document.documentElement.clientWidth;
                return [...document.querySelectorAll('body *')].filter(e => e.offsetParent && getComputedStyle(e).position !== 'fixed' && e.getBoundingClientRect().right > edge + 0.5)
                    .slice(0, 5).map(e => `${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}.${String(e.className).slice(0, 30)} right=${Math.round(e.getBoundingClientRect().right)}`);
            });
            expect(w.page, `${what} is wider than the screen: ${wide.join(', ')}`).toBeLessThanOrEqual(w.screen);
        };
        test('Draft Strategist: every tab', async ({ page, browserName }, info) => {
            test.skip(info.project.name !== 'phone', 'the viewport is set here; one project is enough');
            // In the site's own font on WebKit: its stand-in on Linux is wider than anything an iPhone draws (W7).
            const beforeGoto = browserName === 'webkit' ? (p) => p.route(/\/fonts\//, (r) => r.continue()) : undefined;
            const state = await openApp(page, '/', { beforeGoto });
            await seedMds(page); // rankings and a few picks, so the tabs hold players
            for (const tab of MDS_TABS) { await showTab(page, tab); await fits(page, `${tab} tab`); }
            await expectClean(page, state);
        });
        test('T-Score: every tab', async ({ page }, info) => {
            test.skip(info.project.name !== 'phone', 'the viewport is set here; one project is enough');
            const state = await openApp(page, '/t-score/');
            for (const tab of TSCORE_TABS) { await showTScoreTab(page, tab); await fits(page, `${tab} tab`); }
            await expectClean(page, state);
        });
    });
}
