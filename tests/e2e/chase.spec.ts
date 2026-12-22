import { test, expect, type Page } from '@playwright/test';
import { AUDIO, CHASE, GAME, POWER, PROGRESS, RESULTS, SETTINGS, STORY, TITLE, levelDef, levelOf } from '../../src/config/constants';
import { stumbleLoss } from '../../src/core/bear';
import { TEXTS } from '../../src/config/texts';
import type { ChaseThing } from '../../src/core/chase';
import { RESTARTS } from './flow';

// The run from the bear (M13 steps 1–2): level 3 since M13, in its own scene, seen from in front of the cat (still a
// greybox). The cat runs forward on its own, ← → move it across the tunnel (never through its walls), a jump key makes
// it jump, and the route's end finishes the level; the results go on to the dusk scene and the dusk forest (level 4).
// A meow since 2026-12-18 (bats on roots). An older save is moved on.

const BEAR = levelOf('bear');
const state = (page: Page) => page.evaluate(() => window.__game!.getState());
const wait = (page: Page, ms: number) => page.evaluate(m => window.__game!.wait(m), ms);
const chase = async (page: Page) => (await state(page)).chase!;
/** Puts these things in the run instead of the level's, so the specs do not depend on the level design. */
const useThings = (page: Page, things: ChaseThing[]) => page.evaluate(t => window.__game!.setChaseThings(t), things);
const CHECKPOINTS: ChaseThing[] = [{ type: 'checkpoint', z: 800 }, { type: 'checkpoint', z: 1600 }];

