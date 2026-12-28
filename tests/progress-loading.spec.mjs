// Material 3's progress and loading indicators (improvements M3; js/shared/ui/statusFeedback.js, css/base.css).
// Long waits with a known count (Sync All, Import All My Leagues, the Matchup Simulator) show a determinate progress
// bar: role="progressbar" with a name and value, a 4px bar and track, a 4px gap and a 4px stop dot. Other waits show
// the loading shape, which stays invisible for the first 200 ms and holds still under Reduce Motion.
import { test, expect } from '@playwright/test';
import { openApp, expectClean, showTab, seedMls, FIXTURE_LEAGUE_ID, FIXED_NOW, MOTION } from './helpers.mjs';

test.use(MOTION);

const SECOND_LEAGUE_ID = '1000000000000000002';

// Holds one league's rosters request until release() is called, then hands it to the stub in helpers.mjs.
async function gateRosters(page, leagueId) {
    let release;
    const released = new Promise((resolve) => { release = resolve; });
    await page.route(new RegExp(`api\\.sleeper\\.app/v1/league/${leagueId}/rosters$`), async (route) => {
        await released;
        await route.fallback();
    });
    return release;
}

// Holds a route until release().
const gate = () => {
    let release;
    const released = new Promise((resolve) => { release = resolve; });
    return { hold: async (route) => { await released; await route.fallback(); }, release };
};

const box = (loc) => loc.evaluate((el) => { const r = el.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right }; });

