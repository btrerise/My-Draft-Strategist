// The easter eggs (improvements E1, js/shared/ui/easterEggs.js): each trigger shows its surprise once, a near miss doesn't,
// and none shows during Live Sync, around your starters' games, over a dialog or while you type. Their rules (counting,
// the phrase, the wording) are unit-tested in tests/unit/easterEggs.test.mjs.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { openApp, expectClean, showTab, seedMls, confirmMdsPreview, routeScoreboard, RANKINGS_CSV, FIXED_NOW, FIXTURE_LEAGUE_ID, FIXTURE_LEAGUE2_ID, MOTION } from './helpers.mjs';

test.use(MOTION);

// The season being played, by the real clock: January and February belong to last year's.
const NOW_SEASON = FIXED_NOW.getFullYear(); // the page's clock, not this machine's
const APPS = [{ name: 'Draft Strategist', path: '/' }, { name: 'Lineup Strategist', path: '/lineup/' }];
const SAYS = 'You found the octopus. Eight taps, eight arms.';
const toast = (page) => page.locator('.mds-toast.show');
const ball = (page) => page.locator('.egg-throw');
const coach = (page) => page.locator('.egg-coach');
const octopus = (page) => coach(page).locator('.egg-octopus');
const tap = async (loc, n) => { for (let i = 0; i < n; i++) await loc.click(); };
// Counts every ball ever thrown: one flies for two seconds, which a slow machine could miss.
const countThrows = (page) => page.evaluate(() => {
    window.__throws = 0;
    new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.classList?.contains('egg-throw')) window.__throws++; })))
        .observe(document.body, { childList: true });
});
const throws = (page) => page.evaluate(() => window.__throws);

