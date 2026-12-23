import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { ENDING, GAME, HUD, LEVEL, LEVELS, LIVES, PLAYER, RESULTS, SETTINGS, TILE, levelOf } from '../../src/config/constants';
import { TEXTS } from '../../src/config/texts';
import { onDifficulty } from '../../src/core/settings';
import { landmarks } from './landmarks';
import { RESTARTS, skipEpilogue } from './flow';

// The story difficulty (2026-12-23, docs/gameplan.md "Obťažnosť „Príbeh“"): endless lives (a death is counted, no life is
// taken, the game is never over) on every kind of level, the HUD shows one cat head and ∞, the results "Životy: ∞";
// otherwise tuned as easy (easy-only yarn balls are there). Chosen in Settings (`seedStory()` saves it before each load) or
// by the link `?story` (also in production: tests/prod/build.spec.ts), which saves it and leaves the address.

const state = (page: Page) => page.evaluate(() => window.__game!.getState());
const wait = (page: Page, ms: number) => page.evaluate(m => window.__game!.wait(m), ms);
const key = async (page: Page, k: string) => { await page.keyboard.press(k); await wait(page, 60); };
/** More deaths than any difficulty has lives. */
const DEATHS = LIVES.BY_DIFFICULTY.easy + 1;
const FIRST_PIT = { x: 51 * TILE, y: 12 * TILE };      // level 1, cols 50-53, before the first checkpoint

let problems: string[] = [];
test.beforeEach(async ({ page }) => {
    problems = [];
    page.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && !m.text().includes('GL Driver')) problems.push(m.text()); });
});
test.afterEach(() => expect(problems).toEqual([]));

/** Story saved in the settings before every load of the page (as chosen in Settings earlier). */
const seedStory = (page: Page) => page.addInitScript(([k, v]) => localStorage.setItem(k, v), [SETTINGS.STORAGE_KEY, JSON.stringify({ difficulty: 'story' })]);
const savedDifficulty = (page: Page) => page.evaluate(k => JSON.parse(localStorage.getItem(k) ?? '{}').difficulty, SETTINGS.STORAGE_KEY);

async function playing (page: Page)
{
    await page.waitForFunction(() => {
        const s = window.__game?.getState();
        return s?.scene === 'Game' && s.hud !== null && s.player?.onGround === true && Math.abs(s.player.vy) < 1 && !s.player.dying;
    });
}

/** The endless run as it should be: easy's lives behind one head and ∞, `deaths` counted, no game over. */
async function expectEndless (page: Page, scene: string, deaths: number)
{
    const s = await state(page);
    expect(s.settings.difficulty).toBe('story');
    expect(s).toMatchObject({ scene, endless: true, lives: LIVES.BY_DIFFICULTY.easy, deaths });
    expect(s.hud).toMatchObject({ livesEndless: true, livesShown: LIVES.BY_DIFFICULTY.easy });
}

