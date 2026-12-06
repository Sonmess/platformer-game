import { test, expect, type Page } from '@playwright/test';
import { NIGHT, PLAYER, RESULTS, TILE, levelOf } from '../../src/config/constants';
import { landmarks } from './landmarks';

// The dark of the deep woods (M14 step 3): a dark layer over the night level; the cat sees a little around itself, the
// terrain's edges keep a faint moonlit rim, the enemies' eyes glow in the dark and fade once a light shows them. Pixels
// are read from the rendered frame (game px of the 480×270 view) after the camera has settled. Spots on the real map
// (M14 step 11): QUIET = flat ground near the start with nothing lit (the firefly's flight to a teleported cat kindles the
// mushrooms on its way), the first pit (cols 21-23) to the right of it, the first hedgehog behind the second pit.

const NIGHT_LEVEL = levelOf('night');
const L = landmarks(NIGHT_LEVEL);
const GROUND_Y = 15 * TILE - PLAYER.HEIGHT / 2;
/** Flat ground left of the first mushroom (col 18) and far from the first firefly path (it would send the firefly off). */
const QUIET = 12 * TILE - 2;
/** The first pit's left wall (the right side of col 20) and the floor beyond it, out of the light from QUIET. */
const PIT_WALL = 21 * TILE, FAR_FLOOR = 26.25 * TILE;
const state = (page: Page) => page.evaluate(() => window.__game!.getState());
const wait = (page: Page, ms: number) => page.evaluate(m => window.__game!.wait(m), ms);
const teleport = (page: Page, x: number, y = GROUND_Y) => page.evaluate(([px, py]) => window.__game!.teleport(px, py), [x, y]);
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
    await page.waitForFunction(() => window.__game?.getState().player?.onGround === true && window.__game!.getState().night !== null);
});

test('the deep woods are dark: the ground away from the cat is all but black, around the cat it shows', async ({ page }) => {
    await teleport(page, QUIET);
    await wait(page, 1500);
    const s = await state(page);
    expect(s.night!.alpha).toBe(NIGHT.ALPHA);
    expect(s.night!.lights).toHaveLength(2);                                     // the cat's own and the firefly's (M14 step 4)
    const light = s.night!.lights[0];
    expect(light.radius).toBe(NIGHT.CAT_LIGHT.RADIUS_PX);
    expect(Math.abs(light.x - s.player!.x)).toBeLessThan(1);
    expect(Math.abs(light.y - (s.player!.y + NIGHT.CAT_LIGHT.OFFSET_Y))).toBeLessThan(1);
    // The soil right under the cat's paws vs the same soil far ahead (beyond the light), both inside the ground tiles.
    const lit = await brightness(page, s.player!.x, 15 * TILE + 6);
    const dark = await brightness(page, s.player!.x + 7 * TILE, 15 * TILE + 6);
    expect(dark).toBeLessThan(45);
    expect(lit).toBeGreaterThan(dark * 3);
    expect(lit).toBeGreaterThan(50);                                             // the night soil is dark itself (#1e1a26: 94 in full light)
});

test('the terrain keeps a faint moonlit rim in the dark: the top of the ground and the pit\'s walls', async ({ page }) => {
    await teleport(page, QUIET);                                                 // the pit (cols 21-23) in view, out of the light
    await wait(page, 1500);
    expect((await state(page)).night!.rims).toBeGreaterThan(L.LEVEL.cols);           // every top of the floor, ledges, pit walls
    // Far from the cat: the floor's top edge (row 15) shows, the soil just under it does not.
    const x = FAR_FLOOR, top = 15 * TILE;
    const rim = Math.max(await brightness(page, x, top - 1), await brightness(page, x, top), await brightness(page, x, top + 1));
    const soil = await brightness(page, x, top + 6);
    expect(rim).toBeGreaterThan(soil + 120);
    // The pit (cols 21-23): its left wall is the right side of col 20.
    const wall = Math.max(await brightness(page, PIT_WALL - 1, 15.5 * TILE), await brightness(page, PIT_WALL - 2, 15.5 * TILE));
    expect(wall).toBeGreaterThan(soil + 50);
});

