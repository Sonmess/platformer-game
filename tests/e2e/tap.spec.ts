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

test('the title for thumbs (M19): Play a big button, the level by its arrow buttons only, the rest a 2 × 2 grid', async ({ page }) => {
    await page.evaluate(([k, v]) => localStorage.setItem(k, v), [PROGRESS.STORAGE_KEY, '4']);
    await page.reload();
    await page.waitForFunction(() => window.__game?.getState().scene === 'Title');
    await wait(page, TITLE.INPUT_DELAY_MS);
    const T = TITLE.MENU.TOUCH, cx = GAME.WIDTH / 2;
    let s = await state(page);
    const t = s.taps.Title;
    expect(t.play).toEqual({ x: cx, y: T.PLAY.Y });
    expect(t.controls.y).toBe(t.settings.y);
    expect(t.badges.y).toBe(t.about.y);
    expect(t.badges.y).toBeGreaterThan(t.controls.y);
    expect(t.controls.x).toBeLessThan(cx);
    expect(t.settings.x).toBeGreaterThan(cx);
    expect(t['level-left'].x).toBeLessThan(cx - T.PLAY.W / 2 + T.ARROW.W);
    expect(t['level-right']).toBeUndefined();                           // on the last level open
    // Play is at least ~8 mm high on a phone (CSS px ≈ 0.18 mm): 44 CSS px.
    const scale = await page.evaluate(() => document.querySelector('canvas')!.getBoundingClientRect().height) / GAME.HEIGHT;
    expect(T.PLAY.H * scale).toBeGreaterThanOrEqual(44);
    // The level line between the arrows is no button: a tap there changes nothing.
    await tapAt(page, cx, T.LEVEL_Y);
    s = await state(page);
    expect(s.title!.selected).toBe(4);
    expect(s.scene).toBe('Title');
    await tap(page, 'Title', 'level-left');
    expect((await state(page)).title!.selected).toBe(3);
    // A tap near Play's bottom edge (where the level line's halves were) still plays.
    await tapAt(page, cx + T.PLAY.W / 2 - 6, T.PLAY.Y + T.PLAY.H / 2 - 3);
    await page.waitForFunction(() => window.__game!.getState().scene !== 'Title');
});

