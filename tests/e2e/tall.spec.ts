import { test, expect, type Page } from '@playwright/test';
import { CAMERA, PLAYER, TILE, levelDef, levelOf, type PlatformLevelDef } from '../../src/config/constants';
import { landmarks } from './landmarks';

// A level taller than the screen (M15 step 2, the hill): the camera follows the cat up and down and leads up while it
// climbs (down while it falls), the background layers sink as the camera climbs with the sky colour above them, and the
// first light follows the height. The other levels stay as they were.

const HILL = levelOf('hill');
const L = landmarks(HILL);
const def = levelDef(HILL) as PlatformLevelDef;
const T = CAMERA.TALL;

const state = (page: Page) => page.evaluate(() => window.__game!.getState());
const wait = (page: Page, ms: number) => page.evaluate(m => window.__game!.wait(m), ms);
/** Stand the cat (its centre) at column `col` on the floor whose top is row `row`. */
const standAt = async (page: Page, col: number, row: number) => {
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [col * TILE, row * TILE - PLAYER.HEIGHT / 2]);
    await page.waitForFunction(() => window.__game!.getState().player!.onGround);
};
/** The rendered colour at screen (x, y) in game px. */
const pixel = (page: Page, x: number, y: number) => page.evaluate(([sx, sy]) => new Promise<{ r: number; g: number; b: number }>(resolve => {
    window.__game!.game.renderer.snapshotPixel(sx, sy, c => resolve(c as unknown as { r: number; g: number; b: number }));
}), [x, y]);
const hex = (c: { r: number; g: number; b: number }) => '#' + [c.r, c.g, c.b].map(v => v.toString(16).padStart(2, '0')).join('');
const near = (a: string, b: string, tol: number) => [1, 3, 5].every(i => Math.abs(parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)) <= tol);

test.beforeEach(async ({ page }) => {
    await page.goto('/?play=hill');
    await page.waitForFunction(() => window.__game?.getState().player?.onGround === true);
});

test('the hill is taller than the screen; the camera starts at its bottom with the cat, looking a little up', async ({ page }) => {
    await wait(page, 600);
    const s = await state(page);
    expect(def.tall).toBe(true);
    expect(s.level!.height).toBeGreaterThan(3 * s.camera!.height);
    expect(s.camera!.scrollY).toBeCloseTo(s.level!.height - s.camera!.height, 0);
    expect(s.camera!.leadY).toBeCloseTo(T.REST_UP_PX, 0);
    expect(s.player!.y - s.camera!.scrollY).toBeGreaterThan(s.camera!.height / 2);     // the cat low on the screen
});

test('climbing the vine, the camera follows up and leads up; falling, it leads down', async ({ page }) => {
    const vine = L.VINES[0];
    await standAt(page, vine.col + 0.5, vine.row + vine.height / TILE);
    const before = (await state(page)).camera!.scrollY;
    await page.evaluate(() => window.__game!.hold(['up']));
    await page.waitForFunction(() => window.__game!.getState().player!.climbing);
    await page.waitForFunction(lead => window.__game!.getState().camera!.leadY > lead, (T.REST_UP_PX + T.CLIMB_UP_PX) / 2);
    await wait(page, 700);
    let s = await state(page);
    expect(s.player!.climbing).toBe(true);
    expect(s.camera!.scrollY).toBeLessThan(before - 2 * TILE);                         // it went up with the cat
    expect(s.player!.y - s.camera!.scrollY).toBeGreaterThan(s.camera!.height / 2);     // more of the way up shows
    await page.evaluate(() => window.__game!.release(['up']));

    // A long fall to the foot of the hill: the view leads down (more below the cat), then the cat lands.
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [20 * TILE, 20 * TILE]);
    await page.waitForFunction(() => window.__game!.getState().camera!.leadY < 0);
    s = await state(page);
    expect(s.player!.onGround).toBe(false);
    await page.waitForFunction(() => window.__game!.getState().player!.onGround);
    await page.waitForFunction(lead => window.__game!.getState().camera!.leadY > lead - 2, T.REST_UP_PX);
    expect((await state(page)).deaths).toBe(0);                                         // a fall is no death
});

