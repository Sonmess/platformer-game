import { test, expect, type Page } from '@playwright/test';
import { AUDIO, GAME, PAUSE, SETTINGS, TITLE, TOUCH, levelOf } from '../../src/config/constants';
import { PAUSE_SETTINGS_ROWS } from '../../src/core/menu';
import { skipStory } from './flow';

// The pause menu (2026-12-12): Pokračovať · Ovládanie · Nastavenia · Úvodná obrazovka. Up/down + Enter, Esc/P resume
// (and go back from a screen), Q leaves; Settings = music, sounds, touch controls (the title's panel, applied at once and
// saved); Controls = the keys of the kind of level paused. On a phone every item is a button.

const state = (page: Page) => page.evaluate(() => window.__game!.getState());
const wait = (page: Page, ms: number) => page.evaluate(m => window.__game!.wait(m), ms);
/** A real key press, then a moment (input is sampled per frame; the order matters). */
const key = async (page: Page, k: string) => { await page.keyboard.press(k); await wait(page, 60); };
const T = { pause: PAUSE.TEXT, title: TITLE.TEXT };

async function openPause (page: Page)
{
    await key(page, 'Escape');
    await page.waitForFunction(() => window.__game!.getState().pause?.screen === 'menu');
}

/** From the pause menu (on Resume) down to `item` and Enter. */
async function openItem (page: Page, steps: number)
{
    for (let i = 0; i < steps; i++) await key(page, 'ArrowDown');
    await key(page, 'Enter');
}

