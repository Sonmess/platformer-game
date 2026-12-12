import { test, expect, type Page } from '@playwright/test';
import { GLOW, PLAYER, RESULTS, TILE, levelOf } from '../../src/config/constants';
import { landmarks } from './landmarks';

// Glowing mushrooms of the deep woods (M14 step 5): the firefly kindles them as it flies by (walking past, or scouting a
// path), they stay lit through deaths and are dark again when the level starts over; a night checkpoint is a cluster of
// big mushrooms instead of the campfire. On the real map (M14 step 11): the walk past cols 113 and 115 (from col 110.5,
// clear of the spider at 107.5, stopping short of the spider over the trunk at col 117.5, 2026-12-12); the second path leads up to the mushrooms
// on the high ledge (col 68, row 9). The firefly's flight to a teleported cat kindles every mushroom on its way, so the
// tests look only at mushrooms ahead of the spot they teleport to.

const NIGHT_LEVEL = levelOf('night');
const L = landmarks(NIGHT_LEVEL);
const GROUND_Y = 15 * TILE - PLAYER.HEIGHT / 2;
const state = (page: Page) => page.evaluate(() => window.__game!.getState());
const wait = (page: Page, ms: number) => page.evaluate(m => window.__game!.wait(m), ms);
const teleport = (page: Page, x: number, y = GROUND_Y) => page.evaluate(([px, py]) => window.__game!.teleport(px, py), [x, y]);
const phases = async (page: Page) => (await state(page)).glows.map(g => g.phase);
const glowAt = (col: number) => L.GLOWS.findIndex(g => g.col === col);
/** The walk: from WALK_FROM right until WALK_TO (the cat stops short of the climb's spider), past the mushrooms WALKED. */
const WALK_FROM = 110.5 * TILE, WALK_TO = 115.6 * TILE, WALKED = [glowAt(113), glowAt(115)];
const walk = async (page: Page) => {
    await teleport(page, WALK_FROM);
    await wait(page, 1200);
    await page.evaluate(() => window.__game!.hold(['right']));
    await page.waitForFunction(x => window.__game!.getState().player!.x > x, WALK_TO);
    await page.evaluate(() => window.__game!.release(['right']));
    // The firefly is a little ahead: the last mushroom kindles as it catches up with the stopped cat.
    await page.waitForFunction(idx => idx.every(i => window.__game!.getState().glows[i].phase === 'lit'), WALKED, { timeout: 3000 });
};
const at = (all: string[], idx: number[]) => idx.map(i => all[i]);
/** The second path's start: standing here sends the firefly up to the high ledge (its mushrooms: HIGH). */
const BY_PATH = L.FIREFLY_PATHS[1].x - 8, HIGH = glowAt(68);
const CP = L.CHECKPOINTS.map(c => c.x + c.width / 2);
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

test('the firefly kindles the mushrooms the cat walks past; they glow on, lighting the ground, after the cat has gone', async ({ page }) => {
    const s0 = await state(page);
    expect(s0.glows).toHaveLength(L.GLOWS.length);
    expect(s0.glows.every(g => g.phase === 'dark' && g.strength === 0)).toBe(true);
    await teleport(page, WALK_FROM);
    await wait(page, 1200);
    expect(at(await phases(page), WALKED)).toEqual(['dark', 'dark']);
    await walk(page);
    const s = await state(page);
    expect(s.cutscene).toBeNull();
    expect(at(s.glows.map(g => g.phase), WALKED)).toEqual(['lit', 'lit']);
    expect(WALKED.every(i => s.glows[i].strength === 1)).toBe(true);
    const glowLights = s.night!.lights.filter(l => s.glows.some(g => Math.abs(l.x - g.x) < 1 && Math.abs(l.y - (g.y + GLOW.LIGHT.OFFSET_Y)) < 1));
    expect(glowLights.length).toBeGreaterThanOrEqual(2);
    for (const l of glowLights) expect(Math.abs(l.radius - GLOW.LIGHT.RADIUS_PX)).toBeLessThanOrEqual(GLOW.LIGHT.RADIUS_PX * GLOW.LIGHT.PULSE + 0.01);
    // The cat moves on: the soil by a lit cluster shows, the soil between the last cluster and the cat stays dark.
    await teleport(page, 121.5 * TILE, 10 * TILE - PLAYER.HEIGHT / 2);          // up on the climb's first step (2026-12-12)
    await wait(page, 1200);
    const lit = await brightness(page, L.GLOWS[WALKED[1]].x, 15 * TILE + 5);
    const dark = await brightness(page, 118.5 * TILE, 15 * TILE + 5);            // by the trunk's foot, out of every light
    expect(lit).toBeGreaterThan(dark * 2.5);
    expect(lit).toBeGreaterThan(60);
});

