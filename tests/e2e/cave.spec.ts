import { test, expect, type Page } from '@playwright/test';
import { AUDIO, CHASE, PROGRESS, levelOf } from '../../src/config/constants';
import { batRoost, flockAt } from '../../src/core/cave';
import type { ChaseThing } from '../../src/core/chase';

// The living cave of the bear's run (M13 step 9): leaning walls with layers of rock, stalagmites, columns, little
// stalactites and rubble by the walls, crystals of three colours, puddles and drops of water, a vignette; bats take off as
// the cat runs under them, flocks fly up the tunnel, and the bear's roar in the den sends its bats off. Looks only.

const BEAR = levelOf('bear');
const K = CHASE.CAVE;
const state = (page: Page) => page.evaluate(() => window.__game!.getState());
const wait = (page: Page, ms: number) => page.evaluate(m => window.__game!.wait(m), ms);
const useThings = (page: Page, things: ChaseThing[]) => page.evaluate(t => window.__game!.setChaseThings(t), things);
const teleport = (page: Page, z: number) => page.evaluate(zz => window.__game!.teleport(0, zz), z);

/** Polls (game time) until `cond` holds, collecting every sfx key heard meanwhile. */
async function until (page: Page, cond: (s: Awaited<ReturnType<typeof state>>) => boolean, sfx = new Set<string>(), tries = 300)
{
    for (let i = 0; i < tries; i++) {
        const s = await state(page);
        for (const k of s.sfx) sfx.add(k);
        if (cond(s)) return s;
        await wait(page, 30);
    }
    throw new Error('the cave never got there');
}

test.describe('the living cave', () => {
    test.beforeEach(async ({ page }) => {
        await page.goto('/?play=bear');
        await page.waitForFunction(() => window.__game?.getState().chase != null && window.__game!.getState().hud !== null);
        await useThings(page, []);
    });

    test('the tunnel is lined with stalagmites, columns, little stalactites and rubble, crystals, puddles, dripping water; a vignette over it', async ({ page }) => {
        const kinds = new Set<string>();
        let puddles = 0, drops = 0, crystals = 0;
        const sfx = new Set<string>();
        for (const z of [0, 500, 1000, 1500]) {
            await teleport(page, z);
            await wait(page, 300);
            const s = await until(page, () => true, sfx);
            const c = s.chase!;
            c.cave.decor.forEach(k => kinds.add(k));
            puddles += c.cave.puddles;
            drops += c.cave.drops;
            crystals += c.art.crystals;
            expect(c.cave.vignette).toBe(true);
        }
        expect([...kinds].sort()).toEqual(['column', 'drips', 'rubble', 'stalagmite']);
        expect(puddles).toBeGreaterThan(0);
        expect(drops).toBeGreaterThan(0);
        expect(crystals).toBeGreaterThan(0);
        await until(page, () => sfx.has(AUDIO.SFX.DRIP.key), sfx);           // a drop is heard landing near the cat
    });

    test('a bat hanging ahead takes off as the cat runs under it, overtakes it toward the eye and is gone', async ({ page }) => {
        const roost = Array.from({ length: 20 }, (_, k) => batRoost(k, K.BATS.EVERY, K.BATS.SHARE, CHASE.WIDTH / 2))
            .find(r => r !== null && r.z > 300)!;
        await teleport(page, roost.z - 200);
        const sfx = new Set<string>();
        let s = await until(page, s => s.chase!.cave.bats.some(b => Math.abs(b.z - roost.z) < 1 && b.phase === 'hanging'), sfx);
        expect(s.chase!.cave.batsShown).toBeGreaterThan(0);
        s = await until(page, s => s.chase!.cave.bats.some(b => b.phase === 'flying'), sfx);
        expect(s.chase!.z).toBeGreaterThan(roost.z - K.BATS.FLIGHT.TRIGGER_PX - 10);
        expect(sfx.has(AUDIO.SFX.BAT.key)).toBe(true);
        s = await until(page, s => s.chase!.cave.bats.some(b => b.phase === 'flying' && b.z > s.chase!.z + 50));
        await until(page, s => !s.chase!.cave.bats.some(b => b.phase === 'flying'));
    });

    test('now and then a flock flies up the tunnel, over the cat and the bear, into the dark', async ({ page }) => {
        const slot = Array.from({ length: 10 }, (_, k) => k).find(k => k > 0 && flockAt(k, K.FLOCK.SHARE))!;
        await teleport(page, slot * K.FLOCK.EVERY - 100);
        const sfx = new Set<string>();
        let s = await until(page, s => s.chase!.cave.flocks.length > 0, sfx);
        expect(sfx.has(AUDIO.SFX.FLUTTER.key)).toBe(true);
        const z0 = s.chase!.cave.flocks[0].z;
        expect(z0).toBeGreaterThan(s.chase!.z);                                 // it comes from below the screen
        s = await until(page, s => s.chase!.cave.batsShown >= K.FLOCK.SIZE - 1);
        await wait(page, 600);
        s = await state(page);
        expect(s.chase!.cave.flocks[0].z).toBeLessThan(s.chase!.z);            // over the cat, up the tunnel
        await until(page, s => s.chase!.cave.flocks.length === 0);
    });
});

test('the bear\'s roar in the den sends the bats hanging over it off toward the eye', async ({ page }) => {
    test.setTimeout(60_000);
    await page.addInitScript(([k, v, ok, ov]) => { localStorage.setItem(k, v); localStorage.setItem(ok, ov); },
        [PROGRESS.STORAGE_KEY, String(BEAR), PROGRESS.ORDER_KEY, String(PROGRESS.INSERTED.at(-1)!.version)]);
    await page.goto('/');
    await page.waitForFunction(() => window.__game?.getState().scene === 'Title');
    await wait(page, 400);
    await page.evaluate(() => window.__game!.press(['confirm'], 50));
    await page.waitForFunction(() => window.__game!.getState().cutscene?.id === 'bear-den');
    const sfx = new Set<string>();
    let s = await until(page, () => true, sfx);
    const den = s.chase!.cave.denBats;
    expect(den).toHaveLength(K.BATS.DEN.COUNT);
    expect(den.every(b => b.phase === 'hanging' && b.z >= K.BATS.DEN.Z_FROM && b.z <= K.BATS.DEN.Z_TO)).toBe(true);
    // They sleep on while the cat creeps under them; the roar sends them all off.
    s = await until(page, s => s.chase!.den.bear === 'awake', sfx, 600);
    expect(s.chase!.cave.denBats.every(b => b.phase === 'hanging')).toBe(true);
    expect(sfx.has(AUDIO.SFX.FLUTTER.key)).toBe(false);
    s = await until(page, s => s.chase!.den.bear === 'roar', sfx, 300);
    s = await until(page, () => sfx.has(AUDIO.SFX.FLUTTER.key), sfx, 100);
    expect(s.chase!.cave.denBats.length).toBeGreaterThan(0);
    expect(s.chase!.cave.denBats.every(b => b.phase === 'flying')).toBe(true);
    await until(page, s => s.chase!.cave.denBats.length === 0, sfx, 200);    // gone past the eye
});
