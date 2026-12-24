// Share roster on the Roster tab (improvements S39): your roster grouped by position, with team, bye and injury, taxi
// and IR marked, as an image (drawn when the sheet opens, then shared in the tap) or as text. Your ranks only with the
// "Show my ranks" switch. Checked with navigator.share stubbed (files and text), and absent (save and copy instead),
// and with the drawing library unreachable (the text still works).
//
// Your Fixture League roster: QB 1 (Allen), RB 1 (Henry), WR 7, TE 3, K 1, DEF 1.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test, expect } from '@playwright/test';
import { openApp, expectClean, showTab, seedMls, loadMlsRankings } from './helpers.mjs';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const HTML2CANVAS = readFileSync(here('./node_modules/html2canvas/dist/html2canvas.min.js'), 'utf8');
const serveHtml2Canvas = (page) => page.route(/^https:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\/html2canvas\/1\.4\.1\/html2canvas\.min\.js$/,
    (route) => route.fulfill({ status: 200, contentType: 'text/javascript', body: HTML2CANVAS }));

// A share sheet that takes files and text, recording what it was given; or none at all. The clipboard records too.
const WITH_SHARE = `
    window.__shared = [];
    navigator.canShare = (data) => !!data;
    navigator.share = async (data) => { window.__shared.push({ text: data.text || null, files: (data.files || []).map(f => ({ name: f.name, type: f.type, size: f.size })) }); };
`;
const WITHOUT_SHARE = `
    Object.defineProperty(Navigator.prototype, 'share', { value: undefined, configurable: true });
    Object.defineProperty(Navigator.prototype, 'canShare', { value: undefined, configurable: true });
`;
const CLIPBOARD = `
    window.__copied = [];
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => { window.__copied.push(t); } }, configurable: true });
`;
const open = (page, script) => openApp(page, '/lineup/', { beforeGoto: (p) => p.addInitScript(script + CLIPBOARD) });

// The fixture with one Q, one taxi and one IR-slot player, as a sync would leave them.
async function markStatuses(page) {
    await page.evaluate(async () => {
        const { State } = await import('/js/mls/state.js');
        const roster = State.leagues.find(l => l.leagueId === State.activeLeagueId).roster;
        roster.find(p => p.name === 'Justin Jefferson').inj = 'Q';
        roster.find(p => p.name === 'A.J. Brown').isTaxi = true;
        Object.assign(roster.find(p => p.name === 'George Kittle'), { isReserve: true, inj: 'IR' });
    });
}

const sheet = (page) => page.locator('.mls-roster-share-sheet');
const imageBtn = (page) => sheet(page).locator('[data-roster-share="image"]');
const textBtn = (page) => sheet(page).locator('[data-roster-share="text"]');

const FIXTURE_TEXT = `Fixture League (Redraft 1QB PPR): my roster (14)

QB (1)
Josh Allen, BUF, bye 7

RB (1)
Derrick Henry, BAL, bye 13

WR (7)
Ja'Marr Chase, CIN, bye 6
Justin Jefferson, MIN, bye 6, Q
CeeDee Lamb, DAL, bye 14
Puka Nacua, LAR, bye 11
Amon-Ra St. Brown, DET, bye 6
A.J. Brown, PHI, bye 10, taxi
Garrett Wilson, NYJ, bye 13

TE (3)
Brock Bowers, LV, bye 13
Trey McBride, ARI, bye 14
George Kittle, SF, bye 8, IR

K (1)
Justin Tucker, BAL, bye 13

DEF (1)
Baltimore Ravens, BAL, bye 13

Shared from My Lineup Strategist: https://mydraftstrategist.com/lineup/?ref=share`;

