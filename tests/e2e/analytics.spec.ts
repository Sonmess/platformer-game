import { test, expect, type Page } from '@playwright/test';
import { GAME_OVER, LEVELS, LIVES, PLAYER, SETTINGS, TILE, TITLE, levelOf } from '../../src/config/constants';
import { GAME_VERSION } from '../../src/config/changelog';
import { skipEpilogue } from './flow';
import { GOAL, landmarks } from './landmarks';

// Anonymous statistics (M17 step 2, docs/gameplan.md "Katalóg udalostí"): src/systems/Analytics.ts listens to the bus
// and the page; in dev the records stay in memory and the test API lists them (`analytics.records`, as they would be sent).

// Level 1 landmarks: the first pit (cols 50–53, section A, before the first checkpoint) and the first checkpoint.
const FIRST_PIT = { x: 51 * TILE, y: 12 * TILE };
const CP = landmarks(1).CHECKPOINTS[0];
const AT_CP = { x: CP.x + CP.width / 2, y: CP.y + CP.height - TILE };

type Rec = { event: string; props: Record<string, string | number | boolean | null> };
const state = (page: Page) => page.evaluate(() => window.__game!.getState());
const wait = (page: Page, ms: number) => page.evaluate(m => window.__game!.wait(m), ms);
const records = (page: Page): Promise<Rec[]> => page.evaluate(() => window.__game!.getState().analytics.records);
const last = async (page: Page, event: string) => (await records(page)).filter(r => r.event === event).at(-1);
const teleport = (page: Page, p: { x: number; y: number }) => page.evaluate(([x, y]) => window.__game!.teleport(x, y), [p.x, p.y]);

async function startLevel1 (page: Page)
{
    await page.goto('/?play');
    await page.waitForFunction(() => window.__game?.getState().player?.onGround === true);
}

/** Falls into the first pit and waits until the death animation is over (respawn or game over). */
async function dieOnce (page: Page)
{
    const before = (await state(page)).deaths;
    await teleport(page, FIRST_PIT);
    await page.waitForFunction(d => window.__game!.getState().deaths === d + 1, before);
    await page.waitForFunction(() => {
        const s = window.__game!.getState();
        return s.scene === 'GameOver' || (s.player !== null && !s.player.dying);
    });
}

/** Makes the page look hidden or shown to the game and tells it, as the browser does when the tab or app changes. */
async function setHidden (page: Page, hidden: boolean)
{
    await page.evaluate(h => {
        Object.defineProperty(document, 'visibilityState', { value: h ? 'hidden' : 'visible', configurable: true });
        document.dispatchEvent(new Event('visibilitychange'));
    }, hidden);
}

test('the game start and the level start: only the common properties and the event\'s own', async ({ page }) => {
    await startLevel1(page);
    const s = await state(page);
    expect(s.analytics.on).toBe(true);
    const [start, level] = s.analytics.records;
    expect(start.event).toBe('game_start');
    expect(Object.keys(start.props).sort()).toEqual(['device', 'diff', 'lang', 'music', 'sfx', 'sid', 't', 'v']);
    expect(start.props).toMatchObject({ v: GAME_VERSION, lang: 'sk', diff: 'normal', device: 'desktop' });
    expect(start.props.sid).toMatch(/^[0-9a-f]{16}$/);
    expect(level).toEqual({ event: 'level_start', props: expect.objectContaining({ level: 'forest', n: 1, entry: 'new', lives: LIVES.START, runPoints: 0, sid: start.props.sid }) });
    expect(level.props.t).toBeGreaterThanOrEqual(start.props.t as number);
});

