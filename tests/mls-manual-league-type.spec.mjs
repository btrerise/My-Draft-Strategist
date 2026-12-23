// League type for manual leagues (improvements S58): Redraft (the default), Keeper or Dynasty, chosen on the Setup tab.
// Keeper and Dynasty give the In-Season slot beside the ROS one; Redraft hides it but keeps the assignment.
// Sleeper leagues have no control (their type comes from Sleeper).
import { test, expect } from '@playwright/test';
import { openApp, expectClean, showTab, seedMls, callApp, FIXTURE_LEAGUE_ID, RANKINGS_CSV } from './helpers.mjs';

const stored = (page, prefix) => page.evaluate((p) => JSON.parse(localStorage.getItem('mls_leagues') || '[]')
    .find(l => l.leagueId.startsWith(p)), prefix);

async function makeManual(page, name) {
    await page.fill('#newLeagueName', name);
    await page.getByRole('button', { name: 'Create Manual' }).click();
    await expect(page.locator('#headerLeagueSelect option:checked')).toHaveText(name);
}

async function pickType(page, value) {
    await showTab(page, 'setup');
    await page.locator('#leagueTypeSelect').selectOption(value);
}

async function openRosCard(page) {
    await showTab(page, 'roster');
    const toggle = page.locator('#rosRankingsCard .rankings-card-toggle');
    if (await toggle.getAttribute('aria-expanded') !== 'true') await toggle.click();
    await expect(page.locator('#rosRankingSetSelect')).toBeVisible();
}

test('a manual league can be Redraft, Keeper or Dynasty, and the second ranking slot follows', async ({ page }) => {
    const state = await openApp(page, '/lineup/');
    await seedMls(page);
    await makeManual(page, 'Hand League');

    // Unset counts as redraft: one slot, the choice reads Redraft, nothing stored.
    await showTab(page, 'setup');
    await expect(page.locator('#leagueTypeWrap')).toBeVisible();
    await expect(page.locator('#leagueTypeSelect')).toHaveValue('redraft');
    await expect(page.locator('#leagueStyleWrap')).toBeHidden();
    expect((await stored(page, 'manual_')).leagueType).toBeUndefined();
    await openRosCard(page);
    await expect(page.locator('#seasonRankingsRow')).toBeHidden();

    // Dynasty: the In-Season slot and the Competing switch's wording, stored on the league.
    await pickType(page, 'dynasty');
    expect((await stored(page, 'manual_')).leagueType).toBe('dynasty');
    await expect(page.locator('#leagueStyleWrap')).toBeHidden();
    await openRosCard(page);
    await expect(page.locator('#seasonRankingsRow')).toBeVisible();
    await expect(page.locator('#rosRankingsTitle')).toHaveText('Dynasty & In-Season Rankings');
    await expect(page.locator('#rosUploadTarget [data-action="setRosUploadSlot"]')).toHaveText(['Dynasty', 'In-Season']);

    // Assign an In-Season set, go back to Redraft: slot hidden, assignment kept; Dynasty again restores it.
    await page.locator('#rosRankingSetSelect').selectOption('__new__');
    await page.fill('#rosNewSetName', 'Own set');
    await page.setInputFiles('#rosFileInput', { name: 'rankings.csv', mimeType: 'text/csv', buffer: Buffer.from(RANKINGS_CSV) });
    await expect(page.locator('#rankingsPreviewOverlay')).toBeVisible(); // parsed and shown before it's confirmed
    await callApp(page, 'confirmRankingsPreview');
    await expect(page.locator('#rankingsPreviewOverlay')).toBeHidden();
    const setId = await page.evaluate(() => JSON.parse(localStorage.getItem('mls_ranking_sets_ros'))[0].id);
    await page.evaluate(async (id) => {
        const { State } = await import('/js/mls/state.js');
        const l = State.leagues.find(x => x.leagueId.startsWith('manual_'));
        l.seasonRankingSetId = id; l.rosRankingSetId = null; // the only set is In-Season, a second one is not needed here
        localStorage.setItem('mls_leagues', JSON.stringify(State.leagues));
    }, setId);
    await pickType(page, 'redraft');
    let league = await stored(page, 'manual_');
    expect(league.leagueType).toBeUndefined();
    await openRosCard(page);
    await expect(page.locator('#seasonRankingsRow')).toBeHidden();
    await pickType(page, 'dynasty');
    league = await stored(page, 'manual_');
    expect(league.leagueType).toBe('dynasty');
    await openRosCard(page);
    await expect(page.locator('#seasonRankingsRow')).toBeVisible();

    // Keeper shows League style; plays like redraft hides the slot, dynasty-style brings it back.
    await pickType(page, 'keeper');
    await expect(page.locator('#leagueStyleWrap')).toBeVisible();
    await expect(page.locator('#leagueStyleSelect')).toHaveValue('dynasty');
    await openRosCard(page);
    await expect(page.locator('#seasonRankingsRow')).toBeVisible();
    await showTab(page, 'setup');
    await page.locator('#leagueStyleSelect').selectOption('redraft');
    await openRosCard(page);
    await expect(page.locator('#seasonRankingsRow')).toBeHidden();
    await showTab(page, 'setup');
    await page.locator('#leagueStyleSelect').selectOption('dynasty');
    await openRosCard(page);
    await expect(page.locator('#seasonRankingsRow')).toBeVisible();

    // The type lives in mls_leagues, which Backup and Restore carry as it is (backup.spec's round trip).
    expect(await page.evaluate(() => localStorage.getItem('mls_leagues'))).toContain('"leagueType":"keeper"');
    await expectClean(page, state);
});