test.describe('a platform level', () => {
    test.beforeEach(async ({ page }) => {
        await seedStory(page);
        await page.goto('/?play');
        await playing(page);
    });

    test('one head and ∞ in the HUD; more deaths than any difficulty has lives take none and never end the game', async ({ page }) => {
        test.setTimeout(90_000);
        await expectEndless(page, 'Game', 0);
        const hudTexts = await page.evaluate(() => window.__game!.texts().filter(t => t.scene === 'Hud').map(t => t.text));
        expect(hudTexts).toContain(HUD.LIVES_ENDLESS);
        for (let i = 1; i <= DEATHS; i++) {
            await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [FIRST_PIT.x, FIRST_PIT.y]);
            await page.waitForFunction(d => window.__game!.getState().deaths === d, i);
            await page.waitForFunction(() => window.__game!.getState().player !== null && !window.__game!.getState().player!.dying);
        }
        await expectEndless(page, 'Game', DEATHS);
    });

    test('the yarn balls of easy are there (tuned as easy)', async ({ page }) => {
        interface TiledObject { type: string; properties?: { name: string; value: unknown }[] }
        const map = JSON.parse(readFileSync('src/levels/level1.json', 'utf8')) as { layers: Array<{ objects?: TiledObject[] }> };
        const yarns = (d: 'easy' | 'normal') => map.layers.flatMap(l => l.objects ?? [])
            .filter(o => o.type === 'yarn' && onDifficulty(o.properties?.find(p => p.name === LEVEL.DIFFICULTY_PROPERTY)?.value, d)).length;
        expect(yarns('easy')).toBeGreaterThan(yarns('normal'));            // the forest has one on easy only
        expect((await state(page)).yarnsLeft).toBe(yarns('easy'));
    });

    test('the results say the lives are endless', async ({ page }) => {
        const { GOAL } = landmarks(1);
        await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [GOAL.x, GOAL.y]);
        await page.waitForFunction(() => window.__game!.getState().scene === 'LevelComplete');
        expect((await state(page)).results).toContain(`${RESULTS.TEXT.LIVES}: ${HUD.LIVES_ENDLESS}`);
    });

    test(`restarting the level from the pause ${RESTARTS}× gives the same endless start every time`, async ({ page }) => {
        test.setTimeout(90_000);
        const snapshot = async () => {
            const s = await state(page);
            return { levelNumber: s.levelNumber, player: s.player, deaths: s.deaths, lives: s.lives, endless: s.endless, hud: s.hud,
                checkpoint: s.checkpoint, yarnsLeft: s.yarnsLeft, points: s.points, listeners: s.listeners };
        };
        await wait(page, 300);
        const first = await snapshot();
        for (let i = 0; i < RESTARTS; i++) {
            await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [FIRST_PIT.x, FIRST_PIT.y]);
            await page.waitForFunction(() => window.__game!.getState().deaths === 1 && !window.__game!.getState().player!.dying);
            await key(page, 'Escape');
            await page.waitForFunction(() => window.__game!.getState().pause?.screen === 'menu');
            for (let k = 0; k < 3; k++) await key(page, 'ArrowDown');
            expect((await state(page)).pause!.item).toBe('restart');
            await key(page, 'Enter');
            await key(page, 'ArrowLeft');                                   // Yes
            await key(page, 'Enter');
            await page.waitForFunction(() => window.__game!.getState().pause === null && window.__game!.getState().deaths === 0);
            await playing(page);
            await wait(page, 300);
            expect(await snapshot(), `after restart ${i + 1}`).toEqual(first);
        }
    });
});

test('the river: crashes take no life, never game over', async ({ page }) => {
    test.setTimeout(90_000);
    await seedStory(page);
    await page.goto(`/?play=${levelOf('river')}`);
    await page.waitForFunction(() => window.__game?.getState().river != null && window.__game!.getState().hud !== null);
    await page.evaluate(() => window.__game!.teleport(0, 0));       // past the cast-off
    const rock = (await state(page)).river!.things.find(t => t.type === 'rock')!;
    for (let i = 1; i <= DEATHS; i++) {
        await page.waitForFunction(() => !window.__game!.getState().river!.invulnerable && !window.__game!.getState().river!.crashing);
        await page.evaluate(([x, z]) => window.__game!.teleport(x, z), [rock.x, rock.z - 40]);
        await page.waitForFunction(d => window.__game!.getState().deaths === d, i);
    }
    await page.waitForFunction(() => !window.__game!.getState().river!.crashing);
    await expectEndless(page, 'River', DEATHS);
});

test('the bear\'s run: falls into a crack take no life, never game over', async ({ page }) => {
    test.setTimeout(90_000);
    expect(LEVELS[levelOf('bear') - 1].kind).toBe('chase');
    await seedStory(page);
    await page.goto('/?play=bear');
    await page.waitForFunction(() => window.__game?.getState().chase != null && window.__game!.getState().hud !== null);
    await page.evaluate(() => window.__game!.setChaseThings([{ type: 'crack', z: 300 }]));
    for (let i = 1; i <= DEATHS; i++) {
        await page.waitForFunction(() => { const c = window.__game!.getState().chase!; return !c.invulnerable && !c.caught; });
        await page.evaluate(() => window.__game!.teleport(0, 200));
        await page.waitForFunction(d => window.__game!.getState().deaths === d, i);
    }
    await wait(page, 1500);                                         // past the death's pause: a game over would show by now
    await expectEndless(page, 'Chase', DEATHS);
});

// ── Step 2: the ?story link and the ending ─────────────────────────────────────────────────────────────────────────────

test('?story on the title: story chosen and saved, the parameter gone from the address; a reload keeps it', async ({ page }) => {
    await page.goto('/?story');
    await page.waitForFunction(() => window.__game?.getState().scene === 'Title');
    let s = await state(page);
    expect(s.settings.difficulty).toBe('story');
    expect(await savedDifficulty(page)).toBe('story');
    expect(new URL(page.url()).search).toBe('');
    expect(s.analytics.records.find(r => r.event === 'game_start')?.props.diff).toBe('story');     // the statistics know it
    await page.reload();
    await page.waitForFunction(() => window.__game?.getState().scene === 'Title');
    s = await state(page);
    expect(s.settings.difficulty).toBe('story');
});

