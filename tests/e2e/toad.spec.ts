import { test, expect, type Page } from '@playwright/test';
import { FIREFLY, LIVES, PLAYER, TILE, TOAD, levelOf } from '../../src/config/constants';
import { landmarks } from './landmarks';

// The toad of the deep woods (M14 step 6): the firefly near it → it puffs up, then its tongue douses the firefly (dark for
// a while, then the light comes back); a meow while it puffs up stops it; the claw drives it off, and it is back after the
// cat dies; it never hurts the cat. These tests use the first toad (col 46: no firefly path or moths near it, the pit
// 50-53 a few tiles to its right).

const NIGHT_LEVEL = levelOf('night');
const GROUND_Y = 15 * TILE - PLAYER.HEIGHT / 2;
const L = landmarks(NIGHT_LEVEL);
const TOAD_X = L.TOADS[0].x;
/** Flat ground near the start: far from every toad, path and moth. */
const QUIET = 12 * TILE - 2;
/** The first toad in getState().enemies (the toads come last). */
const toadIndex = L.HEDGEHOGS.length + L.SPIDERS.length;
const NEXT_PIT = { x: 51.5 * TILE, y: 12 * TILE };
const state = (page: Page) => page.evaluate(() => window.__game!.getState());
const wait = (page: Page, ms: number) => page.evaluate(m => window.__game!.wait(m), ms);
const teleport = (page: Page, x: number, y = GROUND_Y) => page.evaluate(([px, py]) => window.__game!.teleport(px, py), [x, y]);

test.beforeEach(async ({ page }) => {
    await page.goto(`/?play=${NIGHT_LEVEL}`);
    await page.waitForFunction(() => window.__game?.getState().player?.onGround === true && window.__game!.getState().firefly !== null);
});

test('the firefly near a toad: it puffs up, its tongue douses the firefly, the light comes back later; the cat is unharmed', async ({ page }) => {
    const s0 = await state(page);
    expect(s0.toads).toHaveLength(L.TOADS.length);
    expect(s0.enemies.at(-1)!.kind).toBe('toad');
    expect(s0.toads[0].x).toBe(TOAD_X);
    await teleport(page, TOAD_X - 28);                                           // the firefly hovers just in front of it
    await page.waitForFunction(() => window.__game!.getState().toads[0].phase === 'aiming', undefined, { timeout: 4000 });
    let s = await state(page);
    expect(s.firefly!.dark).toBe(false);
    expect(s.enemies[toadIndex].anim).toBe(TOAD.LOOK.KEYS.puff);
    await page.waitForFunction(() => window.__game!.getState().firefly!.dark, undefined, { timeout: 3000 });
    s = await state(page);
    expect(s.firefly!.radius).toBe(0);
    expect(s.night!.lights[1].radius).toBe(0);                                   // only the cat's own light is left
    // Away from the toad (or it would catch the firefly again as soon as it shines): the light comes back.
    await teleport(page, QUIET);
    // Game time, not a wall-clock timeout: on a loaded machine Phaser caps the frames' delta and game time runs slower.
    await wait(page, FIREFLY.DOUSE.DARK_MS + 100);
    s = await state(page);
    expect(s.firefly!.dark).toBe(false);
    await wait(page, FIREFLY.DOUSE.RELIGHT_MS + 100);
    s = await state(page);
    expect(s.firefly!.radius).toBeGreaterThan(FIREFLY.LIGHT.RADIUS_PX * (1 - FIREFLY.LIGHT.PULSE) - 0.01);
    expect(s.deaths).toBe(0);
});

test('a meow while the toad puffs up scares it: no tongue, the firefly keeps shining', async ({ page }) => {
    await teleport(page, TOAD_X - 28);
    await page.waitForFunction(() => window.__game!.getState().toads[0].phase === 'aiming', undefined, { timeout: 4000 });
    await page.evaluate(() => window.__game!.press(['meow'], 60));
    let s = await state(page);
    expect(s.toads[0].scared).toBe(true);
    expect(s.toads[0].phase).toBe('sitting');
    expect(s.firefly!.flashing).toBe(true);
    await wait(page, TOAD.AIM_MS + TOAD.SHOOT_MS + 300);
    s = await state(page);
    expect(s.firefly!.dark).toBe(false);
    expect(s.toads[0].reach).toBe(0);
    expect(s.toads[0].scared).toBe(true);
});

test('the claw drives the toad off; after the cat\'s death it is back on its spot', async ({ page }) => {
    await teleport(page, TOAD_X - 16);
    await wait(page, 100);
    await page.evaluate(() => window.__game!.press(['claw'], 60));
    await page.waitForFunction(() => window.__game!.getState().toads[0].gone);
    await wait(page, 800);
    let s = await state(page);
    expect(s.enemies[toadIndex].spriteAlpha).toBeLessThan(0.1);
    expect(s.deaths).toBe(0);
    await teleport(page, NEXT_PIT.x, NEXT_PIT.y);
    await page.waitForFunction(() => window.__game!.getState().deaths === 1);
    await page.waitForFunction(() => !window.__game!.getState().player!.dying && window.__game!.getState().player!.onGround);
    s = await state(page);
    expect(s.toads[0].gone).toBe(false);
    expect(s.toads[0].x).toBe(TOAD_X);
    expect(s.toads[0].phase).toBe('sitting');
    expect(s.enemies[toadIndex].spriteAlpha).toBe(1);
});

test('the cat can walk right through a toad: it never hurts', async ({ page }) => {
    await teleport(page, TOAD_X - 2 * TILE);
    await page.evaluate(() => window.__game!.press(['right'], 600));             // across it and on (short of the pit)
    await wait(page, 300);
    const s = await state(page);
    expect(s.player!.x).toBeGreaterThan(TOAD_X + TILE);
    expect(s.enemies[toadIndex].harmful).toBe(false);
    expect(s.deaths).toBe(0);
    expect(s.lives).toBe(LIVES.START);
});