test('the background sinks as the camera climbs, the sky colour above it; no edge shows', async ({ page }) => {
    await wait(page, 300);
    let s = await state(page);
    for (const l of s.parallax) expect(l.y).toBe(0);                                    // at the bottom: as drawn
    const top = L.GOAL;
    await standAt(page, top.x / TILE - 8, top.y / TILE + 1);
    await wait(page, 2000);                                                             // the camera settles at the top
    s = await state(page);
    const maxScrollY = s.level!.height - s.camera!.height, climb = maxScrollY - s.camera!.scrollY;
    expect(climb).toBeGreaterThan(0.8 * maxScrollY);
    s.parallax.forEach((l, i) => expect(Math.abs(l.y - climb * (def.parallax[i].factorY ?? 0))).toBeLessThanOrEqual(1));
    for (let i = 1; i < s.parallax.length; i++) expect(s.parallax[i].y).toBeGreaterThanOrEqual(s.parallax[i - 1].y);   // the near ones sink more
    // The hill's own layers (step 8) are as tall as the screen and opaque at the bottom, so they need no fill below; a
    // layer that has one moves it along.
    for (const l of s.parallax) if (l.fillY !== null) expect(l.fillY).toBeGreaterThan(l.y);
    // Above the sinking sky: the sky colour, the same as the sky texture's own top (no seam). Stars may sit on a pixel,
    // so take the closest of a few.
    const sky = s.parallax[0].y;
    expect(sky).toBeGreaterThan(2);
    const above = hex(await pixel(page, 400, 0));
    expect(near(above, s.skyColor!, 3)).toBe(true);
    const tops: string[] = [];
    for (const x of [100, 200, 300, 400, 460]) tops.push(hex(await pixel(page, x, sky + 1)));     // one snapshot at a time
    expect(tops.some(c => near(c, above, 8))).toBe(true);
    // And the bottom row is never the sky (the ground or the fill).
    expect(near(hex(await pixel(page, 240, s.camera!.height - 1)), s.skyColor!, 3)).toBe(false);
});

test('the first light: at the foot the night over the valley, at the top the sky of the dawn\'s start', async ({ page }) => {
    await wait(page, 300);
    let s = await state(page);
    expect(s.dawn).toMatchObject({ progress: 0, sunY: null });
    expect(s.skyColor).toBe(def.skyColor);
    expect(s.parallax.find(l => l.key === 'hill-sky-dawn')!.alpha).toBe(0);
    expect(s.parallax.find(l => l.key === 'hill-far')!.tint).toBe(def.parallax.find(l => l.key === 'hill-far')!.tint);
    const top = L.GOAL;
    await standAt(page, top.x / TILE - 8, top.y / TILE + 1);
    await wait(page, 2000);
    s = await state(page);
    expect(s.dawn!.progress).toBeGreaterThan(0.85);
    expect(near(s.skyColor!, def.skyColorTo!, 4)).toBe(true);
    expect(s.parallax.find(l => l.key === 'hill-sky-dawn')!.alpha).toBeGreaterThan(0.9);
    const rgb = (c: number) => '#' + c.toString(16).padStart(6, '0');
    expect(near(rgb(s.parallax.find(l => l.key === 'hill-far')!.tint!), rgb(def.parallax.find(l => l.key === 'hill-far')!.tintTo!), 8)).toBe(true);
    const mid = L.CHECKPOINTS[1];
    await standAt(page, mid.col + 2, mid.row + 2);
    await wait(page, 2000);
    const p = (await state(page)).dawn!.progress;
    expect(p).toBeGreaterThan(0.2);
    expect(p).toBeLessThan(s.dawn!.progress);
});

test('the other levels are as they were: no vertical lead, the layers stay put, the dawn follows the way right', async ({ page }) => {
    await page.goto('/?play=forest');
    await page.waitForFunction(() => window.__game?.getState().player?.onGround === true);
    await page.evaluate(() => window.__game!.press(['jump'], 300));
    await wait(page, 200);
    let s = await state(page);
    expect(s.camera!.leadY).toBe(0);
    for (const l of s.parallax) { expect(l.y).toBe(0); }
    expect(s.dawn).toBeNull();
    await page.goto('/?play=dawn');
    await page.waitForFunction(() => window.__game?.getState().player?.onGround === true);
    await wait(page, 300);
    s = await state(page);
    expect(s.camera!.leadY).toBe(0);
    for (const l of s.parallax) expect(l.y).toBe(0);
    expect(s.dawn).toMatchObject({ progress: 0 });
    expect(s.dawn!.sunY).not.toBeNull();
});