test.describe('Progress and loading indicators', () => {
    test('Sync all: a bar under the button follows the leagues, with its name and value', async ({ page }) => {
        const state = await openApp(page, '/lineup/');
        await seedMls(page);
        await page.fill('#sleeperLeagueId', SECOND_LEAGUE_ID);
        await page.click('#mainSyncBtn');
        await expect(page.locator('#headerLeagueSelect option')).toHaveCount(2);
        await page.waitForLoadState('networkidle');

        // The Sleeper user is looked up before the first league starts: the bar is indeterminate meanwhile.
        const user = gate();
        await page.route(/api\.sleeper\.app\/v1\/user\//, user.hold);
        const releaseFirst = await gateRosters(page, FIXTURE_LEAGUE_ID);
        const releaseSecond = await gateRosters(page, SECOND_LEAGUE_ID);
        const btn = page.locator('#syncAllBtn');
        const optimize = page.locator('#optimizeAllBtn');
        // Where Optimize All sits against Sync All (the click may scroll the page).
        const offset = async () => { const [o, s] = [await box(optimize), await box(btn)]; return [o.top - s.top, o.left - s.left]; };
        const optimizeBefore = await offset();
        await btn.click();

        const bar = page.getByRole('progressbar', { name: 'Syncing your leagues' });
        await expect(bar).toHaveClass(/is-indeterminate/);
        // The button is described by its progress, for a screen reader on it.
        await expect(btn).toHaveAccessibleDescription('Syncing your leagues…');
        // ARIA's indeterminate progress bar has no value.
        for (const a of ['aria-valuenow', 'aria-valuemax', 'aria-valuetext']) await expect(bar).not.toHaveAttribute(a);
        expect(await bar.evaluate((el) => getComputedStyle(el, '::before').animationName)).toBe('m3-progress-slide');
        user.release();

        await expect(btn).toContainText('Syncing 1/2…');
        await expect(bar).not.toHaveClass(/is-indeterminate/);
        await expect(bar).toHaveAttribute('aria-valuenow', '0');
        await expect(bar).toHaveAttribute('aria-valuemax', '2');
        await expect(bar).toHaveAttribute('aria-valuetext', '0 of 2 leagues');
        await expect(btn).toHaveAccessibleDescription('Syncing your leagues: 0 of 2 leagues');
        // From the sliding segment to 0: the bar starts empty, it doesn't shrink from the segment's width.
        expect(await bar.evaluate((el) => getComputedStyle(el, '::before').width)).toBe('0px');
        // No spinner in the button: the bar is the indicator (owner, M3), and the count stays in the label.
        await expect(btn.locator('svg, .m3-loading')).toHaveCount(0);

        // Under Sync All, in its column, and the button beside it hasn't moved.
        const [b, s] = [await box(bar), await box(btn)];
        expect(b.top).toBeGreaterThanOrEqual(s.bottom);
        expect(b.top - s.bottom).toBeLessThanOrEqual(8);
        expect(Math.abs(b.left - s.left)).toBeLessThan(1);
        expect(Math.abs(b.right - s.right)).toBeLessThan(1);
        expect(await offset()).toEqual(optimizeBefore);
        // Material's sizes: a 4px bar and track with full corners, a 4px stop dot at the track's end.
        const look = await bar.evaluate((el) => {
            const cs = (p) => getComputedStyle(el, p);
            const track = getComputedStyle(el.querySelector('.m3-progress-track'));
            return { height: cs().height, trackRadius: track.borderTopLeftRadius, dot: [cs('::after').width, cs('::after').height, cs('::after').right] };
        });
        expect(look).toEqual({ height: '4px', trackRadius: '999px', dot: ['4px', '4px', '0px'] });

        releaseFirst();
        await expect(btn).toContainText('Syncing 2/2…');
        await expect(bar).toHaveAttribute('aria-valuenow', '1');
        await expect(bar).toHaveAttribute('aria-valuetext', '1 of 2 leagues');
        await expect(btn).toHaveAccessibleDescription('Syncing your leagues: 1 of 2 leagues');
        // Halfway: the bar ends 4px before the track starts.
        await expect.poll(() => bar.evaluate((el) => {
            const r = el.getBoundingClientRect();
            const fill = parseFloat(getComputedStyle(el, '::before').width);
            const track = el.querySelector('.m3-progress-track').getBoundingClientRect();
            return Math.round(track.left - (r.left + fill));
        })).toBe(4);

        releaseSecond();
        await expect(page.locator('.toast-message').filter({ hasText: 'Synced 2 leagues' })).toBeVisible();
        await expect(page.locator('.m3-progress')).toHaveCount(0);
        await expect(btn).toContainText('Sync all leagues');
        // Its description goes with the bar.
        await expect(btn).not.toHaveAttribute('aria-describedby');
        await expect(page.locator('[id^="m3-progress-desc-"]')).toHaveCount(0);
        expect(state.unmocked, 'Sleeper URLs with no fixture').toEqual([]);
        await expectClean(page, state);
    });

    test('Import all my leagues: a bar under the button, indeterminate until the leagues are known', async ({ page }) => {
        const state = await openApp(page, '/lineup/');
        const user = gate();
        await page.route(/api\.sleeper\.app\/v1\/user\//, user.hold);
        const release = await gateRosters(page, FIXTURE_LEAGUE_ID);
        await page.fill('#sleeperUsername', 'mds_test');
        const btn = page.locator('#importAllLeaguesBtn');
        // The line under the button, against the button (the click may scroll the page).
        const helper = btn.locator('xpath=following-sibling::p[1]');
        const gap = async () => (await box(helper)).top - (await box(btn)).bottom;
        const gapBefore = await gap();
        await btn.click();
        const bar = page.getByRole('progressbar', { name: 'Importing your leagues' });
        await expect(btn).toContainText('Finding your leagues…');
        await expect(bar).toHaveClass(/is-indeterminate/);
        await expect(bar).not.toHaveAttribute('aria-valuenow');
        user.release();
        await expect(btn).toContainText('Syncing 1/1…');
        await expect(bar).toHaveAttribute('aria-valuenow', '0');
        await expect(bar).toHaveAttribute('aria-valuemax', '1');
        await expect(bar).toHaveAttribute('aria-valuetext', '0 of 1 league');
        await expect(btn).toHaveAccessibleDescription('Importing your leagues: 0 of 1 league');
        // 4px under the button, and the line below it hasn't moved.
        const [b, s] = [await box(bar), await box(btn)];
        expect(Math.round(b.top - s.bottom)).toBe(4);
        expect(await gap()).toBeCloseTo(gapBefore, 1);
        release();
        await expect(page.locator('.toast-message').filter({ hasText: 'Imported 1 league!' })).toBeVisible();
        await expect(bar).toHaveCount(0);
        expect(state.unmocked, 'Sleeper URLs with no fixture').toEqual([]);
        await expectClean(page, state);
    });

    test('Matchup Simulator: the bar fills with the count, then the result replaces it', async ({ page }) => {
        const state = await openApp(page, '/lineup/');
        await seedMls(page);
        await showTab(page, 'lineup');
        // Every value the bar takes, as the page sets it.
        await page.evaluate(() => {
            window.__simValues = [];
            new MutationObserver((ms) => ms.forEach((m) => {
                if (m.target.matches?.('.m3-progress')) window.__simValues.push(Number(m.target.getAttribute('aria-valuenow')));
            })).observe(document.getElementById('monte-carlo-results'), { subtree: true, attributes: true, attributeFilter: ['aria-valuenow'] });
        });
        await page.click('#run-sim-btn');
        const bar = page.getByRole('progressbar', { name: 'Simulating matchups' });
        await expect(bar).toHaveAttribute('aria-valuemax', '10000', { timeout: 15_000 });
        await expect(page.locator('#monte-carlo-results .sim-progress-line')).toContainText('Simulating matchups…');
        await expect(bar).toHaveCount(0, { timeout: 15_000 });
        await expect(page.locator('#monte-carlo-results')).not.toBeEmpty();
        const values = await page.evaluate(() => window.__simValues);
        expect(values.length).toBeGreaterThan(1);
        expect(values.at(-1)).toBe(10000);
        expect([...values].sort((a, b) => a - b)).toEqual(values);
        // The bar moves every frame, but screen readers hear it only every quarter (some beep on every change).
        expect(values.every((v) => v % 2500 === 0), `values: ${values}`).toBe(true);
        await expectClean(page, state);
    });

    test('the loading shape: nothing for the first 200 ms, then a morphing shape in Material\'s sizes', async ({ page, browserName }) => {
        const state = await openApp(page, '/lineup/');
        await page.evaluate(async () => {
            const { loadingShape } = await import('/js/shared/ui/statusFeedback.js');
            document.body.insertAdjacentHTML('beforeend', `<div id="t48">${loadingShape()}</div><div id="t20">${loadingShape(20)}</div>`);
        });
        const shape = page.locator('#t48 .m3-loading');
        // Each animation held at a moment of our choosing: the fade-in, then the morph.
        const at = (ms) => shape.evaluate((el, t) => {
            for (const a of el.getAnimations({ subtree: true })) { a.pause(); a.currentTime = t; }
            return Number(getComputedStyle(el).opacity);
        }, ms);
        expect(await at(0)).toBe(0);
        expect(await at(190)).toBe(0);
        expect(await at(400)).toBe(1);
        const look = await page.evaluate(() => {
            const s = (id) => { const el = document.querySelector(`#${id} .m3-loading`); const b = getComputedStyle(el, '::before'); return [getComputedStyle(el).width, b.width, b.height, b.animationName, el.getAttribute('aria-hidden')]; };
            return { big: s('t48'), inline: s('t20') };
        });
        expect(look.big).toEqual(['48px', '38px', '38px', 'm3-loading-morph', 'true']);
        // 20 × 38 / 48 ≈ 15.83px: the same proportion inside a button.
        expect(look.inline[0]).toBe('20px');
        expect(parseFloat(look.inline[1])).toBeCloseTo(15.83, 1);
        expect(look.inline.slice(3)).toEqual(['m3-loading-morph', 'true']);
        // The turn is a transform on the box, so it runs on the compositor and keeps going while the page is busy
        // (Optimize All); the clip-path morph can't.
        await page.evaluate(() => { for (const a of document.querySelector('#t48 .m3-loading').getAnimations({ subtree: true })) a.play(); });
        expect(await shape.evaluate((el) => getComputedStyle(el).animationName)).toBe('m3-loading-in, m3-loading-turn');
        if (browserName === 'webkit') return expectClean(page, state); // no DevTools to ask about layers
        const cdp = await page.context().newCDPSession(page);
        let layers = [];
        cdp.on('LayerTree.layerTreeDidChange', (e) => { if (e.layers) layers = e.layers; });
        await cdp.send('DOM.enable');
        await cdp.send('LayerTree.enable');
        const { root } = await cdp.send('DOM.getDocument');
        const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: '#t48 .m3-loading' });
        const { node } = await cdp.send('DOM.describeNode', { nodeId });
        await expect.poll(async () => {
            const layer = layers.find((l) => l.backendNodeId === node.backendNodeId);
            if (!layer) return [];
            return (await cdp.send('LayerTree.compositingReasons', { layerId: layer.layerId })).compositingReasonIds;
        }).toContain('ActiveTransformAnimation');
        await expectClean(page, state);
    });

    test('a wait under 200 ms shows nothing; a longer one shows the shape (Optimize all)', async ({ page }) => {
        const state = await openApp(page, '/lineup/');
        await seedMls(page);
        await showTab(page, 'setup');
        // Every opacity a loading shape is drawn with, frame by frame, wherever it is.
        const watch = () => page.evaluate(() => {
            window.__shapeOpacities = [];
            const tick = () => {
                document.querySelectorAll('.m3-loading').forEach((el) => window.__shapeOpacities.push(Number(getComputedStyle(el).opacity)));
                window.__raf = requestAnimationFrame(tick);
            };
            tick();
        });
        const seen = () => page.evaluate(() => { cancelAnimationFrame(window.__raf); return window.__shapeOpacities; });

        // A 120 ms wait: the shape is in place for it, and never drawn.
        await watch();
        await page.evaluate(async () => {
            const { loadingShape } = await import('/js/shared/ui/statusFeedback.js');
            const host = document.createElement('div');
            host.innerHTML = loadingShape(20);
            document.body.appendChild(host);
            await new Promise((r) => setTimeout(r, 120));
            host.remove();
        });
        const quick = await seen();
        expect(quick.length).toBeGreaterThan(0);
        expect(Math.max(...quick)).toBe(0);

        // Optimize All held for 600 ms (its projections request): the shape shows in the button.
        const projections = gate();
        await page.route(/projections\/nfl\/regular/, projections.hold);
        await page.evaluate(async () => { const { State } = await import('/js/mls/state.js'); State.lineupProjections = { week: null, data: null, fetchedAt: 0 }; });
        // Past the 5 minutes the shared copy answers for (improvements Q2c).
        await page.clock.setFixedTime(new Date(FIXED_NOW.getTime() + 6 * 60 * 1000));
        await watch();
        await page.click('#optimizeAllBtn');
        await expect(page.locator('#optimizeAllBtn .m3-loading')).toHaveCount(1);
        await page.waitForTimeout(600);
        projections.release();
        await expect(page.locator('#optimizeAllBtn')).toContainText('Optimize all lineups');
        const held = await seen();
        expect(held[0]).toBe(0);
        expect(Math.max(...held)).toBe(1);
        await expectClean(page, state);
    });

    test('Reduce Motion: a still shape and a bar that doesn\'t ease', async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        const state = await openApp(page, '/lineup/');
        const look = await page.evaluate(async () => {
            const { loadingShape, createProgressBar } = await import('/js/shared/ui/statusFeedback.js');
            document.body.insertAdjacentHTML('beforeend', `<div id="rm">${loadingShape()}</div>`);
            const bar = createProgressBar('Test', 4);
            const waiting = createProgressBar('Waiting', null);
            document.body.append(bar, waiting);
            const el = document.querySelector('#rm .m3-loading');
            return {
                turn: getComputedStyle(el).animationName,
                segment: getComputedStyle(waiting, '::before').display,
                morph: getComputedStyle(el, '::before').animationName,
                shape: getComputedStyle(el, '::before').clipPath.startsWith('polygon('),
                bar: getComputedStyle(bar, '::before').transitionDuration,
                track: getComputedStyle(bar.querySelector('.m3-progress-track')).transitionDuration,
            };
        });
        // It still fades in after 200 ms; it doesn't turn or morph. The indeterminate bar is the track alone.
        expect(look).toEqual({ turn: 'm3-loading-in', segment: 'none', morph: 'none', shape: true, bar: '0s', track: '0s' });
        await expectClean(page, state);
    });
});
