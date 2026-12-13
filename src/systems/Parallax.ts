import Phaser from 'phaser';
import { DEPTH, PLATFORM_LEVELS, type ParallaxLayerDef, type SunDef } from '../config/constants';
import { fadeAlpha, heightProgress, lerpColor, levelProgress, smoothstep, sunY } from '../core/dawn';
import { layerOffsetY } from '../core/tall';

/** Loaded image for a layer; Preload bakes it into the layer's own texture (`def.key`). */
export const parallaxSourceKey = (def: ParallaxLayerDef) => `${def.key}-src`;

/** Every level's layers, each once (levels may share layers). */
export const allParallaxLayers = (): ParallaxLayerDef[] =>
    [...new Map(PLATFORM_LEVELS.flatMap(l => l.parallax).map(d => [d.key, d])).values()];

/** Bakes each layer's texture: the source image plus `gap` empty px, mirrored when `flip` is set. */
export function bakeParallaxTextures (textures: Phaser.Textures.TextureManager): void
{
    for (const def of allParallaxLayers()) {
        if (textures.exists(def.key)) continue;
        const src = textures.get(parallaxSourceKey(def)).getSourceImage() as HTMLImageElement;
        const canvas = textures.createCanvas(def.key, src.width + (def.gap ?? 0), src.height)!;
        const ctx = canvas.context;
        if (def.flip) {
            ctx.translate(src.width, 0);
            ctx.scale(-1, 1);
        }
        ctx.drawImage(src, 0, 0);
        canvas.refresh();
    }
}

/**
 * Screen-sized TileSprites pinned to the camera whose texture scrolls by camera scroll × factor; in a tall level (M15)
 * they also sink down the screen as the camera climbs (`factorY`), the sky colour showing above them.
 * Updated on the camera's FOLLOW_UPDATE (after the follow moved it, right before rendering), so
 * the layers never lag a frame behind the world.
 */
export class Parallax
{
    readonly layers: { sprite: Phaser.GameObjects.TileSprite; def: ParallaxLayerDef; fill?: Phaser.GameObjects.Rectangle }[] = [];
    /** How far through the level the camera is (0..1), for the dawn; 0 when nothing depends on it. */
    progress = 0;
    /** The camera scroll at the end of the level (set by the level scene); 0 = no progress. */
    private maxScroll = 0;
    /** Which way the progress goes: right through the level, or up it (a tall level, M15). */
    private progressAxis: 'x' | 'y' = 'x';
    /** A tall level's camera scroll at its bottom (the layers sit as drawn there); 0 = the layers never move vertically. */
    private maxScrollY = 0;
    /** The sky colour, and the one the progress blends it toward (`skyTo`), as numbers; null = it stays. */
    private readonly skyFrom: number;
    private readonly skyTo: number | null;
    private readonly camera: Phaser.Cameras.Scene2D.Camera;
    private sun: Phaser.GameObjects.Image | null = null;
    private readonly sunDef: SunDef | null;
    /** Its own sky (a screen-sized rectangle) when several backgrounds blend on one screen (the title). */
    private sky: Phaser.GameObjects.Rectangle | null = null;
    /** Every object with its depth relative to the background's base depth (to move the whole background). */
    private readonly parts: { obj: Phaser.GameObjects.Components.Depth & Phaser.GameObjects.Components.AlphaSingle & Phaser.GameObjects.Components.Visible; rel: number }[] = [];
    /** The whole background's opacity (1 = as drawn); a fading-in sky layer is scaled by it too. */
    private opacity = 1;

