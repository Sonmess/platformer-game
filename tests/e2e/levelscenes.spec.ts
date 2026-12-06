import { test, expect, type Page } from '@playwright/test';
import { ANIM, AUDIO, PLAYER, PROGRESS, SPEAKERS, STORY, TILE, levelOf } from '../../src/config/constants';

// The story seeds of the dusk forest and the dawn (M12 step 9; levels 4 and 6 since M13). The dusk forest opens out of the cave mouth: the cat walks out of the dark,
// looks round, a feather glints far off, and the blue bird (sitting ahead, there only for this scene) chirps and flies
// on; no line (the story scene before it says it). It ends on the shore: the bird lands on the boat's bow, chirps, says "chip chip chip", the
// cat chatters back and jumps into the boat (the level is over). The dawn opens with the cat in the boat: it hops onto the
// jetty, sniffs the air and smells home (no story scene before the dawn: this says it). The openings play on a new game
// and on the way from the level before; Esc skips.

const state = (page: Page) => page.evaluate(() => window.__game!.getState());
const wait = (page: Page, ms: number) => page.evaluate(d => window.__game!.wait(d), ms);
const press = (page: Page, key: 'confirm' | 'back' | 'right', ms = 50) =>
    page.evaluate(([k, m]) => window.__game!.press([k as 'confirm'], m as number), [key, ms] as const);
const birdOf = (s: Awaited<ReturnType<typeof state>>, id: string) => s.birds.find(b => b.id === id)!;
const CHATTER = SPEAKERS.cat.moodVoice!.chatter.map(v => v.key);
const BIRD_VOICE = SPEAKERS.bird.voice.map(v => v.key);

/** Level `n` unlocked, Play on the title: the story scene before it, if it has one (Esc), then the level on a new game. */
async function newGameAt (page: Page, n: number, story = true)
{
    // Saved in today's level list (M13): the version stops the old-save migration from moving it on.
    await page.addInitScript(([k, v, ok, ov]) => { localStorage.setItem(k, v); localStorage.setItem(ok, ov); },
        [PROGRESS.STORAGE_KEY, String(n), PROGRESS.ORDER_KEY, String(PROGRESS.INSERTED.at(-1)!.version)]);
    await page.goto('/');
    await page.waitForFunction(() => window.__game?.getState().scene === 'Title');
    await wait(page, 400);
    await press(page, 'confirm');
    await page.waitForFunction(() => ['Story', 'Game'].includes(window.__game!.getState().scene));
    expect((await state(page)).scene).toBe(story ? 'Story' : 'Game');
    if (story) {
        await wait(page, STORY.INPUT_DELAY_MS);
        await press(page, 'back');
    }
    await page.waitForFunction(n => window.__game!.getState().scene === 'Game' && window.__game!.getState().levelNumber === n, n);
}

/** Plays the scene to its end, noting what it saw on the way. */
async function watch (page: Page)
{
    const seen = { xs: [] as number[], lines: [] as { text: string; who: string; mood: string }[], anims: new Set<string>(), birds: new Set<string>(), flipInPose: new Set<boolean>() };
    let s = await state(page);
    while (s.cutscene && s.scene === 'Game') {
        const p = s.player!;
        seen.xs.push(p.x);
        seen.anims.add(p.anim);
        if (s.cutscene.pose) seen.flipInPose.add(p.flipX);
        for (const b of s.birds) seen.birds.add(`${b.id}:${b.phase}`);
        const line = s.cutscene.line;
        if (line && seen.lines.at(-1)?.text !== line.text) seen.lines.push({ text: line.text, who: line.who, mood: line.mood });
        expect(s.deaths).toBe(0);
        await wait(page, 40);
        s = await state(page);
    }
    return { seen, s };
}

test('the dusk forest opens out of the cave: the glint, the bird flies on, no line; then it plays', async ({ page }) => {
    test.setTimeout(60_000);
    await newGameAt(page, levelOf('dusk'));
    let s = await state(page);
    expect(s.cutscene).toMatchObject({ id: 'dusk-arrive' });
    const spawnX = s.checkpoint.x;
    expect(birdOf(s, 'bird-start')).toMatchObject({ phase: 'perched', visible: true });
    expect(birdOf(s, 'bird-boat')).toMatchObject({ phase: 'away', visible: false });     // that one comes later

    const { seen, s: end } = await watch(page);
    s = end;
    expect(seen.xs[0]).toBeLessThan(spawnX - 2 * TILE);              // it starts in the cave mouth…
    expect(Math.abs(s.player!.x - spawnX)).toBeLessThan(6);          // … and walks out to the spawn
    expect(seen.lines).toEqual([]);
    expect(s.cutsceneLog.glints).toBe(1);
    expect(s.cutsceneLog.cues.map(c => c.cue)).toEqual(['emerge', 'glint', 'bird-start:chirp', 'bird-start:off']);
    expect(seen.birds).toContain('bird-start:leaving');
    expect(s.sfx).toContain(AUDIO.SFX.CHIRP.key);

    // The controls are its own again; the bird flies out of sight.
    await wait(page, 1500);
    s = await state(page);
    expect(birdOf(s, 'bird-start')).toMatchObject({ phase: 'gone', visible: false });
    await press(page, 'right', 400);
    expect((await state(page)).player!.x).toBeGreaterThan(spawnX + TILE);
});

