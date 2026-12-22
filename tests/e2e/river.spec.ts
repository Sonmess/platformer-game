import { test, expect, type Page } from '@playwright/test';
import { AUDIO, LEVELS, RESULTS, RIVER } from '../../src/config/constants';
import { RESTARTS } from './flow';

// The boat ride (M6 step 1): level 4 runs in its own scene, the boat drifts forward, ← → steer it across the river
// (never off it), a jump key makes it hop, and the landing at the route's end finishes the level.
const RIVER_LEVEL = LEVELS.findIndex(l => l.kind === 'river') + 1;

const state = (page: Page) => page.evaluate(() => window.__game!.getState());
const wait = (page: Page, ms: number) => page.evaluate(m => window.__game!.wait(m), ms);

test.beforeEach(async ({ page }) => {
    await page.goto(`/?play=${RIVER_LEVEL}`);
    await page.waitForFunction(() => window.__game?.getState().river != null && window.__game!.getState().hud !== null);
    await page.evaluate(() => window.__game!.teleport(0, 0));       // past the cast-off (it has its own test)
});

test('the ride starts moored by the jetty: the rope snaps, the boat gathers speed; no steering while tied', async ({ page }) => {
    await page.goto(`/?play=${RIVER_LEVEL}`);
    await page.waitForFunction(() => window.__game?.getState().river != null && window.__game!.getState().hud !== null);
    let s = await state(page);
    expect(s.river).toMatchObject({ moored: true, x: RIVER.CAST_OFF.BOAT_X, z: 0 });
    await page.evaluate(() => window.__game!.press(['right'], 300));
    s = await state(page);
    expect(s.river).toMatchObject({ moored: true, x: RIVER.CAST_OFF.BOAT_X, z: 0 });
    await page.waitForFunction(() => window.__game!.getState().river!.castingOff);
    expect((await state(page)).sfx).toContain('sfx-snap');
    await page.waitForFunction(() => !window.__game!.getState().river!.castingOff);
    const z = (await state(page)).river!.z;
    expect(z).toBeGreaterThan(0);
    await wait(page, 1000);
    expect((await state(page)).river!.z - z).toBeGreaterThan(RIVER.SPEED * 0.8);    // full speed now
});

test('level 4 is a boat ride in its own scene: the boat drifts forward on its own', async ({ page }) => {
    let s = await state(page);
    expect(s).toMatchObject({ scene: 'River', levelNumber: RIVER_LEVEL, levelName: 'Plavba po rieke', player: null, lives: 3 });
    expect(s.river).toMatchObject({ x: 0, vx: 0, height: 0, airborne: false, width: RIVER.WIDTH });
    const z = s.river!.z;
    await wait(page, 1000);
    s = await state(page);
    expect(s.river!.z - z).toBeGreaterThan(RIVER.SPEED * 0.8);                // ~SPEED px per second of game time
    expect(s.river!.z - z).toBeLessThan(RIVER.SPEED * 1.3);
    expect(s.river!.x).toBe(0);
});

test('← → steer the boat across; it eases to a stop and never leaves the water', async ({ page }) => {
    await page.evaluate(() => window.__game!.press(['right'], 400));
    let s = await state(page);
    expect(s.river!.x).toBeGreaterThan(20);
    await wait(page, 600);
    s = await state(page);
    expect(s.river!.vx).toBe(0);                                              // let go: drifts to a stop
    const limit = (RIVER.WIDTH - RIVER.BOAT.WIDTH) / 2;
    await page.evaluate(() => window.__game!.press(['left'], 3000));          // far longer than the river is wide
    s = await state(page);
    expect(s.river!.x).toBeCloseTo(-limit, 5);
});

