import { test, expect, type Page } from '@playwright/test';
import { ANIM, ASSETS, PLAYER, RESULTS, STORY } from '../../src/config/constants';
import { landmarks } from './landmarks';

// Level 1's opening (M12 step 5): on a new game (Play on the title, after the intro) the cat lies asleep in the thicket
// under the first tree, zZz rising over it; it wakes with a yawn, looks back and ahead, stretches and says it wants to go
// home (the dialogue box); then the controls are its own. Esc skips it. A replay (R on the results) and "?play" start
// with the cat just standing by the thicket.

const SCRIPT = 'forest-wake';
const state = (page: Page) => page.evaluate(() => window.__game!.getState());
const wait = (page: Page, ms: number) => page.evaluate(d => window.__game!.wait(d), ms);
const press = (page: Page, key: 'confirm' | 'back' | 'replay' | 'right', ms = 50) =>
    page.evaluate(([k, m]) => window.__game!.press([k as 'confirm'], m as number), [key, ms] as const);
const thickets = (page: Page) => page.evaluate(keys => (window.__game!.game.scene.getScene('Game')!.children.list as Phaser.GameObjects.Image[])
    .filter(o => keys.includes(o.texture?.key)).length, [ASSETS.THICKET.key, ASSETS.THICKET_FRONT.key] as string[]);

/** Play on the title, Esc on the intro: level 1 starts on a new game. */
async function newGame (page: Page)
{
    await page.goto('/');
    await page.waitForFunction(() => window.__game?.getState().scene === 'Title');
    await wait(page, 400);
    await press(page, 'confirm');
    await page.waitForFunction(() => window.__game!.getState().scene === 'Story');
    await wait(page, STORY.INPUT_DELAY_MS);
    await press(page, 'back');
    await page.waitForFunction(() => window.__game!.getState().scene === 'Game');
}

test('a new game opens with the cat asleep in the thicket; it wakes, looks round, stretches, speaks, then plays', async ({ page }) => {
    test.setTimeout(90_000);
    await newGame(page);
    let s = await state(page);
    expect(s.cutscene).toMatchObject({ id: SCRIPT, pose: ANIM.CAT_SLEEP });
    expect(await thickets(page)).toBe(2);
    const start = s.player!.x;
    expect(Math.abs(start - s.checkpoint.x)).toBeLessThanOrEqual(1);

    // Asleep: the zZz rise, the arrows do nothing, the HUD is away.
    await page.waitForFunction(() => window.__game!.getState().zzz > 0);
    await press(page, 'right', 300);
    s = await state(page);
    expect(s.player!.x).toBe(start);
    expect(s.player!.anim).toBe(ANIM.CAT_SLEEP);
    expect(s.hud?.shown).toBe(false);

    // Then each pose in order, the look back and ahead, and the sad line.
    const poses: (string | null)[] = [], faced: boolean[] = [];
    let sawLine = false;
    while ((s = await state(page)).cutscene) {
        const c = s.cutscene;
        if (poses.at(-1) !== c.pose) poses.push(c.pose);
        if (c.do === 'wait' && faced.at(-1) !== s.player!.flipX) faced.push(s.player!.flipX);
        if (c.line) {
            expect(c.line).toMatchObject({ text: 'wake', who: 'cat', mood: 'sad' });
            sawLine = true;
        }
        await wait(page, 100);
    }
    expect(poses).toEqual([ANIM.CAT_SLEEP, ANIM.CAT_WAKE, null, ANIM.CAT_STRETCH, null]);
    expect(faced).toEqual([true, false]);                   // looked left, then right again
    expect(sawLine).toBe(true);
    expect(s.cutsceneLog.ended).toEqual([{ id: SCRIPT, skipped: false }]);
    expect(s.player!.x).toBe(start);                        // it never left its bed
    expect(s.zzz).toBe(0);

    // Its own again: it runs right, the HUD is back, the clock runs.
    await wait(page, 300);
    expect((await state(page)).hud?.shown).toBe(true);
    const clock = (await state(page)).timeMs;
    await press(page, 'right', 300);
    s = await state(page);
    expect(s.player!.x).toBeGreaterThan(start + 10);
    expect(s.timeMs).toBeGreaterThan(clock);
});

test('Esc skips the opening: the cat stands by the thicket, awake, facing right', async ({ page }) => {
    await newGame(page);
    await page.waitForFunction(() => window.__game!.getState().zzz > 0);
    const start = (await state(page)).player!.x;
    await press(page, 'back');
    const s = await state(page);
    expect(s.cutscene).toBeNull();
    expect(s.paused).toBe(false);
    expect(s.cutsceneLog.ended).toEqual([{ id: SCRIPT, skipped: true }]);
    expect(s.player!.x).toBe(start);
    expect(s.player!.flipX).toBe(false);
    await wait(page, 100);
    expect((await state(page)).player!.anim).not.toBe(ANIM.CAT_SLEEP);
});

test('"?play" and a replay (R on the results) start with no opening, the cat standing by the thicket', async ({ page }) => {
    test.setTimeout(60_000);
    await page.goto('/?play');
    await page.waitForFunction(() => window.__game?.getState().player?.onGround === true);
    let s = await state(page);
    expect(s.cutscene).toBeNull();
    expect(await thickets(page)).toBe(2);

    const { GOAL } = landmarks(1);
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [GOAL.x, GOAL.y - PLAYER.HEIGHT / 2]);
    await page.waitForFunction(() => window.__game!.getState().scene === 'LevelComplete');
    await wait(page, RESULTS.INPUT_DELAY_MS);
    await press(page, 'replay');
    await page.waitForFunction(() => window.__game!.getState().scene === 'Game' && window.__game!.getState().player?.onGround === true);
    await wait(page, 300);
    s = await state(page);
    expect(s.cutscene).toBeNull();
    expect(s.cutsceneLog.started).toEqual([]);
    expect(await thickets(page)).toBe(2);
});