test('the dusk forest: Esc skips the opening — the cat at the spawn, the bird gone; "?play=dusk" has neither scene nor bird', async ({ page }) => {
    await newGameAt(page, levelOf('dusk'));
    await wait(page, 600);
    await press(page, 'back');
    await page.waitForFunction(() => window.__game!.getState().cutscene === null);
    let s = await state(page);
    expect(Math.abs(s.player!.x - s.checkpoint.x)).toBeLessThan(4);
    expect(s.player!.flipX).toBe(false);                             // facing the forest
    expect(birdOf(s, 'bird-start')).toMatchObject({ phase: 'gone', visible: false });

    await page.goto('/?play=dusk');
    await page.waitForFunction(() => window.__game?.getState().player?.onGround === true);
    s = await state(page);
    expect(s.cutscene).toBeNull();
    expect(birdOf(s, 'bird-start').visible).toBe(false);
});

test('the dusk forest ends with the bird on the boat: it chirps, the cat chatters back and jumps in', async ({ page }) => {
    test.setTimeout(60_000);
    await page.goto('/?play=dusk');
    await page.waitForFunction(() => window.__game?.getState().player?.onGround === true);
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [183.5 * TILE, 15 * TILE - PLAYER.HEIGHT / 2]);
    await wait(page, 200);
    await press(page, 'right', 300);
    await page.waitForFunction(() => window.__game!.getState().cutscene !== null);
    expect((await state(page)).cutscene).toMatchObject({ id: 'boat-bird' });

    const { seen, s } = await watch(page);
    expect(seen.birds).toEqual(new Set(['bird-start:away', 'bird-boat:away', 'bird-boat:arriving', 'bird-boat:perched']));
    expect(seen.lines).toEqual([{ text: 'birdChip', who: 'bird', mood: 'calm' }, { text: 'catChatter', who: 'cat', mood: 'chatter' }]);
    await page.waitForFunction(() => window.__game!.getState().scene === 'LevelComplete');
    const after = await state(page);
    expect(after.sfx).toContain(AUDIO.SFX.CHIRP.key);
    expect(after.sfx.some(k => BIRD_VOICE.includes(k))).toBe(true);
    expect(after.sfx.some(k => CHATTER.includes(k))).toBe(true);           // "ekekek" in its chattering voice
    expect(s.cutsceneLog.ended.at(-1)).toEqual({ id: 'boat-bird', skipped: false });
});

test('the dusk forest: Esc on the shore skips into the boat — the level is over', async ({ page }) => {
    await page.goto('/?play=dusk');
    await page.waitForFunction(() => window.__game?.getState().player?.onGround === true);
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [183.5 * TILE, 15 * TILE - PLAYER.HEIGHT / 2]);
    await wait(page, 200);
    await press(page, 'right', 300);
    await page.waitForFunction(() => window.__game!.getState().cutscene?.line?.text === 'birdChip');
    await press(page, 'back');
    await page.waitForFunction(() => window.__game!.getState().scene === 'LevelComplete');
    expect((await state(page)).cutsceneLog.ended.at(-1)).toEqual({ id: 'boat-bird', skipped: true });
});

test('the dawn opens with the hop off the boat, a sniff of the air and the line (no story scene first); then it plays', async ({ page }) => {
    test.setTimeout(60_000);
    await newGameAt(page, levelOf('dawn'), false);
    let s = await state(page);
    expect(s.cutscene).toMatchObject({ id: 'jetty-home' });
    const spawnX = s.checkpoint.x;
    const { seen, s: end } = await watch(page);
    s = end;
    expect(seen.xs[0]).toBeLessThan(spawnX - 2 * TILE);              // in the boat at first…
    expect(Math.abs(s.player!.x - spawnX)).toBeLessThan(10);         // … then on the jetty
    expect(seen.anims).toContain(ANIM.CAT_SNIFF);
    expect(seen.flipInPose).toEqual(new Set([false]));                 // it sniffs facing the forest (right)
    expect(seen.lines).toEqual([{ text: 'smellHome', who: 'cat', mood: 'happy' }]);
    expect(s.sfx).toContain(AUDIO.SFX.SNIFF.key);
    await press(page, 'right', 400);
    expect((await state(page)).player!.x).toBeGreaterThan(s.player!.x + TILE);
});
