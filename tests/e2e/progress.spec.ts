import { test, expect, type Page } from '@playwright/test';
import { LEVELS, PROGRESS, RESULTS, TITLE, levelOf } from '../../src/config/constants';
import { landmarks } from './landmarks';
import { skipStory } from './flow';

// Saved progress (M4 step 3): finishing a level unlocks the next one in localStorage; the title screen starts the
// highest unlocked level and the arrows choose among the unlocked ones. Every test gets a fresh browser context,
// so the storage starts empty.

const state = (page: Page) => page.evaluate(() => window.__game!.getState());
const wait = (page: Page, ms: number) => page.evaluate(m => window.__game!.wait(m), ms);
const onTitle = async (page: Page) => {
    await page.waitForFunction(() => window.__game?.getState().scene === 'Title');
    await wait(page, TITLE.INPUT_DELAY_MS);
};
/** In the level, the cat standing (a story scene on the way in is skipped, M12). */
const playing = async (page: Page) => {
    await skipStory(page);
    await page.waitForFunction(() => {
        const s = window.__game?.getState();
        return s?.scene === 'Game' && s.hud !== null && s.player?.onGround === true;
    });
};
const finishLevel1 = async (page: Page) => {
    await page.goto('/?play');
    await playing(page);
    const { GOAL } = landmarks(1);
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [GOAL.x, GOAL.y]);
    await page.waitForFunction(() => window.__game!.getState().scene === 'LevelComplete');
};

test('with nothing saved the title offers level 1 only; an arrow cannot pick a locked level', async ({ page }) => {
    await page.goto('/');
    await onTitle(page);
    expect((await state(page)).title).toMatchObject({ unlocked: 1, selected: 1 });
    await page.keyboard.press('ArrowRight');
    await wait(page, 100);
    expect((await state(page)).title!.selected).toBe(1);
    await page.keyboard.press('Enter');
    await playing(page);
    expect((await state(page)).levelNumber).toBe(1);
});

test('finishing level 1 unlocks level 2: after a reload the title continues there, and the arrows go back to 1', async ({ page }) => {
    await finishLevel1(page);
    expect(await page.evaluate(k => localStorage.getItem(k), PROGRESS.STORAGE_KEY)).toBe('2');

    await page.goto('/');
    await onTitle(page);
    expect((await state(page)).title).toMatchObject({ unlocked: 2, selected: 2 });
    await page.keyboard.press('Enter');
    await playing(page);
    expect((await state(page)).levelNumber).toBe(2);

    await page.goto('/');
    await onTitle(page);
    await page.keyboard.press('ArrowLeft');
    await wait(page, 100);
    expect((await state(page)).title!.selected).toBe(1);
    await page.keyboard.press('ArrowLeft');                               // already the first
    await wait(page, 100);
    expect((await state(page)).title!.selected).toBe(1);
    await page.keyboard.press('Enter');
    await playing(page);
    expect((await state(page)).levelNumber).toBe(1);
});

test('replaying level 1 keeps level 2 unlocked', async ({ page }) => {
    await finishLevel1(page);
    await wait(page, RESULTS.INPUT_DELAY_MS);
    await page.evaluate(() => window.__game!.press(['replay'], 100));
    await playing(page);
    expect(await page.evaluate(k => localStorage.getItem(k), PROGRESS.STORAGE_KEY)).toBe('2');
});

test('a garbled saved value is read safely', async ({ page }) => {
    await page.addInitScript(k => localStorage.setItem(k, 'nonsense'), PROGRESS.STORAGE_KEY);
    await page.goto('/');
    await onTitle(page);
    expect((await state(page)).title).toMatchObject({ unlocked: 1, selected: 1 });

    await page.addInitScript(k => localStorage.setItem(k, '99'), PROGRESS.STORAGE_KEY);
    await page.goto('/');
    await onTitle(page);
    expect((await state(page)).title!.unlocked).toBe(LEVELS.length);
});