test('a Sleeper league has no League type control, and a sync leaves a manual league\'s type alone', async ({ page }) => {
    const state = await openApp(page, '/lineup/');
    await seedMls(page);
    await showTab(page, 'setup');
    await expect(page.locator('#leagueTypeWrap')).toBeHidden();

    await makeManual(page, 'Hand League');
    await pickType(page, 'dynasty');
    await page.evaluate(async () => { const m = await import('/js/mls/leagues/sync.js'); await m.syncActiveLeague(); }); // a manual league: nothing to fetch
    await callApp(page, 'switchActiveLeague', FIXTURE_LEAGUE_ID);
    await showTab(page, 'setup');
    await expect(page.locator('#leagueTypeWrap')).toBeHidden();
    expect((await stored(page, 'manual_')).leagueType).toBe('dynasty');
    await expectClean(page, state);
});

test('the Roster tab says what a manual league counts as, and links to League type', async ({ page }) => {
    const state = await openApp(page, '/lineup/');
    await seedMls(page);
    await makeManual(page, 'Hand League');
    await showTab(page, 'roster');
    const note = page.locator('#manualTypeNote');
    await expect(note).toBeVisible();
    await expect(note).toHaveText('Redraft league. Change League type');
    await note.getByRole('button', { name: 'Change League type' }).click();
    await expect(page.locator('#setupTab')).toHaveClass(/active/);
    await expect(page.locator('#leagueTypeSelect')).toBeVisible();
    await page.locator('#leagueTypeSelect').selectOption('dynasty');
    await expect(page.locator('.toast-message').filter({ hasText: 'Hand League is now a dynasty league.' })).toBeVisible();
    await showTab(page, 'roster');
    await expect(note).toHaveText('Dynasty league. Change League type');
    // Keeper: one helper line for the pair, the note is the keeper one.
    await pickType(page, 'keeper');
    await expect(page.locator('#leagueTypeHelper')).toBeHidden();
    await expect(page.locator('#leagueStyleWrap')).toContainText('Changes as soon as you pick.');
    await showTab(page, 'roster');
    await expect(note).toBeHidden();
    await expect(page.locator('#keeperStyleNote')).toContainText('Keeper league');
    await expectClean(page, state);
});