test('the title by tapping: an item opens at once, the level line steps the level, the hints speak of tapping', async ({ page }) => {
    let s = await state(page);
    expect(s.title!.screenLines).toEqual([]);
    expect(Object.keys(s.taps.Title)).toEqual(expect.arrayContaining(['play', 'controls', 'settings', 'badges', 'about']));
    expect(s.taps.Title['level-left']).toBeUndefined();                 // one level open: no arrows (M19)
    expect(s.taps.Title['level-right']).toBeUndefined();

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

    // On a phone the rows are more than fit (M19): the arrow scrolls the last ones into view.
    while ((await state(page)).taps.Title['settings-down']) await tap(page, 'Title', 'settings-down');
    await tap(page, 'Title', 'settings-stats');                                // the statistics (M17): a tap switches them
    expect((await state(page)).settings.stats).toBe(false);
    await tap(page, 'Title', 'stats-value');
    expect((await state(page)).settings.stats).toBe(true);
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
    const B = { pause: TOUCH.SPEC.pause };          // game px, where it was since M9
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

test('the results by tapping (M19): again on the left, on on the right, no title (the pause leads there)', async ({ page }) => {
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
    let t = (await state(page)).taps.LevelComplete;
    expect(Object.keys(t).sort()).toEqual(['next', 'replay']);
    expect(t.replay.x).toBeLessThan(GAME.WIDTH / 2);
    expect(t.next.x).toBeGreaterThan(GAME.WIDTH / 2);
    await tap(page, 'LevelComplete', 'replay');
    await page.waitForFunction(() => window.__game!.getState().scene === 'Game' && window.__game!.getState().levelNumber === 1);
    await finish();
    await tap(page, 'LevelComplete', 'next');
    await page.waitForFunction(() => window.__game!.getState().scene === 'Game' && window.__game!.getState().levelNumber === 2);
    await skipStory(page);                                                     // level 2's slide (M12 step 7)
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [landmarks(2).GOAL.x, landmarks(2).GOAL.y]);
    await page.waitForFunction(() => window.__game!.getState().scene === 'LevelComplete');
    await wait(page, RESULTS.INPUT_DELAY_MS);
    t = (await state(page)).taps.LevelComplete;
    expect(t.title).toBeUndefined();
    await page.keyboard.press('Escape');                                       // Esc still leads to the title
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
    const t = (await state(page)).taps.GameOver;
    expect(t.title.x).toBeLessThan(GAME.WIDTH / 2);                            // M19: try again under the right thumb
    expect(t.retry.x).toBeGreaterThan(GAME.WIDTH / 2);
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


test('About by tapping: the page names turn the pages, a link opens, the arrows and a swipe scroll the changes; back', async ({ page }) => {
    await page.evaluate(() => {
        const w = window as unknown as { __opened: string[] };
        w.__opened = [];
        window.open = ((url?: string | URL) => { w.__opened.push(String(url)); return null; }) as typeof window.open;
    });
    expect(Object.keys((await state(page)).taps.Title)).toContain('about');
    await tap(page, 'Title', 'about');
    let s = await state(page);
    expect(s.title!.menu).toEqual({ screen: 'about', item: 'about' });
    expect(s.title!.screenLines).toContain(TITLE.TEXT.BACK_TOUCH);
    expect(s.title!.screenLines).toContain(TITLE.TEXT.ABOUT.HINT_TOUCH);
    expect(s.title!.about!.lines).toContain(TITLE.TEXT.ABOUT.PHOTO_LABEL);      // the empty photo frame, until there is a photo

    await tap(page, 'Title', 'about-contact');
    s = await state(page);
    expect(s.title!.about!.page).toBe('contact');
    expect(s.title!.screenLines).toContain(TITLE.TEXT.ABOUT.HINT_LINKS_TOUCH);
    await tap(page, 'Title', 'link-github');
    expect((await state(page)).title!.about!.item).toBe('github');
    expect(await page.evaluate(() => (window as unknown as { __opened: string[] }).__opened)).toEqual(['https://github.com/Sonmess']);

    await tap(page, 'Title', 'about-changes');
    s = await state(page);
    expect(s.title!.about!.page).toBe('changes');
    expect(s.title!.screenLines).toContain(TITLE.TEXT.ABOUT.HINT_SCROLL_TOUCH);
    expect(s.taps.Title['scroll-up']).toBeUndefined();                         // at the top: only the arrow down
    await tap(page, 'Title', 'scroll-down');
    expect((await state(page)).title!.about!.scroll).toBe(TITLE.ABOUT.SCROLL_STEP);
    await tap(page, 'Title', 'scroll-up');
    expect((await state(page)).title!.about!.scroll).toBe(0);

    // A swipe up over the list scrolls it down by as much as the finger moved (game px).
    const r = await page.evaluate(() => { const b = document.querySelector('canvas')!.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; });
    const B = TITLE.ABOUT.BODY, k = r.h / GAME.HEIGHT, x = r.x + (B.LEFT + 100) * k;
    const cdp = await page.context().newCDPSession(page);
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', y: number) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: r.y + y * k }] });
    await touch('touchStart', B.BOTTOM - 20);
    for (let i = 1; i <= 5; i++) { await touch('touchMove', B.BOTTOM - 20 - i * 16); await wait(page, 30); }
    await touch('touchEnd', 0);
    await wait(page, 80);
    const scroll = (await state(page)).title!.about!.scroll;
    expect(scroll).toBeGreaterThanOrEqual(70);
    expect(scroll).toBeLessThanOrEqual(90);

    await tap(page, 'Title', `back-${TITLE.TEXT.ABOUT_ITEM}`);
    expect((await state(page)).title!.menu).toEqual({ screen: 'menu', item: 'about' });
});