test('?play&story: straight into the level with endless lives; the other parameters stay in the address', async ({ page }) => {
    await page.goto('/?play&story');
    await playing(page);
    await expectEndless(page, 'Game', 0);
    expect(new URL(page.url()).search).toBe('?play');
});

test('without the link the difficulty stays as saved', async ({ page }) => {
    await page.goto('/?play');
    await playing(page);
    const s = await state(page);
    expect(s).toMatchObject({ endless: false, lives: LIVES.START });
    expect(s.settings.difficulty).toBe('normal');
});

/** The last level's door on story, the epilogue skipped: the ending's lines and texts, checked in the language `T`. */
async function endingOnStory (page: Page, T: typeof TEXTS.sk)
{
    await seedStory(page);
    const last = LEVELS.length;
    await page.goto(`/?play=${last}`);
    await playing(page);
    const { GOAL } = landmarks(last);
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [GOAL.x, GOAL.y - PLAYER.HEIGHT / 2]);
    await skipEpilogue(page);
    const E = T.ending;
    const lines = (await state(page)).ending!.lines;
    expect(lines).toEqual(expect.arrayContaining([`${E.LIVES}: ${HUD.LIVES_ENDLESS}`, `${E.DIFFICULTY}: ${T.title.DIFFICULTIES.story}`]));
    expect(lines.at(-1)).toBe(E.STORY_NOTE);
    // On the screen, inside it, in at most two lines (the Slovak one takes two), clear of the summary above and the hint
    // below; the summary, moved up for it, still clear of the title.
    const texts = await page.evaluate(() => window.__game!.texts().filter(t => t.scene === 'Ending'));
    const note = texts.find(t => t.text === E.STORY_NOTE)!;
    const above = texts.find(t => t.text.startsWith(E.DIFFICULTY))!;
    const hint = texts.find(t => t.text === E.BACK)!;
    expect(note.left).toBeGreaterThanOrEqual(0);
    expect(note.right).toBeLessThanOrEqual(GAME.WIDTH);
    expect(note.bottom - note.top).toBeLessThan(3 * parseInt(ENDING.SMALL_SIZE));
    const title = texts.find(t => t.text === E.TITLE)!;
    const first = texts.find(t => t.text.startsWith(E.COINS))!;
    expect(first.top).toBeGreaterThanOrEqual(title.bottom);
    expect(note.top).toBeGreaterThanOrEqual(above.bottom);
    expect(note.bottom).toBeLessThanOrEqual(hint.top);
}

test('the ending after a run on story: lives ∞, the difficulty named, and a gentle word under the summary', async ({ page }) => {
    test.setTimeout(60_000);
    await endingOnStory(page, TEXTS.sk);
});

test.describe('in English', () => {
    test.use({ locale: 'en-US' });
    test('the ending\'s gentle word fits too', async ({ page }) => {
        test.setTimeout(60_000);
        await endingOnStory(page, TEXTS.en);
    });
});

// ── Step 3: badges ─────────────────────────────────────────────────────────────────────────────────────────────────────

test('badges on story: the bear\'s run without a death earns no skill badge; the first death on the river earns its own', async ({ page }) => {
    test.setTimeout(60_000);
    await seedStory(page);
    await page.goto('/?play=bear');
    await page.waitForFunction(() => window.__game?.getState().chase != null && window.__game!.getState().hud !== null);
    await page.evaluate(() => window.__game!.setChaseThings([{ type: 'checkpoint', z: 800 }]));   // nothing in the way
    await page.evaluate(() => window.__game!.teleport(0, window.__game!.getState().chase!.length - 10));
    await page.waitForFunction(() => window.__game!.getState().scene === 'LevelComplete');
    let s = await state(page);
    expect(s.deaths).toBe(0);
    expect(s.badges.got).toEqual([]);                               // not 'bear-clean' (BADGES.RULES.notOnStory)

    await page.goto(`/?play=${levelOf('river')}`);
    await page.waitForFunction(() => window.__game?.getState().river != null && window.__game!.getState().hud !== null);
    await page.evaluate(() => window.__game!.teleport(0, 0));       // past the cast-off
    const rock = (await state(page)).river!.things.find(t => t.type === 'rock')!;
    await page.evaluate(([x, z]) => window.__game!.teleport(x, z), [rock.x, rock.z - 60]);
    await page.waitForFunction(() => window.__game!.getState().badges.got.includes('river-splash'));
    s = await state(page);
    expect(s.badges.got).toEqual(['river-splash']);
});