test.describe('Share roster', () => {
    test('shares the drawn image and the text through the share sheet; ranks only when switched on', async ({ page }) => {
        const state = await open(page, WITH_SHARE);
        await serveHtml2Canvas(page);
        await seedMls(page);
        await loadMlsRankings(page);
        await markStatuses(page);
        await showTab(page, 'roster');

        const btn = page.locator('#shareRosterBtn');
        await expect(btn).toBeVisible();
        await expect(btn).toHaveAttribute('data-umami-event', 'Share');
        await expect(btn).toHaveAttribute('data-umami-event-where', 'roster');
        await btn.click();

        await expect(sheet(page)).toBeVisible();
        await expect(imageBtn(page)).toHaveText('Share image');
        await expect(textBtn(page)).toHaveText('Share text');
        // The image is drawn before the tap: a 480px card at scale 2.
        const img = sheet(page).locator('.mls-roster-share-img');
        await expect(img).toBeVisible();
        expect(await img.evaluate(i => i.naturalWidth)).toBe(960);
        await expect(imageBtn(page)).toBeEnabled();

        await imageBtn(page).click();
        await expect.poll(() => page.evaluate(() => window.__shared.length)).toBe(1);
        const [shot] = await page.evaluate(() => window.__shared);
        expect(shot.files).toHaveLength(1);
        expect(shot.files[0]).toMatchObject({ name: 'Fixture_League_Week_2_Roster_MLS.png', type: 'image/png' });
        expect(shot.files[0].size).toBeGreaterThan(10000);

        await textBtn(page).click();
        await expect.poll(() => page.evaluate(() => window.__shared.length)).toBe(2);
        expect((await page.evaluate(() => window.__shared))[1].text).toBe(FIXTURE_TEXT);

        // Show my ranks: each line leads with your position rank and tier; unranked players say UR.
        await sheet(page).locator('#rosterShareRanks').check();
        await expect(imageBtn(page)).toBeEnabled();
        await textBtn(page).click();
        await expect.poll(() => page.evaluate(() => window.__shared.length)).toBe(3);
        const ranked = (await page.evaluate(() => window.__shared))[2].text.split('\n');
        expect(ranked).toContain('WR2 T1: Justin Jefferson, MIN, bye 6, Q');
        expect(ranked).toContain('UR: Justin Tucker, BAL, bye 13');
        expect(await page.evaluate(() => window.__copied)).toEqual([]);
        await expectClean(page, state);
    });

    test('without a share sheet: saves the image and copies the text', async ({ page }) => {
        const state = await open(page, WITHOUT_SHARE);
        await serveHtml2Canvas(page);
        await seedMls(page);
        await loadMlsRankings(page);
        await markStatuses(page);
        await showTab(page, 'roster');
        await page.locator('#shareRosterBtn').click();

        await expect(imageBtn(page)).toHaveText('Save image');
        await expect(textBtn(page)).toHaveText('Copy text');
        await expect(imageBtn(page)).toBeEnabled();
        const download = page.waitForEvent('download');
        await imageBtn(page).click();
        expect((await download).suggestedFilename()).toBe('Fixture_League_Week_2_Roster_MLS.png');

        await textBtn(page).click();
        await expect.poll(() => page.evaluate(() => window.__copied)).toEqual([FIXTURE_TEXT]);
        await expect(textBtn(page)).toHaveText('Copied!');
        await expectClean(page, state);
    });

    test("when the image can't be drawn, says so and the text still shares", async ({ page }) => {
        const state = await open(page, WITH_SHARE); // helpers.mjs aborts the html2canvas request
        await seedMls(page);
        await showTab(page, 'roster');
        await page.locator('#shareRosterBtn').click();
        await expect(sheet(page)).toContainText("Couldn't draw the image");
        // No rankings loaded: no ranks switch.
        await expect(sheet(page).locator('#rosterShareRanks')).toHaveCount(0);
        await expect(imageBtn(page)).toBeDisabled();
        await textBtn(page).click();
        await expect.poll(() => page.evaluate(() => window.__shared.length)).toBe(1);
        // Without rankings, each position is in name order.
        expect((await page.evaluate(() => window.__shared))[0].text).toContain('WR (7)\nA.J. Brown, PHI, bye 10\nAmon-Ra St. Brown');
        await expectClean(page, state);
    });

    test('no button without a roster', async ({ page }) => {
        const state = await open(page, WITH_SHARE);
        await showTab(page, 'roster');
        await expect(page.locator('#shareRosterBtn')).toBeHidden();
        await expectClean(page, state);
    });
});

// Another team's roster, from its Power Rankings row (improvements S66). The sync keeps only who has each player, so the
// team comes from Sleeper on the tap.
const ROSTERS_RE = /api\.sleeper\.app\/v1\/league\/\d+\/rosters$/;
const RIVAL = 'Rival Team';
const teamBtn = (page, owner) => page.locator(`.mls-power-share[data-owner="${owner}"]`);

