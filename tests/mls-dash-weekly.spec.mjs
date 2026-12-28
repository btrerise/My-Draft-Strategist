// Weekly rankings on the Dashboard (improvements S80, js/mls/rankings/dashWeekly.js): the row under Sync All (none yet, one
// set, several), and an upload from it: updating a set or saving the new week's, for the leagues on it, whichever league
// is active. The clock is FIXED_NOW, Tue Sep 15 2026 9 AM Phoenix, a new rankings week.
import { test, expect } from '@playwright/test';
import { openApp, expectClean, showTab, seedMls, FIXED_NOW, RANKINGS_CSV } from './helpers.mjs';

const DAY = 24 * 60 * 60 * 1000;
const NOW = FIXED_NOW.getTime();
const rows = (page) => page.locator('#dashWeekly .mls-weekly-row');
const upload = (page, i = 0) => rows(page).nth(i).getByRole('button', { name: /^Upload/ });
const overlay = (page) => page.locator('#rankingsPreviewOverlay');
const confirm = (page) => page.locator('#rankingsPreviewConfirmBtn');
const toast = (page) => page.locator('.mds-toast .toast-message');

// Four leagues: Fixture League (active) and three copies. sets: [{ id, name, daysAgo, leagues: [indexes] }]
async function setUp(page, sets) {
    const state = await openApp(page, '/lineup/');
    await seedMls(page);
    await page.evaluate(async ({ sets, NOW, DAY }) => {
        const { State } = await import('/js/mls/state.js');
        const { renderLeagueCards } = await import('/js/mls/render/leagueCards.js');
        const { saveRankingSets } = await import('/js/mls/save.js');
        const base = State.leagues[0];
        for (const n of [2, 3, 4]) State.leagues.push({ ...structuredClone(base), leagueId: `90000000000000000${n}`, name: `League ${n}` });
        State.rankingSets.weekly = sets.map(s => ({ id: s.id, name: s.name, createdAt: 1, updatedAt: NOW - s.daysAgo * DAY,
            data: [{ name: 'Josh Allen', cleanName: 'joshallen', rank: 1 }] }));
        State.leagues.forEach((l, i) => { l.weeklyRankingSetId = (sets.find(s => s.leagues.includes(i)) || {}).id || null; });
        saveRankingSets('weekly', undefined, ['leagues']);
        renderLeagueCards();
    }, { sets, NOW, DAY });
    await showTab(page, 'setup');
    return state;
}

async function pickFile(page, button, body = RANKINGS_CSV) {
    const chooser = page.waitForEvent('filechooser');
    await button.click();
    await (await chooser).setFiles({ name: 'rankings.csv', mimeType: 'text/csv', buffer: Buffer.from(body) });
}

// What was saved, not only what's in memory: { sets: [[name, players]], leagues: [set name or null] }.
const saved = (page) => page.evaluate(() => {
    const sets = JSON.parse(localStorage.getItem('mls_ranking_sets_weekly'));
    return {
        sets: sets.map(s => [s.name, s.data.length]),
        leagues: JSON.parse(localStorage.getItem('mls_leagues')).map(l => (sets.find(s => s.id === l.weeklyRankingSetId) || { name: null }).name),
    };
});

test('none yet: one upload covers every league', async ({ page }) => {
    const state = await setUp(page, []);
    await expect(rows(page)).toHaveCount(1);
    await expect(rows(page)).toContainText('None yet.');
    await pickFile(page, upload(page));
    await expect(overlay(page)).toContainText('24 players parsed');
    await expect(page.locator('input[name="dashSaveAs"]')).toHaveCount(0);
    await expect(page.locator('#dashLeagueCount')).toHaveText('all 4');
    await page.fill('#dashNewSetName', 'Week 2');
    await confirm(page).click();
    await expect(overlay(page)).toBeHidden();
    await expect(toast(page)).toContainText('"Week 2" saved for 4 leagues.');
    await expect(rows(page)).toContainText('Week 2 rankings');
    await expect(rows(page)).toContainText(/4 leagues · (Updated )?today/);
    expect(await saved(page)).toEqual({ sets: [['Week 2', 24]], leagues: ['Week 2', 'Week 2', 'Week 2', 'Week 2'] });
    await expectClean(page, state);
});

