import { test, expect, type Page } from '@playwright/test';
import { ANIM, AUDIO, ENDING, HOME, LEVELS, PLAYER, STORY } from '../../src/config/constants';
import { TEXTS } from '../../src/config/texts';
import { skipEpilogue } from './flow';
import { landmarks } from './landmarks';

// The end of the journey (M7 step 7): the last level's goal is the cottage door. Touching it, the cat walks to the
// door by itself, the door opens, the cat goes in, the door shuts; the epilogue (a story scene, M12 step 10: the bowl,
// the bird on the windowsill) plays, and "Mačka je doma!" (the Ending scene) follows.

const LAST = LEVELS.length;
const state = (page: Page) => page.evaluate(() => window.__game!.getState());
const playing = (page: Page) => page.waitForFunction(() => {
    const s = window.__game?.getState();
    return s?.scene === 'Game' && s.hud !== null && s.player?.onGround === true && Math.abs(s.player.vy) < 1;
});

test('the cottage stands at the goal; touching it the cat walks to the door, goes in, and the door shuts behind it', async ({ page }) => {
    expect(LEVELS[LAST - 1]).toMatchObject({ kind: 'platform', home: true });
    await page.goto(`/?play=${LAST}`);
    await playing(page);
    const { GOAL } = landmarks(LAST);
    expect((await state(page)).home).toEqual({ doorX: GOAL.x, open: false, phase: null, catAlpha: 1 });

    // On the goal's left edge, a step from the door: the cat walks the rest by itself (no key held).
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [GOAL.x - 20, GOAL.y - PLAYER.HEIGHT / 2]);
    await page.waitForFunction(() => window.__game!.getState().home?.phase === 'walking');
    await page.waitForFunction(() => window.__game!.getState().home?.open === true);
    const atDoor = await state(page);
    expect(Math.abs(atDoor.player!.x - GOAL.x)).toBeLessThanOrEqual(HOME.ARRIVE_PX + 4);   // it stopped at the door (slides a bit)
    expect(atDoor.sfx).toContain('sfx-door');

    await page.waitForFunction(() => window.__game!.getState().home?.phase === 'closing');
    const inside = await state(page);
    expect(inside.home).toMatchObject({ open: false, catAlpha: 0 });
    expect(inside.sfx).toContain('sfx-door-shut');
    expect(inside.deaths).toBe(0);
    await skipEpilogue(page);
});

test('the epilogue: the cat at its bowl by the door, the bird lands on the windowsill and sings; then "Mačka je doma!"', async ({ page }) => {
    test.setTimeout(60_000);
    await page.goto(`/?play=${LAST}`);
    await playing(page);
    const { GOAL } = landmarks(LAST);
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [GOAL.x, GOAL.y - PLAYER.HEIGHT / 2]);
    await page.waitForFunction(() => window.__game!.getState().scene === 'Story');
    let s = await state(page);
    expect(s.story).toMatchObject({ id: STORY.EPILOGUE.id, lines: [...TEXTS.sk.story.epilogue] });
    expect(s.music.track).toBe(AUDIO.ENDING_MUSIC.key);                   // the ending's own tune from here on

    // Played through: the cat laps from its bowl, then looks up as the bird lands on the sill.
    const seen = { cat: new Set<string>(), birdLanded: null as { x: number; y: number } | null, sets: new Set<string>() };
    while ((s = await state(page)).scene === 'Story') {
        const shot = s.story?.shot;
        if (shot) {
            seen.sets.add(shot.set);
            if (shot.actors.cat?.anim) seen.cat.add(shot.actors.cat.anim);
            const bird = shot.actors.bird;
            if (bird?.anim === ANIM.BIRD_SIT) seen.birdLanded = { x: bird.x, y: bird.y };
        }
        await page.evaluate(() => window.__game!.wait(100));
    }
    expect(seen.sets).toEqual(new Set(['homecoming']));
    expect(seen.cat).toEqual(new Set([ANIM.CAT_EAT, ANIM.CAT_IDLE]));
    expect(seen.birdLanded).toEqual({ x: 82, y: 150 });                    // on the windowsill
    await page.waitForFunction(() => window.__game!.getState().scene === 'Ending');
    s = await state(page);
    expect(s.sfx).toContain(AUDIO.SFX.CHIRP.key);
    expect(s.music.track).toBe(AUDIO.ENDING_MUSIC.key);
});

test('Esc skips the epilogue straight to "Mačka je doma!"', async ({ page }) => {
    await page.goto(`/?play=${LAST}`);
    await playing(page);
    const { GOAL } = landmarks(LAST);
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [GOAL.x, GOAL.y - PLAYER.HEIGHT / 2]);
    await page.waitForFunction(() => window.__game!.getState().scene === 'Story');
    await page.evaluate(d => window.__game!.wait(d), STORY.INPUT_DELAY_MS + 200);
    await page.evaluate(() => window.__game!.press(['back'], 50));
    await page.waitForFunction(() => window.__game!.getState().scene === 'Ending');
    expect((await state(page)).story).toBeNull();
});

test('"Mačka je doma!" sums up the journey, then shows the credits; Enter = the title screen', async ({ page }) => {
    await page.goto(`/?play=${LAST}`);
    await playing(page);
    const { GOAL } = landmarks(LAST);
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [GOAL.x, GOAL.y - PLAYER.HEIGHT / 2]);
    await skipEpilogue(page);

    const s = await state(page);
    expect(s.ending!.credits).toBe(false);
    const [feathers, fish, lives, time] = s.ending!.lines;
    expect(feathers).toMatch(/^Pierka: 0\/\d+$/);
    expect(Number(feathers.split('/')[1])).toBeGreaterThan(300);     // every level's feathers, the river's too
    expect(fish).toMatch(/^Zlaté rybičky: 0\/\d+$/);
    expect(Number(fish.split('/')[1])).toBeGreaterThanOrEqual(3);     // the cave, the dusk forest, the dawn
    expect(lives).toBe('Životy: 3');
    expect(time).toMatch(/^Čas cesty: \d+:\d\d\.\d$/);
    expect(s.ending!.lines[4]).toBe('Obtiažnosť: normálna');          // the easiest the run was played on (2026-12-18)
    expect(s.music.track).toBe(AUDIO.ENDING_MUSIC.key);                       // its own, warm and relieved

    expect(s.ending!.logo).toMatchObject({ key: 'logo-sk', visible: false, birdPhase: 'away' });   // no logo over the summary

    // The credits: the logo fades in over them, the bird flies onto it and the two come alive (2026-12-18).
    await page.evaluate(d => window.__game!.wait(d), ENDING.SUMMARY_MS);
    expect((await state(page)).ending!.credits).toBe(true);
    await page.waitForFunction(() => window.__game!.getState().ending?.logo.birdPhase === 'arriving');
    await page.waitForFunction(() => window.__game!.getState().ending?.logo.birdPhase === 'perched');
    const logo = (await state(page)).ending!.logo;
    expect(logo).toMatchObject({ visible: true, bird: 'sit' });
    expect(Math.abs(logo.x + logo.width / 2 - ENDING.COLUMN_X)).toBeLessThan(logo.width / 4);   // over the credits' column
    expect(logo.y).toBeGreaterThanOrEqual(0);
    expect(logo.y + logo.height).toBeLessThanOrEqual(ENDING.CREDITS_Y);                          // the credits under it

    await page.evaluate(() => window.__game!.press(['confirm'], 100));
    await page.waitForFunction(() => window.__game!.getState().scene === 'Title');
});
