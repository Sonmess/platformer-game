import { test, expect, type Page } from '@playwright/test';
import { ENDING, GAME_OVER, LEVELS, LIVES, PLATFORM_LEVELS, PLAYER, RESULTS, TILE, type PlatformLevelDef, levelOf, levelDef } from '../../src/config/constants';
import { landmarks } from './landmarks';
import { RESTARTS, skipEpilogue, skipStory } from './flow';
import { installOwlBot } from './owlBot';

// Every level in LEVELS (constants.ts) loads from its own Tiled map; "?play=N" (dev only) starts level N.

const state = (page: Page) => page.evaluate(() => window.__game!.getState());
/** In the level, the cat standing (a story scene on the way in is skipped, M12). */
const playing = async (page: Page) => {
    await skipStory(page);
    await page.waitForFunction(() => {
        const s = window.__game?.getState();
        return s?.scene === 'Game' && s.hud !== null && s.player?.onGround === true && Math.abs(s.player.vy) < 1;
    });
};

for (const def of PLATFORM_LEVELS) {
    const n = LEVELS.indexOf(def) + 1;
    test(`level ${n} (${def.map}) loads from its own map`, async ({ page }) => {
        await page.goto(`/?play=${n}`);
        await playing(page);
        const s = await state(page);
        const L = landmarks(n);
        expect(s).toMatchObject({ levelNumber: n, levelName: def.name, deaths: 0, lives: 3 });
        expect(s.coinsTotal).toBe(L.FEATHERS.length);
        expect(s.parallax.map(l => l.key)).toEqual(def.parallax.map(l => l.key));
        const map = await page.evaluate(() => {
            const g = window.__game!.game.scene.getScene('Game') as unknown as { map: { width: number; height: number; tilesets: { name: string; image: { key: string } }[] } };
            return { width: g.map.width, height: g.map.height, tiles: g.map.tilesets[0].image.key };
        });
        expect(map).toEqual({ width: L.LEVEL.cols, height: L.LEVEL.height / TILE, tiles: def.tiles.key });
    });
}

test(`restarting level 2 from its results ${RESTARTS}× yields an identical initial state, still in level 2`, { tag: '@slow' }, async ({ page }) => {
    test.setTimeout(240_000);
    const L = landmarks(2);
    const snapshot = async () => {
        const s = await state(page);
        return { levelNumber: s.levelNumber, player: s.player, deaths: s.deaths, lives: s.lives, coins: s.coins, coinsTotal: s.coinsTotal,
            points: s.points, totalPoints: s.totalPoints, coinsLeft: s.coinsLeft, yarnsLeft: s.yarnsLeft, hud: s.hud,
            checkpoint: s.checkpoint, campfiresLit: s.campfiresLit, crumbles: s.crumbles, stalactites: s.stalactites,
            enemies: s.enemies.map(e => ({ kind: e.kind, scared: e.scared, harmful: e.harmful, gone: e.gone })),
            music: { track: s.music.track, instances: s.music.instances }, listeners: s.listeners, parallax: s.parallax };
    };
    await page.goto('/?play=2');
    await playing(page);
    await page.waitForFunction(() => !window.__game!.getState().music.waiting);      // the song loads in the background (M11): then the start settles as after a restart
    await page.evaluate(() => window.__game!.wait(300));
    const first = await snapshot();
    const S0 = L.STALACTITES[0], yarn = { x: 112.5 * TILE, y: 12.5 * TILE }, feather = L.FEATHERS[0];
    for (let i = 0; i < RESTARTS; i++) {
        // Dirty the run: stand under the first stalactite until it hits, take the yarn ball and a feather, then finish.
        await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [S0.x, 15 * TILE - PLAYER.HEIGHT / 2]);
        await page.waitForFunction(() => window.__game!.getState().deaths === 1 && !window.__game!.getState().player!.dying);
        await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [yarn.x, yarn.y]);
        await page.waitForFunction(() => window.__game!.getState().player!.big);
        await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [feather.x, feather.y]);
        await page.waitForFunction(() => window.__game!.getState().coins === 1);
        await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [L.GOAL.x, L.GOAL.y]);
        await page.waitForFunction(() => window.__game!.getState().scene === 'LevelComplete');
        await page.evaluate(() => window.__game!.wait(700));                 // the results ignore keys for a moment
        await page.evaluate(() => window.__game!.press(['replay'], 100));     // R: the same level again
        await playing(page);
        await page.evaluate(() => window.__game!.wait(300));
        expect(await snapshot(), `after restart ${i + 1}`).toEqual(first);
    }
});