test('a new week: a new set is picked and named, and the leagues on the old one move to it', async ({ page }) => {
    const state = await setUp(page, [{ id: 'a', name: 'Week 1', daysAgo: 5, leagues: [0, 1, 2] }]);
    await expect(rows(page)).toContainText(/3 of 4 leagues · (Updated )?5 days ago/);
    await pickFile(page, upload(page));
    await expect(page.getByRole('radio', { name: /Save as a new set/ })).toBeChecked();
    await expect(page.locator('#dashNewSetName')).toHaveValue('Week 2');
    await expect(page.locator('#dashLeagueCount')).toHaveText('3 of 4');
    await expect(confirm(page)).toHaveText('Save set');
    // The leagues can be changed: here League 4 joins and League 2 stays behind.
    await page.locator('.mls-save-leagues > summary').click();
    await page.getByRole('checkbox', { name: /League 4/ }).check();
    await page.getByRole('checkbox', { name: /League 2/ }).uncheck();
    await expect(page.locator('#dashLeagueCount')).toHaveText('3 of 4');
    await confirm(page).click();
    await expect(overlay(page)).toBeHidden();
    expect(await saved(page)).toEqual({ sets: [['Week 1', 1], ['Week 2', 24]], leagues: ['Week 2', 'Week 1', 'Week 2', 'Week 2'] });
    await expectClean(page, state);
});

test('the same week: the set is updated for its leagues', async ({ page }) => {
    const state = await setUp(page, [{ id: 'a', name: 'Week 2', daysAgo: 0, leagues: [0, 1, 2, 3] }]);
    await pickFile(page, upload(page));
    await expect(page.getByRole('radio', { name: /Update "Week 2"/ })).toBeChecked();
    await expect(page.locator('#dashNewSetName')).toBeHidden();
    await expect(confirm(page)).toHaveText('Replace set');
    await confirm(page).click();
    await expect(toast(page)).toContainText('"Week 2" saved for 4 leagues.');
    expect(await saved(page)).toEqual({ sets: [['Week 2', 24]], leagues: ['Week 2', 'Week 2', 'Week 2', 'Week 2'] });
    await expectClean(page, state);
});

test("several sets: each row updates its own, not the active league's", async ({ page }) => {
    const state = await setUp(page, [{ id: 'p', name: 'PPR', daysAgo: 0, leagues: [0, 1, 2] }, { id: 'h', name: 'Half PPR', daysAgo: 8, leagues: [3] }]);
    await expect(rows(page)).toHaveCount(2);
    await expect(rows(page).nth(1).locator('.freshness-stale')).toHaveText('Updated 8 days ago');
    // Only the league with old rankings has a Rankings chip.
    await expect(page.locator('#leagueCards .mls-lc-chip', { hasText: 'Rankings' })).toHaveCount(1);
    await pickFile(page, upload(page, 1));
    await expect(page.getByRole('radio', { name: /Update "Half PPR"/ })).toBeChecked();
    await confirm(page).click();
    await expect(overlay(page)).toBeHidden();
    expect(await saved(page)).toEqual({ sets: [['PPR', 1], ['Half PPR', 24]], leagues: ['PPR', 'PPR', 'PPR', 'Half PPR'] });
    // The active league (on PPR) keeps its rankings, and gets no "What changed" card for a set it doesn't use.
    expect(await page.evaluate(async () => (await import('/js/mls/state.js')).State.weeklyRankings.length)).not.toBe(24);
    await expect(page.locator('#weeklyRankingsChange .mls-change-card')).toHaveCount(0);
    await expect(page.locator('#leagueCards .mls-lc-chip', { hasText: 'Rankings' })).toHaveCount(0);
    await expectClean(page, state);
});

test('no leagues checked: nothing to save; Cancel changes nothing, and the same file can be picked again', async ({ page }) => {
    const state = await setUp(page, [{ id: 'a', name: 'Week 1', daysAgo: 5, leagues: [0] }]);
    const before = await saved(page);
    await pickFile(page, upload(page));
    await page.locator('.mls-save-leagues > summary').click();
    await page.getByRole('checkbox', { name: /Fixture League/ }).uncheck();
    await expect(confirm(page)).toBeDisabled();
    await page.getByRole('button', { name: 'Select all' }).click();
    await expect(page.locator('#dashLeagueCount')).toHaveText('all 4');
    await expect(confirm(page)).toBeEnabled();
    await overlay(page).getByRole('button', { name: 'Cancel' }).click();
    await expect(overlay(page)).toBeHidden();
    expect(await saved(page)).toEqual(before);
    await pickFile(page, upload(page));
    await expect(overlay(page)).toBeVisible();
    await expectClean(page, state);
});