test.describe('the run', () => {
    test.beforeEach(async ({ page }) => {
        await page.goto('/?play=bear');
        await page.waitForFunction(() => window.__game?.getState().chase != null && window.__game!.getState().hud !== null);
        await useThings(page, CHECKPOINTS);
    });

    test('level 3 is the bear\'s run in its own scene: the cat runs forward on its own', async ({ page }) => {
        const s = await state(page);
        expect(s).toMatchObject({ scene: 'Chase', levelNumber: BEAR, levelName: TEXTS.sk.levels.bear, player: null, river: null, lives: 3 });
        expect(levelDef(BEAR).kind).toBe('chase');
        const z = s.chase!.z;
        await wait(page, 1000);
        expect((await chase(page)).z - z).toBeGreaterThan(CHASE.SPEED * 0.8);
        expect((await chase(page)).x).toBe(0);                                   // no key: straight on
    });

    test('seen from in front of the cat (step 2): the eye\'s distance gives the reaction time, the tunnel is drawn, the meow in the HUD', async ({ page }) => {
        const s = await state(page);
        const V = CHASE.VIEW;
        // The floor at the bottom edge is SPEED × REACTION_S ahead of the cat (unit-tested in chase.test.ts).
        const bottomScale = (GAME.HEIGHT - V.HORIZON_Y) / (V.CAT_Y - V.HORIZON_Y);
        expect(s.chase!.camDist * (1 - 1 / bottomScale)).toBeCloseTo(CHASE.SPEED * V.REACTION_S, 3);
        expect(s.chase!.bands).toBeGreaterThan(V.DRAW_BEHIND / V.STRIPE_PX);       // from the far end to past the bottom edge
        expect(s.hud).toMatchObject({ meowShown: true });                          // since 2026-12-18: it sends bats off roots
        await page.evaluate(() => window.__game!.press(['meow'], 100));
        const after = await state(page);
        expect(after.meow.count).toBe(1);
        expect(after.meow.cooldownMs).toBeGreaterThan(0);
    });

    test('← → move the cat across; the tunnel\'s walls stop it', async ({ page }) => {
        await page.evaluate(() => window.__game!.press(['right'], 400));
        expect((await chase(page)).x).toBeGreaterThan(30);
        await page.evaluate(() => window.__game!.press(['left'], 3000));
        const limit = (CHASE.WIDTH - CHASE.CAT.WIDTH) / 2;
        const c = await chase(page);
        expect(c.x).toBe(-limit);
        expect(c.vx).toBe(0);
    });

    test('a jump lifts the cat and brings it back down', async ({ page }) => {
        const peak = await page.evaluate(async () => {
            const g = window.__game!;
            g.press(['jump'], 100);
            let top = 0;
            for (let i = 0; i < 30; i++) { top = Math.max(top, g.getState().chase!.height); await g.wait(20); }
            return top;
        });
        expect(peak).toBeGreaterThan(CHASE.HOP.HEIGHT_PX * 0.8);
        await page.waitForFunction(() => !window.__game!.getState().chase!.airborne);
        expect((await chase(page)).height).toBe(0);
    });

    test('the pause stops the run; resuming goes on', async ({ page }) => {
        await page.evaluate(() => window.__game!.press(['pause'], 50));
        await page.waitForFunction(() => window.__game!.getState().scene === 'Pause');
        const z = (await chase(page)).z;
        await wait(page, 500);
        expect((await chase(page)).z).toBe(z);
        await page.evaluate(() => window.__game!.press(['pause'], 50));
        await page.waitForFunction(() => window.__game!.getState().scene === 'Chase');
        await wait(page, 300);
        expect((await chase(page)).z).toBeGreaterThan(z);
    });

    test('the end of the tunnel finishes the level; Enter goes on to the dusk scene, then the dusk forest', async ({ page }) => {
        await page.evaluate(() => window.__game!.teleport(0, window.__game!.getState().chase!.length - 10));
        await page.waitForFunction(() => window.__game!.getState().scene === 'LevelComplete');
        expect((await state(page)).finalScreen).toBe(false);
        await wait(page, RESULTS.INPUT_DELAY_MS);
        await page.evaluate(() => window.__game!.press(['confirm'], 50));
        await page.waitForFunction(() => window.__game!.getState().scene === 'Story');
        expect((await state(page)).story).toMatchObject({ id: 'dusk' });
        await wait(page, STORY.INPUT_DELAY_MS);
        await page.evaluate(() => window.__game!.press(['back'], 50));
        await page.waitForFunction(n => window.__game!.getState().scene === 'Game' && window.__game!.getState().levelNumber === n, levelOf('dusk'));
    });

    test(`restarting the run from its results ${RESTARTS}× gives the same start`, { tag: '@slow' }, async ({ page }) => {
        test.setTimeout(180_000);
        // M13 step 13: also the descent (speed, floor, view, the cave-in's rocks), the end, the bear, the cave's bats, the points.
        const snapshot = async () => {
            const s = await state(page), c = s.chase!;
            return { levelNumber: s.levelNumber, lives: s.lives, deaths: s.deaths, coins: s.coins, points: s.points, x: c.x, height: c.height,
                speed: c.speed, floor: c.floor, camLevel: c.camLevel, camDist: c.camDist, falling: c.descent!.falling, roaring: c.descent!.roaring,
                finale: c.finale.phase, bear: { gap: c.bear.gap, x: c.bear.x }, big: c.big, invulnerable: c.invulnerable, hurt: c.hurt,
                bats: c.cave.bats.filter(b => b.phase !== 'hanging').length, flocks: c.cave.flocks.length,
                music: { track: s.music.track, instances: s.music.instances }, listeners: s.listeners };
        };
        await page.waitForFunction(() => !window.__game!.getState().music.waiting);      // the music loads in the background (M11)
        const first = await snapshot();
        for (let i = 0; i < RESTARTS; i++) {
            await page.evaluate(() => window.__game!.press(['right'], 200));
            // Through the cave-in (rocks falling, the bear roaring, the view shaking), then to the end.
            await page.evaluate(() => window.__game!.teleport(0, window.__game!.getState().chase!.descent!.collapse - 30));
            await page.waitForFunction(() => window.__game!.getState().chase!.descent!.falling > 0);
            await page.evaluate(() => window.__game!.teleport(40, window.__game!.getState().chase!.length - 10));
            await page.waitForFunction(() => window.__game!.getState().scene === 'LevelComplete');
            await wait(page, RESULTS.INPUT_DELAY_MS);
            await page.evaluate(() => window.__game!.press(['replay'], 100));
            await page.waitForFunction(() => window.__game!.getState().chase?.z === 0 || (window.__game!.getState().chase?.z ?? 99) < 20);
            expect(await snapshot(), `after restart ${i + 1}`).toEqual(first);
        }
    });
});

