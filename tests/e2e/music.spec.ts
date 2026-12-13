import { test, expect, type Page } from '@playwright/test';
import { AUDIO, LEVELS, RESULTS, TITLE, levelDef, levelOf } from '../../src/config/constants';
import { GOAL, landmarks } from './landmarks';
import { skipStory } from './flow';

const { MUSIC, CAVE_MUSIC, TITLE_MUSIC } = AUDIO;

const music = async (page: Page) => (await page.evaluate(() => window.__game!.getState())).music;
const isPlaying = (page: Page, key: string) =>
    page.evaluate(k => (window.__game!.game.sound.get(k) as { isPlaying: boolean } | null)?.isPlaying ?? false, key);
const wait = (page: Page, ms: number) => page.evaluate(m => window.__game!.wait(m), ms);
const waitForScene = (page: Page, scene: string) =>
    page.waitForFunction(s => window.__game?.getState().scene === s, scene);

/**
 * From the title into level 1 (once level 2 is unlocked the title would continue there, so choose level 1), until the
 * title's theme has crossfaded into the forest loop.
 */
async function startLevel (page: Page)
{
    await wait(page, TITLE.INPUT_DELAY_MS);
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('Enter');
    await skipStory(page);
    await page.waitForFunction(() => window.__game!.getState().player?.onGround === true);
    await wait(page, AUDIO.MUSIC_FADE_MS + 300);
}

test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await waitForScene(page, 'Title');
});

test('the title screen plays its own theme; starting level 1 crossfades into the forest loop', async ({ page }) => {
    expect(await page.evaluate(k => window.__game!.game.cache.audio.exists(k), TITLE_MUSIC.key)).toBe(true);
    expect(await music(page)).toEqual({ playing: true, muted: false, ducked: false, volume: TITLE_MUSIC.volume, track: TITLE_MUSIC.key, fading: false, waiting: false, instances: 1 });
    await startLevel(page);
    expect(await music(page)).toMatchObject({ playing: true, track: MUSIC.key, volume: MUSIC.volume, fading: false, instances: 1 });
    expect(await isPlaying(page, TITLE_MUSIC.key)).toBe(false);
});

test('M mutes and unmutes the music on the title and in the level', async ({ page }) => {
    await page.keyboard.press('m');
    await page.waitForFunction(() => window.__game!.getState().music.muted);
    expect((await music(page)).volume).toBe(0);

    await startLevel(page);
    expect((await music(page)).muted).toBe(true);           // the choice carries into the level
    await page.keyboard.press('m');
    await page.waitForFunction(() => !window.__game!.getState().music.muted);
    expect((await music(page)).volume).toBe(MUSIC.volume);
});

test('the pause ducks the music; resuming or quitting restores it', async ({ page }) => {
    await startLevel(page);
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => window.__game!.getState().paused);
    expect(await music(page)).toMatchObject({ playing: true, ducked: true, volume: MUSIC.pausedVolume });

    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !window.__game!.getState().paused);
    expect(await music(page)).toMatchObject({ ducked: false, volume: MUSIC.volume });

    await page.keyboard.press('Escape');
    await page.waitForFunction(() => window.__game!.getState().paused);
    await page.keyboard.press('q');
    await waitForScene(page, 'Title');
    await wait(page, AUDIO.MUSIC_FADE_MS + 300);
    expect(await music(page)).toMatchObject({ playing: true, ducked: false, track: TITLE_MUSIC.key, volume: TITLE_MUSIC.volume });
});

test('finishing, restarting and going back to the title never duplicates or restarts the loop', async ({ page }) => {
    await startLevel(page);
    for (const back of ['KeyR', 'Escape', 'KeyR']) {           // R = the same level again
        await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [GOAL.x, GOAL.y]);
        await waitForScene(page, 'LevelComplete');
        await wait(page, RESULTS.INPUT_DELAY_MS);
        await page.keyboard.press(back);
        if (back === 'Escape') {
            await waitForScene(page, 'Title');
            await startLevel(page);
        } else {
            await page.waitForFunction(() => window.__game!.getState().player?.onGround === true);
        }
        expect(await music(page)).toMatchObject({ playing: true, instances: 1 });
    }
});

// ── The cave has its own loop (M4 step 6) ────────────────────────────────────────────────


