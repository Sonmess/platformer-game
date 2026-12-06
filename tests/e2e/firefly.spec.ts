import { test, expect, type Page } from '@playwright/test';
import { FIREFLY, PLAYER, TILE, levelOf } from '../../src/config/constants';
import { landmarks } from './landmarks';

// The firefly of the deep woods (M14 step 4): it follows the cat and lights the way, the meow makes it flash, and when
// the cat stands still near a Tiled `firefly-path` it scouts the path ahead and comes back. On the real map (M14 step 11):
// QUIET = flat ground near the start, far from any path; the first path starts past the first pit (cols 21-23) and leads
// up to the first ledge.

const NIGHT_LEVEL = levelOf('night');
const GROUND_Y = 15 * TILE - PLAYER.HEIGHT / 2;
const L = landmarks(NIGHT_LEVEL);
const QUIET = 12 * TILE - 2;
const PATH = L.FIREFLY_PATHS[0], PATH_END = PATH.points.at(-1)!;
/** Standing here (on the ground just past the first pit) sends the firefly along the first path. */
const BY_PATH = PATH.x + 10;
const FIRST_PIT = { x: 22.5 * TILE, y: 12 * TILE };
const state = (page: Page) => page.evaluate(() => window.__game!.getState());
const wait = (page: Page, ms: number) => page.evaluate(m => window.__game!.wait(m), ms);
const teleport = (page: Page, x: number, y = GROUND_Y) => page.evaluate(([px, py]) => window.__game!.teleport(px, py), [x, y]);
/** How far the firefly is from its spot by the cat (ahead of and above it). */
const offHome = async (page: Page) => {
    const s = await state(page), p = s.player!, f = s.firefly!;
    return Math.hypot(f.x - (p.x + (p.flipX ? -1 : 1) * FIREFLY.FOLLOW.AHEAD_PX), f.y - (p.y - FIREFLY.FOLLOW.ABOVE_PX));
};
const WEAVE = FIREFLY.WEAVE.X_PX + FIREFLY.WEAVE.Y_PX;
/** r + g + b of the rendered pixel at world (x, y). */
const brightness = (page: Page, x: number, y: number) => page.evaluate(([wx, wy]) => new Promise<number>(resolve => {
    const g = window.__game!, cam = g.getState().camera!;
    g.game.renderer.snapshotPixel(Math.round(wx - cam.scrollX), Math.round(wy - cam.scrollY), c => {
        const col = c as unknown as { r: number; g: number; b: number };
        resolve(col.r + col.g + col.b);
    });
}), [x, y]);

test.beforeEach(async ({ page }) => {
    await page.goto(`/?play=${NIGHT_LEVEL}`);
    await page.waitForFunction(() => window.__game?.getState().player?.onGround === true && window.__game!.getState().firefly !== null);
});

test('the firefly flies with the cat, lights the dark around itself and catches up when the cat is far', async ({ page }) => {
    let s = await state(page);
    expect(s.firefly!.phase).toBe('following');
    expect(s.night!.lights).toHaveLength(2);                                     // the cat's own and the firefly's
    const light = s.night!.lights[1];
    expect(Math.abs(light.radius - FIREFLY.LIGHT.RADIUS_PX)).toBeLessThanOrEqual(FIREFLY.LIGHT.RADIUS_PX * FIREFLY.LIGHT.PULSE + 0.01);
    expect(light.x).toBeCloseTo(s.firefly!.x, 5);
    // The cat is somewhere else at once: the firefly flies after it and is by it again within a second or so.
    await teleport(page, QUIET + 5 * TILE);                                      // not near a path either
    await wait(page, 120);
    expect(await offHome(page)).toBeGreaterThan(5 * TILE);
    await wait(page, 1200);
    expect(await offHome(page)).toBeLessThan(WEAVE + 2);
    s = await state(page);
    expect(s.firefly!.phase).toBe('following');
});

