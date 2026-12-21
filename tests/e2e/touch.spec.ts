import { test, expect, type CDPSession, type Page } from '@playwright/test';
import { GAME, LEVELS, TOUCH } from '../../src/config/constants';
import { fitScreen, touchLayout } from '../../src/core/touchLayout';
import type { TouchLayout } from '../../src/core/touch';

// Touch controls (M9 step 1), on an emulated phone held sideways: the cross runs and climbs, the buttons jump, meow,
// claw and pause, several fingers at once. Fingers are simulated with Chrome's touch events (CDP), in game pixels.

const state = (page: Page) => page.evaluate(() => window.__game!.getState());
const wait = (page: Page, ms: number) => page.evaluate(m => window.__game!.wait(m), ms);
// The phone of these specs: 844 × 390 CSS px. Where the buttons sit on it (M19 step 2: CSS px from the screen's corners).
const LAYOUT = touchLayout(TOUCH.SPEC, fitScreen(844, 390, GAME.WIDTH, GAME.HEIGHT));
const B = LAYOUT.buttons, D = LAYOUT.dpad;

/** Two layouts alike to a game px (Phaser rounds the canvas's size; fitScreen() does not). */
function expectLayout (got: TouchLayout, want: TouchLayout)
{
    const circles = (l: TouchLayout) => [l.dpad, ...Object.values(l.buttons)].flatMap(c => [c.x, c.y, c.r]);
    const g = circles(got), w = circles(want);
    expect(g.length).toBe(w.length);
    g.forEach((v, i) => expect(Math.abs(v - w[i])).toBeLessThan(1));
}

/** Fingers on the screen: set the points held now (in game pixels); [] lifts them all. */
async function fingers (page: Page, cdp: CDPSession, points: { x: number; y: number }[], type: 'touchStart' | 'touchMove' | 'touchEnd')
{
    const r = await page.evaluate(() => { const b = document.querySelector('canvas')!.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; });
    const touchPoints = points.map((p, i) => ({ x: r.x + p.x * r.w / GAME.WIDTH, y: r.y + p.y * r.h / GAME.HEIGHT, id: i + 1, radiusX: 4, radiusY: 4 }));
    await cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
}

