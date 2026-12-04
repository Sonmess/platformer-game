import { test, expect, type Page } from '@playwright/test';
import { AUDIO, LEVELS, OWL_BOSS, PLAYER, TILE } from '../../src/config/constants';
import { landmarks } from './landmarks';

// The owl boss before the cottage (M7 step 8b), in the last level: walking into the arena locks the screen and closes
// it; the owl dives at a marked spot, sticks in the ground when it misses, and only then the claw hurts it. Three hits
// and it flees, the arena opens. If the cat dies, the fight starts over.

const LAST = LEVELS.length;
const L = landmarks(LAST);
const ARENA = L.ARENA!;
const DAWN = LEVELS[LAST - 1];
const GROUND_Y = 15 * TILE - PLAYER.HEIGHT / 2;

const state = (page: Page) => page.evaluate(() => window.__game!.getState());
const wait = (page: Page, ms: number) => page.evaluate(m => window.__game!.wait(m), ms);

declare global {
    interface Window {
        __fight: {
            /** Waits for the next marked spot and runs out of its way, keeping clear until the dive lands. Returns the phase it landed into. */
            dodge (): Promise<string>;
            /** Walks up to the stuck owl and claws it once. */
            claw (): Promise<void>;
        };
    }
}

function installFight ()
{
    const g = () => window.__game!;
    const boss = () => g().getState().boss!;
    const until = async (pred: () => boolean, ms = 15000, what = '') => {
        for (let t = 0; !pred(); t += 16) {
            if (t > ms) throw new Error(`fight: timed out ${what} (boss ${boss().phase}, cat ${Math.round(g().getState().player!.x)})`);
            await g().wait(16);
        }
    };
    window.__fight = {
        async dodge ()
        {
            const deaths = g().getState().deaths;
            await until(() => boss().phase === 'locked', 15000, 'waiting for the mark');
            const b = boss(), mid = b.arena.x + b.arena.width / 2;
            const away = b.target.x > mid ? 'left' : 'right';
            g().hold([away]);
            try {
                await until(() => Math.abs(g().getState().player!.x - b.target.x) > 3 * 16, 2000, 'running off the mark');
            } finally { g().release([away]); }
            await until(() => boss().phase !== 'locked' && boss().phase !== 'diving', 3000, 'waiting for the dive');
            if (g().getState().deaths !== deaths) throw new Error('fight: hit by the dive');
            return boss().phase;
        },
        async claw ()
        {
            const b = boss(), cat = g().getState().player!;
            const toward = b.x > cat.x ? 'right' : 'left';
            g().hold([toward]);
            try {
                await until(() => Math.abs(boss().x - g().getState().player!.x) < 24, 2000, 'walking to the owl');
            } finally { g().release([toward]); }
            await g().press(['claw'], 50);
        }
    };
}

test.beforeEach(async ({ page }) => {
    await page.addInitScript(installFight);
    await page.goto(`/?play=${LAST}`);
    await page.waitForFunction(() => window.__game?.getState().player?.onGround === true);
});

/** From just outside the arena, walks in until the fight starts. */
async function enterArena (page: Page)
{
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [ARENA.x - 2 * TILE, GROUND_Y]);
    await wait(page, 300);
    await page.evaluate(() => window.__game!.hold(['right']));
    await page.waitForFunction(() => window.__game!.getState().boss?.phase !== 'waiting');
    await page.evaluate(() => window.__game!.release(['right']));
}

/** Dodges dives until one sticks, then claws the owl once. */
async function landAHit (page: Page)
{
    for (let tries = 0; tries < 3; tries++) {
        if (await page.evaluate(() => window.__fight.dodge()) === 'stuck') {
            await page.evaluate(() => window.__fight.claw());
            return;
        }
    }
    throw new Error('the owl never stuck');
}

test('the arena: the owl waits until the cat walks in, then the screen locks and the walls close', async ({ page }) => {
    let s = await state(page);
    expect(s.boss).toMatchObject({ phase: 'waiting', hp: OWL_BOSS.HP, closed: false, cameraLocked: false,
        arena: { x: ARENA.x, y: ARENA.y, width: ARENA.width, height: ARENA.height } });
    expect(s.hud!.bossShown).toBe(0);
    expect(s.music.track).toBe(DAWN.music.key);
    await enterArena(page);
    await page.waitForFunction(() => window.__game!.getState().boss!.cameraLocked);
    s = await state(page);
    expect(s.boss!.closed).toBe(true);
    expect(s.hud!.bossShown).toBe(OWL_BOSS.HP);
    expect(s.music.track).toBe(AUDIO.BOSS_MUSIC.key);                         // the fight has its own, tenser music
    // No way back out to the left.
    await page.evaluate(() => window.__game!.press(['left'], 1200));
    expect((await state(page)).player!.x).toBeGreaterThan(ARENA.x);
});