test('a jump key makes the boat hop and land back on the water', async ({ page }) => {
    await page.evaluate(() => window.__game!.press(['jump'], 80));
    const peak = await page.evaluate(async () => {
        let max = 0;
        for (let t = 0; t < 500; t += 16) { max = Math.max(max, window.__game!.getState().river!.height); await window.__game!.wait(16); }
        return max;
    });
    expect(peak).toBeGreaterThan(RIVER.HOP.HEIGHT_PX * 0.8);
    await page.waitForFunction(() => !window.__game!.getState().river!.airborne);
    expect((await state(page)).river!.height).toBe(0);
});

test('the landing at the end of the route finishes the level: results, the next level unlocked', async ({ page }) => {
    const { length } = (await state(page)).river!;
    await page.evaluate(z => window.__game!.teleport(0, z), length - RIVER.SPEED);   // a second before the shore
    await page.waitForFunction(() => window.__game!.getState().scene === 'LevelComplete');
    const s = await state(page);
    expect(s.results).not.toBeNull();
    expect(s.finalScreen).toBe(RIVER_LEVEL === LEVELS.length);
});

test('the pause freezes the ride; Q leaves to the title', async ({ page }) => {
    await page.evaluate(() => window.__game!.press(['pause'], 50));
    await page.waitForFunction(() => window.__game!.getState().paused);
    const z = (await state(page)).river!.z;
    await wait(page, 500);
    expect((await state(page)).river!.z).toBe(z);
    expect((await state(page)).scene).toBe('Pause');
    await page.evaluate(() => window.__game!.press(['pause'], 50));           // resume
    await page.waitForFunction(() => !window.__game!.getState().paused);
    await wait(page, 300);
    expect((await state(page)).river!.z).toBeGreaterThan(z);
    await page.evaluate(() => window.__game!.press(['pause'], 50));
    await page.waitForFunction(() => window.__game!.getState().paused);
    await page.evaluate(() => window.__game!.press(['quit'], 50));
    await page.waitForFunction(() => window.__game!.getState().scene === 'Title');
    expect((await state(page)).river).toBeNull();
});

test(`R on the results rides level 4 again from the start; restarting ${RESTARTS}× leaks no listeners`, { tag: '@slow' }, async ({ page }) => {
    test.setTimeout(90_000);
    const first = (await state(page)).listeners;
    for (let i = 0; i < RESTARTS; i++) {
        const { length } = (await state(page)).river!;
        await page.evaluate(z => window.__game!.teleport(0, z), length - 10);
        await page.waitForFunction(() => window.__game!.getState().scene === 'LevelComplete');
        await wait(page, RESULTS.INPUT_DELAY_MS);
        await page.evaluate(() => window.__game!.press(['replay'], 100));
        await page.waitForFunction(() => window.__game!.getState().scene === 'River' && window.__game!.getState().hud !== null);
        const s = await state(page);
        expect(s.river!.z).toBeLessThan(RIVER.SPEED);
        expect(s.levelNumber).toBe(RIVER_LEVEL);
        expect(s.listeners, `after restart ${i + 1}`).toEqual(first);
    }
});

// ── Obstacles (M6 step 2) ───────────────────────────────────────────────────────────────────

/** The first thing of a type in the route (level order). */
const thing = async (page: Page, type: string, nth = 0) => (await state(page)).river!.things.filter(t => t.type === type)[nth];

test('a rock ahead costs a life: the boat stops and sinks, then comes back at the start, blinking', async ({ page }) => {
    const rock = await thing(page, 'rock');
    await page.evaluate(([x, z]) => window.__game!.teleport(x, z), [rock.x, rock.z - 60]);
    await page.waitForFunction(() => window.__game!.getState().river!.crashing);
    let s = await state(page);
    expect(s).toMatchObject({ lives: 2, deaths: 1 });
    expect(s.hud!.livesShown).toBe(2);
    expect(s.sfx).toContain('sfx-die');
    const stoppedAt = s.river!.z;
    await wait(page, RIVER.CRASH_MS / 2);
    expect((await state(page)).river!.z).toBe(stoppedAt);                    // stopped while it sinks
    await page.waitForFunction(() => !window.__game!.getState().river!.crashing);
    s = await state(page);
    expect(s.river).toMatchObject({ x: 0, invulnerable: true });
    expect(s.river!.z).toBeLessThan(RIVER.SPEED);                             // no buoy passed yet: the start
    await page.waitForFunction(() => !window.__game!.getState().river!.invulnerable);
});

