import { test, expect, type Page } from '@playwright/test';
import { AUDIO, PLAYER, PLAYER_FEEL, SPEAKERS, TILE } from '../../src/config/constants';
import { TEXTS } from '../../src/config/texts';
import { landmarks } from './landmarks';

// The end of level 1 (M12 step 6): the last screen is a quiet clearing — a campfire (checkpoint), the old tree with the owl
// asleep on its branch (zZz), a pit, then the rock with the small hole. The cat's landing on the far side of the pit wakes the
// owl: it hoots, the cat looks back, the owl speaks ("Húhú, vidím ľahkú korisť…"), dives, the cat dashes into the hole a
// step ahead of it, the owl brakes before the rock and flies off; then the results. Esc skips it. The owl never hurts.
// Landmarks in src/levels/level1.json: checkpoint col 322, the owl's perch col 326, the pit cols 330-332, the scene's
// rectangle cols 333-335 (rows 13-14, `landing`), the hole at col 343 (all 92 cols on since the vines and the grove came,
// 2026-12-11).

const L = landmarks(1);
const at = (col: number) => col * TILE + TILE / 2;
const FEET_Y = 15 * TILE - PLAYER.HEIGHT / 2;
const OWL_VOICES = SPEAKERS.owl.voice.map(v => v.key);
const state = (page: Page) => page.evaluate(() => window.__game!.getState());
const wait = (page: Page, ms: number) => page.evaluate(d => window.__game!.wait(d), ms);

/** Runs right from where the cat stands and jumps the pit (at col 328.6), keeping right held until a scene takes over. */
async function jumpThePit (page: Page)
{
    await page.evaluate(async x => {
        const g = window.__game!;
        g.hold(['right']);
        while (g.getState().player!.x < x) await g.wait(16);
        g.press(['jump'], 250);
        while (!g.getState().cutscene && g.getState().scene === 'Game' && !g.getState().player!.dying) await g.wait(16);
        g.release(['right']);
    }, 328.6 * TILE);
}

test.beforeEach(async ({ page }) => {
    await page.goto('/?play');
    await page.waitForFunction(() => window.__game?.getState().player?.onGround === true);
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [at(326), FEET_Y]);
    await page.waitForFunction(() => window.__game!.getState().player?.onGround === true);
});

test('the owl sleeps over the cat walking under it; the landing past the pit wakes it, it speaks, chases the cat into the hole', async ({ page }) => {
    test.setTimeout(60_000);
    await page.waitForFunction(() => (window.__game!.getState().perchOwl?.zzz ?? 0) > 0);
    let s = await state(page);
    expect(s.perchOwl).toMatchObject({ phase: 'asleep', frame: 'sleep', visible: true });
    expect(s.cutscene).toBeNull();                                              // right under it, it sleeps on
    const perch = { x: s.perchOwl!.x, y: s.perchOwl!.y };
    expect(s.exit).toMatchObject({ right: L.LEVEL.width, fireflies: 0 });
    const rock = s.exit!.left;

    await jumpThePit(page);
    s = await state(page);
    expect(s.cutscene!.id).toBe('owl-chase');
    expect(s.player!.onGround).toBe(true);                                      // it was the landing
    expect(s.player!.x).toBeGreaterThan(333 * TILE);

    // Follow it through: the phases in order, the look back, the owl's line, the dash, where the owl brakes.
    const phases: string[] = [];
    let lookedBack = false, fastest = 0, brakeX = Infinity, lowest = 0, resultsDuring = '', line = null as null | { who: string; mood: string; text: string };
    while ((s = await state(page)).scene === 'Game') {
        const o = s.perchOwl!;
        if (phases.at(-1) !== o.phase) phases.push(o.phase);
        if (s.cutscene && s.player!.flipX) lookedBack = true;
        if (s.cutscene?.line) {
            line = s.cutscene.line;
            expect(o.phase).toBe('awake');                                      // it speaks from its branch
        }
        fastest = Math.max(fastest, s.player!.vx);
        if (o.phase === 'braking') brakeX = Math.min(brakeX, o.x);
        if (o.phase === 'diving') lowest = Math.max(lowest, o.y);
        resultsDuring = o.phase;
        expect(s.deaths).toBe(0);
        await wait(page, 50);
    }
    expect(phases.filter(p => p !== 'asleep').slice(0, 6)).toEqual(['waking', 'hooting', 'awake', 'diving', 'braking', 'leaving']);
    expect(lookedBack).toBe(true);
    expect(line).toMatchObject({ text: 'owlPrey', who: 'owl', mood: 'sly' });
    expect(fastest).toBeGreaterThan(PLAYER_FEEL.runSpeed * 1.3);               // the dash
    expect(lowest).toBeGreaterThan(perch.y + 4 * TILE);                         // it swooped down
    expect(brakeX).toBeLessThan(rock);                                          // it stops before the rock
    expect(['leaving', 'gone']).toContain(resultsDuring);                       // the results come once it turned away
    expect(s.scene).toBe('LevelComplete');
    expect(s.sfx).toEqual(expect.arrayContaining([AUDIO.SFX.HOOT.key, AUDIO.SFX.SCREECH.key]));
    expect(s.sfx.filter(k => OWL_VOICES.includes(k)).length).toBeGreaterThan(2);    // its voice babbles
    expect(s.cutsceneLog.ended).toEqual([{ id: 'owl-chase', skipped: false }]);
});

test('the owl\'s line sits in the dialogue box with its portrait (both languages have it)', async ({ page }) => {
    await jumpThePit(page);
    await page.waitForFunction(() => window.__game!.getState().cutscene?.line?.next === true, undefined, { timeout: 15_000 });
    const texts = (await page.evaluate(() => window.__game!.texts())).filter(t => t.scene === 'Game');
    expect(texts.map(t => t.text.replace(/\n/g, ' '))).toEqual([TEXTS.sk.dialogue.owlPrey]);
    expect(TEXTS.en.dialogue.owlPrey).toBeTruthy();
    const frame = (await state(page)).cutscene!.line!.portraitFrame;
    expect(frame).toBe(SPEAKERS.owl.moods.sly);
});

test('Esc skips the chase: the cat is in the hole, the owl gone, the results come', async ({ page }) => {
    await jumpThePit(page);
    await wait(page, 300);
    await page.evaluate(() => window.__game!.press(['back'], 50));
    await page.waitForFunction(() => window.__game!.getState().scene === 'LevelComplete');
    const s = await state(page);
    expect(s.cutsceneLog.ended).toEqual([{ id: 'owl-chase', skipped: true }]);
    expect(s.paused).toBe(false);
});

test('falling into the pit does not wake the owl; the cat is back at the clearing\'s campfire', async ({ page }) => {
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [at(320), FEET_Y]);
    await page.waitForFunction(() => window.__game!.getState().player?.onGround === true);
    await page.evaluate(() => window.__game!.hold(['right']));
    await page.waitForFunction(() => window.__game!.getState().deaths === 1);
    await page.evaluate(() => window.__game!.release(['right']));
    await page.waitForFunction(() => !window.__game!.getState().player?.dying);
    const s = await state(page);
    expect(s.checkpoint.x).toBe(at(322));
    expect(s.cutscene).toBeNull();
    expect(s.perchOwl!.phase).toBe('asleep');
});
