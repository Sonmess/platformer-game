import { test, expect, type Page } from '@playwright/test';
import { GAME } from '../../src/config/constants';

// The game fits the part of the page that is on screen (src/systems/viewport.ts): on an iPhone held sideways, Firefox's bar
// lay over the page and the game, sized for the whole page, was cut off at the top and bottom. The browser reports what is
// on screen as the visual viewport; here the test plays that report (a bar over the top of the page), and the whole game
// must be on screen, letterboxed, at 16:9.

const wait = (page: Page, ms: number) => page.evaluate(m => window.__game!.wait(m), ms);

/** The canvas and the visible area, in CSS px of the page. */
const boxes = (page: Page) => page.evaluate(() => {
    const c = document.querySelector('canvas')!.getBoundingClientRect(), v = window.visualViewport!;
    return { canvas: { left: c.left, top: c.top, right: c.right, bottom: c.bottom, width: c.width, height: c.height },
        view: { left: v.offsetLeft, top: v.offsetTop, right: v.offsetLeft + v.width, bottom: v.offsetTop + v.height, width: v.width, height: v.height } };
});

function expectInside (b: Awaited<ReturnType<typeof boxes>>)
{
    const slack = 1;
    expect(b.canvas.left).toBeGreaterThanOrEqual(b.view.left - slack);
    expect(b.canvas.top).toBeGreaterThanOrEqual(b.view.top - slack);
    expect(b.canvas.right).toBeLessThanOrEqual(b.view.right + slack);
    expect(b.canvas.bottom).toBeLessThanOrEqual(b.view.bottom + slack);
    expect(b.canvas.width / b.canvas.height).toBeCloseTo(GAME.WIDTH / GAME.HEIGHT, 1);
    // It fills the visible area one way (width or height), letterboxed the other.
    expect(Math.max(b.canvas.width / b.view.width, b.canvas.height / b.view.height)).toBeGreaterThan(0.97);
}

test('on a computer the game fills the window as before', async ({ page }) => {
    await page.setViewportSize({ width: 960, height: 540 });
    await page.goto('/');
    await page.waitForFunction(() => window.__game?.getState().scene === 'Title');
    const b = await boxes(page);
    expect(b.canvas).toMatchObject({ left: 0, top: 0, width: 960, height: 540 });
    await page.setViewportSize({ width: 1000, height: 400 });
    await wait(page, 300);
    expectInside(await boxes(page));
});

test.describe('on a phone held sideways', () => {
    test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });

    test('a bar over the top of the page (as Firefox on an iPhone): the whole game is under it, then fills the page once it goes', async ({ page }) => {
        // The browser's report of what is on screen, played by the test: the layout is 844×390, a bar covers its top.
        await page.addInitScript(() => {
            const view = Object.assign(new EventTarget(), { width: 844, height: 390, offsetLeft: 0, offsetTop: 0, scale: 1 });
            Object.defineProperty(window, 'visualViewport', { get: () => view });
            (window as unknown as { __bar: (px: number) => void }).__bar = px => {
                view.offsetTop = px;
                view.height = 390 - px;
                view.dispatchEvent(new Event('resize'));
            };
        });
        await page.goto('/?play');
        await page.waitForFunction(() => window.__game?.getState().player?.onGround === true);
        expectInside(await boxes(page));
        expect((await boxes(page)).canvas.height).toBeCloseTo(390, 0);

        await page.evaluate(() => (window as unknown as { __bar: (px: number) => void }).__bar(60));
        await wait(page, 100);
        let b = await boxes(page);
        expect(b.view).toMatchObject({ top: 60, height: 330 });
        expectInside(b);
        expect(b.canvas.height).toBeCloseTo(330, 0);                // letterboxed: smaller, with bars at the sides
        expect(b.canvas.top).toBeCloseTo(60, 0);

        await page.evaluate(() => (window as unknown as { __bar: (px: number) => void }).__bar(0));
        await wait(page, 100);
        b = await boxes(page);
        expectInside(b);
        expect(b.canvas.height).toBeCloseTo(390, 0);
    });
});
