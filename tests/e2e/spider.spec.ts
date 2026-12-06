import { test, expect, type Page } from '@playwright/test';
import { PLAYER, SPIDER, TILE, levelOf } from '../../src/config/constants';
import { landmarks } from './landmarks';

// The spider on its thread (M14 step 7): only its eyes show in the dark; the cat under it → it twitches, drops and hurts
// a cat that stopped there; a running cat gets past; a meow sends it back up; the claw drives it off for good. These use
// the first spider (col 33.5, row 7, over flat ground past the first ledge).

const NIGHT_LEVEL = levelOf('night');
const GROUND_Y = 15 * TILE - PLAYER.HEIGHT / 2;
const L = landmarks(NIGHT_LEVEL);
const SP = L.SPIDERS[0], SPIDER_X = SP.x;
const FIRST_PIT = { x: 22.5 * TILE, y: 12 * TILE };
const state = (page: Page) => page.evaluate(() => window.__game!.getState());
const wait = (page: Page, ms: number) => page.evaluate(m => window.__game!.wait(m), ms);
const teleport = (page: Page, x: number, y = GROUND_Y) => page.evaluate(([px, py]) => window.__game!.teleport(px, py), [x, y]);
/** Beside it, facing it: the drop lands next to the cat, within reach of the meow and the claw. */
const BESIDE = SPIDER_X - (SPIDER.TRIGGER_X - 2);

test.beforeEach(async ({ page }) => {
    await page.goto(`/?play=${NIGHT_LEVEL}`);
    await page.waitForFunction(() => window.__game?.getState().player?.onGround === true && window.__game!.getState().firefly !== null);
});

test('a spider hangs in the dark, only its eyes show; a cat stopping under it: it twitches, drops and hurts', async ({ page }) => {
    let s = await state(page);
    expect(s.spiders).toHaveLength(L.SPIDERS.length);
    const sp = s.spiders[0];
    expect(sp.x).toBe(SPIDER_X);
    expect(sp.phase).toBe('hanging');
    expect(sp.offset).toBe(SPIDER.HANG_PX);
    expect(sp.bottom).toBe(SPIDER.HANG_PX + (15 * TILE - (SP.y + SPIDER.HANG_PX)) - SPIDER.HEIGHT / 2 - SPIDER.GROUND_GAP_PX);
    expect(s.night!.eyes.some(e => e.kind === 'spider' && Math.abs(e.x - SPIDER_X) < 2 && e.alpha > 0.9)).toBe(true);
    await teleport(page, SPIDER_X);
    await page.waitForFunction(() => window.__game!.getState().spiders[0].phase !== 'hanging');
    expect((await state(page)).spiders[0].phase).toBe('twitching');
    await page.waitForFunction(() => window.__game!.getState().deaths === 1, undefined, { timeout: 3000 });
    // Back at the start: the spider hangs again.
    await page.waitForFunction(() => !window.__game!.getState().player!.dying && window.__game!.getState().player!.onGround);
    s = await state(page);
    expect(s.spiders[0].phase).toBe('hanging');
    expect(s.spiders[0].offset).toBe(SPIDER.HANG_PX);
});

test('a cat running under it at full speed is past before it lands', async ({ page }) => {
    await teleport(page, SPIDER_X - 5 * TILE);
    await wait(page, 300);
    await page.evaluate(() => window.__game!.press(['right'], 1500));
    const s = await state(page);
    expect(s.player!.x).toBeGreaterThan(SPIDER_X + 3 * TILE);
    expect(s.spiders[0].phase).not.toBe('hanging');                              // it did drop, behind the cat
    expect(s.deaths).toBe(0);
});

test('a meow sends a dropped spider back up its thread, harmless while scared', async ({ page }) => {
    await teleport(page, BESIDE);
    await page.waitForFunction(() => window.__game!.getState().spiders[0].phase === 'holding', undefined, { timeout: 3000 });
    let s = await state(page);
    expect(s.deaths).toBe(0);
    expect(s.spiders[0].offset).toBe(s.spiders[0].bottom);
    await page.evaluate(() => window.__game!.press(['meow'], 60));
    s = await state(page);
    expect(s.spiders[0].scared).toBe(true);
    expect(s.spiders[0].harmful).toBe(false);
    expect(s.spiders[0].phase).toBe('climbing');
    const low = s.spiders[0].offset;
    await wait(page, 600);
    s = await state(page);
    expect(s.spiders[0].offset).toBeLessThan(low - 20);
    expect(s.deaths).toBe(0);
});

test('the claw drives a spider off; it stays gone after the cat dies', async ({ page }) => {
    await teleport(page, BESIDE);
    await page.waitForFunction(() => window.__game!.getState().spiders[0].phase === 'holding', undefined, { timeout: 3000 });
    await page.evaluate(() => window.__game!.press(['claw'], 60));
    await page.waitForFunction(() => window.__game!.getState().spiders[0].gone);
    await teleport(page, FIRST_PIT.x, FIRST_PIT.y);
    await page.waitForFunction(() => window.__game!.getState().deaths === 1);
    await page.waitForFunction(() => !window.__game!.getState().player!.dying && window.__game!.getState().player!.onGround);
    const s = await state(page);
    expect(s.spiders[0].gone).toBe(true);
    expect(s.spiders[1].gone).toBe(false);
});