test('it marks the spot and dives at it: a cat that stays there is hit', async ({ page }) => {
    await enterArena(page);
    await page.waitForFunction(() => window.__game!.getState().boss!.phase === 'locked');
    const s = await state(page);
    expect(s.boss!.markVisible).toBe(true);
    expect(s.boss!.target.x).toBeCloseTo(s.player!.x, -1);
    expect(s.sfx).toContain('sfx-hoot');
    await page.waitForFunction(() => window.__game!.getState().deaths === 1);
});

test('dodged, it sticks in the ground: the claw hurts it only then, and it flinches back up', async ({ page }) => {
    await enterArena(page);
    // While it flies, the claw does nothing (it is out of reach, and not vulnerable anyway).
    expect(await page.evaluate(() => window.__fight.dodge())).toBe('stuck');
    let s = await state(page);
    expect(s.boss).toMatchObject({ vulnerable: true, harmful: false });
    await page.evaluate(() => window.__fight.claw());
    await page.waitForFunction(() => window.__game!.getState().boss!.phase === 'hurt');
    s = await state(page);
    expect(s.boss!.hp).toBe(OWL_BOSS.HP - 1);
    expect(s.hud!.bossShown).toBe(OWL_BOSS.HP - 1);
    expect(s.deaths).toBe(0);
    await page.evaluate(() => window.__game!.press(['claw'], 50));               // flinching: no second hit
    await wait(page, 100);
    expect((await state(page)).boss!.hp).toBe(OWL_BOSS.HP - 1);
    await page.waitForFunction(() => window.__game!.getState().boss!.phase === 'circling');
});

test('three hits: the owl flees, the arena opens and the way to the cottage is free', async ({ page }) => {
    test.setTimeout(90_000);
    await enterArena(page);
    for (let hp = OWL_BOSS.HP; hp > 0; hp--) {
        await landAHit(page);
        await page.waitForFunction(h => window.__game!.getState().boss!.hp === h - 1, hp);
    }
    let s = await state(page);
    expect(s.boss!.phase).toBe('fleeing');
    expect(s.boss!.closed).toBe(false);
    expect(s.hud!.bossShown).toBe(0);
    expect(s.music.track).toBe(DAWN.music.key);                               // the fight's music gives way to the dawn again
    expect(s.deaths).toBe(0);
    await page.waitForFunction(() => window.__game!.getState().boss!.phase === 'defeated');
    s = await state(page);
    expect(s.boss!.cameraLocked).toBe(false);
    await page.evaluate(async right => {                                       // up the step past the arena
        const g = window.__game!;
        g.hold(['right']);
        for (let t = 0; g.getState().player!.x < right - 24; t += 16) { if (t > 6000) throw new Error('stuck in the arena'); await g.wait(16); }
        await g.press(['jump'], 300);
        for (let t = 0; g.getState().player!.x < right + 8; t += 16) { if (t > 3000) throw new Error('never got past the arena'); await g.wait(16); }
        g.release(['right']);
    }, ARENA.x + ARENA.width);
});

test('if the cat dies in the fight, the owl starts over with all its lives when the cat comes back', async ({ page }) => {
    test.setTimeout(60_000);
    await enterArena(page);
    await landAHit(page);
    await page.waitForFunction(() => window.__game!.getState().boss!.hp === 2);
    // Stand still under the next dive.
    await page.waitForFunction(() => window.__game!.getState().deaths === 1 && !window.__game!.getState().player!.dying);
    let s = await state(page);
    expect(s.boss).toMatchObject({ phase: 'waiting', hp: OWL_BOSS.HP, closed: false, cameraLocked: false });
    expect(s.hud!.bossShown).toBe(0);
    expect(s.music.track).toBe(DAWN.music.key);                               // the level's own music again
    expect(s.player!.x).toBeLessThan(ARENA.x);                                 // back at the campfire before the arena
    await wait(page, 100);                                                      // arrows count only once let go after a respawn
    await page.evaluate(() => window.__game!.hold(['right']));
    await page.waitForFunction(() => window.__game!.getState().boss!.phase !== 'waiting');
    await page.evaluate(() => window.__game!.release(['right']));
    s = await state(page);
    expect(s.boss!.hp).toBe(OWL_BOSS.HP);
    expect(s.boss!.closed).toBe(true);
});
