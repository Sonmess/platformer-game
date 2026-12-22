import { test, expect, type Page } from '@playwright/test';
import { GAME, OWL_BOSS, PAUSE, PLAYER, TILE, TITLE, levelOf } from '../../src/config/constants';
import { landmarks } from './landmarks';
import { RESTARTS } from './flow';

// "Level odznova" in the pause (2026-12-22, after a playtest: stuck in a wall, the only way out was the title, and that
// lost the run). It asks first ("Začať level odznova?", No chosen, Esc = No); Yes starts the level from its start through
// startLevel(…, 'replay'), as R on the results: lives and run points as the level began, no story scene or opening, the
// statistics get level_restart and then level_start (entry replay). Every kind of level: platform, boat, bear's run, sled,
// the owl's arena.

const state = (page: Page) => page.evaluate(() => window.__game!.getState());
const wait = (page: Page, ms: number) => page.evaluate(m => window.__game!.wait(m), ms);
/** A real key press, then a moment (input is sampled per frame). */
const key = async (page: Page, k: string) => { await page.keyboard.press(k); await wait(page, 60); };
const T = PAUSE.TEXT;
const starts = (page: Page) => page.evaluate(() => window.__game!.getState().analytics.records.filter(r => r.event === 'level_start').length);

let problems: string[] = [];
test.beforeEach(({ page }) => {
    problems = [];
    page.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && !m.text().includes('GL Driver')) problems.push(m.text()); });
});
test.afterEach(() => expect(problems).toEqual([]));

async function openPause (page: Page)
{
    await key(page, 'Escape');
    await page.waitForFunction(() => window.__game!.getState().pause?.screen === 'menu');
}

/** Esc, down to "Level odznova", Enter: the question. */
async function ask (page: Page)
{
    await openPause(page);
    for (let i = 0; i < 3; i++) await key(page, 'ArrowDown');
    expect((await state(page)).pause!.item).toBe('restart');
    await key(page, 'Enter');
    await page.waitForFunction(() => window.__game!.getState().pause?.screen === 'restart');
}

/** The whole way by keys (Esc, ↓↓↓, Enter, ←, Enter); back once the level runs again under its HUD. */
async function restartLevel (page: Page, scene: string)
{
    const n = await starts(page);
    await ask(page);
    await key(page, 'ArrowLeft');
    await key(page, 'Enter');
    await page.waitForFunction(([k, n]) => {
        const s = window.__game!.getState();
        return s.scene === k && !s.paused && s.pause === null && s.hud !== null && s.analytics.records.filter(r => r.event === 'level_start').length > (n as number);
    }, [scene, n] as const);
}

