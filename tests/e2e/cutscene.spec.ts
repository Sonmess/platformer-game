import { test, expect, type Page } from '@playwright/test';
import { ANIM, ASSETS, AUDIO, DIALOGUE, PLAYER, SPEAKERS, TILE } from '../../src/config/constants';
import { TEXTS } from '../../src/config/texts';
import type { CutStep } from '../../src/core/cutscene';

// Little scenes inside a level (M12 step 4): the game takes the cat over (it poses, walks, jumps, talks in the dialogue
// box at the top of the screen, with its portrait and its babbling voice), nothing can hurt it, the level's clock stands
// still and the HUD steps aside; Enter hurries a line, Esc skips to where the scene would leave the cat; then the controls
// are back. These specs play scripts of their own through the test API (the real ones come with the levels, steps 5–7).
// Landmarks in src/levels/level1.json: columns 89-107 are flat ground (row 15; a hedgehog patrols cols 96-102 since 2026-12-11, the quiet spot is col 105); the first hedgehog patrols cols 18-31.
const GROUND_Y = 15 * TILE - PLAYER.HEIGHT / 2;
const FLAT_X = 90 * TILE;            // clear of the spikes (cols 87-88)
const WALK_TO = FLAT_X + 2 * TILE;   // its jump stays clear of the platform at cols 93-95 (row 12)
const B = DIALOGUE.BOX;
const VOICES = SPEAKERS.cat.voice.map(v => v.key);

const state = (page: Page) => page.evaluate(() => window.__game!.getState());
const wait = (page: Page, ms: number) => page.evaluate(m => window.__game!.wait(m), ms);
const press = (page: Page, key: 'confirm' | 'back' | 'right', ms = 50) => page.evaluate(([k, m]) => window.__game!.press([k as 'confirm'], m as number), [key, ms]);
const play = (page: Page, steps: CutStep[]) => page.evaluate(s => window.__game!.playCutscene('test', s), steps);
const gameTexts = async (page: Page) => (await page.evaluate(() => window.__game!.texts())).filter(t => t.scene === 'Game');
const voices = async (page: Page) => (await state(page)).sfx.filter(k => VOICES.includes(k)).length;

const SCRIPT: CutStep[] = [
    { do: 'pose', anim: ANIM.CAT_SLEEP, ms: 600 },
    { do: 'pose', anim: null },
    { do: 'walk', x: WALK_TO },
    { do: 'say', text: 'wake', mood: 'sad' },
    { do: 'jump' },
    { do: 'cue', cue: 'owl' },
    { do: 'face', dir: -1 },
    { do: 'say', text: 'wake' }
];

test.beforeEach(async ({ page }) => {
    await page.goto('/?play');
    await page.waitForFunction(() => window.__game?.getState().player?.onGround === true);
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [FLAT_X, GROUND_Y]);
    await page.waitForFunction(() => window.__game!.getState().player?.onGround === true);
});

test('"?play" starts with no scene; a script plays through: pose, walk, lines, jump, cue, then the controls are back', async ({ page }) => {
    test.setTimeout(60_000);
    expect((await state(page)).cutsceneLog.started).toEqual([]);
    expect((await state(page)).hud?.shown).toBe(true);
    expect(await play(page, SCRIPT)).toBe(true);
    await page.waitForFunction(() => window.__game!.getState().cutscene?.do === 'pose');
    let s = await state(page);
    expect(s.cutscene).toMatchObject({ id: 'test', do: 'pose', pose: ANIM.CAT_SLEEP });
    await wait(page, 100);
    expect((await state(page)).player!.anim).toBe(ANIM.CAT_SLEEP);
    const clock = (await state(page)).timeMs;

    // It wakes and walks over by itself; then the first line types out, sad, the mouth moving, the voice babbling.
    await page.waitForFunction(() => window.__game!.getState().cutscene?.do === 'say');
    s = await state(page);
    expect(Math.abs(s.player!.x - WALK_TO)).toBeLessThanOrEqual(6);
    expect(s.player!.anim).not.toBe(ANIM.CAT_SLEEP);
    expect(s.cutscene!.line).toMatchObject({ text: 'wake', who: 'cat', mood: 'sad' });
    expect(s.hud?.shown).toBe(false);                                   // the HUD stepped aside
    const sad = SPEAKERS.cat.moods.sad, frames = new Set<number>();
    for (;;) {
        const l = (await state(page)).cutscene?.line;
        if (!l || l.shown >= l.length) break;
        frames.add(l.portraitFrame);
        await wait(page, 40);
    }
    expect([...frames].sort()).toEqual([sad, sad + 1]);                 // mouth shut and open
    s = await state(page);
    expect(s.cutscene!.line).toMatchObject({ portraitFrame: sad });     // all typed: the mouth shut
    expect(await voices(page)).toBeGreaterThan(2);
    expect(s.timeMs).toBe(clock);                                       // the level's clock stands still

    // The line sits in the box at the top, beside the portrait.
    const [t, ...rest] = await gameTexts(page);
    expect(rest).toEqual([]);
    expect(t.text.replace(/\n/g, ' ')).toBe(TEXTS.sk.dialogue.wake);
    expect(t.left).toBeGreaterThanOrEqual(B.X + DIALOGUE.TEXT.X - 1);
    expect(t.right).toBeLessThanOrEqual(B.X + B.W);
    expect(t.top).toBeGreaterThanOrEqual(B.Y);
    expect(t.bottom).toBeLessThanOrEqual(B.Y + B.H);
    await page.waitForFunction(() => window.__game!.getState().cutscene?.line?.next === true);      // ▸ blinks

    // Through the jump, the cue and the last line (calm) to the end.
    await page.waitForFunction(() => window.__game!.getState().cutscene?.line?.mood === 'calm');
    expect((await state(page)).cutscene!.line!.text).toBe('wake');
    await page.waitForFunction(() => window.__game!.getState().cutscene === null, undefined, { timeout: 20_000 });
    s = await state(page);
    expect(s.cutsceneLog.ended).toEqual([{ id: 'test', skipped: false }]);
    expect(s.cutsceneLog.cues).toEqual([{ cue: 'owl', skipped: false }]);
    expect(s.player!.flipX).toBe(true);                                  // turned left by the script
    await wait(page, DIALOGUE.FADE_MS + 150);
    expect(await gameTexts(page)).toEqual([]);
    expect((await state(page)).hud?.shown).toBe(true);

    const x = s.player!.x;
    await press(page, 'right', 300);
    expect((await state(page)).player!.x).toBeGreaterThan(x + 10);
    expect((await state(page)).timeMs).toBeGreaterThan(clock);
});

