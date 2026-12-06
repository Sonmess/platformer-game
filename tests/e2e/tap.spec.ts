import { test, expect, type Page } from '@playwright/test';
import { ENDING, GAME, GAME_OVER, HUD, LEVELS, PAUSE, PROGRESS, RESULTS, SETTINGS, STORY, TAP, TITLE, TOUCH, levelOf } from '../../src/config/constants';
import { landmarks } from './landmarks';
import { skipEpilogue, skipStory } from './flow';

// Screens by tapping (M9 step 3), on an emulated phone held sideways: the title menu, Controls and Settings, the pause,
// the results, game over and the ending — every one of them can be got through with taps alone, and the hints speak of
// tapping. Taps hit the centres the test API lists (`taps`), so the specs follow the layout.

test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });

const state = (page: Page) => page.evaluate(() => window.__game!.getState());
const wait = (page: Page, ms: number) => page.evaluate(m => window.__game!.wait(m), ms);

/** Taps a point given in game pixels. */
async function tapAt (page: Page, x: number, y: number)
{
    const r = await page.evaluate(() => { const b = document.querySelector('canvas')!.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; });
    await page.touchscreen.tap(r.x + x * r.w / GAME.WIDTH, r.y + y * r.h / GAME.HEIGHT);
    await wait(page, 80);
}

/** Taps the target `name` of scene `scene` (waits until it is shown). */
async function tap (page: Page, scene: string, name: string)
{
    await page.waitForFunction(([s, n]) => !!window.__game!.getState().taps[s]?.[n], [scene, name] as const);
    const at = (await state(page)).taps[scene][name];
    await tapAt(page, at.x, at.y);
}

test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.waitForFunction(() => window.__game?.getState().scene === 'Title');
    await wait(page, TITLE.INPUT_DELAY_MS);
});

test('the title by tapping: an item opens at once, the level line steps the level, the hints speak of tapping', async ({ page }) => {
    let s = await state(page);
    expect(s.title!.screenLines).toEqual([]);
    expect(Object.keys(s.taps.Title)).toEqual(expect.arrayContaining(['play', 'controls', 'settings', 'level-left', 'level-right']));

    await tap(page, 'Title', 'controls');
    s = await state(page);
    expect(s.title!.menu).toEqual({ screen: 'controls', item: 'controls' });
    for (const row of TITLE.TEXT.CONTROLS_TOUCH) if (row.text) expect(s.title!.screenLines).toContain(row.text);
    expect(s.title!.screenLines).toContain(TITLE.TEXT.BACK_TOUCH);
    await tap(page, 'Title', `back-${TITLE.TEXT.CONTROLS_ITEM}`);
    expect((await state(page)).title!.menu.screen).toBe('menu');

    const dusk = levelOf('dusk');
    await page.evaluate(([k, v]) => localStorage.setItem(k, v), [PROGRESS.STORAGE_KEY, String(dusk)]);
    await page.reload();
    await page.waitForFunction(() => window.__game?.getState().scene === 'Title');
    await wait(page, TITLE.INPUT_DELAY_MS);
    await tap(page, 'Title', 'level-left');
    expect((await state(page)).title!.selected).toBe(dusk - 1);
    await tap(page, 'Title', 'level-right');
    expect((await state(page)).title!.selected).toBe(dusk);
    await tap(page, 'Title', 'play');
    await skipStory(page);
    await page.waitForFunction(n => window.__game!.getState().scene === 'Game' && window.__game!.getState().levelNumber === n, dusk);
    expect((await state(page)).hud!.meowReady).toBe(true);
});

