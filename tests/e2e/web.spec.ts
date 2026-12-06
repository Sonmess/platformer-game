import { test, expect, type Page } from '@playwright/test';
import { AUDIO, FIREFLY, PLAYER, PROGRESS, SPEAKERS, STORY, TILE, levelOf } from '../../src/config/constants';
import { TEXTS } from '../../src/config/texts';

// The night's start (M14 step 10). On a new game (and on from the dusk forest) a story scene comes first: the blue bird
// vanishes into the deep woods, so dark the cat cannot see a step. In the level the cat walks a few steps into the dark,
// looks back, then ahead at the only light: the firefly caught in a spider web, which blocks the way. One claw swipe tears
// it; the firefly thanks the cat (speaker `firefly`, a voice like a tiny bell), and from then on it flies with it. Esc
// skips every part. "?play" starts with the web torn and the firefly free.

const NIGHT = levelOf('night');
const GROUND_Y = 15 * TILE - PLAYER.HEIGHT / 2;
const state = (page: Page) => page.evaluate(() => window.__game!.getState());
const wait = (page: Page, ms: number) => page.evaluate(d => window.__game!.wait(d), ms);
const press = (page: Page, key: 'confirm' | 'back' | 'right' | 'claw', ms = 50) =>
    page.evaluate(([k, m]) => window.__game!.press([k as 'confirm'], m as number), [key, ms] as const);
const FIREFLY_VOICE = SPEAKERS.firefly.voice.map(v => v.key);

/** The night unlocked, Play on the title: the story scene before it comes up (returned to the caller to play or skip). */
async function newGame (page: Page)
{
    await page.addInitScript(([k, v, ok, ov]) => { localStorage.setItem(k, v); localStorage.setItem(ok, ov); },
        [PROGRESS.STORAGE_KEY, String(NIGHT), PROGRESS.ORDER_KEY, String(PROGRESS.INSERTED.at(-1)!.version)]);
    await page.goto('/');
    await page.waitForFunction(() => window.__game?.getState().scene === 'Title');
    await wait(page, 400);
    await press(page, 'confirm');
    await page.waitForFunction(() => window.__game!.getState().scene === 'Story');
}

/** Esc on the story scene: the level starts with its opening. */
async function skipToOpening (page: Page)
{
    await wait(page, STORY.INPUT_DELAY_MS);
    await press(page, 'back');
    await page.waitForFunction(n => window.__game!.getState().scene === 'Game' && window.__game!.getState().levelNumber === n
        && window.__game!.getState().cutscene !== null, NIGHT);
}

/** Plays the little scene to its end, noting its lines (text, speaker) and that the firefly stayed in or out of the web. */
async function watch (page: Page)
{
    const lines: { text: string; who: string }[] = [];
    const caught = new Set<boolean>();
    let s = await state(page);
    while (s.cutscene) {
        const line = s.cutscene.line;
        if (line && lines.at(-1)?.text !== line.text) lines.push({ text: line.text, who: line.who });
        caught.add(s.firefly!.caught);
        expect(s.deaths).toBe(0);
        await wait(page, 40);
        s = await state(page);
    }
    return { lines, caught, s };
}

test('a new game: the story scene (the bird gone into the deep woods, the dark closing in), then the opening with the firefly caught in the web', async ({ page }) => {
    test.setTimeout(60_000);
    await newGame(page);
    let story = (await state(page)).story!;
    expect(story).toMatchObject({ id: 'night', line: 0, lines: TEXTS.sk.story.night });
    expect(story.shot!.set).toBe('woods');
    // It plays through (Enter shows a sentence whole, then the next); the dark grows over the second sentence.
    const dark0 = story.shot!.dark;
    await wait(page, STORY.INPUT_DELAY_MS);
    await press(page, 'confirm');
    await press(page, 'confirm');
    await page.waitForFunction(() => window.__game!.getState().story?.line === 1);
    await wait(page, 4000);
    story = (await state(page)).story!;
    expect(story.shot!.dark).toBeGreaterThan(dark0 + 0.3);
    expect(story.shot!.actors.cat.visible).toBe(true);
    await press(page, 'confirm');
    await press(page, 'confirm');
    await page.waitForFunction(() => window.__game!.getState().scene === 'Game' && window.__game!.getState().cutscene !== null);

    let s = await state(page);
    expect(s.cutscene!.id).toBe('night-web');
    expect(s.web).toMatchObject({ torn: false });
    expect(s.firefly).toMatchObject({ caught: true, phase: 'caught' });
    // Caught, it gives only a little light.
    expect(s.firefly!.radius).toBeLessThan(FIREFLY.LIGHT.RADIUS_PX * (FIREFLY.CAUGHT.LIGHT_SHARE + 0.1));
    expect(Math.abs(s.firefly!.x - s.web!.x)).toBeLessThanOrEqual(FIREFLY.CAUGHT.STRUGGLE_PX + 0.01);

    const { lines, caught, s: end } = await watch(page);
    s = end;
    expect(lines).toEqual([{ text: 'nightDark', who: 'cat' }]);
    expect([...caught]).toEqual([true]);
    expect(s.player!.x).toBeLessThan(s.web!.box.left);                    // it stopped short of the web, facing it
    expect(s.player!.flipX).toBe(false);
    expect(s.cutsceneLog.ended).toContainEqual({ id: 'night-web', skipped: false });
});

