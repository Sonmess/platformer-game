import { test, expect, type Page } from '@playwright/test';
import { GAME, AUDIO, LEVELS, LIVES, PLATFORM_LEVELS, PROGRESS, RESULTS, SETTINGS, TITLE } from '../../src/config/constants';
import { GOAL } from './landmarks';
import { TEXTS } from '../../src/config/texts';
import { skipStory } from './flow';
import { CHANGELOG, GAME_VERSION } from '../../src/config/changelog';

const state = (page: Page) => page.evaluate(() => window.__game!.getState());
const wait = (page: Page, ms: number) => page.evaluate(m => window.__game!.wait(m), ms);
const waitForScene = (page: Page, scene: string) =>
    page.waitForFunction(s => window.__game?.getState().scene === s, scene);

async function waitForPlaying (page: Page)
{
    await skipStory(page);      // Play opens the story's intro first (M12)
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

test('the menu starts on Play; up and down move through Play, Controls, Settings, Badges and About (wrapping), with a click', async ({ page }) => {
    await wait(page, TITLE.INPUT_DELAY_MS);
    expect(await menu(page)).toEqual({ screen: 'menu', item: 'play' });
    await key(page, 'ArrowDown');
    expect((await menu(page)).item).toBe('controls');
    expect((await state(page)).sfx).toContain('sfx-menu-move');
    await key(page, 'ArrowDown');
    expect((await menu(page)).item).toBe('settings');
    await key(page, 'ArrowDown');
    expect((await menu(page)).item).toBe('badges');
    await key(page, 'ArrowDown');
    expect((await menu(page)).item).toBe('about');
    await key(page, 'ArrowDown');
    expect((await menu(page)).item).toBe('play');
    await key(page, 'ArrowUp');
    expect((await menu(page)).item).toBe('about');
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

test('the Controls screen lists the keys in groups (on the boat too), no goal row (2026-12-18); Esc goes back', async ({ page }) => {
    await wait(page, TITLE.INPUT_DELAY_MS);
    await key(page, 'ArrowDown');
    await key(page, 'Enter');
    const lines = (await state(page)).title!.screenLines;
    expect(lines[0]).toBe(TITLE.TEXT.CONTROLS_ITEM);
    for (const group of ['pohyb', 'schopnosti', 'na lodičke:', 'ostatné:']) expect(lines).toContain(group);
    expect(lines).not.toContain('cieľ:');                                       // not a control: dropped 2026-12-18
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
    await key(page, 'ArrowUp');
    await key(page, 'ArrowUp');                                                // About is the last item (2026-12-18), Badges before it (M18)
    await key(page, 'Enter');
    expect((await state(page)).title!.menu.screen).toBe('settings');
}

test('Settings: left and right change the music and sound volume (heard at once), and they are kept after a reload', async ({ page }) => {
    await openSettings(page);
    let s = await state(page);
    expect(s.settings).toEqual(SETTINGS.DEFAULTS);
    expect(s.title!.settings).toEqual({ row: 'music', top: 0, asking: false, yes: false });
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
    expect(s.settings).toEqual({ music: SETTINGS.DEFAULTS.music - 3, sfx: 1, touch: 'auto', language: 'sk', difficulty: 'normal', skin: 'grey', stats: true, vibrate: true, touchLook: 'glass', dpad: 'float' });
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
    for (let i = 0; i < 6; i++) await key(page, 'ArrowDown');                // music, sounds, touch controls, language, difficulty, statistics, clear
    await key(page, 'Enter');
    let s = await state(page);
    expect(s.title!.settings).toEqual({ row: 'clear', top: 0, asking: true, yes: false });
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
    expect(s.settings).toEqual({ music: 5, sfx: 6, touch: 'auto', language: 'sk', difficulty: 'normal', skin: 'grey', stats: true, vibrate: true, touchLook: 'glass', dpad: 'float' });
    const stored = await page.evaluate(() => ({ ...localStorage }));
    // The level list's version stays (M13): without it the next visit would take a new unlock for an old save.
    expect(stored).toEqual({ [SETTINGS.STORAGE_KEY]: JSON.stringify({ music: 5, sfx: 6 }), [PROGRESS.ORDER_KEY]: String(PROGRESS.INSERTED.at(-1)!.version) });

    await key(page, 'Escape');                                                 // back in the menu: Play, level 1
    expect((await state(page)).title!.menu).toEqual({ screen: 'menu', item: 'settings' });
});

test('Settings rows: music, sounds, touch controls, language, difficulty, statistics, clear, back (2026-12-18, M17)', async ({ page }) => {
    await openSettings(page);
    const rows: string[] = [];
    for (let i = 0; i < 8; i++) {
        rows.push((await state(page)).title!.settings.row);
        await key(page, 'ArrowDown');
    }
    expect(rows).toEqual(['music', 'sfx', 'touch', 'language', 'difficulty', 'stats', 'clear', 'back']);
    expect((await state(page)).title!.settings.row).toBe('music');           // wrapped round
    const T = TITLE.TEXT, lines = (await state(page)).title!.screenLines;
    const order = [T.MUSIC_ROW, T.SFX_ROW, T.TOUCH_ROW, T.LANGUAGE_ROW, T.DIFFICULTY_ROW, T.STATS_ROW, T.CLEAR_ROW, T.BACK_ROW].map(r => lines.indexOf(r));
    expect(order.every(i => i >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);                  // drawn top to bottom in that order
});

test('Settings: the difficulty steps normal → hard → story → easy (saved), and Play starts with its lives', async ({ page }) => {
    await openSettings(page);
    for (let i = 0; i < 4; i++) await key(page, 'ArrowDown');
    let s = await state(page);
    expect(s.title!.settings.row).toBe('difficulty');
    expect(s.settings.difficulty).toBe('normal');
    expect(s.title!.screenLines).toContain(`<  ${TITLE.TEXT.DIFFICULTIES.normal}  >`);
    await key(page, 'ArrowRight');
    s = await state(page);
    expect(s.settings.difficulty).toBe('hard');
    expect(s.title!.screenLines).toContain(`<  ${TITLE.TEXT.DIFFICULTIES.hard}  >`);
    await key(page, 'Enter');                                                  // Enter steps on too, round to story (2026-12-23)
    s = await state(page);
    expect(s.settings.difficulty).toBe('story');
    expect(s.title!.screenLines).toContain(`<  ${TITLE.TEXT.DIFFICULTIES.story}  >`);
    await key(page, 'Enter');
    expect((await state(page)).settings.difficulty).toBe('easy');
    await key(page, 'ArrowLeft');                                              // easy ← story ← back to hard
    await key(page, 'ArrowLeft');
    expect((await state(page)).settings.difficulty).toBe('hard');
    expect(await page.evaluate(k => JSON.parse(localStorage.getItem(k)!).difficulty, SETTINGS.STORAGE_KEY)).toBe('hard');

    await key(page, 'Escape');
    await key(page, 'ArrowDown');                                              // Settings → Badges → About → Play
    await key(page, 'ArrowDown');
    await key(page, 'ArrowDown');
    await key(page, 'Enter');
    await waitForPlaying(page);
    s = await state(page);
    expect(s.lives).toBe(LIVES.BY_DIFFICULTY.hard);
    expect(s.hud!.livesShown).toBe(LIVES.BY_DIFFICULTY.hard);
});

test('Settings: Back (or Esc) returns to the menu; Esc while it asks only takes the question back', async ({ page }) => {
    await openSettings(page);
    await key(page, 'ArrowUp');                                                // up from Music wraps to Back
    expect((await state(page)).title!.settings.row).toBe('back');
    await key(page, 'Enter');
    expect((await state(page)).title!.menu).toEqual({ screen: 'menu', item: 'settings' });
    await key(page, 'Enter');
    for (let i = 0; i < 6; i++) await key(page, 'ArrowDown');                // to clear the progress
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
    expect(order).not.toContain(LEVELS.findIndex(l => l.kind === 'chase') + 1);   // so has the bear's run (M13)
});

// ── Language (M10 step 1) ───────────────────────────────────────────────────────────────────

// ── The logo (2026-12-15) ───────────────────────────────────────────────────────────────────

test('the logo: the Slovak letters over the menu, the cat and the bird come alive, hidden behind a screen, English after a switch', async ({ page }) => {
    const logo = async () => (await state(page)).title!.logo;
    let l = await logo();
    expect(l).toMatchObject({ key: 'logo-sk', visible: true });
    await page.waitForFunction(() => window.__game!.getState().title?.logo.birdPhase === 'perched');
    l = await logo();
    expect(l.y).toBeGreaterThanOrEqual(0);
    expect(l.y + l.height).toBeLessThan(TITLE.MENU.PLAY_Y - 10);             // over Play (24px text) with room to spare
    expect(Math.abs(l.x + l.width / 2 - 240)).toBeLessThan(l.width / 4);     // about the middle (the cat and the bird lean it)
    // a cycle of the loop: the cat blinks, flicks its tail, meows and licks a paw; the bird blinks, hops and chirps
    const cats = new Set<string>(), birds = new Set<string>();
    for (let t = 0; t < TITLE.LOGO.CYCLE_MS; t += 60) {
        await wait(page, 60);
        l = await logo();
        cats.add(l.cat); birds.add(l.bird);
    }
    expect([...cats].sort()).toEqual(['blink', 'lickA', 'lickB', 'meow', 'sit', 'tailOut', 'tailUp']);
    expect([...birds]).toEqual(expect.arrayContaining(['sit', 'blink', 'hop', 'chirp']));

    await key(page, 'ArrowDown');
    await key(page, 'Enter');                                                  // Controls: a panel over the background
    expect((await logo()).visible).toBe(false);
    await key(page, 'Escape');
    expect((await logo()).visible).toBe(true);

    await clickTarget(page, 'Title', 'language-en');
    await page.waitForFunction(() => window.__game!.getState().title?.logo.key === 'logo-en');
    expect(await logo()).toMatchObject({ visible: true, birdPhase: 'perched' });     // a restarted title: the bird is there
});

test('the first title: the bird is not on the logo yet, flies in from the top left and lands on its spot (2026-12-18)', async ({ page }) => {
    const logo = async () => (await state(page)).title!.logo;
    const A = TITLE.LOGO.ARRIVAL;
    const first = await logo();
    expect(['away', 'arriving']).toContain(first.birdPhase);
    const seen: { phase: string; bird: string; x: number; y: number }[] = [];
    for (let t = 0; t < A.DELAY_MS + A.FLIGHT_MS + 300; t += 80) {
        const l = await logo();
        seen.push({ phase: l.birdPhase, bird: l.bird, x: l.x, y: l.y });
        if (l.birdPhase === 'perched') break;
        await wait(page, 80);
    }
    const flying = seen.filter(s => s.phase === 'arriving');
    expect(flying.length).toBeGreaterThan(3);
    expect(flying.every(s => s.bird === 'wingUp' || s.bird === 'wingDown')).toBe(true);    // flapping
    expect(flying[0].x).toBeLessThan(flying[flying.length - 1].x);                           // the box grows from the left
    const landed = await logo();
    expect(landed).toMatchObject({ birdPhase: 'perched', bird: 'sit', visible: true });
    expect(landed.y).toBeGreaterThanOrEqual(0);
    // The loops start when it lands: the bird sits a while before its first blink.
    await wait(page, 300);
    expect((await logo()).bird).toBe('sit');
});

test.describe('a first visit from an English browser', () => {
    test.use({ locale: 'en-US' });

    test('plays in English: the title, the Controls screen and the level name', async ({ page }) => {
        await page.goto('/');
        await waitForScene(page, 'Title');
        expect((await state(page)).settings.language).toBe('en');
        await wait(page, TITLE.INPUT_DELAY_MS);
        await page.keyboard.press('ArrowDown');
        await wait(page, 60);
        await page.keyboard.press('Enter');
        await wait(page, 60);
        const lines = (await state(page)).title!.screenLines;
        expect(lines[0]).toBe(TEXTS.en.title.CONTROLS_ITEM);
        for (const row of TEXTS.en.title.CONTROLS) if (row.text) expect(lines).toContain(row.text);

        await page.goto('/?play');
        await page.waitForFunction(() => window.__game?.getState().player?.onGround === true);
        expect((await state(page)).levelName).toBe(TEXTS.en.levels.forest);
    });
});

// ── Switching the language (M10 step 2) ─────────────────────────────────────────────────────

const page_ = (page: Page) => page.evaluate(() => ({ lang: document.documentElement.lang, title: document.title, overlay: document.getElementById('turn-phone')!.textContent!.trim() }));

/** Clicks the centre of a tap target (game px) on the canvas. */
async function clickTarget (page: Page, scene: string, name: string)
{
    const at = (await state(page)).taps[scene]![name]!;
    const r = await page.evaluate(() => { const b = document.querySelector('canvas')!.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; });
    await page.mouse.click(r.x + at.x * r.w / 480, r.y + at.y * r.h / 270);
    await wait(page, 60);
}

test('Settings: the language row switches Slovak ↔ English; the title redraws on that row, the page follows, a reload keeps it', async ({ page }) => {
    expect(await page_(page)).toEqual({ lang: 'sk', title: TEXTS.sk.pageTitle, overlay: TEXTS.sk.orientation });
    await openSettings(page);
    for (let i = 0; i < 3; i++) await key(page, 'ArrowDown');                // music, sounds, touch controls, language
    expect((await state(page)).title!.settings.row).toBe('language');
    await key(page, 'ArrowRight');
    await page.waitForFunction(() => window.__game!.getState().settings.language === 'en');
    await wait(page, TITLE.INPUT_DELAY_MS + 100);
    let s = await state(page);
    expect(s.title!.menu.screen).toBe('settings');
    expect(s.title!.settings.row).toBe('language');
    expect(s.title!.screenLines).toContain(TEXTS.en.title.SETTINGS_ITEM);
    expect(s.title!.screenLines).toContain(TEXTS.en.title.LANGUAGE_ROW);
    expect(s.title!.screenLines).toContain(`<  ${TITLE.LANGUAGE.NAMES.en}  >`);
    expect(await page_(page)).toEqual({ lang: 'en', title: TEXTS.en.pageTitle, overlay: TEXTS.en.orientation });

    await page.reload();                                                       // saved: wins over the Slovak browser
    await waitForScene(page, 'Title');
    expect((await state(page)).settings.language).toBe('en');
    await wait(page, TITLE.INPUT_DELAY_MS);
    await openSettings(page);
    for (let i = 0; i < 3; i++) await key(page, 'ArrowDown');
    await key(page, 'Enter');                                                  // confirm steps it on: back to Slovak
    await page.waitForFunction(() => window.__game!.getState().settings.language === 'sk');
    expect((await page_(page)).title).toBe(TEXTS.sk.pageTitle);
});

test('the "SK | EN" shortcut in the corner switches by a click; the level is in that language', async ({ page }) => {
    await wait(page, TITLE.INPUT_DELAY_MS);
    expect(Object.keys((await state(page)).taps.Title!)).toEqual(expect.arrayContaining(['language-sk', 'language-en']));
    await clickTarget(page, 'Title', 'language-en');
    await page.waitForFunction(() => window.__game!.getState().settings.language === 'en');
    await wait(page, TITLE.INPUT_DELAY_MS + 100);
    expect((await state(page)).title!.menu.screen).toBe('menu');
    await clickTarget(page, 'Title', 'language-en');                           // the one in force: nothing happens
    expect((await state(page)).settings.language).toBe('en');

    await page.goto('/?play');
    await page.waitForFunction(() => window.__game?.getState().player?.onGround === true);
    expect((await state(page)).levelName).toBe(TEXTS.en.levels.forest);
});

// Bug (2026-12-04): after the language or the touch controls were switched in Settings, the title restarted with
// `settingsRow`, and Phaser kept that data for every later `scene.start('Title')` without data — so Esc on the results
// or Q in the pause opened Settings instead of the main menu.
for (const row of ['language', 'touch'] as const) {
    test(`after switching ${row} in Settings, the way back from a level (pause Q, results Esc) lands on the main menu`, async ({ page }) => {
        await openSettings(page);
        const downs = row === 'language' ? 3 : 2;                                   // music, sounds, touch controls, language
        for (let i = 0; i < downs; i++) await key(page, 'ArrowDown');
        expect((await state(page)).title!.settings.row).toBe(row);
        await key(page, 'ArrowRight');
        await wait(page, TITLE.INPUT_DELAY_MS + 100);
        expect((await menu(page)).screen).toBe('settings');                         // redrawn on that row, as before
        await key(page, 'Escape');
        expect((await menu(page)).screen).toBe('menu');
        await key(page, 'ArrowDown');                                               // from Settings over Badges and About round to Play
        await key(page, 'ArrowDown');
        await key(page, 'ArrowDown');
        expect((await menu(page)).item).toBe('play');
        await key(page, 'Enter');
        await waitForPlaying(page);

        await page.keyboard.press('Escape');
        await page.waitForFunction(() => window.__game!.getState().paused);
        await wait(page, 300);
        await page.keyboard.press('q');
        await waitForScene(page, 'Title');
        await wait(page, TITLE.INPUT_DELAY_MS);
        expect(await menu(page), 'after the pause').toEqual({ screen: 'menu', item: 'play' });

        await key(page, 'Enter');
        await waitForPlaying(page);
        await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [GOAL.x, GOAL.y]);
        await waitForScene(page, 'LevelComplete');
        await wait(page, RESULTS.INPUT_DELAY_MS);
        await page.keyboard.press('Escape');
        await waitForScene(page, 'Title');
        await wait(page, TITLE.INPUT_DELAY_MS);
        expect(await menu(page), 'after the results').toEqual({ screen: 'menu', item: 'play' });
    });
}


// ── About (2026-12-18) ──────────────────────────────────────────────────────────────────────

const about = async (page: Page) => (await state(page)).title!.about!;
type Opened = { url: string; target?: string; features?: string };
/** window.open replaced by a recorder: a link "opens" without a tab, and the spec sees what was opened. */
const stubOpen = (page: Page) => page.evaluate(() => {
    const w = window as unknown as { __opened: Opened[] };
    w.__opened = [];
    window.open = ((url?: string | URL, target?: string, features?: string) => { w.__opened.push({ url: String(url), target, features }); return null; }) as typeof window.open;
});
const opened = (page: Page) => page.evaluate(() => (window as unknown as { __opened: Opened[] }).__opened);

/** From the main menu (Play chosen) to the About screen by keys. */
async function openAbout (page: Page)
{
    await wait(page, TITLE.INPUT_DELAY_MS);
    await key(page, 'ArrowUp');                                                // wraps to the last item
    await key(page, 'Enter');
    expect(await menu(page)).toEqual({ screen: 'about', item: 'about' });
}

test('About: Enter opens it on the author page; left and right turn the pages (wrapping); Esc goes back on About', async ({ page }) => {
    await openAbout(page);
    let a = await about(page);
    expect(a.page).toBe('author');
    expect(a.version).toBe(GAME_VERSION);
    expect(a.lines).toContain(TITLE.TEXT.ABOUT.AUTHOR[0].replace(/^## /, ''));
    expect((await state(page)).title!.screenLines).toContain(TITLE.TEXT.ABOUT.version(GAME_VERSION));
    expect((await state(page)).title!.logo.visible).toBe(false);              // the screen hides the logo and the menu
    const pages: string[] = [];
    for (let i = 0; i < 4; i++) { await key(page, 'ArrowRight'); pages.push((await about(page)).page); }
    expect(pages).toEqual(['contact', 'making', 'changes', 'author']);
    await key(page, 'ArrowLeft');
    a = await about(page);
    expect(a.page).toBe('changes');
    expect(a.lines[0]).toBe(TITLE.TEXT.ABOUT.entry(CHANGELOG[0].version, CHANGELOG[0].date));
    expect(a.lines.join(' ')).toContain(CHANGELOG[0].sk[0]);                 // wrapped into lines, in Slovak
    expect((await state(page)).sfx).toContain('sfx-menu-move');
    await key(page, 'Escape');
    expect(await menu(page)).toEqual({ screen: 'menu', item: 'about' });
    expect((await state(page)).title!.about).toBeNull();
    await key(page, 'Enter');                                                  // opened again: from the first page
    expect((await about(page)).page).toBe('author');
});

test('About, author: Luna\'s photo lies sharp over its frame, on any window size, only on that page; gone with the title', async ({ page }) => {
    const photo = page.locator(`#${TITLE.ABOUT.PHOTO.ELEMENT_ID}`), P = TITLE.ABOUT.PHOTO;
    /** Where the photo is, in game px (null = not shown). */
    const place = async () => {
        const at = await photo.boundingBox(), game = (await page.locator('canvas').first().boundingBox())!, k = game.width / GAME.WIDTH;
        return at && { x: (at.x - game.x) / k, y: (at.y - game.y) / k, w: at.width / k, h: at.height / k };
    };
    const inFrame = async () => {
        await expect(photo).toBeVisible();
        const at = (await place())!;
        for (const [value, wanted] of [[at.x, P.X + P.EDGE_WIDTH], [at.y, P.Y + P.EDGE_WIDTH], [at.w, P.W - 2 * P.EDGE_WIDTH], [at.h, P.H - 2 * P.EDGE_WIDTH]]) {
            expect(Math.abs(value - wanted)).toBeLessThan(0.5);
        }
    };
    await expect(photo).toHaveCount(0);                                         // not even fetched before the screen opens
    await openAbout(page);
    await inFrame();
    expect(await photo.evaluate(i => (i as HTMLImageElement).naturalWidth)).toBeGreaterThan(P.W * 4);
    await page.setViewportSize({ width: 1000, height: 900 });
    await wait(page, 700);                                                      // Phaser fits the game anew
    await inFrame();
    await key(page, 'ArrowRight');
    await expect(photo).toBeHidden();
    await key(page, 'ArrowLeft');
    await inFrame();
    await key(page, 'Escape');
    await expect(photo).toBeHidden();
    await key(page, 'ArrowDown');                                               // wraps to Play
    await key(page, 'Enter');
    await page.waitForFunction(() => window.__game!.getState().scene !== 'Title');
    await expect(photo).toHaveCount(0);
});

test('About, contact: up and down choose a link; Enter opens it in a new tab, once per press', async ({ page }) => {
    await stubOpen(page);
    await openAbout(page);
    await key(page, 'ArrowRight');
    let a = await about(page);
    expect(a).toMatchObject({ page: 'contact', item: 'facebook', link: 0 });
    expect(a.lines).toEqual(expect.arrayContaining(TITLE.ABOUT.LINKS.map(l => TITLE.TEXT.ABOUT.LINKS[l.id])));
    expect(a.lines).toContain('facebook.com/Messkun');
    await key(page, 'Enter');                                                  // a real key: opened in the key's own event
    await wait(page, 100);
    expect(await opened(page)).toEqual([{ url: 'https://www.facebook.com/Messkun', target: '_blank', features: 'noopener,noreferrer' }]);
    expect((await state(page)).sfx).toContain('sfx-menu-select');
    await key(page, 'ArrowUp');                                                // wraps to the game's repository
    a = await about(page);
    expect(a.item).toBe('repo');
    await page.evaluate(() => window.__game!.press(['confirm'], 100));         // the test API's confirm (read in the frame)
    await wait(page, 100);
    expect((await opened(page)).map(o => o.url)).toEqual(['https://www.facebook.com/Messkun', 'https://github.com/Sonmess/platformer-game']);
    expect(await menu(page)).toEqual({ screen: 'about', item: 'about' });     // the screen stays
});

test('About, changes: up and down scroll the list to its end and back; a page that fits does not move', async ({ page }) => {
    await openAbout(page);
    await key(page, 'ArrowDown');
    expect((await about(page)).scroll).toBe(0);                               // the author page fits
    await key(page, 'ArrowLeft');
    let a = await about(page);
    expect(a.page).toBe('changes');
    expect(a.maxScroll).toBeGreaterThan(0);
    const first = a.lines[0];
    await key(page, 'ArrowDown');
    a = await about(page);
    expect(a.scroll).toBe(TITLE.ABOUT.SCROLL_STEP);
    expect(a.lines[0]).not.toBe(first);
    const presses = Math.ceil(a.maxScroll / TITLE.ABOUT.SCROLL_STEP);
    for (let i = 0; i < presses; i++) await key(page, 'ArrowDown');
    a = await about(page);
    expect(a.scroll).toBe(a.maxScroll);
    const oldest = CHANGELOG[CHANGELOG.length - 1];
    expect(a.lines.join(' ')).toContain(oldest.sk[oldest.sk.length - 1]);    // the oldest entry's last line is in view
    for (let i = 0; i < presses; i++) await key(page, 'ArrowUp');
    expect((await about(page)).scroll).toBe(0);
});
