// Touch targets (improvements M2): on every tab of both apps and T-Score with the fixture data, on a phone
// held upright (375px) and on its side (844x390, improvements M16), every visible
// control can be tapped anywhere in a 48x48px square on it (Material 3's 48dp target). The small ones get it from
// the invisible ::after in css/base.css ("TOUCH TARGETS"). Measured by hit-testing (document.elementFromPoint), so it
// sees those hit areas, and it fails when a neighbour's hit area takes a point: two targets can't share a spot. A control
// may fall short only if it's on ALLOW below, with the reason. It must still never lose part of its own visible box to a
// neighbour's hit area ("covered"), allowlisted or not.
//
// DISCOVER=1 prints every control that falls short, allowlisted or not, with what took each missed point.
import { test, expect } from '@playwright/test';
import {
    callApp, openApp, stubInSeasonSheets, showTab, showTScoreTab, seedMds, seedMls, loadMlsRankings,
    MDS_TABS, MLS_TABS, TSCORE_TABS,
    MOTION,
} from './helpers.mjs';

test.use(MOTION);

// Its two sizes are the point of this spec, so it runs once, under the phone project.
test.beforeEach(({}, info) => test.skip(info.project.name !== 'phone', 'sets its own sizes; runs under the phone project only'));

// Controls allowed under 48x48px, each with its reason (the selector the control matches).
const ALLOW = [
    // Not targets of their own.
    { sel: '[data-inline-link]', why: "a link inside a sentence (WCAG 2.5.8's inline exception)" },
    { sel: '.mls-finder-link', why: "Trade Finder in the Trade Analyzer's results: a link inside a sentence, near FantasyCalc's (U5)" },
    // Can't carry an invisible area.
    { sel: 'input:not([type=checkbox]), select, textarea', why: "text fields and selects (44 to 45px tall; Draft Strategist's header draft menu 32px) can't have an ::after; growing them changes how every form looks (LOG M2, for the owner)" },
    { sel: '.mls-lc-status > .tooltip-container, .mls-power-table td .tooltip-container', why: "League card status chips and Power Rankings cells: position: static so their tooltip is placed against the card or table, which an ::after would follow too" },
    // Neighbours closer than 48px on purpose (the owner's calls, and M16).
    { sel: '.mls-root-player', why: "the Scoreboard's player rows: 40 to 44px tall and 2px apart, each row's full width its target; the owner kept them close (M16)" },
    { sel: '#trackerTab .badge-legend-link', why: "the Tracker's Badges link: 6px between the search card above it and the position filters below" },
    { sel: '.tscore-sort', why: "T-Score's column headers: each one's area is its whole header cell, over 48px high, but a column of two-digit numbers is only about 40px wide; widening them pushed the Top-50's labels off a phone's screen (T4)" },
    { sel: '.lineup-slot .mls-pts-btn', why: "a phone's Lineup row: the points sit 2px above its swap button, which has the 48px; the player's name, far bigger, opens the same card (F47)" },
    { sel: '.player-name-btn', why: "a player's name opens his card (U3a). It's a word in a row, list or sentence, as a link in a sentence is, 8px taller than its line; rows and their own buttons sit closer than 48px. On a phone's Lineup row it has the whole column (tests/player-card.spec.mjs)" },
    { sel: '.mls-rank-dual-tip, .mls-gap-chip', why: "a dynasty league's Roster row: the In-Season | Dyn badge 3px above the gap chip; each only explains itself (not in this spec's fixture; mls-now-and-later.spec.mjs clicks both)" },
    { sel: '#trackerSyncToggle, #boardSyncToggle', why: "Live Sync on the Tracker and the Board, drawn at 85% (an inline transform): an area past them blurred the scaled switch, so they keep their size; their label beside them toggles them too" },
];

// How far from the centre of its 48px square a control is tried: a pixel in, since Chromium rounds
// a tap to a whole pixel and two 48px rows can touch (M16). WebKit rounds the boxes too, which can move an edge by one (W7).
const REACH = { webkit: 22.5 };

