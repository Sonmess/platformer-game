import { test, expect, type Page } from '@playwright/test';
import { landmarks } from './landmarks';
import { ANIM, AUDIO, CAVE_SIGNS, PLAYER, PROGRESS, SPEAKERS, STORY, TILE, levelOf } from '../../src/config/constants';

// The story seeds of the dusk forest and the dawn (M12 step 9; levels 4 and 6 since M13). The dusk forest opens out of the cave mouth: the cat walks out of the dark,
// looks round, a feather glints far off, and the blue bird (sitting ahead, there only for this scene) chirps and flies
// on; no line (the story scene before it says it). It ends on the shore: the bird lands on the boat's bow, chirps, says "chip chip chip", the
// cat chatters back and jumps into the boat (the level is over). The dawn opens at the foot of the hill the cat has just
// come down (M15; on the jetty until then): it slides down the last dewy bank (2026-12-19), sniffs the air and smells home
// (no story scene before the dawn: this says it).
// The hill (M15 step 3) opens with the cat in the boat at the jetty: it hops out, the firefly comes off the lantern, says
// goodbye and flies home to its swarm, the bird chirps and flies up the hill, an owl hoots far off. The openings play on a
// new game and on the way from the level before; Esc skips.

const state = (page: Page) => page.evaluate(() => window.__game!.getState());
const wait = (page: Page, ms: number) => page.evaluate(d => window.__game!.wait(d), ms);
const press = (page: Page, key: 'confirm' | 'back' | 'right', ms = 50) =>
    page.evaluate(([k, m]) => window.__game!.press([k as 'confirm'], m as number), [key, ms] as const);
const birdOf = (s: Awaited<ReturnType<typeof state>>, id: string) => s.birds.find(b => b.id === id)!;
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
    const seen = { xs: [] as number[], lines: [] as { text: string; who: string; mood: string }[], anims: new Set<string>(), birds: new Set<string>(), flipInPose: new Set<boolean>(), firefly: new Set<string>(),
        sfx: new Set<string>() };     // every sound of the scene (the log keeps only the last AUDIO.LOG_SIZE)
    let s = await state(page);
    while (s.cutscene && s.scene === 'Game') {
        const p = s.player!;
        seen.xs.push(p.x);
        seen.anims.add(p.anim);
        if (s.cutscene.pose) seen.flipInPose.add(p.flipX);
        for (const b of s.birds) seen.birds.add(`${b.id}:${b.phase}`);
        if (s.firefly) seen.firefly.add(s.firefly.phase);
        for (const k of s.sfx) seen.sfx.add(k);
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
    expect(birdOf(s, 'bird-woods')).toMatchObject({ phase: 'away', visible: false });    // that one comes later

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

test('the dusk forest ends at the deep woods (M14): the bird lands, chirps and flies off into them; the cat calls after it and walks into the dark', async ({ page }) => {
    test.setTimeout(60_000);
    await page.goto('/?play=dusk');
    await page.waitForFunction(() => window.__game?.getState().player?.onGround === true);
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [309.5 * TILE, 15 * TILE - PLAYER.HEIGHT / 2]);
    await wait(page, 200);
    expect(birdOf(await state(page), 'bird-woods').phase).toBe('away');      // before the scene (it is away only for the short walk in it)
    await press(page, 'right', 300);
    await page.waitForFunction(() => window.__game!.getState().cutscene !== null);
    expect((await state(page)).cutscene).toMatchObject({ id: 'bird-woods' });

    const { seen, s } = await watch(page);
    expect([...seen.birds]).toEqual(expect.arrayContaining(['bird-woods:arriving', 'bird-woods:perched', 'bird-woods:leaving']));
    expect(seen.lines).toEqual([{ text: 'birdChip', who: 'bird', mood: 'calm' }, { text: 'darkWoods', who: 'cat', mood: 'sad' }]);
    await page.waitForFunction(() => window.__game!.getState().scene === 'LevelComplete');
    const after = await state(page);
    expect(after.sfx).toContain(AUDIO.SFX.CHIRP.key);
    expect(after.sfx.some(k => BIRD_VOICE.includes(k))).toBe(true);
    expect(s.cutsceneLog.ended.at(-1)).toEqual({ id: 'bird-woods', skipped: false });
});

