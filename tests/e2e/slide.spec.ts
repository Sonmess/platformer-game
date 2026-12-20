import { test, expect, type Page } from '@playwright/test';
import { ANIM, AUDIO, LEVELS, PLAYER, PROGRESS, RESULTS, levelOf } from '../../src/config/constants';
import { landmarks } from './landmarks';

// Level 2's opening (M12 step 7): the tunnel from level 1's hole opens high in the cave's left wall, and the cat slides
// down the rock under it (tilted to the slope, dust off the rock), flies off its lip, lands at the foot of the rock (where
// the level's spawn is), shakes the dust off its fur and says two lines; then the controls are its own. It plays on a new
// game started at level 2 and on the way from level 1 (Enter on the results); a replay, a retry and "?play=2" start with
// the cat standing at the bottom. Esc skips it.

const SCRIPT = 'cave-slide';
const L2 = LEVELS[1];
const SLIDE = L2.kind === 'platform' ? L2.slide! : { top: { x: 0, y: 0 }, lip: { x: 0, y: 0 } };
const ANGLE = Math.atan2(SLIDE.lip.y - SLIDE.top.y, SLIDE.lip.x - SLIDE.top.x) * 180 / Math.PI;
const state = (page: Page) => page.evaluate(() => window.__game!.getState());
const wait = (page: Page, ms: number) => page.evaluate(d => window.__game!.wait(d), ms);
const press = (page: Page, key: 'confirm' | 'back' | 'replay' | 'right', ms = 50) =>
    page.evaluate(([k, m]) => window.__game!.press([k as 'confirm'], m as number), [key, ms] as const);

/** Level 2 unlocked, Play on the title: level 2 starts on a new game (no story scene before it). */
async function newGameAtLevel2 (page: Page)
{
    await page.addInitScript(k => localStorage.setItem(k, '2'), PROGRESS.STORAGE_KEY);
    await page.goto('/');
    await page.waitForFunction(() => window.__game?.getState().scene === 'Title');
    await wait(page, 400);
    await press(page, 'confirm');
    await page.waitForFunction(() => window.__game!.getState().scene === 'Game' && window.__game!.getState().levelNumber === 2);
}

test('a new game at level 2 opens with the slide: down the rock, off the lip, the shake, two lines, then it plays', async ({ page }) => {
    test.setTimeout(60_000);
    await newGameAtLevel2(page);
    let s = await state(page);
    expect(s.cutscene).toMatchObject({ id: SCRIPT });
    const spawn = s.checkpoint;

    // Follow it: on the rock it is tilted and slides down and right; then it flies off, lands, shakes, speaks.
    const seen = { sliding: 0, maxAngle: 0, highest: Infinity, lines: [] as string[], anims: new Set<string>() };
    let lastX = -Infinity, wentBack = false, landedX = NaN;
    while ((s = await state(page)).cutscene) {
        const p = s.player!;
        seen.anims.add(p.anim);
        if (p.sliding) {
            seen.sliding++;
            seen.maxAngle = Math.max(seen.maxAngle, p.spriteAngle);
            seen.highest = Math.min(seen.highest, p.y);
            if (p.x < lastX) wentBack = true;
            lastX = p.x;
            expect(p.anim).toBe(ANIM.CAT_SLIDE);
        }
        if (Number.isNaN(landedX) && !p.sliding && p.onGround && seen.sliding) landedX = p.x;
        const line = s.cutscene.line;
        if (line && seen.lines.at(-1) !== line.text) {
            seen.lines.push(line.text);
            expect(line).toMatchObject({ who: 'cat' });
        }
        expect(s.points).toBe(0);                                                // it collects nothing on the way down
        expect(s.deaths).toBe(0);
        await wait(page, 40);
    }
    expect(seen.sliding).toBeGreaterThan(5);
    expect(seen.maxAngle).toBeCloseTo(ANGLE, 0);
    expect(seen.highest).toBeLessThan(spawn.y - 5 * 16);                          // it came from high up the wall
    expect(wentBack).toBe(false);
    expect([...seen.anims]).toEqual(expect.arrayContaining([ANIM.CAT_SLIDE, ANIM.CAT_SHAKE]));
    expect(seen.lines).toEqual(['slideClose', 'slideBird']);
    expect(Math.abs(landedX - spawn.x)).toBeLessThan(16);                         // it lands at the level's start
    expect(s.cutsceneLog.ended).toEqual([{ id: SCRIPT, skipped: false }]);
    expect(s.sfx).toEqual(expect.arrayContaining([AUDIO.SFX.SLIDE.key, AUDIO.SFX.LAND.key, AUDIO.SFX.SHAKE.key]));
    expect(s.player).toMatchObject({ sliding: false, spriteAngle: 0, spriteAlpha: 1, onGround: true });

    // Its own again.
    const x = s.player!.x;
    await press(page, 'right', 300);
    expect((await state(page)).player!.x).toBeGreaterThan(x + 10);
});