test.describe('in a platform level', () => {
    test.beforeEach(async ({ page }) => {
        await page.goto('/?play');
        await page.waitForFunction(() => window.__game?.getState().player?.onGround === true && !window.__game!.getState().music.waiting);
        await page.waitForFunction(() => !window.__game!.getState().music.fading);
    });

    test('the pause is a menu on Resume; up and down move (wrapping), Enter on Resume goes on', async ({ page }) => {
        await openPause(page);
        let s = await state(page);
        expect(s.pause).toMatchObject({ screen: 'menu', item: 'resume', kind: 'platform', screenLines: [] });
        expect(Object.keys(s.taps.Pause)).toEqual(['resume', 'controls', 'settings', 'quit']);     // a click works too
        await key(page, 'ArrowDown');
        expect((await state(page)).pause!.item).toBe('controls');
        await key(page, 'ArrowUp');
        await key(page, 'ArrowUp');
        s = await state(page);
        expect(s.pause!.item).toBe('quit');
        expect(s.sfx.filter(k => k === AUDIO.SFX.MENU_MOVE.key).length).toBeGreaterThanOrEqual(3);
        await key(page, 'ArrowDown');
        await key(page, 'Enter');
        await page.waitForFunction(() => !window.__game!.getState().paused);
        expect((await state(page)).scene).toBe('Game');
    });

    test('Settings: the volumes and the touch controls only; the music changes at once (still ducked) and is saved', async ({ page }) => {
        await openPause(page);
        await openItem(page, 2);
        let s = await state(page);
        expect(s.pause).toMatchObject({ screen: 'settings', item: 'settings', settingsRow: 'music' });
        expect(s.pause!.screenLines).toEqual(expect.arrayContaining([T.title.MUSIC_ROW, T.title.SFX_ROW, T.title.TOUCH_ROW, T.title.BACK_ROW, T.title.SETTINGS_HINT]));
        expect(s.pause!.screenLines).not.toContain(T.title.CLEAR_ROW);
        expect(s.pause!.screenLines).not.toContain(T.title.LANGUAGE_ROW);
        expect(s.music).toMatchObject({ ducked: true, volume: AUDIO.MUSIC.pausedVolume });

        for (let i = 0; i < 3; i++) await key(page, 'ArrowLeft');
        s = await state(page);
        expect(s.settings.music).toBe(SETTINGS.DEFAULTS.music - 3);
        expect(s.music.volume).toBeCloseTo(AUDIO.MUSIC.pausedVolume * s.settings.music / SETTINGS.STEPS, 5);
        expect(s.pause!.screenLines).toContain(`${Math.round(s.settings.music / SETTINGS.STEPS * 100)} %`);
        const saved = await page.evaluate(k => JSON.parse(localStorage.getItem(k) ?? 'null'), SETTINGS.STORAGE_KEY);
        expect(saved).toMatchObject({ music: SETTINGS.DEFAULTS.music - 3 });

        await key(page, 'ArrowDown');                                       // sounds
        await key(page, 'ArrowLeft');
        expect((await state(page)).settings.sfx).toBe(SETTINGS.DEFAULTS.sfx - 1);
        for (let i = 0; i < PAUSE_SETTINGS_ROWS.length; i++) await key(page, 'ArrowDown');
        expect((await state(page)).pause!.settingsRow).toBe('sfx');        // wrapped round the four rows

        await key(page, 'Escape');                                          // back to the menu, on Settings
        expect((await state(page)).pause).toMatchObject({ screen: 'menu', item: 'settings' });
        await key(page, 'Escape');                                          // and on
        await page.waitForFunction(() => !window.__game!.getState().paused);
        s = await state(page);
        expect(s.music).toMatchObject({ ducked: false });
        expect(s.music.volume).toBeCloseTo(AUDIO.MUSIC.volume * (SETTINGS.DEFAULTS.music - 3) / SETTINGS.STEPS, 5);
    });

    test('Controls lists a platform level\'s keys, not the boat\'s; Esc goes back, P too', async ({ page }) => {
        await openPause(page);
        await openItem(page, 1);
        let s = await state(page);
        expect(s.pause!.screen).toBe('controls');
        const texts = (rows: readonly { text?: string }[]) => rows.map(r => r.text).filter(Boolean);
        expect(s.pause!.screenLines).toEqual(expect.arrayContaining(texts(T.title.CONTROLS.filter(r => !r.boat))));
        expect(s.pause!.screenLines).not.toContain(T.title.CONTROLS.find(r => r.boat)!.text);
        await key(page, 'Escape');
        expect((await state(page)).pause).toMatchObject({ screen: 'menu', item: 'controls' });
        await key(page, 'Enter');
        await key(page, 'p');
        s = await state(page);
        expect(s.pause).toMatchObject({ screen: 'menu', item: 'controls' });
        expect(s.paused).toBe(true);
    });

    test('Q quits to the title from Settings too; Title screen in the menu does the same', async ({ page }) => {
        await openPause(page);
        await openItem(page, 2);
        await key(page, 'q');
        await page.waitForFunction(() => window.__game!.getState().scene === 'Title');
        expect((await state(page)).title!.menu.screen).toBe('menu');

        await wait(page, TITLE.INPUT_DELAY_MS);
        await key(page, 'Enter');
        await skipStory(page);
        await page.waitForFunction(() => window.__game!.getState().player?.onGround === true);
        await openPause(page);
        await key(page, 'ArrowUp');
        await key(page, 'Enter');
        await page.waitForFunction(() => window.__game!.getState().scene === 'Title');
        expect((await state(page)).paused).toBe(false);
    });

    test('switching the touch controls in the pause redraws it on that row, and the level shows the buttons after', async ({ page }) => {
        await openPause(page);
        await openItem(page, 2);
        await key(page, 'ArrowDown');
        await key(page, 'ArrowDown');
        await key(page, 'ArrowRight');                                      // automaticky → vždy
        await page.waitForFunction(() => window.__game!.getState().pause?.settingsRow === 'touch');
        let s = await state(page);
        expect(s.settings.touch).toBe('always');
        expect(s.pause).toMatchObject({ screen: 'settings', item: 'settings', settingsRow: 'touch' });
        expect(s.pause!.screenLines).toEqual(expect.arrayContaining([T.title.SETTINGS_HINT_TOUCH, T.title.BACK_TOUCH, T.title.touchMode('always')]));
        expect(s.music).toMatchObject({ ducked: true });
        expect(s.touch.visible).toBe(true);                                 // the pause button stays on

        await key(page, 'Escape');
        s = await state(page);
        expect(Object.keys(s.taps.Pause)).toEqual(expect.arrayContaining(['resume', 'controls', 'settings', 'quit']));
        await key(page, 'Escape');
        await page.waitForFunction(() => !window.__game!.getState().paused);
        await wait(page, 100);
        s = await state(page);
        expect(s.touch).toMatchObject({ visible: true, mode: 'level' });

        await openPause(page);                                              // and back to never: the buttons go
        await openItem(page, 2);
        await key(page, 'ArrowDown');
        await key(page, 'ArrowDown');
        await key(page, 'ArrowRight');
        await page.waitForFunction(() => window.__game!.getState().settings.touch === 'never');
        await page.waitForFunction(() => window.__game!.getState().pause?.settingsRow === 'touch');
        await key(page, 'Escape');
        await key(page, 'Escape');
        await page.waitForFunction(() => !window.__game!.getState().paused);
        await wait(page, 100);
        expect((await state(page)).touch.visible).toBe(false);
    });
});

test('on the boat, Controls lists steering, hopping and the meow', async ({ page }) => {
    await page.goto(`/?play=${levelOf('river')}`);
    await page.waitForFunction(() => window.__game?.getState().river != null && window.__game!.getState().hud !== null);
    await openPause(page);
    expect((await state(page)).pause!.kind).toBe('boat');
    await openItem(page, 1);
    const lines = (await state(page)).pause!.screenLines;
    for (const row of T.pause.CONTROLS_BOAT) expect(lines).toContain(row.text ?? row.label);
    expect(lines).toContain(T.title.CONTROLS.find(r => r.common)!.text);
    expect(lines).not.toContain(T.title.CONTROLS.find(r => r.icon === 'claw')!.text);
    await key(page, 'Escape');
    await key(page, 'Escape');
    await page.waitForFunction(() => !window.__game!.getState().paused);
    expect((await state(page)).scene).toBe('River');
});