test('going on from level 1 to the cave crossfades to the cave loop, and the forest loop stops', async ({ page }) => {
    await startLevel(page);
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [GOAL.x, GOAL.y]);
    await waitForScene(page, 'LevelComplete');
    await wait(page, RESULTS.INPUT_DELAY_MS);
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => window.__game!.getState().levelNumber === 2 && window.__game!.getState().scene === 'Game');
    let m = await music(page);
    expect(m).toMatchObject({ track: CAVE_MUSIC.key, playing: true, instances: 1 });

    await wait(page, AUDIO.MUSIC_FADE_MS + 300);
    m = await music(page);
    expect(m).toMatchObject({ track: CAVE_MUSIC.key, fading: false, volume: CAVE_MUSIC.volume, instances: 1 });
    expect(await isPlaying(page, MUSIC.key)).toBe(false);
    expect(await isPlaying(page, CAVE_MUSIC.key)).toBe(true);
});

test('in the cave the pause ducks the cave loop, M mutes it, and the title brings its theme back', async ({ page }) => {
    await page.goto('/?play=2');
    await page.waitForFunction(() => window.__game?.getState().player?.onGround === true);
    await wait(page, AUDIO.MUSIC_FADE_MS + 300);
    expect(await music(page)).toMatchObject({ track: CAVE_MUSIC.key, volume: CAVE_MUSIC.volume, fading: false });

    await page.keyboard.press('Escape');
    await page.waitForFunction(() => window.__game!.getState().paused);
    expect((await music(page)).volume).toBe(CAVE_MUSIC.pausedVolume);
    await page.keyboard.press('m');
    await page.waitForFunction(() => window.__game!.getState().music.muted);
    expect((await music(page)).volume).toBe(0);
    await page.keyboard.press('m');
    await page.keyboard.press('q');
    await waitForScene(page, 'Title');
    await wait(page, AUDIO.MUSIC_FADE_MS + 300);
    expect(await music(page)).toMatchObject({ track: TITLE_MUSIC.key, volume: TITLE_MUSIC.volume, fading: false, instances: 1 });
    expect(await isPlaying(page, CAVE_MUSIC.key)).toBe(false);
});

// ── The dusk forest has its own evening loop (M5 step 3) ──────────────────────────────────────

test('going on from the cave to the bear run (M13) crossfades to the run music, one instance', async ({ page }) => {
    const BEAR_MUSIC = levelDef(levelOf('bear')).music;
    const caveGoal = landmarks(2).GOAL;
    await page.goto('/?play=2');
    await page.waitForFunction(() => window.__game?.getState().player?.onGround === true);
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [caveGoal.x, caveGoal.y]);
    await waitForScene(page, 'LevelComplete');
    await wait(page, RESULTS.INPUT_DELAY_MS);
    await page.keyboard.press('Enter');
    await skipStory(page);
    await page.waitForFunction(n => window.__game!.getState().levelNumber === n && window.__game!.getState().scene === 'Chase', levelOf('bear'));
    await wait(page, AUDIO.MUSIC_FADE_MS + 300);
    expect(await music(page)).toMatchObject({ track: BEAR_MUSIC.key, playing: true, fading: false, instances: 1 });
    expect(BEAR_MUSIC).toBe(AUDIO.CHASE_MUSIC);                                // its own loop (M13 step 6): the cave one stops
    expect(await isPlaying(page, AUDIO.CAVE_MUSIC.key)).toBe(false);
});

test('going on from the bear run to the dusk forest crossfades to the evening loop, and the run loop stops', async ({ page }) => {
    const { DUSK_MUSIC } = AUDIO;
    const BEAR_MUSIC = levelDef(levelOf('bear')).music;
    await page.goto('/?play=bear');
    await page.waitForFunction(() => window.__game?.getState().chase != null);
    await page.evaluate(() => window.__game!.teleport(0, window.__game!.getState().chase!.length - 10));
    await waitForScene(page, 'LevelComplete');
    await wait(page, RESULTS.INPUT_DELAY_MS);
    await page.keyboard.press('Enter');
    await skipStory(page);
    await page.waitForFunction(n => window.__game!.getState().levelNumber === n && window.__game!.getState().scene === 'Game', levelOf('dusk'));
    expect(await music(page)).toMatchObject({ track: DUSK_MUSIC.key, playing: true, instances: 1 });

    await wait(page, AUDIO.MUSIC_FADE_MS + 300);
    expect(await music(page)).toMatchObject({ track: DUSK_MUSIC.key, fading: false, volume: DUSK_MUSIC.volume, instances: 1 });
    expect(await isPlaying(page, BEAR_MUSIC.key)).toBe(false);
});