test.describe('in a platform level', () => {
    const L = landmarks(1);

    async function playing (page: Page)
    {
        await page.waitForFunction(() => {
            const s = window.__game?.getState();
            return s?.scene === 'Game' && s.hud !== null && s.player?.onGround === true && Math.abs(s.player.vy) < 1 && !s.player.dying;
        });
        await wait(page, 300);      // camera and HUD settle
    }

    test.beforeEach(async ({ page }) => {
        await page.goto('/?play');
        await playing(page);
    });

    test('Level odznova asks first: No and Esc go back to the pause; Yes starts the level again with the lives and feathers it began with', async ({ page }) => {
        const start = await state(page);
        // Dirty the level: a feather, a death in a pit, a step on.
        const feather = L.FEATHERS[0];
        await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [feather.x, feather.y]);
        await page.waitForFunction(() => window.__game!.getState().points > 0);
        await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [feather.x, L.LEVEL.height + 4 * TILE]);
        await page.waitForFunction(() => window.__game!.getState().deaths === 1 && !window.__game!.getState().player!.dying);
        let s = await state(page);
        expect(s.lives).toBe(start.lives - 1);

        await ask(page);
        s = await state(page);
        expect(s.pause).toMatchObject({ screen: 'restart', item: 'restart', yes: false });
        expect(s.pause!.screenLines).toEqual([T.RESTART_ASK, T.RESTART_DETAIL, TITLE.TEXT.YES, TITLE.TEXT.NO]);
        expect(Object.keys(s.taps.Pause)).toEqual(['restart-yes', 'restart-no']);
        await key(page, 'Enter');                                   // No
        s = await state(page);
        expect(s.pause).toMatchObject({ screen: 'menu', item: 'restart' });
        expect(s.paused).toBe(true);
        await key(page, 'Enter');
        await key(page, 'ArrowLeft');
        expect((await state(page)).pause!.yes).toBe(true);
        await key(page, 'Escape');                                  // Esc = No, back on the menu, still paused
        expect((await state(page)).pause).toMatchObject({ screen: 'menu', item: 'restart' });
        await key(page, 'Escape');
        await page.waitForFunction(() => !window.__game!.getState().paused);
        expect((await state(page)).deaths).toBe(1);

        await restartLevel(page, 'Game');
        await playing(page);
        s = await state(page);
        expect(s).toMatchObject({ levelNumber: 1, lives: start.lives, deaths: 0, points: 0, coins: 0, totalPoints: 0, story: null, cutscene: null });
        expect(s.player!.x).toBeCloseTo(start.player!.x, 0);
        expect(s.checkpoint).toEqual(start.checkpoint);
        const records = s.analytics.records;
        const quit = records.findIndex(r => r.event === 'level_restart');
        expect(records[quit].props).toMatchObject({ level: 'forest', deaths: 1 });
        expect(records[quit + 1]).toMatchObject({ event: 'level_start', props: { level: 'forest', entry: 'replay', lives: start.lives } });
    });

    test(`restarting the level from the pause ${RESTARTS}× gives the same start every time`, async ({ page }) => {
        test.setTimeout(90_000);
        const snapshot = async () => {
            const s = await state(page);
            return { levelNumber: s.levelNumber, player: s.player, camera: s.camera, deaths: s.deaths, lives: s.lives, coins: s.coins,
                points: s.points, totalPoints: s.totalPoints, coinsLeft: s.coinsLeft, yarnsLeft: s.yarnsLeft, hud: s.hud, checkpoint: s.checkpoint,
                crumbles: s.crumbles, enemies: s.enemies.map(e => ({ kind: e.kind, scared: e.scared, harmful: e.harmful, gone: e.gone })),
                meowCooldownMs: s.meow.cooldownMs, music: { track: s.music.track, instances: s.music.instances, ducked: s.music.ducked },
                listeners: s.listeners, parallax: s.parallax, paused: s.paused };
        };
        await page.waitForFunction(() => !window.__game!.getState().music.waiting);      // the song loads in the background (M11)
        await wait(page, 300);
        const first = await snapshot();
        const feather = L.FEATHERS[0];
        for (let i = 0; i < RESTARTS; i++) {
            // Dirty the run: a feather, a death, the yarn ball (on normal the forest has one only on easy: any big cat is fine).
            await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [feather.x, feather.y]);
            await page.waitForFunction(() => window.__game!.getState().points > 0);
            await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [feather.x, L.LEVEL.height + 4 * TILE]);
            await page.waitForFunction(() => window.__game!.getState().deaths === 1 && !window.__game!.getState().player!.dying);
            await page.evaluate(() => (window.__game!.game.scene.getScene('Game') as unknown as { player: { grow(): void } }).player.grow());
            await page.evaluate(() => window.__game!.press(['meow'], 50));
            await restartLevel(page, 'Game');
            await playing(page);
            expect(await snapshot(), `after restart ${i + 1}`).toEqual(first);
        }
    });

    test('on a touch screen: buttons for the item, Yes and No', async ({ browser }) => {
        const context = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, locale: 'sk-SK' });
        const page = await context.newPage();
        page.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && !m.text().includes('GL Driver')) problems.push(m.text()); });
        await page.goto('/?play');
        await playing(page);
        const tap = async (name: string) => {
            await page.waitForFunction(n => !!window.__game!.getState().taps.Pause?.[n], name);
            const at = (await state(page)).taps.Pause[name];
            const box = (await page.locator('canvas').first().boundingBox())!;
            await page.touchscreen.tap(box.x + at.x * box.width / GAME.WIDTH, box.y + at.y * box.height / GAME.HEIGHT);
            await wait(page, 100);
        };
        await page.evaluate(() => window.__game!.teleport(window.__game!.getState().player!.x + 3 * 16, window.__game!.getState().player!.y));
        await page.evaluate(() => window.__game!.press(['pause'], 50));
        await page.waitForFunction(() => window.__game!.getState().pause?.screen === 'menu');
        expect(Object.keys((await state(page)).taps.Pause)).toEqual(['resume', 'controls', 'settings', 'restart', 'quit']);
        await tap('restart');
        expect((await state(page)).pause!.screen).toBe('restart');
        await tap('restart-no');
        expect((await state(page)).pause).toMatchObject({ screen: 'menu', item: 'restart' });
        const n = await starts(page);
        await tap('restart');
        await tap('restart-yes');
        await page.waitForFunction(n => window.__game!.getState().analytics.records.filter(r => r.event === 'level_start').length > n, n);
        await playing(page);
        expect((await state(page)).paused).toBe(false);
        await context.close();
    });
});

