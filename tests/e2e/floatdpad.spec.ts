import { test, expect, type CDPSession, type Page } from '@playwright/test';
import { GAME, SETTINGS, TOUCH } from '../../src/config/constants';
import { fitScreen, touchLayout } from '../../src/core/touchLayout';

// The floating cross (M19 step 5b): with Settings' "kríž" on "plávajúci" the cross comes where a thumb lands on the
// left part of the screen (below the HUD, not on a button), steers by the slide from there, and its centre follows a
// thumb that slides far (so turning back is a short slide). With no thumb on it, it rests faintly where it was last
// used, and a thumb put back near it takes it as it is (after the S24 playtest, 2026-12-21). The buttons on the right
// work as ever. Fingers are Chrome's touch events (CDP), in game px, as in touch.spec.

const state = (page: Page) => page.evaluate(() => window.__game!.getState());
const wait = (page: Page, ms: number) => page.evaluate(m => window.__game!.wait(m), ms);
const L = touchLayout(TOUCH.SPEC, fitScreen(844, 390, GAME.WIDTH, GAME.HEIGHT)), B = L.buttons, D = L.dpad, F = L.float;
// A thumb's landing in the floating zone, far from the fixed cross.
const P = { x: F.maxX - 50, y: 190 };

async function fingers (page: Page, cdp: CDPSession, points: { x: number; y: number }[], type: 'touchStart' | 'touchMove' | 'touchEnd')
{
    const r = await page.evaluate(() => { const b = document.querySelector('canvas')!.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; });
    const touchPoints = points.map((p, i) => ({ x: r.x + p.x * r.w / GAME.WIDTH, y: r.y + p.y * r.h / GAME.HEIGHT, id: i + 1, radiusX: 4, radiusY: 4 }));
    await cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
}

/** A tap on what the Pause scene lists under `name` (test API `taps`). */
async function tapPause (page: Page, name: string)
{
    await page.waitForFunction(n => !!window.__game!.getState().taps.Pause?.[n], name);
    const at = (await state(page)).taps.Pause[name];
    const r = await page.evaluate(() => { const b = document.querySelector('canvas')!.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; });
    await page.touchscreen.tap(r.x + at.x * r.w / GAME.WIDTH, r.y + at.y * r.h / GAME.HEIGHT);
    await wait(page, 80);
}