test('Esc mid-slide: the cat stands at the foot of the rock, straight, and plays', async ({ page }) => {
    await newGameAtLevel2(page);
    await page.waitForFunction(() => window.__game!.getState().player?.sliding === true);
    await wait(page, 200);
    await press(page, 'back');
    await page.waitForFunction(() => window.__game!.getState().player?.onGround === true);
    const s = await state(page);
    expect(s.cutscene).toBeNull();
    expect(s.cutsceneLog.ended).toEqual([{ id: SCRIPT, skipped: true }]);
    expect(s.player).toMatchObject({ sliding: false, spriteAngle: 0, flipX: false });
    expect(Math.abs(s.player!.x - s.checkpoint.x)).toBeLessThanOrEqual(1);
    expect(s.sfx).not.toContain(AUDIO.SFX.SHAKE.key);
});

test('on the way from level 1 (Enter on the results) it slides; a replay of level 2 (R) starts at the bottom', async ({ page }) => {
    test.setTimeout(60_000);
    await page.goto('/?play');
    await page.waitForFunction(() => window.__game?.getState().player?.onGround === true);
    const goal = (n: number) => landmarks(n).GOAL;
    const finish = async (n: number) => {
        await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [goal(n).x, goal(n).y - PLAYER.HEIGHT / 2]);
        await page.waitForFunction(() => window.__game!.getState().scene === 'LevelComplete');
        await wait(page, RESULTS.INPUT_DELAY_MS);
    };
    await finish(1);
    await press(page, 'confirm');
    await page.waitForFunction(() => window.__game!.getState().scene === 'Game' && window.__game!.getState().levelNumber === 2);
    expect((await state(page)).cutscene).toMatchObject({ id: SCRIPT });
    await press(page, 'back');
    await page.waitForFunction(() => window.__game!.getState().cutscene === null && window.__game!.getState().player?.onGround === true);

    await finish(2);
    await press(page, 'replay');
    await page.waitForFunction(() => window.__game!.getState().scene === 'Game' && window.__game!.getState().player?.onGround === true);
    await wait(page, 300);
    const s = await state(page);
    expect(s.cutscene).toBeNull();
    expect(s.cutsceneLog.started).toEqual([SCRIPT]);                             // only the one on the way in (the log is game-wide)
    expect(Math.abs(s.player!.x - s.checkpoint.x)).toBeLessThanOrEqual(1);
});

// The dawn (2026-12-19): the cat slides down the last bank of the hill (levels 7 and 8), wet with dew, the same way, lands
// on the level's spawn, then sniffs the air and smells home (levelscenes.spec.ts). A new game at the dawn and the way from
// the sled ride play it; ?play=dawn starts at the foot of the bank.
const DAWN = levelOf('dawn');
const DAWN_DEF = LEVELS[DAWN - 1];
const DAWN_SLIDE = DAWN_DEF.kind === 'platform' ? DAWN_DEF.slide! : { top: { x: 0, y: 0 }, lip: { x: 0, y: 0 } };

