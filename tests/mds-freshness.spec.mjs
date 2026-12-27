// How old the open draft's rankings and ADP are, on its setup steps (refactor chunk 8B, improvements S42), with the fixed
// test clock (2026-09-15T16:00Z, tests/helpers.mjs):
//   Rankings (#metaDisplay)       "24 players. Updated 3 days ago", amber past 14 days
//   ADP (#adpStatusDisplay)       "FFC: Redraft - 1QB (PPR). Fetched today", amber past 3 days
//   Meta saved before 8B has no updatedAt: its formatted date shows.
// Each draft keeps its own. Imports show a spinner line in the form while they run.
import { test, expect } from '@playwright/test';
import { openApp, expectClean, FIXED_NOW, RANKINGS_CSV, confirmMdsPreview } from './helpers.mjs';

// The status lines show the time of day ("Updated today at 4:00 PM"), so pin the zone and the locale.
test.use({ timezoneId: 'UTC', locale: 'en-US' });


const DAY = 24 * 60 * 60 * 1000;
const NOW = FIXED_NOW.getTime();
const AMBER = 'rgb(245, 158, 11)';   // .freshness-stale
const MUTED = 'rgb(156, 163, 175)';  // .freshness-ok (--text-muted)
const OLD_DATE = '9/1/2026 at 10:00 AM';
const toast = (page, text) => page.locator('.toast-message').filter({ hasText: text });

const PLAYER = { id: 1, name: 'Bijan Robinson', posGroup: 'RB', posDisplay: 'RB', team: 'ATL', rank: 1, tier: 1, adp: '1.2', adpFrom: 'ffc' };
const DRAFT = { draftId: 'manual_1', name: 'One', username: 'Manual', settings: { teams: 12, rounds: 15 }, limits: { QB: 1 }, draftedPlayers: [], myTeam: [], rawDraftPicks: [], queue: [] };

/** Opens the app as a returning user with these saved. `shared`: the ages from before each draft had its own. */
async function openWith(page, drafts, shared = {}) {
    return openApp(page, '/', { setupFolds: 'default', beforeGoto: (p) => p.addInitScript(([d, m, player]) => {
        if (localStorage.getItem('mds_drafts')) return;
        localStorage.setItem('mds_drafts', JSON.stringify(d));
        localStorage.setItem('mds_active_draft_id', d[0].draftId);
        localStorage.setItem('mds_players', JSON.stringify([player]));
        d.forEach(x => localStorage.setItem(`mds_players_${x.draftId}`, JSON.stringify([player])));
        if (m.rankings) localStorage.setItem('mds_meta', JSON.stringify(m.rankings));
        if (m.adp) localStorage.setItem('mds_adp_meta', JSON.stringify(m.adp));
    }, [drafts, shared, PLAYER]) });
}

/** A step's line, and its age's text, class and colour (null when it has none). */
async function readStatus(page, sel) {
    const box = page.locator(sel);
    await expect(box).toBeVisible();
    return box.evaluate(el => {
        const span = el.querySelector('span');
        return { text: el.textContent, label: span && { text: span.textContent, cls: span.className, color: getComputedStyle(span).color } };
    });
}

/** Holds requests until release() is called; hold() then hands them on to the earlier route (helpers.mjs). */
function gate() {
    let release;
    const open = new Promise(r => { release = r; });
    return { release, open, hold: async (route) => { await open; await route.fallback(); } };
}

const FMT = 'FFC: Redraft - 1QB (PPR)';
const rankings = (days) => ({ count: 1, date: OLD_DATE, updatedAt: NOW - days * DAY });
const adp = (days, over = {}) => ({ format: FMT, date: OLD_DATE, updatedAt: NOW - days * DAY, ...over });