test(`restarting the dusk forest from its results ${RESTARTS}× yields an identical initial state, still in that level`, { tag: '@slow' }, async ({ page }) => {
    test.setTimeout(240_000);
    const L = landmarks(levelOf('dusk'));
    const snapshot = async () => {
        const s = await state(page);
        return { levelNumber: s.levelNumber, player: s.player, deaths: s.deaths, lives: s.lives, coins: s.coins, coinsTotal: s.coinsTotal,
            points: s.points, totalPoints: s.totalPoints, coinsLeft: s.coinsLeft, yarnsLeft: s.yarnsLeft, hud: s.hud,
            checkpoint: s.checkpoint, campfiresLit: s.campfiresLit, crumbles: s.crumbles, platforms: s.platforms.length,
            enemies: s.enemies.map(e => ({ kind: e.kind, phase: e.phase, scared: e.scared, harmful: e.harmful, gone: e.gone })),
            secrets: s.secrets.map(r => r.inside), exit: s.exit && { right: s.exit.right, bottom: s.exit.bottom },
            music: { track: s.music.track, instances: s.music.instances }, listeners: s.listeners, parallax: s.parallax };
    };
    await page.goto('/?play=dusk');
    await playing(page);
    await page.waitForFunction(() => !window.__game!.getState().music.waiting);      // the song loads in the background (M11): then the start settles as after a restart
    await page.evaluate(() => window.__game!.wait(300));
    const first = await snapshot();
    const bat = L.BATS[0], yarn = { x: 74.5 * TILE, y: 6.5 * TILE }, feather = L.FEATHERS[0];   // the ledge's yarn (col 224.5's is on easy only)
    for (let i = 0; i < RESTARTS; i++) {
        // Dirty the run: wake the first bat and die in the first pit, take the yarn ball and a feather, then finish.
        await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [bat.x - 2 * TILE, 15 * TILE - PLAYER.HEIGHT / 2]);
        await page.evaluate(() => window.__game!.wait(200));
        await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [81.5 * TILE, 14 * TILE]);
        await page.waitForFunction(() => window.__game!.getState().deaths >= 1 && !window.__game!.getState().player!.dying);
        await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [yarn.x, yarn.y]);
        await page.waitForFunction(() => window.__game!.getState().player!.big);
        await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [feather.x, feather.y]);
        await page.waitForFunction(() => window.__game!.getState().coins === 1);
        await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [L.GOAL.x, L.GOAL.y]);
        await page.waitForFunction(() => window.__game!.getState().scene === 'LevelComplete');
        await page.evaluate(() => window.__game!.wait(700));                 // the results ignore keys for a moment
        await page.evaluate(() => window.__game!.press(['replay'], 100));     // R: the same level again
        await playing(page);
        await page.evaluate(() => window.__game!.wait(300));
        expect(await snapshot(), `after restart ${i + 1}`).toEqual(first);
    }
});

test(`restarting the night from its results ${RESTARTS}× yields an identical initial state: dark, the mushrooms out, the fish hidden, the firefly free`, { tag: '@slow' }, async ({ page }) => {
    test.setTimeout(300_000);
    const L = landmarks(levelOf('night'));
    const feet = (row: number) => row * TILE - PLAYER.HEIGHT / 2;
    const snapshot = async () => {
        const s = await state(page);
        const f = s.firefly!;
        return { levelNumber: s.levelNumber, player: s.player, deaths: s.deaths, lives: s.lives, coins: s.coins, coinsTotal: s.coinsTotal,
            points: s.points, totalPoints: s.totalPoints, coinsLeft: s.coinsLeft, yarnsLeft: s.yarnsLeft, hud: s.hud,
            checkpoint: s.checkpoint, checkpointGlow: s.checkpointGlow, crumbles: s.crumbles, platforms: s.platforms.length,
            enemies: s.enemies.map(e => ({ kind: e.kind, scared: e.scared, harmful: e.harmful, gone: e.gone })),
            glows: s.glows.map(g => g.phase), hollows: s.hollows, treasures: s.treasures.found, swarm: s.swarm, night: s.nightStrength,
            lights: s.night!.lights.length, rims: s.night!.rims, web: s.web!.torn, moths: s.moths.map(m => m.phase),
            firefly: { phase: f.phase, dark: f.dark, caught: f.caught, stunned: f.stunned }, cutscene: s.cutscene,
            music: { track: s.music.track, instances: s.music.instances }, listeners: s.listeners, parallax: s.parallax };
    };
    await page.goto('/?play=night');
    await playing(page);
    await page.waitForFunction(() => !window.__game!.getState().music.waiting);      // the song loads in the background (M11): then the start settles as after a restart
    await page.evaluate(() => window.__game!.wait(1200));                     // the firefly by the cat
    const first = await snapshot();
    const hollow = L.HOLLOWS[0], yarn = L.YARNS[0], feather = L.FEATHERS[0];
    const lick = L.CUES.find(c => c.cue === 'toad-lick')!, hill = L.SCENES.find(c => c.script === 'swarm-lake')!;
    for (let i = 0; i < RESTARTS; i++) {
        // Dirty the run: the fish shown by a flash (mushrooms kindled on the way), the yarn ball and a feather, the toad's
        // stun, a death in the dark, the swarm come and the night lifted (its scene skipped), then finish.
        await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [hollow.x - 8, feet(15)]);
        await page.evaluate(() => window.__game!.wait(1200));
        await page.evaluate(() => window.__game!.press(['meow'], 60));
        await page.waitForFunction(() => window.__game!.getState().hollows[0].shown);
        await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [yarn.x, yarn.y]);
        await page.waitForFunction(() => window.__game!.getState().player!.big);
        await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [feather.x, feather.y]);
        await page.waitForFunction(() => window.__game!.getState().coins === 1);
        await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [lick.x - 8, feet(15)]);
        await page.evaluate(() => window.__game!.press(['right'], 300));
        await page.waitForFunction(() => window.__game!.getState().firefly!.stunned);
        await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [160 * TILE, 12 * TILE]);
        await page.waitForFunction(() => window.__game!.getState().deaths >= 1 && !window.__game!.getState().player!.dying);
        await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [hill.x - 2 * TILE, feet(9)]);
        await page.waitForFunction(() => window.__game!.getState().player!.onGround);
        await page.evaluate(() => window.__game!.hold(['right']));
        await page.waitForFunction(() => window.__game!.getState().cutscene !== null);
        await page.evaluate(() => window.__game!.release(['right']));
        await page.evaluate(() => window.__game!.press(['back'], 50));       // skip it: the night lifted at once
        await page.waitForFunction(() => window.__game!.getState().cutscene === null && window.__game!.getState().nightStrength === 0);
        await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [L.GOAL.x, L.GOAL.y]);
        await page.waitForFunction(() => window.__game!.getState().scene === 'LevelComplete');
        await page.evaluate(() => window.__game!.wait(700));                 // the results ignore keys for a moment
        await page.evaluate(() => window.__game!.press(['replay'], 100));     // R: the same level again
        await playing(page);
        await page.evaluate(() => window.__game!.wait(1200));
        expect(await snapshot(), `after restart ${i + 1}`).toEqual(first);
    }
});