test('with storage blocked the game starts at level 1 and finishing a level causes no errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error' && !m.text().includes('GL Driver')) errors.push(m.text()); });
    await page.addInitScript(() => {
        Object.defineProperty(window, 'localStorage', { get () { throw new Error('storage blocked'); } });
    });
    await page.goto('/');
    await onTitle(page);
    expect((await state(page)).title).toMatchObject({ unlocked: 1, selected: 1 });

    await finishLevel1(page);
    await page.goto('/');
    await onTitle(page);
    expect((await state(page)).title!.unlocked).toBe(1);
    expect(errors).toEqual([]);
});

test('M14: a save from the six levels that had reached the river keeps the river (now level 6), and the night before it', async ({ page }) => {
    // Saved between M13 and M14: level 5 was the river, the level list's version 2.
    await page.addInitScript(([k, o]) => {
        if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, '5'); localStorage.setItem(o, '2'); sessionStorage.setItem('seeded', '1'); }
    }, [PROGRESS.STORAGE_KEY, PROGRESS.ORDER_KEY]);
    await page.goto('/');
    await onTitle(page);
    expect((await state(page)).title).toMatchObject({ unlocked: levelOf('river'), selected: levelOf('river') });
    expect(await page.evaluate(([k, o]) => [localStorage.getItem(k), localStorage.getItem(o)], [PROGRESS.STORAGE_KEY, PROGRESS.ORDER_KEY]))
        .toEqual([String(levelOf('river')), String(PROGRESS.INSERTED.at(-1)!.version)]);
    await page.keyboard.press('ArrowLeft');
    await wait(page, 100);
    expect((await state(page)).title!.selected).toBe(levelOf('night'));
    await page.reload();                                                    // a second visit moves nothing again
    await onTitle(page);
    expect((await state(page)).title!.unlocked).toBe(levelOf('river'));
});

test('M15: a save from the seven levels that had reached the dawn keeps the dawn (now level 9), the levels put in before it unlocked', async ({ page }) => {
    // Saved between M14 and M15: level 7 was the dawn, the level list's version 3.
    await page.addInitScript(([k, o]) => {
        if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, '7'); localStorage.setItem(o, '3'); sessionStorage.setItem('seeded', '1'); }
    }, [PROGRESS.STORAGE_KEY, PROGRESS.ORDER_KEY]);
    await page.goto('/');
    await onTitle(page);
    expect((await state(page)).title).toMatchObject({ unlocked: levelOf('dawn'), selected: levelOf('dawn') });
    expect(await page.evaluate(([k, o]) => [localStorage.getItem(k), localStorage.getItem(o)], [PROGRESS.STORAGE_KEY, PROGRESS.ORDER_KEY]))
        .toEqual([String(levelOf('dawn')), String(PROGRESS.INSERTED.at(-1)!.version)]);
    await page.keyboard.press('ArrowLeft');
    await wait(page, 100);
    expect((await state(page)).title!.selected).toBe(levelOf('sled'));
    await page.keyboard.press('ArrowLeft');
    await wait(page, 100);
    expect((await state(page)).title!.selected).toBe(levelOf('hill'));
    await page.reload();
    await onTitle(page);
    expect((await state(page)).title!.unlocked).toBe(levelOf('dawn'));
});

test('M16: a save from the eight levels that had reached the dawn keeps the dawn (now level 9), and the sled ride before it', async ({ page }) => {
    // Saved between M15 and M16: level 8 was the dawn, the level list's version 4.
    await page.addInitScript(([k, o]) => {
        if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, '8'); localStorage.setItem(o, '4'); sessionStorage.setItem('seeded', '1'); }
    }, [PROGRESS.STORAGE_KEY, PROGRESS.ORDER_KEY]);
    await page.goto('/');
    await onTitle(page);
    expect((await state(page)).title).toMatchObject({ unlocked: levelOf('dawn'), selected: levelOf('dawn') });
    expect(await page.evaluate(([k, o]) => [localStorage.getItem(k), localStorage.getItem(o)], [PROGRESS.STORAGE_KEY, PROGRESS.ORDER_KEY]))
        .toEqual([String(levelOf('dawn')), '5']);
    await page.keyboard.press('ArrowLeft');
    await wait(page, 100);
    expect((await state(page)).title!.selected).toBe(levelOf('sled'));
    await page.reload();
    await onTitle(page);
    expect((await state(page)).title!.unlocked).toBe(levelOf('dawn'));
});