test('the story by tapping: a tap = the whole sentence, the next one; "Preskočiť" skips the scene and the level opening', async ({ page }) => {
    await tap(page, 'Title', 'play');
    await page.waitForFunction(() => window.__game!.getState().scene === 'Story');
    await wait(page, STORY.INPUT_DELAY_MS);
    const story = () => page.evaluate(() => window.__game!.getState().story!);
    const skip = (await state(page)).taps.Story.skip;
    expect(skip.x).toBeGreaterThan(GAME.WIDTH * 0.75);                  // in the top-right corner, over the sky
    expect(skip.y).toBeLessThan(STORY.BAND.Y / 2);
    await tapAt(page, GAME.WIDTH / 2, GAME.HEIGHT / 2);
    expect(await story()).toMatchObject({ line: 0, typed: true });
    await tapAt(page, GAME.WIDTH / 2, GAME.HEIGHT / 2);
    expect((await story()).line).toBe(1);
    await tap(page, 'Story', 'skip');
    await page.waitForFunction(() => window.__game!.getState().scene === 'Game');
    expect((await state(page)).cutscene).toMatchObject({ id: 'forest-wake' });

    // Level 1's opening: no cross and no buttons, only "Preskočiť" under the dialogue box.
    await page.waitForFunction(() => window.__game!.getState().touch.mode === 'scene');
    let s = await state(page);
    expect(s.taps.Touch.skip.y).toBeGreaterThan(TAP.SKIP.LEVEL_TOP);
    expect(s.touch.held).toEqual([]);
    await tap(page, 'Touch', 'skip');
    await page.waitForFunction(() => window.__game!.getState().cutscene === null);
    s = await state(page);
    expect(s.cutsceneLog.ended.at(-1)).toEqual({ id: 'forest-wake', skipped: true });
    expect(s.touch.mode).toBe('level');
    expect(s.taps.Touch?.skip).toBeUndefined();

    // A scene with lines: a tap shows the line whole, the next tap goes on; the cat does not move meanwhile.
    await page.waitForFunction(() => window.__game!.getState().player?.onGround === true);
    const x = (await state(page)).player!.x;
    await page.evaluate(() => window.__game!.playCutscene('taps', [{ do: 'say', text: 'wake' }, { do: 'say', text: 'owlPrey', who: 'owl' }]));
    await page.waitForFunction(() => window.__game!.getState().cutscene?.line?.text === 'wake');
    await wait(page, 100);
    await tapAt(page, GAME.WIDTH / 2, GAME.HEIGHT / 2);
    let line = (await state(page)).cutscene!.line!;
    expect(line.shown).toBe(line.length);
    await tapAt(page, GAME.WIDTH / 2, GAME.HEIGHT / 2);
    await page.waitForFunction(() => window.__game!.getState().cutscene?.line?.text === 'owlPrey');
    await tap(page, 'Touch', 'skip');
    await page.waitForFunction(() => window.__game!.getState().cutscene === null);
    s = await state(page);
    expect(s.cutsceneLog.ended.at(-1)).toEqual({ id: 'taps', skipped: true });
    expect(Math.abs(s.player!.x - x)).toBeLessThan(1);
    expect(s.paused).toBe(false);                                       // the skip is not the pause
});

test('Settings by tapping: a bar sets the volume where it is tapped; clearing asks, Yes clears; back', async ({ page }) => {
    await page.evaluate(k => localStorage.setItem(k, '4'), PROGRESS.STORAGE_KEY);
    await page.reload();
    await page.waitForFunction(() => window.__game?.getState().scene === 'Title');
    await wait(page, TITLE.INPUT_DELAY_MS);
    await tap(page, 'Title', 'settings');
    const bar = (await state(page)).taps.Title['bar-music'];
    const C = TITLE.SETTINGS.CELL, x0 = TITLE.SETTINGS.BAR_X;
    await tapAt(page, x0 + 2.5 * (C.W + C.GAP), bar.y);                       // in the third cell
    expect((await state(page)).settings.music).toBe(3);
    await tapAt(page, x0 + 0.5, bar.y);                                         // at its left edge: off
    expect((await state(page)).settings.music).toBe(1);
    const sfx = (await state(page)).taps.Title['bar-sfx'];
    await tapAt(page, x0 + (SETTINGS.STEPS - 0.5) * (C.W + C.GAP), sfx.y);     // the last cell: full
    expect((await state(page)).settings.sfx).toBe(SETTINGS.STEPS);

    await tap(page, 'Title', 'settings-clear');
    expect((await state(page)).title!.settings).toMatchObject({ asking: true, yes: false });
    await tap(page, 'Title', 'no');
    expect((await state(page)).title!.settings.asking).toBe(false);
    expect((await state(page)).title!.unlocked).toBe(4);
    await tap(page, 'Title', 'settings-clear');
    await tap(page, 'Title', 'yes');
    expect((await state(page)).title!.unlocked).toBe(1);
    expect((await state(page)).title!.screenLines).toContain(TITLE.TEXT.SETTINGS_HINT_TOUCH);
    await tap(page, 'Title', 'settings-back');
    expect((await state(page)).title!.menu).toEqual({ screen: 'menu', item: 'settings' });
});

