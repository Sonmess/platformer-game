import { test, expect, type Page } from '@playwright/test';
import { ANIM, AUDIO, GAME, PLAYER, RESULTS, STORY, levelDef, levelOf } from '../../src/config/constants';
import { TEXTS } from '../../src/config/texts';
import { landmarks } from './landmarks';

// The story between levels (M12 step 1): Play on the title opens the intro scene, whose sentences type out one by one
// over a dark band; Enter shows a sentence whole or goes on, Esc skips into the level. Before the dusk forest (from the
// results of the bear's run, M13) comes the dusk scene. A replay (R on the results) goes straight into the level; so do "?play" and the
// retry after game over (lives.spec.ts).

const state = (page: Page) => page.evaluate(() => window.__game!.getState());
const wait = (page: Page, ms: number) => page.evaluate(d => window.__game!.wait(d), ms);
const press = (page: Page, key: 'confirm' | 'back' | 'replay') => page.evaluate(k => window.__game!.press([k], 50), key);
const story = async (page: Page) => (await state(page)).story;
const playing = (page: Page, level: number) => page.waitForFunction(n => {
    const s = window.__game?.getState();
    return s?.scene === 'Game' && s.levelNumber === n && s.hud !== null && s.player?.onGround === true;
}, level);

async function playFromTitle (page: Page)
{
    await page.goto('/');
    await page.waitForFunction(() => window.__game?.getState().scene === 'Title');
    await wait(page, 400);
    await press(page, 'confirm');
    await page.waitForFunction(() => window.__game!.getState().scene === 'Story');
    await wait(page, STORY.INPUT_DELAY_MS);
}

/** On the goal of `level` (opened by "?play"): the results come up. */
async function finish (page: Page, level: number)
{
    await page.goto(`/?play=${level}`);
    await playing(page, level);
    const { GOAL } = landmarks(level);
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [GOAL.x, GOAL.y - PLAYER.HEIGHT / 2]);
    await page.waitForFunction(() => window.__game!.getState().scene === 'LevelComplete');
    await wait(page, RESULTS.INPUT_DELAY_MS);
}

test('Play opens the intro: the sentences type out one by one and the scene ends in level 1', async ({ page }) => {
    test.setTimeout(60_000);
    await playFromTitle(page);
    const lines = TEXTS.sk.story.intro;
    let s = await story(page);
    expect(s).toMatchObject({ id: 'intro', lines: [...lines], line: 0, done: false });
    expect(s!.typed).toBe(false);                 // still typing
    expect((await state(page)).music.track).toBe(AUDIO.TITLE_MUSIC.key);    // the title's theme carries on

    // Played through on its own, every sentence in order, and the shot (step 3) with it: at home the bird lands and
    // chirps, then the cat runs off after it; in the forest it falls asleep in the thicket as night comes, snoring.
    const seen: number[] = [];
    const sets: string[] = [];
    let landed = false, snored = false, darkest = 0;
    while ((await state(page)).scene === 'Story') {
        const st = await story(page);
        if (st && !seen.includes(st.line)) seen.push(st.line);
        const shot = st?.shot;
        if (shot?.set && sets.at(-1) !== shot.set) sets.push(shot.set);
        if (shot?.actors.bird?.visible && shot.actors.bird.y === STORY.GROUND_Y && shot.actors.bird.anim !== ANIM.BIRD_FLY) landed = true;
        if (st?.line === lines.length - 1 && shot?.actors.cat?.anim === ANIM.CAT_SLEEP && shot.snoring > 0) snored = true;
        darkest = Math.max(darkest, shot?.dark ?? 0);
        await wait(page, 200);
    }
    expect(seen).toEqual(lines.map((_, i) => i));
    expect(sets).toEqual(['home', 'forest']);
    expect(landed).toBe(true);
    expect(snored).toBe(true);
    expect(darkest).toBeGreaterThan(0.5);
    expect((await state(page)).sfx).toContain(AUDIO.SFX.CHIRP.key);
    await playing(page, 1);
    s = await story(page);
    expect(s).toBeNull();
    expect((await state(page)).lives).toBe(3);
    expect((await state(page)).cutscene?.id).toBe('forest-wake');        // the cat wakes up in the thicket (step 5)
});