test.describe('the bear (step 3)', () => {
    const B = CHASE.BEAR;
    const stumble = (page: Page) => page.evaluate(() => window.__game!.stumble());
    /** Two stumbles close together: the bear has the cat. */
    const caughtTwice = async (page: Page) => {
        await stumble(page);
        await wait(page, B.STUMBLE_MS + 100);
        await stumble(page);
        await page.waitForFunction(() => {
            const c = window.__game!.getState().chase!;
            return c.caught || (!c.big && c.invulnerable);          // caught, or a big cat shrunk
        });
    };

    test.beforeEach(async ({ page }) => {
        await page.goto('/?play=bear');
        await page.waitForFunction(() => window.__game?.getState().chase != null && window.__game!.getState().hud !== null);
        await useThings(page, [...CHECKPOINTS, { type: 'yarn', x: 40, z: 1100 }]);
    });

    test('runs GAP_PX behind; a stumble slows the cat and brings it close, a scare only; then the cat draws away', async ({ page }) => {
        let c = await chase(page);
        expect(c.bear).toMatchObject({ gap: B.GAP_PX, close: false });
        expect(c.bear.z).toBeCloseTo(c.z - B.GAP_PX, 3);
        await stumble(page);
        c = await chase(page);
        expect(c.stumbling).toBe(true);
        await page.waitForFunction(() => !window.__game!.getState().chase!.stumbling);
        c = await chase(page);
        expect(c.bear.close).toBe(true);
        expect(c.bear.gap).toBeLessThan(B.CLOSE_PX);
        expect((await state(page))).toMatchObject({ lives: 3, deaths: 0 });
        // It draws away only slowly (one stumble's ground in FORGIVE_S): a second later the bear is a little farther back.
        const recover = stumbleLoss(B, B.STUMBLES_TO_CATCH.normal) / B.FORGIVE_S, gap = c.bear.gap;
        await wait(page, 1000);
        c = await chase(page);
        expect(c.bear.gap).toBeGreaterThan(gap + recover * 0.5);
        expect(c.bear.gap).toBeLessThan(gap + recover * 2);
        expect(c.bear.close).toBe(true);
    });

    test('a second stumble while it is close is a catch: a life, then back at the last checkpoint with the bear farther back, blinking', async ({ page }) => {
        await page.evaluate(() => window.__game!.teleport(0, 900));                // past the first checkpoint (z 800)
        await page.waitForFunction(() => window.__game!.getState().checkpoint.y === 800);
        await caughtTwice(page);
        let s = await state(page);
        expect(s.chase!.caught).toBe(true);
        expect(s).toMatchObject({ lives: 2, deaths: 1 });
        const z = s.chase!.z;
        await wait(page, 300);
        expect((await chase(page)).z).toBe(z);                                     // everything stops meanwhile
        await page.waitForFunction(() => !window.__game!.getState().chase!.caught);
        s = await state(page);
        expect(s.chase).toMatchObject({ x: 0, invulnerable: true, stumbling: false });
        expect(s.chase!.z).toBeLessThan(800 + 60);
        expect(s.chase!.bear.gap).toBeGreaterThan(B.GAP_PX);                      // farther back, closing in
        await stumble(page);                                                       // untouchable: nothing trips it
        expect((await chase(page)).stumbling).toBe(false);
        await page.waitForFunction(() => !window.__game!.getState().chase!.invulnerable);
    });

    test('a yarn ball makes the cat big: a catch only shrinks it, keeps its life and pushes the bear back', async ({ page }) => {
        await page.evaluate(() => window.__game!.teleport(40, 1090));             // just before the yarn ball (x 40, z 1100)
        await page.waitForFunction(() => window.__game!.getState().chase!.big);
        await caughtTwice(page);
        const s = await state(page);
        expect(s.chase).toMatchObject({ big: false, caught: false, invulnerable: true });
        expect(s.chase!.bear.gap).toBe(B.GAP_PX);
        expect(s).toMatchObject({ lives: 3, deaths: 0 });
    });

    test('caught with no lives left: game over', async ({ page }) => {
        test.setTimeout(60_000);
        for (let i = 0; i < 3; i++) {
            // After a respawn the bear starts farther back: wait till it is GAP_PX behind again, or two stumbles are not enough.
            await page.waitForFunction(gap => {
                const c = window.__game!.getState().chase!;
                return !c.invulnerable && !c.caught && c.bear.gap === gap;
            }, B.GAP_PX);
            await caughtTwice(page);
        }
        await page.waitForFunction(() => window.__game!.getState().scene === 'GameOver');
        expect((await state(page)).lives).toBe(0);
    });

    test('how many stumbles in a row are a catch follows the difficulty: easy 3, hard 1 (2026-12-18)', async ({ page }) => {
        const caught = () => page.evaluate(() => window.__game!.getState().chase!.caught);
        for (const [d, n] of [['easy', 3], ['hard', 1]] as const) {
            expect(B.STUMBLES_TO_CATCH[d]).toBe(n);
            await page.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify({ difficulty: v })), [SETTINGS.STORAGE_KEY, d]);
            await page.goto('/?play=bear');
            await page.waitForFunction(() => window.__game?.getState().chase != null && window.__game!.getState().hud !== null);
            await useThings(page, CHECKPOINTS);
            expect((await state(page)).settings.difficulty).toBe(d);
            for (let i = 1; i < n; i++) {
                await stumble(page);
                await wait(page, B.STUMBLE_MS + 100);
                expect(await caught(), `${d}: ${i} of ${n}`).toBe(false);
            }
            await stumble(page);
            await page.waitForFunction(() => window.__game!.getState().chase!.caught);
        }
    });

    test('now and then it lunges (a roar), which only looks closer', async ({ page }) => {
        await page.waitForFunction(() => window.__game!.getState().chase!.bear.lunging, undefined, { timeout: 10_000 });
        const c = await chase(page);
        expect(c.bear.gap).toBe(B.GAP_PX);
        expect(c.caught).toBe(false);
    });
});