    /**
     * `ownSky`: draw the sky colour as its own rectangle instead of the camera's background (to blend backgrounds);
     * `skyTo`: the sky colour the progress blends toward (the hill's first light, M15).
     */
    constructor (scene: Phaser.Scene, layers: readonly ParallaxLayerDef[], skyColor: string, sun?: SunDef, opts: { ownSky?: boolean; skyTo?: string } = {})
    {
        this.sunDef = sun ?? null;
        const { width, height } = scene.scale;
        const camera = scene.cameras.main;
        this.camera = camera;
        this.skyFrom = Phaser.Display.Color.HexStringToColor(skyColor).color;
        this.skyTo = opts.skyTo !== undefined ? Phaser.Display.Color.HexStringToColor(opts.skyTo).color : null;
        if (opts.ownSky) {
            this.sky = scene.add.rectangle(0, 0, width, height, Phaser.Display.Color.HexStringToColor(skyColor).color)
                .setOrigin(0).setScrollFactor(0).setDepth(DEPTH.PARALLAX - 1);
            this.parts.push({ obj: this.sky, rel: -1 });
        } else {
            camera.setBackgroundColor(skyColor);
        }

        layers.forEach((def, i) => {
            const depth = DEPTH.PARALLAX + i * 2;
            const texHeight = scene.textures.get(def.key).getSourceImage().height;
            const sprite = scene.add.tileSprite(0, 0, width, texHeight, def.key)
                .setOrigin(0).setScrollFactor(0).setDepth(depth);
            if (def.tint !== undefined) sprite.setTint(def.tint);
            let fill: Phaser.GameObjects.Rectangle | undefined;
            if (def.fillBelow !== undefined && texHeight < height) {
                fill = scene.add.rectangle(0, texHeight, width, height - texHeight, def.fillBelow)
                    .setOrigin(0).setScrollFactor(0).setDepth(depth + 1);
            }
            this.layers.push({ sprite, def, fill });
            this.parts.push({ obj: sprite, rel: i * 2 });
            if (fill) this.parts.push({ obj: fill, rel: i * 2 + 1 });
            // The sun rises between the skies (depth 0, 1) and the forest layers.
            if (sun && i === 1) {
                this.sun = scene.add.image(sun.x, sun.fromY, sun.key).setScrollFactor(0).setDepth(depth + 1);
                this.parts.push({ obj: this.sun, rel: i * 2 + 1 });
            }
        });
        this.applyProgress(0);

        this.scrollTo(camera.scrollX, camera.scrollY);
        camera.on(Phaser.Cameras.Scene2D.Events.FOLLOW_UPDATE, this.onFollow, this);
        scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
            camera.off(Phaser.Cameras.Scene2D.Events.FOLLOW_UPDATE, this.onFollow, this);
        });
    }

    /**
     * The level's camera scroll at its end: from then on the dawn follows the camera through the level (`axis` 'x', the
     * scroll right) or up it ('y': `maxScroll` is the scroll at the bottom, the top is the end; a tall level, M15).
     */
    setProgressRange (maxScroll: number, axis: 'x' | 'y' = 'x'): void
    {
        this.maxScroll = maxScroll;
        this.progressAxis = axis;
    }

    /** A tall level (M15): the camera's scroll at the level's bottom; above it the layers sink by their `factorY`. */
    setVerticalRange (maxScrollY: number): void
    {
        this.maxScrollY = maxScrollY;
    }

    /** Tints, the fading-in sky and the sun for `p` (0..1) of the way through the level. */
    applyProgress (p: number): void
    {
        this.progress = p;
        const eased = smoothstep(p);
        for (const { sprite, def, fill } of this.layers) {
            if (def.tintTo !== undefined && def.tint !== undefined) sprite.setTint(lerpColor(def.tint, def.tintTo, eased));
            if (def.fadeIn) sprite.setAlpha(eased * this.opacity);
            if (def.fade) {
                const a = fadeAlpha(p, def.fade) * this.opacity;
                sprite.setAlpha(a).setVisible(a > 0);
                fill?.setAlpha(a).setVisible(a > 0);
            }
            if (fill && def.fillBelowTo !== undefined && def.fillBelow !== undefined) fill.setFillStyle(lerpColor(def.fillBelow, def.fillBelowTo, eased));
        }
        if (this.skyTo !== null) {
            const sky = lerpColor(this.skyFrom, this.skyTo, eased);
            if (this.sky) this.sky.setFillStyle(sky);
            else this.camera.setBackgroundColor(sky);
        }
        if (this.sun && this.sunDef) this.sun.setY(Math.round(sunY(p, this.sunDef.fromY, this.sunDef.toY, this.sunDef.start)));
    }

    /** Moves the whole background to draw from `base` up (the title puts the one fading in over the other). */
    setDepthBase (base: number): this
    {
        for (const { obj, rel } of this.parts) obj.setDepth(base + rel);
        return this;
    }

    /** The whole background's opacity (0..1); at 0 it is not drawn at all. */
    setOpacity (a: number): this
    {
        this.opacity = a;
        for (const { obj } of this.parts) obj.setVisible(a > 0).setAlpha(a);
        this.applyProgress(this.progress);      // a fading-in sky layer keeps its own share
        return this;
    }

    /** Whether a dawn follows the camera (a progress range is set): the dawn's sun, or the hill's first light. */
    get followsProgress (): boolean
    {
        return this.maxScroll > 0;
    }

    get alpha (): number
    {
        return this.opacity;
    }

    /** The sun's screen y (null without a sun); for the test API. */
    get sunY (): number | null
    {
        return this.sun?.y ?? null;
    }

    /**
     * Places the layers as if the camera were at `scrollX` (scenes without a follow camera drive this); `scrollY` counts
     * only in a tall level (`setVerticalRange()`; left out = the level's bottom).
     */
    scrollTo (scrollX: number, scrollY = this.maxScrollY): void
    {
        if (this.maxScroll > 0) {
            this.applyProgress(this.progressAxis === 'y' ? heightProgress(scrollY, this.maxScroll) : levelProgress(scrollX, this.maxScroll));
        }
        // Whole pixels only: fractional offsets make pixel art shimmer.
        for (const { sprite, def, fill } of this.layers) {
            sprite.tilePositionX = Math.round(scrollX * def.factor);
            if (this.maxScrollY > 0) {
                sprite.y = layerOffsetY(scrollY, this.maxScrollY, def.factorY ?? 0);
                if (fill) fill.y = sprite.y + sprite.height;
            }
        }
    }

    /** Raises every layer by `px` (a story scene over a tall level, whose land sits low; M15 step 9). Not in a tall level. */
    lift (px: number): void
    {
        for (const { sprite, fill } of this.layers) {
            sprite.y -= px;
            if (fill) fill.y -= px;
        }
    }

    private onFollow (camera: Phaser.Cameras.Scene2D.Camera): void
    {
        this.scrollTo(camera.scrollX, camera.scrollY);
    }
}
