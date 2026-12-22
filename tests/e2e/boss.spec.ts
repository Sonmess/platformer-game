import { test, expect, type Page } from '@playwright/test';
import { AUDIO, LEVELS, OWL_BOSS, PLAYER, SETTINGS, TILE, levelOf } from '../../src/config/constants';
import { landmarks } from './landmarks';
import { fightOwl, installOwlBot } from './owlBot';

// The owl boss before the cottage (M7 step 8b; reworked 2026-12-20): walking into the arena locks the screen and closes
// it. The owl attacks in a pattern by life: swoops (an arrow at the edge, a mark, through the spot), cone throws (5–8
// cones, a shadow growing under each; the cat keeps out from under them — the arena is open, no ledges, since 2026-12-20)
// and slams (a mark; dazed in the ground, the only time the claw hurts it). Three claws take a life. If the cat dies, the life it is on starts over; the lives it lost stay lost.

const DAWN_N = levelOf('dawn');
const L = landmarks(DAWN_N);
const ARENA = L.ARENA!;
const DAWN = LEVELS[DAWN_N - 1];
const GROUND_Y = 15 * TILE - PLAYER.HEIGHT / 2;
// The yarn ball before the arena (2026-12-20: on easy only, back after a death); the tests that want a small cat
// start past it, just outside the arena.
const BOSS_YARN = L.YARNS.find(y => y.x > ARENA.x - 4 * TILE && y.x < ARENA.x)!;
const OUTSIDE_X = ARENA.x - TILE / 2;
const CHECKPOINT_X = Math.max(...L.CHECKPOINTS.map(c => c.x).filter(x => x < ARENA.x)) + TILE / 2;

/** Lights the checkpoint before the arena (a cat put past it would come back at the level's start), then stands past the yarn. */
async function toArenaDoor (page: Page)
{
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [CHECKPOINT_X, GROUND_Y]);
    await page.waitForFunction(x => window.__game!.getState().checkpoint.x >= x - 16, CHECKPOINT_X);
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [OUTSIDE_X, GROUND_Y]);
}

const state = (page: Page) => page.evaluate(() => window.__game!.getState());
const wait = (page: Page, ms: number) => page.evaluate(m => window.__game!.wait(m), ms);
const bot = {
    dodge: (page: Page) => page.evaluate(() => window.__owlBot.dodge()),
    claw: (page: Page, times?: number) => page.evaluate(n => window.__owlBot.claw(n ?? undefined), times ?? null),
    dodgeCones: (page: Page) => page.evaluate(() => window.__owlBot.dodgeCones())
};

test.beforeEach(async ({ page }) => {
    await page.addInitScript(installOwlBot);
    await page.goto('/?play=dawn');
    await page.waitForFunction(() => window.__game?.getState().player?.onGround === true);
});

/** From just outside the arena (past the yarn ball), walks in until the walls close; skips the owl's scene (Esc) unless `intro`; then the fight is on. */
async function enterArena (page: Page, intro = false)
{
    await toArenaDoor(page);
    await wait(page, 300);
    await page.evaluate(() => window.__game!.hold(['right']));
    await page.waitForFunction(() => window.__game!.getState().boss!.closed);
    await page.evaluate(() => window.__game!.release(['right']));
    if (!intro && (await state(page)).cutscene?.id === OWL_BOSS.SCENE.INTRO) await page.evaluate(() => window.__game!.press(['back'], 50));
    await page.waitForFunction(() => window.__game!.getState().boss!.phase !== 'waiting');
}

/** Life 1: dodges its two swoops and the slam, and claws the dazed owl `times`. */
async function toTheSlam (page: Page, times: number)
{
    expect(await bot.dodge(page)).not.toBe('stuck');
    expect(await bot.dodge(page)).not.toBe('stuck');
    expect(await bot.dodge(page)).toBe('stuck');
    await bot.claw(page, times);
}

test('the arena: the owl waits until the cat walks in, then the screen locks and the walls close', async ({ page }) => {
    let s = await state(page);
    expect(s.boss).toMatchObject({ phase: 'waiting', hp: OWL_BOSS.HP, hits: 0, closed: false, cameraLocked: false,
        arena: { x: ARENA.x, y: ARENA.y, width: ARENA.width, height: ARENA.height } });
    expect(s.hud!.bossShown).toBe(0);
    expect(s.music.track).toBe(DAWN.music.key);
    await enterArena(page);
    await page.waitForFunction(() => window.__game!.getState().boss!.cameraLocked);
    s = await state(page);
    expect(s.boss!.closed).toBe(true);
    expect(s.hud).toMatchObject({ bossShown: OWL_BOSS.HP, bossHits: 0 });
    expect(s.music.track).toBe(AUDIO.BOSS_MUSIC.key);                         // the fight has its own, tenser music
    expect(s.boss!.harmful).toBe(false);                                      // circling: harmless
    // No way back out to the left.
    await page.evaluate(() => window.__game!.press(['left'], 1200));
    expect((await state(page)).player!.x).toBeGreaterThan(ARENA.x);
});