test('each draft shows the age of its own rankings and ADP, amber past 14 and 3 days', async ({ page }) => {
    const state = await openWith(page, [
        { ...DRAFT, rankingsMeta: rankings(14), adpMeta: adp(3) },
        { ...DRAFT, draftId: 'manual_2', name: 'Two', rankingsMeta: rankings(15), adpMeta: adp(4, { value: 'ffc|half-ppr' }) },
        { ...DRAFT, draftId: '91', name: 'Over', username: 'mds_test', complete: true, rankingsMeta: rankings(100), adpMeta: adp(100) },
        { ...DRAFT, draftId: 'manual_4', name: 'Old' },
    ], { rankings: rankings(0), adp: adp(0) });
    expect(await readStatus(page, '#metaDisplay')).toEqual({ text: '1 player. Updated 14 days ago', label: { text: 'Updated 14 days ago', cls: 'freshness-ok', color: MUTED } });
    expect(await readStatus(page, '#adpStatusDisplay')).toEqual({ text: `${FMT}. Fetched 3 days ago`, label: { text: 'Fetched 3 days ago', cls: 'freshness-ok', color: MUTED } });

    const to = (label) => page.selectOption('#draftProfileSelect', { label });
    await to('Two');
    expect(await readStatus(page, '#metaDisplay')).toEqual({ text: '1 player. Updated 15 days ago', label: { text: 'Updated 15 days ago', cls: 'freshness-stale', color: AMBER } });
    expect((await readStatus(page, '#adpStatusDisplay')).label).toEqual({ text: 'Fetched 4 days ago', cls: 'freshness-stale', color: AMBER });
    await expect(page.locator('#adpFormatSelect')).toHaveValue('ffc|half-ppr');
    await to('Over'); // nothing to refresh any more
    expect((await readStatus(page, '#metaDisplay')).label.cls).toBe('freshness-ok');
    await to('Old'); // saved before S42: nobody knows whose the shared age was
    expect(await readStatus(page, '#metaDisplay')).toEqual({ text: '1 player.', label: null });
    expect((await readStatus(page, '#adpStatusDisplay')).text).toBe('From your rankings.');

    // Back again, and after a reload.
    await to('One');
    await page.reload();
    expect((await readStatus(page, '#metaDisplay')).text).toBe('1 player. Updated 14 days ago');
    await expectClean(page, state);
});

test('with one draft, the age saved before S42 is its own; before 8B it was only a date', async ({ page }) => {
    const state = await openWith(page, [DRAFT], { rankings: { count: 1, date: OLD_DATE }, adp: { format: 'FFC: <b>Mock</b>', date: OLD_DATE, updatedAt: NOW } });
    expect(await readStatus(page, '#metaDisplay')).toEqual({ text: `1 player. Updated ${OLD_DATE}`, label: null });
    // The ADP format is saved text (a restored backup can hold anything): shown as text, not markup.
    expect((await readStatus(page, '#adpStatusDisplay')).text).toBe('FFC: <b>Mock</b>. Fetched today');
    await expect(page.locator('#adpStatusDisplay b')).toHaveCount(0);
    await expectClean(page, state);
});

test('a rankings import shows the processing line, then a fresh age', async ({ page }) => {
    const state = await openApp(page, '/');

    // Hold the Sleeper player map (processData's first network step) so the line can be seen.
    const players = gate();
    await page.route(/api\.sleeper\.app\/v1\/players\/nfl/, players.hold);

    await page.fill('#csvPasteArea', RANKINGS_CSV);
    await page.getByRole('button', { name: 'Process pasted data' }).click();
    const processing = page.locator('#rankingsProcessingStatus');
    await expect(processing).toBeVisible();
    await expect(processing).toHaveText('Processing players and building database…');
    await expect(processing.locator('.m3-loading')).toHaveCount(1);
    await expect(processing).toHaveAttribute('role', 'status');

    players.release();
    // The spinner goes off when the upload preview opens (8C).
    await expect(page.locator('#rankingsPreviewOverlay')).toBeVisible();
    await expect(processing).toBeHidden();
    await confirmMdsPreview(page);
    await expect(toast(page, 'Loaded 24 players')).toBeVisible();
    await expect(page.locator('#metaDisplay')).toHaveText('24 players. Updated today');

    const meta = await page.evaluate(() => JSON.parse(localStorage.getItem('mds_meta')));
    expect(meta.count).toBe(24);
    expect(meta.updatedAt).toBe(NOW);
    expect(meta.date).toMatch(/2026/); // the formatted date stays, for older copies of the app

    await expectClean(page, state);
});