test(`restarting the hill from its results ${RESTARTS}× yields an identical initial state: the fish hidden, the bird waiting, the owl away, the summit empty`, { tag: '@slow' }, async ({ page }) => {
    test.setTimeout(420_000);
    const L = landmarks(levelOf('hill'));
    const feet = (row: number) => row * TILE - PLAYER.HEIGHT / 2;
    const snapshot = async () => {
        const s = await state(page);
        const o = s.owlStrike!;
        return { levelNumber: s.levelNumber, player: s.player, deaths: s.deaths, lives: s.lives, coins: s.coins, coinsTotal: s.coinsTotal,
            points: s.points, totalPoints: s.totalPoints, coinsLeft: s.coinsLeft, yarnsLeft: s.yarnsLeft, hud: s.hud,
            checkpoint: s.checkpoint, crumbles: s.crumbles, platforms: s.platforms.length,
            enemies: s.enemies.map(e => ({ kind: e.kind, scared: e.scared, harmful: e.harmful, gone: e.gone })),
            treasures: { found: s.treasures.found, left: s.treasures.left },
            // The crack puffs 3 dust bits every 700 ms: how many are alive depends on the moment, so only whether it puffs.
            secrets: s.secrets.map(r => ({ inside: r.inside, alpha: r.alpha, puffing: r.dust > 0 })),
            owl: { phase: o.phase, shown: o.shown, struck: o.struck, gaveUp: o.gaveUp, arrow: o.arrow },
            winds: s.winds.map(w => ({ phase: w.phase, x: w.x, width: w.width })), playerWind: s.player!.wind,
            birds: s.birds.map(b => ({ id: b.id, phase: b.phase, visible: b.visible, wait: b.wait, x: b.x, y: b.y })),
            hilltopOwl: s.hilltopOwl, smoke: s.smoke?.on, firefly: s.firefly?.phase ?? null, cutscene: s.cutscene,
            props: s.props.length, coverArt: s.coverArt.map(c => c.alpha), camera: s.camera, skyColor: s.skyColor,
            music: { track: s.music.track, instances: s.music.instances }, listeners: s.listeners, parallax: s.parallax };
    };
    await page.goto('/?play=hill');
    await playing(page);
    await page.waitForFunction(() => !window.__game!.getState().music.waiting);      // the song loads in the background (M11): then the start settles as after a restart
    await page.evaluate(() => window.__game!.wait(1200));
    const first = await snapshot();
    expect(first.firefly).toBe('gone');
    expect(first.owl.phase).toBe('away');
    const fish = L.TREASURES[0], yarn = L.YARNS[0], feather = L.FEATHERS[0];
    const summit = L.SCENES.find(c => c.script === 'hill-top')!, wait1 = L.BIRDS.find(b => b.id === 'wait-1')!;
    for (let i = 0; i < RESTARTS; i++) {
        // Dirty the run: a feather, the bird sent on, the fish in the crack, the yarn ball, the owl's
        // strike in the clearing (the big cat shrinks), then the hilltop scene (skipped: the owl gone, the smoke risen) ends the level.
        await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [feather.x, feather.y]);
        await page.waitForFunction(() => window.__game!.getState().coins === 1);
        await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [wait1.x, feet(59)]);
        await page.waitForFunction(() => window.__game!.getState().birds.find(b => b.id === 'wait-1')!.wait !== 'waiting');
        await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [fish.x, fish.y]);
        await page.waitForFunction(() => window.__game!.getState().treasures.found === 1);
        await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [yarn.x, yarn.y]);
        await page.waitForFunction(() => window.__game!.getState().player!.big);
        await page.evaluate(() => window.__game!.release(['left', 'right', 'up', 'jump', 'meow']));
        await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [55.6 * TILE, feet(50)]);         // the clearing, not under its spruce (cols 57–63)
        await page.waitForFunction(() => window.__game!.getState().owlStrike!.struck, null, { timeout: 30_000 });
        await page.waitForFunction(() => !window.__game!.getState().player!.dying && window.__game!.getState().player!.onGround);
        await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [summit.x + TILE, summit.y - TILE]);
        await page.waitForFunction(() => window.__game!.getState().cutscene !== null);
        await page.evaluate(() => window.__game!.wait(600));
        await page.evaluate(() => window.__game!.press(['back'], 50));       // skip it: it ends in the goal
        await page.waitForFunction(() => window.__game!.getState().scene === 'LevelComplete');
        await page.evaluate(() => window.__game!.wait(700));                 // the results ignore keys for a moment
        await page.evaluate(() => window.__game!.press(['replay'], 100));     // R: the same level again
        await playing(page);
        await page.evaluate(() => window.__game!.wait(1200));
        expect(await snapshot(), `after restart ${i + 1}`).toEqual(first);
    }
});