test('steering around a rock: no crash', async ({ page }) => {
    const rock = await thing(page, 'rock');
    const clear = rock.x + (rock.width + RIVER.BOAT.WIDTH) / 2 + 6;
    await page.evaluate(([x, z]) => window.__game!.teleport(x, z), [clear, rock.z - 60]);
    await page.waitForFunction(z => window.__game!.getState().river!.z > z + 40, rock.z);
    expect((await state(page)).deaths).toBe(0);
});

test('a log across the river: hit without a hop, cleared with one', async ({ page }) => {
    const log = await thing(page, 'log');
    expect(log.width).toBe(RIVER.WIDTH);                                      // no way around it
    await page.evaluate(z => window.__game!.teleport(0, z), log.z - 30);
    await page.evaluate(() => window.__game!.press(['jump'], 100));
    await page.waitForFunction(z => window.__game!.getState().river!.z > z + 40, log.z);
    expect((await state(page)).deaths).toBe(0);

    await page.evaluate(z => window.__game!.teleport(0, z), log.z - 60);
    await page.waitForFunction(() => window.__game!.getState().river!.crashing);
    expect((await state(page)).deaths).toBe(1);
});

test('passing a buoy lights its lantern and makes it the checkpoint: a crash after it comes back there', async ({ page }) => {
    const buoy = await thing(page, 'buoy');
    await page.evaluate(z => window.__game!.teleport(0, z), buoy.z - 20);
    await page.waitForFunction(z => window.__game!.getState().checkpoint.y === z, buoy.z);
    expect((await state(page)).sfx).toContain('sfx-buoy');
    const rock = (await state(page)).river!.things.find(t => t.type === 'rock' && t.z > buoy.z)!;
    await page.evaluate(([x, z]) => window.__game!.teleport(x, z), [rock.x, rock.z - 40]);
    await page.waitForFunction(() => window.__game!.getState().river!.crashing);
    await page.waitForFunction(() => !window.__game!.getState().river!.crashing);
    const s = await state(page);
    expect(s.river!.z).toBeGreaterThanOrEqual(buoy.z);
    expect(s.river!.z).toBeLessThan(buoy.z + RIVER.SPEED);
});

test('no lives left: game over, and Enter there rides level 4 again with three lives', async ({ page }) => {
    const rock = await thing(page, 'rock');
    for (let i = 0; i < 3; i++) {
        await page.waitForFunction(() => !window.__game!.getState().river!.invulnerable && !window.__game!.getState().river!.crashing);
        await page.evaluate(([x, z]) => window.__game!.teleport(x, z), [rock.x, rock.z - 40]);
        await page.waitForFunction(d => window.__game!.getState().deaths === d, i + 1);
    }
    await page.waitForFunction(() => window.__game!.getState().scene === 'GameOver');
    await wait(page, 1000);
    await page.evaluate(() => window.__game!.press(['confirm'], 100));
    await page.waitForFunction(() => window.__game!.getState().scene === 'River' && window.__game!.getState().hud !== null);
    expect(await state(page)).toMatchObject({ lives: 3, deaths: 0, levelNumber: RIVER_LEVEL });
});

// ── The look (M6 step 3) ───────────────────────────────────────────────────────────────────