test('Enter shows the whole sentence, then the next one; Esc skips into the level', async ({ page }) => {
    await playFromTitle(page);
    await press(page, 'confirm');
    let s = await story(page);
    expect(s).toMatchObject({ line: 0, typed: true });
    expect(s!.shown).toBeGreaterThanOrEqual(TEXTS.sk.story.intro[0].length - 1);   // wrapped rows: a space became "\n"
    await press(page, 'confirm');
    s = await story(page);
    expect(s).toMatchObject({ line: 1, typed: false });

    await press(page, 'back');
    await playing(page, 1);
});

/** The sentence is the only text of the scene (no hint), in the middle of the band, all of it on screen. */
async function sentenceInBand (page: Page, sentence: string)
{
    const texts = (await page.evaluate(() => window.__game!.texts())).filter(t => t.scene === 'Story');
    expect(texts).toHaveLength(1);
    const [t] = texts;
    expect(t.text.replace(/\n/g, ' ')).toBe(sentence);
    expect(t.left).toBeGreaterThanOrEqual(0);
    expect(t.right).toBeLessThanOrEqual(GAME.WIDTH);
    expect(t.top).toBeGreaterThanOrEqual(STORY.BAND.Y);
    expect(t.bottom).toBeLessThanOrEqual(GAME.HEIGHT);
    expect(Math.abs((t.top - STORY.BAND.Y) - (GAME.HEIGHT - t.bottom))).toBeLessThanOrEqual(2);
}

test('the sentence shows alone in the middle of the band, all on screen', async ({ page }) => {
    await playFromTitle(page);
    await press(page, 'confirm');
    await sentenceInBand(page, TEXTS.sk.story.intro[0]);
});

test('from the results of the bear\'s run, Enter brings the dusk scene before the dusk forest, with its music', async ({ page }) => {
    test.setTimeout(60_000);
    await page.goto('/?play=bear');
    await page.waitForFunction(() => window.__game?.getState().chase != null);
    await page.evaluate(() => window.__game!.teleport(0, window.__game!.getState().chase!.length - 10));
    await page.waitForFunction(() => window.__game!.getState().scene === 'LevelComplete');
    await wait(page, RESULTS.INPUT_DELAY_MS);
    await press(page, 'confirm');
    await page.waitForFunction(() => window.__game!.getState().scene === 'Story');
    expect(await story(page)).toMatchObject({ id: 'dusk', line: 0 });
    expect((await state(page)).music.track).toBe(levelDef(levelOf('dusk')).music.key);
    await wait(page, STORY.INPUT_DELAY_MS);
    await press(page, 'back');
    await playing(page, levelOf('dusk'));
});

test('a replay (R on the results), "?play" and a level without a scene go straight into the level', async ({ page }) => {
    test.setTimeout(60_000);
    await finish(page, 2);
    await press(page, 'replay');
    await playing(page, 2);
    expect(await story(page)).toBeNull();

    await finish(page, 1);              // level 2 has no scene before it (it opens inside the level, M12 step 7)
    await press(page, 'confirm');
    await playing(page, 2);

    await finish(page, 2);              // nor has the bear's run (M13): straight on from the cave
    await press(page, 'confirm');
    await page.waitForFunction(n => window.__game!.getState().scene === 'Chase' && window.__game!.getState().levelNumber === n, levelOf('bear'));
    expect(await story(page)).toBeNull();
});

test.describe('in English', () => {
    test.use({ locale: 'en-US' });

    test('the intro speaks English', async ({ page }) => {
        await playFromTitle(page);
        expect(await story(page)).toMatchObject({ id: 'intro', lines: [...TEXTS.en.story.intro] });
        await press(page, 'confirm');
        await sentenceInBand(page, TEXTS.en.story.intro[0]);
    });
});