test(`restarting the boat ride from its results ${RESTARTS}× yields an identical start: moored, everything back in place`, { tag: '@slow' }, async ({ page }) => {
    test.setTimeout(300_000);
    const snapshot = async () => {
        const s = await state(page);
        const r = s.river!;
        return { levelNumber: s.levelNumber, deaths: s.deaths, lives: s.lives, coins: s.coins, coinsTotal: s.coinsTotal, points: s.points,
            coinsLeft: s.coinsLeft, yarnsLeft: s.yarnsLeft, checkpoint: s.checkpoint, hud: s.hud,
            river: { x: r.x, z: r.z, big: r.big, level: r.level, moored: r.moored, falling: r.falling, crashing: r.crashing,
                beavers: r.beavers.map(b => b.diving), shore: r.shore.map(a => a.phase), owls: r.owls.map(o => o.hooted) },
            music: { track: s.music.track, instances: s.music.instances }, listeners: s.listeners };
    };
    await page.goto('/?play=river');
    await page.waitForFunction(() => window.__game?.getState().river != null && window.__game!.getState().hud !== null);
    await page.waitForFunction(() => !window.__game!.getState().music.waiting);      // the boat song loads in the background (M11)
    const first = await snapshot();
    expect(first.river).toMatchObject({ moored: true, z: 0 });
    for (let i = 0; i < RESTARTS; i++) {
        // Dirty the ride: a feather, the yarn ball, a meow at a beaver, a crash, a hedgehog and an owl woken, over the
        // waterfall, then to the landing and R.
        await page.evaluate(async () => {
            const g = window.__game!, r = g.getState().river!;
            const at = async (x: number, z: number, ms: number) => { g.teleport(x, z); await g.wait(ms); };
            const first = r.things.find(t => t.type === 'feather')!;
            await at(first.x, first.z - 15, 300);
            const yarn = r.things.find(t => t.type === 'yarn')!;
            await at(yarn.x, yarn.z - 15, 300);
            const beaver = r.beavers[0];
            g.teleport(0, beaver.z - 200);
            await g.press(['meow'], 50);
            const rock = r.things.find(t => t.type === 'rock' && t.z > yarn.z)!;
            await at(rock.x, rock.z - 30, 600);                               // a crash (the big cat only shrinks)
            await at(0, r.shore[0].z - 200, 800);                             // a hedgehog comes out
            await at(0, r.owls[0].z - 250, 300);                              // an owl hoots
            await at(0, r.fallsZ! - 30, 1200);                                // over the waterfall
            g.teleport(0, r.length - 10);
        });
        await page.waitForFunction(() => window.__game!.getState().scene === 'LevelComplete');
        await page.evaluate(d => window.__game!.wait(d), RESULTS.INPUT_DELAY_MS);
        await page.evaluate(() => window.__game!.press(['replay'], 100));
        await page.waitForFunction(() => window.__game!.getState().scene === 'River' && window.__game!.getState().hud !== null);
        expect(await snapshot(), `after restart ${i + 1}`).toEqual(first);
    }
});

test('going from level 2 to the title and into level 1 leaks no listeners', async ({ page }) => {
    await page.goto('/?play');
    await playing(page);
    const fresh = (await state(page)).listeners;

    await page.goto('/?play=2');
    await playing(page);
    await page.evaluate(() => window.__game!.press(['pause'], 50));
    await page.waitForFunction(() => window.__game!.getState().paused);
    await page.evaluate(() => window.__game!.press(['quit'], 50));
    await page.waitForFunction(() => window.__game!.getState().scene === 'Title');
    await page.evaluate(() => window.__game!.wait(400));
    await page.evaluate(() => window.__game!.press(['confirm'], 100));
    await playing(page);
    const s = await state(page);
    expect(s.levelNumber).toBe(1);
    expect(s.listeners).toEqual(fresh);
    expect(s.player!.y).toBeCloseTo(15 * TILE - PLAYER.HEIGHT / 2, 0);
});

// ── Moving on between levels (M4 step 2) ───────────────────────────────────────────────────

const toGoal = async (page: Page, level: number) => {
    const { GOAL } = landmarks(level);
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [GOAL.x, GOAL.y]);
    await page.waitForFunction(() => window.__game!.getState().scene === 'LevelComplete');
    await page.evaluate(d => window.__game!.wait(d), RESULTS.INPUT_DELAY_MS);
};
/** The first pit of each level: level 1 cols 50-53, level 2 cols 52-55 (below its feathers), level 3 cols 60-63. */
const PIT: Record<number, [number, number]> = { 1: [51 * TILE, 12 * TILE], 2: [53.5 * TILE, 14 * TILE], 3: [81.5 * TILE, 14 * TILE] };
/** Into the level's first pit, and back after the death animation. */
const dieInPit = async (page: Page, level: number) => {
    const deaths = (await state(page)).deaths;
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), PIT[level]);
    await page.waitForFunction(d => window.__game!.getState().deaths > d && !window.__game!.getState().player?.dying, deaths);
};

test('Enter on the results of level 1 starts level 2 with the same lives, and the points carry over', async ({ page }) => {
    const L1 = landmarks(1);
    await page.goto('/?play');
    await playing(page);
    const feather = L1.FEATHERS[0];
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [feather.x, feather.y]);
    await page.waitForFunction(() => window.__game!.getState().points === 1);
    await dieInPit(page, 1);
    await toGoal(page, 1);
    expect((await state(page)).finalScreen).toBe(false);

    await page.evaluate(() => window.__game!.press(['confirm'], 100));
    await playing(page);
    const s = await state(page);
    expect(s).toMatchObject({ levelNumber: 2, lives: LIVES.START - 1, points: 0, runPoints: 1, totalPoints: 1, deaths: 0 });
    expect(s.hud).toMatchObject({ coinsText: '1', livesShown: LIVES.START - 1 });
});

test('game over in level 2 starts level 2 again with three lives, keeping the points of level 1', async ({ page }) => {
    test.setTimeout(90_000);
    const L1 = landmarks(1);
    await page.goto('/?play');
    await playing(page);
    const feather = L1.FEATHERS[0];
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [feather.x, feather.y]);
    await page.waitForFunction(() => window.__game!.getState().points === 1);
    await toGoal(page, 1);
    await page.evaluate(() => window.__game!.press(['confirm'], 100));
    await playing(page);

    for (let i = 0; i < LIVES.START - 1; i++) await dieInPit(page, 2);
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [53.5 * TILE, 14 * TILE]);
    await page.waitForFunction(() => window.__game!.getState().scene === 'GameOver');
    await page.evaluate(d => window.__game!.wait(d), GAME_OVER.INPUT_DELAY_MS);
    await page.evaluate(() => window.__game!.press(['confirm'], 100));
    await playing(page);
    expect(await state(page)).toMatchObject({ levelNumber: 2, lives: LIVES.START, runPoints: 1, points: 0, deaths: 0 });
});