// Runs in the page: { short, covered } for every visible control. A control is "short" when a point of the 48x48px
// square centred on it lands on something else; "covered" when a point just inside its own box lands on another control.
function measure([discover, scope, reach]) {
    const SEL = 'button, a[href], input:not([type=hidden]), select, textarea, summary, [role=button], [role=tab], [role=switch], [tabindex]:not([tabindex="-1"])';
    const vw = innerWidth, vh = innerHeight;
    const describe = (el) => {
        const id = el.id ? '#' + el.id : '';
        const cls = [...el.classList].slice(0, 3).map(c => '.' + c).join('');
        const text = (el.getAttribute('aria-label') || el.textContent || el.placeholder || '').trim().replace(/\s+/g, ' ').slice(0, 30);
        return `${el.tagName.toLowerCase()}${id}${cls} "${text}"`;
    };
    // A link shown inline among other words of its paragraph is "inside a sentence".
    const inline = (el) => {
        if (el.tagName !== 'A' || getComputedStyle(el).display !== 'inline' || !el.parentElement) return false;
        const own = el.textContent.trim();
        return own.length > 0 && el.parentElement.textContent.replace(own, '').trim().length > 0;
    };
    const fixedOrSticky = (el) => {
        for (let e = el; e && e !== document.body; e = e.parentElement) {
            const p = getComputedStyle(e).position;
            if (p === 'fixed' || p === 'sticky') return true;
        }
        return false;
    };
    // Does a tap at (x, y) reach el? Its own box or a child, its label, or (for the "i" icon) its tooltip container.
    const reaches = (el, x, y) => {
        const hit = document.elementFromPoint(Math.min(Math.max(x, 0), vw - 1), Math.min(Math.max(y, 0), vh - 1));
        if (!hit || el.contains(hit)) return [true];
        const label = hit.closest('label');
        if (label && (label.control === el || label.contains(el))) return [true];
        // The space around it does the same thing (a league card's header, F34).
        const act = el.dataset.action && hit.closest('[data-action]');
        if (act && act.dataset.action === el.dataset.action && act.dataset.leagueId === el.dataset.leagueId && act.contains(el)) return [true];
        const tt = el.closest('.tooltip-container');
        if (tt && tt.contains(hit) && !hit.closest('.tooltip-text')) return [true];
        return [false, hit];
    };
    const controls = [...document.querySelectorAll(scope ? `${scope} :is(${SEL})` : SEL)].filter(el =>
        !el.matches('.skip-link') && el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
        && !el.closest('[inert], [aria-hidden="true"], .tooltip-text') && (scope || !el.closest('#mds-toast')));
    // Fixed and sticky ones first, before anything scrolls (the bars can move while a scroll settles).
    window.scrollTo({ top: 0, behavior: 'instant' });
    controls.sort((a, b) => fixedOrSticky(b) - fixedOrSticky(a));
    const short = [], covered = [];
    for (const el of controls) {
        if (!fixedOrSticky(el)) el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
        const r = el.getBoundingClientRect();
        if (r.width <= 2 || r.height <= 2) continue; // visually hidden (file inputs behind their buttons)
        if (r.bottom < 0 || r.top > vh || r.right < 0 || r.left > vw) continue; // a closed drawer, or a pane scrolled away
        if (inline(el)) el.setAttribute('data-inline-link', '');
        const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        const name = (hit) => discover ? `=${describe(hit)}` : '';
        // The 48px square may sit off-centre (a close button grows away from what it closes, a pair splits its gap
        // unevenly): try it centred, then pushed to either side in quarter steps, as far as the control still fills it.
        const ax = Math.abs(24 - r.width / 2), ay = Math.abs(24 - r.height / 2);
        const pushes = [0, 0.25, -0.25, 0.5, -0.5, 0.75, -0.75, 1, -1];
        let miss = null;
        for (const px of pushes) for (const py of pushes) {
            const dx = px * ax, dy = py * ay;
            if (miss && !miss.length) break;
            const sx = cx + dx, sy = cy + dy, m = [];
            for (const [where, x, y] of [['left', sx - reach, sy], ['right', sx + reach, sy], ['top', sx, sy - reach],
                ['bottom', sx, sy + reach], ['top-left', sx - reach, sy - reach], ['bottom-right', sx + reach, sy + reach],
                ['top-right', sx + reach, sy - reach], ['bottom-left', sx - reach, sy + reach]]) {
                const [ok, hit] = reaches(el, x, y);
                if (!ok) m.push(where + name(hit));
            }
            if (!miss || m.length < miss.length) miss = m;
        }
        const lost = [];
        const ix = Math.min(2, r.width / 4), iy = Math.min(2, r.height / 4);
        for (const [where, x, y] of [['centre', cx, cy], ['left edge', r.left + ix, cy], ['right edge', r.right - ix, cy],
            ['top edge', cx, r.top + iy], ['bottom edge', cx, r.bottom - iy]]) {
            const [ok, hit] = reaches(el, x, y);
            // Only another control counts: an overlay or a later card painted on top isn't this measurement's business.
            // A Scoreboard row's name lies on the row on purpose: his name opens his card, the rest of the row his leagues.
            const other = !ok && !(el.matches('.mls-root-player') && hit.closest('.player-name-btn')) && hit.closest(SEL);
            if (other && !other.contains(el)) lost.push(`${where} by ${describe(other)}`);
        }
        const size = `${Math.round(r.width)}x${Math.round(r.height)}`;
        if (miss.length) { el.setAttribute('data-target-short', ''); short.push({ control: describe(el), size, miss: miss.join(' ') }); }
        if (lost.length) covered.push({ control: describe(el), size, lost: lost.join('; ') });
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
    return { short, covered };
}

async function check(page, where, scope = null) {
    // Let every animation that ends (a tab's fade-in, a toast sliding in) finish first. T-Score's tabs switch without a
    // View Transition, so nothing else waits for their fade-in (css/base.css, .tab-content.active): measured on its first
    // frame, the tab is at opacity 0, checkVisibility() drops all of its controls, and the tab is measured only when a
    // frame happens to pass first (improvements F20: why the Research links' overlap failed about 1 run in 30).
    // Endless ones (a spinner) are left running.
    await page.evaluate(() => Promise.all(document.getAnimations()
        .filter(a => !a.effect.target?.closest('.tab-content:not(.active)')) // in a hidden tab they wait for it to show (S43)
        .filter(a => a.playState === 'running' && Number.isFinite(a.effect?.getComputedTiming().endTime))
        .map(a => a.finished.catch(() => {}))));
    // Toasts come and go with timing; their close button is measured on its own (scope '#mds-toast').
    const hide = await page.addStyleTag({ content: scope ? '/* measuring the toast */' : '#mds-toast { display: none !important; }' });
    const { short, covered } = await page.evaluate(measure, [!!process.env.DISCOVER, scope, REACH[page.context().browser().browserType().name()] ?? 23]);
    const allowed = await page.evaluate((sel) => {
        const marked = [...document.querySelectorAll('[data-target-short]')];
        marked.forEach(e => e.removeAttribute('data-target-short'));
        return marked.map(e => e.matches(sel));
    }, ALLOW.map(a => a.sel).join(', '));
    // A hit area must never reach past the screen's edge: the page would scroll sideways.
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    await hide.evaluate(t => t.remove());
    expect.soft(wide, `${where} scrolls sideways (a hit area past the screen's edge?)`).toBeLessThanOrEqual(0);
    if (process.env.DISCOVER) {
        for (const s of short) console.log(`${where}\t${s.size}\t${s.miss}\t${s.control}`);
        for (const c of covered) console.log(`${where}\tCOVERED ${c.size}\t${c.lost}\t${c.control}`);
        return;
    }
    expect.soft(short.filter((_, i) => !allowed[i]), `controls under 48x48px on ${where} (give it a hit area, or an ALLOW entry with its reason)`).toEqual([]);
    expect.soft(covered, `controls partly covered by a neighbour's hit area on ${where}`).toEqual([]);
}

for (const [held, viewport] of [['upright', { width: 375, height: 812 }], ['on its side', { width: 844, height: 390 }]]) test.describe(`a phone ${held}`, () => {
test.use({ viewport, hasTouch: true });

test('Draft Strategist: every control has a 48px target', async ({ page }) => {
    test.setTimeout(60_000);
    await openApp(page, '/');
    for (const tab of MDS_TABS) { await showTab(page, tab); await check(page, `MDS empty ${tab}`); }
    await showTab(page, 'setup');
    await seedMds(page);
    for (const tab of ['tracker', 'team', 'board']) { await showTab(page, tab); await check(page, `MDS draft ${tab}`); }
});

// openApp above shows every field of the draft form at once; these are the three forms people see (improvements S42).
test('Draft Strategist: each way to add a draft has 48px targets', async ({ page }) => {
    await openApp(page, '/', { setupFolds: 'default' });
    await callApp(page, 'showSetupForms');
    await page.locator('#setupDraftCard > summary').click();
    await check(page, 'MDS add by username', '#setupDraftCard');
    for (const way of ['Use a draft link or ID', 'Track one by hand']) {
        await page.getByRole('button', { name: way }).click();
        await check(page, `MDS ${way}`, '#setupDraftCard');
    }
});

test('Lineup Strategist: every control has a 48px target', async ({ page }) => {
    test.setTimeout(60_000);
    await openApp(page, '/lineup/');
    await check(page, 'MLS empty setup');
    await seedMls(page);
    await loadMlsRankings(page);
    await expect(page.locator('#mds-toast .toast-dismiss-btn')).toBeVisible(); // "Weekly Rankings loaded successfully!"
    await check(page, 'the toast', '#mds-toast');
    for (const tab of MLS_TABS) { await showTab(page, tab); await check(page, `MLS ${tab}`); }
    // Folds the tabs leave closed (improvements S35, round 7): Settings page's FAAB Bids, opened and turned on, so its
    // Conservative / Aggressive buttons are measured; and a toast with an action button ("Turn on").
    await showTab(page, 'settings');
    await page.locator('#faabBidsToggle').check();
    await expect(page.locator('#faabStyleOptions')).toBeVisible();
    await page.locator('#faabSettingsGroup').scrollIntoViewIfNeeded();
    await check(page, 'MLS FAAB bids settings', '#faabSettingsGroup');
    await page.evaluate(async () => (await import('/js/shared/ui/toast.js')).showToast('Need help with FAAB bids?', { action: { label: 'Turn on', onClick: () => {} } }));
    await expect(page.locator('#mds-toast .toast-action-btn')).toBeVisible();
    await check(page, 'a toast with an action', '#mds-toast');
});

// What the tabs' first view doesn't show (M16's review).
test('Lineup Strategist: rows and modes the tabs open without', async ({ page }) => {
    await openApp(page, '/lineup/');
    await seedMls(page);
    await loadMlsRankings(page);
    // Scout's other two modes, whose Clear sits between the Badges link and the "i".
    await showTab(page, 'scout');
    for (const mode of ['auto', 'list']) {
        await page.locator(`#waiverCard .segmented-btn[data-mode="${mode}"]`).click();
        await expect(page.locator('#waiverCard [data-action="clearWaiverScout"]')).toBeVisible();
        await check(page, `Scout's ${mode} mode`, '#waiverCard .card-header');
    }
    // The Trade Analyzer's two sides line up when they're side by side.
    const [get, give] = await page.locator('.mls-trade-form-sides .trade-group-header').evaluateAll(els => els.map(e => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y }; }));
    if (give.x !== get.x) expect.soft(give.y).toBeCloseTo(get.y, 0);
    // A taxi squad row has points and no swap button: they stay inside the row, in line with the others.
    await page.evaluate(async () => {
        const { State } = await import('/js/mls/state.js');
        State.leagues.find(l => l.name === 'Fixture League').roster.find(p => p.name === 'Garrett Wilson').isTaxi = true;
    });
    await showTab(page, 'lineup');
    await callApp(page, 'renderLineupUI');
    const ends = await page.locator('.lineup-slot.taxi-row').evaluateAll(rows => rows.map(r => {
        const box = r.getBoundingClientRect(), css = getComputedStyle(r);
        return r.querySelector('.mls-pts-btn').getBoundingClientRect().right - (box.right - parseFloat(css.paddingRight) - parseFloat(css.borderRightWidth));
    }));
    expect(ends).toHaveLength(1);
    expect(ends[0]).toBeLessThanOrEqual(4.5); // a phone's chevron hangs 4px past the column
});

test('T-Score: every control has a 48px target', async ({ page }) => {
    // The tab strip glides to the picked tab (js/tscore/main.js, showNavButton). Measured mid-glide, a tab half past the left
    // edge read as covered by its neighbour. With Reduce Motion the strip jumps, in the frame after the click.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openApp(page, '/t-score/', { beforeGoto: (p) => stubInSeasonSheets(p) });
    await expect(page.locator('#inSeasonBody tr')).toHaveCount(22);
    for (const tab of TSCORE_TABS) {
        await showTScoreTab(page, tab);
        await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
        await check(page, `T-Score ${tab}`);
    }
});

});