test('the owl speaks first (its line, the cat\'s answer), then the fight starts; after a death it does not speak again', async ({ page }) => {
    test.setTimeout(60_000);
    await toArenaDoor(page);
    await wait(page, 300);
    await page.evaluate(() => window.__game!.hold(['right']));
    await page.waitForFunction(() => window.__game!.getState().cutscene?.id === 'owl-arena');
    await page.evaluate(() => window.__game!.release(['right']));
    let s = await state(page);
    expect(s.boss).toMatchObject({ phase: 'waiting', closed: true });
    await page.waitForFunction(() => window.__game!.getState().cutscene?.line?.text === 'owlArena');
    s = await state(page);
    expect(s.cutscene!.line).toMatchObject({ who: 'owl' });
    expect(s.sfx).toContain(AUDIO.SFX.HOOT.key);
    await page.waitForFunction(() => window.__game!.getState().cutscene?.line?.text === 'catGoHome');
    expect((await state(page)).boss!.phase).toBe('waiting');                  // no attack while they talk
    await page.waitForFunction(() => window.__game!.getState().cutscene === null);
    await page.waitForFunction(() => window.__game!.getState().boss!.phase !== 'waiting');
    // Standing still: the first swoop gets the cat; back in, no scene this time.
    await page.waitForFunction(() => window.__game!.getState().deaths === 1 && !window.__game!.getState().player!.dying);
    await wait(page, 100);
    await page.evaluate(() => window.__game!.hold(['right']));
    await page.waitForFunction(() => window.__game!.getState().boss!.phase !== 'waiting');
    await page.evaluate(() => window.__game!.release(['right']));
    s = await state(page);
    expect(s.cutscene).toBeNull();
    expect(s.cutsceneLog.started.filter(id => id === 'owl-arena')).toHaveLength(1);
});

test('swoop: off the screen, an arrow at the edge and a hoot, a mark on the ground; a cat that stays there is hit', async ({ page }) => {
    await enterArena(page);
    await page.waitForFunction(() => window.__game!.getState().boss!.phase === 'warning');
    let s = await state(page);
    expect(s.boss!.attack).toBe('swoop');
    expect(s.boss!.arrow).not.toBeNull();
    expect(s.boss!.y).toBeLessThan(ARENA.y);                                   // out of sight above
    expect(s.sfx).toContain(AUDIO.SFX.HOOT.key);
    await page.waitForFunction(() => window.__game!.getState().boss!.phase === 'swoopLocked');
    s = await state(page);
    expect(s.boss!.markVisible).toBe(true);
    expect(s.boss!.mark!.x).toBeCloseTo(s.player!.x, -1);
    await page.waitForFunction(() => window.__game!.getState().deaths === 1);
    expect((await state(page)).sfx).toContain(AUDIO.SFX.WHOOSH.key);
});

test('swoops dodged, the slam: dazed in the ground, three claws take a life (HUD pips), then it flinches back up', async ({ page }) => {
    test.setTimeout(60_000);
    await enterArena(page);
    expect(await bot.dodge(page)).not.toBe('stuck');
    expect(await bot.dodge(page)).not.toBe('stuck');
    let s = await state(page);
    expect(s.deaths).toBe(0);
    expect(await bot.dodge(page)).toBe('stuck');                               // the third attack of life 1 is the slam
    s = await state(page);
    expect(s.boss).toMatchObject({ attack: 'slam', vulnerable: true, harmful: false, dazed: true });
    expect(s.sfx).toContain(AUDIO.SFX.SLAM.key);
    await bot.claw(page, 1);
    s = await state(page);
    expect(s.sfx).toContain(AUDIO.SFX.OWL_OUCH.key);
    expect(s.boss).toMatchObject({ phase: 'stuck', hp: OWL_BOSS.HP, hits: 1 });
    expect(s.hud!.bossHits).toBe(1);
    await bot.claw(page, 2);
    await page.waitForFunction(() => window.__game!.getState().boss!.phase === 'hurt');
    s = await state(page);
    expect(s.boss).toMatchObject({ hp: OWL_BOSS.HP - 1, hits: 0 });
    expect(s.hud).toMatchObject({ bossShown: OWL_BOSS.HP - 1, bossHits: 0 });
    expect(s.deaths).toBe(0);
    await page.evaluate(() => window.__game!.press(['claw'], 50));             // flinching: no more hits
    await wait(page, 100);
    expect((await state(page)).boss!.hp).toBe(OWL_BOSS.HP - 1);
    await page.waitForFunction(() => window.__game!.getState().boss!.phase === 'circling');
});