test('a hedgehog\'s eye glows in the dark; once the cat\'s light shows the hedgehog, the glow is gone', async ({ page }) => {
    // Left of its patrol (cols 55-60, past the pit 50-53), facing away: the firefly, ahead of the cat, lights the other side.
    const h0 = L.HEDGEHOGS[0];
    await teleport(page, 48.5 * TILE);
    await page.evaluate(() => window.__game!.press(['left'], 50));
    await wait(page, 1500);                                                      // the camera settles
    await page.waitForFunction(x => window.__game!.getState().enemies[0].x < x, h0.x + 3 * TILE);   // well in view
    let s = await state(page);
    const e = s.enemies[0];
    expect(e.kind).toBe('hedgehog');
    const eyes = s.night!.eyes.find(x => x.kind === 'hedgehog' && Math.abs(x.x - e.x) < 2 * TILE)!;
    expect(eyes).toBeDefined();
    expect(eyes.alpha).toBeGreaterThan(0.9);
    expect(Math.abs(eyes.x - e.x)).toBeLessThan(10);                             // on its head, toward where it walks
    expect(eyes.y).toBeLessThan(e.y + TILE);
    // The glowing pixel is warm and bright against the dark (it walks: the brightest pixel around where it is drawn).
    // One snapshot at a time (the renderer keeps one), each around where the eye is drawn right then.
    const c = await page.evaluate(async () => {
        const g = window.__game!;
        let best = { r: 0, g: 0, b: 0 };
        for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) {
            const s = g.getState(), e = s.night!.eyes.find(x => x.kind === 'hedgehog' && Math.abs(x.x - s.enemies[0].x) < 32)!, cam = s.camera!;
            const p = await new Promise<{ r: number; g: number; b: number }>(resolve => g.game.renderer.snapshotPixel(
                Math.round(e.x - cam.scrollX) + dx, Math.round(e.y - cam.scrollY) + dy, col => resolve(col as unknown as { r: number; g: number; b: number })));
            if (p.r + p.g > best.r + best.g) best = { r: p.r, g: p.g, b: p.b };
        }
        return best;
    });
    expect(c.r + c.g).toBeGreaterThan(200);
    expect(c.r).toBeGreaterThan(c.b);
    // Scare it (frozen, harmless), then stand right by it: in the light the hedgehog is seen, its eye does not glow.
    // Close enough for the meow, on the ground right of the pit, while it walks away from that edge.
    await page.waitForFunction(x => window.__game!.getState().enemies[0].x > x, h0.x + 3 * TILE);
    await page.evaluate(x0 => { const g = window.__game!, h = g.getState().enemies[0]; g.teleport(Math.max(h.x - 40, x0), g.getState().player!.y); }, h0.x - TILE / 2 + 2);
    await page.evaluate(() => window.__game!.press(['right'], 60));
    await page.evaluate(() => window.__game!.press(['meow'], 60));
    await page.waitForFunction(() => window.__game!.getState().enemies[0].scared);
    await page.evaluate(() => { const g = window.__game!, h = g.getState().enemies[0]; g.teleport(h.x - 10, g.getState().player!.y); });
    await wait(page, 150);
    s = await state(page);
    expect(s.enemies[0].scared).toBe(true);
    expect(s.night!.eyes.find(x => x.kind === 'hedgehog' && Math.abs(x.x - s.enemies[0].x) < 2 * TILE)).toBeUndefined();
    expect(s.deaths).toBe(0);
});

test('only the night is dark: the dusk forest has no dark layer', async ({ page }) => {
    await page.goto('/?play=dusk');
    await page.waitForFunction(() => window.__game?.getState().player?.onGround === true);
    expect((await state(page)).night).toBeNull();
});

test('replaying the night 5× from its results keeps one dark layer and two lights, and no leftover listeners', async ({ page }) => {
    const count = () => page.evaluate(() => {
        const g = window.__game!.game.scene.getScene('Game');
        return { prerender: g.events.listenerCount('prerender'), state: window.__game!.getState().listeners };
    });
    const first = await count();
    for (let i = 0; i < 5; i++) {
        await teleport(page, L.GOAL.x, L.GOAL.y);
        await page.waitForFunction(() => window.__game!.getState().scene === 'LevelComplete');
        await wait(page, RESULTS.INPUT_DELAY_MS);
        await page.evaluate(() => window.__game!.press(['replay'], 60));
        await page.waitForFunction(() => window.__game!.getState().scene === 'Game' && window.__game!.getState().player?.onGround === true);
        await wait(page, 200);
        const s = await state(page);
        expect(s.night!.lights).toHaveLength(2);
        expect(s.night!.rims).toBeGreaterThan(0);
    }
    expect(await count()).toEqual(first);
});
