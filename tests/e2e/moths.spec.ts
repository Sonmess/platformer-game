import { test, expect, type Page } from '@playwright/test';
import { MOTHS, PLAYER, TILE, levelOf } from '../../src/config/constants';
import { landmarks } from './landmarks';

// A swarm of moths (M14 step 8): the firefly near their spot → they crowd it and its light dims; a meow (the flash)
// scatters them and the light comes back; they stay away until the cat dies; they give up on a firefly that leaves their
// leash. The swarm's spot is over the edge of the marsh (col 182.5, row 11), away from the toads.

const NIGHT_LEVEL = levelOf('night');
const GROUND_Y = 15 * TILE - PLAYER.HEIGHT / 2;
const L = landmarks(NIGHT_LEVEL);
const HOME = L.MOTHS[0];
/** Out of their leash: back on the ground before the toad's scene (no toad near). */
const AWAY = 112 * TILE;
const PIT = { x: 172 * TILE, y: 12 * TILE };            // the pit before the moths (cols 171-172)
const state = (page: Page) => page.evaluate(() => window.__game!.getState());
const wait = (page: Page, ms: number) => page.evaluate(m => window.__game!.wait(m), ms);
const teleport = (page: Page, x: number, y = GROUND_Y) => page.evaluate(([px, py]) => window.__game!.teleport(px, py), [x, y]);
/** The firefly's light as given to the dark vs its own radius. */
const lightShare = async (page: Page) => {
    const s = await state(page);
    return s.night!.lights[1].radius / s.firefly!.radius;
};
const crowd = async (page: Page) => {
    await teleport(page, HOME.x - TILE);
    await page.waitForFunction(() => window.__game!.getState().moths[0].dim === 1, undefined, { timeout: 4000 });
};

test.beforeEach(async ({ page }) => {
    await page.goto(`/?play=${NIGHT_LEVEL}`);
    await page.waitForFunction(() => window.__game?.getState().player?.onGround === true && window.__game!.getState().firefly !== null);
});

test('moths flutter at their spot; the firefly near it: they crowd it and its light dims', async ({ page }) => {
    let s = await state(page);
    expect(s.moths).toHaveLength(L.MOTHS.length);                              // a second swarm over the pond since 2026-12-12
    expect(s.moths[0]).toMatchObject({ phase: 'idle', x: HOME.x, y: HOME.y, dim: 0, count: MOTHS.COUNT });
    expect(await lightShare(page)).toBeCloseTo(1, 5);
    await crowd(page);
    s = await state(page);
    expect(s.moths[0].phase).toBe('swarming');
    expect(Math.hypot(s.moths[0].x - s.firefly!.x, s.moths[0].y - s.firefly!.y)).toBeLessThanOrEqual(MOTHS.CLOSE_PX);
    expect(await lightShare(page)).toBeCloseTo(1 - MOTHS.DIM.SHARE, 5);
    expect(s.deaths).toBe(0);
});

test('a meow scatters them, the light comes back; they stay away, and are back on their spot after a death', async ({ page }) => {
    await crowd(page);
    await page.evaluate(() => window.__game!.press(['meow'], 60));
    expect((await state(page)).moths[0].phase).toBe('scattering');
    await wait(page, MOTHS.SCATTER.MS + MOTHS.DIM.MS + 100);
    let s = await state(page);
    expect(s.moths[0]).toMatchObject({ phase: 'gone', dim: 0, count: 0 });
    expect(await lightShare(page)).toBeCloseTo(1, 5);
    await wait(page, 2000);
    expect((await state(page)).moths[0].phase).toBe('gone');
    await teleport(page, PIT.x, PIT.y);
    await page.waitForFunction(() => window.__game!.getState().deaths === 1);
    await page.waitForFunction(() => !window.__game!.getState().player!.dying && window.__game!.getState().player!.onGround);
    s = await state(page);
    expect(s.moths[0]).toMatchObject({ phase: 'idle', x: HOME.x, y: HOME.y, dim: 0, count: MOTHS.COUNT });
});

test('they give up on a firefly that leaves their leash: home again, the light is whole', async ({ page }) => {
    await crowd(page);
    await teleport(page, AWAY);
    await page.waitForFunction(() => window.__game!.getState().moths[0].phase === 'idle', undefined, { timeout: 4000 });
    await wait(page, MOTHS.DIM.MS);
    const s = await state(page);
    expect(s.moths[0]).toMatchObject({ x: HOME.x, y: HOME.y, dim: 0 });
    expect(await lightShare(page)).toBeCloseTo(1, 5);
});
