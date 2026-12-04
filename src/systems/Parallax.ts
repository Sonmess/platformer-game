import Phaser from 'phaser';
import { DEPTH, PLATFORM_LEVELS, type ParallaxLayerDef, type SunDef } from '../config/constants';
import { lerpColor, levelProgress, smoothstep, sunY } from '../core/dawn';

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
 * Screen-sized TileSprites pinned to the camera whose texture scrolls by camera scroll × factor.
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
    private sun: Phaser.GameObjects.Image | null = null;
    private readonly sunDef: SunDef | null;
    /** Its own sky (a screen-sized rectangle) when several backgrounds blend on one screen (the title). */
    private sky: Phaser.GameObjects.Rectangle | null = null;
    /** Every object with its depth relative to the background's base depth (to move the whole background). */
    private readonly parts: { obj: Phaser.GameObjects.Components.Depth & Phaser.GameObjects.Components.AlphaSingle & Phaser.GameObjects.Components.Visible; rel: number }[] = [];
    /** The whole background's opacity (1 = as drawn); a fading-in sky layer is scaled by it too. */
    private opacity = 1;

    /** `ownSky`: draw the sky colour as its own rectangle instead of the camera's background (to blend backgrounds). */
    constructor (scene: Phaser.Scene, layers: readonly ParallaxLayerDef[], skyColor: string, sun?: SunDef, opts: { ownSky?: boolean } = {})
    {
        this.sunDef = sun ?? null;
        const { width, height } = scene.scale;
        const camera = scene.cameras.main;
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

        this.scrollTo(camera.scrollX);
        camera.on(Phaser.Cameras.Scene2D.Events.FOLLOW_UPDATE, this.onFollow, this);
        scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
            camera.off(Phaser.Cameras.Scene2D.Events.FOLLOW_UPDATE, this.onFollow, this);
        });
    }

    /** The level's camera scroll at its end: from then on the dawn follows the camera through the level. */
    setProgressRange (maxScroll: number): void
    {
        this.maxScroll = maxScroll;
    }

    /** Tints, the fading-in sky and the sun for `p` (0..1) of the way through the level. */
    applyProgress (p: number): void
    {
        this.progress = p;
        const eased = smoothstep(p);
        for (const { sprite, def, fill } of this.layers) {
            if (def.tintTo !== undefined && def.tint !== undefined) sprite.setTint(lerpColor(def.tint, def.tintTo, eased));
            if (def.fadeIn) sprite.setAlpha(eased * this.opacity);
            if (fill && def.fillBelowTo !== undefined && def.fillBelow !== undefined) fill.setFillStyle(lerpColor(def.fillBelow, def.fillBelowTo, eased));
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

    get alpha (): number
    {
        return this.opacity;
    }

    /** The sun's screen y (null without a sun); for the test API. */
    get sunY (): number | null
    {
        return this.sun?.y ?? null;
    }

    /** Places the layers as if the camera were at `scrollX` (scenes without a follow camera drive this). */
    scrollTo (scrollX: number): void
    {
        if (this.maxScroll > 0) this.applyProgress(levelProgress(scrollX, this.maxScroll));
        // Whole pixels only: fractional offsets make pixel art shimmer.
        for (const { sprite, def } of this.layers) {
            sprite.tilePositionX = Math.round(scrollX * def.factor);
        }
    }

    private onFollow (camera: Phaser.Cameras.Scene2D.Camera): void
    {
        this.scrollTo(camera.scrollX);
    }
}
