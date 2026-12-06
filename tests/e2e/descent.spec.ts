import { test, expect, type Page } from '@playwright/test';
import { AUDIO, CHASE, GAME } from '../../src/config/constants';
import { camDistFor, type ChaseThing } from '../../src/core/chase';

// Deeper and faster (M13 step 12): after the first third of the bear's run the floor breaks into a wet chute the cat
// slides down (no jumping, faster at the bottom, the view catching up with the sinking floor), after the second third
// the ceiling caves in behind it (a roar, rocks falling behind the cat that never hurt it) and it runs faster still.
// The places come from the level (`descent`); the specs empty the run of obstacles so only the descent plays.

const state = (page: Page) => page.evaluate(() => window.__game!.getState());
const wait = (page: Page, ms: number) => page.evaluate(m => window.__game!.wait(m), ms);
const chase = async (page: Page) => (await state(page)).chase!;
const teleport = (page: Page, z: number) => page.evaluate(zz => window.__game!.teleport(0, zz), z);
const useThings = (page: Page, things: ChaseThing[]) => page.evaluate(t => window.__game!.setChaseThings(t), things);
const SFX = AUDIO.SFX, D = CHASE.DESCENT, V = CHASE.VIEW;
const camDistAt = (speed: number) => camDistFor(speed, V.REACTION_S, V.HORIZON_Y, V.CAT_Y, GAME.HEIGHT);

test.beforeEach(async ({ page }) => {
    await page.goto('/?play=bear');
    await page.waitForFunction(() => window.__game?.getState().chase != null && window.__game!.getState().hud !== null);
});

test('the slide: the floor breaks into a chute, the cat slides down it (no jumping) faster and faster; the view follows', async ({ page }) => {
    const desc = (await chase(page)).descent!;
    expect(desc.chuteEnd - desc.slide).toBe(D.SLIDE.LENGTH_PX);
    await useThings(page, []);
    await teleport(page, desc.slide - 120);
    let c = await chase(page);
    expect(c.speed).toBe(CHASE.SPEED);
    expect(c.floor).toBe(0);
    expect(c.descent!.sliding).toBe(false);
    await page.waitForFunction(() => window.__game!.getState().chase!.descent!.sliding);
    // In the chute: the slide frame, the chute's sound, the jump key does nothing.
    c = await chase(page);
    expect(c.art.catFrame).toBe(CHASE.ART.CAT.frames.slide);
    expect((await state(page)).sfx).toContain(SFX.CHUTE.key);
    await page.evaluate(() => window.__game!.press(['jump'], 80));
    const seen = { airborne: false, lag: false, bearSlide: false, speeds: [] as number[], floors: [] as number[] };
    while ((c = await chase(page)).z < desc.chuteEnd + 150) {
        if (c.airborne) seen.airborne = true;
        if (c.descent!.sliding) { seen.speeds.push(c.speed); seen.floors.push(c.floor); }
        if (c.camLevel > c.floor + 5) seen.lag = true;          // the cat drops away, the view catches up
        if (c.art.bearFrame === CHASE.ART.BEAR.frames.slide) seen.bearSlide = true;
        await wait(page, 30);
    }
    expect(seen.airborne).toBe(false);
    expect(seen.lag).toBe(true);
    expect(seen.bearSlide).toBe(true);
    expect(seen.speeds.length).toBeGreaterThan(3);
    for (let i = 1; i < seen.speeds.length; i++) {
        expect(seen.speeds[i]).toBeGreaterThanOrEqual(seen.speeds[i - 1]);
        expect(seen.floors[i]).toBeLessThanOrEqual(seen.floors[i - 1]);
    }
    // At the bottom: running again (a thud), faster than before, the floor DROP_PX lower; then the view has caught up.
    c = await chase(page);
    expect(c.descent!.sliding).toBe(false);
    expect(c.art.catFrame).not.toBe(CHASE.ART.CAT.frames.slide);
    expect((await state(page)).sfx).toContain(SFX.LAND.key);
    expect(c.speed).toBeGreaterThan(D.MID);
    expect(c.floor).toBeLessThan(-D.SLIDE.DROP_PX);
    await wait(page, 1500);
    c = await chase(page);
    expect(Math.abs(c.camLevel - c.floor)).toBeLessThan(3);
    expect((await state(page)).deaths).toBe(0);
});

test('the cave-in: a hard shake and a roar, rocks fall behind the cat and never hurt it; faster from there', async ({ page }) => {
    const desc = (await chase(page)).descent!;
    await useThings(page, []);
    await teleport(page, desc.collapse - 100);
    let c = await chase(page);
    expect(c.speed).toBeCloseTo(D.MID, 0);
    expect(c.descent!.collapsed).toBe(false);
    expect(c.descent!.rocks).toBeGreaterThan(D.ROCKS.BURST);
    await page.waitForFunction(() => window.__game!.getState().chase!.descent!.collapsed);
    const s = await state(page);
    expect(s.sfx).toContain(SFX.CAVE_IN.key);
    expect(s.sfx).toContain(SFX.ROAR.key);
    expect(s.chase!.descent!.roaring).toBe(true);
    expect(s.chase!.art.bearFrame).toBe(CHASE.ART.BEAR.frames.roar);
    // Over the speed's ramp: rocks come down (drawn, a thud as they land), the cat runs on unhurt, faster and faster.
    const seen = { shown: 0, thuds: false, hurt: false, speed: 0 };
    while (c.z < desc.collapse + D.RAMP_PX + 200) {
        const t = await state(page);
        c = t.chase!;
        seen.shown = Math.max(seen.shown, c.descent!.rocksShown);
        if (t.sfx.includes(SFX.ROCKFALL.key)) seen.thuds = true;
        if (c.hurt) seen.hurt = true;
        seen.speed = c.speed;
        await wait(page, 60);
    }
    expect(seen.shown).toBeGreaterThan(0);
    expect(seen.thuds).toBe(true);
    expect(seen.hurt).toBe(false);
    expect((await state(page)).deaths).toBe(0);
    expect(seen.speed).toBeCloseTo(D.FAST, 0);
    // The view has backed off so the reaction time stays the same at the faster speed.
    expect((await chase(page)).camDist).toBeCloseTo(camDistAt(D.FAST), -1);
    expect(camDistAt(D.FAST)).toBeGreaterThan(camDistAt(CHASE.SPEED));
});

test('caught past the chute, back at a checkpoint before it: slow again on a level floor, the view snapped back', async ({ page }) => {
    const c0 = await chase(page), desc = c0.descent!;
    const cp = c0.things.filter(t => t.type === 'checkpoint' && t.z < desc.slide).map(t => t.z).sort((a, b) => b - a)[0];
    await teleport(page, cp + 1);
    await page.waitForFunction(z => window.__game!.getState().checkpoint.y === z, cp);
    await teleport(page, desc.chuteEnd + 60);
    await wait(page, 100);
    expect((await chase(page)).speed).toBeGreaterThan(D.MID);
    await page.evaluate(() => window.__game!.stumble());
    await page.evaluate(() => window.__game!.stumble());          // a second stumble while the bear is close: a catch
    await page.waitForFunction(() => window.__game!.getState().chase!.hurt === 'bear');
    await page.waitForFunction(() => window.__game!.getState().chase!.hurt === null);
    const c = await chase(page);
    expect(c.z).toBeLessThan(cp + 100);
    expect(c.speed).toBe(CHASE.SPEED);
    expect(c.floor).toBe(0);
    expect(c.camLevel).toBe(0);
    expect(c.camDist).toBeCloseTo(camDistAt(CHASE.SPEED), 3);
});