test('going on from the night in the deep woods to the boat ride crossfades to the boat song, and the woods loop stops', async ({ page }) => {
    const { RIVER_MUSIC } = AUDIO, NIGHT_MUSIC = levelDef(levelOf('night')).music;
    const lake = landmarks(levelOf('night')).GOAL;
    await page.goto('/?play=night');
    await page.waitForFunction(() => window.__game?.getState().player?.onGround === true);
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [lake.x, lake.y]);
    await waitForScene(page, 'LevelComplete');
    await wait(page, RESULTS.INPUT_DELAY_MS);
    await page.keyboard.press('Enter');
    await skipStory(page);
    await page.waitForFunction(n => window.__game!.getState().levelNumber === n && window.__game!.getState().scene === 'River', levelOf('river'));
    expect(await music(page)).toMatchObject({ track: RIVER_MUSIC.key, playing: true, instances: 1 });

    await wait(page, AUDIO.MUSIC_FADE_MS + 300);
    expect(await music(page)).toMatchObject({ track: RIVER_MUSIC.key, fading: false, volume: RIVER_MUSIC.volume, instances: 1 });
    expect(await isPlaying(page, NIGHT_MUSIC.key)).toBe(false);
});

test('going on from the boat ride to the hill crossfades to the hill\'s loop, and the boat song stops', async ({ page }) => {
    const { RIVER_MUSIC } = AUDIO, HILL_MUSIC = levelDef(levelOf('hill')).music;
    await page.goto('/?play=river');
    await page.waitForFunction(() => window.__game?.getState().river != null);
    await page.evaluate(() => window.__game!.teleport(0, window.__game!.getState().river!.length - 10));
    await waitForScene(page, 'LevelComplete');
    await wait(page, RESULTS.INPUT_DELAY_MS);
    await page.keyboard.press('Enter');
    await skipStory(page);
    await page.waitForFunction(n => window.__game!.getState().levelNumber === n && window.__game!.getState().scene === 'Game', levelOf('hill'));
    expect(await music(page)).toMatchObject({ track: HILL_MUSIC.key, playing: true, instances: 1 });
    await wait(page, AUDIO.MUSIC_FADE_MS + 300);
    expect(await music(page)).toMatchObject({ track: HILL_MUSIC.key, fading: false, volume: HILL_MUSIC.volume, instances: 1 });
    expect(await isPlaying(page, RIVER_MUSIC.key)).toBe(false);
});

test('going on from the hill to the sled ride crossfades to the sled ride\'s own loop, and the hill\'s stops (M16)', async ({ page }) => {
    const HILL_MUSIC = levelDef(levelOf('hill')).music, SLED_MUSIC = levelDef(levelOf('sled')).music;
    expect(SLED_MUSIC).toBe(AUDIO.SLED_MUSIC);
    const top = landmarks(levelOf('hill')).GOAL;
    await page.goto('/?play=hill');
    await page.waitForFunction(() => window.__game?.getState().player?.onGround === true);
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [top.x, top.y]);
    await waitForScene(page, 'LevelComplete');
    await wait(page, RESULTS.INPUT_DELAY_MS);
    await page.keyboard.press('Enter');
    await skipStory(page);
    await page.waitForFunction(n => window.__game!.getState().levelNumber === n && window.__game!.getState().scene === 'Game', levelOf('sled'));
    await page.waitForFunction(() => !window.__game!.getState().music.waiting);
    expect(await music(page)).toMatchObject({ track: SLED_MUSIC.key, playing: true, instances: 1 });
    await wait(page, AUDIO.MUSIC_FADE_MS + 300);
    expect(await music(page)).toMatchObject({ track: SLED_MUSIC.key, fading: false, volume: SLED_MUSIC.volume, instances: 1 });
    expect(await isPlaying(page, HILL_MUSIC.key)).toBe(false);
});