for (const app of APPS) {
    test.describe(app.name, () => {
        test('8 taps on "About this project": the octopus, once, until you leave the Guide', async ({ page }) => {
            const state = await openApp(page, app.path);
            await showTab(page, 'guide');
            const heading = page.locator('#aboutProjectTitle');
            await tap(heading, 7);
            await expect(coach(page)).toHaveCount(0);
            await tap(heading, 1);
            await expect(coach(page).locator('[role="status"]')).toHaveText(SAYS);
            await expect(octopus(page)).toHaveClass(/is-ready/);
            await expect(octopus(page)).toBeInViewport({ ratio: 0.9 });
            // All of him, clear of a phone's tab bar.
            await expect.poll(() => octopus(page).evaluate(el => {
                const r = el.getBoundingClientRect();
                const at = document.elementFromPoint(r.x + r.width / 2, r.bottom - 4);
                return !!at && !!at.closest('.about-project');
            })).toBe(true);
            await tap(heading, 8);
            await expect(coach(page)).toHaveCount(1);
            // The coach waves without lighting up.
            await expect(octopus(page).locator('.egg-lit')).toHaveCount(0);
            await expect(octopus(page).locator('.egg-arm')).toHaveCSS('animation-name', 'egg-wave');
            // It covers nothing: Share is still the thing under the pointer.
            await page.locator('.about-project .share-btn').click({ trial: true });
            await showTab(page, 'setup');
            await expect(coach(page)).toHaveCount(0);
            await expectClean(page, state);
        });

        test('once you have won a league, the coach turns into the champion, with your trophies', async ({ page }) => {
            const state = await openApp(page, app.path);
            const find = async () => { await showTab(page, 'guide'); await tap(page.locator('#aboutProjectTitle'), 8); };
            await page.evaluate(() => localStorage.setItem('mls_titles', '{"leagues":{"123":2025}}'));
            await find();
            // The coach first, with his own words.
            await expect(octopus(page)).toHaveClass(/is-coach is-ready/);
            await expect(coach(page)).toHaveText(SAYS);
            await expect(octopus(page)).toHaveClass(/is-champion/);
            await expect(coach(page)).toHaveText('You found the octopus. Eight taps, eight arms, one trophy. League title: 2025');
            // Lit while he waves, a plain line icon after; the coach is gone.
            await expect(octopus(page).locator('.egg-lit')).toHaveCSS('opacity', '1');
            await expect(octopus(page).locator('.egg-art-coach')).toHaveCSS('opacity', '0');
            await expect(octopus(page).locator('.egg-art-champion')).toHaveCSS('opacity', '1');
            await expect(octopus(page).locator('.egg-lit')).toHaveCSS('opacity', '0', { timeout: 8000 });
            // Saved data that can't be read: the coach, no error.
            await showTab(page, 'setup');
            await page.evaluate(() => localStorage.setItem('mls_titles', '{oops'));
            await page.waitForTimeout(2100);
            await find();
            await expect(octopus(page)).toHaveClass(/is-coach is-ready/);
            await expect(octopus(page)).not.toHaveClass(/is-winner/);
            await expectClean(page, state);
        });

        test('with more trophies than arms he says so, and all of it fits', async ({ page }) => {
            await page.emulateMedia({ reducedMotion: 'reduce' });
            await openApp(page, app.path);
            const seasons = [2021, 2022, 2022, 2023, 2023, 2024, 2024, 2025, 2025];
            await page.evaluate(list => localStorage.setItem('mls_titles', JSON.stringify({ leagues: Object.fromEntries(list.map((s, i) => [`l${i}`, s])) })), seasons);
            await showTab(page, 'guide');
            await tap(page.locator('#aboutProjectTitle'), 8);
            const says = coach(page).locator('.egg-coach-says');
            await expect(says).toHaveText('You found the octopus. Eight taps, eight arms, nine trophies. We’re going to need more arms. League titles: 2021, 2022\u00a0×2, 2023\u00a0×2, 2024\u00a0×2, 2025\u00a0×2');
            await expect(says).toBeInViewport({ ratio: 1 });
            expect(await says.evaluate(el => el.scrollWidth <= el.clientWidth && el.getBoundingClientRect().bottom < el.closest('.about-project').getBoundingClientRect().bottom)).toBe(true);
        });

        test('the version line: a message at 8 taps, purple and gold at 18', async ({ page }) => {
            const state = await openApp(page, app.path);
            const version = page.locator('#setupTab [data-action="tapVersion"]');
            await tap(version, 7);
            await expect(toast(page)).toHaveCount(0);
            await tap(version, 1);
            await expect(toast(page)).toContainText('You’ve unlocked… nothing. Everything was already unlocked.');
            await expect(toast(page)).not.toHaveClass(/toast-eighteen/);
            await tap(version, 10);
            await expect(toast(page)).toContainText('18. Best route-runner in football.');
            await expect(toast(page)).toHaveClass(/toast-eighteen/);
            // The next toast looks as usual.
            await page.evaluate(() => window.showToast('Saved'));
            await expect(toast(page)).toContainText('Saved');
            await expect(toast(page)).not.toHaveClass(/toast-eighteen/);
            await expectClean(page, state);
        });

        test('"hut hut hike" throws one football, and typing it does nothing else', async ({ page }) => {
            const state = await openApp(page, app.path);
            await countThrows(page);
            await page.evaluate(() => scrollTo(0, 0));
            await page.keyboard.type('hut hike');
            expect(await throws(page)).toBe(0);
            await page.keyboard.type('hut hut hike');
            await expect(ball(page)).toHaveCount(1);
            expect(await throws(page)).toBe(1);
            expect(await page.evaluate(() => [scrollY, getComputedStyle(document.querySelector('.egg-throw')).pointerEvents])).toEqual([0, 'none']);
            await expect(ball(page)).toHaveCount(0, { timeout: 6000 });
            await expectClean(page, state);
        });

        test('three quick taps on the logo throw it too; two, or slow ones, do not', async ({ page }) => {
            await openApp(page, app.path);
            await countThrows(page);
            const logo = page.locator('.hero-logo');
            await tap(logo, 2);
            await page.waitForTimeout(800);
            await tap(logo, 2);
            expect(await throws(page)).toBe(0);
            await page.waitForTimeout(800);
            // In one go, so a slow machine can't space them out.
            await logo.evaluate(el => { for (let i = 0; i < 3; i++) el.click(); });
            await expect.poll(() => throws(page)).toBe(1);
        });

        test('with Reduce Motion the octopus is just there and the ball fades in place', async ({ page }) => {
            await page.emulateMedia({ reducedMotion: 'reduce' });
            await openApp(page, app.path);
            await page.keyboard.type('hut hut hike');
            expect(await ball(page).locator('.egg-ball').evaluate(el => getComputedStyle(el).animationName)).toBe('egg-fade');
            await expect(ball(page)).toHaveCount(0, { timeout: 6000 });
            await showTab(page, 'guide');
            await tap(page.locator('#aboutProjectTitle'), 8);
            expect(await coach(page).locator('.egg-octopus, .egg-arm').evaluateAll(els => [...new Set(els.map(el => getComputedStyle(el).animationName))])).toEqual(['none']);

            // A winner sees the champion right away.
            await showTab(page, 'setup');
            await page.evaluate(() => localStorage.setItem('mls_titles', '{"leagues":{"1":2024,"2":2025}}'));
            await page.waitForTimeout(2100);
            await showTab(page, 'guide');
            await tap(page.locator('#aboutProjectTitle'), 8);
            await expect(octopus(page)).toHaveClass(/is-champion is-ready/);
            await expect(coach(page)).toHaveText('You found the octopus. Eight taps, eight arms, two trophies. League titles: 2024, 2025');
        });

        test('not in a text field, and not under a dialog', async ({ page }) => {
            await openApp(page, app.path);
            await countThrows(page);
            const field = page.locator(app.path === '/' ? '#csvPasteArea' : '#sleeperUsername');
            await field.click();
            await page.keyboard.type('hut hut hike');
            await expect(field).toHaveValue('hut hut hike');
            await field.blur();
            await page.evaluate(() => {
                const d = document.createElement('div');
                d.id = 'fakeDialog'; d.setAttribute('aria-modal', 'true'); d.textContent = 'A dialog';
                document.body.append(d);
            });
            await page.keyboard.type('hut hut hike');
            expect(await throws(page)).toBe(0);
            await page.evaluate(() => document.getElementById('fakeDialog').remove());
            await page.keyboard.type('hut hut hike');
            expect(await throws(page)).toBe(1);
        });

        test('Chrome filling in a field, a keydown with no key, logs no error', async ({ page }) => {
            const state = await openApp(page, app.path);
            await showTab(page, 'settings');
            await page.evaluate(() => {
                const field = document.createElement('input');
                document.getElementById('settingsTab').append(field);
                field.focus();
                field.dispatchEvent(new Event('keydown', { bubbles: true }));
                field.blur();
                document.body.dispatchEvent(new Event('keydown', { bubbles: true }));
            });
            await expectClean(page, state);
        });
    });
}