test('Fetch Market Value shows the processing line, then the age; Fetch again asks the same source; a failed fetch clears it', async ({ page }) => {
    const state = await openApp(page, '/');
    await page.fill('#csvPasteArea', RANKINGS_CSV);
    await page.getByRole('button', { name: 'Process pasted data' }).click();
    await confirmMdsPreview(page);
    await expect(toast(page, 'Loaded 24 players')).toBeVisible();
    await expect(page.locator('#adpStatusDisplay')).toHaveText('See where players go in real drafts.');

    let status = 200;
    const ffc = gate();
    await page.route(/^http:\/\/localhost:\d+\/api\/ffc\//, async (route) => {
        await ffc.open;
        if (status !== 200) return route.fulfill({ status, contentType: 'application/json', body: JSON.stringify({ error: 'boom' }) });
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({
            source: 'live', short: false, savedAt: FIXED_NOW.toISOString(), liveCount: 1, meta: { type: 'PPR' },
            players: [{ player_id: 1, name: "Ja'Marr Chase", position: 'WR', team: 'CIN', adp: 2.2, adp_formatted: '', times_drafted: 10, high: 1, low: 2, stdev: 0.5, bye: 10 }],
        }) });
    });

    await page.selectOption('#adpFormatSelect', 'ffc|ppr');
    const fetchBtn = page.getByRole('button', { name: 'Fetch market value' });
    await fetchBtn.click();
    const processing = page.locator('#adpProcessingStatus');
    await expect(processing).toBeVisible();
    await expect(processing).toHaveText('Fetching market value…');
    await expect(processing.locator('.m3-loading')).toHaveCount(1);

    ffc.release();
    await expect(toast(page, 'Market value (ADP) updated')).toBeVisible();
    await expect(processing).toBeHidden();
    await expect(page.locator('#adpStatusDisplay')).toHaveText('FFC: Redraft - 1QB (PPR). Fetched today');
    const meta = await page.evaluate(() => JSON.parse(localStorage.getItem('mds_adp_meta')));
    expect(meta.updatedAt).toBe(NOW);
    expect(meta.value).toBe('ffc|ppr');

    // A failed fetch: the line goes away, and the age is unchanged.
    status = 500;
    await page.waitForTimeout(2600); // let the button's "Complete!" flash restore its text
    await fetchBtn.click();
    await expect(toast(page, 'Failed to fetch live market value.')).toBeVisible();
    await expect(processing).toBeHidden();
    await expect(page.locator('#adpStatusDisplay')).toHaveText('FFC: Redraft - 1QB (PPR). Fetched today');

    // Folded, with another format picked meanwhile: the line's own button asks for the one it has.
    status = 200;
    await page.selectOption('#adpFormatSelect', 'ffc|standard');
    await page.locator('#setupAdpCard').evaluate(d => { d.open = false; document.getElementById('fetchAgainBtn').click(); });
    await expect(toast(page, 'Market value (ADP) updated').last()).toBeVisible();
    await expect(page.locator('#adpStatusDisplay')).toHaveText('FFC: Redraft - 1QB (PPR). Fetched today');

    // The failed fetch's HTTP 500 and console.error (fetchMarketValue's catch) are expected here.
    state.errors.splice(0, state.errors.length, ...state.errors.filter(e => !e.includes('Fantasy Football Calculator error: boom') && !e.includes('/api/ffc/')));
    await expectClean(page, state);
});

test("another draft's shared age is never taken up later, when its own draft is gone", async ({ page }) => {
    const state = await openWith(page, [{ ...DRAFT }, { ...DRAFT, draftId: 'manual_2', name: 'Two' }], { rankings: rankings(1), adp: adp(1) });
    expect((await readStatus(page, '#metaDisplay')).text).toBe('1 player.');
    await page.evaluate(() => { localStorage.mds_drafts = JSON.stringify(JSON.parse(localStorage.mds_drafts).slice(0, 1)); });
    await page.reload();
    expect((await readStatus(page, '#metaDisplay')).text).toBe('1 player.');
    expect(await page.evaluate(() => ['mds_meta', 'mds_adp_meta'].map(k => JSON.parse(localStorage[k] ?? 'null')))).toEqual([null, null]);
    await expectClean(page, state);
});