test('going on from the sled ride to the dawn crossfades to the morning loop, and the sled ride\'s loop stops', async ({ page }) => {
    const { DAWN_MUSIC } = AUDIO, SLED_MUSIC = levelDef(levelOf('sled')).music;
    const goal = landmarks(levelOf('sled')).GOAL;
    await page.goto('/?play=sled');
    await page.waitForFunction(() => window.__game?.getState().player?.onGround === true);
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [goal.x, goal.y]);
    await waitForScene(page, 'LevelComplete');
    await wait(page, RESULTS.INPUT_DELAY_MS);
    await page.keyboard.press('Enter');
    await skipStory(page);
    await page.waitForFunction(n => window.__game!.getState().levelNumber === n && window.__game!.getState().scene === 'Game', levelOf('dawn'));
    expect(await music(page)).toMatchObject({ track: DAWN_MUSIC.key, playing: true, instances: 1 });
    await wait(page, AUDIO.MUSIC_FADE_MS + 300);
    expect(await music(page)).toMatchObject({ track: DAWN_MUSIC.key, fading: false, volume: DAWN_MUSIC.volume, instances: 1 });
    expect(await isPlaying(page, SLED_MUSIC.key)).toBe(false);
});

// M11 step 4: only the title's theme loads before the title; the levels' music follows in the background.
test.describe('music loading in the background', () => {
    test.beforeEach(async ({ page }) => { await page.unrouteAll(); });

    test('the title shows without waiting for the music of the levels, which then arrives (the held forest loop last)', async ({ page }) => {
        let release!: () => void;
        const held = new Promise<void>(r => { release = r; });
        await page.route('**/assets/own/music/forest.*', async route => { await held; await route.continue(); });
        await page.goto('/');
        await waitForScene(page, 'Title');
        const before = await page.evaluate(() => window.__game!.audio());
        expect(before.lengths[TITLE_MUSIC.key]).toBeGreaterThan(0);
        expect(before.lengths[MUSIC.key]).toBeUndefined();                  // the title did not wait for it
        expect((await music(page)).playing).toBe(true);
        const tracks = [...new Set([TITLE_MUSIC, ...LEVELS.map(l => l.music), AUDIO.BOSS_MUSIC, AUDIO.ENDING_MUSIC])];
        // Every other track arrives while the forest loop is held (under load some are still on the way when the title shows).
        await page.waitForFunction(n => window.__game!.audio().background.length === n, tracks.length - 2);
        release();
        await page.waitForFunction(n => window.__game!.audio().background.length === n, tracks.length - 1);
        const background = (await page.evaluate(() => window.__game!.audio())).background;
        expect([...background].sort()).toEqual(tracks.slice(1).map(t => t.key).sort());
        expect(background.at(-1)).toBe(MUSIC.key);                         // downloads run side by side: the held one comes last
    });

    test('a level started before its music has arrived plays on, and its music fades in once it is there', async ({ page }) => {
        let release!: () => void;
        const held = new Promise<void>(r => { release = r; });
        await page.route('**/assets/own/music/forest.*', async route => { await held; await route.continue(); });
        await page.goto('/');
        await waitForScene(page, 'Title');
        await wait(page, TITLE.INPUT_DELAY_MS);
        await page.keyboard.press('Enter');
        await skipStory(page);
        await page.waitForFunction(() => window.__game!.getState().player?.onGround === true);
        await wait(page, AUDIO.MUSIC_FADE_MS + 300);
        expect(await music(page)).toMatchObject({ track: MUSIC.key, waiting: true, playing: false });
        expect(await isPlaying(page, TITLE_MUSIC.key)).toBe(false);          // the title's theme faded out meanwhile
        await page.evaluate(() => window.__game!.press(['right'], 300));      // the level runs
        release();
        await page.waitForFunction(() => window.__game!.getState().music.playing);
        expect(await music(page)).toMatchObject({ track: MUSIC.key, waiting: false, fading: true, instances: 1 });
        await wait(page, AUDIO.MUSIC_FADE_MS + 300);
        expect(await music(page)).toMatchObject({ track: MUSIC.key, volume: MUSIC.volume, fading: false });
    });
});