test.describe('on a phone', () => {
    test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
    let cdp: CDPSession;

    test.beforeEach(async ({ page }) => {
        cdp = await page.context().newCDPSession(page);
        await page.goto('/?play');
        await page.waitForFunction(() => window.__game?.getState().player?.onGround === true);
        await wait(page, 300);
    });

    test('the buttons show while a level is played; the cross runs the cat both ways', async ({ page }) => {
        expect((await state(page)).touch).toMatchObject({ visible: true, held: [], mode: 'level' });
        const x0 = (await state(page)).player!.x;
        await fingers(page, cdp, [{ x: D.x + 28, y: D.y }], 'touchStart');
        await wait(page, 400);
        let s = await state(page);
        expect(s.touch.held).toEqual(['right']);
        expect(s.player!.x).toBeGreaterThan(x0 + 20);
        await fingers(page, cdp, [{ x: D.x - 28, y: D.y }], 'touchMove');         // the thumb slides over to the left
        await wait(page, 400);
        s = await state(page);
        expect(s.touch.held).toEqual(['left']);
        expect(s.player!.vx).toBeLessThan(0);
        await fingers(page, cdp, [], 'touchEnd');
        await wait(page, 100);
        expect((await state(page)).touch.held).toEqual([]);
    });

    test('the jump button jumps; held longer it jumps higher (the same jump feel as the keys)', async ({ page }) => {
        // The highest point is tracked in the page on every game step (sampling from the test misses frames under load).
        const peak = async (holdMs: number) => {
            const y0 = (await state(page)).player!.y;
            await page.evaluate(() => {
                const g = window.__game!, w = window as unknown as { __top: number; __stopTop: () => void };
                w.__top = g.getState().player!.y;
                const step = () => { w.__top = Math.min(w.__top, g.getState().player!.y); };
                g.game.events.on('step', step);
                w.__stopTop = () => g.game.events.off('step', step);
            });
            await fingers(page, cdp, [{ x: B.jump.x, y: B.jump.y }], 'touchStart');
            await wait(page, holdMs);
            await fingers(page, cdp, [], 'touchEnd');
            await wait(page, 100);
            await page.waitForFunction(() => window.__game!.getState().player!.onGround);
            const top = await page.evaluate(() => { const w = window as unknown as { __top: number; __stopTop: () => void }; w.__stopTop(); return w.__top; });
            await wait(page, 200);
            return y0 - top;
        };
        const tap = await peak(60), held = await peak(450);
        expect(tap).toBeGreaterThan(8);
        expect(held).toBeGreaterThan(tap + 10);
    });

    test('the buttons are drawn on their own layer over the whole screen; a finger in the black bar beside the game counts (M19 step 1)', async ({ page }) => {
        const layer = await page.evaluate(() => {
            const c = document.getElementById('touch-layer') as HTMLCanvasElement, game = document.querySelectorAll('canvas')[0];
            const r = c.getBoundingClientRect(), g = game.getBoundingClientRect();
            return { first: game !== c, pointerEvents: getComputedStyle(c).pointerEvents, w: r.width, gameLeft: g.left, gameW: g.width, drawn: c.width > 0 };
        });
        expect(layer).toMatchObject({ first: true, pointerEvents: 'none', w: 844, drawn: true });
        expect(layer.gameLeft).toBeGreaterThan(40);                          // 16:9 in a 844 × 390 screen: bars on the sides
        // Left of the game (in the bar), still within the cross's reach: it steers left.
        const x = D.x - 20;                                                 // game px: in the bar, left of the cross's centre
        expect(x).toBeLessThan(0);
        expectLayout((await state(page)).touch.layout!, LAYOUT);            // the page made the same layout
        await fingers(page, cdp, [{ x, y: D.y }], 'touchStart');
        await wait(page, 100);
        expect((await state(page)).touch.held).toEqual(['left']);
        await fingers(page, cdp, [], 'touchEnd');
        await wait(page, 100);
        expect((await state(page)).touch.held).toEqual([]);
    });

    test('in full screen the buttons are still drawn: the layer follows the game canvas into Phaser\'s full-screen element', async ({ page }) => {
        // Found on a Galaxy S24 (2026-12-21): after the title's first tap (full screen) the buttons worked but were not
        // seen. For full screen Phaser moves the canvas into a new element and makes only that one full screen; a headless
        // browser may refuse a real full screen, so this does the same move Phaser does (and undoes it, as on leaving).
        const look = () => page.evaluate(() => {
            const layer = document.getElementById('touch-layer') as HTMLCanvasElement, game = window.__game!.game.canvas;
            const d = window.__game!.getState().touch.layoutCss!.dpad, dpr = layer.width / layer.getBoundingClientRect().width;
            const px = layer.getContext('2d')!.getImageData(Math.round(d.x * dpr), Math.round(d.y * dpr), 1, 1).data;
            return { beside: layer.parentElement === game.parentElement, inPage: game.parentElement!.id === 'game-container', drawn: px[3] > 0 };
        });
        expect(await look()).toEqual({ beside: true, inPage: true, drawn: true });
        await page.evaluate(() => window.__game!.game.scale.getFullscreenTarget());
        await wait(page, 100);
        expect(await look()).toEqual({ beside: true, inPage: false, drawn: true });
        await page.evaluate(() => (window.__game!.game.scale as unknown as { removeFullscreenTarget (): void }).removeFullscreenTarget());
        await wait(page, 100);
        expect(await look()).toEqual({ beside: true, inPage: true, drawn: true });
    });

    test('run and jump at once, with two thumbs', async ({ page }) => {
        const s0 = await state(page);
        await fingers(page, cdp, [{ x: D.x + 28, y: D.y }], 'touchStart');
        await wait(page, 150);
        await fingers(page, cdp, [{ x: D.x + 28, y: D.y }, { x: B.jump.x, y: B.jump.y }], 'touchStart');
        await wait(page, 120);
        const s = await state(page);
        expect(s.touch.held).toEqual(['jump', 'right']);
        expect(s.player!.onGround).toBe(false);
        expect(s.player!.x).toBeGreaterThan(s0.player!.x);
        await fingers(page, cdp, [], 'touchEnd');
    });

    test('the cross pushed up does not jump (it only climbs); meow and claw work from their buttons', async ({ page }) => {
        await fingers(page, cdp, [{ x: D.x, y: D.y - 28 }], 'touchStart');
        await wait(page, 300);
        let s = await state(page);
        expect(s.touch.held).toEqual(['up']);
        expect(s.player!.onGround).toBe(true);
        await fingers(page, cdp, [], 'touchEnd');

        const meows = s.meow.count, claws = s.claw.count;
        await fingers(page, cdp, [{ x: B.meow.x, y: B.meow.y }], 'touchStart');
        await wait(page, 80);
        await fingers(page, cdp, [], 'touchEnd');
        await fingers(page, cdp, [{ x: B.claw.x, y: B.claw.y }], 'touchStart');
        await wait(page, 80);
        await fingers(page, cdp, [], 'touchEnd');
        s = await state(page);
        expect(s.meow.count).toBe(meows + 1);
        expect(s.claw.count).toBe(claws + 1);
    });

    test('the pause button pauses; while paused only it shows, and it goes on', async ({ page }) => {
        await fingers(page, cdp, [{ x: B.pause.x, y: B.pause.y }], 'touchStart');
        await wait(page, 80);
        await fingers(page, cdp, [], 'touchEnd');
        await page.waitForFunction(() => window.__game!.getState().paused);
        expect((await state(page)).touch.visible).toBe(true);
        await fingers(page, cdp, [{ x: D.x + 28, y: D.y }], 'touchStart');      // the cross does nothing while paused
        await page.evaluate(() => new Promise(r => setTimeout(r, 200)));
        expect((await state(page)).touch.held).toEqual([]);
        await fingers(page, cdp, [], 'touchEnd');
        await fingers(page, cdp, [{ x: B.pause.x, y: B.pause.y }], 'touchStart');
        await page.evaluate(() => new Promise(r => setTimeout(r, 120)));
        await fingers(page, cdp, [], 'touchEnd');
        await page.waitForFunction(() => !window.__game!.getState().paused);
    });
});

