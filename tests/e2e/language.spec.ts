import { test, expect, type Page } from '@playwright/test';
import { ENDING, GAME, TITLE } from '../../src/config/constants';

// Every screen in both languages, on a computer and a phone (M10 step 3): no text sticks out of the screen, and on the
// title's Controls and Settings screens none sticks out of their panel. The texts are found through the test API, with
// their boxes in game px.

type Box = { scene: string; text: string; left: number; right: number; top: number; bottom: number };
const wait = (page: Page, ms: number) => page.evaluate(m => window.__game!.wait(m), ms);
const key = async (page: Page, k: string) => { await page.keyboard.press(k); await wait(page, 60); };
const PANEL = { left: (GAME.WIDTH - TITLE.SCREEN.WIDTH) / 2, right: (GAME.WIDTH + TITLE.SCREEN.WIDTH) / 2 };

/** The texts on screen now that stick out (of the screen, or of the title's panel when `panel`), as readable lines. */
async function sticking (page: Page, where: string, panel = false): Promise<string[]>
{
    await wait(page, 150);
    const boxes: Box[] = await page.evaluate(() => window.__game!.texts());
    expect(boxes.length, `${where}: some text on screen`).toBeGreaterThan(0);
    return boxes.filter(b => {
        const left = panel && b.scene === 'Title' ? PANEL.left : 0, right = panel && b.scene === 'Title' ? PANEL.right : GAME.WIDTH;
        return b.left < left - 0.5 || b.right > right + 0.5 || b.top < -0.5 || b.bottom > GAME.HEIGHT + 0.5;
    }).map(b => `${where}: "${b.text}" ${Math.round(b.left)}..${Math.round(b.right)} × ${Math.round(b.top)}..${Math.round(b.bottom)}`);
}

/** From the running level straight to another screen (as the level would go there). */
async function fromLevel (page: Page, scene: string)
{
    await page.goto('/?play');
    await page.waitForFunction(() => window.__game?.getState().player?.onGround === true);
    await page.evaluate(s => window.__game!.game.scene.getScene('Game')!.scene.start(s), scene);
    await page.waitForFunction(s => window.__game!.game.scene.isActive(s), scene);
    await wait(page, 700);
}

const DEVICES = {
    computer: { viewport: { width: 960, height: 540 } },
    phone: { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }
};

for (const [language, locale] of [['sk', 'sk-SK'], ['en', 'en-US']] as const) for (const [device, opts] of Object.entries(DEVICES)) {
    test.describe(`${language}, ${device}`, () => {
        test.use({ ...opts, locale });
        // A walk through every screen plus the credits' rise in game time: under the full suite's load it outlasts 30 s.
        test.setTimeout(90_000);

        test('every text fits: title, Controls, Settings and its question, the level, pause, results, game over, the ending and its credits', async ({ page }) => {
            const out: string[] = [];
            await page.goto('/');
            await page.waitForFunction(() => window.__game?.getState().scene === 'Title');
            expect((await page.evaluate(() => window.__game!.getState())).settings.language).toBe(language);
            await wait(page, TITLE.INPUT_DELAY_MS);
            out.push(...await sticking(page, 'title'));
            await key(page, 'ArrowDown');
            await key(page, 'Enter');
            out.push(...await sticking(page, 'controls', true));
            await key(page, 'Escape');
            await key(page, 'ArrowDown');
            await key(page, 'Enter');
            out.push(...await sticking(page, 'settings', true));
            for (let i = 0; i < 4; i++) await key(page, 'ArrowDown');
            await key(page, 'Enter');
            out.push(...await sticking(page, 'clear progress?', true));

            await page.goto('/?play');
            await page.waitForFunction(() => window.__game?.getState().player?.onGround === true);
            out.push(...await sticking(page, 'level'));
            await page.keyboard.press('Escape');
            await page.waitForFunction(() => window.__game!.getState().paused);
            out.push(...await sticking(page, 'pause'));

            await fromLevel(page, 'LevelComplete');
            out.push(...await sticking(page, 'results'));
            await fromLevel(page, 'GameOver');
            out.push(...await sticking(page, 'game over'));
            await fromLevel(page, 'Ending');
            out.push(...await sticking(page, 'ending'));
            await wait(page, ENDING.SUMMARY_MS + ENDING.CREDITS_RISE_MS);
            out.push(...await sticking(page, 'credits'));
            expect(out).toEqual([]);
        });
    });
}
