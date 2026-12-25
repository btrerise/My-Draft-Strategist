// "You're on the clock" (improvements N4): alerts during Live Sync while you're elsewhere, the checks that go on while the
// page is hidden, and the switch in Settings and on the Tracker. The rules are tests/unit/clockAlertRules.test.mjs.
// Notifications and the service worker are stubbed. The hidden checks run in a real worker, which Playwright's clock
// doesn't hold, so those tests wait a few real seconds.
import { test, expect } from '@playwright/test';
import { FIXED_NOW, openApp, expectClean, showTab } from './helpers.mjs';

const DRAFT_ID = '1100000000000000002';
const NAMES = ['Ace Adams', 'Bo Baker', 'Cy Cole', 'Di Dunn', 'Ed Ellis', 'Flo Ford', 'Gus Gray', 'Hal Hart', 'Ike Irwin', 'Jo James', 'Kit King', 'Lou Lane'];
const PLAYERS = NAMES.map((name, i) => ({ id: i + 1, sleeperId: `r${i + 1}`, rank: i + 1, name, posGroup: 'WR', posDisplay: 'WR', tier: '1', team: 'KC', bye: '-', adp: '-', isRookie: false, injury: null }));
const ORDER = { 900011: 1, 900012: 2, 900013: 3, 900001: 4 }; // you're slot 4 of 4: picks 1.04, 2.01, 3.04

/** The draft open with Live Sync off. `made`: how many picks are in; change it, or `draft`, as the test goes. */
async function open(page, { made = 0, settings = null, permission = 'granted', timer = 60, over = {} } = {}) {
    const sleeper = { made, asked: 0, draft: { draft_id: DRAFT_ID, league_id: null, status: 'drafting', type: 'snake', season: '2026', settings: { teams: 4, rounds: 3, pick_timer: timer }, draft_order: ORDER, metadata: { name: 'Mock Night' }, ...over } };
    const picks = () => PLAYERS.slice(0, sleeper.made).map((p, i) => {
        const round = Math.floor(i / 4) + 1, slot = round % 2 ? i % 4 + 1 : 4 - i % 4;
        return { pick_no: i + 1, round, draft_slot: slot, player_id: p.sleeperId, picked_by: Object.keys(ORDER).find(u => ORDER[u] === slot),
            metadata: { first_name: p.name.split(' ')[0], last_name: p.name.split(' ')[1], position: 'WR', team: 'KC' } };
    });
    const state = await openApp(page, '/', { beforeGoto: async (p) => {
        await p.route(new RegExp(`api\\.sleeper\\.app/v1/draft/${DRAFT_ID}(/picks)?$`), async (route) => {
            const isPicks = route.request().url().endsWith('/picks');
            if (isPicks) sleeper.asked++;
            await route.fulfill({ contentType: 'application/json', body: JSON.stringify(isPicks ? picks() : sleeper.draft) }).catch(() => {});
        });
        await p.addInitScript(([players, id, settings, permission]) => {
            window.__notes = []; window.__asked = 0; window.__hidden = false; window.__focused = true;
            Object.defineProperty(document, 'hidden', { configurable: true, get: () => window.__hidden });
            Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (window.__hidden ? 'hidden' : 'visible') });
            document.hasFocus = () => !window.__hidden && window.__focused;
            class FakeNotification {}
            FakeNotification.permission = permission;
            FakeNotification.requestPermission = async () => { window.__asked++; return (FakeNotification.permission = 'granted'); };
            window.Notification = FakeNotification;
            const reg = {
                showNotification: async (title, options) => { window.__notes.push({ title, ...options, open: true }); },
                getNotifications: async ({ tag }) => window.__notes.filter(n => n.open && n.tag === tag).map(n => ({ close() { n.open = false; } })),
            };
            Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: { ready: Promise.resolve(reg), register: async () => reg, addEventListener() {} } });
            if (sessionStorage.getItem('test_seeded')) return;
            sessionStorage.setItem('test_seeded', '1');
            const draft = { draftId: id, leagueId: null, season: '2026', name: 'Mock Night', username: 'mds_test', rookie: false, startup: false, complete: false,
                settings: { teams: 4, rounds: 3, type: 'snake', is3RR: false }, limits: { QB: 1, RB: 1, WR: 1, TE: 0, FLEX: 0, SFLEX: 0, BENCH: 0, TOTAL: 3 },
                mySlot: 4, tradedPicks: {}, draftSlotNames: {}, draftedPlayers: [], myTeam: [], queue: [2, 10], totalPicks: 0, rawDraftPicks: [] };
            const set = { mds_players: JSON.stringify(players), mds_drafts: JSON.stringify([draft]), mds_active_draft_id: id, mds_username: 'mds_test', mds_draftId: id };
            if (settings) set.mds_clock_alerts = JSON.stringify(settings);
            for (const [k, v] of Object.entries(set)) localStorage.setItem(k, v);
        }, [PLAYERS, DRAFT_ID, settings, permission]);
    } });
    await page.clock.setSystemTime(FIXED_NOW); // the helpers' clock stands still; this one runs
    return { state, sleeper };
}
const setLive = (page, on) => page.evaluate((checked) => {
    const el = document.getElementById('trackerSyncToggle');
    el.checked = checked;
    el.dispatchEvent(new Event('change', { bubbles: true }));
}, on);
/** 'here', 'hidden' (another tab) or 'behind' (in view, another window in front). */
const go = (page, where) => page.evaluate((w) => {
    const was = window.__hidden;
    window.__hidden = w === 'hidden';
    window.__focused = w === 'here';
    if (was !== window.__hidden) document.dispatchEvent(new Event('visibilitychange'));
    window.dispatchEvent(new Event(window.__focused ? 'focus' : 'blur'));
}, where);
/** Moves the page's clock on, without running its timers. */
const later = (page, ms) => page.evaluate((by) => { const now = Date.now; Date.now = () => now() + by; }, ms);
const notes = (page) => page.evaluate(() => window.__notes.map(n => n.title));
const card = (page) => page.locator('#notifyPageAlert');
const live = async (page, sleeper) => { await setLive(page, true); await expect.poll(() => sleeper.asked).toBeGreaterThan(0); await expect(page.locator('#headerSyncBtn')).toHaveClass(/is-live/); };
const ON = { on: true, ahead: 2 };

