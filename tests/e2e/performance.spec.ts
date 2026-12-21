import { test, expect } from '@playwright/test';
import { LEVEL_ORDER, LEVELS, PLAYER, TILE, levelOf } from '../../src/config/constants';
import { landmarks } from './landmarks';

// references/qa.md: steady ~60 FPS; flag drops below ~55 after a few seconds of play.
// Runs the busiest case: running and jumping (camera, all parallax layers and dust moving).
// FPS also depends on whatever else the machine is doing, so a dip gets a retry before it fails.
test.describe.configure({ retries: 2 });

for (const level of LEVEL_ORDER) test(`holds ~60 FPS while running and jumping through the level ${level}`, async ({ page }) => {
    await page.goto(`/?play=${level}`);      // straight into the level
    await page.waitForFunction(() => window.__game?.getState().player?.onGround === true || window.__game?.getState().river != null
        || window.__game?.getState().chase != null);

    const fps = await page.evaluate(async () => {
        const g = window.__game!;
        const samples: number[] = [];
        for (let i = 0; i < 10; i++) {
            g.press(['right'], 500);
            if (i % 2 === 0) g.press(['jump'], 200);
            await g.wait(500);
            samples.push(g.game.loop.actualFps);
        }
        return samples.slice(4);        // after the first ~2 s (actualFps is a running average)
    });
    expect(Math.min(...fps)).toBeGreaterThan(55);
});

// The owl boss fight (level 5): the owl, its mark, landing clods and feathers on top of the moving parallax.
test('holds ~60 FPS during the owl boss fight', async ({ page }) => {
    const n = LEVELS.length;
    const arena = landmarks(n).ARENA!;
    await page.goto(`/?play=${n}`);
    await page.waitForFunction(() => window.__game?.getState().player?.onGround === true);
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [arena.x + 4 * TILE, 15 * TILE - PLAYER.HEIGHT / 2]);
    await page.waitForFunction(() => window.__game!.getState().boss?.phase !== 'waiting');
    const { fps, phases } = await page.evaluate(async () => {
        const g = window.__game!;
        const samples: number[] = [], seen = new Set<string>();
        for (let i = 0; i < 12; i++) {
            g.press([i % 4 < 2 ? 'right' : 'left'], 400);                         // keep moving: dodge its dives
            if (i % 2 === 0) g.press(['jump'], 200);
            for (let t = 0; t < 500; t += 50) { seen.add(g.getState().boss!.phase); await g.wait(50); }
            samples.push(g.game.loop.actualFps);
        }
        return { fps: samples.slice(4), phases: [...seen] };
    });
    // The fight really ran: the owl attacked at least once, a dive or (since the 2026-12-20 rework, which may open with
    // swoops) a swoop low over the ground. A hit on the cat may reset it.
    expect(phases.some(p => p === 'diving' || p === 'swooping'), phases.join(', ')).toBe(true);
    expect(Math.min(...fps)).toBeGreaterThan(55);
});

// The night's end (M14): the dark layer, the moonlit rims, the glowing mushrooms and 28 fireflies of the swarm flying in
// while the night lifts.
test('holds ~60 FPS at the night\'s end while the swarm comes and the dark lifts', async ({ page }) => {
    const hill = landmarks(levelOf('night')).SCENES.find(c => c.script === 'swarm-lake')!;
    await page.goto('/?play=night');
    await page.waitForFunction(() => window.__game?.getState().player?.onGround === true);
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [hill.x - 2 * TILE, 9 * TILE - PLAYER.HEIGHT / 2]);
    await page.waitForFunction(() => window.__game!.getState().player!.onGround);
    const { fps, lift } = await page.evaluate(async () => {
        const g = window.__game!;
        g.hold(['right']);
        while (!g.getState().cutscene) await g.wait(16);
        g.release(['right']);
        const samples: number[] = [];
        for (let i = 0; i < 12; i++) { await g.wait(500); samples.push(g.game.loop.actualFps); }
        return { fps: samples.slice(4), lift: g.getState().swarm!.lift };
    });
    expect(lift).toBeGreaterThan(0);                                            // the swarm really came
    expect(Math.min(...fps)).toBeGreaterThan(55);
});

// The title screen holds every platform level's background (M8): two drawn at once while one fades into the next.
test('holds ~60 FPS on the title while the backgrounds fade from one level into the next', async ({ page }) => {
    await page.goto('/');
    await page.waitForFunction(() => window.__game?.getState().scene === 'Title');
    const fps = await page.evaluate(async () => {
        const g = window.__game!;
        const samples: number[] = [];
        for (let i = 0; i < 18; i++) { await g.wait(500); samples.push(g.game.loop.actualFps); }
        return samples.slice(4);                  // ~2–9 s: through the first fade
    });
    expect(Math.min(...fps)).toBeGreaterThan(55);
});

// The sled ride at speed (M16): down the steep snow of section B, spray, the track and the glints behind the sled, the
// big map (564 × 149) scrolled fast in both directions.
test('holds ~60 FPS riding the sled fast down the steep snow', async ({ page }) => {
    await page.goto('/?play=sled&at=B');
    await page.waitForFunction(() => window.__game?.getState().sled?.onGround === true);
    const fps = await page.evaluate(async () => {
        const g = window.__game!;
        g.setSledThings([]);
        const samples: number[] = [];
        let fastest = 0;
        for (let i = 0; i < 12; i++) {
            g.press(['right'], 500);
            await g.wait(500);
            fastest = Math.max(fastest, g.getState().sled?.speed ?? 0);
            samples.push(g.game.loop.actualFps);
        }
        return { fps: samples.slice(4), fastest };
    });
    expect(fps.fastest).toBeGreaterThan(250);
    expect(Math.min(...fps.fps)).toBeGreaterThan(55);
});

// On a phone held sideways (M9): the touch buttons drawn over the level, on the platforms, on the boat and in the dark
// of the deep woods (M14: the dark layer redrawn every frame).
test.describe('on a phone', () => {
    test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });

    for (const level of ['forest', 'river', 'night', 'hill', 'sled']) test(`holds ~60 FPS with the touch buttons in the level ${level}`, async ({ page }) => {
        await page.goto(`/?play=${level}`);
        await page.waitForFunction(() => window.__game?.getState().player?.onGround === true || window.__game?.getState().river != null);
        expect((await page.evaluate(() => window.__game!.getState().touch.visible))).toBe(true);
        const fps = await page.evaluate(async () => {
            const g = window.__game!;
            const samples: number[] = [];
            for (let i = 0; i < 10; i++) {
                g.press(['right'], 500);
                if (i % 2 === 0) g.press(['jump'], 200);
                await g.wait(500);
                samples.push(g.game.loop.actualFps);
            }
            return samples.slice(4);
        });
        expect(Math.min(...fps)).toBeGreaterThan(55);
    });
});
