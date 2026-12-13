import { readFileSync } from 'node:fs';
import { test, expect, type Page } from '@playwright/test';
import { LEVEL, SLOPE, TILE, levelOf } from '../../src/config/constants';
import { landmarks } from './landmarks';

// M16 step 2 (ADR 0022): the sled ride's ground has slope tiles; Game reads it as a surface (src/core/slope.ts) from the
// live tilemap. The sled rides it from step 3 (tests/e2e/sled.spec.ts).

const state = (page: Page) => page.evaluate(() => window.__game!.getState());
const surface = (page: Page, x: number, fromY?: number) => page.evaluate(([px, py]) => window.__game!.surfaceAt(px, py ?? undefined), [x, fromY ?? null] as const);
const SLED = levelOf('sled');
const L = landmarks(SLED);
const MAP = JSON.parse(readFileSync('src/levels/sled.json', 'utf8')) as { width: number; height: number; layers: { name: string; data?: number[] }[] };
const ground = MAP.layers.find(l => l.name === LEVEL.GROUND_LAYER)!.data!;
const gidAt = (col: number, row: number) => ground[row * MAP.width + col];
/** The top tile of a column (its row and gid), from the map. */
const topOf = (col: number) => { for (let r = 0; r < MAP.height; r++) if (gidAt(col, r)) return { row: r, gid: gidAt(col, r) }; return null; };
/** The first column (from `from`) whose top tile is this slope gid. */
const firstWith = (gid: number, from = 0) => { for (let c = from; c < MAP.width; c++) if (topOf(c)?.gid === gid) return c; return -1; };

let problems: string[] = [];
test.beforeEach(({ page }) => {
    problems = [];
    page.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && !m.text().includes('GL Driver')) problems.push(m.text()); });
});
test.afterEach(() => expect(problems).toEqual([]));

async function playing (page: Page, url: string)
{
    await page.goto(url);
    await page.waitForFunction(() => window.__game?.getState().scene === 'Game' && window.__game.getState().player?.onGround === true);
    await page.evaluate(() => window.__game!.wait(200));
}

test('the sled ride\'s surface follows the slope tiles of the live map: flat, 1:4, 1:2, 1:1 down and 1:2 up, none over the gap', async ({ page }) => {
    await playing(page, '/?play=sled');
    expect((await state(page)).levelNumber).toBe(SLED);
    const spawn = L.SPAWN!;
    expect(await surface(page, spawn.x)).toEqual({ y: spawn.y, angle: 0 });                       // the summit, flat
    const cases: [number, number][] = [[81, Math.atan(0.25)], [79, Math.atan(0.5)], [78, Math.PI / 4], [86, -Math.atan(0.5)]];
    for (const [gid, angle] of cases) {
        const col = firstWith(gid);
        expect(col, `gid ${gid}`).toBeGreaterThan(0);
        const { row } = topOf(col)!, [left, right] = SLOPE.PROFILES[gid];
        const at = await surface(page, (col + 0.5) * TILE);
        expect(at!.angle, `gid ${gid}`).toBeCloseTo(angle, 5);
        expect(at!.y, `gid ${gid}`).toBeCloseTo(row * TILE + (left + right) / 2, 5);
    }
    let gapCol = -1;
    for (let c = 0; c < MAP.width; c++) if (!topOf(c)) { gapCol = c; break; }
    expect(gapCol).toBeGreaterThan(0);
    expect(await surface(page, (gapCol + 0.5) * TILE)).toBeNull();
    // From below a slope's top, the next surface down is the ground under it (a ledge or ceiling higher up is passed over).
    const steep = firstWith(78);
    expect((await surface(page, (steep + 0.5) * TILE, (topOf(steep)!.row + 1) * TILE + 1))!.y).toBe((topOf(steep)!.row + 2) * TILE);
});

test('the dev overlay draws the surface line in the sled ride, and no line in a level without slopes', async ({ page }) => {
    await playing(page, '/?play=sled&grid');
    await page.evaluate(() => window.__game!.wait(100));
    expect((await state(page)).devOverlay.surfacePoints).toBeGreaterThan(50);
    expect(await surface(page, 100)).not.toBeNull();
    await playing(page, '/?play=forest&grid');
    await page.evaluate(() => window.__game!.wait(100));
    expect((await state(page)).devOverlay.surfacePoints).toBeNull();
    expect(await surface(page, 100)).toBeNull();
});
