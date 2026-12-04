import { test, expect, type Page } from '@playwright/test';
import { BOULDER, CLAW, LEVELS, PLAYER, TILE } from '../../src/config/constants';
import { landmarks } from './landmarks';

// The boulder with a crack (M7 step 6), in level 5: three claw hits break it and open the hidden room with the golden
// fish; it stays broken after a death.
const DAWN = LEVELS.findIndex(l => l.kind === 'platform' && l.sun) + 1;
const L = landmarks(DAWN);
const GROUND_Y = 15 * TILE - PLAYER.HEIGHT / 2;
const BOULDER_LEFT = L.BOULDERS[0].x;
const PIT = { x: 52.5 * TILE, y: 14 * TILE };       // the pit at cols 51-53


const state = (page: Page) => page.evaluate(() => window.__game!.getState());
const wait = (page: Page, ms: number) => page.evaluate(m => window.__game!.wait(m), ms);

test.beforeEach(async ({ page }) => {
    await page.goto(`/?play=${DAWN}`);
    await page.waitForFunction(() => window.__game?.getState().player?.onGround === true);
});

/** Stands facing the boulder (left of it) and claws once, waiting out the claw's cooldown. */
async function claw (page: Page)
{
    await page.evaluate(() => window.__game!.press(['claw'], 50));
    await wait(page, CLAW.COOLDOWN_MS + 50);
}

test('three claw hits crack and break the boulder; behind it the golden fish', async ({ page }) => {
    const fish = L.TREASURES[0];
    let s = await state(page);
    expect(s.boulders).toEqual([{ hits: 0, broken: false }]);
    expect(s.treasures).toMatchObject({ found: 0, total: 1 });
    const boulderLeft = BOULDER_LEFT;
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [boulderLeft - 10, GROUND_Y]);
    await page.evaluate(() => window.__game!.press(['right'], 60));            // face it
    await wait(page, 200);
    // It is solid: walking into it stops the cat.
    await page.evaluate(() => window.__game!.press(['right'], 400));
    expect((await state(page)).player!.x).toBeLessThan(boulderLeft);
    for (let i = 1; i < BOULDER.HITS; i++) {
        await claw(page);
        s = await state(page);
        expect(s.boulders[0]).toEqual({ hits: i, broken: false });
        expect(s.sfx).toContain('sfx-crack');
    }
    await claw(page);
    s = await state(page);
    expect(s.boulders[0].broken).toBe(true);
    expect(s.sfx).toContain('sfx-shatter');
    await page.evaluate(() => window.__game!.hold(['right']));
    await page.waitForFunction(() => window.__game!.getState().treasures.found === 1);
    await page.evaluate(() => window.__game!.release(['right']));
    expect((await state(page)).player!.x).toBeGreaterThan(fish.x - 2 * TILE);
});

test('a broken boulder stays broken after a death', async ({ page }) => {
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [BOULDER_LEFT - 10, GROUND_Y]);
    await page.evaluate(() => window.__game!.press(['right'], 60));
    await wait(page, 200);
    for (let i = 0; i < BOULDER.HITS; i++) await claw(page);
    expect((await state(page)).boulders[0].broken).toBe(true);
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [PIT.x, PIT.y]);              // into the pit
    await page.waitForFunction(() => window.__game!.getState().deaths === 1 && !window.__game!.getState().player!.dying);
    expect((await state(page)).boulders[0].broken).toBe(true);
});
