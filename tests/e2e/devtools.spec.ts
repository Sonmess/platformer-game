import { readFileSync } from 'node:fs';
import { test, expect, type Page } from '@playwright/test';
import { GAME, PLAYER, TILE, levelOf } from '../../src/config/constants';
import { formatTime } from '../../src/core/format';
import { skipEpilogue } from './flow';
import { landmarks } from './landmarks';

// Dev tools for tuning the levels (2026-12-09): `?at=C` starts at section C's checkpoint, G shows the overlay with the
// section, column and row (src/scenes/DevOverlay.ts, src/core/sections.ts).

const state = (page: Page) => page.evaluate(() => window.__game!.getState());
const route = (file: string) => JSON.parse(readFileSync(`src/levels/${file}.json`, 'utf8')) as { things: { type: string; z: number }[] };

let problems: string[] = [];
test.beforeEach(({ page }) => {
    problems = [];
    page.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && !m.text().includes('GL Driver')) problems.push(m.text()); });
});
test.afterEach(() => expect(problems).toEqual([]));

async function playing (page: Page, scene: string)
{
    await page.waitForFunction(s => window.__game?.getState().scene === s, scene);
    await page.evaluate(() => window.__game!.wait(300));
}

test('a platform level starts at the checkpoint before the section asked for, as if it had been reached', async ({ page }) => {
    const cps = [...landmarks(1).CHECKPOINTS].sort((a, b) => a.x - b.x);
    const cp = cps[1];                                                  // section C starts at the second checkpoint
    const feet = { x: cp.x + cp.width / 2, y: cp.y + cp.height };
    await page.goto('/?play=forest&at=C');
    await playing(page, 'Game');
    const s = await state(page);
    expect(s.checkpoint).toEqual(feet);
    expect(s.player!.x).toBeCloseTo(feet.x, 0);
    expect(s.player!.onGround).toBe(true);
    const lit = landmarks(1).CHECKPOINTS.findIndex(c => c.x === cp.x);
    expect(s.campfiresLit.map((on, i) => on === (i === lit))).not.toContain(false);
    expect(s.devOverlay.section).toBe('C');
    expect(s.devOverlay.col).toBe(Math.floor(feet.x / TILE));
    expect(s.devOverlay.label).toBe(`L1-C · st. ${Math.floor(feet.x / TILE)} · r. ${Math.floor((feet.y - 1) / TILE)}`);
});

test('without ?at the level starts at its own start, in section A; a letter past the last section means the last', async ({ page }) => {
    await page.goto('/?play=forest');
    await playing(page, 'Game');
    expect((await state(page)).devOverlay.section).toBe('A');
    await page.goto('/?play=forest&at=z');
    await playing(page, 'Game');
    const cps = landmarks(1).CHECKPOINTS;
    expect((await state(page)).devOverlay.section).toBe(String.fromCharCode(65 + cps.length));
});

test('G shows and hides the overlay; ?grid shows it from the start; it names the tile under the mouse', async ({ page }) => {
    await page.goto('/?play=forest');
    await playing(page, 'Game');
    expect((await state(page)).devOverlay.shown).toBe(false);
    await page.keyboard.press('g');
    await page.waitForFunction(() => window.__game!.getState().devOverlay.shown);
    await page.evaluate(() => window.__game!.wait(60));                  // two presses within a frame are read twice
    await page.keyboard.press('g');
    await page.waitForFunction(() => !window.__game!.getState().devOverlay.shown);

    await page.goto('/?play=forest&grid');
    await playing(page, 'Game');
    const box = (await page.locator('canvas').first().boundingBox())!;
    const at = (gx: number, gy: number) => page.mouse.move(box.x + box.width * gx / GAME.WIDTH, box.y + box.height * gy / GAME.HEIGHT);
    await at(100, 100);
    await page.evaluate(() => window.__game!.wait(50));
    const s = await state(page);
    expect(s.devOverlay.shown).toBe(true);
    expect(s.devOverlay.cursor).toEqual({ col: Math.floor((s.camera!.scrollX + 100) / TILE), row: Math.floor((s.camera!.scrollY + 100) / TILE) });
    await at(100 + 2 * TILE, 100);
    await page.evaluate(() => window.__game!.wait(50));
    expect((await state(page)).devOverlay.cursor!.col).toBe(s.devOverlay.cursor!.col + 2);
});

test('the river starts at the buoy before the section asked for', async ({ page }) => {
    const buoys = route('level4').things.filter(t => t.type === 'buoy').map(t => t.z).sort((a, b) => a - b);
    await page.goto(`/?play=river&at=C`);
    await playing(page, 'River');
    const s = await state(page);
    expect(s.checkpoint.y).toBe(buoys[1]);
    expect(s.river!.z).toBeGreaterThanOrEqual(buoys[1]);
    expect(s.river!.z).toBeLessThan(buoys[2]);
    expect(s.devOverlay.section).toBe('C');
    expect(s.devOverlay.label).toMatch(new RegExp(`^L${levelOf('river')}-C · z \\d+ / \\d+$`));
});

test('the bear\'s run starts at the checkpoint before the section asked for', async ({ page }) => {
    const cps = route('bear').things.filter(t => t.type === 'checkpoint').map(t => t.z).sort((a, b) => a - b);
    await page.goto(`/?play=bear&at=B`);
    await playing(page, 'Chase');
    const s = await state(page);
    expect(s.checkpoint.y).toBe(cps[0]);
    expect(s.chase!.z).toBeGreaterThanOrEqual(cps[0]);
    expect(s.chase!.z).toBeLessThan(cps[1]);
    expect(s.chase!.bear.gap).toBeGreaterThan(0);
    expect(s.devOverlay.section).toBe('B');
});

// The level's time in the overlay (2026-12-20): game time as on the results screen, in the bottom-right corner; it stops
// at the goal, and after the level (the results, the last level's Ending, which shows no level time) it stays readable.
test('the overlay shows the level\'s time; it stops at the goal and stays readable on the screen after it', async ({ page }) => {
    await page.goto('/?play=forest&grid');
    await playing(page, 'Game');
    let s = await state(page);
    expect(s.devOverlay.time).toBe(`čas ${formatTime(s.timeMs)}`);
    await page.evaluate(() => window.__game!.wait(1200));
    s = await state(page);
    expect(s.timeMs).toBeGreaterThan(1200);
    const goal = landmarks(1).GOAL;
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [goal.x, goal.y - PLAYER.HEIGHT / 2]);
    await page.waitForFunction(() => window.__game!.getState().scene === 'LevelComplete');
    s = await state(page);
    expect(s.devOverlay.time).toBe(`L1 · čas ${formatTime(s.timeMs)}`);
    expect(s.results!.some(line => line.endsWith(formatTime(s.timeMs)))).toBe(true);     // the same time as the results

    // The last level: the clock stops at the goal (not while the cat walks home); its Ending shows only the journey's time.
    await page.goto('/?play=dawn&grid');
    await playing(page, 'Game');
    const home = landmarks(levelOf('dawn')).GOAL;
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [home.x, home.y - PLAYER.HEIGHT / 2]);
    await page.waitForFunction(() => !!window.__game!.getState().home?.phase);              // the homecoming has begun
    const atGoal = (await state(page)).timeMs;
    await page.evaluate(() => window.__game!.wait(800));
    expect((await state(page)).timeMs).toBe(atGoal);
    await skipEpilogue(page);
    s = await state(page);
    expect(s.devOverlay).toMatchObject({ shown: true, time: `L${levelOf('dawn')} · čas ${formatTime(atGoal)}` });
});
