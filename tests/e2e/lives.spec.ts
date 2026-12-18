import { test, expect, type Page } from '@playwright/test';
import { AUDIO, GAME_OVER, LIVES, SETTINGS, TILE, TITLE } from '../../src/config/constants';

// Landmark in src/levels/level1.json: the first pit, cols 50-53 (before the first checkpoint, so a death
// there always respawns at the spawn).
const FIRST_PIT = { x: 51 * TILE, y: 12 * TILE };

const state = (page: Page) => page.evaluate(() => window.__game!.getState());
const wait = (page: Page, ms: number) => page.evaluate(m => window.__game!.wait(m), ms);

/** Falls into the first pit and waits until the death animation is over (respawn or game over). */
async function dieOnce (page: Page)
{
    const before = (await state(page)).deaths;
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [FIRST_PIT.x, FIRST_PIT.y]);
    await page.waitForFunction(d => window.__game!.getState().deaths === d + 1, before);
    await page.waitForFunction(() => {
        const s = window.__game!.getState();
        return s.scene === 'GameOver' || (s.player !== null && !s.player.dying);
    });
}

test.beforeEach(async ({ page }) => {
    await page.goto('/?play');      // straight into the level
    await page.waitForFunction(() => window.__game?.getState().player?.onGround === true);
});

test('the cat starts with three lives and each death takes one; the HUD shows one cat head per life', async ({ page }) => {
    let s = await state(page);
    expect(s.lives).toBe(LIVES.START);
    expect(s.hud!.livesShown).toBe(LIVES.START);

    await dieOnce(page);
    s = await state(page);
    expect(s.lives).toBe(LIVES.START - 1);
    expect(s.hud!.livesShown).toBe(LIVES.START - 1);
});

test('losing the last life shows "game over"; Enter starts the level again with three lives', async ({ page }) => {
    test.setTimeout(90_000);
    for (let i = 0; i < LIVES.START; i++) await dieOnce(page);
    let s = await state(page);
    expect(s.scene).toBe('GameOver');
    expect(s.lives).toBe(0);
    expect(s.hud).toBeNull();
    expect(s.sfx.at(-1)).toBe(AUDIO.SFX.GAME_OVER.key);
    expect(s.music.playing).toBe(false);                      // the jingle plays alone
    expect(s.sfx.filter(k => k === AUDIO.SFX.DIE.key)).toHaveLength(LIVES.START);   // a hurt cat sound per death

    await page.keyboard.press('Enter');                       // too early: still showing the screen
    await wait(page, 100);
    expect((await state(page)).scene).toBe('GameOver');

    await wait(page, GAME_OVER.INPUT_DELAY_MS);
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => window.__game!.getState().player?.onGround === true);
    s = await state(page);
    expect(s).toMatchObject({ scene: 'Game', lives: LIVES.START, deaths: 0, coins: 0 });
    expect(s.music).toMatchObject({ playing: true, instances: 1 });  // and the loop is back
    expect(s.player!.x).toBeCloseTo(3.5 * TILE, 0);
});

test('Esc on the "game over" screen goes back to the title', async ({ page }) => {
    test.setTimeout(90_000);
    for (let i = 0; i < LIVES.START; i++) await dieOnce(page);
    await wait(page, GAME_OVER.INPUT_DELAY_MS);
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => window.__game!.getState().scene === 'Title');
    expect((await state(page)).music.playing).toBe(true);     // the title starts the music again
});

// ── Difficulty (2026-12-18): Settings decides the lives of a new game and of a retry after the game was over ──────────

/** Saves `difficulty` with the settings and starts level 1 again (Preload reads the settings on every load). */
async function startWith (page: Page, difficulty: string)
{
    await page.evaluate(([k, d]) => localStorage.setItem(k, JSON.stringify({ difficulty: d })), [SETTINGS.STORAGE_KEY, difficulty]);
    await page.goto('/?play');
    await page.waitForFunction(() => window.__game?.getState().player?.onGround === true);
}

/** On the "game over" screen: Enter once it takes keys, then the level again. */
async function retry (page: Page)
{
    await wait(page, GAME_OVER.INPUT_DELAY_MS);
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => window.__game!.getState().scene === 'Game' && window.__game!.getState().player?.onGround === true);
}

test('easy gives 5 lives, normal 3, hard 1 on a new game; the HUD shows them', async ({ page }) => {
    for (const d of ['easy', 'normal', 'hard'] as const) {
        await startWith(page, d);
        const s = await state(page);
        expect(s.settings.difficulty).toBe(d);
        expect(s.lives).toBe(LIVES.BY_DIFFICULTY[d]);
        expect(s.hud!.livesShown).toBe(LIVES.BY_DIFFICULTY[d]);
    }
});

test('on hard one death is game over, and the retry gives one life again; on easy five deaths, then five lives', async ({ page }) => {
    test.setTimeout(120_000);
    await startWith(page, 'hard');
    await dieOnce(page);
    expect((await state(page)).scene).toBe('GameOver');
    await retry(page);
    expect((await state(page)).lives).toBe(1);

    await startWith(page, 'easy');
    for (let i = 0; i < 4; i++) await dieOnce(page);
    expect(await state(page)).toMatchObject({ scene: 'Game', lives: 1 });
    await dieOnce(page);
    expect((await state(page)).scene).toBe('GameOver');
    await retry(page);
    expect((await state(page)).lives).toBe(5);
});

test('a difficulty changed in the pause keeps this run\'s lives; the retry after game over gets the new ones', async ({ page }) => {
    test.setTimeout(90_000);
    const key = async (k: string) => { await page.keyboard.press(k); await wait(page, 60); };
    await dieOnce(page);                                            // normal: 2 left
    await key('Escape');
    await page.waitForFunction(() => window.__game!.getState().pause?.screen === 'menu');
    for (const k of ['ArrowDown', 'ArrowDown', 'Enter']) await key(k);        // Settings
    for (let i = 0; i < 4; i++) await key('ArrowDown');
    let s = await state(page);
    expect(s.pause!.settingsRow).toBe('difficulty');
    const shown = await page.evaluate(() => window.__game!.texts().filter(t => t.scene === 'Pause').map(t => t.text));
    expect(shown).toContain(TITLE.TEXT.DIFFICULTY_NOTE);                      // says when it counts (shown only on this row)
    await key('ArrowLeft');                                                    // normal → easy
    s = await state(page);
    expect(s.settings.difficulty).toBe('easy');
    expect(s.pause!.screenLines).toContain(`<  ${TITLE.TEXT.DIFFICULTIES.easy}  >`);
    await key('Escape');
    await key('Escape');
    await page.waitForFunction(() => !window.__game!.getState().paused);
    s = await state(page);
    expect(s).toMatchObject({ lives: 2, deaths: 1 });
    expect(s.hud!.livesShown).toBe(2);

    await dieOnce(page);
    await dieOnce(page);
    expect((await state(page)).scene).toBe('GameOver');
    await retry(page);
    expect((await state(page)).lives).toBe(LIVES.BY_DIFFICULTY.easy);
});