test.describe('on a phone, on the boat (M9 step 2)', () => {
    test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
    let cdp: CDPSession;
    const RIVER_LEVEL = LEVELS.findIndex(l => l.kind === 'river') + 1;

    test.beforeEach(async ({ page }) => {
        cdp = await page.context().newCDPSession(page);
        await page.goto(`/?play=${RIVER_LEVEL}`);
        await page.waitForFunction(() => window.__game?.getState().river != null && window.__game!.getState().hud !== null);
        await page.evaluate(() => window.__game!.teleport(0, 0));             // past the cast-off
        await wait(page, 200);
    });

    test('the cross steers, the jump button hops, meow meows; no claws, no up and down', async ({ page }) => {
        let s = await state(page);
        expect(s.touch).toMatchObject({ visible: true, mode: 'boat', held: [] });
        const x0 = s.river!.x;
        await fingers(page, cdp, [{ x: D.x + 28, y: D.y }], 'touchStart');
        await wait(page, 400);
        s = await state(page);
        expect(s.touch.held).toEqual(['right']);
        expect(s.river!.x).toBeGreaterThan(x0 + 10);
        await fingers(page, cdp, [{ x: D.x + 20, y: D.y - 20 }], 'touchMove');  // up-right: only the right counts
        await wait(page, 60);
        expect((await state(page)).touch.held).toEqual(['right']);
        await fingers(page, cdp, [], 'touchEnd');

        await fingers(page, cdp, [{ x: B.jump.x, y: B.jump.y }], 'touchStart');
        await page.waitForFunction(() => window.__game!.getState().river!.airborne);
        await fingers(page, cdp, [], 'touchEnd');

        const meows = (await state(page)).meow.count;
        await fingers(page, cdp, [{ x: B.meow.x, y: B.meow.y }], 'touchStart');
        await wait(page, 80);
        await fingers(page, cdp, [], 'touchEnd');
        expect((await state(page)).meow.count).toBe(meows + 1);

        await fingers(page, cdp, [{ x: B.claw.x, y: B.claw.y }], 'touchStart');  // where the claw button would be
        await wait(page, 80);
        expect((await state(page)).touch.held).toEqual([]);
        await fingers(page, cdp, [], 'touchEnd');
    });
});