test('scouting kindles the mushrooms at the far end of a path: the high ledge lights up while the cat waits below', async ({ page }) => {
    await teleport(page, BY_PATH);
    await wait(page, 200);
    expect((await state(page)).glows[HIGH].phase).toBe('dark');
    await page.waitForFunction(() => window.__game!.getState().firefly!.phase === 'hover', undefined, { timeout: 6000 });
    await page.waitForFunction(i => window.__game!.getState().glows[i].phase === 'lit', HIGH, { timeout: GLOW.KINDLE_MS + 1500 });
    const s = await state(page);
    expect(s.firefly!.path).toBe(1);
    expect(s.glows[HIGH].phase).toBe('lit');
    expect(s.player!.x).toBeLessThan(BY_PATH + 2);
});

test('lit mushrooms stay lit through a death; when the level starts over they are dark again', async ({ page }) => {
    await walk(page);
    const before = await phases(page);
    expect(at(before, WALKED)).toEqual(['lit', 'lit']);
    await teleport(page, 160 * TILE, 12 * TILE);                                 // over the pit (cols 159-161)
    await page.waitForFunction(() => window.__game!.getState().deaths === 1);
    await page.waitForFunction(() => !window.__game!.getState().player!.dying && window.__game!.getState().player!.onGround);
    expect(await phases(page)).toEqual(before);
    // The level from its results again (R): every mushroom dark, no checkpoint glowing.
    await teleport(page, L.GOAL.x, L.GOAL.y);
    await page.waitForFunction(() => window.__game!.getState().scene === 'LevelComplete');
    await wait(page, RESULTS.INPUT_DELAY_MS);
    await page.evaluate(() => window.__game!.press(['replay'], 60));
    await page.waitForFunction(() => window.__game!.getState().scene === 'Game' && window.__game!.getState().player?.onGround === true);
    const s = await state(page);
    expect(s.glows.every(g => g.phase === 'dark')).toBe(true);
    expect(s.checkpointGlow.every(g => !g)).toBe(true);
    expect(s.night!.lights).toHaveLength(2);
});

test('a night checkpoint is a cluster of big mushrooms: it kindles when reached, the cat comes back to it, an older one glows on dimmer', async ({ page }) => {
    let s = await state(page);
    const none = CP.map(() => false);
    expect(s.campfiresLit).toEqual(none);
    expect(s.checkpointGlow).toEqual(none);
    await teleport(page, CP[0]);                                                 // the first checkpoint
    await page.waitForFunction(() => window.__game!.getState().checkpointGlow[0]);
    await wait(page, GLOW.KINDLE_MS + 4 * GLOW.CHECKPOINT.EASE_MS);
    s = await state(page);
    expect(s.campfiresLit).toEqual(none.map((_, i) => i === 0));
    const cp0 = s.checkpoint;
    expect(cp0.x).toBe(CP[0]);
    const lightAt = (st: typeof s, x: number) => st.night!.lights.find(l => Math.abs(l.x - x) < 1 && Math.abs(l.y - (15 * TILE + GLOW.CHECKPOINT.OFFSET_Y)) < 1);
    expect(lightAt(s, cp0.x)!.radius).toBeGreaterThan(GLOW.CHECKPOINT.RADIUS_PX * (1 - GLOW.LIGHT.PULSE) - 1);
    // A death: the cat comes back at the mushrooms.
    await teleport(page, 51.5 * TILE, 12 * TILE);                                // the pit after it (cols 50-53)
    await page.waitForFunction(() => window.__game!.getState().deaths === 1);
    await page.waitForFunction(() => !window.__game!.getState().player!.dying && window.__game!.getState().player!.onGround);
    s = await state(page);
    expect(Math.abs(s.player!.x - cp0.x)).toBeLessThan(2);
    // The next checkpoint: it is the current one now; the first glows on, smaller.
    await teleport(page, CP[1]);
    await page.waitForFunction(() => window.__game!.getState().checkpointGlow[1]);
    await wait(page, GLOW.KINDLE_MS + 6 * GLOW.CHECKPOINT.EASE_MS);
    s = await state(page);
    expect(s.campfiresLit).toEqual(none.map((_, i) => i === 1));
    expect(s.checkpointGlow).toEqual(none.map((_, i) => i <= 1));
    const old = lightAt(s, cp0.x)!;
    expect(old.radius).toBeLessThan(GLOW.CHECKPOINT.REACHED_PX * (1 + GLOW.LIGHT.PULSE) + 1);
    expect(old.radius).toBeGreaterThan(GLOW.CHECKPOINT.REACHED_PX * (1 - GLOW.LIGHT.PULSE) - 1);
});