test("a file that isn't rankings: an error, and nothing changes", async ({ page }) => {
    await setUp(page, [{ id: 'a', name: 'Week 2', daysAgo: 0, leagues: [0] }]);
    const before = await saved(page);
    await pickFile(page, upload(page), 'Rank,Pos,Team\n1,WR,CIN\n2,RB,ATL\n');
    await expect(page.locator('.mds-toast.toast-error')).toBeVisible();
    await expect(overlay(page)).toBeHidden();
    expect(await saved(page)).toEqual(before);
    await expect(page.locator('#dashWeeklyFileInput')).toBeEnabled();
});

test("the Lineup tab's upload keeps its own destination line and league list", async ({ page }) => {
    const state = await setUp(page, [{ id: 'a', name: 'Week 2', daysAgo: 0, leagues: [0] }]);
    await pickFile(page, upload(page));
    await overlay(page).getByRole('button', { name: 'Cancel' }).click();
    await page.setInputFiles('#weeklyFileInput', { name: 'rankings.csv', mimeType: 'text/csv', buffer: Buffer.from(RANKINGS_CSV) });
    await expect(overlay(page)).toBeVisible();
    await expect(page.locator('#rankingsPreviewDash')).toBeHidden();
    await expect(page.locator('#rankingsPreviewTarget')).toBeVisible();
    await expect(page.locator('#rankingsPreviewLeagues')).toBeVisible();
    await expectClean(page, state);
});

test("after saving: the message's Sync all runs it; with only manual leagues it's Optimize all", async ({ page }) => {
    const state = await setUp(page, [{ id: 'a', name: 'Week 2', daysAgo: 0, leagues: [0, 1, 2, 3] }]);
    await page.evaluate(() => { window.taps = []; for (const id of ['syncAllBtn', 'optimizeAllBtn']) document.getElementById(id).click = () => window.taps.push(id); });
    const action = page.locator('.toast-action-btn');
    await pickFile(page, upload(page));
    await confirm(page).click();
    await expect(action).toHaveText('Sync and optimize');
    await action.click();
    await page.evaluate(async () => { (await import('/js/mls/state.js')).State.leagues.forEach((l, i) => { l.leagueId = `manual_${i}`; }); });
    await pickFile(page, upload(page));
    await confirm(page).click();
    await expect(action).toHaveText('Optimize only');
    await action.click();
    expect(await page.evaluate(() => window.taps)).toEqual(['syncAllBtn', 'optimizeAllBtn']);
    await expectClean(page, state);
});

test('a new week: Sunday\'s rankings turn amber on the row, the cards and the Lineup tab', async ({ page }) => {
    const state = await setUp(page, [{ id: 'a', name: 'PPR', daysAgo: 2, leagues: [0, 1, 2, 3] }]);
    await expect(rows(page).locator('.freshness-stale')).toHaveText('Updated 2 days ago');
    await expect(page.locator('#leagueCards .mls-lc-chip.is-warn', { hasText: 'Rankings' })).toHaveCount(4);
    await page.reload();
    await showTab(page, 'lineup');
    await expect(page.locator('#weeklyHeaderFreshness')).toHaveClass(/freshness-stale/);
    await expectClean(page, state);
});

test('a file dropped on a line goes to that set; between lines it says where to drop it', async ({ page }) => {
    const state = await setUp(page, [{ id: 'p', name: 'PPR', daysAgo: 0, leagues: [0, 1, 2] }, { id: 'h', name: 'Half PPR', daysAgo: 8, leagues: [3] }]);
    const drop = (sel) => page.evaluate(([sel, csv]) => {
        const data = new DataTransfer();
        data.items.add(new File([csv], 'rankings.csv', { type: 'text/csv' }));
        document.querySelector(sel).dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: data }));
    }, [sel, RANKINGS_CSV]);
    await drop('#dashWeekly');
    await expect(toast(page)).toHaveText("Drop the file on the line of the set it's for.");
    await drop('#dashWeekly .mls-weekly-row:nth-child(2) .mls-weekly-name');
    await expect(page.getByRole('radio', { name: /Update "Half PPR"/ })).toBeChecked();
    await expectClean(page, state);
});

