import { test, expect, type Page } from '@playwright/test';
import { landmarks } from './landmarks';
import { ANIM, ASSETS, LEVELS, PLATFORM_LEVELS, SLED_ART, SLED_PARALLAX, TILE, TILE_BANDS, TITLE, levelDef, levelOf, sledArtKey, type PlatformLevelDef } from '../../src/config/constants';

// The sled ride's look (M16 step 8): its own tiles in three bands (snow, melting snow, forest floor), the cat on the sled
// and the things, caps and animals of the track, the snowy background the forest's layers fade in over toward the foot,
// the snow flying off the sled and its track, and the title showing the snowy start. The look itself is judged by playtest.

const SLEDN = levelOf('sled');
const def = levelDef(SLEDN) as PlatformLevelDef;
const FADES_IN = SLED_PARALLAX.LAYERS.filter(l => l.fade && !l.fade.out).map(l => l.key);
const FADES_OUT = SLED_PARALLAX.LAYERS.filter(l => l.fade?.out).map(l => l.key);

const state = (page: Page) => page.evaluate(() => window.__game!.getState());
const alphas = async (page: Page) => Object.fromEntries((await state(page)).parallax.map(l => [l.key, l.alpha]));
/** Puts the sled on the ground at `col`, with nothing on the track. */
const rideFrom = (page: Page, col: number) => page.evaluate(async x => {
    const g = window.__game!;
    g.setSledThings([]);
    g.setCrossers([]);
    g.setSnowCaps([]);
    g.teleport(x, g.surfaceAt(x)!.y - 8);
    await g.wait(300);
}, col * TILE + TILE / 2);

test.describe('in the level', () => {
    test.beforeEach(async ({ page }) => {
        await page.goto('/?play=sled');
        await page.waitForFunction(() => window.__game?.getState().sled?.onGround === true);
    });

    test('its tiles, the cat on the sled, the track\'s art and the background are loaded; the map is drawn in three bands', async ({ page }) => {
        expect(def.tiles.key).toBe('tiles-sled');
        const keys = [def.tiles.key, ASSETS.CAT.sled.key, ...SLED_PARALLAX.LAYERS.map(l => l.key), ...SLED_ART.IMAGES.map(sledArtKey),
            ...Object.values(SLED_ART.ANIMALS).map(a => sledArtKey(a.key))];
        const loaded = await page.evaluate(ks => ks.filter(k => window.__game!.game.textures.exists(k) && window.__game!.game.textures.get(k).key !== '__MISSING'), keys);
        expect(loaded).toEqual(keys);
        const anims = [ANIM.CAT_SLED, ANIM.CAT_SLED_MEOW, ANIM.CAT_SLED_DUCK, ANIM.CAT_SLED_AIR, ANIM.CAT_SLED_BRAKE, ANIM.HARE_HOP, ANIM.DEER_RUN];
        expect(await page.evaluate(ks => ks.filter(k => window.__game!.game.anims.exists(k)), anims)).toEqual(anims);
        const drawn = await page.evaluate(n => {
            const g = window.__game!.game.scene.getScene('Game') as unknown as { map: { tilesets: { image: { key: string } }[]; getLayer (n: string): { data: { index: number }[][] } } };
            const bands = new Set<number>();
            for (const row of g.map.getLayer('ground').data) for (const t of row) if (t.index > 0) bands.add(Math.floor((t.index - 1) / n));
            return { tileset: g.map.tilesets[0].image.key, bands: [...bands].sort() };
        }, TILE_BANDS.TILES);
        expect(drawn).toEqual({ tileset: 'tiles-sled', bands: [0, 1, 2] });
        expect((await state(page)).parallax.map(l => l.key)).toEqual(SLED_PARALLAX.LAYERS.map(l => l.key));
        expect((await state(page)).sled!.look).toMatchObject({ anim: ANIM.CAT_SLED, snow: true });
    });

    test('the snowy layers at the top, the forest\'s at the foot: they fade over the last part of the ride', async ({ page }) => {
        const top = await alphas(page);
        for (const k of FADES_IN) expect(top[k], k).toBe(0);
        for (const k of FADES_OUT) expect(top[k], k).toBe(1);
        await rideFrom(page, Math.floor(landmarks(SLEDN).GOAL.x / TILE) - 10);          // the foot, short of the goal
        const foot = await alphas(page);
        for (const k of FADES_IN) expect(foot[k], k).toBeGreaterThan(0.95);
        for (const k of FADES_OUT) expect(foot[k], k).toBeLessThan(0.05);
        expect((await state(page)).sled!.look.snow).toBe(false);       // the forest floor
    });

    test('a track behind the runners on the snow, a new stretch after a jump; braking throws snow and shows the brake', async ({ page }) => {
        await rideFrom(page, 10);
        const ride = await page.evaluate(async () => {
            const g = window.__game!;
            g.press(['right'], 600);
            while (g.getState().sled!.speed < 150) await g.wait(16);
            const before = g.getState().sled!.look;
            g.press(['jump'], 60);
            while (g.getState().sled!.onGround) await g.wait(16);
            while (!g.getState().sled!.onGround) await g.wait(16);
            await g.wait(100);
            const after = g.getState().sled!.look;
            while (g.getState().sled!.speed < 150) await g.wait(16);
            g.press(['left'], 1000);
            await g.wait(120);
            const braking = g.getState().sled!.look;
            return { before, after, braking };
        });
        expect(ride.before.trail).toBeGreaterThan(10);
        expect(ride.after.stretches).toBeGreaterThan(ride.before.stretches);
        expect(ride.braking.anim).toBe(ANIM.CAT_SLED_BRAKE);
        expect(ride.braking.particles).toBeGreaterThan(0);
    });
});

test('the title shows the sled ride\'s snowy start: the snowy layers, not the forest\'s, over a strip of snow', async ({ page }) => {
    await page.goto('/');
    await page.waitForFunction(() => window.__game?.getState().title !== null && window.__game?.getState().title !== undefined);
    const turn = PLATFORM_LEVELS.findIndex(l => l.id === 'sled');
    await page.evaluate(ms => { (window.__game!.game.scene.getScene('Title') as unknown as { shownMs: number }).shownMs = ms; }, turn * TITLE.BACKDROP.SHOW_MS + 100);
    await page.waitForFunction(n => window.__game!.getState().title?.backdrop.level === n, SLEDN);
    const shown = await page.evaluate(level => {
        const t = window.__game!.game.scene.getScene('Title') as unknown as { backdrops: { level: number; parallax: { alpha: number; layers: { def: { key: string }; sprite: { alpha: number; visible: boolean } }[] }; ground: { tileset: { image: { key: string } }[]; layer: { data: { index: number }[][] } } }[] };
        const b = t.backdrops.find(d => d.level === level)!;
        return {
            alpha: b.parallax.alpha, tiles: b.ground.tileset[0].image.key,
            layers: Object.fromEntries(b.parallax.layers.map(l => [l.def.key, l.sprite.visible ? l.sprite.alpha : 0])),
            ground: [...new Set(b.ground.layer.data.flat().map(d => d.index))]
        };
    }, SLEDN);
    expect(shown.alpha).toBe(1);
    expect(shown.tiles).toBe('tiles-sled');
    for (const k of FADES_IN) expect(shown.layers[k], k).toBe(0);
    for (const k of FADES_OUT) expect(shown.layers[k], k).toBe(1);
    expect(shown.ground.every(i => i > 0 && i <= TILE_BANDS.TILES)).toBe(true);      // band 0: snow
    expect(LEVELS[SLEDN - 1].id).toBe('sled');
});
