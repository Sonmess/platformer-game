import { test, expect, type Page } from '@playwright/test';
import { AUDIO, LEVELS, PLATFORM_LEVELS, PROGRESS, RESULTS, SETTINGS, TITLE } from '../../src/config/constants';
import { GOAL } from './landmarks';

const state = (page: Page) => page.evaluate(() => window.__game!.getState());
const wait = (page: Page, ms: number) => page.evaluate(m => window.__game!.wait(m), ms);
const waitForScene = (page: Page, scene: string) =>
    page.waitForFunction(s => window.__game?.getState().scene === s, scene);

async function waitForPlaying (page: Page)
{
    await page.waitForFunction(() => {
        const s = window.__game?.getState();
        return s?.scene === 'Game' && s.hud !== null && s.player?.onGround === true;
    });
}

test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await waitForScene(page, 'Title');
});

test('title screen drifts the forest, blinks the pointer at the chosen item and shows no HUD', async ({ page }) => {
    const first = (await state(page)).title!;
    let sawHidden = false, sawVisible = false;
    for (let i = 0; i < 6; i++) {
        await wait(page, TITLE.PROMPT_BLINK_MS / 2);
        const t = (await state(page)).title!;
        if (t.promptVisible) sawVisible = true; else sawHidden = true;
    }
    const s = await state(page);
    expect(s.title!.scrollX).toBeGreaterThan(first.scrollX);
    expect(sawVisible && sawHidden).toBe(true);
    expect(s.hud).toBeNull();
    expect(s.player).toBeNull();
});

test('jump does nothing on the title; confirm starts the level', async ({ page }) => {
    await wait(page, TITLE.INPUT_DELAY_MS);
    await page.evaluate(() => window.__game!.press(['jump'], 100));
    await wait(page, TITLE.FADE_MS * 2);
    expect((await state(page)).scene).toBe('Title');

    await page.keyboard.press('Enter');                     // a real key, not only the test API
    await waitForPlaying(page);
    const s = await state(page);
    expect(s.deaths).toBe(0);
    expect(s.coins).toBe(0);
});

test('Esc on the results goes back to the title, and the next run starts clean', async ({ page }) => {
    await wait(page, TITLE.INPUT_DELAY_MS);
    await page.evaluate(() => window.__game!.press(['confirm'], 100));
    await waitForPlaying(page);
    const firstRun = await state(page);

    for (let i = 0; i < 3; i++) {
        await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [GOAL.x, GOAL.y]);
        await waitForScene(page, 'LevelComplete');
        await wait(page, RESULTS.INPUT_DELAY_MS);
        await page.keyboard.press('Escape');
        await waitForScene(page, 'Title');

        await wait(page, TITLE.INPUT_DELAY_MS);
        await page.evaluate(() => window.__game!.press(['left'], 100));      // level 2 is unlocked now: choose level 1 again
        await page.evaluate(() => window.__game!.press(['confirm'], 100));
        await waitForPlaying(page);
        const s = await state(page);
        expect(s.levelNumber).toBe(1);
        expect(s.listeners, `run ${i + 2}`).toEqual(firstRun.listeners);
        expect(s.parallaxListeners).toBe(1);
        expect(s.deaths).toBe(0);
        expect(s.timeMs).toBeLessThan(firstRun.timeMs + 2000);
    }
});

// ── The menu (M8 step 1) ────────────────────────────────────────────────────────────────────

const menu = async (page: Page) => (await state(page)).title!.menu;
/** A real key press, then a moment for the menu to read it (one menu action per frame). */
const key = async (page: Page, k: string) => { await page.keyboard.press(k); await wait(page, 60); };

test('the menu starts on Play; up and down move through Play, Controls and Settings (wrapping), with a click', async ({ page }) => {
    await wait(page, TITLE.INPUT_DELAY_MS);
    expect(await menu(page)).toEqual({ screen: 'menu', item: 'play' });
    await key(page, 'ArrowDown');
    expect((await menu(page)).item).toBe('controls');
    expect((await state(page)).sfx).toContain('sfx-menu-move');
    await key(page, 'ArrowDown');
    expect((await menu(page)).item).toBe('settings');
    await key(page, 'ArrowDown');
    expect((await menu(page)).item).toBe('play');
    await key(page, 'ArrowUp');
    expect((await menu(page)).item).toBe('settings');
});