test('a death (section, column, cause), a checkpoint, the finished level', async ({ page }) => {
    await startLevel1(page);
    await dieOnce(page);
    const death = (await last(page, 'death'))!;
    expect(death.props).toMatchObject({ level: 'forest', section: 'A', cause: 'pit', lives: LIVES.START - 1 });
    expect(death.props.col).toBeGreaterThanOrEqual(49);
    expect(death.props.col).toBeLessThanOrEqual(54);
    expect(typeof death.props.row).toBe('number');
    expect(death.props).not.toHaveProperty('z');

    await teleport(page, AT_CP);
    await page.waitForFunction(() => window.__game!.getState().analytics.records.some(r => r.event === 'checkpoint'));
    expect((await last(page, 'checkpoint'))!.props).toMatchObject({ level: 'forest', section: 'B', deaths: 1 });

    await teleport(page, GOAL);
    await page.waitForFunction(() => window.__game!.getState().scene === 'LevelComplete');
    const done = (await last(page, 'level_complete'))!;
    expect(done.props).toMatchObject({ level: 'forest', deaths: 1, lives: LIVES.START - 1, livesStart: LIVES.START, treasuresTotal: 1 });
    expect(done.props.timeMs).toBeGreaterThan(0);
    expect(done.props.feathersTotal).toBeGreaterThan(0);
});

test('game over, then "retry": its choice and a level start with entry retry', async ({ page }) => {
    test.setTimeout(90_000);
    await startLevel1(page);
    for (let i = 0; i < LIVES.START; i++) await dieOnce(page);
    expect((await state(page)).scene).toBe('GameOver');
    expect((await last(page, 'game_over'))!.props).toMatchObject({ level: 'forest', section: 'A', deaths: LIVES.START });

    await wait(page, GAME_OVER.INPUT_DELAY_MS);
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => window.__game!.getState().player?.onGround === true);
    const events = (await records(page)).map(r => r.event);
    expect(events.slice(-3)).toEqual(['game_over', 'game_over_choice', 'level_start']);
    expect((await last(page, 'game_over_choice'))!.props).toMatchObject({ level: 'forest', choice: 'retry' });
    expect((await last(page, 'level_start'))!.props).toMatchObject({ level: 'forest', entry: 'retry' });
});

test('quitting from the pause, then leaving the page: where the player was and the time in view', async ({ page }) => {
    await startLevel1(page);
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => window.__game!.getState().pause?.screen === 'menu');
    await page.keyboard.press('q');
    await page.waitForFunction(() => window.__game!.getState().scene === 'Title');
    expect((await last(page, 'level_quit'))!.props).toMatchObject({ level: 'forest', section: 'A', deaths: 0 });

    await setHidden(page, true);
    let s = await state(page);
    const leave = s.analytics.records.at(-1)!;
    expect(leave.event).toBe('game_leave');
    expect(leave.props).toMatchObject({ reason: 'hidden', scene: 'Title', level: null, section: null });
    expect(leave.props.playMs).toBeGreaterThan(0);
    expect(s.analytics.queued).toBe(0);                     // everything went out as the page hid
    expect(s.analytics.batches).toBeGreaterThan(0);

    await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));     // right after hiding: no second one
    expect((await records(page)).filter(r => r.event === 'game_leave')).toHaveLength(1);

    await setHidden(page, false);
    await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));     // shown again, then closed
    s = await state(page);
    const leaves = s.analytics.records.filter(r => r.event === 'game_leave');
    expect(leaves).toHaveLength(2);
    expect(leaves[1].props.reason).toBe('pagehide');
    expect(leaves[1].props.playMs).toBeGreaterThanOrEqual(leaves[0].props.playMs as number);
});

test('the river: a crash is a death with z along the way, no column', async ({ page }) => {
    await page.goto('/?play=river');
    await page.waitForFunction(() => window.__game?.getState().river != null && window.__game!.getState().hud !== null);
    expect((await last(page, 'level_start'))!.props).toMatchObject({ level: 'river', n: levelOf('river'), entry: 'new' });
    await page.evaluate(() => window.__game!.teleport(0, 0));       // past the cast-off
    const rock = (await state(page)).river!.things.find(t => t.type === 'rock')!;
    await page.evaluate(([x, z]) => window.__game!.teleport(x, z), [rock.x, rock.z - 60]);
    await page.waitForFunction(() => window.__game!.getState().analytics.records.some(r => r.event === 'death'));
    const death = (await last(page, 'death'))!;
    expect(death.props).toMatchObject({ level: 'river', cause: 'crash', section: 'A' });
    expect(death.props.z).toBeGreaterThan(rock.z - 80);
    expect(death.props).not.toHaveProperty('col');
});

