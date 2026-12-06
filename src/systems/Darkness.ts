import Phaser from 'phaser';
import { DEPTH, NIGHT, TILE } from '../config/constants';
import { bandedFalloff, lightAt, rimEdges, type Light } from '../core/light';
import type { EnemyKind } from '../entities/Enemy';

/** Something whose eyes glow in the dark: where it is and which way it looks. */
export interface Glower
{
    kind: EnemyKind;
    /** The sprite's top centre (eyes are placed from it). */
    x: number;
    top: number;
    dir: 1 | -1;
}

/** One pair of eyes as drawn this frame (for the test API). */
export interface DrawnEyes
{
    kind: string;
    x: number;
    y: number;
    alpha: number;
}

/**
 * The dark of the deep woods (M14 step 3): a dynamic texture filled with the night and with holes erased where the lights
 * are, drawn over the whole world. It lives in world space, one view plus a margin wide, and is redrawn right before each
 * render at the camera's scroll, so lights and dark move with the world together and the margin hides any lag of the
 * camera. Over it: the moonlit rims of the terrain (drawn once) and the glowing eyes of the enemies (each frame).
 *
 * Only draws; the lights and the eyes come from the callbacks the level gives it.
 */
export class Darkness
{
    private static readonly KEY = 'night-dark';
    private readonly texture: Phaser.Textures.DynamicTexture;
    private readonly image: Phaser.GameObjects.Image;
    private readonly rims: Phaser.GameObjects.Graphics;
    private readonly eyes: Phaser.GameObjects.Graphics;
    /** The lights and eyes drawn on the last frame (test API). */
    lights: Light[] = [];
    drawnEyes: DrawnEyes[] = [];
    readonly rimCount: number;
    /** How dark the night is (1 = NIGHT.ALPHA … 0 = gone): the swarm lifts it at the night's end (M14 step 11). */
    strength = 1;

    constructor (
        private readonly scene: Phaser.Scene,
        ground: Phaser.Tilemaps.TilemapLayer,
        private readonly lightsNow: () => Light[],
        private readonly glowersNow: () => Glower[]
    )
    {
        Darkness.bakeLight(scene.textures);
        const cam = scene.cameras.main, m = NIGHT.MARGIN_PX;
        const w = cam.width + 2 * m, h = cam.height + 2 * m;
        const existing = scene.textures.exists(Darkness.KEY) ? scene.textures.get(Darkness.KEY) as Phaser.Textures.DynamicTexture : null;
        this.texture = existing && existing.width === w && existing.height === h ? existing : (() => {
            if (existing) scene.textures.remove(Darkness.KEY);
            return scene.textures.addDynamicTexture(Darkness.KEY, w, h)!;
        })();
        this.image = scene.add.image(0, 0, Darkness.KEY).setOrigin(0, 0).setDepth(DEPTH.DARKNESS);

        // The moonlit rims, once: tops of the ground with open air above, the sides at drops.
        this.rims = scene.add.graphics().setDepth(DEPTH.NIGHT_GLOW);
        const edges = rimEdges(ground.layer.width, ground.layer.height, (c, r) => (ground.getTileAt(c, r)?.index ?? -1) >= 0);
        for (const e of edges) {
            const x = e.col * TILE, y = e.row * TILE;
            if (e.side === 'top') this.rims.fillStyle(NIGHT.RIM.COLOR, NIGHT.RIM.ALPHA).fillRect(x, y, TILE, 1);
            else this.rims.fillStyle(NIGHT.RIM.COLOR, NIGHT.RIM.SIDE_ALPHA).fillRect(e.side === 'left' ? x : x + TILE - 1, y, 1, TILE);
        }
        this.rimCount = edges.length;
        this.eyes = scene.add.graphics().setDepth(DEPTH.NIGHT_GLOW);

        scene.events.on(Phaser.Scenes.Events.PRE_RENDER, this.draw, this);
        scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
            scene.events.off(Phaser.Scenes.Events.PRE_RENDER, this.draw, this);
        });
    }

    /** The light texture: a circle of RADIUS_PX whose alpha is the light's stepped fall-off (erased out of the dark). */
    private static bakeLight (textures: Phaser.Textures.TextureManager): void
    {
        const { key, RADIUS_PX: r, BANDS } = NIGHT.LIGHT_TEX;
        if (textures.exists(key)) return;
        const tex = textures.createCanvas(key, 2 * r, 2 * r)!;
        const ctx = tex.getContext(), img = ctx.createImageData(2 * r, 2 * r);
        for (let y = 0; y < 2 * r; y++) for (let x = 0; x < 2 * r; x++) {
            const a = bandedFalloff(Math.hypot(x + 0.5 - r, y + 0.5 - r), r, NIGHT.INNER, BANDS, x + y);
            const i = (y * 2 * r + x) * 4;
            img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
            img.data[i + 3] = Math.round(a * 255);
        }
        ctx.putImageData(img, 0, 0);
        tex.refresh();
    }

    /** How lit (x, y) is by the lights of the last frame (0..1). */
    lightAt (x: number, y: number): number
    {
        return lightAt(x, y, this.lights, NIGHT.INNER);
    }

    private draw (): void
    {
        const cam = this.scene.cameras.main, m = NIGHT.MARGIN_PX;
        const ox = Math.floor(cam.scrollX) - m, oy = Math.floor(cam.scrollY) - m;
        this.image.setPosition(ox, oy);
        this.lights = this.lightsNow();
        const shown = this.strength > 0;
        this.image.setVisible(shown);
        this.rims.setVisible(shown).setAlpha(this.strength);
        this.eyes.clear();
        this.drawnEyes = [];
        if (!shown) return;
        const t = this.texture.clear().fill(NIGHT.COLOR, NIGHT.ALPHA * this.strength);
        const w = this.texture.width, h = this.texture.height;
        for (const l of this.lights) {
            if (l.radius < 1 || l.x + l.radius < ox || l.x - l.radius > ox + w || l.y + l.radius < oy || l.y - l.radius > oy + h) continue;
            t.stamp(NIGHT.LIGHT_TEX.key, undefined, Math.round(l.x - ox), Math.round(l.y - oy),
                { scale: l.radius / NIGHT.LIGHT_TEX.RADIUS_PX, blendMode: Phaser.BlendModes.ERASE });
        }
        t.render();

        // Glowing eyes: two pixels (or one, seen from the side) with a soft glow, fading where a light shows the enemy.
        for (const g of this.glowersNow()) {
            const look = NIGHT.EYES[g.kind];
            const x = Math.round(g.x + g.dir * look.dx), y = Math.round(g.top + look.dy);
            const alpha = (1 - Math.min(1, this.lightAt(x, y) / NIGHT.EYES.HIDE_IN_LIGHT)) * this.strength;
            if (alpha <= 0) continue;
            this.drawnEyes.push({ kind: g.kind, x, y, alpha });
            const xs = look.gap > 0 ? [x - Math.floor(look.gap / 2), x + Math.ceil(look.gap / 2)] : [x];
            for (const ex of xs) {
                this.eyes.fillStyle(NIGHT.EYES.GLOW.COLOR, NIGHT.EYES.GLOW.ALPHA * alpha).fillRect(ex - 1, y - 1, 3, 3);
                this.eyes.fillStyle(NIGHT.EYES.COLOR, alpha).fillRect(ex, y, 1, 1);
            }
        }
    }
}