test('the dusk forest: Esc before the deep woods skips into them — the level is over', async ({ page }) => {
    await page.goto('/?play=dusk');
    await page.waitForFunction(() => window.__game?.getState().player?.onGround === true);
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [309.5 * TILE, 15 * TILE - PLAYER.HEIGHT / 2]);
    await wait(page, 200);
    await press(page, 'right', 300);
    await page.waitForFunction(() => window.__game!.getState().cutscene?.line?.text === 'birdChip');
    await press(page, 'back');
    await page.waitForFunction(() => window.__game!.getState().scene === 'LevelComplete');
    expect((await state(page)).cutsceneLog.ended.at(-1)).toEqual({ id: 'bird-woods', skipped: true });
});

test('the cave ends at the dark tunnel (2026-12-11): the bird waits by it, chirps and flies in; the cat calls after it and runs in', async ({ page }) => {
    test.setTimeout(60_000);
    await page.goto('/?play=cave');
    await page.waitForFunction(() => window.__game?.getState().player?.onGround === true);
    expect(birdOf(await state(page), 'cave-end')).toMatchObject({ phase: 'perched', visible: true });     // there all level
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [280 * TILE, 15 * TILE - PLAYER.HEIGHT / 2]);
    await wait(page, 200);
    await press(page, 'right', 300);
    await page.waitForFunction(() => window.__game!.getState().cutscene !== null);
    expect((await state(page)).cutscene).toMatchObject({ id: 'cave-bird' });

    const { seen, s } = await watch(page);
    expect([...seen.birds]).toEqual(expect.arrayContaining(['cave-end:leaving']));
    expect(seen.lines).toEqual([{ text: 'birdChip', who: 'bird', mood: 'calm' }, { text: 'caveBird', who: 'cat', mood: 'calm' }]);
    await page.waitForFunction(() => window.__game!.getState().scene === 'LevelComplete');
    expect((await state(page)).sfx).toContain(AUDIO.SFX.CHIRP.key);
    expect(s.cutsceneLog.ended.at(-1)).toEqual({ id: 'cave-bird', skipped: false });
});

test('before the cave\'s tunnel, signs of the bear (2026-12-11): bones, claw marks, fur, branches; it snores in there, louder nearer, and nobody says a word', async ({ page }) => {
    test.setTimeout(60_000);
    await page.goto('/?play=cave');
    await page.waitForFunction(() => window.__game?.getState().player?.onGround === true);
    let s = await state(page);
    expect(s.props.map(p => p.name).sort()).toEqual(['bear-bones', 'bear-branches', 'bear-claws', 'bear-claws', 'bear-fur']);
    expect(s.caveSnore).toEqual({ count: 0, last: null });
    const at = (col: number) => page.evaluate(([x, y]) => window.__game!.teleport(x, y), [col * TILE, 15 * TILE - PLAYER.HEIGHT / 2]);
    await at(260.5);                                                             // by the last campfire: too far to hear
    await wait(page, CAVE_SIGNS.SNORE.EVERY_MS + 300);
    expect((await state(page)).caveSnore!.count).toBe(0);
    await at(279.6);                                                             // past the crumbles, just before the scene
    await page.waitForFunction(() => window.__game!.getState().caveSnore!.count >= 1);
    s = await state(page);
    expect(s.caveSnore!.last).toBeGreaterThan(0.6);
    expect(s.caveSnore!.last).toBeLessThanOrEqual(1);
    expect(s.sfx).toContain(AUDIO.SFX.SNORE.key);
    expect(s.cutscene).toBeNull();                                               // world building only: no line
    expect(s.deaths).toBe(0);
});