/** The dawn unlocked (in today's level list), Play on the title: it starts on a new game (no story scene before it). */
async function newGameAtDawn (page: Page)
{
    await page.addInitScript(([k, v, ok, ov]) => { localStorage.setItem(k, v); localStorage.setItem(ok, ov); },
        [PROGRESS.STORAGE_KEY, String(DAWN), PROGRESS.ORDER_KEY, String(PROGRESS.INSERTED.at(-1)!.version)]);
    await page.goto('/');
    await page.waitForFunction(() => window.__game?.getState().scene === 'Title');
    await wait(page, 400);
    await press(page, 'confirm');
    await page.waitForFunction(n => window.__game!.getState().scene === 'Game' && window.__game!.getState().levelNumber === n, DAWN);
}

test('a new game at the dawn opens with the slide down the dewy bank: off its lip onto the spawn, then the sniff', async ({ page }) => {
    test.setTimeout(60_000);
    await newGameAtDawn(page);
    let s = await state(page);
    expect(s.cutscene).toMatchObject({ id: 'dawn-home' });
    const spawn = s.checkpoint;
    const angle = Math.atan2(DAWN_SLIDE.lip.y - DAWN_SLIDE.top.y, DAWN_SLIDE.lip.x - DAWN_SLIDE.top.x) * 180 / Math.PI;
    const seen = { sliding: 0, maxAngle: 0, highest: Infinity, anims: new Set<string>() };
    let lastX = -Infinity, wentBack = false, landedX = NaN;
    while ((s = await state(page)).cutscene) {
        const p = s.player!;
        seen.anims.add(p.anim);
        if (p.sliding) {
            seen.sliding++;
            seen.maxAngle = Math.max(seen.maxAngle, p.spriteAngle);
            seen.highest = Math.min(seen.highest, p.y);
            if (p.x < lastX) wentBack = true;
            lastX = p.x;
        }
        if (Number.isNaN(landedX) && !p.sliding && p.onGround && seen.sliding) landedX = p.x;
        expect(s.points).toBe(0);
        expect(s.deaths).toBe(0);
        await wait(page, 40);
    }
    expect(seen.sliding).toBeGreaterThan(5);
    expect(seen.maxAngle).toBeCloseTo(angle, 0);
    expect(seen.highest).toBeLessThan(spawn.y - 4 * 16);                          // from high up the bank
    expect(wentBack).toBe(false);
    expect([...seen.anims]).toEqual(expect.arrayContaining([ANIM.CAT_SLIDE, ANIM.CAT_SNIFF]));
    expect(Math.abs(landedX - spawn.x)).toBeLessThan(16);                         // it lands at the level's start
    expect(s.sfx).toEqual(expect.arrayContaining([AUDIO.SFX.SLIDE.key, AUDIO.SFX.LAND.key, AUDIO.SFX.SNIFF.key]));
    expect(s.player).toMatchObject({ sliding: false, spriteAngle: 0, onGround: true });
});

test('Esc mid-slide at the dawn: the cat stands at the foot of the bank, straight; ?play=dawn starts there with no slide', async ({ page }) => {
    await newGameAtDawn(page);
    await page.waitForFunction(() => window.__game!.getState().player?.sliding === true);
    await wait(page, 200);
    await press(page, 'back');
    await page.waitForFunction(() => window.__game!.getState().player?.onGround === true);
    let s = await state(page);
    expect(s.cutscene).toBeNull();
    expect(s.cutsceneLog.ended).toEqual([{ id: 'dawn-home', skipped: true }]);
    expect(s.player).toMatchObject({ sliding: false, spriteAngle: 0, flipX: false });
    expect(Math.abs(s.player!.x - s.checkpoint.x)).toBeLessThanOrEqual(1);

    await page.goto('/?play=dawn');
    await page.waitForFunction(() => window.__game?.getState().player?.onGround === true);
    await wait(page, 300);
    s = await state(page);
    expect(s.cutscene).toBeNull();
    expect(Math.abs(s.player!.x - landmarks(DAWN).SPAWN!.x)).toBeLessThanOrEqual(1);
});
