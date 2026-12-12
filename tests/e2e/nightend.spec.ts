import { test, expect, type Page } from '@playwright/test';
import { AUDIO, FIREFLY, PLAYER, TILE, levelOf } from '../../src/config/constants';
import { landmarks } from './landmarks';

// The night's own pieces of M14 step 11: the golden fish in the hollow tree (shown only by the firefly's flash), the toad's
// cue zone (no scene: its tongue stuns the firefly, dark through deaths until the next zone lights it again), the scenes
// skipped (the same outcome at once: the night lifted, the level done), and the firefly on the boat's lantern on the river.
// The whole night played through, scenes and all, is route.spec.ts "level 5 (the night)".

const NIGHT_LEVEL = levelOf('night');
const L = landmarks(NIGHT_LEVEL);
const feet = (row: number) => row * TILE - PLAYER.HEIGHT / 2;
const at = (col: number) => col * TILE + TILE / 2;
const state = (page: Page) => page.evaluate(() => window.__game!.getState());
const wait = (page: Page, ms: number) => page.evaluate(m => window.__game!.wait(m), ms);
const teleport = (page: Page, x: number, y = feet(15)) => page.evaluate(([px, py]) => window.__game!.teleport(px, py), [x, y]);
const cueX = (cue: string) => L.CUES.find(c => c.cue === cue)!.x;
/** Walks right from `fromX` into the zone of the scene `script` and waits until it has started. */
const walkInto = async (page: Page, script: string, fromX: number, row = 15) => {
    await teleport(page, fromX, feet(row));
    await page.waitForFunction(() => window.__game!.getState().player!.onGround);
    await page.evaluate(() => window.__game!.hold(['right']));
    await page.waitForFunction(id => window.__game!.getState().cutscene?.id === id, script, { timeout: 5000 });
    await page.evaluate(() => window.__game!.release(['right']));
};
const skipScene = async (page: Page) => {
    await page.evaluate(() => window.__game!.press(['back'], 50));
    await page.waitForFunction(() => window.__game!.getState().cutscene === null);
};

test.beforeEach(async ({ page }) => {
    await page.goto(`/?play=${NIGHT_LEVEL}`);
    await page.waitForFunction(() => window.__game?.getState().player?.onGround === true && window.__game!.getState().firefly !== null);
});

test('the golden fish hides in the hollow tree: a jump at it finds nothing until the firefly\'s flash shows it', async ({ page }) => {
    const hollow = L.HOLLOWS[0];
    let s = await state(page);
    expect(s.hollows).toHaveLength(L.HOLLOWS.length);                            // a second at the mushroom path's end since 2026-12-12
    expect(s.hollows[0]).toMatchObject({ x: hollow.x, shown: false });
    expect(s.treasures.total).toBe(2);
    await teleport(page, hollow.x - 8);
    await wait(page, 1200);                                                      // the firefly catches up
    await page.evaluate(() => window.__game!.press(['jump'], 200));
    await wait(page, 900);
    expect((await state(page)).treasures.found).toBe(0);                         // through the hidden fish
    await page.waitForFunction(() => !window.__game!.getState().firefly!.dark);
    await page.evaluate(() => window.__game!.press(['meow'], 60));
    await page.waitForFunction(() => window.__game!.getState().hollows[0].shown);
    await page.waitForFunction(() => window.__game!.getState().player!.onGround);
    await page.evaluate(() => window.__game!.press(['jump'], 200));
    await page.waitForFunction(() => window.__game!.getState().treasures.found === 1);
    s = await state(page);
    expect(s.treasures.saved).toEqual(['night:0']);
    expect(s.sfx).toContain(AUDIO.SFX.SECRET.key);
});

test('the toad\'s zone stuns the firefly with no scene: dark through a death and long after a douse, until the next zone', async ({ page }) => {
    await teleport(page, at(144));                                               // the checkpoint before the zone
    await page.waitForFunction(() => window.__game!.getState().checkpointGlow[2]);
    await teleport(page, cueX('toad-lick') - 2 * TILE);
    await wait(page, 1200);                                                      // the firefly catches up
    expect((await state(page)).firefly!.dark).toBe(false);
    await page.evaluate(() => window.__game!.press(['right'], 400));             // through the zone, short of the toad
    await page.waitForFunction(() => window.__game!.getState().firefly!.stunned, undefined, { timeout: 3000 });
    let s = await state(page);
    expect(s.cutscene).toBeNull();
    expect(s.cutsceneLog.started).toEqual([]);
    expect(s.sfx).toContain(AUDIO.SFX.DOUSE.key);
    expect(s.firefly!).toMatchObject({ stunned: true, dark: true, radius: 0 });
    await teleport(page, 160 * TILE, 12 * TILE);                                 // into the pit (cols 159-161)
    await page.waitForFunction(() => window.__game!.getState().deaths === 1);
    await page.waitForFunction(() => !window.__game!.getState().player!.dying && window.__game!.getState().player!.onGround);
    await wait(page, FIREFLY.DOUSE.DARK_MS + FIREFLY.DOUSE.RELIGHT_MS + 500);
    s = await state(page);
    expect(Math.abs(s.player!.x - at(144))).toBeLessThan(2);
    expect(s.firefly!).toMatchObject({ stunned: true, dark: true });
    await teleport(page, cueX('firefly-wake') - 6);                              // into the next zone, just past the pit (cols 171-172)
    await page.waitForFunction(() => !window.__game!.getState().firefly!.dark);
    s = await state(page);
    expect(s.firefly!.stunned).toBe(false);
    expect(s.cutscene).toBeNull();
});

test('skipped scenes end the same: the night lifted at once, the level done at the boat', async ({ page }) => {
    await walkInto(page, 'swarm-lake', at(297), 9);                               // on the hilltop
    expect((await state(page)).nightStrength).toBe(1);
    await skipScene(page);
    let s = await state(page);
    expect(s.swarm).toMatchObject({ arrived: true, gathered: 1, lift: 1 });
    expect(s.nightStrength).toBe(0);
    expect(s.sfx).toContain(AUDIO.SFX.SWARM.key);
    await walkInto(page, 'boat-bird', at(306), 11);                               // down the hill's last steps
    await skipScene(page);
    await page.waitForFunction(() => window.__game!.getState().scene === 'LevelComplete');
    s = await state(page);
    expect(s.deaths).toBe(0);
});

test('on the river the firefly sits on the boat\'s lantern', async ({ page }) => {
    await page.goto('/?play=river');
    await page.waitForFunction(() => window.__game?.getState().river != null && window.__game.getState().hud !== null);
    await page.evaluate(() => window.__game!.teleport(0, 0));
    await wait(page, 300);
    const r = (await state(page)).river!;
    expect(r.art.boatVisible).toBe(true);
    expect(r.art.lanternFirefly).toBe(true);
});