test('after the last level (the dawn) the cat walks home and the journey ends; Enter there goes to the title', async ({ page }) => {
    expect(LEVELS[LEVELS.length - 1]).toMatchObject({ kind: 'platform', home: true });
    await page.goto(`/?play=${LEVELS.length}`);
    await playing(page);
    const { GOAL } = landmarks(LEVELS.length);
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [GOAL.x, GOAL.y]);
    await skipEpilogue(page);
    expect((await state(page)).finalScreen).toBe(false);          // no results screen after the last level

    await page.evaluate(d => window.__game!.wait(d), ENDING.INPUT_DELAY_MS);
    await page.evaluate(() => window.__game!.press(['confirm'], 100));
    await page.waitForFunction(() => window.__game!.getState().scene === 'Title');
});

test('the cave has its own background: its layers scroll at their own speeds and the sky is dark', async ({ page }) => {
    const cave = PLATFORM_LEVELS[1];
    await page.goto('/?play=2');
    await playing(page);
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [44 * TILE, 15 * TILE - PLAYER.HEIGHT / 2]);
    await page.evaluate(() => window.__game!.wait(1500));                     // the camera catches up
    const s = await state(page);
    expect(s.parallax.map(l => l.key)).toEqual(cave.parallax.map(l => l.key));
    expect(s.parallax.some(l => PLATFORM_LEVELS[0].parallax.some(f => f.key === l.key))).toBe(false);   // nothing of the forest
    const scrollX = s.camera!.scrollX;
    expect(scrollX).toBeGreaterThan(200);
    for (const layer of s.parallax) expect(Math.abs(layer.offsetX - scrollX * layer.factor)).toBeLessThanOrEqual(1);
    const offsets = s.parallax.map(l => l.offsetX);
    for (let i = 1; i < offsets.length; i++) expect(offsets[i]).toBeGreaterThan(offsets[i - 1]);
    const sky = await page.evaluate(() => {
        const g = window.__game!.game.scene.getScene('Game') as unknown as { cameras: { main: { backgroundColor: { rgba: string } } } };
        return g.cameras.main.backgroundColor.rgba;
    });
    expect(sky).toBe('rgba(13,11,20,1)');                                     // CAVE_PARALLAX.SKY_COLOR #0d0b14
});

test('the cave ends in a dark mouth deeper in (M13): running into it finishes the level and the run from the bear follows; the forest ends in a rock with a small hole', async ({ page }) => {
    const L = landmarks(2);
    await page.goto('/?play=2');
    await playing(page);
    let s = await state(page);
    expect(s.exit).not.toBeNull();
    expect(s.exit!.right).toBe(L.LEVEL.width);                                // at the level's right edge
    expect(s.exit!.bottom).toBe(15 * TILE);                                   // standing on the floor
    expect(L.GOAL.x).toBeGreaterThan(s.exit!.right - 48);                    // the goal is inside the opening
    const art = await page.evaluate(() => {
        const g = window.__game!.game.scene.getScene('Game') as unknown as { exit: { image: { texture: { key: string } } } };
        return g.exit.image.texture.key;
    });
    expect(art).toBe('exit-tunnel');                                          // no more moonlit arch: the cave goes on

    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [281 * TILE, 15 * TILE - PLAYER.HEIGHT / 2]);
    await page.evaluate(() => window.__game!.wait(1500));
    expect((await state(page)).exit!.fireflies).toBe(0);                     // dark in there: no fireflies
    await page.evaluate(() => window.__game!.hold(['right']));
    await page.waitForFunction(() => window.__game!.getState().scene === 'LevelComplete');
    await page.evaluate(() => window.__game!.release(['right']));
    s = await state(page);
    expect(s.deaths).toBe(0);
    expect(s.finalScreen).toBe(false);
    expect(s.levelNumber + 1).toBe(levelOf('bear'));                         // the bear's run is next

    // Level 1 (M12 step 6): the rock with the hole fills the bottom-right corner, drawn in front of the cat, no fireflies.
    const L1 = landmarks(1);
    await page.goto('/?play');
    await playing(page);
    s = await state(page);
    expect(s.exit).toMatchObject({ right: L1.LEVEL.width, bottom: L1.LEVEL.height, fireflies: 0 });
    expect(L1.GOAL.x).toBeGreaterThan(s.exit!.left);                          // the goal is inside the rock
});

test('the dusk forest has its own sky and tinted forest layers, none of the lime back layer', async ({ page }) => {
    const dusk = levelDef(levelOf('dusk')) as PlatformLevelDef;
    await page.goto('/?play=dusk');
    await playing(page);
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [28 * TILE, 15 * TILE - PLAYER.HEIGHT / 2]);
    await page.evaluate(() => window.__game!.wait(1500));
    const s = await state(page);
    expect(s.parallax.map(l => l.key)).toEqual(dusk.parallax.map(l => l.key));
    expect(s.parallax.map(l => l.key)).not.toContain('bg-back');               // the lime daytime sky is gone
    for (const layer of s.parallax) expect(Math.abs(layer.offsetX - s.camera!.scrollX * layer.factor)).toBeLessThanOrEqual(1);
    const look = await page.evaluate(() => {
        const g = window.__game!.game.scene.getScene('Game') as unknown as { cameras: { main: { backgroundColor: { rgba: string } } }; parallax: { layers: { sprite: { tintTopLeft: number } }[] } };
        return { sky: g.cameras.main.backgroundColor.rgba, tints: g.parallax.layers.map(l => l.sprite.tintTopLeft) };
    });
    expect(look.sky).toBe('rgba(20,20,51,1)');                                     // DUSK_PARALLAX.SKY_COLOR #141433
    expect(look.tints.slice(1)).toEqual(dusk.parallax.slice(1).map(l => l.tint));  // the forest layers are tinted
});