test.describe('on a phone, on the bear\'s run (M13 step 2)', () => {
    test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });

    test('the cross moves the cat sideways, the jump button jumps, the meow button meows (2026-12-18); no claws, no up and down', async ({ page }) => {
        const cdp = await page.context().newCDPSession(page);
        await page.goto('/?play=bear');
        await page.waitForFunction(() => window.__game?.getState().chase != null && window.__game!.getState().hud !== null);
        await wait(page, 200);
        let s = await state(page);
        expect(s.touch).toMatchObject({ visible: true, mode: 'run', held: [] });
        expect(s.hud!.meowShown).toBe(true);
        await fingers(page, cdp, [{ x: D.x - 28, y: D.y }], 'touchStart');
        await wait(page, 400);
        s = await state(page);
        expect(s.touch.held).toEqual(['left']);
        expect(s.chase!.x).toBeLessThan(-10);
        await fingers(page, cdp, [{ x: D.x - 20, y: D.y + 20 }], 'touchMove');  // down-left: only the left counts
        await wait(page, 60);
        expect((await state(page)).touch.held).toEqual(['left']);
        await fingers(page, cdp, [], 'touchEnd');

        await fingers(page, cdp, [{ x: B.jump.x, y: B.jump.y }], 'touchStart');
        await page.waitForFunction(() => window.__game!.getState().chase!.airborne);
        await fingers(page, cdp, [], 'touchEnd');

        await fingers(page, cdp, [{ x: B.meow.x, y: B.meow.y }], 'touchStart');   // the bats on roots fly off from a meow
        await page.waitForFunction(() => window.__game!.getState().meow.count === 1);
        await fingers(page, cdp, [], 'touchEnd');
        await fingers(page, cdp, [{ x: B.claw.x, y: B.claw.y }], 'touchStart');   // where the claw button is elsewhere
        await wait(page, 80);
        expect((await state(page)).touch.held).toEqual([]);
        await fingers(page, cdp, [], 'touchEnd');
    });
});

test('on a computer (no touch screen) there are no touch buttons', async ({ page }) => {
    await page.goto('/?play');
    await page.waitForFunction(() => window.__game?.getState().player?.onGround === true);
    expect((await state(page)).touch.visible).toBe(false);
    // The layer of the buttons takes no clicks (the menus below it are clicked as before).
    expect(await page.evaluate(() => getComputedStyle(document.getElementById('touch-layer')!).pointerEvents)).toBe('none');
});

test.describe('on a phone, on the sled (M16 step 5)', () => {
    test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });

    test('the cross pushes and brakes, its down ducks and its up jumps; the jump button jumps, meow meows; no claws', async ({ page }) => {
        const cdp = await page.context().newCDPSession(page);
        await page.goto('/?play=sled');
        await page.waitForFunction(() => window.__game?.getState().sled?.onGround === true && window.__game!.getState().hud !== null);
        await page.evaluate(() => window.__game!.setSledThings([]));
        await wait(page, 200);
        let s = await state(page);
        expect(s.touch).toMatchObject({ visible: true, mode: 'sled', held: [] });
        expect(s.hud!.meowShown).toBe(true);
        // → pushes, ← brakes.
        await fingers(page, cdp, [{ x: D.x + 28, y: D.y }], 'touchStart');
        await wait(page, 400);
        s = await state(page);
        expect(s.touch.held).toEqual(['right']);
        expect(s.sled!.pushing).toBe(true);
        expect(s.sled!.speed).toBeGreaterThan(0);
        await fingers(page, cdp, [{ x: D.x - 28, y: D.y }], 'touchMove');
        await page.waitForFunction(() => window.__game!.getState().sled!.speed === 0);
        expect((await state(page)).sled!.log.brakes).toBe(1);
        // ↓ ducks.
        await fingers(page, cdp, [{ x: D.x, y: D.y + 28 }], 'touchMove');
        await wait(page, 80);
        s = await state(page);
        expect(s.touch.held).toEqual(['down']);
        expect(s.sled!.ducking).toBe(true);
        await fingers(page, cdp, [], 'touchEnd');
        // The cross's up jumps (nothing to climb here), as does the big button.
        await fingers(page, cdp, [{ x: D.x, y: D.y - 28 }], 'touchStart');
        await page.waitForFunction(() => window.__game!.getState().sled!.log.jumps === 1);
        expect((await state(page)).touch.held).toEqual(['jump']);
        await fingers(page, cdp, [], 'touchEnd');
        await page.waitForFunction(() => window.__game!.getState().sled!.onGround);
        await fingers(page, cdp, [{ x: B.jump.x, y: B.jump.y }], 'touchStart');
        await page.waitForFunction(() => window.__game!.getState().sled!.log.jumps === 2);
        await fingers(page, cdp, [], 'touchEnd');
        await page.waitForFunction(() => window.__game!.getState().sled!.onGround);

        const meows = (await state(page)).meow.count;
        await fingers(page, cdp, [{ x: B.meow.x, y: B.meow.y }], 'touchStart');
        await wait(page, 80);
        await fingers(page, cdp, [], 'touchEnd');
        expect((await state(page)).meow.count).toBe(meows + 1);

        await fingers(page, cdp, [{ x: B.claw.x, y: B.claw.y }], 'touchStart');  // where the claw button would be
        await wait(page, 80);
        expect((await state(page)).touch.held).toEqual([]);
        await fingers(page, cdp, [], 'touchEnd');
        await page.evaluate(() => window.__game!.press(['claw'], 80));        // the key does nothing on the sled either
        await wait(page, 100);
        expect((await state(page)).claw.count).toBe(0);
        await page.screenshot({ path: test.info().outputPath('sled-touch.png') });
    });
});