test('the bear\'s run: a fall into a crack is a death with z, no column', async ({ page }) => {
    await page.goto('/?play=bear');
    await page.waitForFunction(() => window.__game?.getState().chase != null && window.__game!.getState().hud !== null);
    expect((await last(page, 'level_start'))!.props).toMatchObject({ level: 'bear', n: levelOf('bear'), entry: 'new' });
    await page.evaluate(() => window.__game!.setChaseThings([{ type: 'crack', z: 300 }]));
    await page.evaluate(() => window.__game!.teleport(0, 200));
    await page.waitForFunction(() => window.__game!.getState().analytics.records.some(r => r.event === 'death'));
    const death = (await last(page, 'death'))!;
    expect(death.props).toMatchObject({ level: 'bear', cause: 'crack', section: 'A' });
    expect(death.props.z).toBeGreaterThan(250);
    expect(death.props.z).toBeLessThan(350);
    expect(death.props).not.toHaveProperty('col');
});

// ── M17 step 3: the golden fish and the end of the game ─────────────────────────────────────────────────────────────

test('a golden fish: its id and whether it is the first time; after a reload the same fish is not', async ({ page }) => {
    test.setTimeout(60_000);                                 // the level loads twice
    // The cave's secret room (secret.spec.ts): from the floor right of the crack, walking left takes the fish.
    const room = landmarks(levelOf('cave')).SECRETS[0];
    const outside = { x: room.x + room.width + 2.5 * TILE, y: 15 * TILE - PLAYER.HEIGHT / 2 };
    const takeFish = async () => {
        await page.goto('/?play=cave');
        await page.waitForFunction(() => window.__game?.getState().player?.onGround === true);
        await teleport(page, outside);
        await page.waitForFunction(() => window.__game!.getState().player!.onGround);
        await page.evaluate(() => window.__game!.hold(['left']));
        await page.waitForFunction(() => window.__game!.getState().analytics.records.some(r => r.event === 'treasure'));
        await page.evaluate(() => window.__game!.release(['left']));
        return (await last(page, 'treasure'))!;
    };
    const first = await takeFish();
    expect(first.props).toMatchObject({ level: 'cave', id: 'level2:0', firstTime: true });
    expect(first.props.levelMs).toBeGreaterThan(0);
    const again = await takeFish();                          // a new page load: the fish is back, already remembered
    expect(again.props).toMatchObject({ level: 'cave', id: 'level2:0', firstTime: false });
});

test('the end of the game: the door shuts behind the cat, the run\'s time, difficulty, points and lives', async ({ page }) => {
    const last_ = LEVELS.length;
    await page.goto(`/?play=${last_}`);
    await page.waitForFunction(() => window.__game?.getState().player?.onGround === true);
    const goal = landmarks(last_).GOAL;
    await teleport(page, { x: goal.x - 20, y: goal.y - PLAYER.HEIGHT / 2 });
    await page.waitForFunction(() => window.__game!.getState().analytics.records.some(r => r.event === 'ending'));
    const s = await state(page);
    expect(s.home!.phase).toBe('closing');
    const ending = s.analytics.records.at(-1)!;
    expect(ending.event).toBe('ending');
    expect(ending.props).toMatchObject({ runDiff: 'normal', lives: LIVES.START, runPoints: s.totalPoints });
    expect(ending.props.runTimeMs).toBeGreaterThan(0);
    await skipEpilogue(page);
});

// ── M17 step 4: the Settings switch, and browsers that ask not to be tracked ───────────────────────────────────────

/** A real key press, then a moment (input is sampled per frame). */
const key = async (page: Page, k: string) => { await page.keyboard.press(k); await wait(page, 60); };

