// "What changed" on the Dashboard after replacing your rankings (improvements S4).
import { test, expect } from '@playwright/test';
import { openApp, expectClean, showTab, confirmMdsPreview } from './helpers.mjs';

const csv = (names) => `Player,Pos\n${names.map(n => `${n},WR`).join('\n')}\n`;
const letters = (s) => [...s].map(l => `Receiver ${l}`);
const FIRST = csv(letters('ABCDEFGH'));
const SECOND = csv(letters('HGBCDEFXY')); // H and G up, A off, X and Y new

async function load(page, text) {
    await showTab(page, 'setup');
    await page.locator('#setupRankingsCard').evaluate(d => { d.open = true; });
    await page.fill('#csvPasteArea', text);
    await page.getByRole('button', { name: 'Process pasted data' }).click();
    await confirmMdsPreview(page);
}
const card = (page) => page.getByRole('region', { name: 'What changed' });
const group = (page, name) => card(page).getByRole('list', { name, exact: true }).getByRole('listitem');

test.describe('What changed after replacing rankings (S4)', () => {
    test('a first list shows nothing; a replace says who moved, joined and left, until it is dismissed', async ({ page }) => {
        const state = await openApp(page, '/', { setupFolds: 'app' });
        await load(page, FIRST);
        await expect(page.locator('#whatChanged')).toBeHidden();
        await load(page, SECOND);
        await expect(card(page)).toBeInViewport();
        await expect(group(page, 'Up')).toHaveText(['Receiver HWR8 → WR1+7', 'Receiver GWR7 → WR2+5']);
        await expect(group(page, 'New')).toHaveText(['Receiver Xnew, WR8', 'Receiver Ynew, WR9']);
        await expect(group(page, 'Off your list')).toHaveText(['Receiver Awas WR1']);
        await expect(card(page)).not.toContainText('still available');
        await expect(card(page)).not.toContainText('Already drafted');

        await card(page).getByRole('button', { name: 'Receiver H' }).click();
        await expect(page.getByRole('dialog', { name: /Receiver H/ })).toBeVisible();
        await page.keyboard.press('Escape');

        await card(page).getByRole('button', { name: 'Dismiss what changed' }).click();
        await expect(page.locator('#whatChanged')).toBeHidden();
        await expect(page.locator('#setupRankingsCard > summary')).toBeFocused();
        await expectClean(page, state);
    });

    test('mid-draft, drafted players fold below, and a new pick joins them', async ({ page }) => {
        const state = await openApp(page, '/');
        await load(page, FIRST);
        await showTab(page, 'tracker');
        for (const n of ['A', 'H']) await page.getByRole('button', { name: `Receiver ${n} taken by another team` }).first().click();
        await load(page, SECOND);
        await expect(card(page)).toContainText('Players still available.');
        await expect(group(page, 'Up')).toHaveText(['Receiver GWR7 → WR2+5']);
        await expect(group(page, 'Off your list')).toHaveCount(0);
        await expect(group(page, 'Already drafted').first()).toBeHidden();
        await card(page).locator('summary', { hasText: 'Already drafted' }).click();
        await expect(group(page, 'Already drafted')).toHaveText([/^Receiver H/, /^Receiver A/]);

        await showTab(page, 'tracker');
        await page.getByRole('button', { name: 'Receiver G taken by another team' }).first().click();
        await showTab(page, 'setup');
        await expect(group(page, 'Up')).toHaveCount(0);
        await expect(group(page, 'Already drafted').filter({ hasText: 'Receiver G' })).toBeVisible(); // the fold stays open
        await expectClean(page, state);
    });

    test('the same list again says no one moved; a long group folds', async ({ page }) => {
        await openApp(page, '/');
        await load(page, FIRST);
        await load(page, FIRST);
        await expect(card(page)).toContainText('No one moved 3 or more spots');
        await load(page, csv([...letters('ABCDEFGH'), ...letters('STUVWXY')]));
        const shown = page.viewportSize().width < 600 ? 3 : 5;
        await expect(group(page, 'New')).toHaveCount(shown);
        await card(page).locator('summary', { hasText: `${7 - shown} more` }).click();
        await expect(group(page, 'New, the rest').first()).toBeVisible();
    });

    test('changes too deep to list are counted, so it never says nothing changed', async ({ page }) => {
        await openApp(page, '/');
        const many = (n) => csv(Array.from({ length: n }, (_, i) => `Receiver ${'abcdefgh'[Math.floor(i / 10)]}${'qrstuvwxyz'[i % 10]}`));
        await load(page, many(60));
        await load(page, many(80));
        await expect(card(page)).toContainText('No one near the top of a position moved');
        await expect(card(page)).toContainText("20 changes further down your list aren't shown.");
    });

    test('a blend, another draft and a reload show none', async ({ page }) => {
        const state = await openApp(page, '/');
        await load(page, FIRST);
        await load(page, SECOND);
        await expect(card(page)).toBeVisible();
        await page.locator('#setupRankingsCard').evaluate(d => { d.open = true; });
        await page.locator('#aggregateToggle').check();
        await load(page, FIRST);
        await expect(page.locator('#whatChanged')).toBeHidden();

        await page.locator('#setupRankingsCard').evaluate(d => { d.open = true; });
        await page.locator('#aggregateToggle').uncheck();
        await load(page, SECOND);
        await expect(card(page)).toBeVisible();
        await page.evaluate(() => { document.getElementById('setupDraftCard').open = true; });
        await page.getByRole('button', { name: 'Track one by hand' }).click();
        await page.getByRole('button', { name: 'Create manual draft' }).click();
        await showTab(page, 'setup');
        await expect(page.locator('#whatChanged')).toBeHidden();

        await load(page, FIRST);
        await expect(card(page)).toBeVisible();
        await page.reload();
        await expect(page.locator('#whatChanged')).toBeHidden();
        await expectClean(page, state);
    });

    test('the Tracker has a chip on each player who moved, in the queue too, until a reload', async ({ page }) => {
        const state = await openApp(page, '/');
        await load(page, FIRST);
        await showTab(page, 'tracker');
        await page.getByRole('button', { name: 'Queue Receiver G' }).first().click();
        await expect(page.locator('#trackerTab .badge-move')).toHaveCount(0);
        await load(page, SECOND);
        await card(page).getByRole('button', { name: 'Dismiss what changed' }).click(); // the card only
        await showTab(page, 'tracker');
        const chip = (name) => page.locator('#playerPool .player-card').filter({ hasText: name }).locator('.badge-move');
        await expect(chip('Receiver H')).toHaveText('Up 7');
        await expect(chip('Receiver H')).toHaveAttribute('title', 'WR8 → WR1 since your last list');
        await expect(chip('Receiver X')).toHaveText('New');
        await expect(chip('Receiver B')).toHaveCount(0);
        await expect(page.locator('#queueContainer .badge-move')).toHaveText('Up 5');
        await page.reload();
        await showTab(page, 'tracker');
        await expect(page.locator('#playerPool .player-card').first()).toBeVisible();
        await expect(page.locator('#trackerTab .badge-move')).toHaveCount(0);
        await expectClean(page, state);
    });

    test("over Quick-Start's list it says so, with no chips; the next replace is an ordinary one", async ({ page }) => {
        const players = letters('ABCDEFGH').map((name, i) => ({ name, position: 'WR', team: 'KC', adp: i + 1 }));
        await openApp(page, '/', { beforeGoto: (p) => p.route(/\/api\/ffc\//, r => r.fulfill({ json: { status: 'Success', players } })) });
        await page.locator('#quickStartBtn').click();
        await expect(page.locator('#rankingsStep .dash-step-status')).toContainText('8 players');
        await expect(page.locator('#whatChanged')).toBeHidden();
        await page.reload(); // it's remembered with the list
        await load(page, SECOND);
        await expect(card(page)).toContainText("Compared with Quick-Start's list.");
        await showTab(page, 'tracker');
        await expect(page.locator('#playerPool .badge-move')).toHaveCount(0);
        await load(page, FIRST);
        await expect(card(page)).toBeVisible();
        await expect(card(page)).not.toContainText('Quick-Start');
    });
});