test.describe('on a phone', () => {
    test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
    let cdp: CDPSession;

    const open = async (page: Page, dpad: 'fixed' | 'float') => {
        await page.addInitScript(([k, v]) => localStorage.setItem(k, JSON.stringify({ dpad: v })), [SETTINGS.STORAGE_KEY, dpad] as const);
        cdp = await page.context().newCDPSession(page);
        await page.goto('/?play');
        await page.waitForFunction(() => window.__game?.getState().player?.onGround === true && window.__game!.getState().touch.layout !== null);
        await wait(page, 300);
    };

    test('floating: the cross comes where the thumb lands, steers by the slide, follows a long slide', async ({ page }) => {
        await open(page, 'float');
        expect((await state(page)).settings.dpad).toBe('float');
        expect((await state(page)).touch.floatAt).toBeNull();                       // resting in the corner
        const x0 = (await state(page)).player!.x;
        await fingers(page, cdp, [P], 'touchStart');
        await wait(page, 150);
        let s = await state(page);
        expect(s.touch.held).toEqual([]);                                          // landed: no move yet
        expect(Math.abs(s.touch.floatAt!.x - P.x)).toBeLessThan(1);
        expect(Math.abs(s.touch.floatAt!.y - P.y)).toBeLessThan(1);
        await fingers(page, cdp, [{ x: P.x + 20, y: P.y - 6 }], 'touchMove');     // right, a little up: still only right
        await wait(page, 400);
        s = await state(page);
        expect(s.touch.held).toEqual(['right']);
        expect(s.player!.x).toBeGreaterThan(x0 + 20);
        // A long slide right: the centre follows; then a short slide back is already left.
        await fingers(page, cdp, [{ x: P.x + 80, y: P.y }], 'touchMove');
        await wait(page, 100);
        s = await state(page);
        expect(s.touch.floatAt!.x).toBeCloseTo(P.x + 80 - F.follow, 0);
        await fingers(page, cdp, [{ x: P.x + 80 - F.follow - F.dead - 4, y: P.y }], 'touchMove');   // just past the dead centre
        await wait(page, 300);
        s = await state(page);
        expect(s.touch.held).toEqual(['left']);
        expect(s.player!.vx).toBeLessThan(0);
        await fingers(page, cdp, [], 'touchEnd');
        await wait(page, 100);
        s = await state(page);
        expect(s.touch.held).toEqual([]);
        expect(s.touch.floatAt).toBeNull();
        // The thumb put back on the right side of where the cross rests: right at once, the cross where it was.
        const rest = { x: P.x + 80 - F.follow, y: P.y };
        await fingers(page, cdp, [{ x: rest.x + 22, y: rest.y }], 'touchStart');
        await page.waitForFunction(() => window.__game!.getState().touch.held.join() === 'right');
        s = await state(page);
        expect(s.touch.floatAt!.x).toBeCloseTo(rest.x, 0);
        await fingers(page, cdp, [], 'touchEnd');
    });

    test('floating: a twitch of the thumb near the centre does nothing (the dead centre, ~3.5 mm)', async ({ page }) => {
        await open(page, 'float');
        await fingers(page, cdp, [P], 'touchStart');
        for (const dx of [6, -6, 10, -10]) {
            await fingers(page, cdp, [{ x: P.x + dx, y: P.y + 2 }], 'touchMove');
            await wait(page, 60);
            expect((await state(page)).touch.held).toEqual([]);
        }
        expect(F.dead).toBeGreaterThan(10);
        await fingers(page, cdp, [], 'touchEnd');
    });

    test('floating: not from the HUD or the right side; the jump works beside it', async ({ page }) => {
        await open(page, 'float');
        for (const at of [{ x: P.x, y: F.minY - 20 }, { x: F.maxX + 40, y: 190 }]) {
            await fingers(page, cdp, [at], 'touchStart');
            await fingers(page, cdp, [{ x: at.x + 30, y: at.y }], 'touchMove');
            await wait(page, 150);
            const s = await state(page);
            expect(s.touch.floatAt).toBeNull();
            expect(s.touch.held).toEqual([]);
            await fingers(page, cdp, [], 'touchEnd');
        }
        await fingers(page, cdp, [P], 'touchStart');
        await fingers(page, cdp, [{ x: P.x + 20, y: P.y }, B.jump], 'touchMove');  // run with one thumb, jump with the other
        await page.waitForFunction(() => window.__game!.getState().touch.held.join() === 'jump,right');
        await fingers(page, cdp, [], 'touchEnd');
    });

    test('fixed (the default): a landing away from the cross does nothing', async ({ page }) => {
        await open(page, 'fixed');
        await fingers(page, cdp, [P], 'touchStart');
        await fingers(page, cdp, [{ x: P.x + 30, y: P.y }], 'touchMove');
        await wait(page, 150);
        let s = await state(page);
        expect(s.touch.held).toEqual([]);
        expect(s.touch.floatAt).toBeNull();
        await fingers(page, cdp, [], 'touchEnd');
        await fingers(page, cdp, [{ x: D.x + 28, y: D.y }], 'touchStart');
        await wait(page, 150);
        s = await state(page);
        expect(s.touch.held).toEqual(['right']);
        await fingers(page, cdp, [], 'touchEnd');
    });

    test('Settings: the "kríž" row switches it and keeps it', async ({ page }) => {
        await open(page, 'fixed');
        await fingers(page, cdp, [B.pause], 'touchStart');
        await fingers(page, cdp, [], 'touchEnd');
        await page.waitForFunction(() => window.__game!.getState().pause?.screen === 'menu');
        await tapPause(page, 'settings');
        await page.waitForFunction(() => window.__game!.getState().pause?.screen === 'settings');
        await tapPause(page, 'dpad-value');
        await page.waitForFunction(() => window.__game!.getState().settings.dpad === 'float');
        expect(await page.evaluate(k => JSON.parse(localStorage.getItem(k) ?? 'null'), SETTINGS.STORAGE_KEY)).toMatchObject({ dpad: 'float' });
        await tapPause(page, 'dpad-value');
        await page.waitForFunction(() => window.__game!.getState().settings.dpad === 'fixed');
    });
});

test('on a computer there is no "kríž" row', async ({ page }) => {
    await page.goto('/?play');
    await page.waitForFunction(() => window.__game?.getState().player?.onGround === true);
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => window.__game!.getState().pause?.screen === 'menu');
    expect((await state(page)).taps.Pause?.['dpad-value']).toBeUndefined();
});