test('the dusk forest starts at the cave mouth and ends at the edge of the deep woods (M14), where walking into the dark finishes the level', async ({ page }) => {
    const L = landmarks(levelOf('dusk'));
    await page.goto('/?play=dusk');
    await playing(page);
    const entrance = await page.evaluate(() => {
        const g = window.__game!.game.scene.getScene('Game') as unknown as { children: { list: { texture?: { key: string }; x: number; y: number }[] } };
        const img = g.children.list.find(o => o.texture?.key === 'entrance-cave');
        return img ? { x: img.x, y: img.y } : null;
    });
    expect(entrance).toEqual({ x: 0, y: 15 * TILE });                       // on the floor at the left edge
    const s = await state(page);
    expect(s.exit).not.toBeNull();
    expect(s.exit!.right).toBe(L.LEVEL.width);                                // the woods fill the level's bottom-right corner
    expect(s.exit!.bottom).toBe(L.LEVEL.height);
    expect(L.GOAL.x).toBeGreaterThan(321 * TILE);                             // the goal is in the dark gap
    // The ground runs on to the level's end (no lake any more): past the scene's trigger, the cat walks in.
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [318 * TILE, 15 * TILE - PLAYER.HEIGHT / 2]);
    await page.evaluate(() => window.__game!.wait(300));
    expect((await state(page)).player!.onGround).toBe(true);
    await page.evaluate(() => window.__game!.hold(['right']));
    await page.waitForFunction(() => window.__game!.getState().scene === 'LevelComplete');
    await page.evaluate(() => window.__game!.release(['right']));
    expect((await state(page)).deaths).toBe(0);
});

test('M14: Enter on the dusk forest\'s results starts the night in the deep woods (level 5) with the same lives; its goal leads on to the boat ride', async ({ page }) => {
    const NIGHT = levelOf('night'), RIVER = levelOf('river');
    expect([levelOf('dusk') + 1, NIGHT + 1]).toEqual([NIGHT, RIVER]);
    await page.goto('/?play=dusk');
    await playing(page);
    const lake = landmarks(levelOf('dusk')).GOAL;
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [lake.x, lake.y]);
    await page.waitForFunction(() => window.__game!.getState().scene === 'LevelComplete');
    await page.evaluate(ms => window.__game!.wait(ms), RESULTS.INPUT_DELAY_MS);
    await page.keyboard.press('Enter');
    await playing(page);
    let s = await state(page);
    expect(s).toMatchObject({ levelNumber: NIGHT, levelName: levelDef(NIGHT).name, lives: 3, deaths: 0 });
    // Through the night to its goal: the results, then the boat ride (the story scene by the lake on the way).
    const goal = landmarks(NIGHT).GOAL;
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [goal.x, goal.y]);
    await page.waitForFunction(() => window.__game!.getState().scene === 'LevelComplete');
    s = await state(page);
    expect(s.levelNumber).toBe(NIGHT);
    expect(s.finalScreen).toBe(false);
    await page.evaluate(ms => window.__game!.wait(ms), RESULTS.INPUT_DELAY_MS);
    await page.keyboard.press('Enter');
    await skipStory(page);
    await page.waitForFunction(n => window.__game!.getState().scene === 'River' && window.__game!.getState().levelNumber === n, RIVER);
});

test('M15: Enter on the river\'s results starts the hill (level 7) with the same lives; its goal leads on to the sled ride (level 8, M16)', async ({ page }) => {
    const HILL = levelOf('hill'), SLED = levelOf('sled');
    expect([levelOf('river') + 1, HILL + 1]).toEqual([HILL, SLED]);
    await page.goto('/?play=river');
    await page.waitForFunction(() => window.__game?.getState().river != null);
    await page.evaluate(() => window.__game!.teleport(0, window.__game!.getState().river!.length - 10));
    await page.waitForFunction(() => window.__game!.getState().scene === 'LevelComplete');
    await page.evaluate(ms => window.__game!.wait(ms), RESULTS.INPUT_DELAY_MS);
    await page.keyboard.press('Enter');
    await skipStory(page);
    await playing(page);
    let s = await state(page);
    expect(s).toMatchObject({ levelNumber: HILL, levelName: levelDef(HILL).name, lives: 3, deaths: 0 });
    expect(s.level).toMatchObject({ width: landmarks(HILL).LEVEL.width, height: landmarks(HILL).LEVEL.height });   // its own map
    const goal = landmarks(HILL).GOAL;
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [goal.x, goal.y]);
    await page.waitForFunction(() => window.__game!.getState().scene === 'LevelComplete');
    s = await state(page);
    expect(s.levelNumber).toBe(HILL);
    expect(s.finalScreen).toBe(false);
    await page.evaluate(ms => window.__game!.wait(ms), RESULTS.INPUT_DELAY_MS);
    await page.keyboard.press('Enter');
    await skipStory(page);
    await page.waitForFunction(n => window.__game!.getState().scene === 'Game' && window.__game!.getState().levelNumber === n, SLED);
});