test('the art: the boat leans into a turn, the banks are decorated, a passed buoy lights its lantern, a crash shows red', async ({ page }) => {
    let s = await state(page);
    expect(s.river!.art.banks).toBeGreaterThan(20);
    expect(s.river!.art.boatFrame).toBe(0);
    await page.evaluate(() => window.__game!.hold(['left']));
    await page.waitForFunction(() => window.__game!.getState().river!.art.boatFrame === 1);
    await page.evaluate(() => { window.__game!.release(['left']); window.__game!.hold(['right']); });
    await page.waitForFunction(() => window.__game!.getState().river!.art.boatFrame === 2);
    await page.evaluate(() => window.__game!.release(['right']));
    await page.waitForFunction(() => window.__game!.getState().river!.art.boatFrame === 0);

    s = await state(page);
    const b = s.river!.things.findIndex(t => t.type === 'buoy');
    expect(s.river!.art.things[b].frame).toBe(0);
    await page.evaluate(z => window.__game!.teleport(0, z), s.river!.things[b].z - 30);
    await page.waitForFunction(i => window.__game!.getState().river!.art.things[i].frame === 1, b);

    const rock = (await state(page)).river!.things.find(t => t.type === 'rock' && t.z > s.river!.things[b].z)!;
    await page.evaluate(([x, z]) => window.__game!.teleport(x, z), [rock.x, rock.z - 40]);
    await page.waitForFunction(() => window.__game!.getState().river!.art.boatTinted);
    await page.waitForFunction(() => !window.__game!.getState().river!.crashing);
    s = await state(page);
    expect(s.river!.art.boatTinted).toBe(false);
});

// ── Sounds (M6 step 4) ─────────────────────────────────────────────────────────────────────

test('sounds: a hop swishes and lands with a splash, a crash knocks (and the cat cries), the boat song plays', async ({ page }) => {
    await page.waitForFunction(() => !window.__game!.getState().music.waiting);      // the boat song loads in the background (M11)
    expect((await state(page)).music).toMatchObject({ track: AUDIO.RIVER_MUSIC.key, instances: 1 });
    await page.evaluate(() => window.__game!.press(['jump'], 80));
    await page.waitForFunction(() => window.__game!.getState().sfx.includes('sfx-hop'));
    await page.waitForFunction(() => window.__game!.getState().sfx.includes('sfx-splash'));
    const rock = await thing(page, 'rock');
    await page.evaluate(([x, z]) => window.__game!.teleport(x, z), [rock.x, rock.z - 40]);
    await page.waitForFunction(() => window.__game!.getState().river!.crashing);
    const sfx = (await state(page)).sfx;
    expect(sfx).toContain('sfx-crash');
    expect(sfx).toContain('sfx-die');
});

// ── Feathers on the water (M6 step 5) ─────────────────────────────────────────────────────

test('feathers float on the water: steering through them collects their points, shown in the HUD', async ({ page }) => {
    let s = await state(page);
    const feathers = s.river!.things.filter(t => t.type === 'feather');
    expect(s).toMatchObject({ coins: 0, coinsTotal: feathers.length, pointsTotal: feathers.reduce((sum, f) => sum + f.value, 0), coinsLeft: feathers.length });
    const first = feathers[0];
    await page.evaluate(([x, z]) => window.__game!.teleport(x, z), [first.x, first.z - 20]);
    await page.waitForFunction(() => window.__game!.getState().coins === 2);         // the first line of two blue ones
    s = await state(page);
    expect(s).toMatchObject({ points: 2, coinsLeft: feathers.length - 2 });
    expect(s.hud!.coinsText).toBe('2');
    expect(s.sfx).toContain('sfx-coin');

    // A silver one on open water (not by a beaver's swim or on a log).
    const busy = s.river!.things.filter(t => t.type === 'beaver' || t.type === 'log').map(t => t.z);
    const silver = feathers.find(f => f.value === 5 && busy.every(z => Math.abs(z - f.z) > 120))!;
    await page.evaluate(([x, z]) => window.__game!.teleport(x, z), [silver.x, silver.z - 20]);
    await page.waitForFunction(() => window.__game!.getState().points === 7);
});