test('the boat ride starts again at the river\'s start', async ({ page }) => {
    await page.goto('/?play=river');
    await page.waitForFunction(() => window.__game?.getState().river !== null && window.__game!.getState().scene === 'River' && window.__game!.getState().hud !== null);
    await page.evaluate(() => window.__game!.teleport(0, 1500));
    await page.waitForFunction(() => window.__game!.getState().river!.z > 1400);
    const z0 = 0;
    await restartLevel(page, 'River');
    const s = await state(page);
    expect(s.levelNumber).toBe(levelOf('river'));
    expect(s.river!.z).toBeLessThan(z0 + 200);
    expect(s.analytics.records.at(-1)).toMatchObject({ event: 'level_start', props: { level: 'river', entry: 'replay' } });
});

test('the bear\'s run starts again at the den, without its opening', async ({ page }) => {
    await page.goto('/?play=bear');
    await page.waitForFunction(() => window.__game?.getState().scene === 'Chase' && window.__game!.getState().chase !== null && window.__game!.getState().hud !== null);
    await page.evaluate(() => window.__game!.teleport(0, 1500));
    await page.waitForFunction(() => window.__game!.getState().chase!.z > 1400);
    await restartLevel(page, 'Chase');
    const s = await state(page);
    expect(s.levelNumber).toBe(levelOf('bear'));
    expect(s.chase!.z).toBeLessThan(200);
    expect(s.cutscene).toBeNull();
    expect(s.analytics.records.at(-1)).toMatchObject({ event: 'level_start', props: { level: 'bear', entry: 'replay' } });
});

test('the sled ride starts again on the sled at rest on the summit', async ({ page }) => {
    const L = landmarks(levelOf('sled'));
    await page.goto('/?play=sled');
    await page.waitForFunction(() => window.__game?.getState().scene === 'Game' && window.__game.getState().sled?.onGround === true);
    await page.evaluate(() => window.__game!.press(['right'], 1500));
    await page.waitForFunction(x => window.__game!.getState().sled!.x > x, L.SPAWN!.x + 4 * TILE);
    await restartLevel(page, 'Game');
    await page.waitForFunction(() => window.__game!.getState().sled?.onGround === true);
    const s = await state(page);
    expect(s.levelNumber).toBe(levelOf('sled'));
    expect(s.sled).toMatchObject({ speed: 0, onGround: true });
    expect(s.sled!.x).toBeCloseTo(L.SPAWN!.x, 0);
    expect(s.parkedSled).toBeNull();           // no opening: on the sled from the start
});

test('in the owl\'s arena mid-fight, the dawn starts again from its start, the owl waiting', async ({ page }) => {
    const L = landmarks(levelOf('dawn'));
    const ARENA = L.ARENA!, GROUND_Y = 15 * TILE - PLAYER.HEIGHT / 2;
    const CHECKPOINT_X = Math.max(...L.CHECKPOINTS.map(c => c.x).filter(x => x < ARENA.x)) + TILE / 2;
    await page.goto('/?play=dawn');
    await page.waitForFunction(() => window.__game?.getState().player?.onGround === true);
    const spawnX = (await state(page)).player!.x;
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [CHECKPOINT_X, GROUND_Y]);
    await page.waitForFunction(x => window.__game!.getState().checkpoint.x >= x - 16, CHECKPOINT_X);
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [ARENA.x - TILE / 2, GROUND_Y]);
    await wait(page, 300);
    await page.evaluate(() => window.__game!.hold(['right']));
    await page.waitForFunction(() => window.__game!.getState().boss!.closed);
    await page.evaluate(() => window.__game!.release(['right']));
    if ((await state(page)).cutscene?.id === OWL_BOSS.SCENE.INTRO) await page.evaluate(() => window.__game!.press(['back'], 50));
    await page.waitForFunction(() => window.__game!.getState().boss!.phase !== 'waiting');
    await restartLevel(page, 'Game');
    await page.waitForFunction(() => window.__game!.getState().player?.onGround === true);
    const s = await state(page);
    expect(s.levelNumber).toBe(levelOf('dawn'));
    expect(s.player!.x).toBeCloseTo(spawnX, 0);
    expect(s.boss).toMatchObject({ phase: 'waiting', closed: false });
    expect(s.checkpoint.x).toBeLessThan(CHECKPOINT_X - TILE);
});
