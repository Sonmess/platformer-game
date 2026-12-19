import { test, expect, type Page } from '@playwright/test';
import { AUDIO, PLAYER, TILE, WIND, levelOf } from '../../src/config/constants';
import { landmarks } from './landmarks';

// Wind on the ridge (M15 step 7): a Tiled `wind` zone runs its gust cycle (calm → warning → gust → fading). The warning
// is seen (lines in the air, grass and leaves) and heard before the gust; the gust pushes a standing cat along the wind,
// a jumping one harder, a climbing one not at all (but a gust tears it off a vine, 2026-12-18); outside the zone nothing; a wall stops the push. Most tests put their
// own zone over the flat foot of the hill (`setWinds`), so they stay apart from the map.

const HILL = levelOf('hill');
const L = landmarks(HILL);
const FOOT = 61;                                   // the foot's floor (row), flat from col 8 to 29, the first step's wall at col 30
const NEAR_WARNING = WIND.CALM_MS - 300;           // a zone starting this far into its cycle warns at once
type Zone = { x: number; y: number; width: number; height: number; dir: 1 | -1; power: number; offsetMs?: number };
const footWind = (c0: number, c1: number, dir: 1 | -1 = 1, power = 50): Zone =>
    ({ x: c0 * TILE, y: 50 * TILE, width: (c1 + 1 - c0) * TILE, height: 11 * TILE, dir, power, offsetMs: NEAR_WARNING });

const state = (page: Page) => page.evaluate(() => window.__game!.getState());
const wait = (page: Page, ms: number) => page.evaluate(m => window.__game!.wait(m), ms);
const winds = (page: Page, zones: Zone[]) => page.evaluate(z => window.__game!.setWinds(z), zones);
const phase = (page: Page, p: string, i = 0) => page.waitForFunction(([want, n]) => window.__game!.getState().winds[n as number]?.phase === want, [p, i]);
/** Stand the cat (its centre) at column `col` on the floor whose top is row `row`. */
const standAt = async (page: Page, col: number, row: number) => {
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [col * TILE, row * TILE - PLAYER.HEIGHT / 2]);
    await page.waitForFunction(() => window.__game!.getState().player!.onGround);
};
/** How far a gust (rise, full, fade) pushes a cat standing in it all the while. */
const gustPx = (power: number) => power * (WIND.GUST_MS - WIND.RISE_MS / 2 + WIND.FADE_MS / 2) / 1000;

test.beforeEach(async ({ page }) => {
    await page.goto('/?play=hill');
    await page.waitForFunction(() => window.__game?.getState().player?.onGround === true);
});

test('the map has its winds (over a gap on the run, over a gap on the meadow, on the ridge, over the ravine\'s vine), all against the way to the goal, apart from the checkpoints and the goal', async ({ page }) => {
    const s = await state(page);
    expect(L.WINDS.length).toBe(4);             // 2026-12-18: the ridge's, two more on the way, the ravine's
    const vine = L.VINES.at(-1)!, ravine = L.WINDS[3];                  // the ravine's vine is in its wind, all of it
    expect(vine.x).toBeGreaterThanOrEqual(ravine.x);
    expect(vine.x + vine.width).toBeLessThanOrEqual(ravine.x + ravine.width);
    expect(vine.y + vine.height).toBeLessThanOrEqual(ravine.y + ravine.height);
    expect(vine.y).toBeGreaterThanOrEqual(ravine.y);                    // up to its top (the summit past it is out of the wind)
    expect(ravine.x + ravine.width).toBeLessThanOrEqual(vine.x + vine.width);
    expect(s.winds.map(({ x, y, width, height, dir, power }) => ({ x, y, width, height, dir, power })))
        .toEqual(L.WINDS.map(({ x, y, width, height, power }) => ({ x, y, width, height, dir: -1, power })));
    const inside = (x: number, y: number) => L.WINDS.some(w => x >= w.x && x <= w.x + w.width && y >= w.y && y <= w.y + w.height);
    for (const c of L.CHECKPOINTS) expect(inside(c.x + TILE / 2, c.y + c.height - 1)).toBe(false);
    expect(inside(L.GOAL.x, L.GOAL.y)).toBe(false);
    expect(inside(L.SPAWN!.x, L.SPAWN!.y - 1)).toBe(false);
    // Its cycle runs from the level's start.
    await phase(page, 'warning');
    await phase(page, 'gust');
});