test('left and right choose the level only on the Play row', async ({ page }) => {
    await page.evaluate(() => localStorage.setItem('lost-cat:unlocked-level', '3'));
    await page.reload();
    await waitForScene(page, 'Title');
    await wait(page, TITLE.INPUT_DELAY_MS);
    expect((await state(page)).title!.selected).toBe(3);                    // continue where the player got to
    await key(page, 'ArrowLeft');
    expect((await state(page)).title!.selected).toBe(2);
    await key(page, 'ArrowDown');                                              // on Controls the arrows do not change it
    await key(page, 'ArrowRight');
    expect((await state(page)).title!.selected).toBe(2);
    await key(page, 'ArrowUp');
    await key(page, 'Enter');
    await waitForPlaying(page);
    expect((await state(page)).levelNumber).toBe(2);
});

test('Enter on Controls or Settings opens that screen; Esc goes back to the menu on the same item', async ({ page }) => {
    await wait(page, TITLE.INPUT_DELAY_MS);
    await key(page, 'ArrowDown');
    await key(page, 'Enter');
    expect(await menu(page)).toEqual({ screen: 'controls', item: 'controls' });
    expect((await state(page)).sfx).toContain('sfx-menu-select');
    await key(page, 'ArrowDown');                                              // nothing moves behind the screen
    expect(await menu(page)).toEqual({ screen: 'controls', item: 'controls' });
    await key(page, 'Escape');
    expect(await menu(page)).toEqual({ screen: 'menu', item: 'controls' });

    await key(page, 'ArrowDown');
    await key(page, 'Enter');
    expect(await menu(page)).toEqual({ screen: 'settings', item: 'settings' });
    await key(page, 'Escape');
    expect(await menu(page)).toEqual({ screen: 'menu', item: 'settings' });
    await key(page, 'Escape');                                                 // Esc in the main menu does nothing
    expect((await state(page)).scene).toBe('Title');
    expect(await menu(page)).toEqual({ screen: 'menu', item: 'settings' });
});

// ── Controls (M8 step 2) ────────────────────────────────────────────────────────────────────

test('the Controls screen lists the keys in groups (on the boat too) and the goal; Esc goes back', async ({ page }) => {
    await wait(page, TITLE.INPUT_DELAY_MS);
    await key(page, 'ArrowDown');
    await key(page, 'Enter');
    const lines = (await state(page)).title!.screenLines;
    expect(lines[0]).toBe(TITLE.TEXT.CONTROLS_ITEM);
    for (const group of ['pohyb', 'schopnosti', 'na lodičke:', 'ostatné:', 'cieľ:']) expect(lines).toContain(group);
    for (const row of TITLE.TEXT.CONTROLS) if (row.text) expect(lines).toContain(row.text);
    expect(lines).toContain(TITLE.TEXT.BACK);
    await key(page, 'Escape');
    expect(await menu(page)).toEqual({ screen: 'menu', item: 'controls' });
    expect((await state(page)).title!.screenLines).toEqual([]);
});

// ── Settings (M8 step 3) ────────────────────────────────────────────────────────────────────

/** From the main menu (on Play) into Settings. */
async function openSettings (page: Page)
{
    await wait(page, TITLE.INPUT_DELAY_MS);
    await key(page, 'ArrowUp');
    await key(page, 'Enter');
    expect((await state(page)).title!.menu.screen).toBe('settings');
}

test('Settings: left and right change the music and sound volume (heard at once), and they are kept after a reload', async ({ page }) => {
    await openSettings(page);
    let s = await state(page);
    expect(s.settings).toEqual(SETTINGS.DEFAULTS);
    expect(s.title!.settings).toEqual({ row: 'music', asking: false, yes: false });
    for (let i = 0; i < 4; i++) await key(page, 'ArrowLeft');
    s = await state(page);
    expect(s.settings.music).toBe(SETTINGS.DEFAULTS.music - 4);
    expect(s.music.volume).toBeCloseTo(AUDIO.TITLE_MUSIC.volume * s.settings.music / SETTINGS.STEPS, 5);
    expect(s.title!.screenLines).toContain(`${Math.round(s.settings.music / SETTINGS.STEPS * 100)} %`);
    await key(page, 'ArrowRight');                                             // and back up a step
    expect((await state(page)).settings.music).toBe(SETTINGS.DEFAULTS.music - 3);

    await key(page, 'ArrowDown');                                              // sounds: down to nothing, it stops at 0
    for (let i = 0; i < SETTINGS.STEPS + 2; i++) await key(page, 'ArrowLeft');
    expect((await state(page)).settings.sfx).toBe(0);
    await key(page, 'ArrowRight');
    expect((await state(page)).settings.sfx).toBe(1);

    await page.reload();
    await waitForScene(page, 'Title');
    s = await state(page);
    expect(s.settings).toEqual({ music: SETTINGS.DEFAULTS.music - 3, sfx: 1, touch: 'auto' });
    expect(s.music.volume).toBeCloseTo(AUDIO.TITLE_MUSIC.volume * s.settings.music / SETTINGS.STEPS, 5);
});