test('Enter shows the line whole at once (no burst of voice), then sends it away', async ({ page }) => {
    await play(page, [{ do: 'say', text: 'wake' }, { do: 'wait', ms: 5000 }]);
    await page.waitForFunction(() => window.__game!.getState().cutscene?.line != null);
    const before = await voices(page);
    await press(page, 'confirm');
    const l = (await state(page)).cutscene!.line!;
    expect(l.shown).toBe(l.length);
    expect(await voices(page)).toBeLessThanOrEqual(before + 1);
    await press(page, 'confirm');
    expect((await state(page)).cutscene).toMatchObject({ do: 'wait', line: null });
});

test('the portrait has four faces (calm, sad, chatter, happy), each with the mouth shut and open; the three voice syllables are loaded', async ({ page }) => {
    const info = await page.evaluate(([key, sounds]) => {
        const g = window.__game!.game;
        return { frames: g.textures.get(key).frameTotal - 1, size: g.textures.getFrame(key, 0).width, sounds: sounds.filter(k => g.cache.audio.exists(k)).length };
    }, [ASSETS.PORTRAIT_CAT.key, VOICES] as const);
    expect(info).toEqual({ frames: 8, size: ASSETS.PORTRAIT_CAT.frameWidth, sounds: 3 });
    expect(SPEAKERS.cat.voice).toEqual([AUDIO.SFX.VOICE_CAT_1, AUDIO.SFX.VOICE_CAT_2, AUDIO.SFX.VOICE_CAT_3]);
});

test('Esc skips the scene: the cat stands where the script would leave it, the cues left come at once', async ({ page }) => {
    await play(page, SCRIPT);
    await wait(page, 200);
    await press(page, 'back');
    const s = await state(page);
    expect(s.cutscene).toBeNull();
    expect(s.paused).toBe(false);                                       // Esc skipped; it did not pause
    expect(s.cutsceneLog.ended).toEqual([{ id: 'test', skipped: true }]);
    expect(s.cutsceneLog.cues).toEqual([{ cue: 'owl', skipped: true }]);
    expect(Math.abs(s.player!.x - WALK_TO)).toBeLessThanOrEqual(1);
    expect(s.player!.flipX).toBe(true);
    expect(s.player!.anim).not.toBe(ANIM.CAT_SLEEP);
    await page.waitForFunction(() => window.__game!.getState().player?.onGround);
    expect(Math.abs((await state(page)).player!.y - GROUND_Y)).toBeLessThanOrEqual(1);
});

test('nothing hurts the cat during a scene (a hedgehog walks right through it)', async ({ page }) => {
    await play(page, [{ do: 'wait', ms: 4000 }]);
    const hog = (await state(page)).enemies[0];
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [hog.x, GROUND_Y]);
    await wait(page, 1500);
    const s = await state(page);
    expect(s.deaths).toBe(0);
    expect(s.player!.dying).toBe(false);
    expect(s.cutscene).not.toBeNull();
});