test.describe('obstacles (step 4)', () => {
    const O = CHASE.OBSTACLE;
    /** Waits until the cat has run past `z` (or something stopped it). */
    const pastZ = (page: Page, z: number) => page.waitForFunction(m => {
        const c = window.__game!.getState().chase!;
        return c.z > m || c.hurt !== null;
    }, z);
    /** Puts the cat at (x, z) and, in the same frame, starts a jump. */
    const jumpFrom = (page: Page, x: number, z: number) => page.evaluate(([px, pz]) => {
        window.__game!.teleport(px, pz);
        window.__game!.press(['jump'], 100);
    }, [x, z]);

    test.beforeEach(async ({ page }) => {
        await page.goto('/?play=bear');
        await page.waitForFunction(() => window.__game?.getState().chase != null && window.__game!.getState().hud !== null);
    });

    test('the level\'s route has every kind of obstacle', async ({ page }) => {
        const kinds = new Set((await chase(page)).things.map(t => t.type));
        for (const k of ['boulder', 'pebbles', 'root', 'crack', 'stalactite', 'checkpoint', 'yarn']) expect(kinds.has(k as ChaseThing['type'])).toBe(true);
    });

    test('roots come in two looks (arches, mossy) and the grizzly is drawn bigger than the perspective alone', async ({ page }) => {
        const looks = new Set((await chase(page)).things.flatMap(t => t.type === 'root' ? [t.look] : []));
        expect([...looks].sort()).toEqual(['arches', 'moss']);
        await useThings(page, [{ type: 'root', x: 0, z: 300, width: CHASE.WIDTH }, { type: 'root', x: 0, z: 340, width: CHASE.WIDTH, look: 'moss' }]);
        await page.waitForFunction(() => window.__game!.getState().chase!.art.things.length === 2);
        expect((await chase(page)).art.things.map(t => t.key)).toEqual([CHASE.ART.ROOT.arches.key, CHASE.ART.ROOT.moss.key]);
        // At its usual gap the bear stands at about 3/4 of the cat's scale; DRAW_SCALE brings it to 1:1.
        await page.waitForFunction(gap => { const c = window.__game!.getState().chase!; return c.bear.gap === gap && !c.bear.lunging; }, CHASE.BEAR.GAP_PX);
        const c = await chase(page);
        expect(c.art.bearScale).toBeCloseTo(0.75 * CHASE.ART.BEAR.DRAW_SCALE, 2);
    });

    test('a boulder is too tall to jump: running into it costs a life; beside it the cat runs past', async ({ page }) => {
        await useThings(page, [{ type: 'boulder', x: 0, z: 300 }]);
        await jumpFrom(page, 0, 240);
        await page.waitForFunction(() => window.__game!.getState().chase!.hurt === 'boulder');
        expect(await state(page)).toMatchObject({ lives: 2, deaths: 1 });
        await page.waitForFunction(() => window.__game!.getState().chase!.hurt === null);

        await useThings(page, [{ type: 'boulder', x: 0, z: 300 }]);
        await page.waitForFunction(() => !window.__game!.getState().chase!.invulnerable);
        await page.evaluate(x => window.__game!.teleport(x, 200), (O.BOULDER.WIDTH + CHASE.CAT.WIDTH) / 2 + 4);
        await pastZ(page, 300 + O.BOULDER.DEPTH);
        expect((await chase(page)).hurt).toBeNull();
        expect((await state(page)).lives).toBe(2);
    });

    test('pebbles trip the cat once (a stumble, no life); jumped, they do nothing', async ({ page }) => {
        await useThings(page, [{ type: 'pebbles', x: 0, z: 300, width: 80 }]);
        await page.evaluate(() => window.__game!.teleport(0, 250));
        await page.waitForFunction(() => window.__game!.getState().chase!.stumbling);
        let c = await chase(page);
        expect(c.things[0]).toMatchObject({ tripped: true });
        await page.waitForFunction(() => !window.__game!.getState().chase!.stumbling);
        expect((await chase(page)).bear.close).toBe(true);                         // the slowdown let the bear close in
        expect(await state(page)).toMatchObject({ lives: 3, deaths: 0 });

        await useThings(page, [{ type: 'pebbles', x: 0, z: 300, width: 80 }]);
        await jumpFrom(page, 0, 262);
        await pastZ(page, 330);
        c = await chase(page);
        expect(c.things[0]).toMatchObject({ tripped: false });
        expect(c.stumbling).toBe(false);
    });

    test('a root across the tunnel trips the cat wherever it runs', async ({ page }) => {
        await useThings(page, [{ type: 'root', x: 0, z: 300, width: CHASE.WIDTH }]);
        await page.evaluate(x => window.__game!.teleport(x, 250), CHASE.WIDTH / 2 - CHASE.CAT.WIDTH);
        await page.waitForFunction(() => window.__game!.getState().chase!.stumbling);
        expect((await chase(page)).things[0]).toMatchObject({ tripped: true });
    });

    test('bats on a root (2026-12-18): too tall to jump until a meow within reach sends them off; then a root to jump', async ({ page }) => {
        const BATS: ChaseThing[] = [{ type: 'root', x: 0, z: 300, width: CHASE.WIDTH, bats: true }];
        const R = CHASE.ROOT_BATS;
        const meowAt = (z: number) => page.evaluate(m => { window.__game!.teleport(0, m); window.__game!.press(['meow'], 60); }, z);
        // From too far the meow does not reach them.
        await useThings(page, BATS);
        await meowAt(300 - R.REACH_PX - 60);
        await wait(page, 100);
        let s = await state(page);
        expect(s.meow.count).toBe(1);
        expect(s.chase!.things[0]).toMatchObject({ batsPhase: 'perched' });
        await useThings(page, []);
        await page.waitForFunction(() => window.__game!.getState().meow.cooldownMs <= 0);
        // Within reach they fly off (back over the cat); the root is then jumped as any other. (A teleport sits them back
        // down, as a respawn does: the meow and the jump go from the same spot.)
        await useThings(page, BATS);
        await meowAt(300 - R.REACH_PX + 40);
        await wait(page, 100);
        s = await state(page);
        expect(s.chase!.things[0]).toMatchObject({ batsPhase: 'flying' });
        expect(s.chase!.art.things[0].visible).toBe(true);
        await useThings(page, []);
        await page.waitForFunction(() => window.__game!.getState().meow.cooldownMs <= 0);
        await useThings(page, BATS);
        await page.evaluate(() => { window.__game!.teleport(0, 262); window.__game!.press(['jump', 'meow'], 100); });
        await pastZ(page, 330);
        s = await state(page);
        expect(s.chase!.things[0]).toMatchObject({ tripped: false });
        expect(s.chase!.stumbling).toBe(false);
        // Jumped with them still on it: the cat leaps into them (a stumble, no life) and they flee.
        await useThings(page, BATS);
        await jumpFrom(page, 0, 262);
        await page.waitForFunction(() => window.__game!.getState().chase!.stumbling);
        s = await state(page);
        expect(s.chase!.things[0]).toMatchObject({ tripped: true, batsPhase: 'flying' });
        expect(s).toMatchObject({ lives: 3, deaths: 0 });
        await wait(page, R.FLIGHT.MS + R.FLIGHT.STAGGER_MS * 8 + 100);
        expect((await chase(page)).things[0]).toMatchObject({ batsPhase: 'gone' });
    });

    test('a crack must be jumped: falling in costs a life even for a big cat; a jump clears it', async ({ page }) => {
        await useThings(page, [{ type: 'yarn', x: 0, z: 210 }, { type: 'crack', z: 300 }]);
        await page.evaluate(() => window.__game!.teleport(0, 200));
        await page.waitForFunction(() => window.__game!.getState().chase!.hurt === 'crack');
        expect(await state(page)).toMatchObject({ lives: 2, deaths: 1 });
        await page.waitForFunction(() => window.__game!.getState().chase!.hurt === null);

        await useThings(page, [{ type: 'crack', z: 300 }]);
        await jumpFrom(page, 0, 230);
        await pastZ(page, 300 + CHASE.CRACK.DEPTH);
        expect((await chase(page)).hurt).toBeNull();
        expect((await state(page)).lives).toBe(2);
    });

    test('a stalactite shakes as the cat comes (its shadow shows) and lands where the cat would be; a step aside saves it', async ({ page }) => {
        await useThings(page, [{ type: 'stalactite', x: 0, z: 600 }]);
        await page.evaluate(() => window.__game!.teleport(0, 300));
        let c = await chase(page);
        expect(c.things[0]).toMatchObject({ phase: 'hanging' });
        expect(c.dropTrigger).toBeLessThan(CHASE.SPEED * CHASE.VIEW.REACTION_S);    // on screen when it starts
        await page.waitForFunction(() => window.__game!.getState().chase!.things[0].phase === 'shaking');
        c = await chase(page);
        expect(600 - c.z).toBeGreaterThan(c.dropTrigger - 15);
        await page.waitForFunction(() => window.__game!.getState().chase!.hurt === 'stalactite');
        expect(await state(page)).toMatchObject({ lives: 2, deaths: 1 });
        await page.waitForFunction(() => window.__game!.getState().chase!.hurt === null);

        await useThings(page, [{ type: 'stalactite', x: 0, z: 600 }]);
        await page.waitForFunction(() => !window.__game!.getState().chase!.invulnerable);
        await page.evaluate(() => window.__game!.teleport(0, 300));
        await page.waitForFunction(() => window.__game!.getState().chase!.things[0].phase === 'shaking');
        await page.evaluate(() => window.__game!.press(['right'], 400));
        await page.waitForFunction(() => window.__game!.getState().chase!.things[0].phase === 'shattered');
        await pastZ(page, 620);
        expect((await chase(page)).hurt).toBeNull();
        expect((await state(page)).lives).toBe(2);
    });

    test('back at the checkpoint, blinking, the cat runs through a boulder; the stalactites hang again', async ({ page }) => {
        await useThings(page, [{ type: 'boulder', x: 0, z: 100 }, { type: 'stalactite', x: 60, z: 520 }, { type: 'boulder', x: 0, z: 600 }]);
        await page.evaluate(() => window.__game!.teleport(0, 450));
        await page.waitForFunction(() => window.__game!.getState().chase!.things[1].phase !== 'hanging');   // it has started to come down
        await page.waitForFunction(() => window.__game!.getState().chase!.hurt === 'boulder');
        await page.waitForFunction(() => window.__game!.getState().chase!.hurt === null);
        const c = await chase(page);
        expect(c).toMatchObject({ invulnerable: true });
        expect(c.z).toBeLessThan(60);                                                // the start: no checkpoint passed
        expect(c.things[1]).toMatchObject({ phase: 'hanging' });
        await pastZ(page, 100 + O.BOULDER.DEPTH);
        expect((await chase(page)).hurt).toBeNull();
        expect((await state(page)).lives).toBe(2);
    });
});

