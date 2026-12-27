// Draft Strategist's setup steps (improvements S42; until then refactor 8A's Setup Progress checklist): a line per step that
// says what the open draft has, the next one open, and the guide banner that stays dismissed.
//   Rankings  done when the open draft has players loaded
//   Draft     done when the open draft isn't the built-in "Main Draft"; gone once there's a draft to list
//   ADP       done when any player has one
import { test, expect } from '@playwright/test';
import { openApp, expectClean, showTab, RANKINGS_CSV, confirmMdsPreview, openForms } from './helpers.mjs';

const toast = (page, text) => page.locator('.toast-message').filter({ hasText: text });
const step = (page, id) => page.locator(`#${id}Step`);
const card = { rankings: '#setupRankingsCard', draft: '#setupDraftCard', adp: '#setupAdpCard', roster: '#setupRosterCard', callouts: '#setupCalloutsCard' };
const openSteps = (page) => page.evaluate(() => [...document.querySelectorAll('.dash-step > details[open]')].map(d => d.id));
const load = async (page) => {
    await page.fill('#csvPasteArea', RANKINGS_CSV);
    await page.getByRole('button', { name: 'Process pasted data' }).click();
    await confirmMdsPreview(page);
    await expect(toast(page, 'Loaded 24 players').last()).toBeVisible();
};
/** Past the start card, forms as a person has them. */
const openDefault = async (page) => {
    const state = await openApp(page, '/', { setupFolds: 'default' });
    await openForms(page);
    return state;
};

test('each step folds when it is done and the next one opens', async ({ page }) => {
    const state = await openDefault(page);
    const logo = page.locator('.logo-container');
    await expect(page.locator('#setupStepsTitle')).toHaveText('Set up your draft');
    await expect(page.locator('#setupStepsCount')).toHaveText('0 of 3 done');
    expect(await openSteps(page)).toEqual(['setupRankingsCard']);
    await expect(page.locator('#skipToTracker')).toBeHidden();
    await expect(page.locator('#yourDrafts')).toBeHidden();

    // The logo pulses only while you're on another tab and no rankings are loaded.
    await expect(logo).not.toHaveClass(/\bnav-pulse\b/);
    await showTab(page, 'tracker');
    await expect(logo).toHaveClass(/\bnav-pulse\b/);
    await showTab(page, 'setup');

    await load(page);
    await expect(page.locator('#setupStepsCount')).toHaveText('1 of 3 done');
    expect(await openSteps(page)).toEqual(['setupDraftCard']);
    await expect(step(page, 'rankings')).toHaveClass(/is-done/);
    await expect(page.locator('#metaDisplay')).toHaveText('24 players. Updated today');
    await expect(page.locator('#skipToTracker')).toBeVisible();
    await expect(page.locator(card.rankings).locator('summary')).toBeInViewport();

    // A step you fold yourself stays folded through a redraw.
    await page.locator(`${card.draft} > summary`).click();
    await showTab(page, 'tracker');
    await expect(logo).not.toHaveClass(/\bnav-pulse\b/);
    await showTab(page, 'setup');
    expect(await openSteps(page)).toEqual([]);

    // By hand: the draft gets a list, and its step goes.
    await page.locator(`${card.draft} > summary`).click();
    await page.getByRole('button', { name: 'Track one by hand' }).click();
    await expect(page.locator('#newDraftName')).toBeFocused();
    await expect(page.locator('#sleeperUsername')).toBeHidden();
    await page.fill('#newDraftName', 'Mock <b>One</b>');
    await page.getByRole('button', { name: 'Create manual draft' }).click();
    await expect(page.locator('#setupStepsTitle')).toHaveText('Set up Mock <b>One</b>');
    await expect(page.locator('#setupStepsCount')).toHaveText('');
    await expect(step(page, 'draft')).toBeHidden();
    await expect(page.locator('#yourDrafts')).toBeVisible();
    expect(await openSteps(page)).toEqual([]);

    // ADP, from the manual paste.
    await expect(page.locator('#adpStatusDisplay')).toHaveText('See where players go in real drafts.');
    await page.locator(`${card.adp} > summary`).click();
    await page.fill('#adpPasteArea', "Ja'Marr Chase, 1.2");
    await page.getByRole('button', { name: 'Apply manual market paste' }).click();
    await expect(step(page, 'adp')).toHaveClass(/is-done/);
    await expect(page.locator('#fetchAgainBtn')).toBeHidden(); // not from a source it can ask again
    await expectClean(page, state);
});