test('the warning comes before the gust: seen and heard, no push yet; then the gust blows a standing cat along the wind', async ({ page }) => {
    await standAt(page, 12, FOOT);
    const x0 = (await state(page)).player!.x;
    await winds(page, [footWind(8, 29)]);
    await phase(page, 'warning');
    await wait(page, WIND.WARN_MS * 0.6);
    let s = await state(page);
    expect(s.winds[0].phase).toBe('warning');
    expect(s.sfx).toContain(AUDIO.SFX.BREEZE.key);
    expect(s.sfx).not.toContain(AUDIO.SFX.GUST.key);
    expect(s.winds[0].streaks + s.winds[0].leaves).toBeGreaterThan(0);   // lines in the air, leaves off the ground
    expect(s.player!.wind).toBe(0);
    expect(Math.abs(s.player!.x - x0)).toBeLessThan(0.5);
    await phase(page, 'gust');
    expect((await state(page)).sfx).toContain(AUDIO.SFX.GUST.key);
    await page.waitForFunction(() => { const w = window.__game!.getState().winds[0]; return w.phase === 'gust' && w.strength === 1; });
    s = await state(page);
    expect(s.player!.wind).toBeCloseTo(50);
    expect(s.player!.onGround).toBe(true);
    await phase(page, 'calm');
    s = await state(page);
    expect(s.player!.wind).toBe(0);
    expect(s.player!.x - x0).toBeGreaterThan(gustPx(50) * 0.85);
    expect(s.player!.x - x0).toBeLessThan(gustPx(50) * 1.15);
    expect(s.deaths).toBe(0);
});

test('to the left too; a cat in the air is pushed harder than one on the ground', async ({ page }) => {
    await standAt(page, 24, FOOT);
    await winds(page, [footWind(8, 29, -1)]);
    await page.waitForFunction(() => { const w = window.__game!.getState().winds[0]; return w.phase === 'gust' && w.strength === 1; });
    const x0 = (await state(page)).player!.x;
    expect((await state(page)).player!.wind).toBeCloseTo(-50);
    await page.evaluate(() => window.__game!.hold(['jump']));            // straight up, no arrows
    await page.waitForFunction(() => !window.__game!.getState().player!.onGround);
    await wait(page, 100);
    expect((await state(page)).player!.wind).toBeCloseTo(-50 * WIND.AIR_MULT);
    await page.evaluate(() => window.__game!.release(['jump']));
    await page.waitForFunction(() => window.__game!.getState().player!.onGround);
    const s = await state(page);
    // The whole jump (about 0.6 s) drifted with the gust, faster than standing would have.
    expect(x0 - s.player!.x).toBeGreaterThan(0.45 * 50 * WIND.AIR_MULT);
    expect(s.winds[0].phase).toBe('gust');
});

test('running against a gust still gets on, slower; running with it is faster', async ({ page }) => {
    await standAt(page, 16, FOOT);
    await winds(page, [footWind(8, 29, -1)]);
    await page.waitForFunction(() => { const w = window.__game!.getState().winds[0]; return w.phase === 'gust' && w.strength === 1; });
    let x0 = (await state(page)).player!.x;
    await page.evaluate(() => window.__game!.press(['right'], 500));
    let x1 = (await state(page)).player!.x;
    expect(x1 - x0).toBeGreaterThan(20);                 // (130 - 50) px/s, less the start
    expect(x1 - x0).toBeLessThan(0.5 * 130);
    x0 = x1;
    await page.evaluate(() => window.__game!.press(['left'], 400));
    x1 = (await state(page)).player!.x;
    expect(x0 - x1).toBeGreaterThan(0.4 * 130);         // (130 + 50) px/s
});