test.describe('the look (step 5)', () => {
    const F = CHASE.ART.CAT.frames, BF = CHASE.ART.BEAR.frames;
    const art = async (page: Page) => (await chase(page)).art;

    test.beforeEach(async ({ page }) => {
        await page.goto('/?play=bear');
        await page.waitForFunction(() => window.__game?.getState().chase != null && window.__game!.getState().hud !== null);
    });

    test('the cat runs (two frames by the distance run), jumps, stumbles; the bear runs and roars as it lunges', async ({ page }) => {
        await useThings(page, CHECKPOINTS);
        const frames = new Set<number>();
        for (let i = 0; i < 12; i++) { frames.add((await art(page)).catFrame); await wait(page, 30); }
        expect([...frames].sort()).toEqual([...F.run].sort());
        const a = await art(page);
        expect(a).toMatchObject({ catVisible: true, catScale: 1, bearVisible: true });
        expect(BF.run).toContain(a.bearFrame);
        await page.evaluate(() => window.__game!.press(['jump'], 80));
        await page.waitForFunction(f => window.__game!.getState().chase!.art.catFrame === f, F.jump);
        await page.waitForFunction(() => !window.__game!.getState().chase!.airborne);
        await page.evaluate(() => window.__game!.stumble());
        await page.waitForFunction(f => window.__game!.getState().chase!.art.catFrame === f, F.stumble);
        await page.waitForFunction(f => window.__game!.getState().chase!.art.bearFrame === f, BF.roar, { timeout: 10_000 });
        expect((await chase(page)).bear.lunging).toBe(true);
    });

    test('hurt: the hurt frame; down a crack the cat is gone; big after a yarn ball', async ({ page }) => {
        await useThings(page, [{ type: 'boulder', x: 0, z: 300 }]);
        await page.evaluate(() => window.__game!.teleport(0, 250));
        await page.waitForFunction(() => window.__game!.getState().chase!.hurt === 'boulder');
        expect((await art(page)).catFrame).toBe(F.hurt);
        await page.waitForFunction(() => window.__game!.getState().chase!.hurt === null);

        await useThings(page, [{ type: 'crack', z: 300 }]);
        await page.evaluate(() => window.__game!.teleport(0, 250));
        await page.waitForFunction(() => window.__game!.getState().chase!.hurt === 'crack');
        expect((await art(page)).catVisible).toBe(false);
        await page.waitForFunction(() => window.__game!.getState().chase!.hurt === null);

        await useThings(page, [{ type: 'yarn', x: 0, z: 300 }]);
        await page.evaluate(() => window.__game!.teleport(0, 120));
        await page.waitForFunction(() => window.__game!.getState().chase!.art.things[0].visible);
        await page.waitForFunction(() => window.__game!.getState().chase!.big);
        await page.waitForFunction(() => !window.__game!.getState().chase!.invulnerable);
        const a = await art(page);
        expect(a.catScale).toBe(POWER.BIG_SCALE);
        expect(a.things[0].visible).toBe(false);                                  // taken
    });

    test('crystals line the walls; the crystals of a checkpoint light up once passed; moonlight only near the end', async ({ page }) => {
        await useThings(page, [{ type: 'checkpoint', z: 300 }, { type: 'checkpoint', z: 2000 }]);
        await page.evaluate(() => window.__game!.teleport(0, 150));
        await page.waitForFunction(() => window.__game!.getState().chase!.art.things[0].visible);
        let a = await art(page);
        expect(a.crystals).toBeGreaterThan(5);
        expect(a.things[0]).toMatchObject({ visible: true, frame: CHASE.ART.CRYSTAL.frames.dim });
        expect(a.things[1].visible).toBe(false);                                   // far ahead: not drawn yet
        expect(a.moon).toBe(0);
        await page.waitForFunction(() => window.__game!.getState().checkpoint.y === 300);
        expect((await art(page)).things[0]).toMatchObject({ visible: true, frame: CHASE.ART.CRYSTAL.frames.lit });
        await page.evaluate(() => window.__game!.teleport(0, window.__game!.getState().chase!.length - 100));
        a = await art(page);
        expect(a.moon).toBeGreaterThan(0.8);
    });
});