test('Settings: clearing the progress asks first; No keeps it, Yes clears the levels and the fish but not the volumes', async ({ page }) => {
    await page.evaluate(([lk, tk, sk]) => {
        localStorage.setItem(lk, '4');
        localStorage.setItem(tk, JSON.stringify(['level2:0']));
        localStorage.setItem(sk, JSON.stringify({ music: 5, sfx: 6 }));
    }, [PROGRESS.STORAGE_KEY, PROGRESS.TREASURES_KEY, SETTINGS.STORAGE_KEY] as const);
    await page.reload();
    await waitForScene(page, 'Title');
    await openSettings(page);
    for (let i = 0; i < 3; i++) await key(page, 'ArrowDown');                // music, sounds, touch controls, clear
    await key(page, 'Enter');
    let s = await state(page);
    expect(s.title!.settings).toEqual({ row: 'clear', asking: true, yes: false });
    expect(s.title!.screenLines).toContain(TITLE.TEXT.ASK);
    await key(page, 'Enter');                                                  // No: nothing happens
    s = await state(page);
    expect(s.title!.settings.asking).toBe(false);
    expect(s.title!.unlocked).toBe(4);

    await key(page, 'Enter');
    await key(page, 'ArrowLeft');                                              // Yes
    await key(page, 'Enter');
    s = await state(page);
    expect(s.title!.unlocked).toBe(1);
    expect(s.title!.selected).toBe(1);
    expect(s.treasures.saved).toEqual([]);
    expect(s.settings).toEqual({ music: 5, sfx: 6, touch: 'auto' });
    const stored = await page.evaluate(() => ({ ...localStorage }));
    expect(stored).toEqual({ [SETTINGS.STORAGE_KEY]: JSON.stringify({ music: 5, sfx: 6 }) });

    await key(page, 'Escape');                                                 // back in the menu: Play, level 1
    expect((await state(page)).title!.menu).toEqual({ screen: 'menu', item: 'settings' });
});

test('Settings: Back (or Esc) returns to the menu; Esc while it asks only takes the question back', async ({ page }) => {
    await openSettings(page);
    await key(page, 'ArrowUp');                                                // up from Music wraps to Back
    expect((await state(page)).title!.settings.row).toBe('back');
    await key(page, 'Enter');
    expect((await state(page)).title!.menu).toEqual({ screen: 'menu', item: 'settings' });
    await key(page, 'Enter');
    for (let i = 0; i < 3; i++) await key(page, 'ArrowDown');                // to clear the progress
    await key(page, 'Enter');
    await key(page, 'Escape');
    const s = await state(page);
    expect(s.title!.menu.screen).toBe('settings');
    expect(s.title!.settings.asking).toBe(false);
});

// ── The background (M8 step 4) ──────────────────────────────────────────────────────────────

test('the background goes through the platform levels in turn, fading from one into the next', async ({ page }) => {
    const order = PLATFORM_LEVELS.map(l => LEVELS.indexOf(l) + 1);
    let b = (await state(page)).title!.backdrop;
    expect(b).toEqual({ level: order[0], next: order[1], t: 0 });
    await wait(page, TITLE.BACKDROP.SHOW_MS - TITLE.BACKDROP.FADE_MS / 2);     // halfway through the first fade
    b = (await state(page)).title!.backdrop;
    expect(b.level).toBe(order[0]);
    expect(b.t).toBeGreaterThan(0.1);
    expect(b.t).toBeLessThan(0.9);
    await page.waitForFunction(l => window.__game!.getState().title?.backdrop.level === l, order[1]);
    b = (await state(page)).title!.backdrop;
    expect(b).toMatchObject({ level: order[1], next: order[2] });
    expect(order).not.toContain(LEVELS.findIndex(l => l.kind === 'river') + 1);   // the boat ride has another view
});