/** In a level: the pause's Settings, down to the statistics row. */
async function pauseStatsRow (page: Page)
{
    await key(page, 'Escape');
    await page.waitForFunction(() => window.__game!.getState().pause?.screen === 'menu');
    for (const k of ['ArrowDown', 'ArrowDown', 'Enter']) await key(page, k);
    for (let i = 0; i < 5; i++) await key(page, 'ArrowDown');
    expect((await state(page)).pause!.settingsRow).toBe('stats');
}

test('switched off on the title: nothing more is recorded, also after a reload; switched on in the pause, it records again', async ({ page }) => {
    test.setTimeout(60_000);
    await page.goto('/');
    await page.waitForFunction(() => window.__game?.getState().scene === 'Title');
    await wait(page, TITLE.INPUT_DELAY_MS);
    for (const k of ['ArrowUp', 'ArrowUp', 'ArrowUp', 'Enter']) await key(page, k);       // Settings (Badges, About after it)
    for (let i = 0; i < 5; i++) await key(page, 'ArrowDown');
    let s = await state(page);
    expect(s.title!.settings.row).toBe('stats');
    expect(s.title!.screenLines).toEqual(expect.arrayContaining([TITLE.TEXT.STATS_ROW, `<  ${TITLE.TEXT.STATS.on}  >`]));
    const before = s.analytics.records.length;
    expect(before).toBeGreaterThan(0);                                              // game_start
    await key(page, 'Enter');
    s = await state(page);
    expect(s.settings.stats).toBe(false);
    expect(s.analytics).toMatchObject({ enabled: false, queued: 0 });
    expect(s.title!.screenLines).toContain(`<  ${TITLE.TEXT.STATS.off}  >`);
    expect(await page.evaluate(k => JSON.parse(localStorage.getItem(k) ?? 'null'), SETTINGS.STORAGE_KEY)).toMatchObject({ stats: false });

    await startLevel1(page);                                                         // a new page load: still off
    expect((await state(page)).settings.stats).toBe(false);
    await dieOnce(page);
    await setHidden(page, true);
    await setHidden(page, false);
    expect((await state(page)).analytics.records).toEqual([]);                      // no start, no death, no leave

    await pauseStatsRow(page);
    await key(page, 'ArrowRight');
    expect((await state(page)).settings.stats).toBe(true);
    await key(page, 'Escape');                                                       // back to the pause menu
    await key(page, 'Escape');                                                       // and on
    await page.waitForFunction(() => !window.__game!.getState().paused);
    await dieOnce(page);
    expect((await records(page)).map(r => r.event)).toEqual(['death']);
});

test('switched off in the pause: what waited is dropped, and leaving the level records nothing', async ({ page }) => {
    await startLevel1(page);
    expect((await state(page)).analytics.queued).toBe(2);                           // game_start, level_start (a batch is 20)
    await pauseStatsRow(page);
    await key(page, 'Enter');
    const s = await state(page);
    expect(s.settings.stats).toBe(false);
    expect(s.analytics.queued).toBe(0);
    const n = s.analytics.records.length;
    await key(page, 'q');
    await page.waitForFunction(() => window.__game!.getState().scene === 'Title');
    expect((await records(page)).length).toBe(n);                                   // no level_quit
});

test('a browser with Global Privacy Control starts with the statistics off; the player can still switch them on', async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'globalPrivacyControl', { get: () => true, configurable: true }));
    await startLevel1(page);
    let s = await state(page);
    expect(s.settings.stats).toBe(false);
    expect(s.analytics).toMatchObject({ enabled: false, records: [] });
    await pauseStatsRow(page);
    await key(page, 'Enter');
    expect((await state(page)).settings.stats).toBe(true);
    await page.reload();                                                             // the choice is saved and wins over GPC
    await page.waitForFunction(() => window.__game?.getState().player?.onGround === true);
    s = await state(page);
    expect(s.settings.stats).toBe(true);
    expect(s.analytics.records.map(r => r.event)).toEqual(['game_start', 'level_start']);
});