test.describe('On-the-clock alerts (improvements N4)', () => {
    test('while the page is hidden: 2 picks before yours, then at yours, once each, and gone once you pick', async ({ page }) => {
        const { state, sleeper } = await open(page, { settings: ON });
        await live(page, sleeper);
        const title = await page.title();
        await go(page, 'hidden');
        await page.waitForTimeout(4000);
        expect(await notes(page), '3 picks away').toEqual([]);

        sleeper.made = 1;
        await expect.poll(() => page.title(), { timeout: 10000 }).toMatch(/^\(1\) /);
        expect(await notes(page)).toEqual(['2 picks until yours (1.04)']);
        sleeper.draft.last_picked = await page.evaluate(() => Date.now());
        const since = sleeper.asked;
        await expect.poll(() => sleeper.asked, { timeout: 10000 }).toBeGreaterThan(since + 1);
        expect(await notes(page), 'not again at the next checks').toHaveLength(1);

        sleeper.made = 3;
        await expect.poll(() => notes(page), { timeout: 10000 }).toEqual(['2 picks until yours (1.04)', "You're on the clock (1.04)"]);
        const note = await page.evaluate(() => window.__notes.at(-1));
        expect(note).toMatchObject({ tag: 'mds-on-the-clock', data: { url: '/' } });
        expect(note.body).toMatch(/^Mock Night: about \d0 seconds left\nTop of your queue: Jo James$/); // Bo Baker is taken
        await expect(card(page)).toContainText("You're on the clock (1.04)");

        // Your own pick, made on your phone. 2.01 is yours too.
        sleeper.made = 4;
        await expect.poll(async () => (await notes(page)).at(-1), { timeout: 10000 }).toBe("You're on the clock (2.01)");
        sleeper.made = 5;
        await expect(card(page)).toHaveCount(0, { timeout: 10000 });
        expect(await page.evaluate(() => window.__notes.filter(n => n.open).length), 'the notification goes too').toBe(0);
        expect(await page.title()).toBe(title);
        await expectClean(page, state);
    });

    test('nothing while you are looking at the page; behind another window counts as elsewhere', async ({ page }) => {
        const { state, sleeper } = await open(page, { made: 2, settings: ON });
        await live(page, sleeper);
        await page.waitForTimeout(500);
        await expect(card(page)).toHaveCount(0);
        await go(page, 'behind');
        sleeper.made = 3;
        await expect.poll(() => notes(page), { timeout: 10000 }).toEqual(["You're on the clock (1.04)"]);
        await go(page, 'here');
        await card(page).getByRole('button', { name: 'Open the Tracker' }).click();
        await expect(page.locator('#trackerTab')).toHaveClass(/\bactive\b/);
        await go(page, 'behind');
        sleeper.made = 4;
        await expect(card(page), 'no button to the tab you are on').toContainText("You're on the clock (2.01)", { timeout: 10000 });
        await expect(card(page).getByRole('button', { name: 'Open the Tracker' })).toHaveCount(0);
        await expectClean(page, state);
    });

    test('off, a hidden page still asks Sleeper for nothing; in a slow draft it asks once a minute', async ({ page }) => {
        const { state, sleeper } = await open(page, { timer: 28800 });
        await live(page, sleeper);
        await go(page, 'hidden');
        await page.waitForTimeout(300);
        const before = sleeper.asked;
        await page.waitForTimeout(4000);
        expect(sleeper.asked, 'alerts off').toBe(before);
        await go(page, 'here');
        await expect.poll(() => sleeper.asked).toBe(before + 1);

        await page.evaluate(() => { const t = document.getElementById('clockAlertsToggle'); t.checked = true; t.dispatchEvent(new Event('change', { bubbles: true })); });
        await go(page, 'hidden');
        await page.waitForTimeout(300);
        const hidden = sleeper.asked;
        await page.waitForTimeout(4000);
        expect(sleeper.asked, 'not every 3 seconds').toBe(hidden);
        await later(page, 60000);
        await expect.poll(() => sleeper.asked, { timeout: 10000 }).toBe(hidden + 1);
        await expectClean(page, state);
    });

    test('nothing before the draft starts', async ({ page }) => {
        const { state, sleeper } = await open(page, { settings: ON, over: { status: 'pre_draft', draft_order: { ...ORDER, 900001: 1, 900011: 4 } } });
        await live(page, sleeper);
        await go(page, 'hidden');
        const since = sleeper.asked;
        await expect.poll(() => sleeper.asked, { timeout: 10000 }).toBeGreaterThan(since + 1);
        expect(await notes(page)).toEqual([]);
        await expect(card(page)).toHaveCount(0);
        await expectClean(page, state);
    });

    test('nothing while the draft is paused, and an alert within seconds of it going on', async ({ page }) => {
        const { state, sleeper } = await open(page, { settings: ON, over: { status: 'paused' }, made: 3 });
        await live(page, sleeper);
        await go(page, 'hidden');
        const since = sleeper.asked;
        await expect.poll(() => sleeper.asked, { timeout: 10000 }).toBeGreaterThan(since);
        expect(await notes(page)).toEqual([]);
        sleeper.draft.status = 'drafting';
        await later(page, 10000); // Sleeper's status is asked for every 9 seconds now, not once a minute
        await expect.poll(() => notes(page), { timeout: 10000 }).toEqual(["You're on the clock (1.04)"]);
        await expectClean(page, state);
    });

    test('a pause takes the alert down, and it comes back when the draft goes on', async ({ page }) => {
        const { state, sleeper } = await open(page, { settings: ON, made: 3 });
        await go(page, 'hidden');
        await live(page, sleeper);
        await expect(card(page)).toBeVisible({ timeout: 10000 });
        sleeper.draft.status = 'paused';
        await later(page, 60000);
        await expect(card(page)).toHaveCount(0, { timeout: 10000 });
        sleeper.draft.status = 'drafting';
        await later(page, 10000);
        await expect.poll(() => notes(page), { timeout: 10000 }).toEqual(["You're on the clock (1.04)", "You're on the clock (1.04)"]);
        await expectClean(page, state);
    });

    test('picks seen while hidden are saved when you are back, and so is the word that the draft is over', async ({ page }) => {
        const { state, sleeper } = await open(page, { settings: ON, made: 6 });
        await live(page, sleeper);
        const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('mds_drafts'))[0].rawDraftPicks.length);
        await expect.poll(saved).toBe(6);
        await go(page, 'hidden');
        sleeper.made = 12;
        await expect(page.locator('#headerSyncBtn')).not.toHaveClass(/is-live/, { timeout: 10000 });
        expect(await saved(), 'another tab may have changed the saved drafts').toBe(6);
        await expect(page.locator('#mds-toast.show')).toHaveCount(0);
        await go(page, 'here');
        await expect(page.locator('#mds-toast.show')).toContainText('Draft complete. Live Sync is off.');
        expect(await saved()).toBe(12);
        await expectClean(page, state);
    });

    test('"Alert me" on the Tracker turns on alerts and Live Sync, and a second tap only the alerts off; phones don\'t have it', async ({ page, hasTouch }) => {
        const { state } = await open(page, { permission: 'default' });
        await showTab(page, 'tracker');
        const button = page.locator('#alertMe');
        await expect(page.locator('#nextPicks')).toBeVisible();
        if (hasTouch) { await expect(button).toBeHidden(); return; }
        await expect(button).toHaveText('Alert me');
        await button.click();
        await expect(button).toHaveText('Alerts on');
        await expect(button).toHaveAttribute('aria-pressed', 'true');
        expect(await page.evaluate(() => window.__asked), 'asked from the tap').toBe(1);
        await expect(page.locator('#headerSyncBtn')).toHaveClass(/is-live/);
        await expect(page.locator('#mds-toast')).toContainText('Alerts and Live Sync are on.');
        await button.click();
        await expect(button).toHaveText('Alert me');
        await expect(page.locator('#headerSyncBtn')).toHaveClass(/is-live/);
        await expectClean(page, state);
    });

    test('Settings: off at first, says what it is watching, keeps your choice, and sends a test', async ({ page }) => {
        const { state, sleeper } = await open(page, { permission: 'default' });
        await showTab(page, 'settings');
        const options = page.locator('#clockAlertsOptions');
        await expect(page.locator('#clockAlertsToggle')).not.toBeChecked();
        await expect(options).toBeHidden();
        await page.locator('#clockAlertsToggle').check();
        await expect(options).toBeVisible();
        await expect(page.locator('#clockAlertsNow')).toHaveText('Turn on Live Sync when Mock Night starts. Alerts need it.');
        await expect(page.locator('#clockAlertsStatus')).toBeHidden();
        await page.locator('#clockAlertsAhead').selectOption('3');
        await live(page, sleeper);
        await expect(page.locator('#clockAlertsNow')).toHaveText('Watching Mock Night. Your next pick is 1.04, in 3 picks.');

        await page.getByRole('button', { name: 'Send a test alert' }).click();
        await expect(card(page)).toContainText("Test: you're on the clock (2.07)", { timeout: 8000 });
        await showTab(page, 'tracker');
        await card(page).getByRole('button', { name: 'Alert settings' }).click();
        await expect(page.locator('#settingsTab')).toHaveClass(/\bactive\b/);

        await page.reload();
        await showTab(page, 'settings');
        await expect(page.locator('#clockAlertsToggle')).toBeChecked();
        await expect(page.locator('#clockAlertsAhead')).toHaveValue('3');
        await expectClean(page, state);
    });

    test('with notifications blocked, Settings says so and the card is the alert; a draft kept by hand has none', async ({ page }) => {
        const { state, sleeper } = await open(page, { made: 1, settings: ON, permission: 'denied' });
        await showTab(page, 'settings');
        await expect(page.locator('#clockAlertsStatus')).toContainText('Notifications are blocked');
        await live(page, sleeper);
        await go(page, 'hidden');
        sleeper.made = 3;
        await expect(card(page)).toContainText("You're on the clock (1.04)", { timeout: 10000 });
        expect(await notes(page)).toEqual([]);
        expect(await page.title()).toContain('(1)');
        await go(page, 'here');
        await setLive(page, false);
        await showTab(page, 'setup');
        await page.getByRole('button', { name: 'Create Manual Draft' }).click();
        await showTab(page, 'settings');
        await expect(page.locator('#clockAlertsNow')).toContainText("track by hand don't have them");
        await expectClean(page, state);
    });
});
