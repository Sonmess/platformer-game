import { test, expect, type CDPSession, type Page } from '@playwright/test';
import { GAME, TITLE } from '../../src/config/constants';
import { SETTINGS_ROWS } from '../../src/core/menu';

// The Settings list scrolls (M19, 2026-12-21): rows TITLE.SETTINGS.STEP apart, SHOWN at a time; a phone has more (the
// buttons' look, the vibration), so the rest scroll as the Badges screen's: the arrows, a swipe, the wheel, the keys.

const state = (page: Page) => page.evaluate(() => window.__game!.getState());
const wait = (page: Page, ms: number) => page.evaluate(m => window.__game!.wait(m), ms);
const S = TITLE.SETTINGS;

async function toGame (page: Page, x: number, y: number)
{
    const r = await page.evaluate(() => { const b = document.querySelector('canvas')!.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; });
    return { x: r.x + x * r.w / GAME.WIDTH, y: r.y + y * r.h / GAME.HEIGHT };
}

async function tap (page: Page, name: string)
{
    await page.waitForFunction(n => !!window.__game!.getState().taps.Title?.[n], name);
    const at = (await state(page)).taps.Title[name];
    const p = await toGame(page, at.x, at.y);
    await page.touchscreen.tap(p.x, p.y);
    await wait(page, 80);
}

/** A finger dragged from (x, y0) to (x, y1), game px, in steps. */
async function swipe (page: Page, cdp: CDPSession, x: number, y0: number, y1: number)
{
    const steps = 8;
    for (let i = 0; i <= steps; i++) {
        const p = await toGame(page, x, y0 + (y1 - y0) * i / steps);
        await cdp.send('Input.dispatchTouchEvent', { type: i === 0 ? 'touchStart' : 'touchMove', touchPoints: [{ x: p.x, y: p.y, id: 1 }] });
        await wait(page, 30);
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await wait(page, 80);
}

async function openSettings (page: Page)
{
    await page.goto('/');
    await page.waitForFunction(() => window.__game?.getState().scene === 'Title');
    await wait(page, TITLE.INPUT_DELAY_MS);
    await page.evaluate(() => window.__game!.press(['down'], 60));
    await page.evaluate(() => window.__game!.press(['down'], 60));
    await page.evaluate(() => window.__game!.press(['confirm'], 60));
    await page.waitForFunction(() => window.__game!.getState().title?.menu.screen === 'settings');
    await wait(page, 100);
}

test.describe('on a phone (more rows than fit)', () => {
    test.use({ viewport: { width: 780, height: 360 }, hasTouch: true, isMobile: true });

    test('SHOWN rows in view STEP apart; the arrow, a swipe and the keys scroll; a swipe does not change a row', async ({ page }) => {
        const cdp = await page.context().newCDPSession(page);
        await openSettings(page);
        let s = await state(page);
        expect(s.title!.settings.top).toBe(0);
        const rows = (taps: Record<string, { x: number; y: number }>) => SETTINGS_ROWS.filter(r => taps[`settings-${r}`]);
        const inView = rows(s.taps.Title);
        expect(inView.length).toBe(S.SHOWN);
        expect(inView[0]).toBe('music');
        expect(inView).not.toContain('back');
        const ys = inView.map(r => s.taps.Title[`settings-${r}`].y);
        for (let i = 1; i < ys.length; i++) expect(Math.abs(ys[i] - ys[i - 1] - S.STEP)).toBeLessThanOrEqual(1);
        expect(s.taps.Title['settings-up']).toBeUndefined();
        expect(s.taps.Title['settings-down']).toBeTruthy();

        await tap(page, 'settings-down');                                   // the arrow: a row
        s = await state(page);
        expect(s.title!.settings.top).toBe(1);
        expect(s.taps.Title['settings-up']).toBeTruthy();

        const before = s.settings;
        const x = (await state(page)).taps.Title['settings-language'].x;   // a swipe up over the rows, from a value's row
        await swipe(page, cdp, x, S.FIRST_Y + 6 * S.STEP, S.FIRST_Y + 2 * S.STEP);
        s = await state(page);
        const maxTop = SETTINGS_ROWS.length - S.SHOWN;
        expect(s.title!.settings.top).toBe(maxTop);
        expect(s.settings).toEqual(before);                                 // lifting the finger was not a tap
        expect(rows(s.taps.Title)).toContain('back');
        expect(s.taps.Title['settings-down']).toBeUndefined();

        await swipe(page, cdp, x, S.FIRST_Y + 2 * S.STEP, S.FIRST_Y + 6 * S.STEP);     // and back down
        expect((await state(page)).title!.settings.top).toBe(0);

        // The swipe kept the chosen row in view (pushed it up the list); the keys: up to the first row, then round to "back".
        expect(SETTINGS_ROWS.indexOf((await state(page)).title!.settings.row as typeof SETTINGS_ROWS[number])).toBeLessThan(S.SHOWN);
        while ((await state(page)).title!.settings.row !== 'music') {
            await page.evaluate(() => window.__game!.press(['up'], 60));
            await wait(page, 60);
        }
        await page.evaluate(() => window.__game!.press(['up'], 60));
        await wait(page, 60);
        s = await state(page);
        expect(s.title!.settings).toMatchObject({ row: 'back', top: maxTop });
    });

    test('"really clear the progress?" stands in for the list while it is asked', async ({ page }) => {
        await openSettings(page);
        await page.evaluate(() => window.__game!.press(['up'], 60));
        await page.evaluate(() => window.__game!.press(['up'], 60));
        await wait(page, 60);
        await tap(page, 'settings-clear');
        const s = await state(page);
        expect(s.title!.settings.asking).toBe(true);
        expect(s.taps.Title.yes).toBeTruthy();
        expect(Object.keys(s.taps.Title).filter(n => n.startsWith('settings-'))).toEqual([]);
    });
});

test('on a computer all the rows fit: no arrows, nothing scrolls', async ({ page }) => {
    await openSettings(page);
    const s = await state(page);
    expect(s.taps.Title['settings-back']).toBeTruthy();
    expect(s.taps.Title['settings-down']).toBeUndefined();
    await page.evaluate(() => window.__game!.press(['up'], 60));
    await wait(page, 60);
    expect((await state(page)).title!.settings).toMatchObject({ row: 'back', top: 0 });
});