test('a picked feather stays gone after a crash; every 50 points give a life back', async ({ page }) => {
    test.setTimeout(90_000);
    const s0 = await state(page);
    const logs = s0.river!.things.filter(t => t.type === 'log').map(t => t.z);
    const feathers = s0.river!.things.filter(t => t.type === 'feather' && !logs.includes(t.z)).sort((a, b) => a.z - b.z);
    const rock = s0.river!.things.find(t => t.type === 'rock')!;
    // Lose a life first (at the start: nothing picked yet).
    await page.evaluate(([x, z]) => window.__game!.teleport(x, z), [rock.x, rock.z - 40]);
    await page.waitForFunction(() => window.__game!.getState().lives === 2);
    await page.waitForFunction(() => !window.__game!.getState().river!.crashing && !window.__game!.getState().river!.invulnerable);
    for (const f of feathers) {
        if ((await state(page)).totalPoints >= 50) break;
        const before = (await state(page)).coins;
        await page.evaluate(([x, z]) => window.__game!.teleport(x, z), [f.x, f.z - 12]);
        await page.waitForFunction(c => window.__game!.getState().coins > c, before);
    }
    const s = await state(page);
    expect(s.totalPoints).toBeGreaterThanOrEqual(50);
    expect(s.lives).toBe(3);                                                         // the life lost is back
    expect(s.sfx).toContain('sfx-life');
    // Back at the start again after a crash: the first feathers are not there to pick twice.
    const coins = s.coins;
    const first = feathers[0];
    await page.evaluate(([x, z]) => window.__game!.teleport(x, z), [first.x, first.z - 20]);
    await wait(page, 600);
    expect((await state(page)).coins).toBe(coins);
});

test('the results count the feathers of the ride', async ({ page }) => {
    const s = await state(page);
    const first = s.river!.things.find(t => t.type === 'feather')!;
    await page.evaluate(([x, z]) => window.__game!.teleport(x, z), [first.x, first.z - 20]);
    await page.waitForFunction(() => window.__game!.getState().coins === 2);
    await page.evaluate(z => window.__game!.teleport(0, z), s.river!.length - 10);
    await page.waitForFunction(() => window.__game!.getState().scene === 'LevelComplete');
    expect((await state(page)).results![0]).toBe(`Pierka: 2/${s.pointsTotal}`);
});

// ── The waterfall (M6 step 5b) ────────────────────────────────────────────────────────────

test('over the waterfall: no steering while it falls, a splash at the foot, then 1.5× faster on the lower water', async ({ page }) => {
    const fallsZ = (await state(page)).river!.fallsZ!;
    expect(fallsZ).toBeGreaterThan(0);
    expect((await state(page)).river).toMatchObject({ level: 0, speed: RIVER.SPEED });
    await page.evaluate(z => window.__game!.teleport(40, z), fallsZ - 60);
    await page.waitForFunction(() => window.__game!.getState().river!.falling);
    expect((await state(page)).sfx).toContain('sfx-fall');
    const x = (await state(page)).river!.x;
    await page.evaluate(() => window.__game!.hold(['right']));
    await wait(page, 200);
    expect((await state(page)).river!.x).toBe(x);                             // no steering in the air
    await page.evaluate(() => window.__game!.release(['right']));
    await page.waitForFunction(() => !window.__game!.getState().river!.falling);
    let s = await state(page);
    expect(s.river!.level).toBeLessThan(0);
    expect(s.river!.speed).toBeCloseTo(RIVER.SPEED * RIVER.FALLS.SPEED_BELOW, 6);
    expect(s.sfx).toContain('sfx-plunge');
    expect(s.deaths).toBe(0);
    const z = s.river!.z;
    await wait(page, 1000);
    s = await state(page);
    expect(s.river!.z - z).toBeGreaterThan(RIVER.SPEED * RIVER.FALLS.SPEED_BELOW * 0.8);
});