test('a slam not used costs nothing: its hits stay; the cat dying resets the hits of that life', async ({ page }) => {
    test.setTimeout(60_000);
    await enterArena(page);
    await toTheSlam(page, 1);
    await page.waitForFunction(() => window.__game!.getState().boss!.phase === 'rising');
    expect((await state(page)).boss).toMatchObject({ hp: OWL_BOSS.HP, hits: 1 });
    // Stand still under the next swoop.
    await page.waitForFunction(() => window.__game!.getState().deaths === 1 && !window.__game!.getState().player!.dying);
    const s = await state(page);
    expect(s.boss).toMatchObject({ phase: 'waiting', hp: OWL_BOSS.HP, hits: 0, closed: false, cameraLocked: false });
    expect(s.hud!.bossShown).toBe(0);
    expect(s.music.track).toBe(DAWN.music.key);                               // the level's own music again
    expect(s.player!.x).toBeLessThan(ARENA.x);                                 // back at the campfire before the arena
});

test('cones: shadows grow under them, the cat keeps out from under them; one that stands still dies, the owl keeps its lost lives', async ({ page }) => {
    test.setTimeout(90_000);
    await enterArena(page);
    await toTheSlam(page, OWL_BOSS.HITS);
    await page.waitForFunction(() => window.__game!.getState().boss!.phase === 'throwing');     // life 2 starts with a throw
    let s = await state(page);
    expect(s.boss!.carrying).toBe(true);
    expect(s.sfx).toContain(AUDIO.SFX.SCREECH.key);
    const dodged = bot.dodgeCones(page);
    await page.waitForFunction(() => window.__game!.getState().boss!.cones.length > 0);
    const first = (await state(page)).boss!.cones[0];
    await wait(page, 250);
    const later = (await state(page)).boss!.cones.find(c => c.x === first.x);
    if (later) expect(later.shadow.width).toBeGreaterThan(first.shadow.width);                  // nearer the ground: a bigger shadow
    await dodged;
    s = await state(page);
    expect(s.deaths).toBe(0);
    expect(s.sfx).toEqual(expect.arrayContaining([AUDIO.SFX.CONE_FALL.key, AUDIO.SFX.CONE_CRACK.key]));
    expect(s.boss!.cones).toHaveLength(0);
    // The swoop, then the next throw: this time the cat stays still.
    expect(await bot.dodge(page)).not.toBe('stuck');
    await page.waitForFunction(() => window.__game!.getState().boss!.phase === 'throwing');
    await page.waitForFunction(() => window.__game!.getState().deaths === 1 && !window.__game!.getState().player!.dying);
    s = await state(page);
    expect(s.boss).toMatchObject({ phase: 'waiting', hp: OWL_BOSS.HP - 1, hits: 0, closed: false, cones: [] });
    await wait(page, 100);                                                      // arrows count only once let go after a respawn
    await page.evaluate(() => window.__game!.hold(['right']));
    await page.waitForFunction(() => window.__game!.getState().boss!.phase !== 'waiting');
    await page.evaluate(() => window.__game!.release(['right']));
    s = await state(page);
    expect(s.cutscene).toBeNull();                                              // the owl spoke the first time only
    expect(s.boss).toMatchObject({ hp: OWL_BOSS.HP - 1, closed: true });
    expect(s.hud!.bossShown).toBe(OWL_BOSS.HP - 1);
});

