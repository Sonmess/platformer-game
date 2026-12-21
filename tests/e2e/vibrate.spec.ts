import { test, expect, type CDPSession, type Page } from '@playwright/test';
import { GAME, SETTINGS, TOUCH } from '../../src/config/constants';
import { TEXTS } from '../../src/config/texts';
import { fitScreen, touchLayout } from '../../src/core/touchLayout';

// The buzz of the touch buttons (M19 step 3): a short vibration when jump, meow, claw or pause is pressed, where the
// browser can vibrate (Android; never an iPhone). Settings has the switch ("vibrácie") only there. `navigator.vibrate` is
// replaced by a recorder: every call lands in `window.__buzz` (a headless browser has no motor anyway).
// Also the buttons' look (M19 step 4): a Settings row on every touch screen ("vzhľad tlačidiel", sklo / herný panel / obrys).

declare global { interface Window { __buzz: unknown[] } }

const state = (page: Page) => page.evaluate(() => window.__game!.getState());
const wait = (page: Page, ms: number) => page.evaluate(m => window.__game!.wait(m), ms);
const buzzes = (page: Page) => page.evaluate(() => window.__buzz.length);
const L = touchLayout(TOUCH.SPEC, fitScreen(844, 390, GAME.WIDTH, GAME.HEIGHT)), B = L.buttons, D = L.dpad;

/** Fingers on the screen in game px ([] lifts them all), as in touch.spec. */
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

/** Opens the pause's Settings by taps (the pause button buzzes too). */
async function pauseSettings (page: Page, cdp: CDPSession)
{
    await fingers(page, cdp, [B.pause], 'touchStart');
    await fingers(page, cdp, [], 'touchEnd');
    await page.waitForFunction(() => window.__game!.getState().pause?.screen === 'menu');
    await tapPause(page, 'settings');
    await page.waitForFunction(() => window.__game!.getState().pause?.screen === 'settings');
}

test.describe('on a phone that can vibrate', () => {
    test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
    let cdp: CDPSession;

    test.beforeEach(async ({ page }) => {
        await page.addInitScript(() => {
            window.__buzz = [];
            Object.defineProperty(Navigator.prototype, 'vibrate', { configurable: true, value: (pattern: unknown) => { window.__buzz.push(pattern); return true; } });
        });
        cdp = await page.context().newCDPSession(page);
        await page.goto('/?play');
        await page.waitForFunction(() => window.__game?.getState().player?.onGround === true && window.__game!.getState().touch.layout !== null);
        await wait(page, 300);
    });

    test('a button buzzes once when pressed (not while held), the cross never', async ({ page }) => {
        expect((await state(page)).settings.vibrate).toBe(true);           // on by default
        await fingers(page, cdp, [{ x: D.x + D.r * 0.7, y: D.y }], 'touchStart');          // the cross: no buzz
        await wait(page, 300);
        expect(await buzzes(page)).toBe(0);
        await fingers(page, cdp, [{ x: D.x + D.r * 0.7, y: D.y }, B.jump], 'touchStart');   // jump while running: one
        await wait(page, 300);
        expect(await page.evaluate(() => window.__buzz)).toEqual([TOUCH.VIBRATE_MS]);
        await fingers(page, cdp, [{ x: D.x + D.r * 0.7, y: D.y }, B.jump, B.meow], 'touchStart');   // and meow: another
        await wait(page, 100);
        expect(await buzzes(page)).toBe(2);
        await fingers(page, cdp, [], 'touchEnd');
        await wait(page, 100);
        await fingers(page, cdp, [B.claw], 'touchStart');                   // a new press: again
        await fingers(page, cdp, [], 'touchEnd');
        await wait(page, 100);
        expect(await buzzes(page)).toBe(3);
    });

    test('Settings has the switch under the touch controls; off, nothing buzzes; on again, it buzzes once as a sample', async ({ page }) => {
        await pauseSettings(page, cdp);
        const pauseBuzz = await buzzes(page);
        expect(pauseBuzz).toBe(1);                                          // the pause button
        const taps = (await state(page)).taps.Pause;
        expect(taps['settings-vibrate'].y).toBeGreaterThan(taps['settings-touch'].y);
        expect(taps['settings-vibrate'].y).toBeLessThan(taps['settings-language'].y);
        await tapPause(page, 'settings-vibrate');
        let s = await state(page);
        expect(s.settings.vibrate).toBe(false);
        expect(s.pause!.settingsRow).toBe('vibrate');
        expect(s.pause!.screenLines).toContain(`<  ${TEXTS.sk.title.VIBRATE.off}  >`);
        expect(await page.evaluate(k => JSON.parse(localStorage.getItem(k) ?? 'null'), SETTINGS.STORAGE_KEY)).toMatchObject({ vibrate: false });
        expect(await buzzes(page)).toBe(pauseBuzz);                         // switched off: no sample
        await tapPause(page, `back-${TEXTS.sk.title.SETTINGS_ITEM}`);
        await tapPause(page, 'resume');
        await page.waitForFunction(() => !window.__game!.getState().paused);
        await fingers(page, cdp, [B.jump], 'touchStart');
        await fingers(page, cdp, [], 'touchEnd');
        await wait(page, 100);
        expect(await buzzes(page)).toBe(pauseBuzz);                         // off: the jump does not buzz
        await pauseSettings(page, cdp);                                     // (the pause button neither)
        expect(await buzzes(page)).toBe(pauseBuzz);
        await tapPause(page, 'settings-vibrate');
        s = await state(page);
        expect(s.settings.vibrate).toBe(true);
        expect(await buzzes(page)).toBe(pauseBuzz + 1);                     // on again: a sample
    });
});