test('a returning visit starts folded, and the roster and call outs say what they have', async ({ page }) => {
    const state = await openDefault(page);
    await load(page);
    await page.getByRole('button', { name: 'Track one by hand' }).click();
    await page.fill('#newDraftName', 'Mock');
    await page.getByRole('button', { name: 'Create manual draft' }).click();
    await page.locator(`${card.callouts} > summary`).click();
    await page.fill('#targetList', 'Bijan Robinson, Puka Nacua\nJosh Allen');
    await page.fill('#avoidList', 'George Kittle');
    await page.getByRole('button', { name: 'Save call outs' }).click();
    await expect(page.locator('#calloutsStatusDisplay')).toHaveText('3 targets, 1 avoid. The same in every draft.');
    await page.locator(`${card.roster} > summary`).click();
    await page.fill('#limitTE', '2');
    await page.fill('#leagueTeams', '10');
    await page.getByRole('button', { name: 'Save settings' }).click();
    await expect(page.locator('#rosterStatusDisplay')).toHaveText('1 QB, 2 RB, 3 WR, 2 TE, 1 FLEX, 1 K, 1 DEF, 5 bench. 10 teams, 16 rounds, snake.');
    await page.reload();
    await expect(page.locator('#yourDrafts')).toBeVisible();
    expect(await openSteps(page)).toEqual([]);
    await expect(page.locator('html')).not.toHaveClass(/mds-loading/);
    await expect(page.locator('#calloutsStatusDisplay')).toHaveText('3 targets, 1 avoid. The same in every draft.');
    await expectClean(page, state);
});

test('the start card and an empty Sync open the step they are about', async ({ page }) => {
    const state = await openApp(page, '/', { setupFolds: 'default' });
    await page.getByRole('button', { name: 'Upload or paste my own rankings' }).click();
    await expect(page.locator('#fileInput')).toBeFocused();
    await expect(page.locator('#fileInput')).toBeInViewport();
    await page.reload();
    await page.locator('#headerSyncBtn').click();
    await expect(toast(page, "This draft isn't from Sleeper.")).toBeVisible();
    await expect(page.locator('#sleeperUsername')).toBeFocused();
    await expect(page.locator('#sleeperDraftId')).toBeInViewport();
    await expectClean(page, state);
});

test('each app\'s guide banner stays dismissed by its own key', async ({ page }) => {
    const state = await openApp(page, '/');
    const banner = page.locator('#guideBanner');
    await expect(banner).toBeVisible();
    await banner.getByRole('button', { name: 'Dismiss banner' }).click();
    await expect(banner).toBeHidden();
    expect(await page.evaluate(() => localStorage.getItem('mds_hide_guide_banner'))).toBe('true');
    await page.reload();
    await page.waitForLoadState('networkidle');
    await openForms(page);
    await expect(page.locator('#setupSteps')).toBeVisible(); // the page has initialized
    await expect(banner).toBeHidden();

    // Lineup Strategist's guide banner has its own key, so it still shows...
    await page.goto('/lineup/');
    await page.waitForLoadState('networkidle');
    await openForms(page);
    await expect(banner).toBeVisible();
    await banner.getByRole('button', { name: 'Dismiss banner' }).click();
    await page.reload();
    await page.waitForLoadState('networkidle');
    await openForms(page);
    await expect(page.locator('#setupTab')).toBeVisible();
    await expect(banner).toBeHidden();

    // ...and dismissing it doesn't hide Draft Strategist's.
    await page.evaluate(() => localStorage.removeItem('mds_hide_guide_banner'));
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await openForms(page);
    await expect(page.locator('#setupSteps')).toBeVisible();
    await expect(banner).toBeVisible();

    await expectClean(page, state);
});

test('saving settings keeps a draft tracked by hand as one, with a Sleeper username saved', async ({ page }) => {
    const state = await openDefault(page);
    await load(page);
    await page.evaluate(() => { localStorage.mds_username = 'mds_test'; }); // from another draft
    await page.getByRole('button', { name: 'Track one by hand' }).click();
    await page.fill('#newDraftName', 'Mock');
    await page.getByRole('button', { name: 'Create manual draft' }).click();
    await page.locator(`${card.roster} > summary`).click();
    await expect(page.locator('#rosterStep .dash-step-optional')).toBeVisible();
    await page.fill('#leagueTeams', '10');
    await page.getByRole('button', { name: 'Save settings' }).click();
    await expect(page.locator('#rosterStatusDisplay')).toContainText('10 teams');
    const saved = () => page.evaluate(() => ({ username: localStorage.mds_username, by: JSON.parse(localStorage.mds_drafts).find(d => d.name === 'Mock').username }));
    expect(await saved()).toEqual({ username: 'mds_test', by: 'Manual' });
    await expectClean(page, state);
});