test('in a level: the HUD says just "mňau"; the pause has buttons to go on and to leave', async ({ page }) => {
    await tap(page, 'Title', 'play');
    await skipStory(page);
    await page.waitForFunction(() => window.__game!.getState().player?.onGround === true);
    const B = TOUCH.LAYOUT.buttons;
    await tapAt(page, B.pause.x, B.pause.y);
    await page.waitForFunction(() => window.__game!.getState().paused);
    expect(Object.keys((await state(page)).taps.Pause ?? {})).toEqual(expect.arrayContaining(['resume', 'quit']));
    await tap(page, 'Pause', 'resume');
    await page.waitForFunction(() => !window.__game!.getState().paused);
    await tapAt(page, B.pause.x, B.pause.y);
    await page.waitForFunction(() => window.__game!.getState().paused);
    await tap(page, 'Pause', 'quit');
    await page.waitForFunction(() => window.__game!.getState().scene === 'Title');
    expect(PAUSE.TEXT.RESUME_BUTTON).toBeTruthy();
    expect(HUD.MEOW_LABEL_TOUCH).toBe('mňau');
});

test('the results by tapping: on, again, or the title', async ({ page }) => {
    const L1 = landmarks(1);
    await tap(page, 'Title', 'play');
    await skipStory(page);
    await page.waitForFunction(() => window.__game!.getState().player?.onGround === true);
    const finish = async () => {
        await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [L1.GOAL.x, L1.GOAL.y]);
        await page.waitForFunction(() => window.__game!.getState().scene === 'LevelComplete');
        await wait(page, RESULTS.INPUT_DELAY_MS);
    };
    await finish();
    await tap(page, 'LevelComplete', 'replay');
    await page.waitForFunction(() => window.__game!.getState().scene === 'Game' && window.__game!.getState().levelNumber === 1);
    await finish();
    await tap(page, 'LevelComplete', 'next');
    await page.waitForFunction(() => window.__game!.getState().scene === 'Game' && window.__game!.getState().levelNumber === 2);
    await skipStory(page);                                                     // level 2's slide (M12 step 7)
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [landmarks(2).GOAL.x, landmarks(2).GOAL.y]);
    await page.waitForFunction(() => window.__game!.getState().scene === 'LevelComplete');
    await wait(page, RESULTS.INPUT_DELAY_MS);
    await tap(page, 'LevelComplete', 'title');
    await page.waitForFunction(() => window.__game!.getState().scene === 'Title');
});

test('game over by tapping: try again, or the title', async ({ page }) => {
    test.setTimeout(60_000);
    await tap(page, 'Title', 'play');
    await skipStory(page);
    await page.waitForFunction(() => window.__game!.getState().player?.onGround === true);
    const gameOver = async () => {
        for (let i = 0; i < 3; i++) {
            const d = (await state(page)).deaths;
            await page.evaluate(() => window.__game!.teleport(51 * 16, 12 * 16));      // level 1's first pit
            await page.waitForFunction(k => window.__game!.getState().deaths > k, d);
            if (i < 2) await page.waitForFunction(() => !window.__game!.getState().player!.dying);
        }
        await page.waitForFunction(() => window.__game!.getState().scene === 'GameOver');
        await wait(page, GAME_OVER.INPUT_DELAY_MS);
    };
    await gameOver();
    await tap(page, 'GameOver', 'retry');
    await page.waitForFunction(() => window.__game!.getState().scene === 'Game' && window.__game!.getState().lives === 3);
    await page.waitForFunction(() => window.__game!.getState().player?.onGround === true);
    await gameOver();
    await tap(page, 'GameOver', 'title');
    await page.waitForFunction(() => window.__game!.getState().scene === 'Title');
});

test('"Mačka je doma!": a tap anywhere goes to the title; the hint says so', async ({ page }) => {
    await page.goto(`/?play=${LEVELS.length}`);
    await page.waitForFunction(() => window.__game?.getState().player?.onGround === true);
    const { GOAL } = landmarks(LEVELS.length);
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [GOAL.x, GOAL.y]);
    await page.waitForFunction(() => window.__game!.getState().scene === 'Story');
    await wait(page, STORY.INPUT_DELAY_MS);
    await tapAt(page, GAME.WIDTH / 2, GAME.HEIGHT / 2);                 // a tap = the whole sentence of the epilogue
    expect((await page.evaluate(() => window.__game!.getState().story))?.typed).toBe(true);
    await skipEpilogue(page);
    await wait(page, ENDING.INPUT_DELAY_MS);
    await tapAt(page, GAME.WIDTH / 2, GAME.HEIGHT / 2);
    await page.waitForFunction(() => window.__game!.getState().scene === 'Title');
});
