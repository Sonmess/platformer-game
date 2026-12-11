import { test, expect, type Page } from '@playwright/test';
import { ANIM, GROUND_TILES, PLAYER, TILE } from '../../src/config/constants';
import { landmarks } from './landmarks';

const GROUND_Y = 15 * TILE - PLAYER.HEIGHT / 2;
const OPEN_GROUND_X = 5 * TILE;

const player = (page: Page) => page.evaluate(() => window.__game!.getState().player!);

test.beforeEach(async ({ page }) => {
    await page.goto('/?play');      // straight into the level
    await page.evaluate(([x, y]) => window.__game?.teleport(x, y), [OPEN_GROUND_X, GROUND_Y]).catch(() => undefined);
    await page.waitForFunction(() => {
        const p = window.__game?.getState().player;
        return p?.onGround === true && Math.abs(p.vx) < 1;
    });
});

test('cat animation follows the movement', async ({ page }) => {
    expect((await player(page)).anim).toBe(ANIM.CAT_IDLE);

    const seen = await page.evaluate(async () => {
        const g = window.__game!;
        const log: Array<{ anim: string; vy: number; onGround: boolean; vx: number }> = [];
        const step = () => { const p = g.getState().player!; log.push({ anim: p.anim, vy: p.vy, onGround: p.onGround, vx: p.vx }); };
        g.game.events.on('poststep', step);
        await g.press(['right'], 400);
        await g.press(['jump'], 600);
        await g.wait(600);
        g.game.events.off('poststep', step);
        return log;
    });

    expect(seen.some(s => s.anim === ANIM.CAT_RUN && s.onGround)).toBe(true);
    expect(seen.some(s => s.anim === ANIM.CAT_JUMP && s.vy < 0)).toBe(true);
    expect(seen.some(s => s.anim === ANIM.CAT_FALL && s.vy > 0)).toBe(true);
    // Never shows the run cycle in the air.
    expect(seen.filter(s => !s.onGround).every(s => s.anim !== ANIM.CAT_RUN)).toBe(true);
});

test('cat faces the way it last moved', async ({ page }) => {
    await page.evaluate(() => window.__game!.press(['left'], 200));
    expect((await player(page)).flipX).toBe(true);
    await page.evaluate(() => window.__game!.press(['right'], 200));
    expect((await player(page)).flipX).toBe(false);
});

test('the ground mixes tile variants (stones, roots, flowers) and the cat still stands on every kind', async ({ page }) => {
    const variants = Object.values(GROUND_TILES.VARIANTS).flat();
    // The fake rock of a secret room (level 1's plateau since 2026-12-11) keeps its look but has no collision: left out.
    const secrets = landmarks(1).SECRETS.map(r => ({ x0: r.x / TILE, y0: r.y / TILE, x1: (r.x + r.width) / TILE, y1: (r.y + r.height) / TILE }));
    const counts = await page.evaluate(([v, rooms]) => {
        const scene = window.__game!.game.scene.getScene('Game') as unknown as { map: { getLayer (name: string): { data: { index: number; collides: boolean; x: number; y: number }[][] } | null } };
        const tiles = scene.map.getLayer('ground')!.data.flat();
        const variant = tiles.filter(t => v.includes(t.index));
        const solidVariant = variant.filter(t => !rooms.some(r => t.x >= r.x0 && t.x < r.x1 && t.y >= r.y0 && t.y < r.y1));
        return { variant: variant.length, solid: tiles.filter(t => t.index > 0).length, variantCollides: solidVariant.every(t => t.collides) };
    }, [variants, secrets] as const);
    expect(counts.variant).toBeGreaterThan(counts.solid * 0.2);
    expect(counts.variant).toBeLessThan(counts.solid * 0.6);
    expect(counts.variantCollides).toBe(true);
});