test('in the bear\'s run, Controls lists sideways and jump, no meow', async ({ page }) => {
    await page.goto('/?play=bear');
    await page.waitForFunction(() => window.__game?.getState().chase != null && window.__game!.getState().hud !== null);
    await openPause(page);
    let s = await state(page);
    expect(s.paused).toBe(true);
    expect(s.pause!.kind).toBe('run');
    await openItem(page, 1);
    s = await state(page);
    for (const row of T.pause.CONTROLS_RUN) expect(s.pause!.screenLines).toContain(row.text ?? row.label);
    expect(s.pause!.screenLines).not.toContain(T.title.CONTROLS.find(r => r.icon === 'meow')!.text);
    await key(page, 'Escape');
    await key(page, 'Escape');
    await page.waitForFunction(() => !window.__game!.getState().paused);
    expect((await state(page)).scene).toBe('Chase');
});

test('on the sled (M16 step 5), Controls lists braking, jumping and ducking, no climbing or claws', async ({ page }) => {
    await page.goto('/?play=sled');
    await page.waitForFunction(() => window.__game?.getState().sled?.onGround === true && window.__game!.getState().hud !== null);
    await openPause(page);
    let s = await state(page);
    expect(s.pause!.kind).toBe('sled');
    await openItem(page, 1);
    s = await state(page);
    for (const row of T.pause.CONTROLS_SLED) expect(s.pause!.screenLines).toContain(row.text ?? row.label);
    expect(s.pause!.screenLines).not.toContain(T.title.CONTROLS.find(r => r.icon === 'claw')!.text);
    expect(s.pause!.screenLines).not.toContain(T.title.CONTROLS.find(r => r.icon === 'climb')!.text);
    await key(page, 'Escape');
    await key(page, 'Escape');
    await page.waitForFunction(() => !window.__game!.getState().paused);
    expect((await state(page)).scene).toBe('Game');
});

test.describe('on a phone', () => {
    test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });

    /** Taps a point given in game pixels. */
    async function tapAt (page: Page, x: number, y: number)
    {
        const r = await page.evaluate(() => { const b = document.querySelector('canvas')!.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; });
        await page.touchscreen.tap(r.x + x * r.w / GAME.WIDTH, r.y + y * r.h / GAME.HEIGHT);
        await wait(page, 80);
    }

    /** Taps the pause's target `name` (waits until it is shown). */
    async function tap (page: Page, name: string)
    {
        await page.waitForFunction(n => !!window.__game!.getState().taps.Pause?.[n], name);
        const at = (await state(page)).taps.Pause[name];
        await tapAt(page, at.x, at.y);
    }

    test('every item is a button: Settings by taps (a bar sets the volume), Controls of the touch controls, back, resume', async ({ page }) => {
        await page.goto('/?play');
        await page.waitForFunction(() => window.__game?.getState().player?.onGround === true && !window.__game!.getState().music.waiting);
        await page.waitForFunction(() => !window.__game!.getState().music.fading);
        const B = TOUCH.LAYOUT.buttons;
        await tapAt(page, B.pause.x, B.pause.y);
        await page.waitForFunction(() => window.__game!.getState().pause?.screen === 'menu');

        await tap(page, 'settings');
        await page.waitForFunction(() => window.__game!.getState().pause?.screen === 'settings');
        let s = await state(page);
        expect(s.pause!.screenLines).toContain(T.title.SETTINGS_HINT_TOUCH);
        const bar = s.taps.Pause['bar-music'];
        const S = TITLE.SETTINGS, C = S.CELL;
        await tapAt(page, S.BAR_X + 3.5 * (C.W + C.GAP), bar.y);           // the fourth cell
        s = await state(page);
        expect(s.settings.music).toBe(4);
        expect(s.pause!.settingsRow).toBe('music');
        expect(s.music.volume).toBeCloseTo(AUDIO.MUSIC.pausedVolume * 4 / SETTINGS.STEPS, 5);
        await tap(page, `back-${T.title.SETTINGS_ITEM}`);
        await page.waitForFunction(() => window.__game!.getState().pause?.screen === 'menu');

        await tap(page, 'controls');
        await page.waitForFunction(() => window.__game!.getState().pause?.screen === 'controls');
        s = await state(page);
        expect(s.pause!.screenLines).toContain(T.title.CONTROLS_TOUCH.find(r => r.icon === 'run')!.text);
        await tap(page, `back-${T.title.CONTROLS_ITEM}`);
        await page.waitForFunction(() => window.__game!.getState().pause?.screen === 'menu');

        await tap(page, 'resume');
        await page.waitForFunction(() => !window.__game!.getState().paused);
        expect((await state(page)).settings.music).toBe(4);
    });
});