test.describe('the buttons\' look', () => {
    test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });

    test('a row under the touch controls steps sklo → herný panel → obrys, saved; the buttons are drawn anew at once', async ({ page }) => {
        const cdp = await page.context().newCDPSession(page);
        await page.goto('/?play');
        await page.waitForFunction(() => window.__game?.getState().player?.onGround === true && window.__game!.getState().touch.layout !== null);
        expect((await state(page)).touch.look).toBe('glass');
        await pauseSettings(page, cdp);
        const taps = (await state(page)).taps.Pause;
        expect(taps['settings-look'].y).toBeGreaterThan(taps['settings-touch'].y);
        expect(taps['settings-look'].y).toBeLessThan(taps['settings-language'].y);
        // The pause button's disc, beside its bars: white see-through in sklo, dark in herný panel, empty in obrys.
        const pixel = () => page.evaluate(() => {
            const layer = document.getElementById('touch-layer') as HTMLCanvasElement;
            const p = window.__game!.getState().touch.layoutCss!.buttons.pause, dpr = layer.width / layer.getBoundingClientRect().width;
            return [...layer.getContext('2d')!.getImageData(Math.round((p.x + p.r * 0.75) * dpr), Math.round(p.y * dpr), 1, 1).data];
        });
        const glass = await pixel();
        expect(glass[3]).toBeGreaterThan(0);
        expect(glass[0]).toBeGreaterThan(200);
        for (const [look, name] of [['panel', TEXTS.sk.title.LOOKS.panel], ['outline', TEXTS.sk.title.LOOKS.outline], ['glass', TEXTS.sk.title.LOOKS.glass]] as const) {
            await tapPause(page, 'look-value');
            const s = await state(page);
            expect(s.settings.touchLook).toBe(look);
            expect(s.touch.look).toBe(look);
            expect(s.pause!.screenLines).toContain(`<  ${name}  >`);
            expect(await page.evaluate(k => JSON.parse(localStorage.getItem(k) ?? 'null'), SETTINGS.STORAGE_KEY)).toMatchObject({ touchLook: look });
            const px = await pixel();
            if (look === 'panel') expect(px[0]).toBeLessThan(100);         // dark
            if (look === 'outline') expect(px[3]).toBe(0);                  // nothing inside the outline
        }
    });
});

test.describe('on a phone that cannot vibrate (an iPhone)', () => {
    test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });

    test('Settings has no vibration row', async ({ page }) => {
        await page.addInitScript(() => { delete (Navigator.prototype as { vibrate?: unknown }).vibrate; });
        const cdp = await page.context().newCDPSession(page);
        await page.goto('/?play');
        await page.waitForFunction(() => window.__game?.getState().player?.onGround === true && window.__game!.getState().touch.layout !== null);
        await pauseSettings(page, cdp);
        const taps = (await state(page)).taps.Pause;
        expect(taps['settings-touch']).toBeTruthy();
        expect(taps['settings-look']).toBeTruthy();                       // the look is for every touch screen
        expect(taps['settings-vibrate']).toBeUndefined();
    });
});

test('on a computer (Chrome has navigator.vibrate, but no touch screen) Settings has no vibration row, nor the buttons\' look', async ({ page }) => {
    await page.goto('/?play');
    await page.waitForFunction(() => window.__game?.getState().player?.onGround === true);
    await page.evaluate(() => window.__game!.press(['pause'], 80));
    await page.waitForFunction(() => window.__game!.getState().pause?.screen === 'menu');
    for (const k of ['down', 'down'] as const) await page.evaluate(key => window.__game!.press([key], 60), k);
    await page.evaluate(() => window.__game!.press(['confirm'], 60));
    await page.waitForFunction(() => window.__game!.getState().pause?.screen === 'settings');
    const taps = (await state(page)).taps.Pause;
    expect(taps['settings-touch']).toBeTruthy();
    expect(taps['settings-vibrate']).toBeUndefined();
    expect(taps['settings-look']).toBeUndefined();
});
