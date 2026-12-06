import { test, expect, type Page } from '@playwright/test';
import { AUDIO, CHASE } from '../../src/config/constants';
import type { ChaseThing } from '../../src/core/chase';

// The end of the bear's run (M13 step 10): a chasm across the tunnel at the route's end that the last leap always
// clears (by itself if the player does not jump; a jump too early waits until it would clear it; never a death), the
// bear stopping at its edge with a roar, the eye stopping outside the cave mouth and the cat running out past it; then
// the results (the dusk scene and the dusk forest after them: story.spec.ts).

const state = (page: Page) => page.evaluate(() => window.__game!.getState());
const wait = (page: Page, ms: number) => page.evaluate(m => window.__game!.wait(m), ms);
const useThings = (page: Page, things: ChaseThing[]) => page.evaluate(t => window.__game!.setChaseThings(t), things);

type Seen = { phases: string[]; sfx: Set<string>; eyeAtStop: boolean; bearRoarFrame: boolean; maxBearZ: number; hurt: boolean; lives: number[]; leap: string | null; airOverChasm: boolean; floorInChasm: boolean };

/** Plays the end from where the cat is until the results, pressing jump `pressAt` px before the edge (null = never). */
async function playEnd (page: Page, pressAt: number | null): Promise<Seen>
{
    const seen: Seen = { phases: [], sfx: new Set(), eyeAtStop: false, bearRoarFrame: false, maxBearZ: -Infinity, hurt: false, lives: [], leap: null, airOverChasm: false, floorInChasm: false };
    let pressed = false;
    for (let i = 0; i < 400; i++) {
        const s = await state(page);
        if (s.scene === 'LevelComplete') return seen;
        const c = s.chase;
        if (!c) { await wait(page, 30); continue; }
        const f = c.finale;
        if (seen.phases.at(-1) !== f.phase) seen.phases.push(f.phase);
        for (const k of s.sfx) seen.sfx.add(k);
        if (c.z > f.eyeStop + 5 && Math.abs(c.den.eyeZ - f.eyeStop) < 0.01) seen.eyeAtStop = true;
        if (f.roared && c.art.bearFrame === CHASE.ART.BEAR.frames.roar) seen.bearRoarFrame = true;
        if (c.hurt) seen.hurt = true;
        seen.lives.push(s.lives);
        seen.leap = f.leap;
        if (c.z > f.end && c.z < f.chasmTo) { if (c.airborne) seen.airOverChasm = true; else seen.floorInChasm = true; }
        if (pressAt !== null && !pressed && c.z >= f.end - pressAt) {
            pressed = true;
            await page.evaluate(() => window.__game!.press(['jump'], 60));
        }
        await wait(page, 20);
    }
    throw new Error('the run never ended');
}

test.describe('the end of the run', () => {
    test.beforeEach(async ({ page }) => {
        await page.goto('/?play=bear');
        await page.waitForFunction(() => window.__game?.getState().chase != null && window.__game!.getState().hud !== null);
        await useThings(page, []);
    });

    test('without a key the cat leaps the chasm by itself, the bear roars at the edge, the cat runs out past the eye, then the results', async ({ page }) => {
        const f = (await state(page)).chase!.finale;
        expect(f.chasmTo - f.end).toBe(CHASE.FINALE.CHASM_PX);
        expect(f.mouthZ).toBeGreaterThan(f.chasmTo);
        await page.evaluate(z => window.__game!.teleport(0, z), f.end - 300);
        const seen = await playEnd(page, null);
        expect(seen.phases.slice(0, 4)).toEqual(['run', 'approach', 'leap', 'escape']);       // 'done' lasts a frame: the results come at once
        expect(seen.leap).toBe('auto');
        expect(seen.airOverChasm).toBe(true);
        expect(seen.floorInChasm).toBe(false);
        expect(seen.eyeAtStop).toBe(true);                                       // the eye waits outside the mouth
        expect(seen.bearRoarFrame).toBe(true);
        expect(seen.sfx.has(AUDIO.SFX.ROAR.key)).toBe(true);
        expect(seen.sfx.has(AUDIO.SFX.JUMP.key)).toBe(true);
        expect(seen.hurt).toBe(false);
        expect(new Set(seen.lives)).toEqual(new Set([3]));
        expect((await state(page)).scene).toBe('LevelComplete');
    });

    test('a jump pressed too early waits until it clears the chasm; it is still the player\'s own leap', async ({ page }) => {
        const f = (await state(page)).chase!.finale;
        await page.evaluate(z => window.__game!.teleport(0, z), f.end - 300);
        const tooEarly = (f.end - f.approachFrom + (f.end - f.earliestLeap)) / 2;      // in the approach, but short of clearing it
        const seen = await playEnd(page, tooEarly);
        expect(seen.leap).toBe('own');
        expect(seen.floorInChasm).toBe(false);
        expect(seen.hurt).toBe(false);
    });

    test('in the last stretch nothing hurts any more: no stumble, no crash', async ({ page }) => {
        let f = (await state(page)).chase!.finale;
        await useThings(page, [{ type: 'boulder', x: 0, z: f.end - 40 }, { type: 'pebbles', x: 0, z: f.end - 70, width: 240 }]);
        f = (await state(page)).chase!.finale;
        await page.evaluate(z => window.__game!.teleport(0, z), f.approachFrom + 2);
        await page.evaluate(() => window.__game!.stumble());
        const gap = (await state(page)).chase!.bear.gap;
        expect(gap).toBe(CHASE.BEAR.GAP_PX);
        const seen = await playEnd(page, null);
        expect(seen.hurt).toBe(false);
        expect(seen.sfx.has(AUDIO.SFX.STUMBLE.key)).toBe(false);
        expect(new Set(seen.lives)).toEqual(new Set([3]));
    });
});