test.describe('sounds (step 6)', () => {
    const SFX = AUDIO.SFX;
    const sfx = async (page: Page) => (await state(page)).sfx;
    /** Waits until `key` is among the recently played sounds (each of these keys plays only from what the test sets off). */
    const heard = (page: Page, key: string) => page.waitForFunction(k => window.__game!.getState().sfx.includes(k), key);

    test.beforeEach(async ({ page }) => {
        await page.goto('/?play=bear');
        await page.waitForFunction(() => window.__game?.getState().chase != null && window.__game!.getState().hud !== null);
        await useThings(page, CHECKPOINTS);
    });

    test('the run has its own galloping loop', async ({ page }) => {
        expect(levelDef(BEAR).music).toBe(AUDIO.CHASE_MUSIC);
        await page.waitForFunction(() => !window.__game!.getState().music.waiting);
        expect((await state(page)).music).toMatchObject({ track: AUDIO.CHASE_MUSIC.key, playing: true });
    });

    test('the paws of the bear thump as it runs; it roars as it lunges', async ({ page }) => {
        await wait(page, 1000);
        const paws = (await sfx(page)).filter(k => k === SFX.PAWS.key).length;
        expect(paws).toBeGreaterThanOrEqual(Math.floor(CHASE.SPEED / CHASE.SOUND.STEP_EVERY_PX) - 1);
        await page.waitForFunction(() => window.__game!.getState().chase!.bear.lunging, undefined, { timeout: 10_000 });
        await heard(page, SFX.ROAR.key);
    });

    test('a jump, a stumble, a boulder, a crack, a stalactite and a checkpoint each sound', async ({ page }) => {
        await page.evaluate(() => window.__game!.press(['jump'], 80));
        await heard(page, SFX.JUMP.key);
        await page.evaluate(() => window.__game!.stumble());
        await heard(page, SFX.STUMBLE.key);

        await useThings(page, [{ type: 'boulder', x: 0, z: 300 }]);
        await page.evaluate(() => window.__game!.teleport(0, 250));
        await heard(page, SFX.BONK.key);
        await page.waitForFunction(() => window.__game!.getState().chase!.hurt === null);

        await useThings(page, [{ type: 'crack', z: 300 }]);
        await page.evaluate(() => window.__game!.teleport(0, 250));
        await heard(page, SFX.FALL.key);
        await page.waitForFunction(() => window.__game!.getState().chase!.hurt === null);

        await useThings(page, [{ type: 'stalactite', x: 80, z: 500 }, { type: 'checkpoint', z: 600 }]);
        await page.evaluate(() => window.__game!.teleport(0, 300));
        await heard(page, SFX.RUMBLE.key);
        await heard(page, SFX.SHATTER.key);
        await heard(page, SFX.CHECKPOINT.key);
    });
});