test('a crash below the waterfall comes back at the buoy below it, on the lower water, not falling again', async ({ page }) => {
    const s0 = await state(page);
    const fallsZ = s0.river!.fallsZ!;
    const buoy = s0.river!.things.find(t => t.type === 'buoy' && t.z > fallsZ)!;
    const rock = s0.river!.things.find(t => t.type === 'rock' && t.z > buoy.z)!;
    await page.evaluate(z => window.__game!.teleport(0, z), buoy.z - 20);
    await page.waitForFunction(z => window.__game!.getState().checkpoint.y === z, buoy.z);
    await page.evaluate(([x, z]) => window.__game!.teleport(x, z), [rock.x, rock.z - 40]);
    await page.waitForFunction(() => window.__game!.getState().river!.crashing);
    await page.waitForFunction(() => !window.__game!.getState().river!.crashing);
    const s = await state(page);
    expect(s.river!.z).toBeGreaterThanOrEqual(buoy.z);
    expect(s.river).toMatchObject({ falling: false, level: -60 });
});

// ── Beavers (M6 step 6) ────────────────────────────────────────────────────────────────────

test('a beaver swims back and forth across the river', async ({ page }) => {
    const b0 = (await state(page)).river!.beavers[0];
    expect(b0.harmful).toBe(true);
    const xs: number[] = [];
    for (let i = 0; i < 12; i++) { await wait(page, 400); xs.push((await state(page)).river!.beavers[0].x); }
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(100);
});

test('touching a beaver is a crash; a meow sends it under, and the boat passes over it', async ({ page }) => {
    const b = (await state(page)).river!.beavers[0];
    // Right in its way: a crash.
    await page.evaluate(([x, z]) => window.__game!.teleport(x, z), [b.x, b.z - 30]);
    await page.waitForFunction(() => window.__game!.getState().deaths === 1);
    await page.waitForFunction(() => !window.__game!.getState().river!.crashing && !window.__game!.getState().river!.invulnerable);

    // Again, with a meow first: it dives (a splash, then gone), harmless; the boat rides over it.
    const now = (await state(page)).river!.beavers[0];
    await page.evaluate(([x, z]) => window.__game!.teleport(x, z), [now.x, now.z - 120]);
    await page.evaluate(() => window.__game!.press(['meow'], 50));
    await page.waitForFunction(() => window.__game!.getState().river!.beavers[0].diving);
    let s = await state(page);
    expect(s.river!.beavers[0].harmful).toBe(false);
    expect(s.sfx).toContain('sfx-dive');
    expect(s.sfx).toContain('sfx-meow');
    expect(s.meow.cooldownMs).toBeGreaterThan(0);
    expect(s.hud!.meowReady).toBe(false);
    await page.waitForFunction(z => window.__game!.getState().river!.z > z + 30, now.z);
    s = await state(page);
    expect(s.deaths).toBe(1);
    // It comes up again later (bubbles first), chattering — heard while it is ahead of the boat.
    await page.evaluate(z => window.__game!.teleport(0, z), now.z - 400);
    await page.waitForFunction(() => window.__game!.getState().river!.beavers[0].surfacing);
    await page.waitForFunction(() => !window.__game!.getState().river!.beavers[0].diving);
    expect((await state(page)).sfx).toContain('sfx-beaver');
});

test('a meow out of reach does nothing to a beaver far ahead', async ({ page }) => {
    const b = (await state(page)).river!.beavers[0];
    await page.evaluate(z => window.__game!.teleport(0, z), b.z - RIVER.MEOW_RANGE - 200);
    await page.evaluate(() => window.__game!.press(['meow'], 50));
    await wait(page, 200);
    expect((await state(page)).river!.beavers[0].diving).toBe(false);
});

// ── Currents and whirlpools (M6 step 7) ───────────────────────────────────────────────────