test('a meow makes the firefly flash: a bigger light for a while that lights the ground further off, then it is back', async ({ page }) => {
    await teleport(page, QUIET);
    await wait(page, 1500);
    let s = await state(page);
    const f = s.firefly!, soilY = 15 * TILE + 6;
    // A point of soil at the edge of the firefly's light (dark), well inside the flash's.
    const spot = f.x + 60;
    const before = await brightness(page, spot, soilY);
    await page.evaluate(() => window.__game!.press(['meow'], 60));
    await wait(page, FIREFLY.FLASH.RISE_MS + 150);
    s = await state(page);
    expect(s.firefly!.flashing).toBe(true);
    expect(s.firefly!.radius).toBeGreaterThan(FIREFLY.LIGHT.RADIUS_PX * FIREFLY.FLASH.SCALE * (1 - FIREFLY.LIGHT.PULSE) - 0.01);
    expect(s.night!.lights[1].radius).toBeCloseTo(s.firefly!.radius, 0);
    const during = await brightness(page, spot, soilY);
    expect(during).toBeGreaterThan(before + 40);
    await wait(page, FIREFLY.FLASH.HOLD_MS + FIREFLY.FLASH.FALL_MS);
    s = await state(page);
    expect(s.firefly!.flashing).toBe(false);
    expect(s.firefly!.radius).toBeLessThanOrEqual(FIREFLY.LIGHT.RADIUS_PX * (1 + FIREFLY.LIGHT.PULSE) + 0.01);
    expect(await brightness(page, spot, soilY)).toBeLessThan(before + 15);
});

test('standing still by a path sends the firefly along it up to the ledge; it hovers there, comes back and follows', async ({ page }) => {
    await teleport(page, BY_PATH);
    await page.waitForFunction(() => window.__game!.getState().firefly!.phase === 'out', undefined, { timeout: 5000 });
    expect((await state(page)).firefly!.path).toBe(0);
    await page.waitForFunction(() => window.__game!.getState().firefly!.phase === 'hover', undefined, { timeout: 5000 });
    await wait(page, FIREFLY.SCOUT.HOVER_MS / 2);                                // it catches up with the path's end
    let s = await state(page);
    expect(s.firefly!.phase).toBe('hover');
    expect(s.firefly!.x).toBeGreaterThan(PATH_END.x - TILE);                     // up by the ledge
    expect(s.firefly!.y).toBeLessThan(PATH_END.y + TILE);
    expect(s.player!.x).toBeLessThan(BY_PATH + 2);                               // the cat stayed
    await page.waitForFunction(() => window.__game!.getState().firefly!.phase === 'following', undefined, { timeout: 6000 });
    await wait(page, 900);
    expect(await offHome(page)).toBeLessThan(WEAVE + 2);
    // Still standing: it does not go again.
    await wait(page, FIREFLY.SCOUT.IDLE_MS + 500);
    s = await state(page);
    expect(s.firefly!.phase).toBe('following');
});

test('the cat moving calls the scouting firefly home at once; far from any path it never scouts', async ({ page }) => {
    await teleport(page, BY_PATH);
    await page.waitForFunction(() => window.__game!.getState().firefly!.phase === 'out', undefined, { timeout: 5000 });
    await page.evaluate(() => window.__game!.press(['right'], 120));
    expect((await state(page)).firefly!.phase).toBe('following');
    await teleport(page, QUIET);                                                 // nothing near
    await wait(page, FIREFLY.SCOUT.IDLE_MS * 3);
    expect((await state(page)).firefly!.phase).toBe('following');
});

test('after a death the firefly is back by the cat at the checkpoint; the dusk forest has no firefly', async ({ page }) => {
    await teleport(page, FIRST_PIT.x, FIRST_PIT.y);
    await page.waitForFunction(() => window.__game!.getState().deaths === 1);
    await page.waitForFunction(() => !window.__game!.getState().player!.dying && window.__game!.getState().player!.onGround);
    await wait(page, 50);
    expect(await offHome(page)).toBeLessThan(WEAVE + 2);
    expect((await state(page)).firefly!.phase).toBe('following');
    await page.goto('/?play=dusk');
    await page.waitForFunction(() => window.__game?.getState().player?.onGround === true);
    expect((await state(page)).firefly).toBeNull();
});