test('M16: Enter on the hill\'s results starts the sled ride (level 8) with the same lives and its own map; its goal leads on to the dawn (level 9)', async ({ page }) => {
    const HILL = levelOf('hill'), SLED = levelOf('sled'), DAWN = levelOf('dawn');
    expect([HILL + 1, SLED + 1, DAWN]).toEqual([SLED, DAWN, LEVELS.length]);
    await page.goto('/?play=hill');
    await playing(page);
    const top = landmarks(HILL).GOAL;
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [top.x, top.y]);
    await page.waitForFunction(() => window.__game!.getState().scene === 'LevelComplete');
    await page.evaluate(ms => window.__game!.wait(ms), RESULTS.INPUT_DELAY_MS);
    await page.keyboard.press('Enter');
    await skipStory(page);
    await playing(page);
    let s = await state(page);
    expect(s).toMatchObject({ levelNumber: SLED, levelName: levelDef(SLED).name, lives: 3, deaths: 0 });
    expect(s.level).toMatchObject({ width: landmarks(SLED).LEVEL.width, height: landmarks(SLED).LEVEL.height });   // its own map
    const goal = landmarks(SLED).GOAL;
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [goal.x, goal.y]);
    await page.waitForFunction(() => window.__game!.getState().scene === 'LevelComplete');
    s = await state(page);
    expect(s.levelNumber).toBe(SLED);
    expect(s.finalScreen).toBe(false);
    await page.evaluate(ms => window.__game!.wait(ms), RESULTS.INPUT_DELAY_MS);
    await page.keyboard.press('Enter');
    await skipStory(page);
    await page.waitForFunction(n => window.__game!.getState().scene === 'Game' && window.__game!.getState().levelNumber === n, DAWN);
});

test(`restarting the last level (the dawn) ${RESTARTS}× (game over, then Enter) yields an identical start: the boulder whole, the fish back, the owl waiting`, { tag: '@slow' }, async ({ page }) => {
    test.setTimeout(480_000);
    const n = LEVELS.length;
    const L = landmarks(n);
    const snapshot = async () => {
        const s = await state(page);
        return { levelNumber: s.levelNumber, player: s.player, deaths: s.deaths, lives: s.lives, coins: s.coins, coinsTotal: s.coinsTotal,
            points: s.points, totalPoints: s.totalPoints, coinsLeft: s.coinsLeft, yarnsLeft: s.yarnsLeft, hud: s.hud,
            checkpoint: s.checkpoint, campfiresLit: s.campfiresLit, crumbles: s.crumbles, platforms: s.platforms.length,
            enemies: s.enemies.map(e => ({ kind: e.kind, phase: e.phase, scared: e.scared, harmful: e.harmful, gone: e.gone })),
            boulders: s.boulders, secrets: s.secrets.map(r => r.inside), treasures: { found: s.treasures.found, left: s.treasures.left },
            boss: s.boss && { phase: s.boss.phase, hp: s.boss.hp, x: s.boss.x, y: s.boss.y, closed: s.boss.closed, cameraLocked: s.boss.cameraLocked, markVisible: s.boss.markVisible },
            home: s.home, dawn: s.dawn, music: { track: s.music.track, instances: s.music.instances }, listeners: s.listeners, parallax: s.parallax };
    };
    await page.addInitScript(installOwlBot);
    await page.goto(`/?play=${n}`);
    await playing(page);
    await page.waitForFunction(() => !window.__game!.getState().music.waiting);      // the song loads in the background (M11): then the start settles as after a restart
    await page.evaluate(() => window.__game!.wait(300));
    const first = await snapshot();
    expect(first.boss).toMatchObject({ phase: 'waiting', closed: false, cameraLocked: false });
    const ground = 15 * TILE - PLAYER.HEIGHT / 2;
    const boulder = L.BOULDERS[0], arena = L.ARENA!, feather = L.FEATHERS[0], yarn = L.YARNS[0];
    const pit = [52.5 * TILE, 14 * TILE];                                         // cols 51-53
    for (let i = 0; i < RESTARTS; i++) {
        // Dirty the run: break the boulder for the fish, take a feather and the yarn ball, start the owl fight and claw
        // it once, then fall into the first pit until the game is over; Enter plays the level again.
        await page.evaluate(async ([bx, gy]) => {
            const g = window.__game!;
            g.teleport(bx - 10, gy);
            await g.wait(200);
            await g.press(['right'], 60);
            for (let k = 0; k < 3; k++) { await g.press(['claw'], 50); await g.wait(450); }
            g.hold(['right']);
            for (let t = 0; g.getState().treasures.found === 0; t += 16) { if (t > 3000) throw new Error('no fish'); await g.wait(16); }
            g.release(['right']);
        }, [boulder.x, ground]);
        await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [feather.x, feather.y]);
        await page.waitForFunction(() => window.__game!.getState().coins === 1);
        await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [yarn.x, yarn.y]);
        await page.waitForFunction(() => window.__game!.getState().player!.big);
        await page.evaluate(([ax, gy]) => window.__game!.teleport(ax - 2 * 16, gy), [arena.x, ground]);
        await page.evaluate(() => window.__game!.wait(300));
        await page.evaluate(async () => {                                        // into the arena: dodge two swoops and the slam, claw the owl once
            const g = window.__game!, boss = () => g.getState().boss!;
            const until = async (p: () => boolean, ms: number, what: string) => { for (let t = 0; !p(); t += 16) { if (t > ms) throw new Error(what); await g.wait(16); } };
            g.hold(['right']);
            await until(() => boss().closed, 3000, 'the arena never closed');
            g.release(['right']);
            if (g.getState().cutscene) await g.press(['back'], 50);              // the owl's opening lines
            await until(() => boss().phase !== 'waiting', 3000, 'the fight never started');
            for (let k = 0; k < 3; k++) await window.__owlBot.dodge();
            if (boss().phase !== 'stuck') throw new Error('it did not stick');
            await window.__owlBot.claw(1);
            if (boss().hits !== 1) throw new Error('the claw missed');
        });
        for (let d = 0; d < 3; d++) {
            const deaths = (await state(page)).deaths;
            await page.evaluate(([x, y]) => window.__game!.teleport(x, y), pit);
            if (d < 2) await page.waitForFunction(k => window.__game!.getState().deaths > k && !window.__game!.getState().player!.dying, deaths);
        }
        await page.waitForFunction(() => window.__game!.getState().scene === 'GameOver');
        await page.evaluate(ms => window.__game!.wait(ms), GAME_OVER.INPUT_DELAY_MS);
        await page.evaluate(() => window.__game!.press(['confirm'], 100));
        await playing(page);
        await page.evaluate(() => window.__game!.wait(300));
        expect(await snapshot(), `after restart ${i + 1}`).toEqual(first);
    }
});