test('league choices survive switching between Update and a new set', async ({ page }) => {
    const state = await setUp(page, [{ id: 'a', name: 'Week 1', daysAgo: 5, leagues: [0, 1, 2] }]);
    await pickFile(page, upload(page));
    await page.locator('.mls-save-leagues > summary').click();
    await page.getByRole('checkbox', { name: /League 2/ }).uncheck();
    await page.getByRole('checkbox', { name: /League 4/ }).check();
    await page.getByRole('radio', { name: /Update "Week 1"/ }).check();
    await page.getByRole('radio', { name: /Save as a new set/ }).check();
    await expect(page.getByRole('checkbox', { name: /League 2/ })).not.toBeChecked();
    await expect(page.getByRole('checkbox', { name: /League 4/ })).toBeChecked();
    await expectClean(page, state);
});

test('saved during Sync all: it waits for the run to end, and Cancel still works', async ({ page }) => {
    const state = await setUp(page, [{ id: 'a', name: 'PPR', daysAgo: 0, leagues: [0, 1, 2, 3] }]);
    const running = (on) => page.evaluate((v) => { document.getElementById('syncAllBtn').disabled = v; }, on);
    await pickFile(page, upload(page));
    await running(true);
    await confirm(page).click();
    await expect(confirm(page)).toHaveText('Waiting for your leagues…');
    await expect(confirm(page)).toBeDisabled();
    expect((await saved(page)).sets).toEqual([['PPR', 1]]);
    await page.locator('#rankingsPreviewOverlay').getByRole('button', { name: 'Cancel' }).click();
    await expect(overlay(page)).toBeHidden();
    await pickFile(page, upload(page));
    await confirm(page).click();
    await running(false);
    await expect(toast(page)).toContainText('"PPR" saved for 4 leagues.');
    expect((await saved(page)).sets).toEqual([['PPR', 24]]);
    await expectClean(page, state);
});

test("another set's upload leaves the open league's \"What changed\" card alone", async ({ page }) => {
    const state = await setUp(page, [{ id: 'p', name: 'PPR', daysAgo: 0, leagues: [0, 1] }, { id: 'h', name: 'Half PPR', daysAgo: 0, leagues: [2, 3] }]);
    const card = page.locator('#weeklyRankingsChange');
    await pickFile(page, upload(page, 0));
    await confirm(page).click();
    await expect(card).toContainText('PPR');
    const before = await card.innerHTML();
    await pickFile(page, upload(page, 1));
    await confirm(page).click();
    await expect(toast(page).last()).toContainText('"Half PPR" saved for 2 leagues.');
    expect(await card.innerHTML()).toBe(before);
    await expect(card).not.toHaveAttribute('hidden');
    await expectClean(page, state);
});

test("the Lineup tab's age is judged again once the week is known", async ({ page }) => {
    const state = await setUp(page, [{ id: 'a', name: 'Week 2', daysAgo: 1, leagues: [0, 1, 2, 3] }]);
    const header = page.locator('#weeklyHeaderFreshness');
    await page.evaluate(async () => {
        const { State, refreshCurrentNflWeek } = await import('/js/mls/state.js');
        const { hydrateRankingsForLeague } = await import('/js/mls/leagues/sync.js');
        const { updateRankingsMetaDisplay } = await import('/js/mls/rankings/engine.js');
        State.currentNflWeek = null;
        hydrateRankingsForLeague(State.leagues[0]);
        updateRankingsMetaDisplay();
        window.wasStale = document.getElementById('weeklyHeaderFreshness').classList.contains('freshness-stale');
        await refreshCurrentNflWeek({ week: 2, season: '2026', season_type: 'regular' });
    });
    expect(await page.evaluate(() => window.wasStale)).toBe(true);
    await expect(header).not.toHaveClass(/freshness-stale/);
    await expectClean(page, state);
});