test('a current pushes the boat sideways; steering holds against it', async ({ page }) => {
    const c = (await state(page)).river!.things.find(t => t.type === 'current')!;
    await page.evaluate(z => window.__game!.teleport(0, z), c.z + 5);
    await wait(page, 100);
    let s = await state(page);
    expect(Math.abs(s.river!.push)).toBe(RIVER.FLOW.CURRENT);
    const dir = Math.sign(s.river!.push);
    await wait(page, 400);
    expect((await state(page)).river!.x * dir).toBeGreaterThan(20);           // carried along without steering
    const x = (await state(page)).river!.x;
    await page.evaluate(k => window.__game!.hold([k as 'left']), dir > 0 ? 'left' : 'right');
    await wait(page, 400);
    s = await state(page);
    await page.evaluate(k => window.__game!.release([k as 'left']), dir > 0 ? 'left' : 'right');
    expect(s.river!.x * dir).toBeLessThan(x * dir);                           // steering wins
});

test('a whirlpool pulls the boat toward its eye: in the eye it is a crash, steering away escapes', async ({ page }) => {
    const w = (await state(page)).river!.things.find(t => t.type === 'whirlpool')!;
    // Left alone near it: pulled in and sucked under.
    await page.evaluate(([x, z]) => window.__game!.teleport(x, z), [w.x - 45, w.z - 30]);
    await page.waitForFunction(() => window.__game!.getState().sfx.includes('sfx-whirl'));
    expect((await state(page)).river!.push).toBeGreaterThan(0);
    await page.waitForFunction(() => window.__game!.getState().river!.crashing);
    expect((await state(page)).deaths).toBe(1);
    await page.waitForFunction(() => !window.__game!.getState().river!.crashing && !window.__game!.getState().river!.invulnerable);

    // Steering away from it: past it without a crash.
    await page.evaluate(([x, z]) => window.__game!.teleport(x, z), [w.x - 45, w.z - 30]);
    await page.evaluate(() => window.__game!.hold(['left']));
    await page.waitForFunction(z => window.__game!.getState().river!.z > z + 90, w.z);
    await page.evaluate(() => window.__game!.release(['left']));
    expect((await state(page)).deaths).toBe(1);
});

// ── The yarn ball (M6 step 8) ─────────────────────────────────────────────────────────────

test('a yarn ball on the water puffs the cat up; a crash then only shrinks it, no life lost', async ({ page }) => {
    const s0 = await state(page);
    const yarn = s0.river!.things.find(t => t.type === 'yarn')!;
    expect(s0.yarnsLeft).toBe(1);
    await page.evaluate(([x, z]) => window.__game!.teleport(x, z), [yarn.x, yarn.z - 20]);
    await page.waitForFunction(() => window.__game!.getState().river!.big);
    let s = await state(page);
    expect(s.yarnsLeft).toBe(0);
    expect(s.sfx).toContain('sfx-grow');
    const rock = s.river!.things.find(t => t.type === 'rock' && t.z > yarn.z)!;
    await page.evaluate(([x, z]) => window.__game!.teleport(x, z), [rock.x, rock.z - 40]);
    await page.waitForFunction(() => !window.__game!.getState().river!.big);
    s = await state(page);
    expect(s).toMatchObject({ lives: 3, deaths: 0 });
    expect(s.river!.invulnerable).toBe(true);
    expect(s.sfx).toContain('sfx-shrink');
});

test('the boat lantern flickers', async ({ page }) => {
    const seen = new Set<number>();
    for (let i = 0; i < 12; i++) {
        const l = (await state(page)).river!.lantern;
        expect(l).toBeGreaterThanOrEqual(RIVER.LANTERN.MIN);
        expect(l).toBeLessThanOrEqual(1);
        seen.add(Math.round(l * 100));
        await wait(page, RIVER.LANTERN.FLICKER_MS);
    }
    expect(seen.size).toBeGreaterThan(4);
});

// ── Animals on the banks (M6 step 8c) ─────────────────────────────────────────────────────

