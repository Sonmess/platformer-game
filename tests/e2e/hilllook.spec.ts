import { test, expect, type Page } from '@playwright/test';
import { AUDIO, HILL, HILL_PARALLAX, LEVELS, PLATFORM_LEVELS, PLAYER, TILE, TITLE, levelDef, levelOf, type PlatformLevelDef } from '../../src/config/constants';
import { landmarks } from './landmarks';

// The hill's look and sound (M15 step 8): its own tiles (layered rock under turf) and reddish scree crumbles, the tall
// background (night sky → first light over ridges, the valley, pines, rocks), the props from the map (the dry tree on the
// ridge, boulders, heather, dry grass), the spruces over the covers, its own music, and the title showing its foot.

const HILLN = levelOf('hill');
const L = landmarks(HILLN);
const def = levelDef(HILLN) as PlatformLevelDef;

const state = (page: Page) => page.evaluate(() => window.__game!.getState());
const wait = (page: Page, ms: number) => page.evaluate(m => window.__game!.wait(m), ms);
const standAt = async (page: Page, col: number, row: number) => {
    await page.evaluate(([x, y]) => window.__game!.teleport(x, y), [col * TILE, row * TILE - PLAYER.HEIGHT / 2]);
    await page.waitForFunction(() => window.__game!.getState().player!.onGround);
};

test.describe('in the level', () => {
    test.beforeEach(async ({ page }) => {
        await page.goto('/?play=hill');
        await page.waitForFunction(() => window.__game?.getState().player?.onGround === true);
    });

    test('its own tiles, crumbles, background layers, props and spruce are loaded; the map is drawn with the hill\'s tiles', async ({ page }) => {
        expect(def.tiles.key).toBe('tiles-hill');
        expect(def.crumble.key).toBe('crumble-strip-hill');
        const keys = [def.tiles.key, def.crumble.key, ...HILL_PARALLAX.LAYERS.map(l => l.key), ...[...HILL.PROPS, HILL.COVER.ART].map(n => HILL.KEY_PREFIX + n)];
        const loaded = await page.evaluate(ks => ks.filter(k => window.__game!.game.textures.exists(k) && window.__game!.game.textures.get(k).key !== '__MISSING'), keys);
        expect(loaded).toEqual(keys);
        const tileset = await page.evaluate(() => {
            const g = window.__game!.game.scene.getScene('Game') as unknown as { map: { tilesets: { image: { key: string } }[] } };
            return g.map.tilesets[0].image.key;
        });
        expect(tileset).toBe('tiles-hill');
        expect((await state(page)).parallax.map(l => l.key)).toEqual(HILL_PARALLAX.LAYERS.map(l => l.key));
    });

    test('the props stand where the map has them, the dry tree on the ridge by the goal', async ({ page }) => {
        const s = await state(page);
        expect(L.PROPS.length).toBeGreaterThan(5);
        expect(s.props).toEqual(L.PROPS.map(p => ({ name: p.name, key: HILL.KEY_PREFIX + p.name, x: p.x, y: p.y, front: p.front })));
        const tree = s.props.filter(p => p.name === 'dead-tree').at(-1)!;      // the last one (the owl waits on the first, 2026-12-18)
        expect(Math.abs(tree.x - L.GOAL.x)).toBeLessThan(8 * TILE);
        expect(tree.y).toBeLessThan(L.LEVEL.height / 4);             // up on the ridge
        expect(s.props.some(p => p.front) && s.props.some(p => !p.front)).toBe(true);
    });

    test('a spruce stands over every cover; under it the cat shows through, away from it the tree is solid again', async ({ page }) => {
        let s = await state(page);
        expect(s.coverArt.map(c => ({ x: c.x, key: c.key }))).toEqual(L.COVERS.map(c => ({ x: c.x + c.width / 2, key: HILL.KEY_PREFIX + HILL.COVER.ART })));
        expect(s.coverArt.every(c => c.alpha === 1)).toBe(true);
        const cover = L.COVERS[0];
        await standAt(page, cover.col + cover.width / TILE / 2, cover.row + cover.height / TILE);
        await wait(page, 500);
        s = await state(page);
        expect(s.coverArt[0].alpha).toBeCloseTo(HILL.COVER.INSIDE_ALPHA, 2);
        expect(s.coverArt[1].alpha).toBe(1);
        await standAt(page, 22, 61);                                   // back at the foot
        await wait(page, 500);
        expect((await state(page)).coverArt[0].alpha).toBe(1);
    });

    test('its own music plays', async ({ page }) => {
        expect(def.music).toBe(AUDIO.HILL_MUSIC);
        await page.waitForFunction(() => !window.__game!.getState().music.waiting);
        expect((await state(page)).music).toMatchObject({ track: AUDIO.HILL_MUSIC.key, playing: true, instances: 1 });
    });
});

test('the title shows the hill\'s foot: its night sky, the valley and a strip of its ground', async ({ page }) => {
    await page.goto('/');
    await page.waitForFunction(() => window.__game?.getState().title !== null && window.__game?.getState().title !== undefined);
    const turn = PLATFORM_LEVELS.findIndex(l => l.id === 'hill');
    await page.evaluate(ms => { (window.__game!.game.scene.getScene('Title') as unknown as { shownMs: number }).shownMs = ms; }, turn * TITLE.BACKDROP.SHOW_MS + 100);
    await page.waitForFunction(n => window.__game!.getState().title?.backdrop.level === n, HILLN);
    const shown = await page.evaluate(level => {
        const t = window.__game!.game.scene.getScene('Title') as unknown as { backdrops: { level: number; parallax: { alpha: number; layers: { def: { key: string }; sprite: { y: number } }[] }; ground: { tileset: { image: { key: string } }[] } }[] };
        const b = t.backdrops.find(d => d.level === level)!;
        return { alpha: b.parallax.alpha, layers: b.parallax.layers.map(l => l.def.key), y: b.parallax.layers.map(l => l.sprite.y), tiles: b.ground.tileset[0].image.key };
    }, HILLN);
    expect(shown).toEqual({ alpha: 1, layers: HILL_PARALLAX.LAYERS.map(l => l.key), y: HILL_PARALLAX.LAYERS.map(() => 0), tiles: 'tiles-hill' });
    expect(LEVELS[HILLN - 1].id).toBe('hill');
});