test.describe("Share another team's roster", () => {
    test('a row shares that team: its players, injury, taxi and IR, ranks only when switched on', async ({ page }) => {
        const state = await open(page, WITH_SHARE);
        await serveHtml2Canvas(page);
        await seedMls(page);
        await loadMlsRankings(page);
        await showTab(page, 'roster');
        await expect(page.locator('.mls-power-share')).toHaveCount(2);
        // Since the sync, this team put one player on its taxi squad and one on IR.
        await page.route(ROSTERS_RE, async (route) => {
            const rosters = JSON.parse(readFileSync(here('./fixtures/sleeper/league-rosters.json'), 'utf8'));
            Object.assign(rosters[1], { taxi: [rosters[1].players[0]], reserve: [rosters[1].players[1]] });
            await route.fulfill({ json: rosters });
        });

        const btn = teamBtn(page, RIVAL);
        await expect(btn).toHaveAccessibleName(`Share roster: ${RIVAL}`);
        await expect(btn).toHaveAttribute('data-umami-event-where', 'power-rankings');
        await btn.click();
        await expect(sheet(page).locator('.sheet-title')).toHaveText(`Share ${RIVAL}'s roster`);
        await expect(sheet(page).locator('.mls-roster-share-img')).toHaveAttribute('alt', `${RIVAL}'s roster as an image`);

        await imageBtn(page).click();
        await expect.poll(() => page.evaluate(() => window.__shared.length)).toBe(1);
        expect((await page.evaluate(() => window.__shared))[0].files[0].name).toBe('Rival_Team_Week_2_Roster_MLS.png');
        await textBtn(page).click();
        await expect.poll(() => page.evaluate(() => window.__shared.length)).toBe(2);
        const text = (await page.evaluate(() => window.__shared))[1].text;
        expect(text).toMatch(new RegExp(`^Fixture League \\(Redraft 1QB PPR\\): ${RIVAL}'s roster \\(14\\)\n`));
        expect(text).toMatch(/Bijan|McCaffrey/);
        expect(text).not.toContain('Justin Jefferson'); // yours
        expect(text.match(/, taxi$/gm)).toHaveLength(1);
        expect(text.match(/, IR$/gm)).toHaveLength(1);
        expect(text).not.toMatch(/^\w+: /m);

        await sheet(page).locator('#rosterShareRanks').check();
        await expect(imageBtn(page)).toBeEnabled();
        await textBtn(page).click();
        await expect.poll(() => page.evaluate(() => window.__shared.length)).toBe(3);
        expect((await page.evaluate(() => window.__shared))[2].text).toMatch(/^(RB\d+( T\d+)?|UR): /m);
        // Nothing more is saved with the league.
        expect(await page.evaluate(() => JSON.stringify(localStorage).includes('sharedTeam'))).toBe(false);
        await expectClean(page, state);
    });

    // Saved before the sync kept teams' names (S21), or restored from an old backup; an ownerless team is "Unknown Team".
    for (const name of [RIVAL, 'Unknown Team']) test(`a league saved without its teams' names still finds the team (${name})`, async ({ page }) => {
        const state = await open(page, WITH_SHARE);
        await seedMls(page);
        await loadMlsRankings(page);
        await page.evaluate(async ([from, to]) => {
            const { State } = await import('/js/mls/state.js');
            const league = State.leagues[0];
            delete league.teamNames;
            for (const [clean, owner] of Object.entries(league.globalRosterMap)) if (owner === from) league.globalRosterMap[clean] = to;
            (await import('/js/mls/power/rosterCard.js')).refreshPowerRankings();
        }, [RIVAL, name]);
        await showTab(page, 'roster');
        await teamBtn(page, name).click();
        await expect(textBtn(page)).toBeEnabled();
        await textBtn(page).click();
        await expect.poll(() => page.evaluate(() => window.__shared.length)).toBe(1);
        expect((await page.evaluate(() => window.__shared))[0].text).toContain(`${name}'s roster (14)`);
        await expectClean(page, state);
    });

    test("Sleeper can't be reached: says so, and Try again gets it; closing meanwhile leaves nothing behind", async ({ page }) => {
        await open(page, WITH_SHARE);
        await serveHtml2Canvas(page);
        await seedMls(page);
        await loadMlsRankings(page);
        await showTab(page, 'roster');
        await page.route(ROSTERS_RE, (route) => route.abort());
        await teamBtn(page, RIVAL).click();
        await expect(sheet(page)).toContainText("Couldn't get this roster from Sleeper");
        await expect(imageBtn(page)).toBeDisabled();
        await expect(textBtn(page)).toBeDisabled();
        // The ranks switch has nothing to draw yet.
        await sheet(page).locator('#rosterShareRanks').check();
        await expect(sheet(page)).toContainText("Couldn't get this roster from Sleeper");

        await page.unroute(ROSTERS_RE);
        await sheet(page).getByRole('button', { name: 'Try again' }).click();
        await expect(sheet(page).locator('.mls-roster-share-img')).toBeVisible();
        await expect(textBtn(page)).toBeEnabled();
        await page.keyboard.press('Escape');
        await expect(sheet(page)).toHaveCount(0);
        await expect(teamBtn(page, RIVAL)).toBeFocused();
    });

    test('a team with no players says so; your own row is Share roster', async ({ page }) => {
        const state = await open(page, WITH_SHARE);
        await serveHtml2Canvas(page);
        await seedMls(page);
        await loadMlsRankings(page);
        await showTab(page, 'roster');
        await page.route(ROSTERS_RE, (route) => route.fulfill({ json: [{ roster_id: 2, owner_id: '900002', players: null }] }));
        await teamBtn(page, RIVAL).click();
        await expect(sheet(page)).toContainText('This team has no players right now.');
        await expect(textBtn(page)).toBeDisabled();
        await page.keyboard.press('Escape');
        await expect(sheet(page)).toHaveCount(0);

        await teamBtn(page, 'You').click();
        await expect(sheet(page).locator('.sheet-title')).toHaveText('Share your roster');
        await textBtn(page).click();
        await expect.poll(() => page.evaluate(() => window.__shared.length)).toBe(1);
        expect((await page.evaluate(() => window.__shared))[0].text).toContain('my roster (14)');
        await expectClean(page, state);
    });
});
