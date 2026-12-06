import { test, expect, type Page } from '@playwright/test';
import { AUDIO, CHASE, GAME, GAME_OVER, PROGRESS, RESULTS, SPEAKERS, TAP, levelOf } from '../../src/config/constants';
import { landmarks } from './landmarks';

// The opening of the bear's run (M13 step 8): the bear asleep in its den (zZz, snores), the cat creeping past it, a
// whisper, a pebble kicked loose, the bear's eyes open, the cat looks back, the bear rears up and roars (its line in the
// dialogue box with its portrait), the cat turns and darts to where the run starts, and the run begins. It plays on a new
// game and on the way from the cave; Esc skips it; never on a replay, a retry after game over or with "?play".

const BEAR = levelOf('bear');
const D = CHASE.DEN;
const state = (page: Page) => page.evaluate(() => window.__game!.getState());
const wait = (page: Page, ms: number) => page.evaluate(m => window.__game!.wait(m), ms);

/** The run unlocked, Play on the title: a new game straight into the run (no story scene before it). */
async function newGameAtTheRun (page: Page)
{
    await page.addInitScript(([k, v, ok, ov]) => { localStorage.setItem(k, v); localStorage.setItem(ok, ov); },
        [PROGRESS.STORAGE_KEY, String(BEAR), PROGRESS.ORDER_KEY, String(PROGRESS.INSERTED.at(-1)!.version)]);
    await page.goto('/');
    await page.waitForFunction(() => window.__game?.getState().scene === 'Title');
    await wait(page, 400);
    await page.evaluate(() => window.__game!.press(['confirm'], 50));
    await page.waitForFunction(n => window.__game!.getState().scene === 'Chase' && window.__game!.getState().levelNumber === n, BEAR);
}

test('a new game at the run opens in the den: the cat creeps past the sleeping bear, it wakes and roars, then the run begins', async ({ page }) => {
    test.setTimeout(60_000);
    await newGameAtTheRun(page);
    let s = await state(page);
    expect(s.cutscene).toMatchObject({ id: 'bear-den', pose: D.POSE.SNEAK });
    expect(s.chase!.den.bear).toBe('sleep');
    expect(s.chase!.z).toBeLessThan(-CHASE.BEAR.GAP_PX);                  // behind the bear, farther up the tunnel
    expect(s.music.playing).toBe(false);                                    // quiet in the den, until the roar

    const seen = { lines: [] as { text: string; who: string; mood: string; frame: number }[], bears: [] as string[], poses: new Set<string>(),
        zzz: 0, sfx: new Set<string>(), hud: new Set<boolean>(), times: new Set<number>(), musicBeforeRoar: false, passedBeside: false };
    while (s.cutscene) {
        const c = s.chase!;
        const line = s.cutscene.line;
        if (line && seen.lines.at(-1)?.text !== line.text) seen.lines.push({ text: line.text, who: line.who, mood: line.mood, frame: line.portraitFrame });
        if (seen.bears.at(-1) !== c.den.bear) seen.bears.push(c.den.bear!);
        if (s.cutscene.pose) seen.poses.add(s.cutscene.pose);
        seen.zzz = Math.max(seen.zzz, s.zzz);
        for (const k of s.sfx) seen.sfx.add(k);
        if (s.hud) seen.hud.add(s.hud.shown);
        seen.times.add(s.timeMs);
        if (c.den.bear !== 'roar' && s.music.playing) seen.musicBeforeRoar = true;
        if (Math.abs(c.z - c.bear.z) < 20 || (c.z > -CHASE.BEAR.GAP_PX - 10 && c.z < -CHASE.BEAR.GAP_PX + 10)) {
            if (Math.abs(c.x) > CHASE.BEAR.WIDTH / 2) seen.passedBeside = true;
        }
        await wait(page, 40);
        s = await state(page);
    }
    expect(seen.lines.map(l => [l.text, l.who])).toEqual([['denHush', 'cat'], ['denRoar', 'bear']]);
    expect(seen.lines[1].mood).toBe('angry');
    expect(SPEAKERS.bear.portrait).toBe('portrait-bear');
    expect(seen.bears).toEqual(['sleep', 'awake', 'roar']);
    expect([...seen.poses]).toEqual([D.POSE.SNEAK, D.POSE.BACK]);
    expect(seen.zzz).toBeGreaterThan(0);                                    // zZz over the sleeper
    expect(seen.passedBeside).toBe(true);                                   // past the bear beside it
    expect([...seen.hud]).toEqual([false]);                                 // the HUD stays out of the scene
    expect([...seen.times]).toEqual([0]);                                   // the level's clock stands still
    expect(seen.musicBeforeRoar).toBe(false);
    expect(s.cutsceneLog.cues).toEqual([D.CUE.PEBBLE, D.CUE.WAKE, D.CUE.ROAR].map(cue => ({ cue, skipped: false })));
    expect(s.cutsceneLog.ended).toEqual([{ id: 'bear-den', skipped: false }]);
    for (const k of s.sfx) seen.sfx.add(k);
    for (const k of [AUDIO.SFX.SNORE.key, AUDIO.SFX.PEBBLE.key, AUDIO.SFX.ROAR.key]) expect(seen.sfx.has(k), k).toBe(true);
    expect(SPEAKERS.bear.voice.some(v => seen.sfx.has(v.key))).toBe(true);    // it growls as its line types

    // The run begins where it always does, the bear GAP_PX behind, the run music on.
    expect(s.chase).toMatchObject({ x: 0, den: { bear: null } });
    expect(s.chase!.z).toBeLessThan(CHASE.SPEED * 0.1);
    expect(s.chase!.bear.gap).toBe(CHASE.BEAR.GAP_PX);
    expect(s.music).toMatchObject({ track: AUDIO.CHASE_MUSIC.key, playing: true });
    await wait(page, 500);
    s = await state(page);
    expect(s.chase!.z).toBeGreaterThan(CHASE.SPEED * 0.3);
    expect(s.chase!.den.eyeZ).toBe(s.chase!.z);                              // the run's own view
    expect(s.timeMs).toBeGreaterThan(0);
    await page.waitForFunction(() => window.__game!.getState().hud?.shown === true);
});