test('the whole fight: three lives of three claws; the bird pecks the beaten owl, it gives up and flies off, the way home is free', { tag: '@slow' }, async ({ page }) => {
    test.setTimeout(180_000);
    await enterArena(page);
    await fightOwl(page);
    let s = await state(page);
    expect(s.boss).toMatchObject({ phase: 'beaten', hp: 0, closed: true, harmful: false });
    expect(s.deaths).toBe(0);
    // The finale: the bird lands on the owl's head and pecks, the owl speaks and flies off, the bird hops over to the cat.
    expect(s.cutscene!.id).toBe(OWL_BOSS.SCENE.FINALE);
    await page.waitForFunction(() => window.__game!.getState().birds.some(b => b.id === 'boss-bird' && b.phase === 'perched'));
    s = await state(page);
    const onHead = s.birds.find(b => b.id === 'boss-bird')!;
    expect(onHead.x).toBeCloseTo(s.boss!.x, -1);
    expect(onHead.y).toBeLessThan(s.boss!.y);
    await page.waitForFunction(() => window.__game!.getState().cutsceneLog.cues.some(c => c.cue === 'boss-bird:peck'));
    expect((await state(page)).sfx).toContain(AUDIO.SFX.PECK.key);
    await page.waitForFunction(() => window.__game!.getState().cutscene?.line?.text === 'owlGiveUp');
    expect((await state(page)).boss!.phase).toBe('beaten');
    await page.waitForFunction(() => window.__game!.getState().boss!.phase === 'fleeing');
    s = await state(page);
    expect(s.boss!.closed).toBe(false);
    expect(s.music.track).toBe(DAWN.music.key);                               // the fight's music gives way to the dawn again
    await page.waitForFunction(() => window.__game!.getState().cutscene?.line?.text === 'catThanksBird');
    s = await state(page);
    const byCat = s.birds.find(b => b.id === 'boss-bird-cat')!;
    expect(byCat.phase).toBe('perched');
    expect(Math.abs(byCat.x - s.player!.x)).toBeLessThan(2 * TILE);
    await page.waitForFunction(() => window.__game!.getState().cutscene === null);
    s = await state(page);
    expect(s.boss!.phase).toBe('defeated');
    expect(s.boss!.cameraLocked).toBe(false);
    expect(s.hud!.bossShown).toBe(0);
    expect(s.deaths).toBe(0);
    await page.evaluate(async right => {                                       // up the step past the arena
        const g = window.__game!;
        g.hold(['right']);
        for (let t = 0; g.getState().player!.x < right - 24; t += 16) { if (t > 6000) throw new Error('stuck in the arena'); await g.wait(16); }
        await g.press(['jump'], 300);
        for (let t = 0; g.getState().player!.x < right + 8; t += 16) { if (t > 3000) throw new Error('never got past the arena'); await g.wait(16); }
        g.release(['right']);
    }, ARENA.x + ARENA.width);
});

test('the yarn ball before the arena, on easy only: a swoop only shrinks the cat; lost in a death, it is back; none on normal or hard', async ({ page }) => {
    test.setTimeout(120_000);
    const playOn = async (difficulty: string) => {
        await page.evaluate(([k, d]) => localStorage.setItem(k, JSON.stringify({ difficulty: d })), [SETTINGS.STORAGE_KEY, difficulty]);
        await page.goto('/?play=dawn');
        await page.waitForFunction(() => window.__game?.getState().player?.onGround === true);
        expect((await state(page)).settings.difficulty).toBe(difficulty);
        return (await state(page)).yarnsLeft;
    };
    /** From the checkpoint before the arena, walks in until the walls close (over the yarn's spot). */
    const walkIn = async () => {
        await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [BOSS_YARN.x - TILE, GROUND_Y]);
        await wait(page, 200);
        await page.evaluate(() => window.__game!.hold(['right']));
        await page.waitForFunction(() => window.__game!.getState().boss!.closed);
        await page.evaluate(() => window.__game!.release(['right']));
    };
    const onNormal = (await state(page)).yarnsLeft;                             // the specs play on normal
    await walkIn();
    expect((await state(page)).player!.big).toBe(false);                       // nothing to pick up there
    expect(await playOn('hard')).toBe(onNormal);
    const before = await playOn('easy');
    expect(before).toBe(onNormal + 1);
    await walkIn();
    let s = await state(page);
    expect(s.player!.big).toBe(true);
    expect(s.yarnsLeft).toBe(before - 1);
    if (s.cutscene) await page.evaluate(() => window.__game!.press(['back'], 50));
    // Standing still: the first swoop only shrinks the big cat, the next one gets it.
    await page.waitForFunction(() => !window.__game!.getState().player!.big);
    expect((await state(page)).deaths).toBe(0);
    await page.waitForFunction(() => window.__game!.getState().deaths === 1 && !window.__game!.getState().player!.dying);
    s = await state(page);
    expect(s.yarnsLeft).toBe(before);                                           // back for the next try
    expect(s.player!.x).toBeLessThan(BOSS_YARN.x);                             // the cat comes back before it
});