test('the web blocks the way; one claw swipe tears it, the firefly thanks the cat and then flies with it', async ({ page }) => {
    test.setTimeout(60_000);
    await newGame(page);
    await skipToOpening(page);
    await press(page, 'back');                                                   // Esc skips the opening too
    await page.waitForFunction(() => window.__game!.getState().cutscene === null);
    let s = await state(page);
    expect(s.cutsceneLog.ended).toContainEqual({ id: 'night-web', skipped: true });
    expect(s.firefly!.caught).toBe(true);

    // Walking on: the web stops the cat (a jump does not get over it either).
    await page.evaluate(() => window.__game!.hold(['right']));
    await wait(page, 900);
    s = await state(page);
    expect(s.player!.x + PLAYER.WIDTH / 2).toBeLessThanOrEqual(s.web!.box.left + 1);
    await page.evaluate(() => window.__game!.press(['jump'], 200));
    await wait(page, 800);
    s = await state(page);
    expect(s.player!.x + PLAYER.WIDTH / 2).toBeLessThanOrEqual(s.web!.box.left + 1);
    await page.evaluate(() => window.__game!.release(['right']));
    await page.waitForFunction(() => window.__game!.getState().player!.onGround);

    // The claw: torn, the firefly out, the thanks.
    await press(page, 'claw');
    await page.waitForFunction(() => window.__game!.getState().cutscene?.id === 'firefly-free');
    s = await state(page);
    expect(s.web!.torn).toBe(true);
    expect(s.firefly!.caught).toBe(false);
    expect(s.sfx).toContain(AUDIO.SFX.WEB_TEAR.key);
    const { lines, s: end } = await watch(page);
    s = end;
    expect(lines).toEqual([
        { text: 'fireflyThanks', who: 'firefly' }, { text: 'fireflyHome', who: 'cat' }, { text: 'fireflyTogether', who: 'firefly' }
    ]);
    expect(s.sfx.some(k => FIREFLY_VOICE.includes(k))).toBe(true);              // it speaks with its own little bells
    expect(s.cutsceneLog.ended).toContainEqual({ id: 'firefly-free', skipped: false });

    // On through the torn web (not as far as the spider beyond it), the firefly with the cat, its light whole again.
    await press(page, 'right', 350);
    await wait(page, 600);
    s = await state(page);
    expect(s.deaths).toBe(0);
    expect(s.player!.x).toBeGreaterThan(s.web!.box.right);
    expect(s.firefly!.phase).toBe('following');
    expect(Math.abs(s.firefly!.x - s.player!.x)).toBeLessThan(3 * TILE);
    expect(s.firefly!.radius).toBeGreaterThan(FIREFLY.LIGHT.RADIUS_PX * (1 - FIREFLY.LIGHT.PULSE) - 0.01);
});

test('Esc skips the firefly\'s thanks; it flies with the cat all the same', async ({ page }) => {
    test.setTimeout(60_000);
    await newGame(page);
    await skipToOpening(page);
    await press(page, 'back');
    await page.waitForFunction(() => window.__game!.getState().cutscene === null);
    const web = (await state(page)).web!;
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [web.box.left - PLAYER.WIDTH / 2 - 2, GROUND_Y]);
    await wait(page, 200);
    await press(page, 'claw');
    await page.waitForFunction(() => window.__game!.getState().cutscene?.id === 'firefly-free');
    await press(page, 'back');
    await page.waitForFunction(() => window.__game!.getState().cutscene === null);
    let s = await state(page);
    expect(s.cutsceneLog.ended).toContainEqual({ id: 'firefly-free', skipped: true });
    await press(page, 'right', 350);
    await wait(page, 600);
    s = await state(page);
    expect(s.deaths).toBe(0);
    expect(s.player!.x).toBeGreaterThan(web.box.right);
    expect(s.firefly).toMatchObject({ caught: false, phase: 'following' });
});

test('"?play" starts with the web torn and the firefly free: the way is open', async ({ page }) => {
    await page.goto(`/?play=${NIGHT}`);
    await page.waitForFunction(() => window.__game?.getState().player?.onGround === true);
    let s = await state(page);
    expect(s.cutscene).toBeNull();
    expect(s.web).toMatchObject({ torn: true });
    expect(s.firefly).toMatchObject({ caught: false });
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [s.web!.box.left - 2 * TILE, GROUND_Y]);
    await press(page, 'right', 500);
    await wait(page, 200);
    s = await state(page);
    expect(s.player!.x).toBeGreaterThan(s.web!.box.right);
});