/** The entrance image of the level now playing: where it stands and how wide it is. */
const entranceOf = (page: Page, key: string) => page.evaluate(k => {
    const g = window.__game!.game.scene.getScene('Game') as unknown as { children: { list: { texture?: { key: string }; x: number; y: number; displayWidth: number }[] } };
    const img = g.children.list.find(o => o.texture?.key === k);
    return img ? { x: img.x, y: img.y, width: img.displayWidth } : null;
}, key);

test('the dawn starts on the ground at the foot of the hill\'s last bank (M15; the bank the cat slides down since 2026-12-19): the bank behind it, no water', async ({ page }) => {
    const n = levelOf('dawn');
    const def = LEVELS[n - 1] as PlatformLevelDef;
    expect(def.entrance).toMatchObject({ key: 'entrance-dawn-slide' });
    expect(def.entrance!.at).toBeUndefined();
    await page.goto('/?play=dawn');
    await playing(page);
    const L = landmarks(n);
    expect(await entranceOf(page, def.entrance!.key)).toMatchObject({ x: 0, y: L.SPAWN!.y });          // on the floor at the left edge
    const s = await state(page);
    expect(s.player!.y).toBeCloseTo(15 * TILE - PLAYER.HEIGHT / 2, 0);
    // Solid ground under the start, two rows deep (the jetty over the water is gone): the cat walks left to the edge and stands.
    await page.evaluate(() => window.__game!.hold(['left']));
    await page.evaluate(() => window.__game!.wait(1200));
    await page.evaluate(() => window.__game!.release(['left']));
    const t = await state(page);
    expect(t.player!.onGround).toBe(true);
    expect(t.player!.x).toBeLessThan(2 * TILE);
    expect(t.deaths).toBe(0);
});

test('the hill starts on the jetty where the boat is moored (M15; where the dawn used to start): its art fills the bottom-left corner, the cat stands on its planks', async ({ page }) => {
    const n = levelOf('hill');
    const def = LEVELS[n - 1] as PlatformLevelDef;
    expect(def.entrance).toMatchObject({ at: 'mapStart' });
    await page.goto('/?play=hill');
    await playing(page);
    const L = landmarks(n);
    const entrance = await page.evaluate(key => {
        const g = window.__game!.game.scene.getScene('Game') as unknown as { children: { list: { texture?: { key: string }; x: number; y: number; displayWidth: number }[] } };
        const img = g.children.list.find(o => o.texture?.key === key);
        return img ? { x: img.x, y: img.y, width: img.displayWidth } : null;
    }, def.entrance!.key);
    expect(entrance).toMatchObject({ x: 0, y: L.LEVEL.height });
    const s = await state(page);
    expect(s.player!.x).toBeLessThan(entrance!.width);                          // on the jetty, not yet on the bank
    expect(s.player!.y).toBeCloseTo(L.SPAWN!.y - PLAYER.HEIGHT / 2, 0);
    expect(L.SPAWN!.y).toBe(L.LEVEL.height - 2 * TILE);                         // one row of planks over the water, as the art wants
});

test('the dawn: the sky brightens, the forest warms and the sun rises as the cat gets through level 5', async ({ page }) => {
    const dawn = PLATFORM_LEVELS.find(l => l.sun)!;
    const n = LEVELS.indexOf(dawn) + 1;
    await page.goto(`/?play=${n}`);
    await playing(page);
    let s = await state(page);
    expect(s.dawn).toMatchObject({ progress: 0, sunY: dawn.sun!.fromY });
    const day = s.parallax.find(l => l.key === 'dawn-sky-day')!, far = s.parallax.find(l => l.key === 'bg-far')!;
    expect(day.alpha).toBe(0);
    expect(far.tint).toBe(dawn.parallax.find(l => l.key === 'bg-far')!.tint);

    // Halfway (at the campfire nearest the level's middle, out of the owls' sight): in between.
    const L = landmarks(n);
    const middle = (c: { x: number; width: number }) => Math.abs(c.x + c.width / 2 - L.LEVEL.width / 2);
    const mid = L.CHECKPOINTS.reduce((a, c) => middle(c) < middle(a) ? c : a);
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [mid.x + mid.width / 2, mid.y + mid.height - PLAYER.HEIGHT / 2]);
    await page.evaluate(() => window.__game!.wait(1500));
    s = await state(page);
    expect(s.dawn!.progress).toBeGreaterThan(0.3);
    expect(s.dawn!.progress).toBeLessThan(0.7);
    expect(s.dawn!.sunY!).toBeLessThan(dawn.sun!.fromY);

    // At the end (on the hill, a few steps before the cottage): the sunrise sky, the warm forest, the sun up.
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [L.GOAL.x - 4 * TILE, L.GOAL.y - PLAYER.HEIGHT / 2]);
    await page.evaluate(() => window.__game!.wait(1500));
    s = await state(page);
    expect(s.dawn).toMatchObject({ progress: 1, sunY: dawn.sun!.toY });
    expect(s.parallax.find(l => l.key === 'dawn-sky-day')!.alpha).toBe(1);
    expect(s.parallax.find(l => l.key === 'bg-far')!.tint).toBe(dawn.parallax.find(l => l.key === 'bg-far')!.tintTo);
});