test('Draft Strategist: the T in "hut" does not filter tight ends, a T on its own still does; quiet during Live Sync', async ({ page }) => {
    await openApp(page, '/');
    await countThrows(page);
    await page.fill('#csvPasteArea', RANKINGS_CSV);
    await page.getByRole('button', { name: 'Process pasted data' }).click();
    await confirmMdsPreview(page);
    await showTab(page, 'tracker');
    const te = page.locator('[data-action="setPosFilter"][data-pos="TE"]');
    await page.evaluate(() => document.activeElement.blur());
    await page.keyboard.type('hut hut hike');
    expect(await throws(page)).toBe(1);
    await expect(te).toHaveAttribute('aria-pressed', 'false');
    await page.keyboard.press('t');
    await expect(te).toHaveAttribute('aria-pressed', 'true');
    await expect(ball(page)).toHaveCount(0, { timeout: 6000 });
    await page.evaluate(async () => { (await import('/js/mds/state.js')).State.autoSyncTimer = 1; });
    await page.keyboard.type('hut hut hike');
    expect(await throws(page)).toBe(1);
});

test('the Draft Recap names a kicker taken in round 1; without one it has no such line', async ({ page }) => {
    const [head, ...rows] = RANKINGS_CSV.trim().split('\n');
    const draft = async (csv, count) => {
        await page.fill('#csvPasteArea', csv);
        await page.getByRole('button', { name: 'Process pasted data' }).click();
        await confirmMdsPreview(page);
        await showTab(page, 'tracker');
        for (let i = 0; i < count; i++) await page.locator('#trackerTab .btn-mine').first().click();
        await showTab(page, 'team');
        await expect(page.locator('#draftRecapCard')).toBeVisible();
    };
    const state = await openApp(page, '/');
    const kicker = rows.find(r => /,"?WR/.test(r)).replace(/,"?WR\d*"?/, ',K').replace(/^([^,]*),[^,]*/, '$1,Brandon Aubrey');
    await draft([head, kicker, ...rows].join('\n'), 15);
    await expect(page.locator('.recap-bold-pick')).toHaveText('A kicker in round 1. Bold strategy. We respect it, but don’t recommend it.');
    await expectClean(page, state);
});

// Week 2's Sunday with every game over. gap: Fixture League's margin (you score 118).
const SUNDAY = new Date('2026-09-20T23:30:00Z');
const fixture = (name) => readFileSync(new URL(`./fixtures/sleeper/${name}`, import.meta.url), 'utf8');
const GAMES = [['BUF', 'BAL'], ['CIN', 'DAL'], ['LV', 'ATL'], ['DET', 'NYG'], ['HOU', 'PHI'], ['KC', 'DEN'], ['MIN', 'CHI']];
async function scoreboardDay(page, { gap, minnesota = 'post' }) {
    await page.clock.setFixedTime(SUNDAY);
    const state = await openApp(page, '/lineup/');
    await page.clock.setFixedTime(SUNDAY);
    await routeScoreboard(page, r => r.fulfill({ json: { events: GAMES.map(([a, b]) => ({
        date: a === 'MIN' && minnesota !== 'post' ? '2026-09-21T00:20:00Z' : '2026-09-20T17:00:00Z', status: { type: { state: a === 'MIN' ? minnesota : 'post' } },
        competitions: [{ competitors: [{ team: { abbreviation: a }, homeAway: 'away' }, { team: { abbreviation: b }, homeAway: 'home' }] }],
    })) } }));
    await page.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE_ID}/matchups/\\d+$`), r => {
        const m = JSON.parse(fixture('league-matchups-final.json'));
        m[1].points = m[0].points - gap;
        return r.fulfill({ json: m });
    });
    await seedMls(page);
    await showTab(page, 'scoreboard');
    return state;
}
const tile = (page) => page.locator('#thisWeekCard .mls-week-tile').first();
for (const [gap, line] of [[0.3, 'Won by 0.3. Whew.'], [-0.4, 'Lost by 0.4. That one stings.'], [8, null]]) {
    test(`the Scoreboard, a final matchup with a margin of ${gap}: ${line || 'no line'}`, async ({ page }) => {
        const state = await scoreboardDay(page, { gap });
        await expect(page.locator('#thisWeekCard .mls-week-status').first()).toHaveText('Final');
        await expect(tile(page)).toContainText('Rival Team');
        if (line) await expect(tile(page).locator('.egg-line')).toHaveText(line);
        else await expect(tile(page).locator('.egg-line')).toHaveCount(0);
        await expectClean(page, state);
    });
}
test('while a starter still has to play: no close-call line, and no surprises', async ({ page }) => {
    await scoreboardDay(page, { gap: 0.3, minnesota: 'pre' });
    await expect(page.locator('#thisWeekCard .mls-week-status').first()).toHaveText('Provisional');
    await expect(tile(page)).toContainText('Rival Team');
    await expect(page.locator('.egg-line')).toHaveCount(0);
    await countThrows(page);
    await page.evaluate(() => document.activeElement.blur());
    await page.keyboard.type('hut hut hike');
    expect(await throws(page)).toBe(0);
});

test('winning a league\'s final is saved for the octopus; reaching it is not', async ({ page }) => {
    let winner = null;
    const beforeGoto = async (p) => {
        await p.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE_ID}$`), r => {
            const l = JSON.parse(fixture('league.json'));
            l.settings = { ...l.settings, playoff_week_start: 2, playoff_round_type: 0 };
            return r.fulfill({ json: l });
        });
        await p.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE_ID}/winners_bracket$`), r => r.fulfill({ json: [{ r: 1, m: 1, p: 1, t1: 1, t2: 2, w: winner, l: winner ? 3 - winner : null }] }));
        await p.route(new RegExp(`sleeper\\.app/v1/league/${FIXTURE_LEAGUE_ID}/losers_bracket$`), r => r.fulfill({ json: [] }));
    };
    await openApp(page, '/lineup/', { beforeGoto });
    const titles = () => page.evaluate(() => localStorage.getItem('mls_titles'));
    const bracket = () => page.waitForResponse(/winners_bracket$/);
    await Promise.all([bracket(), seedMls(page)]);
    expect(await titles()).toBeNull();
    winner = 1;
    await Promise.all([bracket(), page.reload()]);
    await expect.poll(titles).toBe(JSON.stringify({ leagues: { [FIXTURE_LEAGUE_ID]: NOW_SEASON }, checked: {} }));
    // A stat correction gives the final to the other team.
    winner = 2;
    await Promise.all([bracket(), page.reload()]);
    await expect.poll(titles).toBe(JSON.stringify({ leagues: {}, checked: {} }));
});

// Titles from earlier seasons: user 900001's leagues in 2024 and 2025 (roster 1 is theirs), one still being played.
async function pastSeasons(page, { failing = () => false } = {}) {
    const year = NOW_SEASON;
    const asked = [];
    const league = (id, extra = {}) => ({ league_id: id, status: 'complete', settings: { type: 0 }, ...extra });
    const leagues = {
        2024: [league('won24'), league('lost24')],
        2025: [league('won25'), league('chop25', { settings: { type: 3 } }), league('empty25')],
        [year]: [league('live', { status: 'post_season' })],
    };
    const final = (w) => [{ r: 1, m: 1, p: 1, t1: 1, t2: 2, w, l: 3 - w }];
    const brackets = { won24: final(1), lost24: final(2), won25: final(1), chop25: [], empty25: [], live: final(1) };
    const roster = (roster_id, owner_id, eliminated = null) => ({ roster_id, owner_id, settings: { eliminated } });
    await page.route(/sleeper\.app\/v1\/(user\/900001\/leagues\/nfl\/\d+|league\/\w+\/(winners_bracket|rosters))$/, r => {
        const parts = new URL(r.request().url()).pathname.split('/');
        const [id, what] = parts[2] === 'user' ? [parts.at(-1), 'leagues'] : [parts[3], parts[4]];
        if (id === FIXTURE_LEAGUE_ID) return r.fallback();
        asked.push(`${what} ${id}`);
        if (failing(id)) return r.fulfill({ status: 500, body: '' });
        if (what === 'leagues') return r.fulfill({ json: leagues[id] || [] });
        return r.fulfill({ json: what === 'rosters' ? [roster(1, '900001'), roster(2, '900002', 9)] : brackets[id] });
    });
    return asked;
}
for (const app of APPS) {
    test(`${app.name}: the champion counts titles from earlier seasons, and asks about each season once`, async ({ page }) => {
        let down = true;
        let asked;
        await openApp(page, app.path, { beforeGoto: async (p) => { asked = await pastSeasons(p, { failing: (id) => down && id === 'won24' }); } });
        await page.evaluate(() => localStorage.setItem('mds_username', 'mds_test'));
        expect(asked).toEqual([]);
        const find = async () => { await showTab(page, 'guide'); await tap(page.locator('#aboutProjectTitle'), 8); };
        await find();
        // 2025's bracket league and its guillotine league; 2024's answer failed.
        await expect(coach(page)).toHaveText('You found the octopus. Eight taps, eight arms, two trophies. League titles: 2025\u00a0×2');
        await expect(octopus(page)).toHaveClass(/is-champion/);
        expect(asked).not.toContain('winners_bracket live');
        down = false;
        asked.length = 0;
        await showTab(page, 'setup');
        await page.waitForTimeout(2100);
        await find();
        await expect(coach(page)).toHaveText('You found the octopus. Eight taps, eight arms, three trophies. League titles: 2024, 2025\u00a0×2');
        // The seasons answered in full aren't asked about again; 2024 was open, and this year always is.
        // The Dashboard's rookie drafts (S74) ask for this year's leagues too, so those can be there twice.
        const thisYear = `leagues ${NOW_SEASON}`;
        expect(asked).toContain(thisYear);
        expect(asked.filter(a => a.startsWith('leagues') && a !== thisYear)).toEqual(['leagues 2024']);
        expect(asked).not.toContain('winners_bracket won25');
    });
}
test('a slow count does not hold the octopus up for long', async ({ page }) => {
    await openApp(page, '/', { beforeGoto: (p) => p.route(/leagues\/nfl\/\d+$/, () => {}) }); // never answers
    await page.evaluate(() => localStorage.setItem('mds_username', 'mds_test'));
    await showTab(page, 'guide');
    await tap(page.locator('#aboutProjectTitle'), 8);
    await expect(coach(page)).toHaveText('You found the octopus.');
    await expect(coach(page)).toHaveText(SAYS, { timeout: 8000 });
    await expect(octopus(page)).toHaveClass(/is-coach is-ready/);
});

// The champion banner on the Scoreboard. Both leagues' playoffs are one game, the final, in week 2: you score 118 in
// Fixture League and 130.4 in Second Fixture League. bracketW: the winner in Sleeper's brackets, null until it says.
async function titleDay(page, { gap = 12, gap2 = -9, bracketW = null, minnesota = 'post', week = 2, roundType = 0, season = '2026' } = {}) {
    await page.clock.setFixedTime(SUNDAY);
    const beforeGoto = async (p) => {
        if (week !== 2) await p.route(/sleeper\.app\/v1\/state\/nfl$/, r => r.fulfill({ json: { ...JSON.parse(fixture('state-nfl.json')), week, leg: week, display_week: week } }));
        for (const [id, file] of [[FIXTURE_LEAGUE_ID, 'league.json'], [FIXTURE_LEAGUE2_ID, 'league2.json']]) {
            await p.route(new RegExp(`sleeper\\.app/v1/league/${id}$`), r => {
                const l = JSON.parse(fixture(file));
                l.settings = { ...l.settings, playoff_week_start: 2, playoff_round_type: roundType };
                l.season = season;
                return r.fulfill({ json: l });
            });
            await p.route(new RegExp(`sleeper\\.app/v1/league/${id}/winners_bracket$`), r => r.fulfill({ json: [{ r: 1, m: 1, p: 1, t1: 1, t2: 2, w: bracketW, l: bracketW && 3 - bracketW }] }));
            await p.route(new RegExp(`sleeper\\.app/v1/league/${id}/losers_bracket$`), r => r.fulfill({ json: [] }));
        }
    };
    const state = await openApp(page, '/lineup/', { beforeGoto });
    await page.clock.setFixedTime(SUNDAY);
    await routeScoreboard(page, r => r.fulfill({ json: { events: GAMES.map(([a, b]) => ({
        date: '2026-09-20T17:00:00Z', status: { type: { state: a === 'MIN' ? minnesota : 'post' } },
        competitions: [{ competitors: [{ team: { abbreviation: a }, homeAway: 'away' }, { team: { abbreviation: b }, homeAway: 'home' }] }],
    })) } }));
    for (const [id, file, by] of [[FIXTURE_LEAGUE_ID, 'league-matchups-final.json', gap], [FIXTURE_LEAGUE2_ID, 'league2-matchups.json', gap2]]) {
        await page.route(new RegExp(`sleeper\\.app/v1/league/${id}/matchups/\\d+$`), r => {
            const m = JSON.parse(fixture(file));
            m.find(e => e.roster_id === 2).points = m.find(e => e.roster_id === 1).points - by;
            if (r.request().url().endsWith('/3')) m.forEach(e => { e.matchup_id = null; });
            return r.fulfill({ json: m });
        });
    }
    await seedMls(page);
    await page.fill('#sleeperLeagueId', FIXTURE_LEAGUE2_ID);
    await page.click('#mainSyncBtn');
    await expect(page.locator('#headerLeagueSelect option')).toHaveCount(2);
    await page.waitForLoadState('networkidle');
    await showTab(page, 'scoreboard');
    return state;
}
const banner = (page) => page.locator('#thisWeekCard .mls-champion');
const settled = async (page, status = 'Final') => {
    await expect(page.locator('#thisWeekCard .mls-week-status').first()).toHaveText(status);
    await expect(page.locator('#thisWeekCard .mls-week-tile').first()).toContainText('Rival Team');
};
test.describe('the champion banner', () => {
    test('names the league you won, once every game is final and before Sleeper\'s bracket says so', async ({ page }) => {
        const state = await titleDay(page);
        await settled(page);
        await expect(banner(page)).toHaveText('Champion You won the title in Fixture League.');
        await expectClean(page, state);
    });
    test('names both when you won two', async ({ page }) => {
        await titleDay(page, { gap2: 9 });
        await expect(banner(page)).toHaveText('Champion You won 2 titles: Fixture League and Second Fixture League.');
        await expect(banner(page)).toHaveCount(1);
    });
    test('not while a game is still on', async ({ page }) => {
        await titleDay(page, { minnesota: 'in' });
        await settled(page, 'Provisional');
        await expect(banner(page)).toHaveCount(0);
    });
    test('not when you lost', async ({ page }) => {
        await titleDay(page, { gap: -3 });
        await settled(page);
        await expect(banner(page)).toHaveCount(0);
    });
    test('Sleeper\'s bracket has the last word', async ({ page }) => {
        await titleDay(page, { bracketW: 2 });
        await settled(page);
        await expect(banner(page)).toHaveCount(0);
    });
    test('not halfway through a two-week final', async ({ page }) => {
        await titleDay(page, { roundType: 1 });
        await settled(page);
        await expect(banner(page)).toHaveCount(0);
    });
    test('not for a title from last season, which keeps its own year', async ({ page }) => {
        await titleDay(page, { bracketW: 1, season: '2025' });
        await settled(page);
        await expect(banner(page)).toHaveCount(0);
        expect(await page.evaluate(() => JSON.parse(localStorage.getItem('mls_titles')).leagues)).toEqual({ [FIXTURE_LEAGUE_ID]: 2025, [FIXTURE_LEAGUE2_ID]: 2025 });
    });
    for (const roundType of [0, 1, 2]) {
        test(`the close-call line in a playoff game, round type ${roundType}: ${roundType ? 'not in half of a two-week round' : 'as ever'}`, async ({ page }) => {
            await titleDay(page, { gap: 0.3, roundType });
            await settled(page);
            await expect(page.locator('#thisWeekCard .egg-line')).toHaveCount(roundType ? 0 : 1);
        });
    }
    test('still there the week after', async ({ page }) => {
        await titleDay(page, { week: 3 });
        await expect(page.locator('#thisWeekCard .mls-week-title')).toContainText('Week 3');
        await expect(banner(page)).toHaveText('Champion You won the title in Fixture League.');
    });
    test('a tap on its trophy brings out the octopus; another tap, or leaving the tab, sends him off', async ({ page }) => {
        const state = await titleDay(page);
        const trophy = banner(page).getByRole('button', { name: 'Trophy' });
        const champion = banner(page).locator('.egg-octopus.is-champion');
        await expect(trophy).toHaveAttribute('aria-expanded', 'false');
        await expect(champion).toHaveCount(0);
        await trophy.click();
        await expect(champion).toBeVisible();
        await expect(trophy).toHaveAttribute('aria-expanded', 'true');
        await expect(trophy).toBeFocused();
        await trophy.click();
        await expect(champion).toHaveCount(0);
        await trophy.press('Enter');
        await expect(champion).toBeVisible();
        await showTab(page, 'setup');
        await showTab(page, 'scoreboard');
        await expect(trophy).toBeVisible();
        await expect(champion).toHaveCount(0);
        await expectClean(page, state);
    });
});