test('the dawn opens with the slide down the hill\'s last bank, then a sniff of the air and the line (no story scene first, no boat); then it plays', async ({ page }) => {
    test.setTimeout(60_000);
    await newGameAt(page, levelOf('dawn'), false);
    let s = await state(page);
    expect(s.cutscene).toMatchObject({ id: 'dawn-home' });
    const spawnX = s.checkpoint.x;
    const { seen, s: end } = await watch(page);
    s = end;
    expect(seen.xs[0]).toBeLessThan(spawnX - 4 * TILE);                // high up the bank at first (the slide: slide.spec.ts)…
    const landed = seen.xs.findIndex(x => Math.abs(x - spawnX) < 4);
    expect(landed).toBeGreaterThan(0);
    expect(seen.xs.slice(landed).every(x => Math.abs(x - spawnX) < 4)).toBe(true);     // … then it stays where it landed
    expect(seen.anims).toContain(ANIM.CAT_SNIFF);
    expect(seen.flipInPose).toEqual(new Set([false]));                 // it sniffs facing the forest (right)
    expect(seen.lines).toEqual([{ text: 'smellHome', who: 'cat', mood: 'happy' }]);
    expect(s.sfx).toContain(AUDIO.SFX.SNIFF.key);
    await press(page, 'right', 400);
    expect((await state(page)).player!.x).toBeGreaterThan(s.player!.x + TILE);
});

test('the hill opens at the jetty: out of the boat, the firefly\'s goodbye, the bird up the hill, a far owl; then it plays', async ({ page }) => {
    test.setTimeout(60_000);
    await newGameAt(page, levelOf('hill'));
    let s = await state(page);
    expect(s.cutscene).toMatchObject({ id: 'hill-landing' });
    expect(s.firefly).toMatchObject({ phase: 'perched', fade: 1 });                 // on the boat's lantern
    expect(birdOf(s, 'hill-start')).toMatchObject({ phase: 'perched', visible: true });
    const spawnX = s.checkpoint.x;
    const { seen, s: end } = await watch(page);
    s = end;
    expect(seen.xs[0]).toBeLessThan(spawnX - 2 * TILE);              // in the boat at first…
    expect(Math.abs(s.player!.x - spawnX)).toBeLessThan(10);         // … then on the jetty
    expect(seen.lines).toEqual([
        { text: 'fireflyBye', who: 'firefly', mood: 'calm' },
        { text: 'catThanksFirefly', who: 'cat', mood: 'happy' },
        { text: 'birdChip', who: 'bird', mood: 'calm' },
        { text: 'hillHigh', who: 'cat', mood: 'sad' },
        { text: 'hillGuard', who: 'cat', mood: 'sad' }
    ]);
    expect([...seen.firefly]).toEqual(expect.arrayContaining(['perched', 'following', 'leaving']));
    expect(s.firefly).toMatchObject({ phase: 'gone', fade: 0 });                    // home to its swarm
    expect(birdOf(s, 'hill-start')).toMatchObject({ visible: false });              // up the hill
    expect([...seen.sfx]).toContain(AUDIO.SFX.CHIME.key);
    expect([...seen.sfx]).toContain(AUDIO.SFX.HOOT.key);
    await press(page, 'right', 400);
    expect((await state(page)).player!.x).toBeGreaterThan(s.player!.x + TILE);
});

test('skipping the hill\'s opening ends the same: the cat at the spawn, the firefly gone home, the bird gone; "?play" has neither', async ({ page }) => {
    await newGameAt(page, levelOf('hill'));
    await wait(page, 300);
    await press(page, 'back');
    await page.waitForFunction(() => window.__game!.getState().cutscene === null);
    let s = await state(page);
    expect(Math.abs(s.player!.x - s.checkpoint.x)).toBeLessThan(2);
    expect(s.firefly).toMatchObject({ phase: 'gone', fade: 0 });
    expect(birdOf(s, 'hill-start')).toMatchObject({ visible: false });
    expect(s.cutsceneLog.ended.at(-1)).toEqual({ id: 'hill-landing', skipped: true });
    await page.goto('/?play=hill');
    await page.waitForFunction(() => window.__game?.getState().player?.onGround === true);
    s = await state(page);
    expect(s.cutscene).toBeNull();
    expect(s.firefly).toMatchObject({ phase: 'gone', fade: 0 });
    expect(birdOf(s, 'hill-start')).toMatchObject({ visible: false });
});