test('Esc skips the den: the run starts at once, with the bear behind the cat and the run music', async ({ page }) => {
    await newGameAtTheRun(page);
    await wait(page, 600);
    await page.evaluate(() => window.__game!.press(['back'], 50));
    await page.waitForFunction(() => window.__game!.getState().cutscene === null);
    const s = await state(page);
    expect(s.cutsceneLog.ended).toEqual([{ id: 'bear-den', skipped: true }]);
    expect(s.cutsceneLog.cues).toEqual([D.CUE.PEBBLE, D.CUE.WAKE, D.CUE.ROAR].map(cue => ({ cue, skipped: true })));
    expect(s.sfx).not.toContain(AUDIO.SFX.ROAR.key);                         // a skipped roar is not heard
    expect(s.chase).toMatchObject({ x: 0, den: { bear: null } });
    expect(s.chase!.z).toBeLessThan(CHASE.SPEED * 0.1);
    expect(s.chase!.bear.gap).toBe(CHASE.BEAR.GAP_PX);
    expect(s.music).toMatchObject({ track: AUDIO.CHASE_MUSIC.key, playing: true });
    expect(s.scene).toBe('Chase');                                           // not paused: Esc only skipped
});

test('the den plays on the way from the cave, but not with "?play", on a replay (R) or after game over', async ({ page }) => {
    test.setTimeout(90_000);
    // "?play" goes straight into the run.
    await page.goto('/?play=bear');
    await page.waitForFunction(() => window.__game?.getState().chase != null);
    expect((await state(page)).cutscene).toBeNull();
    expect((await state(page)).chase!.den.bear).toBeNull();

    // A replay from the results.
    await page.evaluate(() => window.__game!.teleport(0, window.__game!.getState().chase!.length - 10));
    await page.waitForFunction(() => window.__game!.getState().scene === 'LevelComplete');
    await wait(page, RESULTS.INPUT_DELAY_MS);
    await page.evaluate(() => window.__game!.press(['replay'], 50));
    await page.waitForFunction(() => window.__game!.getState().scene === 'Chase');
    expect((await state(page)).cutscene).toBeNull();

    // After game over: three catches, then Enter.
    for (let i = 0; i < 3; i++) {
        await page.waitForFunction(gap => {
            const c = window.__game!.getState().chase;
            return !!c && !c.invulnerable && !c.caught && c.bear.gap === gap;
        }, CHASE.BEAR.GAP_PX);
        await page.evaluate(() => window.__game!.stumble());
        await wait(page, CHASE.BEAR.STUMBLE_MS + 100);
        await page.evaluate(() => window.__game!.stumble());
        await page.waitForFunction(() => window.__game!.getState().chase?.caught !== false || window.__game!.getState().scene === 'GameOver');
    }
    await page.waitForFunction(() => window.__game!.getState().scene === 'GameOver');
    await wait(page, GAME_OVER.INPUT_DELAY_MS);
    await page.evaluate(() => window.__game!.press(['confirm'], 50));
    await page.waitForFunction(() => window.__game!.getState().scene === 'Chase');
    expect((await state(page)).cutscene).toBeNull();
    expect((await state(page)).cutsceneLog.started).toEqual([]);

    // On the way from the cave (Enter on its results): the den plays.
    const caveGoal = landmarks(2).GOAL;
    await page.goto('/?play=2');
    await page.waitForFunction(() => window.__game?.getState().player?.onGround === true);
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [caveGoal.x, caveGoal.y]);
    await page.waitForFunction(() => window.__game!.getState().scene === 'LevelComplete');
    await wait(page, RESULTS.INPUT_DELAY_MS);
    await page.evaluate(() => window.__game!.press(['confirm'], 50));
    await page.waitForFunction(() => window.__game!.getState().scene === 'Chase');
    expect((await state(page)).cutscene).toMatchObject({ id: 'bear-den' });
});

test.describe('on a phone', () => {
    test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });

    test('no cross in the den, only "Preskočiť" under the dialogue box; it skips, then the run controls show', async ({ page }) => {
        await newGameAtTheRun(page);
        await page.waitForFunction(() => window.__game!.getState().touch.mode === 'scene');
        let s = await state(page);
        expect(s.touch.held).toEqual([]);
        const skip = s.taps.Touch.skip;
        expect(skip.y).toBeGreaterThan(TAP.SKIP.LEVEL_TOP);
        const r = await page.evaluate(() => { const b = document.querySelector('canvas')!.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; });
        await page.touchscreen.tap(r.x + skip.x * r.w / GAME.WIDTH, r.y + skip.y * r.h / GAME.HEIGHT);
        await page.waitForFunction(() => window.__game!.getState().cutscene === null);
        await page.waitForFunction(() => window.__game!.getState().touch.mode === 'run');
        s = await state(page);
        expect(s.cutsceneLog.ended).toEqual([{ id: 'bear-den', skipped: true }]);
    });
});