test('a hedgehog on the bank: out of the forest as the boat nears, sniffs the water, rolls back; it hurts nobody', async ({ page }) => {
    const h = (await state(page)).river!.shore[0];
    expect(h).toMatchObject({ animal: 'hedgehog', phase: 'hidden' });
    await page.evaluate(z => window.__game!.teleport(0, z), h.z - RIVER.SHORE.HEDGEHOG.TRIGGER_S * RIVER.SPEED - 40);
    await page.waitForFunction(() => window.__game!.getState().river!.shore[0].phase === 'coming');
    await page.waitForFunction(() => window.__game!.getState().river!.shore[0].phase === 'acting');
    expect((await state(page)).river!.shore[0].offset).toBe(RIVER.SHORE.HEDGEHOG.NEAR);
    expect((await state(page)).sfx).toContain('sfx-sniff');
    await page.waitForFunction(() => window.__game!.getState().river!.shore[0].phase === 'leaving');
    await page.waitForFunction(() => window.__game!.getState().river!.shore[0].phase === 'gone');
    expect((await state(page)).deaths).toBe(0);
});

test('a beaver on the bank gnaws a branch and leaps into the water; a deer drinks and bounds away', async ({ page }) => {
    test.setTimeout(60_000);
    const shore = (await state(page)).river!.shore;
    const b = shore.findIndex(a => a.animal === 'beaver'), d = shore.findIndex(a => a.animal === 'deer');
    /** Keeps the boat at a clear spot past the animal's trigger (no obstacle in reach) until the animal reaches `phase`. */
    const holdUntil = (x: number, z: number, i: number, phase: string) => page.evaluate(async ([x, z, i, phase]) => {
        const g = window.__game!;
        for (let t = 0; t < 15000; t += 50) {
            g.teleport(x as number, z as number);
            if (g.getState().river!.shore[i as number].phase === phase) return;
            await g.wait(50);
        }
        throw new Error('the animal never got to ' + phase);
    }, [x, z, i, phase] as const);

    await holdUntil(80, shore[b].z - 300, b, 'acting');                       // the first bank beaver: open water at 1000
    expect((await state(page)).sfx).toContain('sfx-gnaw');
    await holdUntil(80, shore[b].z - 300, b, 'gone');
    let s = await state(page);
    expect(s.river!.shore[b].offset).toBe(RIVER.SHORE.BEAVER.LEAVE_TO);          // into the water, not back
    expect(s.sfx).toContain('sfx-dive');

    await holdUntil(0, shore[d].z - 380, d, 'acting');                         // the first deer: between the beaver and the log
    expect((await state(page)).sfx).toContain('sfx-drink');
    await holdUntil(0, shore[d].z - 380, d, 'gone');
    s = await state(page);
    expect(s.river!.shore[d].offset).toBe(RIVER.SHORE.DEER.FAR);
    expect(s.deaths).toBe(0);
});

test('an owl on the bank hoots as the boat comes and turns its head as it passes; fireflies glow over the banks', async ({ page }) => {
    const owl = (await state(page)).river!.owls[0];
    expect(owl).toMatchObject({ frame: 0, hooted: false });
    expect((await state(page)).river!.fireflies).toBeGreaterThan(0);
    await page.evaluate(z => window.__game!.teleport(0, z), owl.z - RIVER.OWL.HOOT_AT - 40);
    await page.waitForFunction(() => window.__game!.getState().river!.owls[0].hooted);
    expect((await state(page)).river!.owls[0].frame).toBe(RIVER.ART.OWL.frames.hoot);
    expect((await state(page)).sfx).toContain('sfx-hoot');
    // Holding the boat right beside it (clear water there): the head turned toward the river.
    const frame = await page.evaluate(async z => {
        const g = window.__game!;
        for (let t = 0; t < 1200; t += 50) { g.teleport(0, z); await g.wait(50); }
        return g.getState().river!.owls[0].frame;
    }, owl.z - 40);
    expect(frame).toBe(owl.side < 0 ? RIVER.ART.OWL.frames.right : RIVER.ART.OWL.frames.left);
});