// The sled ride (M16 step 10): no story scene before it. It opens on the summit with the cat on foot by the old sled: to
// the edge by the signpost, a look down the hill at the smoke, the bird flies onto the sled and chirps, the cat finds the
// sled, the bird flies off down the hill, the cat pushes the sled to the spawn and jumps on. At the foot the sled stops
// dead in the leaves, the cat flies out, shakes the leaves off, the bird flies off toward the smoke, the cat walks home
// into the goal. An owl hoots once from the woods below on the way.
test.describe('the sled ride', () => {
    const SLEDN = levelOf('sled');
    const L = landmarks(SLEDN);
    const parked = L.PLACES['sled-parked'];

    test('it opens on the summit: the old sled, the look down, the bird on the sled, pushed to the spawn and on it; then it rides', async ({ page }) => {
        test.setTimeout(60_000);
        await newGameAt(page, SLEDN, false);
        let s = await state(page);
        expect(s.cutscene).toMatchObject({ id: 'sled-find' });
        expect(s.sled).toBeNull();                                          // on foot
        expect(s.parkedSled).toMatchObject({ x: parked.x });
        expect(s.props.map(p => p.name)).toContain('signpost');
        const spawnX = s.checkpoint.x;
        const pushed: number[] = [];
        const seenParked = async () => { const p = (await state(page)).parkedSled; if (p) pushed.push(p.x); };
        const { seen, s: end } = await (async () => {
            const w = watch(page);
            for (let i = 0; i < 1000 && (await state(page)).cutscene; i++) { await seenParked(); await wait(page, 60); }
            return w;
        })();
        s = end;
        expect(seen.lines).toEqual([
            { text: 'sledFar', who: 'cat', mood: 'sad' },
            { text: 'birdChip', who: 'bird', mood: 'calm' },
            { text: 'sledFound', who: 'cat', mood: 'happy' }
        ]);
        expect([...seen.birds]).toEqual(expect.arrayContaining(['sled-find:perched', 'sled-find:leaving']));
        expect(Math.max(...pushed)).toBeGreaterThan(parked.x + TILE);       // pushed along toward the spawn
        expect(s.cutsceneLog.ended.at(-1)).toEqual({ id: 'sled-find', skipped: false });
        expect(s.parkedSled).toBeNull();
        expect(s.sled).toMatchObject({ onGround: true, speed: 0 });         // on it, at rest at the spawn
        expect(Math.abs(s.sled!.x - spawnX)).toBeLessThan(2);
        await press(page, 'right', 600);
        expect((await state(page)).sled!.x).toBeGreaterThan(spawnX + TILE);
    });

    test('Esc skips the opening: on the sled at the spawn, the old sled and the bird gone', async ({ page }) => {
        await newGameAt(page, SLEDN, false);
        await wait(page, 600);
        await press(page, 'back');
        await page.waitForFunction(() => window.__game!.getState().cutscene === null);
        const s = await state(page);
        expect(s.cutsceneLog.ended.at(-1)).toEqual({ id: 'sled-find', skipped: true });
        expect(s.parkedSled).toBeNull();
        expect(Math.abs(s.sled!.x - s.checkpoint.x)).toBeLessThan(2);
        expect(birdOf(s, 'sled-find')).toMatchObject({ visible: false });
    });

    test('with ?play no opening: on the sled at the spawn from the start', async ({ page }) => {
        await page.goto('/?play=sled');
        await page.waitForFunction(() => window.__game?.getState().sled?.onGround === true);
        const s = await state(page);
        expect(s.cutscene).toBeNull();
        expect(s.parkedSled).toBeNull();
        expect(Math.abs(s.sled!.x - s.checkpoint.x)).toBeLessThan(2);
    });

    /** Sled at rest on the ground `tiles` past the last pit before `x` (the last jump's, by the leaves), the track cleared. */
    const pastTheLastPit = (page: Page, x: number, tiles: number) => page.evaluate(([to, n]) => {
        const g = window.__game!;
        g.setSledThings([]); g.setCrossers([]); g.setSnowCaps([]);
        let at = to;
        while (g.surfaceAt(at) !== null) at -= 8;
        at += n * 16;
        g.teleport(at, g.surfaceAt(at)!.y - 7);
    }, [x, tiles] as const);
    /** On the foot (past the last pit), pushing on into the scene at the leaves. */
    const rideToTheLeaves = async (page: Page) => {
        await page.goto('/?play=sled&at=G');
        await page.waitForFunction(() => window.__game?.getState().sled?.onGround === true);
        await pastTheLastPit(page, L.PROPS.find(p => p.name === 'leaves')!.x, 3);
        await page.waitForFunction(() => window.__game!.getState().sled?.onGround === true);
        await page.evaluate(() => window.__game!.hold(['right']));
        await page.waitForFunction(() => window.__game!.getState().cutscene !== null, null, { timeout: 30_000 });
        await page.evaluate(() => window.__game!.release(['right']));
    };

    test('an owl hoots from the woods below as the sled passes on the melting snow', async ({ page }) => {
        const cue = L.CUES.find(c => c.cue === 'owl-far')!;
        await page.goto('/?play=sled&at=D');
        await page.waitForFunction(() => window.__game?.getState().sled?.onGround === true);
        await page.evaluate(x => { const g = window.__game!; g.setSledThings([]); g.setCrossers([]); g.setSnowCaps([]); g.teleport(x, g.surfaceAt(x)!.y - 7); }, cue.x - 3 * TILE);
        await page.waitForFunction(() => window.__game!.getState().sled?.onGround === true);
        await page.evaluate(() => window.__game!.hold(['right']));
        const heard = (await (await page.waitForFunction(x => {
            const st = window.__game!.getState(), w = window as unknown as { heard?: Set<string> };
            w.heard ??= new Set();
            for (const k of st.sfx) w.heard.add(k);
            return st.sled!.x > x ? [...w.heard] : null;
        }, cue.x + cue.width + 2 * TILE, { timeout: 20_000, polling: 50 })).jsonValue()) as string[];
        await page.evaluate(() => window.__game!.release(['right']));
        expect(heard).toContain(AUDIO.SFX.HOOT.key);
        expect((await state(page)).cutscene).toBeNull();                    // a sound only
    });

    test('at the foot the sled stops in the leaves, the cat flies out, shakes, the bird flies off; it walks into the goal', async ({ page }) => {
        test.setTimeout(60_000);
        await rideToTheLeaves(page);
        let s = await state(page);
        expect(s.cutscene).toMatchObject({ id: 'sled-end' });
        const { seen, s: end } = await watch(page);
        s = end;
        expect(seen.anims).toContain(ANIM.CAT_SHAKE);
        expect(seen.lines).toEqual([{ text: 'sledLeaves', who: 'cat', mood: 'happy' }]);
        expect([...seen.birds]).toEqual(expect.arrayContaining(['sled-end:perched', 'sled-end:leaving']));
        const leaves = L.PROPS.find(p => p.name === 'leaves')!;
        expect(Math.max(...seen.xs)).toBeGreaterThan(leaves.x + 22);         // out over the pile
        await page.waitForFunction(() => window.__game!.getState().scene === 'LevelComplete');
        expect((await state(page)).deaths).toBe(0);
    });

    test('Esc skips the end: the sled left in the leaves, the level done', async ({ page }) => {
        await rideToTheLeaves(page);
        const s = await state(page);
        expect(s.parkedSled).not.toBeNull();
        expect(s.sled).toBeNull();
        await press(page, 'back');
        await page.waitForFunction(() => window.__game!.getState().scene === 'LevelComplete');
    });
});
