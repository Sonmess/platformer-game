import { test, expect, type Page } from '@playwright/test';
import { GAME, ORIENTATION, SETTINGS, TITLE } from '../../src/config/constants';

// Sideways only, full screen, and the touch controls switch (M9 step 4).

const state = (page: Page) => page.evaluate(() => window.__game!.getState());
const wait = (page: Page, ms: number) => page.evaluate(m => window.__game!.wait(m), ms);
const overlayShown = (page: Page) => page.evaluate(id => getComputedStyle(document.getElementById(id)!).display !== 'none', ORIENTATION.ELEMENT_ID);

async function tapAt (page: Page, x: number, y: number)
{
    const r = await page.evaluate(() => { const b = document.querySelector('canvas')!.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; });
    await page.touchscreen.tap(r.x + x * r.w / GAME.WIDTH, r.y + y * r.h / GAME.HEIGHT);
    await wait(page, 80);
}

test.describe('on a phone', () => {
    test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });

    test('held upright it asks to turn the phone and the level pauses; turned back, the pause screen waits for a tap', async ({ page }) => {
        await page.goto('/?play');
        await page.waitForFunction(() => window.__game?.getState().player?.onGround === true);
        expect(await overlayShown(page)).toBe(false);
        expect((await state(page)).orientation.portrait).toBe(false);

        await page.setViewportSize({ width: 390, height: 844 });
        await page.waitForFunction(() => window.__game!.getState().orientation.portrait);
        expect(await overlayShown(page)).toBe(true);
        expect(await page.evaluate(id => document.getElementById(id)!.textContent, ORIENTATION.ELEMENT_ID)).toContain(ORIENTATION.TEXT);
        await page.waitForFunction(() => window.__game!.getState().paused);

        await page.setViewportSize({ width: 844, height: 390 });
        await page.waitForFunction(() => !window.__game!.getState().orientation.portrait);
        expect(await overlayShown(page)).toBe(false);
        expect((await state(page)).paused).toBe(true);                          // it stays paused until the player goes on
        const at = (await state(page)).taps.Pause.resume;
        await tapAt(page, at.x, at.y);
        await page.waitForFunction(() => !window.__game!.getState().paused);
    });

    test('upright on the title: the overlay, but nothing to pause; the first tap asks for full screen', async ({ page }) => {
        await page.goto('/');
        await page.waitForFunction(() => window.__game?.getState().scene === 'Title');
        await wait(page, TITLE.INPUT_DELAY_MS);
        await tapAt(page, GAME.WIDTH / 2, GAME.HEIGHT - 40);                    // somewhere with nothing to tap
        expect((await state(page)).orientation.fullscreenRequests).toBeGreaterThanOrEqual(1);
        expect((await state(page)).scene).toBe('Title');
        await page.evaluate(() => document.fullscreenElement ? document.exitFullscreen() : undefined);
        await wait(page, 200);

        await page.setViewportSize({ width: 390, height: 844 });
        await page.waitForFunction(() => window.__game!.getState().orientation.portrait);
        expect((await state(page)).scene).toBe('Title');
    });

    test('touch controls set to "never": no buttons in the level, key hints, and no overlay upright', async ({ page }) => {
        await page.goto('/');
        await page.evaluate(([k, v]) => localStorage.setItem(k, v), [SETTINGS.STORAGE_KEY, JSON.stringify({ ...SETTINGS.DEFAULTS, touch: 'never' })]);
        await page.goto('/?play');
        await page.waitForFunction(() => window.__game?.getState().player?.onGround === true);
        expect((await state(page)).touch.visible).toBe(false);
        await page.setViewportSize({ width: 390, height: 844 });
        await wait(page, 200);
        expect((await state(page)).orientation.portrait).toBe(false);
        expect(await overlayShown(page)).toBe(false);
    });
});

test('on a computer: the Settings switch steps auto → always → never; "always" shows the touch buttons', async ({ page }) => {
    await page.goto('/');
    await page.waitForFunction(() => window.__game?.getState().scene === 'Title');
    await wait(page, TITLE.INPUT_DELAY_MS);
    const key = async (k: string) => { await page.keyboard.press(k); await wait(page, 60); };
    await key('ArrowUp');
    await key('ArrowUp');
    await key('ArrowUp');                                                          // About is the last item (2026-12-18), Badges before it (M18)
    await key('Enter');                                                            // Settings
    await key('ArrowDown');
    await key('ArrowDown');                                                        // the touch controls row
    expect((await state(page)).title!.settings.row).toBe('touch');
    expect((await state(page)).settings.touch).toBe('auto');
    await key('ArrowRight');
    await page.waitForFunction(() => window.__game!.getState().settings.touch === 'always');
    await wait(page, TITLE.INPUT_DELAY_MS + 100);                                  // the title is drawn again, still on this row
    let s = await state(page);
    expect(s.title!.menu.screen).toBe('settings');
    expect(s.title!.settings.row).toBe('touch');
    expect(s.title!.screenLines).toContain(TITLE.TEXT.touchMode('always'));
    expect(s.title!.screenLines).toContain(TITLE.TEXT.SETTINGS_HINT_TOUCH);     // the hints now speak of tapping

    await page.goto('/?play');
    await page.waitForFunction(() => window.__game?.getState().player?.onGround === true);
    s = await state(page);
    expect(s.settings.touch).toBe('always');
    expect(s.touch.visible).toBe(true);
});
