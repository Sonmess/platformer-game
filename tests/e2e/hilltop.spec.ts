import { test, expect, type Page } from '@playwright/test';
import { AUDIO, BIRD_PROP, RESULTS, STORY, TILE, levelOf } from '../../src/config/constants';
import { TEXTS } from '../../src/config/texts';
import { landmarks } from './landmarks';

// The hill's story (M15 step 9). Before the hill a story scene (the river grew calm, the boat bumped against the shore,
// the hill, a paling sky) on the way in from the river's results or the title, never on a replay. On the way up the blue
// bird waits: on the spruce's tip, on the cliff's boulder, on the wall's boulder; it chirps as the cat comes near and flies
// on to the next perch; the last one (on the meadow's boulder) flies off up the hill on its own. On the hilltop a scene
// (past the ravine's vine; since 2026-12-18 no owl, it leads into the sled ride): the cat walks to the old signpost,
// smoke rises from a chimney in the valley, the bird flies in onto the sign, the cat reads it ("This way home"), the
// bird flies down and the cat follows it into the goal (the level is over). Esc skips it, with the same end.

const HILL = levelOf('hill');
const L = landmarks(HILL);
const state = (page: Page) => page.evaluate(() => window.__game!.getState());
const wait = (page: Page, ms: number) => page.evaluate(d => window.__game!.wait(d), ms);
const birdOf = (s: Awaited<ReturnType<typeof state>>, id: string) => s.birds.find(b => b.id === id)!;
const scene = L.SCENES.find(s => s.script === 'hill-top')!;

async function play (page: Page): Promise<void>
{
    await page.goto('/?play=hill');
    await page.waitForFunction(() => window.__game?.getState().player?.onGround === true);
}

/** Drops the cat into the hilltop scene's zone from above (it starts once the cat has landed in it). */
async function dropOnTop (page: Page): Promise<void>
{
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [scene.x + TILE / 2, scene.y - TILE]);
    await page.waitForFunction(() => window.__game!.getState().cutscene?.id === 'hill-top');
}

test('the story scene before the hill on the way in from the river\'s results; a replay of the hill goes straight in', async ({ page }) => {
    await page.goto('/?play=river');
    await page.waitForFunction(() => window.__game?.getState().river != null);
    await page.evaluate(() => window.__game!.teleport(0, window.__game!.getState().river!.length - 10));
    await page.waitForFunction(() => window.__game!.getState().scene === 'LevelComplete');
    await wait(page, RESULTS.INPUT_DELAY_MS);
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => window.__game!.getState().scene === 'Story');
    expect((await state(page)).story).toMatchObject({ id: 'hill', line: 0, lines: TEXTS.sk.story.hill });
    await wait(page, STORY.INPUT_DELAY_MS);
    await page.evaluate(() => window.__game!.press(['back'], 50));
    await page.waitForFunction(n => window.__game!.getState().scene === 'Game' && window.__game!.getState().levelNumber === n, HILL);
    // To the hill's results, then R: the hill again, with no story scene first (nor its opening).
    await page.evaluate(() => window.__game!.press(['back'], 50));      // skip the opening
    await page.waitForFunction(() => window.__game!.getState().cutscene === null);
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [L.GOAL.x, L.GOAL.y]);
    await page.waitForFunction(() => window.__game!.getState().scene === 'LevelComplete');
    await wait(page, RESULTS.INPUT_DELAY_MS);
    await page.evaluate(() => window.__game!.press(['replay'], 100));
    const scenes = new Set<string>();
    for (let i = 0; i < 20; i++) {
        const s = await state(page);
        scenes.add(s.scene);
        if (s.scene === 'Game' && s.levelNumber === HILL) break;
        await wait(page, 50);
    }
    expect(scenes.has('Story')).toBe(false);
    await page.waitForFunction(n => window.__game!.getState().scene === 'Game' && window.__game!.getState().levelNumber === n, HILL);
    expect((await state(page)).cutscene).toBeNull();
});