// M19 step 2: the buttons by the screen's corners, sized in CSS px. On the phones of the M19 screenshots.
for (const [name, width, height] of [['iPhone SE', 667, 375], ['Galaxy S24', 780, 360], ['iPhone 15', 852, 393]] as const) {
    test.describe(`on a ${name} (${width} × ${height})`, () => {
        test.use({ viewport: { width, height }, hasTouch: true, isMobile: true });

        test('the cross by the bottom-left corner, the jump by the bottom-right one; run, jump and meow at once (M19 step 2)', async ({ page }) => {
            const cdp = await page.context().newCDPSession(page);
            await page.goto('/?play');
            await page.waitForFunction(() => window.__game?.getState().player?.onGround === true && window.__game!.getState().touch.layout !== null);
            await wait(page, 300);
            const s = await state(page), L = s.touch.layout!, css = s.touch.layoutCss!;
            expectLayout(L, touchLayout(TOUCH.SPEC, fitScreen(width, height, GAME.WIDTH, GAME.HEIGHT)));
            expect(css.dpad.x - css.dpad.r).toBeCloseTo(TOUCH.SPEC.edge.side);
            expect(css.dpad.y + css.dpad.r).toBeCloseTo(height - TOUCH.SPEC.edge.bottom);
            expect(css.buttons.jump.x + css.buttons.jump.r).toBeCloseTo(width - TOUCH.SPEC.edge.side);
            expect(css.buttons.meow.r * 2).toBeGreaterThanOrEqual(48);
            // Level 1's start: the cat stands clear of the cross on a phone wider than 16:9 (the cross is in the black bar).
            // The cat's picture on the screen (32 × 22, its feet at spriteY), the point of it nearest the cross.
            const cam = s.camera!, cat = { x: s.player!.spriteX - cam.scrollX, bottom: s.player!.spriteY - cam.scrollY };
            const near = { x: Math.max(cat.x - 16, Math.min(L.dpad.x, cat.x + 16)), y: Math.max(cat.bottom - 22, Math.min(L.dpad.y, cat.bottom)) };
            const clear = Math.hypot(near.x - L.dpad.x, near.y - L.dpad.y) > L.dpad.r;
            if (width / height > 16 / 9 + 0.1) expect(clear).toBe(true);
            // Three thumbs' worth: run right, then jump and meow while running.
            const right = { x: L.dpad.x + L.dpad.r * 0.7, y: L.dpad.y };
            await fingers(page, cdp, [right], 'touchStart');
            await wait(page, 300);
            await fingers(page, cdp, [right, { x: L.buttons.jump.x, y: L.buttons.jump.y }, { x: L.buttons.meow.x, y: L.buttons.meow.y }], 'touchStart');
            await wait(page, 60);
            expect((await state(page)).touch.held).toEqual(['jump', 'meow', 'right']);
            await fingers(page, cdp, [], 'touchEnd');
            await wait(page, 100);
            expect((await state(page)).touch.held).toEqual([]);
        });
    });
}