test('the title offers the run as level 3; an older save that had reached the dusk forest keeps it, and the run too', async ({ page }) => {
    // Saved before M13: level 3 was the dusk forest. No level-list version yet.
    await page.addInitScript(k => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, '3'); sessionStorage.setItem('seeded', '1'); } }, PROGRESS.STORAGE_KEY);
    await page.goto('/');
    await page.waitForFunction(() => window.__game?.getState().scene === 'Title');
    await wait(page, TITLE.INPUT_DELAY_MS);
    expect((await state(page)).title).toMatchObject({ unlocked: levelOf('dusk'), selected: levelOf('dusk') });
    expect(await page.evaluate(([k, o]) => [localStorage.getItem(k), localStorage.getItem(o)], [PROGRESS.STORAGE_KEY, PROGRESS.ORDER_KEY]))
        .toEqual([String(levelOf('dusk')), String(PROGRESS.INSERTED.at(-1)!.version)]);
    await page.keyboard.press('ArrowLeft');
    await wait(page, 100);
    expect((await state(page)).title!.selected).toBe(BEAR);
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => window.__game!.getState().scene === 'Chase');

    await page.reload();                                                    // a second visit moves nothing again
    await page.waitForFunction(() => window.__game?.getState().scene === 'Title');
    expect((await state(page)).title!.unlocked).toBe(levelOf('dusk'));
});