test('the bird waits on the way up: it chirps as the cat comes near and flies on to the next perch; the last flies off up the hill', async ({ page }) => {
    await play(page);
    const chain = ['wait-1', 'wait-2', 'wait-3'];
    let s = await state(page);
    expect(birdOf(s, 'wait-1')).toMatchObject({ phase: 'perched', visible: true, wait: 'waiting' });
    for (const id of [...chain.slice(1), 'hill-top']) expect(birdOf(s, id)).toMatchObject({ visible: false });
    for (let i = 0; i < 2; i++) {
        const perch = L.BIRDS.find(b => b.id === chain[i])!;
        const before = s.sfx.filter(k => k === AUDIO.SFX.CHIRP.key).length;
        // Near it (on the ground just before its perch): a chirp, then off toward the next perch.
        await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [perch.x - BIRD_PROP.WAIT.NEAR_X + 8, perch.y + 40]);
        await page.waitForFunction(id => window.__game!.getState().birds.find(b => b.id === id)!.phase === 'leaving', chain[i]);
        s = await state(page);
        expect(s.sfx.filter(k => k === AUDIO.SFX.CHIRP.key).length).toBe(before + 1);
        expect(birdOf(s, chain[i + 1])).toMatchObject({ visible: false });                // not there before the bird is
        await page.waitForFunction(id => window.__game!.getState().birds.find(b => b.id === id)!.phase === 'gone', chain[i]);
        s = await state(page);
        const next = L.BIRDS.find(b => b.id === chain[i + 1])!;
        expect(birdOf(s, chain[i + 1])).toMatchObject({ phase: 'perched', visible: true, x: next.x, y: next.y });
    }
    // The last one: off up the hill, and nobody takes its place (the hilltop's bird comes in the scene).
    const last = L.BIRDS.find(b => b.id === 'wait-3')!;
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [last.x - BIRD_PROP.WAIT.NEAR_X + 8, last.y + 40]);
    await page.waitForFunction(() => window.__game!.getState().birds.find(b => b.id === 'wait-3')!.phase === 'gone');
    expect(birdOf(await state(page), 'hill-top')).toMatchObject({ visible: false });
});

test('the hilltop: to the signpost; the smoke; the bird flies in onto the sign; the cat reads it; the bird flies down, the cat after it into the goal', async ({ page }) => {
    test.setTimeout(60_000);
    await play(page);
    await dropOnTop(page);
    const perch = L.BIRDS.find(b => b.id === 'hill-top')!;
    const seen = { bird: new Set<string>(), perched: [] as { x: number; y: number }[], lines: [] as string[], smoke: false, xs: [] as number[], sfx: new Set<string>() };
    let s = await state(page);
    expect(s.hilltopOwl).toBeNull();                                               // no owl on the top since 2026-12-18
    expect(s.smoke).toMatchObject({ on: false, particles: 0 });
    while (s.scene === 'Game' && s.cutscene) {
        const b = birdOf(s, 'hill-top');
        seen.bird.add(b.phase);
        if (b.phase === 'perched') seen.perched.push({ x: b.x, y: b.y });
        if (s.smoke!.on && s.smoke!.particles > 0) seen.smoke = true;
        const line = s.cutscene.line;
        if (line && seen.lines.at(-1) !== `${line.who}:${line.text}`) {
            seen.lines.push(`${line.who}:${line.text}`);
            expect(b.phase).toBe('perched');                                       // it sits on the sign while the cat reads
        }
        seen.xs.push(s.player!.x);
        for (const k of s.sfx) seen.sfx.add(k);           // the log keeps only the last few
        expect(s.deaths).toBe(0);
        await wait(page, 40);
        s = await state(page);
    }
    await page.waitForFunction(() => window.__game!.getState().scene === 'LevelComplete');
    s = await state(page);
    expect(seen.lines).toEqual(['cat:hillSign']);
    expect([...seen.bird]).toEqual(expect.arrayContaining(['arriving', 'perched', 'leaving']));
    for (const p of seen.perched) expect(p).toEqual({ x: perch.x, y: perch.y });  // on the sign
    expect(seen.smoke).toBe(true);
    expect(Math.min(...seen.xs)).toBeGreaterThan(scene.x - TILE);                   // to the sign, then on into the goal
    expect(seen.sfx.has(AUDIO.SFX.CHIRP.key)).toBe(true);
    expect(s.cutsceneLog.ended.at(-1)).toEqual({ id: 'hill-top', skipped: false });
});

test('skipping the hilltop scene ends the same: the bird gone, the smoke rising, the level complete', async ({ page }) => {
    await play(page);
    await dropOnTop(page);
    await wait(page, 300);
    await page.evaluate(() => window.__game!.press(['back'], 50));
    await page.waitForFunction(() => window.__game!.getState().scene === 'LevelComplete');
    const s = await state(page);
    expect(s.cutsceneLog.ended.at(-1)).toEqual({ id: 'hill-top', skipped: true });
    expect(s.cutsceneLog.cues.filter(c => c.skipped).map(c => c.cue)).toEqual(expect.arrayContaining(['smoke', 'hill-top:in', 'hill-top:off']));
    expect(s.deaths).toBe(0);
});
