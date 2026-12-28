// Draft Strategist's draft switch (improvements S18, on F22's league switch): a switch you make with the header's
// drop-down changes the content at once and the header's name rolls up; no view transition (it would swallow taps).
// Code that switches the draft (init, imports, a new draft, Sleeper sync) doesn't roll. Reduce Motion: nothing moves.
import { test, expect } from '@playwright/test';
import { openApp, expectClean, showTab, MOTION } from './helpers.mjs';

test.use(MOTION);

// Adds a draft the way a user does (Setup's "Create Manual Draft"); it becomes the active one.
async function addDraft(page, name) {
    await showTab(page, 'setup');
    await page.fill('#newDraftName', name);
    await page.getByRole('button', { name: 'Create manual draft' }).click();
    await expect(page.locator('#draftProfileLabel')).toHaveText(name);
}

// What a change of the drop-down (`how`) starts, read in the same task: view transitions and CSS animations
// in the header, plus the labels (the old name's copy is there while it rolls out).
const probe = (page, how) => page.evaluate(async (how) => {
    const before = new Set(document.getAnimations());
    const select = document.getElementById('draftProfileSelect');
    const other = [...select.options].find(o => o.value !== select.value).value;
    if (how === 'user') {
        select.value = other;
        select.dispatchEvent(new Event('change', { bubbles: true }));
    } else {
        (await import('/js/mds/state.js')).switchDraftProfile(other);
    }
    const anims = document.getAnimations().filter(a => !before.has(a) && a.constructor.name === 'CSSAnimation')
        .map(a => `${a.effect?.target?.id || 'old'} ${a.animationName}`).sort();
    return {
        vt: document.documentElement.hasAttribute('data-vt'),
        anims,
        labels: [...document.querySelectorAll('.header-picker-label')].map(l => l.textContent),
        value: select.value,
    };
}, how);

test.describe('Draft Strategist: switching drafts', () => {
    test('your own switch changes the content at once and the name rolls up', async ({ page }) => {
        const state = await openApp(page, '/');
        await addDraft(page, 'Second Draft');
        const r = await probe(page, 'user');
        expect(r.vt).toBe(false);
        expect(r.anims).toEqual(['draftProfileLabel name-fade-in', 'draftProfileLabel name-in-move', 'old name-fade-out', 'old name-out-move']);
        expect(r.labels).toHaveLength(2);
        expect(r.labels[1]).toBe('Main Draft');
        await expect(page.locator('.header-picker-label')).toHaveCount(1);
        await expect(page.locator('#draftProfileLabel')).toHaveText(r.labels[1]);
        expect(await page.locator('#draftProfileSelect').inputValue()).toBe(r.value);
        await expect(page.locator('#draftProfileLabel')).not.toHaveClass(/is-rolling/);
        await expectClean(page, state);
    });

    test('a switch from code (init, an import, a new draft, Sleeper sync) starts nothing', async ({ page }) => {
        const state = await openApp(page, '/');
        await addDraft(page, 'Second Draft');
        const r = await probe(page, 'code');
        expect(r.vt).toBe(false);
        expect(r.anims).toEqual([]);
        expect(r.labels).toHaveLength(1);
        await expect(page.locator('#draftProfileLabel')).toHaveText('Main Draft');
        await expectClean(page, state);
    });

    test('with Reduce Motion your switch changes the name and nothing moves', async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        const state = await openApp(page, '/');
        await addDraft(page, 'Second Draft');
        const r = await probe(page, 'user');
        expect(r.anims).toEqual([]);
        expect(r.labels).toEqual(['Main Draft']);
        await expectClean(page, state);
    });
});