test('a cat climbing a trunk is not pushed; outside the zone nothing either', async ({ page }) => {
    const trunk = L.TRUNKS[0];
    // The zone covers the trunk; the cat holds on to it a little above the ground.
    await standAt(page, trunk.col + 0.5, trunk.row + trunk.height / TILE);
    await page.evaluate(() => window.__game!.press(['up'], 300));
    let s = await state(page);
    expect(s.player!.climbing).toBe(true);
    const at = { x: s.player!.x, y: s.player!.y };
    await winds(page, [{ x: trunk.x - 4 * TILE, y: trunk.y, width: 8 * TILE, height: trunk.height, dir: 1, power: 80, offsetMs: NEAR_WARNING }]);
    await page.waitForFunction(() => { const w = window.__game!.getState().winds[0]; return w.phase === 'gust' && w.strength === 1; });
    await wait(page, 300);
    s = await state(page);
    expect(s.player!.climbing).toBe(true);
    expect(s.player!.wind).toBe(0);
    expect(Math.abs(s.player!.x - at.x)).toBeLessThan(0.5);
    // Outside: a zone over cols 8–18 does not touch a cat standing at col 25.
    await standAt(page, 25, FOOT);
    const x0 = (await state(page)).player!.x;
    await winds(page, [footWind(8, 18)]);
    await phase(page, 'gust');
    await phase(page, 'calm');
    s = await state(page);
    expect(s.player!.wind).toBe(0);
    expect(Math.abs(s.player!.x - x0)).toBeLessThan(0.5);
});

test('a gust tears a climbing cat off a vine (2026-12-18): it falls along the wind and lands; the warning alone does not', async ({ page }) => {
    const vine = L.VINES[0];
    await standAt(page, vine.col + 0.5, vine.row + vine.height / TILE);
    await page.evaluate(() => window.__game!.press(['up'], 400));
    let s = await state(page);
    expect(s.player!.climbing).toBe(true);
    const x0 = s.player!.x;
    await winds(page, [{ x: vine.x - 4 * TILE, y: vine.y, width: 8 * TILE, height: vine.height, dir: -1, power: 50, offsetMs: NEAR_WARNING }]);
    await phase(page, 'warning');
    await wait(page, WIND.WARN_MS * 0.8);
    s = await state(page);
    expect(s.winds[0].phase).toBe('warning');
    expect(s.player!.climbing).toBe(true);                               // the warning: time to get off or hold on lower
    await page.waitForFunction(() => window.__game!.getState().climb.lastLetGo === 'wind');
    s = await state(page);
    expect(s.player!.climbing).toBe(false);
    expect(s.winds[0].phase).toBe('gust');
    expect(s.winds[0].strength).toBeGreaterThanOrEqual(WIND.VINE.BLOW_OFF);
    await page.waitForFunction(() => window.__game!.getState().player!.onGround);
    s = await state(page);
    expect(s.player!.x).toBeLessThan(x0 - 4);                           // blown along the wind (left)
    expect(s.deaths).toBe(0);
});

test('a wall stops the push: the cat stays against it, neither in it nor on top of it', async ({ page }) => {
    await standAt(page, 28.5, FOOT);
    await winds(page, [footWind(8, 29, 1, 80)]);
    await phase(page, 'gust');
    await phase(page, 'calm');
    const s = await state(page);
    expect(s.player!.x + PLAYER.WIDTH / 2).toBeLessThanOrEqual(30 * TILE + 0.5);    // the first step's wall at col 30
    expect(s.player!.x + PLAYER.WIDTH / 2).toBeGreaterThan(30 * TILE - 2);
    expect(s.player!.onGround).toBe(true);
    expect(Math.abs(s.player!.y - (FOOT * TILE - PLAYER.HEIGHT / 2))).toBeLessThan(1);
});
